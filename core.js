/* Energy Cost: pure logic (no DOM), shared by the app and the Node tests.
   All times are absolute instants (ms since epoch). Wall-clock time is always mainland Portugal
   (Europe/Lisbon: WET, UTC+0 in winter; WEST, UTC+1 in summer, EU rule), computed here directly
   so results never depend on the device's own time zone. */

export const MIN = 60000;
export const DAY_MIN = 1440;

/* ---------- Europe/Lisbon clock ---------- */

function lastSundayUTC(year, month) { // month 0-11, returns day of month
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Summer time (hora legal de verão) runs from 01:00 UTC on the last Sunday of March
    to 01:00 UTC on the last Sunday of October. */
export function dstBounds(year) {
  return [Date.UTC(year, 2, lastSundayUTC(year, 2), 1), Date.UTC(year, 9, lastSundayUTC(year, 9), 1)];
}

/** Lisbon offset from UTC in minutes (0 or 60). */
export function lisbonOffset(t) {
  const y = new Date(t).getUTCFullYear();
  const [a, b] = dstBounds(y);
  return t >= a && t < b ? 60 : 0;
}

/** Wall-clock parts in Lisbon. dow: 0 Sunday … 6 Saturday. min: minutes since local midnight. */
export function lisbon(t) {
  const off = lisbonOffset(t);
  const d = new Date(t + off * MIN);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay(),
    h: d.getUTCHours(), mi: d.getUTCMinutes(), min: d.getUTCHours() * 60 + d.getUTCMinutes(),
    summer: off === 60, off,
  };
}

/** The instant of a Lisbon wall-clock time. For the October repeated hour it returns the first one;
    for the skipped March hour it returns the instant one hour later on the clock. */
export function fromLisbon(y, m, d, h = 0, mi = 0) {
  const base = Date.UTC(y, m, d, h, mi);
  const summerGuess = base - 60 * MIN;
  if (lisbonOffset(summerGuess) === 60) return summerGuess;
  return base;
}

