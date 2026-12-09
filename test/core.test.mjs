// Run: node test/core.test.mjs  (no dependencies)
import assert from 'node:assert/strict';
import * as C from '../core.js';

let n = 0;
const t = (name, fn) => { fn(); n++; };
const L = (y, m, d, h = 0, mi = 0) => C.fromLisbon(y, m - 1, d, h, mi); // Lisbon wall clock → instant
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);

const tri = (cycle, extra = {}) => ({ type: 'tri', cycle, prices: { v: '0,10', c: '0,20', p: '0,30' }, vatIncluded: true, ...extra });
const bi = (cycle, extra = {}) => ({ type: 'bi', cycle, prices: { v: '0.10', f: '0.20' }, vatIncluded: true, ...extra });

t('Lisbon offset and DST bounds', () => {
  assert.equal(C.lisbonOffset(Date.UTC(2026, 2, 29, 0, 59)), 0);
  assert.equal(C.lisbonOffset(Date.UTC(2026, 2, 29, 1, 0)), 60);
  assert.equal(C.lisbonOffset(Date.UTC(2026, 9, 25, 0, 59)), 60);
  assert.equal(C.lisbonOffset(Date.UTC(2026, 9, 25, 1, 0)), 0);
  assert.equal(C.lisbonOffset(Date.UTC(2027, 2, 28, 1, 0)), 60); // 2027: last Sunday of March is the 28th
  assert.equal(C.lisbonOffset(Date.UTC(2027, 9, 31, 0, 30)), 60);
  assert.equal(C.hhmm(Date.UTC(2026, 6, 15, 9, 30)), '10:30');
  assert.equal(C.hhmm(Date.UTC(2026, 11, 3, 9, 30)), '09:30');
  const mar = C.lisbonDay(L(2026, 3, 29, 12)), oct = C.lisbonDay(L(2026, 10, 25, 12)), dec = C.lisbonDay(L(2026, 12, 4, 12));
  assert.equal((mar.end - mar.start) / 3600000, 23);
  assert.equal((oct.end - oct.start) / 3600000, 25);
  assert.equal((dec.end - dec.start) / 3600000, 24);
  assert.equal(C.hhmm(L(2026, 7, 1, 0, 0)), '00:00');
});

t('Daily cycle, three periods, winter (Thu 3 Dec 2026)', () => {
  const tf = tri('daily');
  const at = (h, m) => C.periodAt(L(2026, 12, 3, h, m), tf);
  assert.equal(at(7, 59), 'v'); assert.equal(at(8, 0), 'c'); assert.equal(at(8, 59), 'c');
  assert.equal(at(9, 0), 'p'); assert.equal(at(10, 29), 'p'); assert.equal(at(10, 30), 'c');
  assert.equal(at(17, 59), 'c'); assert.equal(at(18, 0), 'p'); assert.equal(at(20, 29), 'p');
  assert.equal(at(20, 30), 'c'); assert.equal(at(21, 59), 'c'); assert.equal(at(22, 0), 'v'); assert.equal(at(0, 0), 'v');
});

t('Daily cycle, three periods, summer (Wed 15 Jul 2026), also on a Saturday and Sunday', () => {
  const tf = tri('daily');
  for (const day of [15, 18, 19]) {
    const at = (h, m) => C.periodAt(L(2026, 7, day, h, m), tf);
    assert.equal(at(7, 59), 'v'); assert.equal(at(8, 0), 'c'); assert.equal(at(10, 29), 'c');
    assert.equal(at(10, 30), 'p'); assert.equal(at(12, 59), 'p'); assert.equal(at(13, 0), 'c');
    assert.equal(at(19, 30), 'p'); assert.equal(at(20, 59), 'p'); assert.equal(at(21, 0), 'c'); assert.equal(at(22, 0), 'v');
  }
});

t('Daily cycle, two periods', () => {
  const tf = bi('daily');
  for (const [mo, d] of [[12, 3], [7, 15], [12, 5], [12, 6]]) {
    const at = (h, m) => C.periodAt(L(2026, mo, d, h, m), tf);
    assert.equal(at(7, 59), 'v'); assert.equal(at(8, 0), 'f'); assert.equal(at(21, 59), 'f'); assert.equal(at(22, 0), 'v');
  }
});

