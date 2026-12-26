'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/model');
const city = M.generate();
const baseline = M.evaluate(city);
const summary = M.summary(baseline);
const tolerance = 1e-9;

function near(actual, expected, limit = tolerance) {
  assert.ok(Math.abs(actual - expected) < limit, String(actual) + ' vs ' + expected);
}

test('fixed seed reproduces all cells and supports explicit alternate seeds', () => {
  assert.deepEqual(city, M.generate(M.SEED));
  assert.notDeepEqual(city, M.generate(M.SEED + 1));
  assert.equal(city.length, 6144);
  assert.equal(new Set(city.map(c => c.id)).size, city.length);
  for (const c of city) assert.equal(c.id, c.y * M.W + c.x);
  assert.deepEqual([...new Set(city.map(c => c.type))].sort(), M.classes.slice().sort());
});

test('baseline and every slider corner enforce coverage and keep the model in its bracket', () => {
  const names = Object.keys(M.controls);
  for (const scope of ['developed', 'land', 'core', 'residential', 'industrial', 'park', 'fringe']) {
    for (let corner = 0; corner < 16; corner++) {
      const params = { scope };
      names.forEach((k, i) => { params[k] = M.controls[k][corner & (1 << i) ? 'max' : 'min']; });
      for (const c of M.evaluate(city, params)) {
        assert.ok(c.veg >= 0 && c.impervious >= 0 && c.veg + c.impervious <= 1 + tolerance);
        assert.ok(c.building >= 0 && c.building <= c.impervious + tolerance);
        assert.ok(c.albedo >= 0.05 && c.albedo <= 0.9);
        const e = M.energy(c);
        assert.ok(M.residual(-30, e) > 0 && M.residual(115, e) < 0);
        near(M.residual(c.temp, e), 0, 1e-6);
        assert.ok(c.temp > 16 && c.temp < 76);
        if (c.type === 'water' || M.classes.includes(scope) && c.type !== scope) {
          assert.deepEqual(c, baseline[c.id]);
        }
      }
    }
  }
});

test('isolated surface-energy calculation matches an independently evaluated balance', () => {
  const c = { type: 'park', veg: 0.45, impervious: 0.25, building: 0.1, albedo: 0.28 };
  const temp = M.surface(c);
  const emission = 0.25 * 0.94 + 0.45 * 0.98 + 0.30 * 0.96;
  const gain = 760 * 0.72 * 0.901 + emission * 395 + 4.5;
  const loss = emission * 5.670374419e-8 * (temp + 273.15) ** 4 +
    0.45 * 325 + 0.30 * 83 + 0.25 * 22 + 0.25 * 95 + 0.45 * 38 + 0.30 * 65 +
    14.6 * (temp - 30);
  near(gain, loss, 1e-6);
});

test('baseline identity, realistic ordering under the assumptions and active treatment signs', () => {
  assert.deepEqual(M.evaluate(city, M.defaults), baseline);
  const results = M.statistics(baseline, baseline);
  const group = key => results.groups.find(g => g.type === key).baseline;
  assert.ok(group('core') > group('residential') && group('industrial') > group('residential'));
  assert.ok(group('residential') > group('park') && group('park') > group('water'));
  const checks = M.sensitivity(city, M.defaults, summary);
  assert.equal(checks.length, 4);
  for (const x of checks) assert.ok(x.delta < 0, x.key);
  assert.ok(M.summary(M.evaluate(city, M.presets.combined)).pct < summary.pct);
  const max = { ...M.defaults, veg: 30, building: -25, impervious: -35, albedo: 22 };
  assert.deepEqual(M.sensitivity(city, max, M.summary(M.evaluate(city, max))).map(s => s.step), [-10, 10, 10, -10]);
});

test('counts, histogram, threshold and four-edge hotspot membership reconcile', () => {
  assert.equal(summary.count, 5790);
  assert.equal(summary.hot, 1125);
  near(summary.mean, 42.67720134635572);
  const stats = M.statistics(baseline, baseline);
  assert.equal(stats.current.reduce((a, b) => a + b), summary.count);
  const clusters = M.hotspots(baseline, baseline);
  assert.equal(clusters.reduce((n, c) => n + c.count, 0), summary.hot);
  assert.ok(clusters.every(c => c.peak.temp >= M.HOT && c.mean >= M.HOT && c.change === 0));
  const diagonal = baseline.map(c => ({ ...c, temp: M.HOT - 1 }));
  for (const id of [0, M.W + 1]) diagonal[id].temp = M.HOT;
  assert.equal(M.hotspots(diagonal, diagonal).length, 2);
});

test('planning strategies convert identical area with no building or water changes', () => {
  const { targeted, dispersed } = M.comparePlans(city, baseline);
  near(targeted.area, 0.432);
  near(targeted.area, dispersed.area);
  assert.ok(targeted.meanDelta < dispersed.meanDelta);
  assert.ok(dispersed.hotDelta < targeted.hotDelta);
  assert.notDeepEqual(targeted.mask, dispersed.mask);
  for (const p of [targeted, dispersed]) {
    assert.equal(p.count, p.mask.size);
    const run = M.evaluate(city, M.defaults, p.mask);
    for (const c of run) {
      const b = baseline[c.id];
      if (!p.mask.has(c.id)) assert.deepEqual(c, b);
      else {
        assert.ok(['core', 'industrial', 'residential'].includes(c.type));
        near(c.veg - b.veg, 0.12);
        near(b.impervious - c.impervious, 0.12);
        assert.equal(c.building, b.building);
        assert.equal(c.albedo, b.albedo);
      }
    }
  }
});