/** Start of the Lisbon day containing t, and the start of the next one (days can be 23 or 25 h long). */
export function lisbonDay(t) {
  const p = lisbon(t);
  const start = fromLisbon(p.y, p.m, p.d);
  const n = new Date(Date.UTC(p.y, p.m, p.d + 1));
  const end = fromLisbon(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
  return { start, end };
}

export const pad2 = n => String(n).padStart(2, '0');
export const hhmm = t => { const p = lisbon(t); return pad2(p.h) + ':' + pad2(p.mi); };
export const isoDate = t => { const p = lisbon(t); return p.y + '-' + pad2(p.m + 1) + '-' + pad2(p.d); };

/* ---------- ERSE time periods, mainland Portugal, BTN ---------- */
// Each day map: [startMinute, level] sorted, covering 0..1440. Levels: v = vazio, c = cheias, p = ponta.
// Fora de vazio (two-period tariffs) = cheias + ponta, as the regulation defines it.
const H = (h, m = 0) => h * 60 + m;

export const SCHEDULES = {
  // In force since 2024 (Regulamento Tarifário; ERSE "Períodos horários na energia elétrica em Portugal").
  current: {
    label: 'Current ERSE periods',
    daily: {
      winter: { all: [[0, 'v'], [H(8), 'c'], [H(9), 'p'], [H(10, 30), 'c'], [H(18), 'p'], [H(20, 30), 'c'], [H(22), 'v']] },
      summer: { all: [[0, 'v'], [H(8), 'c'], [H(10, 30), 'p'], [H(13), 'c'], [H(19, 30), 'p'], [H(21), 'c'], [H(22), 'v']] },
    },
    weekly: {
      winter: {
        wd: [[0, 'v'], [H(7), 'c'], [H(9, 30), 'p'], [H(12), 'c'], [H(18, 30), 'p'], [H(21), 'c']],
        sat: [[0, 'v'], [H(9, 30), 'c'], [H(13), 'v'], [H(18, 30), 'c'], [H(22), 'v']],
        sun: [[0, 'v']],
      },
      summer: {
        wd: [[0, 'v'], [H(7), 'c'], [H(9, 15), 'p'], [H(12, 15), 'c']],
        sat: [[0, 'v'], [H(9), 'c'], [H(14), 'v'], [H(20), 'c'], [H(22), 'v']],
        sun: [[0, 'v']],
      },
    },
  },
  // ERSE Diretiva n.º 3/2026 (DR 2.ª série, 19-08-2026). BTN meters switch between 1 Jul and 31 Dec 2027.
  new2027: {
    label: 'New periods (Diretiva 3/2026)',
    daily: {
      winter: { all: [[0, 'v'], [H(8, 30), 'c'], [H(17, 30), 'p'], [H(21, 30), 'c'], [H(22, 30), 'v']] },
      summer: { all: [[0, 'v'], [H(8, 30), 'c'], [H(17, 30), 'p'], [H(21, 30), 'c'], [H(22, 30), 'v']] },
    },
    weekly: {
      winter: {
        wd: [[0, 'c'], [H(0, 30), 'v'], [H(7, 30), 'c'], [H(17), 'p'], [H(22), 'c']],
        sat: [[0, 'v'], [H(17), 'c']],
        sun: [[0, 'v']],
      },
      summer: {
        wd: [[0, 'c'], [H(0, 30), 'v'], [H(7, 30), 'c'], [H(19, 30), 'p'], [H(22, 30), 'c']],
        sat: [[0, 'v'], [H(17), 'c']],
        sun: [[0, 'v']],
      },
    },
  },
};

export const PERIODS = {
  v: { pt: 'Vazio', en: 'off-peak' },
  c: { pt: 'Cheias', en: 'standard' },
  p: { pt: 'Ponta', en: 'peak' },
  f: { pt: 'Fora de vazio', en: 'outside off-peak' },
  s: { pt: 'Simples', en: 'flat rate' },
};

/** Which periods a tariff type bills, cheapest first (normally). */
export const TYPE_PERIODS = { simple: ['s'], bi: ['v', 'f'], tri: ['v', 'c', 'p'] };

export function levelFromMap(map, min) {
  let lv = map[0][1];
  for (const [s, l] of map) { if (s <= min) lv = l; else break; }
  return lv;
}

/** Which ERSE map applies at instant t, given the tariff's schedule choice. */
export function scheduleKey(t, tariff) {
  const s = tariff.schedule || 'current';
  if (s === 'new2027') return 'new2027';
  if (s === 'switch' && tariff.switchDate) {
    const [y, m, d] = tariff.switchDate.split('-').map(Number);
    if (y && m && d && t >= fromLisbon(y, m - 1, d)) return 'new2027';
  }
  return 'current';
}

export function dayMap(t, tariff, cycle) {
  const p = lisbon(t);
  const sch = SCHEDULES[scheduleKey(t, tariff)];
  const season = p.summer ? 'summer' : 'winter';
  if ((cycle || tariff.cycle) === 'weekly') {
    const kind = p.dow === 0 ? 'sun' : p.dow === 6 ? 'sat' : 'wd';
    return sch.weekly[season][kind];
  }
  return sch.daily[season].all;
}

/** Tri-level (v/c/p) of the ERSE map at instant t. */
export function levelAt(t, tariff, cycle) {
  return levelFromMap(dayMap(t, tariff, cycle), lisbon(t).min);
}

/** The billing period at t for the tariff's type: s (simple), v/f (two-period) or v/c/p (three-period). */
export function periodAt(t, tariff) {
  if (tariff.type === 'simple') return 's';
  const lv = levelAt(t, tariff);
  if (tariff.type === 'bi') return lv === 'v' ? 'v' : 'f';
  return lv;
}

/* ---------- Prices ---------- */

export const EXAMPLE_PRICES = { s: 0.16, v: 0.10, f: 0.19, c: 0.17, p: 0.24 }; // illustrative only, VAT incl.

/** Parse a decimal typed with comma or dot ("0,1543", "0.1543", "1.234,5", "1 234,5"). NaN if not a number. */
export function parseNum(v) {
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  let s = String(v).trim().replace(/[\s  €%]/g, '');
  if (!s) return NaN;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) {
    const dec = lc > ld ? ',' : '.';
    s = s.split(dec === ',' ? '.' : ',').join('').replace(dec, '.');
  } else if (lc >= 0) {
    s = (s.match(/,/g).length > 1) ? s.split(',').join('') : s.replace(',', '.');
  }
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}