t('Weekly cycle, winter: weekday, Saturday, Sunday', () => {
  const tf = tri('weekly');
  const wd = (h, m) => C.periodAt(L(2026, 12, 7, h, m), tf); // Monday
  assert.equal(wd(6, 59), 'v'); assert.equal(wd(7, 0), 'c'); assert.equal(wd(9, 30), 'p'); assert.equal(wd(11, 59), 'p');
  assert.equal(wd(12, 0), 'c'); assert.equal(wd(18, 30), 'p'); assert.equal(wd(20, 59), 'p'); assert.equal(wd(21, 0), 'c'); assert.equal(wd(23, 59), 'c');
  const sat = (h, m) => C.periodAt(L(2026, 12, 5, h, m), tf);
  assert.equal(sat(9, 29), 'v'); assert.equal(sat(9, 30), 'c'); assert.equal(sat(12, 59), 'c'); assert.equal(sat(13, 0), 'v');
  assert.equal(sat(18, 30), 'c'); assert.equal(sat(21, 59), 'c'); assert.equal(sat(22, 0), 'v');
  for (const h of [0, 9, 12, 19, 23]) assert.equal(C.periodAt(L(2026, 12, 6, h, 0), tf), 'v');
  const b = bi('weekly');
  assert.equal(C.periodAt(L(2026, 12, 7, 9, 45), b), 'f'); assert.equal(C.periodAt(L(2026, 12, 5, 19, 0), b), 'f');
  assert.equal(C.periodAt(L(2026, 12, 5, 15, 0), b), 'v'); assert.equal(C.periodAt(L(2026, 12, 6, 15, 0), b), 'v');
});

t('Weekly cycle, summer: weekday, Saturday, Sunday', () => {
  const tf = tri('weekly');
  const wd = (h, m) => C.periodAt(L(2026, 7, 15, h, m), tf);
  assert.equal(wd(6, 59), 'v'); assert.equal(wd(7, 0), 'c'); assert.equal(wd(9, 14), 'c'); assert.equal(wd(9, 15), 'p');
  assert.equal(wd(12, 14), 'p'); assert.equal(wd(12, 15), 'c'); assert.equal(wd(19, 0), 'c'); assert.equal(wd(23, 59), 'c');
  const sat = (h, m) => C.periodAt(L(2026, 7, 18, h, m), tf);
  assert.equal(sat(8, 59), 'v'); assert.equal(sat(9, 0), 'c'); assert.equal(sat(13, 59), 'c'); assert.equal(sat(14, 0), 'v');
  assert.equal(sat(19, 59), 'v'); assert.equal(sat(20, 0), 'c'); assert.equal(sat(22, 0), 'v');
  assert.equal(C.periodAt(L(2026, 7, 19, 11, 0), tf), 'v');
});

t('DST change days (29 Mar and 25 Oct 2026)', () => {
  const d = tri('daily');
  // Saturday 28 Mar: still winter. 09:00 is ponta in winter, cheias in summer.
  assert.equal(C.periodAt(L(2026, 3, 28, 9, 0), d), 'p');
  // Sunday 29 Mar: 00:59 UTC is 00:59 WET, 01:00 UTC is 02:00 WEST.
  assert.equal(C.hhmm(Date.UTC(2026, 2, 29, 1, 0)), '02:00');
  assert.equal(C.periodAt(Date.UTC(2026, 2, 29, 9, 0), d), 'c');   // 10:00 summer → cheias
  assert.equal(C.periodAt(Date.UTC(2026, 2, 29, 9, 30), d), 'p');  // 10:30 summer → ponta
  assert.equal(C.periodAt(L(2026, 3, 29, 19, 30), d), 'p');
  // Monday 30 Mar, weekly cycle: summer weekday map.
  assert.equal(C.periodAt(L(2026, 3, 30, 9, 15), tri('weekly')), 'p');
  assert.equal(C.periodAt(L(2026, 3, 30, 18, 45), tri('weekly')), 'c'); // no evening ponta in summer
  // Sunday 25 Oct: 01:30 happens twice, both vazio; afternoon uses the winter map.
  assert.equal(C.periodAt(Date.UTC(2026, 9, 25, 0, 30), d), 'v');
  assert.equal(C.periodAt(Date.UTC(2026, 9, 25, 1, 30), d), 'v');
  assert.equal(C.hhmm(Date.UTC(2026, 9, 25, 0, 30)), '01:30');
  assert.equal(C.hhmm(Date.UTC(2026, 9, 25, 1, 30)), '01:30');
  assert.equal(C.periodAt(L(2026, 10, 25, 9, 30), d), 'p');  // winter ponta 09:00–10:30
  assert.equal(C.periodAt(L(2026, 10, 25, 20, 45), d), 'c'); // winter: ponta ends 20:30
  assert.equal(C.periodAt(L(2026, 10, 26, 18, 45), tri('weekly')), 'p'); // Monday winter evening ponta
  // Segments over the 23 h day add up.
  const day = C.lisbonDay(L(2026, 3, 29, 12));
  const segs = C.segments(day.start, day.end, d);
  assert.equal(segs.reduce((s, x) => s + (x.to - x.from), 0) / 60000, 23 * 60);
  assert.deepEqual(segs.map(s => s.period), ['v', 'c', 'p', 'c', 'p', 'c', 'v']);
  assert.equal(C.hhmm(segs[1].from), '08:00');
});

