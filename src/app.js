'use strict';
const M = UrbanHeat;
const $ = id => document.getElementById(id);
const city = M.generate();
const baseline = M.evaluate(city);
const baseSummary = M.summary(baseline);
const plans = M.comparePlans(city, baseline);
const pages = ['map', 'analysis', 'planning', 'method'];
let lang = 'en', layer = 'surface', view = 'current', selected = null, activePlan = null;
let params = { ...M.defaults }, current = baseline, metrics = baseSummary, queued = 0, noticeTimer = 0;
let page = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'map';
const t = key => labels[lang][key];
const format = (value, digits = 1) => value.toFixed(digits);
const signed = (value, digits = 1) => Math.abs(value) < 0.5 * 10 ** -digits
  ? (0).toFixed(digits)
  : (value < 0 ? '−' : '+') + Math.abs(value).toFixed(digits);
const colorDelta = n => n < -0.005 ? 'cool' : n > 0.005 ? 'heat' : '';
const tab = (key, group, active) =>
  '<button type="button" data-' + group + '="' + key + '" aria-pressed="' + active + '">' + t(key) + '</button>';
const cellName = c => 'R' + String(c.y + 1).padStart(2, '0') + ' · C' + String(c.x + 1).padStart(2, '0');

function metricsMarkup() {
  const specs = [
    ['mean', metrics.mean, baseSummary.mean, '°C', '°C'],
    ['hot', metrics.pct, baseSummary.pct, '%', t('pp')],
    ['p95', metrics.p95, baseSummary.p95, '°C', '°C']
  ];
  return specs.map(([name, value, base, unit, deltaUnit]) =>
    '<div class="metric"><span>' + t(name) + '</span><strong>' + format(value) + ' ' + unit +
    '</strong><small title="' + t('deltaNote') + '" class="' + colorDelta(value - base) + '">Δ ' +
    signed(value - base) + ' ' + deltaUnit + '</small></div>').join('');
}

function buildControls() {
  $('scope').innerHTML = ['developed', 'land', 'core', 'residential', 'industrial', 'park', 'fringe']
    .map(key => '<option value="' + key + '">' + t(key) + '</option>').join('');
  $('sliders').innerHTML = Object.entries(M.controls).map(([key, rule]) =>
    '<div class="slider"><div><label for="slider-' + key + '">' + t(key) +
    '</label><output id="value-' + key + '" for="slider-' + key + '"></output></div>' +
    '<input type="range" id="slider-' + key + '" data-control="' + key + '" min="' +
    rule.min + '" max="' + rule.max + '" step="1"><div class="ticks"><span>' + signed(rule.min, 0) +
    '</span><span>' + signed(rule.max, 0) + ' ' + t('pp') + '</span></div></div>').join('');
  $('presets').innerHTML = Object.keys(M.presets).map(key => tab(key, 'preset', false)).join('');
  syncControls();
}

function syncControls() {
  $('scope').value = params.scope;
  for (const key of Object.keys(M.controls)) {
    const slider = $('slider-' + key);
    const display = signed(params[key], 0) + ' ' + t('pp');
    slider.value = params[key];
    slider.setAttribute('aria-valuetext', display);
    $('value-' + key).textContent = display;
  }
  for (const b of $('presets').querySelectorAll('button')) {
    const preset = M.presets[b.dataset.preset];
    b.setAttribute('aria-pressed', Object.keys(M.controls).every(k => preset[k] === params[k]));
  }
}