const fmtCache = new Map();
export function fmt(n, min = 2, max = min) {
  const k = min + ':' + max;
  if (!fmtCache.has(k)) fmtCache.set(k, new Intl.NumberFormat('pt-PT', { minimumFractionDigits: min, maximumFractionDigits: max }));
  return fmtCache.get(k).format(Object.is(n, -0) ? 0 : n);
}
export const eur = (n, d = 2) => fmt(n, d) + ' €';
export const perKwh = n => fmt(n, 4) + ' €/kWh';
export const kwh = n => fmt(n, n < 10 ? 2 : 1, n < 10 ? 2 : 1) + ' kWh';

/** Price in €/kWh with VAT for a billing period, and whether it is an example value. */
export function priceFor(period, tariff) {
  const raw = tariff.prices ? parseNum(tariff.prices[period]) : NaN;
  if (!(raw > 0)) return { price: EXAMPLE_PRICES[period], example: true };
  const vat = tariff.vatIncluded === false ? 1 + (parseNum(tariff.vatRate) >= 0 ? parseNum(tariff.vatRate) : 23) / 100 : 1;
  return { price: raw * vat, example: false };
}

export function usesExamples(tariff) {
  return TYPE_PERIODS[tariff.type].some(p => priceFor(p, tariff).example);
}

export function priceAt(t, tariff) { return priceFor(periodAt(t, tariff), tariff).price; }

/* ---------- Appliances ---------- */

/** Energy of one use in kWh and the run length in minutes. */
export function applianceEnergy(a) {
  const minutes = Math.max(1, Math.round(parseNum(a.minutes) || 0));
  if (a.mode === 'kwh') return { kwh: Math.max(0, parseNum(a.kwh) || 0), minutes };
  return { kwh: Math.max(0, parseNum(a.watts) || 0) / 1000 * minutes / 60, minutes };
}

export const WEEKS_PER_MONTH = 52 / 12;
export const DAYS_PER_MONTH = 365 / 12;

/** Cost of one use if it runs entirely inside each billing period, plus savings and a monthly figure. */
export function costPerUse(a, tariff, now) {
  const { kwh: e } = applianceEnergy(a);
  const periods = TYPE_PERIODS[tariff.type].map(p => ({ period: p, price: priceFor(p, tariff).price, cost: e * priceFor(p, tariff).price }));
  const sorted = [...periods].sort((x, y) => x.cost - y.cost);
  const cheapest = sorted[0], dearest = sorted[sorted.length - 1];
  const nowP = periodAt(now, tariff);
  const nowCost = periods.find(p => p.period === nowP).cost;
  const uses = Math.max(0, parseNum(a.perWeek) || 0);
  return {
    kwh: e, periods, cheapest, dearest, nowPeriod: nowP, nowCost,
    saveVsNow: nowCost - cheapest.cost, saveVsDearest: dearest.cost - cheapest.cost,
    monthlyCheapest: cheapest.cost * uses * WEEKS_PER_MONTH,
    monthlyDearest: dearest.cost * uses * WEEKS_PER_MONTH,
    monthlyKwh: e * uses * WEEKS_PER_MONTH,
  };
}

/* ---------- Timeline and best start time ---------- */

/** Price for each minute from `start` (floored to the minute) for `count` minutes. */
export function minutePrices(start, count, tariff) {
  const out = new Float64Array(count);
  const per = new Array(count);
  let t = start;
  for (let i = 0; i < count; i++, t += MIN) { per[i] = periodAt(t, tariff); out[i] = priceFor(per[i], tariff).price; }
  return { prices: out, periods: per };
}