t('New 2027 periods and the switch date', () => {
  const d = tri('daily', { schedule: 'new2027' });
  assert.equal(C.periodAt(L(2027, 1, 12, 8, 29), d), 'v'); assert.equal(C.periodAt(L(2027, 1, 12, 8, 30), d), 'c');
  assert.equal(C.periodAt(L(2027, 1, 12, 17, 30), d), 'p'); assert.equal(C.periodAt(L(2027, 7, 12, 21, 29), d), 'p');
  assert.equal(C.periodAt(L(2027, 7, 12, 21, 30), d), 'c'); assert.equal(C.periodAt(L(2027, 7, 12, 22, 30), d), 'v');
  const w = tri('weekly', { schedule: 'new2027' });
  assert.equal(C.periodAt(L(2027, 1, 11, 0, 15), w), 'c'); assert.equal(C.periodAt(L(2027, 1, 11, 0, 30), w), 'v');
  assert.equal(C.periodAt(L(2027, 1, 11, 17, 0), w), 'p'); assert.equal(C.periodAt(L(2027, 1, 11, 22, 0), w), 'c');
  assert.equal(C.periodAt(L(2027, 7, 12, 19, 30), w), 'p'); assert.equal(C.periodAt(L(2027, 7, 12, 22, 30), w), 'c');
  assert.equal(C.periodAt(L(2027, 7, 17, 16, 59), w), 'v'); assert.equal(C.periodAt(L(2027, 7, 17, 17, 0), w), 'c');
  assert.equal(C.periodAt(L(2027, 1, 10, 18, 0), w), 'v');
  assert.equal(C.periodAt(L(2027, 1, 11, 0, 15), bi('weekly', { schedule: 'new2027' })), 'f');
  const sw = tri('daily', { schedule: 'switch', switchDate: '2027-09-15' });
  assert.equal(C.periodAt(L(2027, 9, 14, 18, 0), sw), 'c'); // old summer map
  assert.equal(C.periodAt(L(2027, 9, 15, 18, 0), sw), 'p'); // new map
});

t('Number parsing and pt-PT formatting', () => {
  assert.equal(C.parseNum('0,1543'), 0.1543); assert.equal(C.parseNum('0.1543'), 0.1543);
  assert.equal(C.parseNum('1.234,5'), 1234.5); assert.equal(C.parseNum('1,234.5'), 1234.5);
  assert.equal(C.parseNum(' 2 000 '), 2000); assert.equal(C.parseNum('12,'), 12); assert.equal(C.parseNum(',5'), 0.5);
  assert.ok(Number.isNaN(C.parseNum('abc'))); assert.ok(Number.isNaN(C.parseNum(''))); assert.ok(Number.isNaN(C.parseNum('1,2,3a')));
  assert.equal(C.perKwh(0.1543), '0,1543 €/kWh'); assert.equal(C.eur(0.32), '0,32 €'); assert.equal(C.eur(0.3249), '0,32 €');
  assert.equal(C.durationText(125), '2 h 05 min'); assert.equal(C.durationText(45), '45 min');
});

t('Cost maths (checked by hand)', () => {
  const tf = { type: 'tri', cycle: 'daily', prices: { v: '0,1000', c: '0,1543', p: '0,2500' }, vatIncluded: true };
  const washer = { mode: 'kwh', kwh: 0.9, minutes: 120, perWeek: 4 };
  const now = L(2026, 12, 3, 19, 0); // ponta
  const r = C.costPerUse(washer, tf, now);
  close(r.kwh, 0.9, 'kWh');
  close(r.periods.find(p => p.period === 'c').cost, 0.13887, 'cheias cost'); // 0.9 × 0.1543
  close(r.cheapest.cost, 0.09, 'vazio cost'); close(r.nowCost, 0.225, 'now = ponta');
  close(r.saveVsNow, 0.135, 'save vs now'); close(r.saveVsDearest, 0.135, 'save vs ponta');
  close(r.monthlyCheapest, 0.09 * 4 * 52 / 12, 'monthly'); // 1,56 €
  assert.equal(C.eur(r.monthlyCheapest), '1,56 €');
  // Power × time: 2000 W for 3 min = 0.1 kWh.
  close(C.applianceEnergy({ mode: 'watts', watts: '2000', minutes: 3 }).kwh, 0.1, 'kettle');
  // VAT excluded: 0,1254 × 1,23 = 0,154242.
  close(C.priceFor('c', { prices: { c: '0,1254' }, vatIncluded: false, vatRate: 23 }).price, 0.154242, 'VAT');
  assert.equal(C.priceFor('c', { prices: { c: '' } }).example, true);
});