function renderMapChrome() {
  $('layers').innerHTML = ['surface', 'diff', 'veg', 'impervious', 'use']
    .map(key => tab(key, 'layer', layer === key)).join('');
  if (activePlan) $('layers').insertAdjacentHTML('beforeend', tab('planLayer', 'layer', layer === 'planLayer'));
  $('views').innerHTML = ['base', 'current', 'split'].map(key => tab(key, 'view', view === key)).join('');
  for (const b of $('views').querySelectorAll('button')) b.disabled = layer === 'diff' || layer === 'planLayer';
  $('views').hidden = layer === 'diff' || layer === 'planLayer';
  const modes = layer === 'diff' || layer === 'planLayer' ? [layer] : view === 'split' ? ['base', 'current'] : [view];
  $('map-area').classList.toggle('split', modes.length === 2);
  $('map-area').innerHTML = modes.map(mode => '<div class="map-frame"><canvas width="1152" height="768" tabindex="0" data-mode="' +
    mode + '" aria-label="' + t(mode) + ' · ' + t(layer) + ' · ' + t('query') +
    '"></canvas><span class="map-tag">' + t(mode) + '</span></div>').join('');
  const legend = $('map-legend');
  const discrete = layer === 'use' || layer === 'planLayer';
  legend.classList.toggle('discrete', discrete);
  if (layer === 'use') {
    legend.innerHTML = '<div class="map-key">' + M.classes.map(key =>
      '<span class="legend-item"><i class="swatch" style="background:' + landColors[key] + '"></i>' + t(key) + '</span>').join('') + '</div>';
  } else if (layer === 'planLayer') {
    legend.innerHTML = '<div class="map-key"><span class="legend-item"><i class="swatch" style="background:#e3fb72"></i>' +
      t('selected') + ' · ' + t(activePlan) + '</span><span class="legend-label">' + t('planPreview') + '</span></div>';
  } else {
    const s = palettes[layer];
    const labels = layer === 'surface' ? ['≤26', '34', '42', '50', '≥58 °C'] :
      layer === 'diff' ? ['≤−10', '−5', '0', '+5', '≥+10 °C'] : ['0', '25', '50', '75', '100%'];
    const legendKey = { veg: 'legendVeg', impervious: 'legendImp', surface: 'fixedScale', diff: 'changeScale' }[layer];
    legend.innerHTML = '<div><div class="ramp" style="background:linear-gradient(90deg,' + s.stops.join(',') +
      ')"></div><div class="ticks">' + labels.map(x => '<span>' + x + '</span>').join('') +
      '</div></div><div class="map-key"><span class="legend-label">' + t(legendKey) +
      '</span>' + (layer === 'surface' ? '' : '<span class="legend-item"><i class="swatch" style="background:' +
        landColors.water + '"></i>' + t('water') + '</span>') + '</div>';
  }
  paintMap();
}

function paintMap() {
  for (const canvas of $('map-area').querySelectorAll('canvas')) {
    const mode = canvas.dataset.mode;
    drawMap(canvas, mode === 'base' || mode === 'planLayer' ? baseline : current, baseline,
      mode === 'planLayer' ? 'surface' : layer, selected, mode === 'planLayer' ? plans[activePlan].mask : null, t);
  }
  const target = $('inspect');
  if (selected === null) {
    target.textContent = t('query');
    return;
  }
  const b = baseline[selected], c = current[selected];
  const shown = (view === 'base' && layer !== 'diff') || layer === 'planLayer' ? b : c;
  const fields = ['veg', 'building', 'impervious', 'albedo'];
  target.innerHTML = '<b>' + cellName(c) + ' · ' + t(c.type) + '</b><span>' +
    t('eas') + ' ' + (c.x + 0.5) * M.CELL + ' m / ' + t('nor') + ' ' + (M.H - c.y - 0.5) * M.CELL +
    ' m</span><span>' + t('base') + ' ' + format(b.temp) + ' °C → ' + t('current') + ' ' +
    format(c.temp) + ' °C <b class="' + colorDelta(c.temp - b.temp) + '">(' + signed(c.temp - b.temp) +
    ' °C)</b></span>' + fields.map(k => '<span>' + t(k) + ' <b>' +
      (view === 'split' && !['diff', 'planLayer'].includes(layer)
        ? format(b[k] * 100) + '% → ' + format(c[k] * 100)
        : format(shown[k] * 100)) + '%</b></span>').join('');
}

function table(headers, rows) {
  return '<div class="table-wrap"><table><thead><tr>' + headers.map(h => '<th scope="col">' + h +
    '</th>').join('') + '</tr></thead><tbody>' + rows.map(row => '<tr>' +
      row.map((v, i) => '<td' + (i ? ' class="num"' : '') + '>' + v + '</td>').join('') +
      '</tr>').join('') + '</tbody></table></div>';
}

function groupTable(stats) {
  return table(['classes', 'count', 'baselineC', 'currentC', 'dMean'].map(t), stats.groups.map(g =>
    ['<i class="swatch" style="background:' + landColors[g.type] + '"></i> ' + t(g.type), g.n,
      format(g.baseline, 2), format(g.current, 2), signed(g.current - g.baseline, 2)]));
}

function sensitivityTable() {
  return table(['params', 'shift', 'dMean', 'dHot'].map(t), M.sensitivity(city, params, metrics).map(s =>
    [t(s.key), signed(s.step, 0), signed(s.delta, 2), signed(s.hot, 2)]));
}

