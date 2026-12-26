'use strict';
// Chromium integration checks using the DevTools pipe and Node built-ins.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const M = require('../src/model');
const chromePath = process.env.URBANHEAT_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const project = path.resolve(__dirname, '..');
const capture = process.argv.includes('--screenshots');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function run() {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'urbanheat-check-'));
  const downloadPath = path.join(scratch, 'downloads');
  await fs.mkdir(downloadPath);
  const flags = [
    '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
    '--disable-crash-reporter', '--disable-breakpad', '--remote-debugging-pipe',
    '--user-data-dir=' + path.join(scratch, 'profile'), 'about:blank'
  ];
  if (process.env.URBANHEAT_TEST_ISOLATED === '1') flags.unshift('--no-sandbox');
  const chrome = spawn(chromePath, flags, { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const pending = new Map(), issues = [], requests = [];
  let id = 0, buffer = '', sessionId;
  chrome.on('error', failPending);
  chrome.on('exit', code => failPending(new Error('Chromium exited with code ' + code)));
  chrome.stdio[3].on('error', failPending);
  chrome.stdio[4].setEncoding('utf8');
  chrome.stdio[4].on('data', chunk => {
    buffer += chunk;
    const parts = buffer.split('\0');
    buffer = parts.pop();
    for (const part of parts) {
      const msg = JSON.parse(part);
      if (msg.id) {
        const waiter = pending.get(msg.id);
        if (waiter) {
          clearTimeout(waiter.timer);
          pending.delete(msg.id);
          if (msg.error) waiter.reject(new Error(JSON.stringify(msg.error)));
          else waiter.resolve(msg.result);
        }
      }
      if (msg.method === 'Runtime.exceptionThrown') issues.push(msg.params.exceptionDetails);
      if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) issues.push(msg.params);
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') issues.push(msg.params.entry);
      if (msg.method === 'Network.requestWillBeSent' && /^https?:/i.test(msg.params.request.url)) {
        requests.push(msg.params.request.url);
      }
    }
  });
  function failPending(error) {
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
    pending.clear();
  }
  function command(method, params = {}, browser = false) {
    const message = { id: ++id, method, params };
    if (!browser) message.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, timer: setTimeout(() => {
        pending.delete(message.id);
        reject(new Error('DevTools timeout: ' + method));
      }, 10000) });
      chrome.stdio[3].write(JSON.stringify(message) + '\0');
    });
  }
  async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 70; i++) {
      if (await evaluate(expression)) return;
      await pause(35);
    }
    throw new Error('Timed out waiting for ' + expression);
  }
  // Real document buttons and links are activated in their browser DOM.
  async function activate(selector) {
    await evaluate('(() => { const el=document.querySelector(' + JSON.stringify(selector) +
      '); if(!el || el.disabled || !el.getClientRects().length) throw Error("Unavailable control"); el.click(); })()');
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  }
  async function key(name) {
    const codes = { ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38 };
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: codes[name] });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: codes[name] });
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  }
  async function screenshot(file) {
    if (!capture) return;
    const size = (await command('Page.getLayoutMetrics')).cssContentSize;
    const shot = await command('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 }
    });
    await fs.writeFile(path.join(project, 'screenshots', file), Buffer.from(shot.data, 'base64'));
  }
  async function downloaded(name) {
    for (let i = 0; i < 70; i++) {
      try {
        return await fs.readFile(path.join(downloadPath, name), 'utf8');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await pause(35);
      }
    }
    throw new Error('Download did not complete: ' + name);
  }
  async function dimensions(width, height, deviceScaleFactor, mobile = false) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
  }

  try {
    const version = await command('Browser.getVersion', {}, true);
    console.log(version.product + ' on Windows · ' + process.version);
    const { targetId } = await command('Target.createTarget', { url: 'about:blank' }, true);
    ({ sessionId } = await command('Target.attachToTarget', { targetId, flatten: true }, true));
    for (const domain of ['Page', 'Runtime', 'Network', 'Log']) await command(domain + '.enable');
    await command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath }, true);
    await dimensions(1440, 900, 1.5);
    await command('Page.navigate', { url: pathToFileURL(path.join(project, 'index.html')).href });
    await until('document.readyState === "complete" && !!document.querySelector("#map-area canvas")');
    assert.equal(await evaluate('location.protocol'), 'file:');
    assert.match(await evaluate('document.getElementById("metrics").innerText'), /42\.7 °C[\s\S]*19\.4 %/);
    assert.match(await evaluate('document.querySelector(".synthetic").innerText'), /Synthetic Data/);
    await screenshot('01-simulator-baseline.png');
    console.log('PASS offline file launch, synthetic label and baseline metrics');

    const mapHash = () => evaluate('document.querySelector("#map-area canvas").toDataURL()');
    const images = new Set([await mapHash()]);
    for (const layer of ['veg', 'impervious', 'use', 'diff', 'surface']) {
      await activate('[data-layer="' + layer + '"]');
      assert.equal(await evaluate('document.querySelector("[data-layer][aria-pressed=true]").dataset.layer'), layer);
      images.add(await mapHash());
    }
    assert.equal(images.size, 5);
    await activate('[data-view="base"]');
    assert.equal(await evaluate('document.querySelector(".map-tag").innerText'), 'Baseline');
    await activate('[data-view="current"]');
    const center = await evaluate('(() => { const r=document.querySelector("#map-area canvas").getBoundingClientRect();' +
      'return {x:r.left+r.width*0.49,y:r.top+r.height*0.375}; })()');
    await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...center });
    await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...center });
    const inspect = await evaluate('document.getElementById("inspect").innerText');
    assert.match(inspect, /R\d+ · C\d+[\s\S]*City centre[\s\S]*Baseline/);
    await evaluate('document.querySelector("#map-area canvas").focus()');
    await key('ArrowRight');
    assert.notEqual(await evaluate('document.getElementById("inspect").innerText'), inspect);
    console.log('PASS five map layers, baseline view, pointer and keyboard inspection');

    for (const [setting, keyName, expected] of [
      ['veg', 'ArrowRight', 1], ['building', 'ArrowLeft', -1],
      ['impervious', 'ArrowLeft', -1], ['albedo', 'ArrowRight', 1]
    ]) {
      await evaluate('document.getElementById("slider-' + setting + '").focus()');
      await key(keyName);
      assert.equal(await evaluate('document.getElementById("slider-' + setting + '").valueAsNumber'), expected);
    }
    await evaluate('document.getElementById("scope").value="industrial";' +
      'document.getElementById("scope").dispatchEvent(new Event("change",{bubbles:true}));');
    for (const preset of ['canopy', 'reflective', 'combined']) {
      await activate('[data-preset="' + preset + '"]');
      assert.equal(await evaluate('document.querySelector("[data-preset][aria-pressed=true]").dataset.preset'), preset);
      assert.equal(await evaluate('document.getElementById("scope").value'), 'industrial');
    }
    await activate('#reset');
    assert.equal(await evaluate('document.getElementById("scope").value'), 'developed');
    assert.match(await evaluate('document.getElementById("metrics").innerText'), /42\.7 °C/);
    await activate('[data-preset="combined"]');
    assert.match(await evaluate('document.getElementById("metrics").innerText'), /38\.6 °C[\s\S]*0\.0 %/);
    await activate('[data-view="split"]');
    assert.equal(await evaluate('document.querySelectorAll("#map-area canvas").length'), 2);
    await screenshot('02-scenario-comparison.png');
    console.log('PASS all sliders, scope, presets, reset and live side-by-side simulation');

    await activate('nav a[href="#analysis"]');
    await until('!!document.getElementById("histogram") && document.getElementById("histogram").width > 300');
    assert.equal(await evaluate('document.querySelectorAll("#analysis-page tbody tr").length'), 10);
    assert.match(await evaluate('document.getElementById("analysis-page").innerText'), /Pearson r.*causation/s);
    await screenshot('03-statistical-analysis.png');
    await activate('nav a[href="#method"]');
    assert.match(await evaluate('document.getElementById("method-page").innerText'), /Bisection[\s\S]*30 °C/);
    await activate('nav a[href="#planning"]');
    assert.match(await evaluate('document.getElementById("planning-page").innerText'), /No land meets/);
    await activate('[data-plan="targeted"]');
    await until('!!document.querySelector("[data-layer=planLayer][aria-pressed=true]")');
    assert.match(await evaluate('document.getElementById("map-legend").innerText'), /Hottest-first/);
    await activate('nav a[href="#planning"]');
    await activate('[data-plan="dispersed"]');
    await until('document.getElementById("map-legend").innerText.includes("Dispersed")');
    await activate('#reset');
    await activate('nav a[href="#planning"]');
    await until('!!document.querySelector("[data-locate]")');
    await screenshot('04-planning-hotspots.png');
    await activate('[data-locate]');
    await until('document.getElementById("inspect").innerText.includes("R")');
    assert.match(await evaluate('document.getElementById("inspect").innerText'), /Industrial/);
    console.log('PASS analysis, methodology, both treatment overlays and hotspot navigation');

    await activate('[data-preset="combined"]');
    await activate('#csv');
    const csv = await downloaded('urbanheat-synthetic-cells.csv');
    const lines = csv.trimEnd().split(/\r?\n/).map(line => line.split(','));
    assert.equal(lines.length, 6145);
    const input = M.generate();
    const active = M.evaluate(input, M.presets.combined);
    const base = M.evaluate(input);
    const fields = Object.fromEntries(lines[0].map((key, i) => [key, i]));
    for (let i = 0; i < input.length; i++) {
      const row = lines[i + 1], c = active[i], b = base[i];
      assert.equal(row.length, lines[0].length);
      assert.equal(row[fields.cell_id], String(i));
      assert.equal(row[fields.dataset], 'Synthetic Data');
      assert.equal(row[fields.scenario_surface_c], c.temp.toFixed(6));
      assert.equal(row[fields.baseline_surface_c], b.temp.toFixed(6));
      assert.equal(row[fields.scenario_hot_land], String(Number(c.type !== 'water' && c.temp >= M.HOT)));
    }
    await activate('#report');
    const report = await downloaded('urbanheat-scenario-report.html');
    assert.match(report, /Synthetic Data[\s\S]*data:image\/png;base64,[a-zA-Z0-9+/]{256}[\s\S]*Hottest-first greening/);
    assert.match(report, /38\.55 °C/);
    console.log('PASS complete CSV download and self-contained scenario report download');

    await dimensions(390, 844, 2, true);
    await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await activate('#language');
    assert.equal(await evaluate('document.documentElement.lang'), 'zh-CN');
    assert.match(await evaluate('document.querySelector("h1").innerText'), /城市地表热环境/);
    const touch = await evaluate('(() => {const r=document.querySelector("#map-area canvas").getBoundingClientRect();' +
      'return {x:r.left+r.width*0.49,y:r.top+r.height*0.375};})()');
    await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
    await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until('document.getElementById("inspect").innerText.includes("城市中心")');
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
    await screenshot('05-mobile-chinese.png');
    await activate('nav a[href="#analysis"]');
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
    await activate('nav a[href="#planning"]');
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
    await activate('#language');
    assert.equal(await evaluate('document.documentElement.lang'), 'en');
    await command('Page.navigate', { url: pathToFileURL(path.join(downloadPath, 'urbanheat-scenario-report.html')).href });
    await until('document.readyState === "complete" && !!document.querySelector("figure img")?.naturalWidth');
    assert.equal(await evaluate('document.querySelector("figure img").naturalWidth'), 1152);
    assert.match(await evaluate('document.body.innerText'), /38[.]55 °C.*Hottest-first greening/s);
    assert.deepEqual(issues, []);
    assert.deepEqual(requests, []);
    console.log('PASS mobile viewport, touch selection, both languages and no page errors / HTTP requests');
  } finally {
    chrome.kill();
    await pause(500);
    try {
      const target = await fs.realpath(scratch);
      const tempRoot = await fs.realpath(os.tmpdir());
      if (path.dirname(target) === tempRoot && path.basename(target).startsWith('urbanheat-check-')) {
        await fs.rm(target, { recursive: true, force: true, maxRetries: 2 });
      }
    } catch {
      console.log('Temporary Chrome profile remains at ' + scratch);
    }
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