/** Contiguous segments [{from, to, period, level}] between two instants (minute resolution). */
export function segments(from, to, tariff, useLevel = false) {
  const out = [];
  for (let t = from; t < to; t += MIN) {
    const k = useLevel ? levelAt(t, tariff) : periodAt(t, tariff);
    const last = out[out.length - 1];
    if (last && last.period === k) last.to = t + MIN; else out.push({ from: t, to: t + MIN, period: k });
  }
  return out;
}

/** When does a cheaper period than the current one start (within `horizonMin`)? */
export function nextCheaper(now, tariff, horizonMin = 3 * DAY_MIN) {
  const t0 = Math.floor(now / MIN) * MIN;
  const cur = priceAt(t0, tariff);
  for (let i = 1; i <= horizonMin; i++) {
    const t = t0 + i * MIN;
    const p = periodAt(t, tariff);
    const pr = priceFor(p, tariff).price;
    if (pr < cur - 1e-12) return { at: t, period: p, price: pr };
  }
  return null;
}

/** When does the current billing period end? */
export function periodEnd(now, tariff, horizonMin = 3 * DAY_MIN) {
  const t0 = Math.floor(now / MIN) * MIN;
  const cur = periodAt(t0, tariff);
  for (let i = 1; i <= horizonMin; i++) { const t = t0 + i * MIN; if (periodAt(t, tariff) !== cur) return t; }
  return null;
}

/**
 * Cheapest start in the next `horizonMin` minutes for a run of `minutes` using `energy` kWh spread evenly.
 * Runs may cross period boundaries: each minute is billed at its own price.
 * Returns the cost of every candidate start (one per minute), the minimum, the ranges of start times
 * that all cost the minimum, the cost of starting now, and the most expensive start.
 */
export function bestStart(now, minutes, energy, tariff, horizonMin = DAY_MIN) {
  const D = Math.max(1, Math.round(minutes));
  const t0 = Math.floor(now / MIN) * MIN;
  const n = horizonMin + 1;
  const { prices } = minutePrices(t0, n + D, tariff);
  const pre = new Float64Array(prices.length + 1);
  for (let i = 0; i < prices.length; i++) pre[i + 1] = pre[i] + prices[i];
  const perMin = energy / D;
  const costs = new Float64Array(n);
  let min = Infinity, max = -Infinity, maxAt = 0;
  for (let s = 0; s < n; s++) {
    const c = perMin * (pre[s + D] - pre[s]);
    costs[s] = c;
    if (c < min) min = c;
    if (c > max + 1e-12) { max = c; maxAt = s; }
  }
  const eps = Math.max(1e-9, Math.abs(min) * 1e-9);
  const ranges = [];
  for (let s = 0; s < n; s++) {
    if (costs[s] - min <= eps) {
      const last = ranges[ranges.length - 1];
      if (last && last.toIdx === s - 1) last.toIdx = s; else ranges.push({ fromIdx: s, toIdx: s });
    }
  }
  for (const r of ranges) { r.from = t0 + r.fromIdx * MIN; r.to = t0 + r.toIdx * MIN; }
  return { start: t0, minutes: D, energy, costs, min, max, maxAt: t0 + maxAt * MIN, nowCost: costs[0], ranges, best: ranges[0] };
}

/** Per-period split of one run starting at `start`. */
export function runBreakdown(start, minutes, energy, tariff) {
  const D = Math.max(1, Math.round(minutes));
  const perMin = energy / D;
  const segs = segments(start, start + D * MIN, tariff);
  return segs.map(s => {
    const m = Math.round((s.to - s.from) / MIN);
    const price = priceFor(s.period, tariff).price;
    return { ...s, minutes: m, kwh: perMin * m, price, cost: perMin * m * price };
  });
}

/* ---------- Tariff comparison ---------- */

/** Share of hours in vazio / cheias / ponta over one typical week, for a flat usage profile. */
export function flatShares(cycle, tariff, ref) {
  // Use a week in the current season of `ref`, minute by minute.
  const day = lisbonDay(ref);
  const counts = { v: 0, c: 0, p: 0 };
  let total = 0;
  for (let t = day.start; t < day.start + 7 * DAY_MIN * MIN; t += 15 * MIN) { counts[levelAt(t, tariff, cycle)]++; total++; }
  return { v: counts.v / total * 100, c: counts.c / total * 100, p: counts.p / total * 100 };
}