function renderAnalysis() {
  const s = M.statistics(current, baseline);
  $('analysis-page').innerHTML = '<h2>' + t('analysis') + '</h2><p>' + t('analysisIntro') + '</p><div class="charts">' +
    '<article class="chart"><h3>' + t('histogram') + '</h3><p>' + t('histNote') +
    '</p><canvas id="histogram" role="img" aria-label="' + t('histogram') + ' · ' + t('histNote') +
    '"></canvas></article><article class="chart"><h3>' + t('scatter') + '</h3><p>' + t('scatterNote') +
    ' = <b>' + format(s.r, 3) + '</b> · ' + t('points') + '</p><canvas id="scatter" role="img" aria-label="' +
    t('scatter') + ' · r = ' + format(s.r, 3) + '"></canvas></article><article class="chart"><h3>' + t('groups') +
    '</h3>' + groupTable(s) + '</article><article class="chart"><h3>' + t('sensitivity') + '</h3><p>' +
    t('sensNote') + '</p>' + sensitivityTable() + '</article></div><div class="callout"><p>' + t('correlation') + '</p></div>';
  drawHistogram($('histogram'), s, t('landCells'));
  drawScatter($('scatter'), s, t('legendVeg'));
}

function clusterTable(buttons) {
  const clusters = M.hotspots(current, baseline);
  if (!clusters.length) return '<p>' + t('noHot') + '</p>';
  const headers = ['rank', 'district', 'area', 'peak', 'dMean', 'locate'].map(t);
  return table(headers, clusters.slice(0, 8).map((c, i) => [
    i + 1, t(c.type), format(c.count * M.CELL ** 2 / 1e6, 2), format(c.peak.temp, 2), signed(c.change, 2),
    buttons ? '<button class="quiet" type="button" data-locate="' + c.peak.id + '">' + t('show') + ' ' +
      cellName(c.peak) + '</button>' : cellName(c.peak)
  ]));
}

function plansTable() {
  return table([t('planning'), t('count'), t('area'), t('dMean'), t('dHot')], Object.entries(plans)
    .map(([key, p]) => [t(key), p.count, format(p.area, 3), signed(p.meanDelta, 3), signed(p.hotDelta, 3)]));
}

function planInterpretation() {
  const mean = plans.targeted.meanDelta <= plans.dispersed.meanDelta ? 'targeted' : 'dispersed';
  const hot = plans.targeted.hotDelta <= plans.dispersed.hotDelta ? 'targeted' : 'dispersed';
  return t('planChoice')(t(mean), t(hot)) + ' ' + t('advice');
}

function renderPlanning() {
  $('planning-page').innerHTML = '<h2>' + t('planning') + '</h2><p>' + t('planningIntro') +
    '</p><div class="plan-grid">' + Object.entries(plans).map(([key, p]) => '<article class="plan-card"><h3>' +
      t(key) + '</h3><p>' + p.count + ' ' + t('treated') + ' · ' + format(p.area, 3) + ' ' + t('conversion') +
      '</p><strong>' + signed(p.meanDelta, 3) + ' °C</strong><p>' + t('dMean') + ' · ' + t('dHot') + ' ' +
      signed(p.hotDelta, 3) + '</p><button class="quiet" type="button" data-plan="' + key + '">' + t('showPlan') +
      '</button></article>').join('') + '</div><p>' + t('planBasis') + '</p><h3 class="section-title">' +
    t('cluster') + '</h3><p>' + t('clusterNote') + '</p>' + clusterTable(true) +
    '<div class="callout"><h3>' + t('priorities') + '</h3><p>' + planInterpretation() + '</p></div>';
}

function renderMethod() {
  $('method-page').innerHTML = '<h2>' + t('method') + '</h2><p>' + t('methodIntro') +
    '</p><div class="method-grid">' + ['geography', 'equation', 'forces', 'limits'].map(key =>
      '<article class="sheet"><h3>' + t(key) + '</h3>' +
      (key === 'equation' ? '<p class="formula">0 = Sabs + ε(L↓ − σTₖ⁴) + QF − LE − G − h(Ts − Ta)</p>' : '') +
      '<p>' + t({ geography: 'geographyText', equation: 'equationText', forces: 'forceText', limits: 'limitText' }[key]) +
      '</p></article>').join('') + '</div><p class="section-title">' + t('source') +
    ' · <a href="https://www.epa.gov/heatislands/what-are-heat-islands" target="_blank" rel="noopener">U.S. EPA</a> · ' +
    '<a href="https://doi.org/10.1002/qj.49710845502" target="_blank" rel="noopener">Oke (1982)</a></p>';
}