t('Best start: two-period, run crossing into vazio', () => {
  const tf = bi('daily');
  const now = L(2026, 12, 3, 20, 0);
  const r = C.bestStart(now, 180, 1.8, tf); // 0.01 kWh per minute
  close(r.nowCost, 0.01 * (120 * 0.2 + 60 * 0.1), 'start now = 2 h fora + 1 h vazio'); // 0.30
  close(r.min, 0.18, 'all in vazio');
  assert.equal(r.ranges.length, 1);
  assert.equal(C.hhmm(r.best.from), '22:00'); assert.equal(C.hhmm(r.best.to), '05:00'); // must end by 08:00
  close(r.max, 0.36, 'max'); // fully in fora
  const bd = C.runBreakdown(now, 180, 1.8, tf);
  assert.deepEqual(bd.map(b => [b.period, b.minutes]), [['f', 120], ['v', 60]]);
  close(bd[0].cost + bd[1].cost, 0.30, 'breakdown total');
});

t('Best start: three-period, partial overlaps and equal-cost ranges', () => {
  const tf = tri('daily');
  const now = L(2026, 12, 3, 7, 0); // vazio, cheias starts 08:00
  const r = C.bestStart(now, 120, 1.2, tf);
  close(r.nowCost, 0.01 * (60 * 0.1 + 60 * 0.2), 'now: 1 h vazio + 1 h cheias'); // 0.18
  close(r.min, 0.12, 'min');
  assert.equal(C.hhmm(r.best.from), '22:00'); assert.equal(C.hhmm(r.best.to), '06:00');
  // A 1-hour run starting 17:30 → 30 min cheias + 30 min ponta.
  const r2 = C.bestStart(L(2026, 12, 3, 17, 30), 60, 0.6, tf, 60);
  close(r2.nowCost, 0.01 * (30 * 0.2 + 30 * 0.3), 'straddling ponta'); // 0.15
  // Within the next hour the cheapest start is now: any later start overlaps more ponta.
  close(r2.min, 0.15, 'min within 1 h'); assert.equal(r2.best.fromIdx, 0); assert.equal(r2.best.toIdx, 0);
  close(r2.costs[30], 0.18, 'start 18:00 = all ponta');
  // Weekly winter Sunday is all vazio: every start costs the same.
  const w = C.bestStart(L(2026, 12, 6, 6, 0), 60, 1, tri('weekly'), 600);
  assert.equal(w.ranges.length, 1); assert.equal(w.best.fromIdx, 0); assert.equal(w.best.toIdx, 600);
  // Simple tariff: one range covering the whole day.
  const s = C.bestStart(now, 90, 1, { type: 'simple', prices: { s: '0,16' } });
  assert.equal(s.ranges.length, 1); assert.equal(s.best.toIdx, 1440); close(s.min, 0.16, 'simple');
});

t('Next cheaper period and period end', () => {
  const tf = tri('daily');
  const n1 = C.nextCheaper(L(2026, 12, 3, 9, 30), tf);
  assert.equal(C.hhmm(n1.at), '10:30'); assert.equal(n1.period, 'c');
  const n2 = C.nextCheaper(L(2026, 12, 3, 12, 0), tf);
  assert.equal(C.hhmm(n2.at), '22:00'); assert.equal(n2.period, 'v');
  assert.equal(C.nextCheaper(L(2026, 12, 3, 23, 0), tf), null);
  assert.equal(C.hhmm(C.periodEnd(L(2026, 12, 3, 23, 0), tf)), '08:00');
});