/**
 * Monthly cost of `monthlyKwh` with shares (percent) in vazio and ponta (cheias = the rest),
 * for simple, two-period and three-period prices (all VAT included), plus fixed charges per day.
 */
export function compareTariffs(input) {
  const kWh = Math.max(0, parseNum(input.kwh) || 0);
  const sv = Math.min(100, Math.max(0, parseNum(input.vazio) || 0)) / 100;
  const sp = Math.min(100 - sv * 100, Math.max(0, parseNum(input.ponta) || 0)) / 100;
  const sc = Math.max(0, 1 - sv - sp);
  const n = k => { const x = parseNum(input[k]); return x > 0 ? x : null; };
  const fixed = k => (n(k) || 0) * DAYS_PER_MONTH;
  const rows = [];
  if (n('simple')) rows.push({ type: 'simple', energy: kWh * n('simple'), fixed: fixed('simpleFixed') });
  if (n('biV') && n('biF')) rows.push({ type: 'bi', energy: kWh * (sv * n('biV') + (1 - sv) * n('biF')), fixed: fixed('biFixed') });
  if (n('triV') && n('triC') && n('triP')) rows.push({ type: 'tri', energy: kWh * (sv * n('triV') + sc * n('triC') + sp * n('triP')), fixed: fixed('triFixed') });
  rows.forEach(r => { r.total = r.energy + r.fixed; });
  const best = rows.length ? rows.reduce((a, b) => (b.total < a.total ? b : a)) : null;
  rows.forEach(r => { r.diff = best ? r.total - best.total : 0; r.best = r === best; });
  return { rows, shares: { v: sv * 100, c: sc * 100, p: sp * 100 }, kwh: kWh };
}

/* ---------- Setup, storage format ---------- */

export const PRESETS = [
  { id: 'oven', name: 'Oven', icon: 'oven', mode: 'kwh', kwh: 1.0, minutes: 60, perWeek: 3 },
  { id: 'washer', name: 'Washing machine', icon: 'washer', mode: 'kwh', kwh: 0.9, minutes: 120, perWeek: 4 },
  { id: 'dryer', name: 'Tumble dryer', icon: 'dryer', mode: 'kwh', kwh: 2.5, minutes: 120, perWeek: 2 },
  { id: 'dishwasher', name: 'Dishwasher', icon: 'dish', mode: 'kwh', kwh: 1.0, minutes: 180, perWeek: 5 },
  { id: 'ac', name: 'A/C or heat pump (1 h)', icon: 'ac', mode: 'watts', watts: 1000, minutes: 60, perWeek: 7 },
  { id: 'heater', name: 'Oil heater (1 h)', icon: 'heater', mode: 'watts', watts: 1500, minutes: 60, perWeek: 7 },
  { id: 'kettle', name: 'Kettle', icon: 'kettle', mode: 'watts', watts: 2000, minutes: 3, perWeek: 10 },
  { id: 'microwave', name: 'Microwave', icon: 'microwave', mode: 'watts', watts: 1200, minutes: 5, perWeek: 7 },
  { id: 'waterheater', name: 'Water heater (termoacumulador)', icon: 'water', mode: 'watts', watts: 1500, minutes: 120, perWeek: 7 },
  { id: 'ev', name: 'EV charging', icon: 'ev', mode: 'watts', watts: 3700, minutes: 300, perWeek: 2 },
  { id: 'pc', name: 'PC or console (2 h)', icon: 'pc', mode: 'watts', watts: 250, minutes: 120, perWeek: 7 },
].map(p => ({ ...p, estimate: true }));

export function defaultSetup() {
  return {
    tariff: {
      type: 'bi', cycle: 'daily', prices: { s: '', v: '', f: '', c: '', p: '' },
      vatIncluded: true, vatRate: 23, fixedDaily: '', schedule: 'current', switchDate: '',
    },
    appliances: PRESETS.map(p => ({ ...p })),
  };
}