function renderPage() {
  for (const key of pages) {
    const section = $(key + '-page');
    section.hidden = key !== page;
  }
  for (const link of $('nav').querySelectorAll('a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('metrics').innerHTML = metricsMarkup();
  if (page === 'map') renderMapChrome();
  if (page === 'analysis') renderAnalysis();
  if (page === 'planning') renderPlanning();
  if (page === 'method') renderMethod();
}

function translate() {
  $('notice').hidden = true;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = 'UrbanHeat Lab — ' + t('hero');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('language').textContent = lang === 'en' ? '中文' : 'English';
  $('language').setAttribute('aria-label', lang === 'en' ? 'Switch to Chinese' : '切换为英文');
  $('nav').setAttribute('aria-label', lang === 'en' ? 'Workspace' : '工作区');
  $('layers').setAttribute('aria-label', lang === 'en' ? 'Map layer' : '地图图层');
  $('views').setAttribute('aria-label', lang === 'en' ? 'Map comparison' : '地图对照');
  $('nav').innerHTML = pages.map(key => '<a href="#' + key + '">' + t(key) + '</a>').join('');
  buildControls();
  renderPage();
}

function recalculate() {
  if (queued) cancelAnimationFrame(queued);
  queued = 0;
  current = M.evaluate(city, params);
  metrics = M.summary(current);
  $('metrics').innerHTML = metricsMarkup();
  if (page === 'map') paintMap();
}

function requestCalculation() {
  syncControls();
  if (layer === 'planLayer') {
    layer = 'surface';
    renderMapChrome();
  }
  if (!queued) queued = requestAnimationFrame(recalculate);
}

function download(body, name, mime) {
  const href = URL.createObjectURL(new Blob([body], { type: mime }));
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
  const notice = $('notice');
  notice.textContent = t('downloaded') + ' · ' + name;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 3600);
}

function exportCSV() {
  if (queued) recalculate();
  const fields = ['veg', 'impervious', 'building', 'albedo'];
  const header = ['dataset', 'seed', 'cell_id', 'row_0', 'col_0', 'easting_m', 'northing_m', 'cell_area_m2',
    'land_use', 'baseline_surface_c', 'scenario_surface_c', 'delta_surface_c', 'baseline_hot_land', 'scenario_hot_land',
    ...fields.flatMap(k => ['baseline_' + k + '_fraction', 'scenario_' + k + '_fraction']),
    'scope', ...Object.keys(M.controls).map(k => 'requested_' + k + '_pp'), 'hot_threshold_c'];
  const rows = current.map(c => {
    const b = baseline[c.id];
    return ['Synthetic Data', M.SEED, c.id, c.y, c.x, (c.x + 0.5) * M.CELL, (M.H - c.y - 0.5) * M.CELL,
      M.CELL ** 2, c.type, format(b.temp, 6), format(c.temp, 6), format(c.temp - b.temp, 6),
      Number(c.type !== 'water' && b.temp >= M.HOT), Number(c.type !== 'water' && c.temp >= M.HOT),
      ...fields.flatMap(k => [format(b[k], 6), format(c[k], 6)]), params.scope,
      ...Object.keys(M.controls).map(k => params[k]), M.HOT].join(',');
  });
  download([header.join(','), ...rows].join('\r\n') + '\r\n', 'urbanheat-synthetic-cells.csv', 'text/csv;charset=utf-8');
}

function exportReport() {
  if (queued) recalculate();
  const stats = M.statistics(current, baseline);
  const map = document.createElement('canvas');
  map.width = 1152;
  map.height = 768;
  drawMap(map, current, baseline, 'surface', null, null, t);
  const bins = stats.current.map((n, i) => {
    const lo = stats.low + i * stats.step, hi = lo + stats.step;
    const label = i === 0 ? '< ' + hi : i === stats.current.length - 1 ? '≥ ' + lo : lo + ' – < ' + hi;
    return [label.replaceAll('<', '&lt;'), stats.baseline[i], n];
  });
  const requested = Object.keys(M.controls).map(k => [t(k), signed(params[k], 0) + ' ' + t('pp')]);
  const headline = [['mean', baseSummary.mean, metrics.mean, '°C'], ['hot', baseSummary.pct, metrics.pct, '%'],
    ['p95', baseSummary.p95, metrics.p95, '°C'], ['cover', baseSummary.veg * 100, metrics.veg * 100, '%']];
  const doc = '<!doctype html><html lang="' + document.documentElement.lang +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>UrbanHeat Lab · ' +
    t('document') + '</title><style>body{font:16px system-ui;color:#233138;max-width:56rem;margin:2rem auto;padding:0 1rem}' +
    'img{width:100%;height:auto}h2{margin-top:1.5em}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%}' +
    'th,td{padding:.35rem .5rem;border-bottom:1px solid #bfc8cb;text-align:left}p{line-height:1.5}' +
    '.swatch{display:inline-block;width:.7em;height:.7em}@media print{body{margin:0}figure{break-inside:avoid}}</style>' +
    '<h1>UrbanHeat Lab · ' + t('document') + '</h1><p><strong>' + t('synthetic') + '</strong> · ' +
    new Date().toISOString() + ' · ' + t('footer') + '</p><p>' + t('intro') + ' ' + t('thresholdNote') +
    '</p><h2>' + t('params') + '</h2><p>' + t('scope') + ' · ' + t(params.scope) + '</p>' +
    table([t('params'), t('shift')], requested) + '<h2>' + t('analysis') + '</h2>' +
    table([t('analysis'), t('base'), t('current'), 'Δ'], headline.map(([key, b, c, unit]) =>
      [t(key), format(b, 2) + ' ' + unit, format(c, 2) + ' ' + unit,
        signed(c - b, 2) + ' ' + (unit === '%' ? t('pp') : unit)])) +
    '<figure><img src="' + map.toDataURL('image/png') + '" alt="' + t('reportMap') + '"><figcaption>' + t('reportMap') +
    ' · ≤26 / 34 / 42 / 50 / ≥58 °C</figcaption></figure><h2>' + t('histogram') + '</h2>' +
    table(['°C', t('base'), t('current')], bins) + '<p>' + t('scatterNote') + ' = ' + format(stats.r, 3) +
    '. ' + t('correlation') + '</p><h2>' + t('groups') + '</h2>' + groupTable(stats) +
    '<h2>' + t('sensitivity') + '</h2><p>' + t('sensNote') + '</p>' + sensitivityTable() +
    '<h2>' + t('planning') + '</h2><p>' + t('planBasis') + '</p>' + plansTable() +
    '<h2>' + t('cluster') + '</h2><p>' + t('clusterNote') + '</p>' + clusterTable(false) +
    '<p>' + planInterpretation() + '</p><h2>' + t('limits') + '</h2><p>' + t('forceText') + ' ' + t('limitText') + '</p></html>';
  download(doc, 'urbanheat-scenario-report.html', 'text/html;charset=utf-8');
}

$('language').addEventListener('click', () => {
  lang = lang === 'en' ? 'zh' : 'en';
  translate();
});
$('scope').addEventListener('change', e => {
  params.scope = e.target.value;
  requestCalculation();
});
$('sliders').addEventListener('input', e => {
  const key = e.target.dataset.control;
  if (!key) return;
  params[key] = Number(e.target.value);
  requestCalculation();
});
$('presets').addEventListener('click', e => {
  const key = e.target.closest('button')?.dataset.preset;
  if (!key) return;
  params = { ...M.presets[key], scope: params.scope };
  requestCalculation();
});
$('reset').addEventListener('click', () => {
  params = { ...M.defaults };
  requestCalculation();
});
for (const group of ['layer', 'view']) {
  $(group + 's').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (group === 'layer') layer = btn.dataset.layer;
    else view = btn.dataset.view;
    renderMapChrome();
    $(group + 's').querySelector('[aria-pressed="true"]')?.focus();
  });
}
$('map-area').addEventListener('click', e => {
  if (e.target.tagName !== 'CANVAS') return;
  const rect = e.target.getBoundingClientRect();
  const x = M.clamp(Math.floor((e.clientX - rect.left) / rect.width * M.W), 0, M.W - 1);
  const y = M.clamp(Math.floor((e.clientY - rect.top) / rect.height * M.H), 0, M.H - 1);
  selected = y * M.W + x;
  paintMap();
});
$('map-area').addEventListener('keydown', e => {
  const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!steps[e.key]) return;
  e.preventDefault();
  const c = city[selected ?? Math.floor(M.H / 2) * M.W + Math.floor(M.W / 2)];
  const [dx, dy] = steps[e.key];
  selected = M.clamp(c.y + dy, 0, M.H - 1) * M.W + M.clamp(c.x + dx, 0, M.W - 1);
  paintMap();
});
$('planning-page').addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.plan) {
    activePlan = btn.dataset.plan;
    layer = 'planLayer';
    selected = null;
  } else {
    selected = Number(btn.dataset.locate);
    layer = 'surface';
    view = 'current';
  }
  location.hash = 'map';
});
$('csv').addEventListener('click', exportCSV);
$('report').addEventListener('click', exportReport);
window.addEventListener('hashchange', () => {
  if (queued) recalculate();
  page = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'map';
  renderPage();
});
window.addEventListener('resize', () => {
  if (page === 'map') paintMap();
  if (page === 'analysis') {
    const stats = M.statistics(current, baseline);
    drawHistogram($('histogram'), stats, t('landCells'));
    drawScatter($('scatter'), stats, t('legendVeg'));
  }
});
translate();