t('Tariff comparison (checked by hand)', () => {
  const r = C.compareTariffs({ kwh: '250', vazio: '40', ponta: '15', simple: '0,16', biV: '0,10', biF: '0,20', triV: '0,09', triC: '0,18', triP: '0,26', simpleFixed: '0,30', biFixed: '0,30', triFixed: '0,30' });
  const fx = 0.30 * 365 / 12; // 9,125
  close(r.rows[0].total, 250 * 0.16 + fx, 'simple'); // 40 + 9,125
  close(r.rows[1].total, 250 * (0.4 * 0.10 + 0.6 * 0.20) + fx, 'bi'); // 40 + 9,125
  close(r.rows[2].total, 250 * (0.4 * 0.09 + 0.45 * 0.18 + 0.15 * 0.26) + fx, 'tri'); // 39 + 9,125
  assert.equal(r.rows.find(x => x.best).type, 'tri');
  close(r.shares.c, 45, 'cheias share');
  const f = C.flatShares('daily', { schedule: 'current' }, L(2026, 12, 3, 12));
  close(f.v, 10 / 24 * 100, 'flat vazio'); close(f.p, 4 / 24 * 100, 'flat ponta');
});

t('Setup normalise and export/import round trip', () => {
  const s = C.defaultSetup();
  s.tariff.type = 'tri'; s.tariff.prices.v = '0,0987'; s.appliances.push({ id: 'x', name: 'Air fryer', mode: 'watts', watts: 1500, minutes: 20, perWeek: 3, icon: 'plug' });
  const back = C.normaliseSetup(JSON.parse(JSON.stringify(C.exportSetup(s))));
  assert.equal(back.tariff.type, 'tri'); assert.equal(back.tariff.prices.v, '0,0987');
  assert.equal(back.appliances.length, s.appliances.length); assert.equal(back.appliances.at(-1).name, 'Air fryer');
  assert.throws(() => C.normaliseSetup({ foo: 1 }));
  assert.throws(() => C.normaliseSetup(null));
});

t('Drive sync: backup shape round-trips unchanged and is the manual backup minus its export time', () => {
  const s = { ...C.normaliseSetup(C.defaultSetup()), tariff: { type: 'tri', cycle: 'weekly', prices: { s: '', v: '0,0987', f: '', c: '0,1651', p: '0,2', }, vatIncluded: false, vatRate: 6, fixedDaily: '0,2', schedule: 'switch', switchDate: '2027-07-01' } };
  s.appliances = [...s.appliances, { id: 'u1', name: 'Air fryer', icon: 'plug', mode: 'kwh', watts: 0, kwh: 0.4, minutes: 20, perWeek: 3, estimate: false }];
  const cmp = { kwh: '250', vazio: '40', biV: '0,09', triP: '0,25' };
  const o = C.syncObject(s, cmp);
  assert.ok(!('exported' in o));
  const j = JSON.parse(JSON.stringify(o));
  const back = C.normaliseSetup(j), backCmp = C.normaliseCompare(j.compare);
  assert.deepEqual(back, s); assert.deepEqual(backCmp, cmp);
  assert.deepEqual(C.syncObject(back, backCmp), o, 'export → import → export is identical');
  const file = JSON.parse(JSON.stringify(C.exportSetup(s, cmp))); delete file.exported;
  assert.deepEqual(file, j, 'manual backup file = Drive copy + export time');
  const raw = JSON.parse(JSON.stringify(s)); raw.appliances.forEach(a => { if (!a.kwh) delete a.kwh; if (!a.watts) delete a.watts; });
  assert.deepEqual(C.syncObject(raw, cmp), o, 'an un-normalized setup (older save) exports the same bytes');
  assert.deepEqual(C.normaliseCompare({ kwh: 5, evil: 'x', biV: 'y'.repeat(40) }), { kwh: '5', biV: 'y'.repeat(12) });
  assert.deepEqual(C.normaliseCompare(null), {});
});
t('Drive sync: isDefaultSetup is true only for an untouched setup', () => {
  assert.equal(C.isDefaultSetup(C.syncObject(C.defaultSetup(), {})), true);
  assert.equal(C.isDefaultSetup(null), false);
  const d = C.defaultSetup(); d.tariff.prices.v = '0,1';
  assert.equal(C.isDefaultSetup(C.syncObject(d, {})), false, 'a price entered');
  const e = C.defaultSetup(); e.appliances.pop();
  assert.equal(C.isDefaultSetup(C.syncObject(e, {})), false, 'an appliance removed');
  const f = C.defaultSetup(); f.appliances[0].perWeek += 1;
  assert.equal(C.isDefaultSetup(C.syncObject(f, {})), false, 'a use changed');
  assert.equal(C.isDefaultSetup(C.syncObject(C.defaultSetup(), { kwh: '200' })), false, 'comparison filled in');
});

console.log(`ok - ${n} test groups passed`);
