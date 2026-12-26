/* Deterministic synthetic geography and surface-energy calculations. */
(function (root) {
  'use strict';
  const W = 96, H = 64, CELL = 100, SEED = 20261226, HOT = 48;
  const classes = ['core', 'residential', 'industrial', 'park', 'water', 'fringe'];
  const controls = {
    veg: { min: 0, max: 30, test: 10 },
    building: { min: -25, max: 15, test: -10 },
    impervious: { min: -35, max: 15, test: -10 },
    albedo: { min: 0, max: 22, test: 10 }
  };
  const defaults = { veg: 0, building: 0, impervious: 0, albedo: 0, scope: 'developed' };
  const presets = {
    canopy: { ...defaults, veg: 20, impervious: -12 },
    reflective: { ...defaults, albedo: 16 },
    combined: { ...defaults, veg: 18, building: -8, impervious: -20, albedo: 12 }
  };
  const physics = { airC: 30, solar: 760, skyLW: 395, sigma: 5.670374419e-8 };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sq = x => x * x;
  const average = values => values.reduce((a, b) => a + b, 0) / values.length;

  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function river(x) {
    return 44 - 0.16 * x + 5.1 * Math.sin(x / 14 + 0.8) + 2.5 * Math.sin(x / 7 + 1.1);
  }

  function generate(seed = SEED) {
    const rng = random(seed);
    const noiseGrid = Array.from({ length: 15 * 11 }, rng);
    const ease = f => f * f * (3 - 2 * f);
    function noise(x, y) {
      const i = Math.floor(x / 7), j = Math.floor(y / 7);
      const u = ease(x / 7 - i), v = ease(y / 7 - j);
      const a = noiseGrid[j * 15 + i], b = noiseGrid[j * 15 + i + 1];
      const c = noiseGrid[(j + 1) * 15 + i], d = noiseGrid[(j + 1) * 15 + i + 1];
      return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v - 0.5;
    }
    const cells = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = noise(x, y), grain = rng() - 0.5;
        const core = sq((x - 47) / 16) + sq((y - 24) / 13);
        const industrial = sq((x - 74) / 17) + sq((y - 44) / 10);
        const parks = Math.min(
          sq((x - 25) / 12) + sq((y - 19) / 8),
          sq((x - 62) / 8) + sq((y - 14) / 7),
          sq((x - 33) / 12) + sq((y - 51) / 7)
        );
        const center = sq((x - 48) / 48) + sq((y - 32) / 31);
        const water = Math.abs(y - river(x)) < 1.35 + 0.45 * Math.sin(x / 16) ||
          sq((x - 16) / 8) + sq((y - 44) / 5) < 1 + n * 0.35;
        let type = 'residential';
        if (water) type = 'water';
        else if (parks < 1 + n * 0.7) type = 'park';
        else if (industrial < 1 + n * 0.55) type = 'industrial';
        else if (core < 1 + n * 0.65) type = 'core';
        else if (center > 0.87 + n * 0.7) type = 'fringe';
        const prior = {
          core: [0.10, 0.88, 0.53, 0.16], residential: [0.32, 0.59, 0.29, 0.21],
          industrial: [0.085, 0.88, 0.46, 0.17], park: [0.77, 0.12, 0.025, 0.19],
          water: [0, 0, 0, 0.08], fringe: [0.63, 0.20, 0.065, 0.22]
        }[type];
        const isRoad = !water && (Math.abs((x + 0.19 * y) % 11 - 4) < 0.6 ||
          Math.abs((y + 0.14 * x) % 10 - 3) < 0.55);
        const hardening = n * 0.23 + grain * 0.045 + (isRoad ? 0.055 : 0);
        const impervious = water ? 0 : clamp(prior[1] + hardening, 0.03, 0.97);
        const veg = water ? 0 : clamp(prior[0] - hardening * 0.88 + grain * 0.045, 0, 1 - impervious);
        const building = water ? 0 : clamp(prior[2] + n * 0.17 + grain * 0.027, 0, impervious);
        cells.push({ id: y * W + x, x, y, type, veg, impervious, building,
          albedo: clamp(prior[3] - n * 0.055 + grain * 0.035, 0.05, 0.9), road: isRoad });
      }
    }
    return cells;
  }

  function adjust(cell, params, local = null) {
    const developed = ['core', 'industrial', 'residential'].includes(cell.type);
    const eligible = params.scope === 'land' || (params.scope === 'developed' && developed) ||
      cell.type === params.scope;
    if (cell.type === 'water' || (!eligible && !local)) return cell;
    const shift = key => clamp(Number(params[key]) || 0, controls[key].min, controls[key].max) / 100;
    const building = clamp(cell.building + shift('building'), 0, 1);
    const impervious = clamp(cell.impervious + shift('impervious') - (local || 0), building, 1);
    const veg = clamp(cell.veg + shift('veg') + (local || 0), 0, 1 - impervious);
    const albedo = clamp(cell.albedo + shift('albedo'), 0.05, 0.9);
    return { ...cell, building, impervious, veg, albedo };
  }

  function energy(cell) {
    const water = cell.type === 'water';
    const { veg, impervious, building, albedo } = cell;
    const open = 1 - veg - impervious;
    const emissivity = water ? 0.985 : 0.94 * impervious + 0.98 * veg + 0.96 * open;
    const absorbed = (1 - albedo) * physics.solar * (1 - 0.22 * veg);
    const latent = water ? 365 : 325 * veg + 83 * open + 22 * impervious;
    const storage = water ? 225 : 95 * impervious + 38 * veg + 65 * open;
    const anthropogenic = 45 * building;
    const exchange = water ? 13 : 15 - 4 * building;
    return { emissivity, absorbed, latent, storage, anthropogenic, exchange };
  }

  function residual(t, e) {
    return e.absorbed + e.emissivity * (physics.skyLW - physics.sigma * (t + 273.15) ** 4) +
      e.anthropogenic - e.latent - e.storage - e.exchange * (t - physics.airC);
  }

  function surface(cell) {
    const e = energy(cell);
    let lo = -30, hi = 115;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (residual(mid, e) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function evaluate(cells, params = defaults, treatment = new Set()) {
    return cells.map(cell => {
      const c = adjust(cell, params, treatment.has(cell.id) ? 0.12 : null);
      return { ...c, temp: surface(c) };
    });
  }

  function summary(cells) {
    const land = cells.filter(c => c.type !== 'water');
    const temps = land.map(c => c.temp).sort((a, b) => a - b);
    const hot = land.filter(c => c.temp >= HOT).length;
    return { mean: average(temps), p95: temps[Math.ceil(temps.length * 0.95) - 1],
      hot, pct: 100 * hot / land.length, count: land.length, veg: average(land.map(c => c.veg)) };
  }

  function statistics(cells, baseline) {
    const land = cells.filter(c => c.type !== 'water');
    const baseLand = baseline.filter(c => c.type !== 'water');
    const low = 16, high = 76, step = 3;
    const bins = (high - low) / step;
    function histogram(list) {
      const counts = Array(bins).fill(0);
      for (const c of list) counts[clamp(Math.floor((c.temp - low) / step), 0, bins - 1)]++;
      return counts;
    }
    const vMean = average(land.map(c => c.veg)), tMean = average(land.map(c => c.temp));
    let cov = 0, v = 0, t = 0;
    for (const c of land) {
      cov += (c.veg - vMean) * (c.temp - tMean);
      v += sq(c.veg - vMean);
      t += sq(c.temp - tMean);
    }
    const groups = classes.map(type => {
      const active = cells.filter(c => c.type === type);
      const base = baseline.filter(c => c.type === type);
      return { type, n: active.length, baseline: average(base.map(c => c.temp)),
        current: average(active.map(c => c.temp)) };
    });
    return { low, high, step, baseline: histogram(baseLand), current: histogram(land), groups,
      pointSample: land.filter((_, i) => i % 5 === 0), r: cov / Math.sqrt(v * t) };
  }

  function sensitivity(cells, params, current) {
    return Object.entries(controls).map(([key, rule]) => {
      const original = Number(params[key]) || 0;
      const forward = original + rule.test;
      const step = forward >= rule.min && forward <= rule.max ? rule.test : -rule.test;
      const result = summary(evaluate(cells, { ...params, [key]: original + step }));
      return { key, step, delta: result.mean - current.mean, hot: result.pct - current.pct };
    });
  }

  function comparePlans(cells, baseline) {
    const eligible = baseline.filter(c => ['core', 'industrial', 'residential'].includes(c.type) &&
      c.impervious - c.building >= 0.12);
    const count = Math.min(360, eligible.length);
    const rank = [...eligible].sort((a, b) => b.temp - a.temp || a.id - b.id);
    const targeted = new Set(rank.slice(0, count).map(c => c.id));
    const dispersed = new Set(Array.from({ length: count }, (_, i) =>
      eligible[Math.floor((i + 0.5) * eligible.length / count)].id));
    const base = summary(baseline);
    const plans = [targeted, dispersed].map(mask => {
      const result = summary(evaluate(cells, defaults, mask));
      return { mask, count, area: count * 0.12 * CELL ** 2 / 1e6,
        meanDelta: result.mean - base.mean, hotDelta: result.pct - base.pct };
    });
    return { targeted: plans[0], dispersed: plans[1] };
  }

  function hotspots(cells, baseline) {
    const visited = new Uint8Array(cells.length);
    const result = [];
    for (const start of cells) {
      if (visited[start.id] || start.type === 'water' || start.temp < HOT) continue;
      const queue = [start];
      visited[start.id] = 1;
      let peak = start, total = 0, delta = 0;
      const types = Object.fromEntries(classes.map(key => [key, 0]));
      for (let i = 0; i < queue.length; i++) {
        const c = queue[i];
        total += c.temp;
        delta += c.temp - baseline[c.id].temp;
        types[c.type]++;
        if (c.temp > peak.temp) peak = c;
        for (const [x, y] of [[c.x - 1, c.y], [c.x + 1, c.y], [c.x, c.y - 1], [c.x, c.y + 1]]) {
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          const n = cells[y * W + x];
          if (visited[n.id] || n.type === 'water' || n.temp < HOT) continue;
          visited[n.id] = 1;
          queue.push(n);
        }
      }
      result.push({ peak, count: queue.length, mean: total / queue.length,
        change: delta / queue.length, type: classes.reduce((a, b) => types[b] > types[a] ? b : a) });
    }
    return result.sort((a, b) => b.count - a.count || b.peak.temp - a.peak.temp || a.peak.id - b.peak.id);
  }

  const api = { W, H, CELL, SEED, HOT, classes, controls, defaults, presets, physics, clamp, generate,
    adjust, energy, residual, surface, evaluate, summary, statistics, sensitivity, comparePlans, hotspots };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UrbanHeat = api;
})(globalThis);
