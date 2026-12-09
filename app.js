import * as C from './core.js';

/* ---------- Storage (prefixed keys: the origin is shared with other tools) ---------- */
const K = { setup: 'energy-cost-setup', theme: 'energy-cost-theme', ui: 'energy-cost-ui', cmp: 'energy-cost-compare' };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const readJSON = k => { try { const s = store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };

let setup;
try { setup = C.normaliseSetup(readJSON(K.setup)); } catch (e) { setup = C.defaultSetup(); }
let cmp = readJSON(K.cmp) || {};
let ui = Object.assign({ tab: 'now', bestApp: 'washer', day: 0 }, readJSON(K.ui) || {});
const persistSetup = () => store.set(K.setup, JSON.stringify(setup));
const persistCmp = () => store.set(K.cmp, JSON.stringify(cmp));
/* Every normal save also tells Tuna Sync (Google Drive) that something changed. Pulls from Drive use persistSetup()/persistCmp(), so they never echo back. */
const syncChanged = () => { try { window.TunaSync?.changed('energy-cost'); } catch (e) { /* sync is optional */ } };
const saveSetup = () => { persistSetup(); syncChanged(); };
const saveCmp = () => { persistCmp(); syncChanged(); };
const saveUi = () => store.set(K.ui, JSON.stringify({ tab: ui.tab, bestApp: ui.bestApp, day: ui.day }));

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tf = () => setup.tariff;
const LETTER = { v: 'V', c: 'C', p: 'P', f: 'F', s: 'S' };
const pname = k => C.PERIODS[k].pt;
const pfull = k => `${C.PERIODS[k].pt} · ${C.PERIODS[k].en}`;
const sw = (k, extra = '') => `<span class="sw p${k} pat ${extra}" aria-hidden="true">${LETTER[k]}</span>`;
const chip = (k, text, extra = '') => `<span class="chip p${k} ${extra}">${sw(k)}<span>${text}</span></span>`;
const money = n => (Math.abs(n) > 0 && Math.abs(n) < 0.1 ? C.fmt(n, 2, 3) + ' €' : C.eur(n));
const icon = id => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TYPE_NAME = { simple: 'Simple', bi: 'Bi-horário', tri: 'Tri-horário' };
const CYCLE_NAME = { daily: 'daily cycle', weekly: 'weekly cycle' };

function relDay(t, now = Date.now()) {
  const a = C.isoDate(t), b = C.isoDate(now);
  if (a === b) return 'today';
  const tom = C.isoDate(C.lisbonDay(now).end + 1);
  if (a === tom) return 'tomorrow';
  return WDL[C.lisbon(t).dow];
}
function dayTitle(t) { const p = C.lisbon(t); return `${WD[p.dow]} ${p.d} ${MO[p.m]}`; }
function countdown(ms) {
  const m = Math.max(0, Math.ceil(ms / C.MIN));
  if (m < 1) return 'under 1 min';
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${C.pad2(r)} min` : `${h} h`;
}
const endLabel = (t, dayEnd) => (t === dayEnd ? '24:00' : C.hhmm(t));

function numField(el, { allowEmpty = true, min = 0, max = Infinity } = {}) {
  const v = el.value.trim();
  if (!v) { el.removeAttribute('aria-invalid'); return allowEmpty ? null : NaN; }
  const n = C.parseNum(v);
  const bad = !(n >= min && n <= max);
  el.toggleAttribute('aria-invalid', bad); if (bad) el.setAttribute('aria-invalid', 'true');
  return bad ? NaN : n;
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, action) {
  const el = $('#toast'), btn = $('#toast-act');
  $('#toast-msg').textContent = msg;
  btn.hidden = !action;
  btn.onclick = () => { el.hidden = true; action && action(); };
  const top = [...document.querySelectorAll('dialog[open]')].pop();
  (top || document.body).appendChild(el);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, action ? 6000 : 3000);
}

/* ---------- Theme ---------- */
function themeChoice() { const t = store.get(K.theme); return t === 'light' || t === 'dark' ? t : 'system'; }
function effectiveDark() {
  const c = themeChoice();
  return c === 'dark' || (c === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}
function applyTheme(choice) {
  if (choice === 'system') { store.del(K.theme); delete document.documentElement.dataset.theme; }
  else { store.set(K.theme, choice); document.documentElement.dataset.theme = choice; }
  renderThemeUi();
}
function renderThemeUi() {
  const dark = effectiveDark();
  const b = $('#theme-btn');
  b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  b.title = b.getAttribute('aria-label');
  b.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  $$('#theme-seg button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.themeChoice === themeChoice())));
  const meta = document.querySelectorAll('meta[name="theme-color"]');
  if (themeChoice() !== 'system') meta.forEach(m => m.setAttribute('content', dark ? '#12110e' : '#f6f5f1'));
  else { meta[0].setAttribute('content', '#f6f5f1'); meta[1].setAttribute('content', '#12110e'); }
}
$('#theme-btn').addEventListener('click', () => applyTheme(effectiveDark() ? 'light' : 'dark'));
$$('#theme-seg button').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.themeChoice)));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderThemeUi);

/* ---------- Tabs ---------- */
const TABS = ['now', 'appliances', 'best', 'compare', 'tariff'];
function showTab(tab, push = true) {
  if (!TABS.includes(tab)) tab = 'now';
  ui.tab = tab; saveUi();
  $$('[data-view]').forEach(s => { s.hidden = s.dataset.view !== tab; });
  $$('[data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (push && location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  renderView(tab);
  window.scrollTo(0, 0);
}
$$('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) showTab(g.dataset.goto); });
window.addEventListener('hashchange', () => showTab(location.hash.slice(1), false));

function renderView(tab) {
  renderBanner();
  if (tab === 'now') renderNow();
  else if (tab === 'appliances') renderApps();
  else if (tab === 'best') renderBest();
  else if (tab === 'compare') renderCompare();
  else if (tab === 'tariff') renderTariff();
}
function renderBanner() { $('#example-banner').hidden = !C.usesExamples(tf()) || ui.tab === 'tariff'; }

/* ---------- Now ---------- */
function renderNow() {
  const now = Date.now(), t = tf();
  const per = C.periodAt(now, t), { price } = C.priceFor(per, t);
  const L = C.lisbon(now);
  const card = $('#now-card');
  card.className = `card now-card p${per}`;
  let next;
  if (t.type === 'simple') {
    next = `<div class="next-box"><div class="txt"><b>One price all day</b>A simple tariff costs the same at any hour.</div></div>`;
  } else {
    const nc = C.nextCheaper(now, t);
    if (nc) {
      next = `<div class="next-box"><div class="txt"><b>Cheaper from ${C.hhmm(nc.at)} ${relDay(nc.at, now)}</b>${chip(nc.period, `${pname(nc.period)} · ${C.perKwh(nc.price)}`)}</div>
        <div class="countdown">${countdown(nc.at - now)}<small>to go</small></div></div>`;
    } else {
      const end = C.periodEnd(now, t);
      next = `<div class="next-box"><div class="txt"><b>This is the cheapest period</b>Lasts until ${C.hhmm(end)} ${relDay(end, now)}.</div>
        <div class="countdown">${countdown(end - now)}<small>left</small></div></div>`;
    }
  }
  const sched = C.SCHEDULES[C.scheduleKey(now, t)].label;
  card.innerHTML = `
    <div class="now-top"><span>Right now · ${C.hhmm(now)} · ${L.summer ? 'summer' : 'winter'} time</span>${C.priceFor(per, t).example ? '<span class="pill accent">Example price</span>' : ''}</div>
    <div class="now-period">${sw(per)}<h2>${C.PERIODS[per].pt} <small>${C.PERIODS[per].en}</small></h2></div>
    <div class="now-price">${C.fmt(price, 4)}<small>€/kWh</small></div>
    <div class="now-meta">${TYPE_NAME[t.type]}${t.type === 'simple' ? '' : ' · ' + CYCLE_NAME[t.cycle]} · ${sched}</div>
    ${next}`;
  renderTimeline(now);
}

function renderTimeline(now) {
  const t = tf();
  let day = C.lisbonDay(now);
  if (ui.day === 1) day = C.lisbonDay(day.end + 1);
  $$('[data-day]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.day) === ui.day)));
  const L = C.lisbon(day.start);
  const total = day.end - day.start;
  const segs = C.segments(day.start, day.end, t);
  const kind = t.type !== 'simple' && t.cycle === 'weekly' ? (L.dow === 0 ? 'Sunday hours' : L.dow === 6 ? 'Saturday hours' : 'weekday hours') : '';
  $('#tl-title').textContent = `${ui.day ? 'Tomorrow' : 'Today'} · ${dayTitle(day.start)}`;
  const pct = x => (x / total * 100).toFixed(3) + '%';
  const bar = segs.map(s => {
    const share = (s.to - s.from) / total;
    return `<span class="tl-seg p${s.period} pat" style="flex:${share}">${share > 0.045 ? LETTER[s.period] : ''}</span>`;
  }).join('');
  const ticks = [0, 6, 12, 18].map(h => {
    const at = C.fromLisbon(L.y, L.m, L.d, h);
    return `<span style="left:${pct(at - day.start)}">${C.pad2(h)}:00</span>`;
  }).join('') + `<span style="left:100%">24:00</span>`;
  const nowMark = now >= day.start && now < day.end ? `<div class="tl-now" style="left:${pct(now - day.start)}"></div>` : '';
  const used = [...new Set(segs.map(s => s.period))];
  const list = segs.map(s => {
    const cur = now >= s.from && now < s.to;
    return `<li class="${cur ? 'cur' : ''}">${sw(s.period)}<span class="tm">${C.hhmm(s.from)}–${endLabel(s.to, day.end)}</span>
      <span class="nm">${pname(s.period)} <small>${C.PERIODS[s.period].en}</small>${cur ? ' <span class="pill muted">now</span>' : ''}</span>
      <span class="pr">${C.fmt(C.priceFor(s.period, t).price, 4)}</span></li>`;
  }).join('');
  const hours = Math.round(total / 3600000);
  const dst = hours === 23 ? '<p class="hint small" style="margin:10px 0 0">Clocks go forward tonight (01:00 becomes 02:00): a 23-hour day, summer hours from then on.</p>'
    : hours === 25 ? '<p class="hint small" style="margin:10px 0 0">Clocks go back tonight (02:00 becomes 01:00): a 25-hour day, winter hours from then on.</p>' : '';
  const summary = segs.map(s => `${C.hhmm(s.from)} to ${endLabel(s.to, day.end)} ${pname(s.period)}`).join(', ');
  $('#timeline').innerHTML = `
    <div class="timeline" role="img" aria-label="${esc(summary)}">
      <div class="tl-bar">${bar}</div>${nowMark}
      <div class="tl-ticks" aria-hidden="true">${ticks}</div>
    </div>
    <div class="legend">${used.map(k => `<span>${sw(k)}${pfull(k)}</span>`).join('')}${kind ? `<span class="pill muted">${kind}</span>` : ''}</div>
    <ul class="seg-list" aria-label="Periods and prices, €/kWh">${list}</ul>${dst}`;
}
$$('[data-day]').forEach(b => b.addEventListener('click', () => { ui.day = Number(b.dataset.day); saveUi(); renderTimeline(Date.now()); }));

/* ---------- Appliances ---------- */
function renderApps() {
  const now = Date.now(), t = tf();
  let mc = 0, md = 0, mk = 0;
  const items = setup.appliances.map(a => {
    const r = C.costPerUse(a, t, now);
    mc += r.monthlyCheapest; md += r.monthlyDearest; mk += r.monthlyKwh;
    const en = C.applianceEnergy(a);
    const costs = r.periods.map(p => chip(p.period, `<span class="sr-only">${pname(p.period)}: </span>${money(p.cost)}${p.period === r.nowPeriod ? ' · now' : ''}`, p.period === r.nowPeriod ? 'now' : '')).join('');
    let save;
    if (t.type === 'simple') save = `Same cost at any time: <b>${money(r.nowCost)}</b> per use.`;
    else if (r.saveVsNow > 1e-9) save = `Now (${pname(r.nowPeriod)}) costs <b>${money(r.nowCost)}</b>. In ${pname(r.cheapest.period)} you save <b>${money(r.saveVsNow)}</b>.`;
    else save = `Now is the cheapest period. Versus ${pname(r.dearest.period)} you save <b>${money(r.saveVsDearest)}</b>.`;
    const uses = Number(a.perWeek) || 0;
    const monthly = t.type === 'simple'
      ? `<b>${money(r.monthlyCheapest)} a month</b>`
      : `<b>${money(r.monthlyCheapest)} a month</b>in ${pname(r.cheapest.period)}, or ${money(r.monthlyDearest)} in ${pname(r.dearest.period)}`;
    return `<li class="card app" data-id="${esc(a.id)}">
      <div class="app-head">
        <span class="app-ic">${icon(a.icon && document.getElementById('i-' + a.icon) ? a.icon : 'plug')}</span>
        <div class="app-main"><span class="nm">${esc(a.name)}</span>
          <span class="meta">${C.kwh(en.kwh)} per use · ${C.durationText(en.minutes)}${a.estimate ? ' · <span class="pill muted" title="Typical value, not measured">estimate</span>' : ''}</span></div>
        <button type="button" class="btn small ghost" data-edit="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">${icon('edit')}Edit</button>
      </div>
      <div class="app-costs">${costs}</div>
      <div class="app-save">${save}</div>
      <div class="app-foot">
        <div class="stepper" role="group" aria-label="Uses per week for ${esc(a.name)}">
          <button type="button" data-step="-1" aria-label="Fewer uses">${icon('minus')}</button>
          <output aria-live="polite">${C.fmt(uses, 0, 1)}× / week</output>
          <button type="button" data-step="1" aria-label="More uses">${icon('plus')}</button>
        </div>
        <div class="monthly">${monthly}</div>
      </div></li>`;
  });
  $('#app-list').innerHTML = items.join('') || '<li class="hint">No appliances yet. Add one below.</li>';
  $('#apps-aside').textContent = `${setup.appliances.length} appliance${setup.appliances.length === 1 ? '' : 's'}`;
  const ex = C.usesExamples(t) ? ' · example prices' : '';
  $('#apps-kpis').innerHTML = t.type === 'simple'
    ? `<div class="kpi"><div class="lbl">Energy cost</div><div class="val">${money(mc)}</div><div class="sub">${C.kwh(mk)} a month${ex}</div></div>
       <div class="kpi"><div class="lbl">Per year</div><div class="val">${money(mc * 12)}</div><div class="sub">at these uses</div></div>`
    : `<div class="kpi"><div class="lbl">All in ${pname(C.TYPE_PERIODS[t.type][0])}</div><div class="val">${money(mc)}</div><div class="sub">${C.kwh(mk)} a month${ex}</div></div>
       <div class="kpi"><div class="lbl">All in ${pname(t.type === 'bi' ? 'f' : 'p')}</div><div class="val">${money(md)}</div><div class="sub">up to ${money(md - mc)} more</div></div>`;
  const fx = C.parseNum(t.fixedDaily);
  $('#apps-fixed').textContent = fx > 0 ? `Plus the power charge: ${C.eur(fx * C.DAYS_PER_MONTH)} a month (${C.fmt(fx, 4)} €/day).` : 'Uses per week × 52 ÷ 12. Add your daily power charge in My tariff to include it.';
}
$('#app-list').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]');
  if (ed) return openAppDialog(ed.dataset.edit);
  const st = e.target.closest('[data-step]');
  if (st) {
    const a = setup.appliances.find(x => x.id === st.closest('[data-id]').dataset.id);
    a.perWeek = Math.max(0, Math.min(200, Math.round((Number(a.perWeek) || 0) + Number(st.dataset.step))));
    saveSetup();
    const id = a.id, dir = st.dataset.step;
    renderApps();
    document.querySelector(`[data-id="${CSS.escape(id)}"] [data-step="${dir}"]`)?.focus();
  }
});
$('#add-app').addEventListener('click', () => openAppDialog(null));
$('#restore-presets').addEventListener('click', () => {
  const before = JSON.stringify(setup.appliances);
  const have = new Set(setup.appliances.map(a => a.id));
  const fresh = C.PRESETS.map(p => ({ ...p }));
  setup.appliances = [...fresh, ...setup.appliances.filter(a => !C.PRESETS.some(p => p.id === a.id))];
  saveSetup(); renderApps();
  const added = C.PRESETS.filter(p => !have.has(p.id)).length;
  toast(added ? `Restored ${added} preset${added === 1 ? '' : 's'} and reset the others` : 'Presets reset to typical values', () => { setup.appliances = JSON.parse(before); saveSetup(); renderApps(); });
});

/* Appliance dialog */
const dlg = $('#app-dlg');
let editing = null, aMode = 'watts';
function setMode(m) {
  aMode = m;
  $$('#a-mode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  $('#a-watts-g').hidden = m !== 'watts'; $('#a-kwh-g').hidden = m !== 'kwh';
  previewApp();
}
$$('#a-mode button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
function openAppDialog(id) {
  editing = id ? setup.appliances.find(a => a.id === id) : null;
  const a = editing || { name: '', mode: 'watts', watts: '', kwh: '', minutes: 60, perWeek: 3 };
  $('#app-dlg-h').textContent = editing ? 'Edit appliance' : 'Add appliance';
  $('#a-name').value = a.name;
  $('#a-watts').value = a.watts === '' ? '' : C.fmt(Number(a.watts), 0, 1);
  $('#a-kwh').value = a.kwh === '' ? '' : C.fmt(Number(a.kwh), 2, 3);
  $('#a-h').value = Math.floor(a.minutes / 60); $('#a-m').value = a.minutes % 60;
  $('#a-week').value = C.fmt(Number(a.perWeek) || 0, 0, 1);
  $('#a-delete').hidden = !editing;
  $('#a-name-err').hidden = true; $('#a-err').hidden = true;
  $$('#app-form .field').forEach(f => f.removeAttribute('aria-invalid'));
  setMode(a.mode);
  dlg.showModal();
  if (!editing) $('#a-name').focus();
}
function readApp() {
  const h = numField($('#a-h'), { max: 168 }) || 0, m = numField($('#a-m'), { max: 59 * 60 }) || 0;
  const minutes = Math.round(h * 60 + m);
  return {
    name: $('#a-name').value.trim(), mode: aMode, minutes,
    watts: aMode === 'watts' ? numField($('#a-watts'), { max: 50000 }) : (editing ? editing.watts : 0),
    kwh: aMode === 'kwh' ? numField($('#a-kwh'), { max: 200 }) : (editing ? editing.kwh : 0),
    perWeek: numField($('#a-week'), { max: 200 }) || 0,
  };
}
function previewApp() {
  const a = readApp();
  const ok = a.minutes >= 1 && ((a.mode === 'watts' && a.watts > 0) || (a.mode === 'kwh' && a.kwh > 0));
  if (!ok) { $('#a-preview').textContent = ''; return; }
  const r = C.costPerUse({ ...a, perWeek: a.perWeek }, tf(), Date.now());
  $('#a-preview').innerHTML = `${C.kwh(r.kwh)} per use · ${r.periods.map(p => `${pname(p.period)} ${money(p.cost)}`).join(' · ')}`;
}
$('#app-form').addEventListener('input', previewApp);
$('#app-form').addEventListener('submit', e => {
  e.preventDefault();
  const a = readApp();
  let err = '';
  $('#a-name-err').hidden = !!a.name;
  if (!a.name) err = ' ';
  else if (!(a.minutes >= 1)) err = 'Set a run time of at least 1 minute.';
  else if (a.mode === 'watts' && !(a.watts > 0)) err = 'Enter the power in watts.';
  else if (a.mode === 'kwh' && !(a.kwh > 0)) err = 'Enter the energy per cycle in kWh.';
  else if (Number.isNaN(a.perWeek)) err = 'Check the uses per week.';
  $('#a-err').textContent = err.trim(); $('#a-err').hidden = !err.trim();
  if (err) { (a.name ? $('#a-err') : $('#a-name')).scrollIntoView({ block: 'nearest' }); if (!a.name) $('#a-name').focus(); return; }
  if (editing) {
    Object.assign(editing, a, { watts: a.watts || 0, kwh: a.kwh || 0, estimate: false });
  } else {
    setup.appliances.push({ id: 'u' + Date.now().toString(36), icon: 'plug', ...a, watts: a.watts || 0, kwh: a.kwh || 0, estimate: false });
  }
  saveSetup(); dlg.close(); renderApps(); renderBestOptions();
  toast(editing ? 'Appliance saved' : 'Appliance added');
});
$('#a-delete').addEventListener('click', () => {
  if (!editing) return;
  const idx = setup.appliances.indexOf(editing), gone = editing;
  setup.appliances.splice(idx, 1); saveSetup(); dlg.close(); renderApps(); renderBestOptions();
  toast(`Deleted ${gone.name}`, () => { setup.appliances.splice(idx, 0, gone); saveSetup(); renderApps(); renderBestOptions(); });
});
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- Best time ---------- */
let best = { minutes: 120, kwh: 0.9, kwhTouched: false }, chartSel = null;
function renderBestOptions() {
  const sel = $('#best-app');
  if (!setup.appliances.some(a => a.id === ui.bestApp)) ui.bestApp = setup.appliances[0]?.id || '';
  sel.innerHTML = setup.appliances.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
  sel.value = ui.bestApp;
}
function loadBestFromApp() {
  const a = setup.appliances.find(x => x.id === ui.bestApp);
  if (!a) return;
  const en = C.applianceEnergy(a);
  best = { minutes: en.minutes, kwh: en.kwh, kwhTouched: false };
  $('#best-h-in').value = Math.floor(en.minutes / 60); $('#best-m-in').value = en.minutes % 60;
  $('#best-kwh').value = C.fmt(en.kwh, 2, 3);
  $$('#view-best .field').forEach(f => f.removeAttribute('aria-invalid'));
  chartSel = null;
}
function bestHint() {
  const a = setup.appliances.find(x => x.id === ui.bestApp);
  if (!a) return '';
  if (best.kwhTouched) return 'Your own figure for this run.';
  return a.mode === 'watts' ? `${C.fmt(Number(a.watts), 0)} W × run time${a.estimate ? ', typical estimate' : ''}.` : `Energy per cycle${a.estimate ? ', typical estimate' : ''}.`;
}
$('#best-app').addEventListener('change', e => { ui.bestApp = e.target.value; saveUi(); loadBestFromApp(); renderBest(); });
['#best-h-in', '#best-m-in'].forEach(s => $(s).addEventListener('input', () => {
  const h = numField($('#best-h-in'), { max: 23 }) || 0, m = numField($('#best-m-in'), { max: 24 * 60 }) || 0;
  const mins = Math.round(h * 60 + m);
  if (mins >= 1 && mins <= 24 * 60) {
    best.minutes = mins;
    const a = setup.appliances.find(x => x.id === ui.bestApp);
    if (a && a.mode === 'watts' && !best.kwhTouched) { best.kwh = Number(a.watts) / 1000 * mins / 60; $('#best-kwh').value = C.fmt(best.kwh, 2, 3); }
  }
  renderBestResult();
}));
$('#best-kwh').addEventListener('input', () => {
  const v = numField($('#best-kwh'), { max: 500 });
  if (v > 0) { best.kwh = v; best.kwhTouched = true; }
  renderBestResult();
});
function renderBest() {
  renderBestOptions();
  if ($('#best-kwh').value === '' || $('#best-app').dataset.loaded !== ui.bestApp) { loadBestFromApp(); $('#best-app').dataset.loaded = ui.bestApp; }
  renderBestResult();
}
function renderBestResult() {
  const now = Date.now(), t = tf();
  $('#best-kwh-hint').textContent = bestHint();
  const out = $('#best-result');
  const D = best.minutes, E = best.kwh;
  if (!(D >= 1) || !(E > 0)) { out.innerHTML = '<p class="hint">Set a run time and the energy to see the best start.</p>'; $('#best-chart').innerHTML = ''; return; }
  const r = C.bestStart(now, D, E, t);
  const flat = r.max - r.min < 1e-9;
  const fin = r.best.from + D * C.MIN;
  let html;
  if (flat) {
    html = `<div class="card-h"><h2>Any time</h2></div>
      <div class="best-cost">${money(r.min)} <small>per run of ${C.durationText(D)}</small></div>
      <div class="same">${icon('same')}<span>${t.type === 'simple' ? 'A simple tariff has one price, so every start time costs the same.' : 'Every start in the next 24 hours costs the same.'}</span></div>`;
  } else {
    const range = r.best.to > r.best.from
      ? `<div class="same">${icon('same')}<span>Same cost for any start from ${C.hhmm(r.best.from)} to ${C.hhmm(r.best.to)}${relDay(r.best.to, now) !== relDay(r.best.from, now) ? ' ' + relDay(r.best.to, now) : ''}.</span></div>` : '';
    const others = r.ranges.slice(1, 4).map(g => g.to > g.from ? `${C.hhmm(g.from)}–${C.hhmm(g.to)} ${relDay(g.from, now)}` : `${C.hhmm(g.from)} ${relDay(g.from, now)}`);
    const startNow = r.best.fromIdx === 0;
    html = `<div class="card-h"><h2>Cheapest start</h2>${C.usesExamples(t) ? '<span class="pill accent">Example prices</span>' : ''}</div>
      <div class="best-hero"><span class="big">${startNow ? 'Now' : C.hhmm(r.best.from)}</span><span class="day">${startNow ? C.hhmm(now) + ' ' : ''}${relDay(r.best.from, now)} · done by ${C.hhmm(fin)}</span></div>
      <div class="best-cost">${money(r.min)} <small>for ${C.kwh(E)} over ${C.durationText(D)}</small></div>
      ${range}
      ${others.length ? `<p class="hint small" style="margin:8px 0 0">Equally cheap: ${others.join(', ')}.</p>` : ''}
      <ul class="cmp-lines">
        ${startNow ? '' : `<li><span>Starting now (${C.hhmm(now)})</span><span>${money(r.nowCost)}</span></li>
        <li class="good"><span>You save by waiting</span><span>${money(r.nowCost - r.min)}</span></li>`}
        ${r.max - r.nowCost > 1e-9 ? `<li><span>Worst start (${C.hhmm(r.maxAt)} ${relDay(r.maxAt, now)})</span><span>${money(r.max)}</span></li>` : ''}
      </ul>`;
  }
  const bd = C.runBreakdown(r.best.from, D, E, t);
  html += `<h3 class="sub-h" style="margin-top:16px">${bd.length > 1 ? 'This run crosses periods' : 'This run'}</h3>
    <div class="stackbar" aria-hidden="true">${bd.map(b => `<span class="p${b.period} pat" style="flex:${b.minutes}"></span>`).join('')}</div>
    ${bd.map(b => `<div class="bk-row">${sw(b.period)}<span class="nm">${pfull(b.period)}<small>${C.hhmm(b.from)}–${C.hhmm(b.to)} · ${C.durationText(b.minutes)} · ${C.kwh(b.kwh)}</small></span><span class="amt">${money(b.cost)}</span></div>`).join('')}`;
  out.innerHTML = html;
  renderChart(r, now);
}
function renderChart(r, now) {
  const step = 15, n = Math.floor((r.costs.length - 1) / step) + 1;
  const span = r.max - r.min;
  const bars = [];
  for (let i = 0; i < n; i++) {
    const c = r.costs[i * step];
    const h = span < 1e-12 ? 50 : 12 + 88 * (c - r.min) / span;
    const cls = [c - r.min < 1e-9 ? 'min' : '', i === 0 ? 'now' : '', chartSel === i ? 'sel' : ''].join(' ').trim();
    bars.push(`<i style="height:${h.toFixed(1)}%" class="${cls}"></i>`);
  }
  const ticks = [], span0 = (n - 1) * step * C.MIN;
  for (let t = Math.ceil(r.start / 3600000) * 3600000; t < r.start + span0; t += 3600000) {
    const L = C.lisbon(t), pos = (t - r.start) / span0;
    if (L.mi === 0 && L.h % 6 === 0 && pos > 0.15 && pos < 0.88) ticks.push(`<span style="left:${(pos * 100).toFixed(2)}%">${C.pad2(L.h)}:00</span>`);
  }
  const sel = chartSel != null ? r.start + chartSel * step * C.MIN : null;
  $('#chart-aside').innerHTML = `<span class="legend" style="margin:0"><span><span class="sw pv" style="width:12px;height:12px" aria-hidden="true"></span>cheapest</span></span>`;
  $('#best-chart').innerHTML = `
    <div class="cbars" id="cbars" tabindex="0" role="slider" aria-label="Start time" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${chartSel ?? 0}"
      aria-valuetext="${sel != null ? `Start ${C.hhmm(sel)}, ${C.eur(r.costs[chartSel * step], 3)}` : `Start now, ${C.eur(r.costs[0], 3)}`}">${bars.join('')}</div>
    <div class="tl-ticks" aria-hidden="true"><span style="left:0;transform:none">now</span>${ticks.join('')}<span style="left:100%;transform:translateX(-100%)">+24 h</span></div>
    <div class="readout">${sel != null ? `Start <b>${C.hhmm(sel)}</b> ${relDay(sel, now)} → <b>${money(r.costs[chartSel * step])}</b>` : 'Tap or use the arrow keys to check any start time (every 15 min).'}</div>`;
  const el = $('#cbars');
  const pick = x => { const b = el.getBoundingClientRect(); chartSel = Math.max(0, Math.min(n - 1, Math.floor((x - b.left) / b.width * n))); renderChart(r, now); $('#cbars').focus({ preventScroll: true }); };
  el.addEventListener('pointerdown', e => pick(e.clientX));
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[e.key];
    if (e.key === 'Home' || e.key === 'End' || d) {
      e.preventDefault();
      chartSel = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, (chartSel ?? 0) + d));
      renderChart(r, now); $('#cbars').focus({ preventScroll: true });
    }
  });
}

/* ---------- Compare ---------- */
const CMP_FIELDS = C.CMP_FIELDS.filter(k => !['kwh', 'vazio', 'ponta'].includes(k));
function fillCompareInputs() {
  $('#cmp-kwh').value = cmp.kwh || ''; $('#cmp-v').value = cmp.vazio || ''; $('#cmp-p').value = cmp.ponta || '';
  CMP_FIELDS.forEach(k => { $('#cmp-' + k).value = cmp[k] || ''; });
}
function renderCompare() {
  if (!renderCompare.done) { fillCompareInputs(); renderCompare.done = true; }
  const r = C.compareTariffs(cmp);
  const sh = r.shares;
  $('#cmp-share').innerHTML = `<div class="share-bar" role="img" aria-label="Vazio ${C.fmt(sh.v, 0, 1)} %, cheias ${C.fmt(sh.c, 0, 1)} %, ponta ${C.fmt(sh.p, 0, 1)} %">
    ${[['v', sh.v], ['c', sh.c], ['p', sh.p]].map(([k, s]) => s > 0 ? `<span class="p${k} pat" style="flex:${s}">${s >= 9 ? LETTER[k] + ' ' + C.fmt(s, 0) + '%' : ''}</span>` : '').join('')}</div>`;
  const out = $('#cmp-result');
  if (!(r.kwh > 0) || r.rows.length < 1) { out.innerHTML = '<p class="hint" style="margin:0">Enter your monthly kWh and the prices of at least one option to see monthly totals.</p>'; return; }
  const name = { simple: 'Simple', bi: 'Bi-horário', tri: 'Tri-horário' };
  out.innerHTML = `<table class="ctable"><thead><tr><th>Option</th><th>Energy</th><th>Power</th><th>Total</th></tr></thead><tbody>
    ${r.rows.map(x => `<tr class="${x.best && r.rows.length > 1 ? 'best' : ''}"><td>${name[x.type]}${x.best && r.rows.length > 1 ? ' <span class="pill best">Cheapest</span>' : ''}</td>
      <td>${C.eur(x.energy)}</td><td>${x.fixed ? C.eur(x.fixed) : '–'}</td><td>${C.eur(x.total)}${!x.best ? `<small>+${C.eur(x.diff)}</small>` : ''}</td></tr>`).join('')}
    </tbody></table>
    <p class="hint small" style="margin:10px 0 0">${C.fmt(r.kwh, 0, 1)} kWh a month: vazio ${C.fmt(sh.v, 0, 1)} %, cheias ${C.fmt(sh.c, 0, 1)} %, ponta ${C.fmt(sh.p, 0, 1)} %. Estimates only: taxes and fees beyond VAT, discounts and social tariff are not included.</p>`;
}
$('#view-compare').addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'cmp-kwh') cmp.kwh = el.value;
  else if (el.id === 'cmp-v') cmp.vazio = el.value;
  else if (el.id === 'cmp-p') cmp.ponta = el.value;
  else if (el.dataset.cmp) cmp[el.dataset.cmp] = el.value;
  else return;
  numField(el, { max: el.id === 'cmp-v' || el.id === 'cmp-p' ? 100 : 1e6 });
  saveCmp(); renderCompare();
});
$('#cmp-flat').addEventListener('click', () => {
  const f = C.flatShares(tf().cycle, tf(), Date.now());
  cmp.vazio = C.fmt(f.v, 0, 1); cmp.ponta = C.fmt(f.p, 0, 1);
  $('#cmp-v').value = cmp.vazio; $('#cmp-p').value = cmp.ponta;
  $('#cmp-flat-hint').textContent = `Same use every hour: the share of hours in each period on the ${CYCLE_NAME[tf().cycle]} this ${C.lisbon(Date.now()).summer ? 'summer' : 'winter'}.`;
  saveCmp(); renderCompare();
});
$('#cmp-fill').addEventListener('click', () => {
  const t = tf();
  const val = k => { const p = C.priceFor(k, t); return p.example ? '' : C.fmt(p.price, 4); };
  if (C.usesExamples(t)) { toast('Enter your prices in My tariff first'); return; }
  if (t.type === 'simple') cmp.simple = val('s');
  if (t.type === 'bi') { cmp.biV = val('v'); cmp.biF = val('f'); }
  if (t.type === 'tri') { cmp.triV = val('v'); cmp.triC = val('c'); cmp.triP = val('p'); }
  const fx = C.parseNum(t.fixedDaily);
  if (fx > 0) cmp[t.type === 'simple' ? 'simpleFixed' : t.type + 'Fixed'] = C.fmt(fx, 4);
  saveCmp(); fillCompareInputs(); renderCompare();
  toast(`Filled the ${TYPE_NAME[t.type]} prices from your tariff`);
});

/* ---------- Tariff ---------- */
function renderTariff() {
  const t = tf();
  $$('#type-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === t.type)));
  $$('#cycle-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cycle === t.cycle)));
  $('#cycle-group').hidden = t.type === 'simple';
  $('#cycle-hint').textContent = t.cycle === 'daily' ? 'The same hours every day of the week.' : 'Different hours on weekdays, Saturdays and Sundays.';
  $('#price-fields').innerHTML = C.TYPE_PERIODS[t.type].map(k => `
    <div class="fgroup"><label class="label" for="price-${k}">${sw(k)}${pfull(k)}</label>
      <div class="unit-wrap"><input class="field" id="price-${k}" data-price="${k}" inputmode="decimal" autocomplete="off" placeholder="Example: ${C.fmt(C.EXAMPLE_PRICES[k], 4)}" value="${esc(t.prices[k] || '')}"><span class="u">€/kWh</span></div></div>`).join('');
  $$('#price-fields .field').forEach(f => numField(f, { max: 5 }));
  $('#vat-inc').checked = t.vatIncluded !== false;
  $('#vat-group').hidden = t.vatIncluded !== false;
  $('#vat-rate').value = C.fmt(t.vatRate, 0, 2);
  $('#fixed-daily').value = t.fixedDaily || '';
  $('#schedule').value = t.schedule;
  $('#switch-group').hidden = t.schedule !== 'switch';
  $('#switch-date').value = t.switchDate || '';
  renderThemeUi();
}
function tariffChanged() { saveSetup(); renderBanner(); }
$$('#type-seg button').forEach(b => b.addEventListener('click', () => { tf().type = b.dataset.type; tariffChanged(); renderTariff(); }));
$$('#cycle-seg button').forEach(b => b.addEventListener('click', () => { tf().cycle = b.dataset.cycle; tariffChanged(); renderTariff(); }));
$('#price-fields').addEventListener('input', e => {
  const k = e.target.dataset.price; if (!k) return;
  tf().prices[k] = e.target.value.trim(); numField(e.target, { max: 5 }); tariffChanged();
});
$('#vat-inc').addEventListener('change', e => { tf().vatIncluded = e.target.checked; $('#vat-group').hidden = e.target.checked; tariffChanged(); });
$('#vat-rate').addEventListener('input', e => { const v = numField(e.target, { max: 100 }); if (v != null && !Number.isNaN(v)) { tf().vatRate = v; tariffChanged(); } });
$('#fixed-daily').addEventListener('input', e => { numField(e.target, { max: 50 }); tf().fixedDaily = e.target.value.trim(); tariffChanged(); });
$('#schedule').addEventListener('change', e => { tf().schedule = e.target.value; $('#switch-group').hidden = e.target.value !== 'switch'; tariffChanged(); });
$('#switch-date').addEventListener('change', e => { tf().switchDate = e.target.value; tariffChanged(); });

/* Backup */
$('#export-btn').addEventListener('click', () => {
  const data = JSON.stringify(C.exportSetup(setup, cmp), null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = `energy-cost-${C.isoDate(Date.now())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Setup exported');
});
$('#import-btn').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    if (f.size > 1e6) throw new Error('too big');
    const obj = JSON.parse(await f.text());
    importData(obj);
  } catch (err) { toast("That file isn't an Energy Cost backup"); }
});
function importData(obj) {
  const next = C.normaliseSetup(obj);
  const prev = JSON.stringify(setup), prevCmp = JSON.stringify(cmp);
  setup = next;
  if (obj && obj.compare && typeof obj.compare === 'object') { cmp = C.normaliseCompare(obj.compare); saveCmp(); renderCompare.done = false; }
  saveSetup(); renderTariff(); renderBanner();
  toast(`Imported ${setup.appliances.length} appliances and your tariff`, () => { setup = JSON.parse(prev); cmp = JSON.parse(prevCmp); saveSetup(); saveCmp(); renderCompare.done = false; renderTariff(); renderBanner(); });
}
window.__energyCostImport = importData; // used by the automated round-trip test