const TYPES = ['simple', 'bi', 'tri'], CYCLES = ['daily', 'weekly'], SCHED = ['current', 'new2027', 'switch'];
const str = (v, max = 60) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);

/** Validate and normalise a setup object (from storage or an imported file). Throws on garbage. */
export function normaliseSetup(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Not a setup object');
  const src = obj.app === 'energy-cost' && obj.setup ? obj.setup : obj;
  if (!src.tariff || typeof src.tariff !== 'object') throw new Error('Missing tariff');
  const d = defaultSetup();
  const t = src.tariff;
  const tariff = {
    type: TYPES.includes(t.type) ? t.type : d.tariff.type,
    cycle: CYCLES.includes(t.cycle) ? t.cycle : d.tariff.cycle,
    prices: {},
    vatIncluded: t.vatIncluded !== false,
    vatRate: parseNum(t.vatRate) >= 0 && parseNum(t.vatRate) <= 100 ? parseNum(t.vatRate) : 23,
    fixedDaily: str(t.fixedDaily, 12),
    schedule: SCHED.includes(t.schedule) ? t.schedule : 'current',
    switchDate: /^\d{4}-\d{2}-\d{2}$/.test(t.switchDate || '') ? t.switchDate : '',
  };
  for (const k of ['s', 'v', 'f', 'c', 'p']) tariff.prices[k] = str(t.prices && t.prices[k], 12);
  const apps = Array.isArray(src.appliances) ? src.appliances : d.appliances;
  const appliances = apps.slice(0, 100).filter(a => a && typeof a === 'object').map((a, i) => ({
    id: str(a.id, 40) || 'a' + i + '-' + Math.random().toString(36).slice(2, 7),
    name: str(a.name, 60) || 'Appliance',
    icon: str(a.icon, 20) || 'plug',
    mode: a.mode === 'kwh' ? 'kwh' : 'watts',
    watts: parseNum(a.watts) >= 0 ? parseNum(a.watts) : 0,
    kwh: parseNum(a.kwh) >= 0 ? parseNum(a.kwh) : 0,
    minutes: Math.max(1, Math.min(7 * DAY_MIN, Math.round(parseNum(a.minutes) || 60))),
    perWeek: Math.max(0, Math.min(200, parseNum(a.perWeek) || 0)),
    estimate: !!a.estimate,
  }));
  const ids = new Set();
  appliances.forEach((a, i) => { if (ids.has(a.id)) a.id += '-' + i; ids.add(a.id); });
  return { tariff, appliances };
}

export function exportSetup(setup, compare) {
  return { app: 'energy-cost', version: 1, exported: new Date().toISOString(), setup, compare: compare || null };
}

/** The fields of the tariff-comparison form that are kept (and exported). Anything else is dropped. */
export const CMP_FIELDS = ['kwh', 'vazio', 'ponta', 'simple', 'simpleFixed', 'biV', 'biF', 'biFixed', 'triV', 'triC', 'triP', 'triFixed'];
export function normaliseCompare(c) {
  const out = {};
  if (c && typeof c === 'object') for (const k of CMP_FIELDS) if (c[k] != null) out[k] = String(c[k]).slice(0, 12);
  return out;
}
/** What Drive holds: the same shape as the manual backup file, minus its export time. */
export function syncObject(setup, compare) {
  // Always the normalized form, so every device exports the same bytes for the same data (no ping-pong between devices).
  return { app: 'energy-cost', version: 1, setup: normaliseSetup(setup), compare: normaliseCompare(compare) };
}
/** True when nothing here was ever edited: factory appliances, empty tariff prices, an empty comparison. Decides the first-connect flow. */
export function isDefaultSetup(obj) {
  try {
    const d = normaliseSetup(defaultSetup()), n = normaliseSetup(obj);
    return JSON.stringify(n) === JSON.stringify(d) && Object.keys(normaliseCompare(obj && obj.compare)).length === 0;
  } catch (e) { return false; }
}

/** "2 h 05 min", "45 min", "3 min". */
export function durationText(minutes) {
  const m = Math.round(minutes);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${pad2(r)} min` : `${h} h`;
}