/* ---------- Info sheet ---------- */
let infoSched = 'current', infoCycle = 'daily';
function mapRanges(map) {
  return map.map(([s, l], i) => ({ s, e: i + 1 < map.length ? map[i + 1][0] : C.DAY_MIN, l }));
}
const mm = m => (m === C.DAY_MIN ? '24:00' : `${C.pad2(Math.floor(m / 60))}:${C.pad2(m % 60)}`);
function miniMap(title, map) {
  const rs = mapRanges(map);
  return `<h4>${title}</h4>
    <div class="mini-tl" aria-hidden="true">${rs.map(r => `<span class="p${r.l} pat" style="flex:${r.e - r.s}">${(r.e - r.s) >= 90 ? LETTER[r.l] : ''}</span>`).join('')}</div>
    <div class="mini-txt">${rs.map(r => `<span style="white-space:nowrap">${pname(r.l)} ${mm(r.s)}–${mm(r.e)}</span>`).join(' · ')}</div>`;
}
function renderInfo() {
  $$('#info-sched button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sched === infoSched)));
  $$('#info-cycle button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.icycle === infoCycle)));
  const S = C.SCHEDULES[infoSched];
  let html = '';
  if (infoCycle === 'daily') {
    if (infoSched === 'new2027') html = miniMap('Every day, all year', S.daily.winter.all);
    else html = miniMap('Winter time (hora legal de inverno)', S.daily.winter.all) + miniMap('Summer time (hora legal de verão)', S.daily.summer.all);
  } else {
    for (const season of ['winter', 'summer']) {
      const W = S.weekly[season];
      const sn = season === 'winter' ? 'Winter' : 'Summer';
      html += miniMap(`${sn} · Monday to Friday`, W.wd) + miniMap(`${sn} · Saturday`, W.sat) + (season === 'winter' ? miniMap('Sunday, all year', W.sun) : '');
    }
  }
  $('#info-maps').innerHTML = html;
  $('#info-legend').innerHTML = ['v', 'c', 'p'].map(k => `<span>${sw(k)}${pfull(k)}</span>`).join('') + `<span>${sw('f')}Fora de vazio = cheias + ponta (bi-horário)</span>`;
  const y = C.lisbon(Date.now()).y;
  const [a, b] = C.dstBounds(y);
  const dd = t => { const p = C.lisbon(t); return `${WD[p.dow]} ${p.d} ${MO[p.m]}`; };
  $('#info-notes').innerHTML = `
    <p><strong>Winter and summer</strong> follow the legal clock change. In ${y}, summer time runs from ${dd(a)} to ${dd(b)}. All times are Lisbon time (mainland Portugal); the Azores and Madeira have their own hours, not covered here.</p>
    <p><strong>New hours.</strong> ERSE's Diretiva n.º 3/2026 moves ponta to the evening and makes the daily cycle the same all year. Two- and three-period home meters (BTN) switch between 1 July and 31 December 2027; set your date in My tariff.</p>
    <p><strong>Holidays</strong> use the normal hours for that weekday (ERSE treats them as Sundays only for medium and high voltage).</p>
    <p><strong>Free-market offers</strong> may bill the energy part on their own hours. Most follow ERSE's, but check your contract.</p>`;
}
function openInfo() {
  infoSched = C.scheduleKey(Date.now(), tf()); infoCycle = tf().cycle;
  renderInfo(); $('#info-dlg').showModal();
}
$('#info-btn').addEventListener('click', openInfo);
document.addEventListener('click', e => { if (e.target.closest('[data-open-info]')) openInfo(); });
$$('#info-sched button').forEach(b => b.addEventListener('click', () => { infoSched = b.dataset.sched; renderInfo(); }));
$$('#info-cycle button').forEach(b => b.addEventListener('click', () => { infoCycle = b.dataset.icycle; renderInfo(); }));

/* ---------- Clock ---------- */
let lastMinute = 0, lastPeriod = '';
setInterval(() => {
  const now = Date.now(), m = Math.floor(now / C.MIN);
  if (ui.tab === 'now') renderNow();
  if (m !== lastMinute) {
    lastMinute = m;
    const p = C.periodAt(now, tf());
    if (ui.tab === 'best' && !document.activeElement?.closest('#view-best')) renderBestResult();
    if (ui.tab === 'appliances' && p !== lastPeriod && !document.activeElement?.closest('#app-list')) renderApps();
    lastPeriod = p;
  }
}, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderView(ui.tab); });

/* ---------- Drive sync (Tuna Sync) ---------- */
function registerSync() {
  const ts = window.TunaSync;
  if (!ts || !ts.register) return; // the shared script is missing (offline first visit, blocked): the app works as before
  const replaceAll = (obj) => {
    try { setup = C.normaliseSetup(obj); cmp = C.normaliseCompare(obj && obj.compare); } catch (e) { setup = C.defaultSetup(); cmp = {}; }
    persistSetup(); persistCmp();
    // The data under the screen was replaced: drop any Undo and the appliance dialog that was editing the old copy.
    $('#toast').hidden = true;
    if (dlg.open) dlg.close();
    editing = null;
    renderCompare.done = false;
    renderBestOptions();
    renderView(ui.tab);
  };
  ts.register({
    app: 'energy-cost', title: 'Energy Cost', schemaVersion: 1,
    // Same shape as the manual backup file (minus its export time), and the same normalizer on the way back.
    exportData: () => JSON.parse(JSON.stringify(C.syncObject(setup, cmp))),
    importData: (d) => replaceAll(d),
    clearData: () => replaceAll(C.syncObject(C.defaultSetup(), {})),
    isEmpty: (d) => C.isDefaultSetup(d),
    summarize: (d) => {
      const n = d && d.setup && Array.isArray(d.setup.appliances) ? d.setup.appliances.length : 0;
      const t = d && d.setup && d.setup.tariff && TYPE_NAME[d.setup.tariff.type];
      return `${n} appliance${n === 1 ? '' : 's'}${t ? ' · ' + t + ' tariff' : ''}`;
    },
  });
}

/* ---------- Start ---------- */
renderThemeUi();
renderBestOptions();
showTab(location.hash.slice(1) || ui.tab, false);
registerSync();
