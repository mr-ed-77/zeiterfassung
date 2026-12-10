import * as store from './store.js';
import * as S from './stats.js';
import * as T from './time.js';
import * as CSV from './csvimport.js';
import * as A from './absence.js';
import { monthReport } from './pdfreport.js';
import { renderHelp } from './help.js';
import * as syncUi from './syncui.js';
import { disconnect as syncDisconnect, getStatus as syncStatus } from './sync.js';

const $view = document.getElementById('view');
const $title = document.getElementById('title');
const $tabs = document.querySelectorAll('.tabbar [data-tab]');
const dlg = document.getElementById('dlg');
const $toast = document.getElementById('toast');

const ui = {
  tab: 'track',
  backdateMin: 0,
  day: T.startOfDay(Date.now()),
  statsMode: 'week',
  statsCursor: Date.now(),
};

const $helpBtn = document.getElementById('help-btn');

const TITLES = { track: 'Zeiterfassung', day: 'Tagesprotokoll', stats: 'Übersicht', settings: 'Einstellungen', help: 'Hilfe' };

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const vibrate = () => navigator.vibrate?.(12);

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.remove('show'), 2200);
}

const plan = (d) => A.dayPlan(d, store.settings(), store.absenceMap());

const absLabel = (ab) => {
  const t = A.absenceType(ab.type);
  return `${t.icon} ${esc(t.name)}${ab.half ? ' (½ Tag)' : ''}`;
};

// ======================================================================
// Rendering
// ======================================================================

function render() {
  $title.textContent = TITLES[ui.tab];
  $tabs.forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $helpBtn.classList.toggle('on', ui.tab === 'help');
  $helpBtn.setAttribute('aria-label', ui.tab === 'help' ? 'Hilfe schließen' : 'Hilfe');
  $helpBtn.textContent = ui.tab === 'help' ? '✕' : '?';
  const views = { track: renderTrack, day: renderDay, stats: renderStats, settings: renderSettings, help: renderHelp };
  $view.innerHTML = views[ui.tab]();
}

// Bei Datenänderungen neu zeichnen – die Hilfe nicht (sonst klappen geöffnete Abschnitte zu)
const refresh = () => { if (ui.tab !== 'help') render(); };

// ---------------------------- Erfassen --------------------------------

function todaySummary(now) {
  const from = T.startOfDay(now);
  return S.summarize(store.entries(), from, T.addDays(from, 1), now, store.getActivity);
}

function warnings(sum, cur, now) {
  const w = [];
  const min = (m) => m * T.MIN;
  if (cur && now - cur.start > 12 * T.HOUR) w.push('Läuft seit über 12 Stunden – Feierabend vergessen? Im Tagesprotokoll korrigieren.');
  if (sum.work > 10 * T.HOUR) w.push('Mehr als 10 Stunden Arbeitszeit heute (Höchstgrenze ArbZG).');
  else if (sum.work > 9 * T.HOUR && sum.pause < min(45)) w.push('Ab 9 Stunden Arbeit sind 45 Minuten Pause vorgeschrieben.');
  else if (sum.work > 6 * T.HOUR && sum.pause < min(30)) w.push('Ab 6 Stunden Arbeit sind 30 Minuten Pause vorgeschrieben.');
  return w.map((t) => `<div class="warn">⚠️ ${esc(t)}</div>`).join('');
}

function liveParts() {
  const now = Date.now();
  const cur = store.current();
  const sum = todaySummary(now);
  const p = plan(T.startOfDay(now));
  const soll = p.target ? ` von ${T.fmtHM(p.target)} h` : '';
  const abs = p.absence
    ? `<div class="today-abs" style="--c:${A.absenceType(p.absence.type).color}">${absLabel(p.absence)}${p.absence.note ? ` · ${esc(p.absence.note)}` : ''}${p.credit ? ` · Gutschrift ${T.fmtHM(p.credit)} h` : ''}</div>`
    : '';
  return {
    timer: cur ? T.fmtTimer(now - cur.start) : '--:--:--',
    today: `Heute: <b>${T.fmtHM(sum.work)} h</b>${soll} Arbeitszeit · ${T.fmtHM(sum.pause)} h Pause${abs}`,
    warn: warnings(sum, cur, now),
  };
}

const tile = (act, cur) => `
  <button class="tile ${cur?.activityId === act.id ? 'active' : ''}" style="--c:${esc(act.color)}"
          data-action="start" data-id="${esc(act.id)}">
    <span class="ic">${esc(act.icon)}</span><span class="nm">${esc(act.name)}</span>
  </button>`;

function renderTrack() {
  const cur = store.current();
  const a = cur && store.getActivity(cur.activityId);
  const live = liveParts();
  const offsets = [0, 5, 15, 30];
  const todayAbs = plan(T.startOfDay(Date.now())).absence;
  return `
    <section class="status ${cur ? 'running' : ''}" style="--c:${esc(a ? a.color : '#94a3b8')}">
      <div class="status-label">${cur ? `${esc(a.icon)} ${esc(a.name)}` : 'Nicht eingestempelt'}</div>
      <div class="timer" data-live="timer">${live.timer}</div>
      <div class="since">${cur ? `seit ${T.fmtTime(cur.start)} Uhr` : 'Tippe auf eine Tätigkeit, um zu starten'}</div>
    </section>
    <div class="today" data-live="today">${live.today}</div>

    <div class="backdate">
      <span>Zeitpunkt:</span>
      ${offsets.map((m) => `<button class="chip ${ui.backdateMin === m ? 'on' : ''}" data-action="backdate" data-min="${m}">${m ? `vor ${m} min` : 'jetzt'}</button>`).join('')}
    </div>

    <div class="tiles">${store.activeActivities().map((act) => tile(act, cur)).join('')}</div>
    <div class="tiles">
      ${tile(store.PAUSE, cur)}
      <button class="tile stop" data-action="stop" ${cur ? '' : 'disabled'}>
        <span class="ic">🏠</span><span class="nm">Feierabend</span>
      </button>
    </div>
    <div data-live="warn">${live.warn}</div>

    <h3>Abwesenheit</h3>
    <div class="tiles four">${Object.values(A.ABSENCE_TYPES).map((t) => `
      <button class="tile small ${todayAbs?.type === t.id && !todayAbs.auto ? 'active marked' : ''}" style="--c:${t.color}" data-action="abs-new" data-type="${t.id}">
        <span class="ic">${t.icon}</span><span class="nm">${esc(t.name)}</span>
      </button>`).join('')}
    </div>
    <p class="hint">Für heute oder einen Zeitraum eintragen, z. B. den ganzen Urlaub. Nachpflegen auch im Tagesprotokoll und in der Übersicht.</p>`;
}

function updateLive() {
  if (ui.tab !== 'track') return;
  const live = liveParts();
  for (const [k, html] of Object.entries(live)) {
    const el = $view.querySelector(`[data-live="${k}"]`);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  }
}

// ---------------------------- Tag -------------------------------------

const fmtSaldo = (ms) => `${ms >= 0 ? '+' : ''}${T.fmtHM(ms)}`;

const kpi = (label, value, cls = '') => `<div class="kpi ${cls}"><div class="kl">${label}</div><div class="kv">${value}</div></div>`;

function entryRow(e, from, now) {
  const a = store.getActivity(e.activityId);
  const end = e.end ?? now;
  const fmt = (t) => (t < from || t >= T.addDays(from, 1) ? `${T.fmtShortDate(t)} ` : '') + T.fmtTime(t);
  return `
    <li class="entry" style="--c:${esc(a.color)}" data-action="entry-edit" data-id="${esc(e.id)}">
      <div class="et">${fmt(e.start)}<br><span>${e.end === null ? 'läuft' : fmt(end)}</span></div>
      <div class="ea">${esc(a.icon)} ${esc(a.name)}${e.note ? `<div class="en">${esc(e.note)}</div>` : ''}</div>
      <div class="ed">${T.fmtHM(end - e.start)}</div>
    </li>`;
}

function renderDay() {
  const now = Date.now();
  const from = ui.day;
  const to = T.addDays(from, 1);
  const list = S.entriesIn(store.entries(), from, to, now);
  const sum = S.summarize(store.entries(), from, to, now, store.getActivity);
  const p = plan(from);
  let absCard = '';
  if (p.absence) {
    const t = A.absenceType(p.absence.type);
    const sub = [p.absence.auto ? (p.holiday ? 'gesetzlicher Feiertag' : 'vom Arbeitgeber geschenkt') : '', p.absence.note,
      p.absence.auto ? '' : p.holiday ? `${p.holiday} (Feiertag)` : p.giftNote, p.credit ? `Gutschrift ${T.fmtHM(p.credit)} h` : (t.credit ? 'kein Arbeitstag' : 'keine Gutschrift')]
      .filter(Boolean).map(esc).join(' · ');
    absCard = `
      <div class="absence" style="--c:${t.color}" ${p.absence.auto ? '' : `data-action="abs-edit" data-date="${T.isoDate(from)}"`}>
        <span class="ic">${t.icon}</span>
        <span class="nm">${esc(t.name)}${p.absence.half ? ' (halber Tag)' : ''}<small>${sub}</small></span>
        ${p.absence.auto ? '' : '<span class="chev">✎</span>'}
      </div>`;
  }
  return `
    <div class="datenav">
      <button class="navbtn" data-action="day-prev" aria-label="Vorheriger Tag">‹</button>
      <button class="datelabel" data-action="day-today">${T.fmtDate(from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</button>
      <button class="navbtn" data-action="day-next" aria-label="Nächster Tag">›</button>
    </div>
    <div class="kpis">
      ${kpi('Arbeitszeit', `${T.fmtHM(sum.work)} h`)}
      ${kpi('Pause', `${T.fmtHM(sum.pause)} h`)}
      ${kpi('Von – Bis', sum.first === null ? '–' : `${T.fmtTime(sum.first)}–${T.fmtEndTime(sum.last, from)}`)}
    </div>
    <p class="hint center">Soll: ${p.target ? `${T.fmtHM(p.target)} h` : 'arbeitsfrei'}${p.credit ? ` · Abwesenheit: ${T.fmtHM(p.credit)} h` : ''} · Saldo: ${fmtSaldo(sum.work + p.credit - p.target)} h</p>
    ${absCard}
    <ul class="entries">
      ${list.map((e) => entryRow(e, from, now)).join('') || '<li class="empty">Keine Einträge an diesem Tag</li>'}
    </ul>
    <div class="row">
      <button class="btn primary" data-action="entry-new">+ Eintrag nachtragen</button>
      ${p.absence && !p.absence.auto ? '' : `<button class="btn" data-action="abs-new" data-date="${T.isoDate(from)}">+ Abwesenheit</button>`}
    </div>
    <p class="hint">Tippe auf einen Eintrag oder eine Abwesenheit, um sie zu bearbeiten.</p>`;
}

// ---------------------------- Übersicht -------------------------------

function statsRange() {
  const c = ui.statsCursor;
  if (ui.statsMode === 'day') {
    const from = T.startOfDay(c);
    return { from, to: T.addDays(from, 1), label: T.fmtDate(from, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) };
  }
  if (ui.statsMode === 'week') {
    const from = T.startOfWeek(c);
    const to = T.addDays(from, 7);
    return { from, to, label: `KW ${T.isoWeek(from)} · ${T.fmtShortDate(from)}–${T.fmtDate(T.addDays(from, 6), { day: '2-digit', month: '2-digit', year: 'numeric' })}` };
  }
  const from = T.startOfMonth(c);
  return { from, to: T.addMonths(from, 1), label: T.fmtDate(from, { month: 'long', year: 'numeric' }) };
}

function shiftStats(dir) {
  const c = ui.statsCursor;
  ui.statsCursor = ui.statsMode === 'day' ? T.addDays(c, dir) : ui.statsMode === 'week' ? T.addDays(c, 7 * dir) : T.addMonths(c, dir);
}

function vacationKpi() {
  const set = store.settings();
  const year = new Date(ui.statsCursor).getFullYear();
  const used = A.vacationUsed(year, set, store.absences());
  if (!set.vacationDays) return kpi(`Urlaub ${year}`, `${A.fmtDays(used)} Tage`);
  const left = set.vacationDays - used;
  return kpi(`Resturlaub ${year}`, `${A.fmtDays(left)} von ${A.fmtDays(set.vacationDays)}`, left < 0 ? 'neg' : '');
}

// Abwesenheiten im Zeitraum: Zusammenfassung, Liste zum Bearbeiten und Button zum Nachtragen
function absenceSection(from, to, bal) {
  const counts = Object.entries(bal.days).filter(([, n]) => n)
    .map(([id, n]) => `${A.absenceType(id).icon} ${esc(A.absenceType(id).name)}: <b>${A.fmtDays(n)}</b>`).join(' · ');
  const list = store.absences().filter((a) => {
    const t = A.fromIso(a.date);
    return t >= from && t < to;
  });
  const items = list.map((a) => {
    const t = A.fromIso(a.date);
    const ty = A.absenceType(a.type);
    return `
      <li class="entry" style="--c:${ty.color}" data-action="abs-edit" data-date="${a.date}">
        <div class="et">${T.fmtDate(t, { weekday: 'short' })}<br><span>${T.fmtShortDate(t)}</span></div>
        <div class="ea">${absLabel(a)}${a.note ? `<div class="en">${esc(a.note)}</div>` : ''}</div>
        <div class="ed">${plan(t).credit ? T.fmtHM(plan(t).credit) : ''}</div>
      </li>`;
  }).join('');
  const def = Date.now() >= from && Date.now() < to ? T.startOfDay(Date.now()) : from;
  return `
    <h3>Abwesenheiten</h3>
    ${counts ? `<p class="hint">Tage im Zeitraum: ${counts}</p>` : ''}
    <ul class="entries compact">${items || '<li class="empty">Keine eingetragenen Abwesenheiten</li>'}</ul>
    <button class="btn block" data-action="abs-new" data-date="${T.isoDate(def)}">+ Urlaub, Krank, Feiertag … eintragen</button>`;
}

function renderStats() {
  const now = Date.now();
  const { from, to, label } = statsRange();
  const all = store.entries();
  const sum = S.summarize(all, from, to, now, store.getActivity);
  const set = store.settings();
  const bal = A.balance(from, to, set, store.absenceMap(), now);
  const target = bal.target;
  const saldo = sum.work + bal.credit - target;

  const bars = [...sum.byActivity.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, ms]) => {
      const a = store.getActivity(id);
      const pct = sum.total ? (ms / sum.total) * 100 : 0;
      return `
        <div class="bar" style="--c:${esc(a.color)}">
          <div class="bl"><span>${esc(a.icon)} ${esc(a.name)}</span><span>${T.fmtHM(ms)} h</span></div>
          <div class="bt"><div class="bf" style="width:${pct.toFixed(1)}%"></div></div>
        </div>`;
    }).join('');

  let days = '';
  if (ui.statsMode !== 'day') {
    const rows = S.eachDay(from, to, (d, next) => {
      const s = S.summarize(all, d, next, now, store.getActivity);
      const p = plan(d);
      if (!s.total && !p.absence && ui.statsMode === 'month') return '';
      const times = s.first === null ? '' : `${T.fmtTime(s.first)}–${T.fmtEndTime(s.last, d)}`;
      const abs = p.absence
        ? `<span class="abs-tag" style="--c:${A.absenceType(p.absence.type).color}" title="${esc(p.absence.note)}">${absLabel(p.absence)}${p.credit ? ` ${T.fmtHM(p.credit)}` : ''}</span>`
        : '';
      return `
        <tr class="${p.workday ? '' : 'we'} ${s.total || p.absence ? '' : 'none'}" data-action="goto-day" data-day="${d}">
          <td>${T.fmtDate(d, { weekday: 'short', day: '2-digit', month: '2-digit' })}</td>
          <td>${[times, abs].filter(Boolean).join(' ') || '–'}</td>
          <td class="num">${s.pause ? T.fmtHM(s.pause) : ''}</td>
          <td class="num"><b>${s.work ? T.fmtHM(s.work) : ''}</b></td>
        </tr>`;
    }).join('');
    days = `
      <h3>Tage</h3>
      <table class="days">
        <thead><tr><th>Tag</th><th>Von–Bis</th><th class="num">Pause</th><th class="num">Arbeit</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="empty">Keine Einträge</td></tr>'}</tbody>
      </table>`;
  }

  const seg = (m, l) => `<button class="${ui.statsMode === m ? 'on' : ''}" data-action="stats-mode" data-mode="${m}">${l}</button>`;
  return `
    <div class="segmented">${seg('day', 'Tag')}${seg('week', 'Woche')}${seg('month', 'Monat')}</div>
    <div class="datenav">
      <button class="navbtn" data-action="stats-prev" aria-label="Zurück">‹</button>
      <button class="datelabel" data-action="stats-today">${esc(label)}</button>
      <button class="navbtn" data-action="stats-next" aria-label="Weiter">›</button>
    </div>
    <div class="kpis four">
      ${kpi('Arbeitszeit', `${T.fmtHM(sum.work)} h`)}
      ${kpi('Abwesenheit (Gutschrift)', `${T.fmtHM(bal.credit)} h`)}
      ${kpi('Soll bis heute', `${T.fmtHM(target)} h`)}
      ${kpi('Saldo', `${fmtSaldo(saldo)} h`, saldo >= 0 ? 'pos' : 'neg')}
      ${kpi('Pause', `${T.fmtHM(sum.pause)} h`)}
      ${vacationKpi()}
    </div>
    ${absenceSection(from, to, bal)}
    <h3>Nach Tätigkeit</h3>
    <div class="bars">${bars || '<p class="empty">Keine Einträge</p>'}</div>
    ${days}
    <h3>Monatsbericht (PDF)</h3>
    <button class="btn primary block" data-action="pdf-month">⬇ Arbeitszeitnachweis ${esc(T.fmtDate(T.startOfMonth(ui.statsCursor), { month: 'long', year: 'numeric' }))}</button>
    ${store.settings().reportName ? '' : '<p class="hint">Tipp: Unter Einstellungen einen Namen für den Bericht hinterlegen.</p>'}
    <h3>Export (CSV für Excel)</h3>
    <div class="row">
      <button class="btn" data-action="csv-entries">⬇ Einzelne Einträge</button>
      <button class="btn" data-action="csv-days">⬇ Tagessummen</button>
    </div>`;
}

// ---------------------------- Einstellungen ---------------------------

function renderSettings() {
  const acts = store.activeActivities();
  const set = store.settings();
  const wdKey = set.workDays.join(',');
  const rows = acts.map((a, i) => `
    <li class="act" style="--c:${esc(a.color)}">
      <span class="ic">${esc(a.icon)}</span>
      <span class="nm">${esc(a.name)}<small>${a.countsAsWork ? 'zählt als Arbeitszeit' : 'keine Arbeitszeit'}</small></span>
      <button class="icon" data-action="act-up" data-id="${esc(a.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
      <button class="icon" data-action="act-down" data-id="${esc(a.id)}" ${i === acts.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
      <button class="icon" data-action="act-edit" data-id="${esc(a.id)}" aria-label="Bearbeiten">✎</button>
    </li>`).join('');
  return `
    <h3>Tätigkeiten</h3>
    <ul class="acts">${rows}</ul>
    <button class="btn block" data-action="act-new">+ Tätigkeit hinzufügen</button>

    <h3>Arbeitszeit</h3>
    <label class="field inline">Wochenstunden (Soll)
      <input type="number" min="0" max="80" step="0.5" inputmode="decimal" value="${set.weeklyHours}" data-change="weekly-hours">
    </label>
    <div class="field inline col">
      <div class="lbl">Arbeitstage
        <span class="presets">
          <button class="chip ${wdKey === '1,2,3,4,5' ? 'on' : ''}" data-action="workdays-preset" data-days="1,2,3,4,5">5-Tage-Woche</button>
          <button class="chip ${wdKey === '1,2,3,4,5,6' ? 'on' : ''}" data-action="workdays-preset" data-days="1,2,3,4,5,6">6-Tage-Woche</button>
        </span>
      </div>
      <div class="weekdays">${A.WEEKDAYS.map(([n, l]) => `<button class="chip ${set.workDays.includes(n) ? 'on' : ''}" data-action="workday-toggle" data-day="${n}" aria-pressed="${set.workDays.includes(n)}">${l}</button>`).join('')}</div>
    </div>
    <p class="hint">Tages-Soll: <b>${T.fmtHM(A.dailyTarget(set))} h</b> je Arbeitstag
      (${String(set.weeklyHours).replace('.', ',')} h ÷ ${set.workDays.length} Tage). Urlaub, Krankheit und Feiertage
      werden an Arbeitstagen mit dem Tages-Soll gutgeschrieben.</p>

    <h3>Feiertage &amp; Urlaub</h3>
    <label class="field inline">Bundesland
      <select data-change="holiday-state">${A.STATES.map(([id, name]) => `<option value="${id}" ${set.holidayState === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
    </label>
    <p class="hint">Gesetzliche Feiertage werden automatisch eingetragen. Regionale Feiertage
      (z. B. Mariä Himmelfahrt in Teilen Bayerns, Augsburger Friedensfest) bitte von Hand als Feiertag eintragen.</p>
    <label class="field inline">Heiligabend &amp; Silvester
      <select data-change="special-days">${A.SPECIAL_DAYS.map(([id, name]) => `<option value="${id}" ${set.specialDays === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
    </label>
    <p class="hint">Gilt, wenn der 24.12. bzw. 31.12. ein Arbeitstag ist. Der geschenkte Teil wird gutgeschrieben;
      Urlaub an diesen Tagen verbraucht nur den Rest (bei „½ Tag frei“ also ½ Urlaubstag).</p>
    <label class="field inline">Urlaubsanspruch (Tage/Jahr)
      <input type="number" min="0" max="365" step="0.5" inputmode="decimal" value="${set.vacationDays}" data-change="vacation-days">
    </label>

    <h3>Monatsbericht</h3>
    <label class="field inline">Name im PDF
      <input type="text" maxlength="80" placeholder="Vor- und Nachname" value="${esc(store.settings().reportName ?? '')}" data-change="report-name" style="width:60%;text-align:left">
    </label>

    <h3>Synchronisation (Google Drive)</h3>
    <div id="sync-box">${syncUi.settingsHtml()}</div>

    <h3>Datensicherung</h3>
    <p class="hint">${syncStatus().configured
      ? 'Die Daten werden über Google Drive mit deinen anderen Geräten abgeglichen. Ein zusätzliches Backup schadet trotzdem nicht.'
      : 'Alle Daten liegen nur auf diesem Gerät. Bitte regelmäßig ein Backup exportieren oder die Synchronisation einrichten.'}</p>
    <div class="row">
      <button class="btn" data-action="backup-export">⬇ Backup exportieren</button>
      <label class="btn">⬆ Backup importieren<input type="file" accept="application/json,.json" hidden data-change="backup-import"></label>
    </div>
    <button class="btn danger block" data-action="reset">Alle Daten auf diesem Gerät löschen</button>
    <p class="hint" id="persist"></p>

    <h3>CSV-Import</h3>
    <p class="hint">Einträge aus einer CSV-Datei hinzufügen – gleiches Format wie der Export „Einzelne Einträge“.
      Vorhandene Daten bleiben erhalten, doppelte Einträge werden übersprungen.</p>
    <label class="btn block">⬆ CSV-Datei importieren<input type="file" accept=".csv,text/csv,text/plain" hidden data-change="csv-import"></label>`;
}

// Vorschau des CSV-Imports mit Bestätigung
function showCsvImport(fileName, text) {
  const res = CSV.analyze(text, {
    activities: store.allActivities(), entries: store.entries(), absences: store.absences(), settings: store.settings(),
  });
  const n = res.entries.length;
  const na = res.absences.length;
  const absCounts = Object.values(A.ABSENCE_TYPES)
    .map((t) => [t, res.absences.filter((a) => a.type === t.id).length]).filter(([, c]) => c)
    .map(([t, c]) => `${t.icon} ${esc(t.name)}: ${c}`).join(' · ');
  const dateOpts = { day: '2-digit', month: '2-digit', year: 'numeric' };
  const lineList = (lines) => lines.slice(0, 20).join(', ') + (lines.length > 20 ? ' …' : '');
  const items = [
    n || na
      ? `<li>✅ <b>${n} ${n === 1 ? 'Eintrag' : 'Einträge'}${na ? ` und ${na} ${na === 1 ? 'Abwesenheitstag' : 'Abwesenheitstage'}` : ''} ${n + na === 1 ? 'wird' : 'werden'} importiert</b><br><small>${T.fmtDate(res.from, dateOpts)} – ${T.fmtDate(res.to, dateOpts)}</small></li>`
      : '<li>Keine importierbaren Einträge gefunden.</li>',
    na ? `<li>📅 Abwesenheiten: ${absCounts}${res.absReplaced ? `<br><small>${res.absReplaced} vorhandene Abwesenheiten am selben Tag werden ersetzt</small>` : ''}</li>` : '',
    res.newActivities.length
      ? `<li>➕ Neue Tätigkeiten: ${res.newActivities.map((a) => `<b>${esc(a.name)}</b>${a.countsAsWork ? '' : ' (keine Arbeitszeit)'}`).join(', ')}</li>` : '',
    res.duplicates ? `<li>⏭️ ${res.duplicates} bereits vorhandene Einträge werden übersprungen</li>` : '',
    res.overlaps.length ? `<li>⚠️ ${res.overlaps.length} Einträge überschneiden sich zeitlich mit anderen (Zeile ${lineList(res.overlaps)}) – werden trotzdem importiert</li>` : '',
    res.errors.length ? `<li>❌ ${res.errors.length} fehlerhafte Zeilen werden übersprungen</li>` : '',
  ].join('');
  const errors = res.errors.length
    ? `<details class="errors"><summary>Fehler anzeigen</summary><ul>${res.errors.map((e) => `<li>Zeile ${e.line}: ${esc(e.msg)}</li>`).join('')}</ul></details>`
    : '';
  openDialog(`
    <h2>CSV-Import</h2>
    <p class="hint">${esc(fileName)}</p>
    <ul class="summary">${items}</ul>
    ${errors}
    <p class="error" hidden></p>
    <div class="actions">
      <span class="spacer"></span>
      <button type="button" class="btn" data-dlg="cancel">Abbrechen</button>
      <button type="submit" class="btn primary" ${n || na ? '' : 'disabled'}>Importieren</button>
    </div>`,
  () => {
    store.importEntries(res.newActivities, res.entries, res.absences);
    toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'}${na ? `, ${na} Abwesenheitstage` : ''} importiert`);
  });
}

// ======================================================================
// Dialoge
// ======================================================================

function openDialog(html, onSubmit, extra = {}) {
  dlg.innerHTML = `<form class="form" novalidate>${html}</form>`;
  const form = dlg.querySelector('form');
  const err = form.querySelector('.error');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const msg = onSubmit(new FormData(form));
    if (msg) { err.textContent = msg; err.hidden = false; return; }
    dlg.close();
  });
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-dlg]');
    if (!b) return;
    if (b.dataset.dlg === 'cancel') dlg.close();
    else if (extra[b.dataset.dlg] && extra[b.dataset.dlg]() !== false) dlg.close();
  });
  dlg.showModal();
}

function activityOptions(selectedId) {
  const list = [...store.activeActivities(), store.PAUSE];
  if (selectedId && !list.some((a) => a.id === selectedId)) list.push(store.getActivity(selectedId));
  return list.map((a) => `<option value="${esc(a.id)}" ${a.id === selectedId ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('');
}

function editEntry(entry) {
  const isNew = !entry;
  const now = Date.now();
  let start, end;
  if (isNew) {
    const base = ui.day === T.startOfDay(now) ? now - T.HOUR : ui.day + 8 * T.HOUR;
    start = Math.floor(base / (15 * T.MIN)) * 15 * T.MIN;
    end = start + T.HOUR;
  } else {
    ({ start, end } = entry);
  }
  const cur = store.current();
  const mayRun = !cur || (entry && entry.end === null);
  openDialog(`
    <h2>${isNew ? 'Eintrag nachtragen' : 'Eintrag bearbeiten'}</h2>
    <label class="field">Tätigkeit<select name="activityId">${activityOptions(entry?.activityId ?? store.activeActivities()[0]?.id)}</select></label>
    <label class="field">Beginn<input type="datetime-local" name="start" required value="${T.toLocalInput(start)}"></label>
    <label class="field">Ende<input type="datetime-local" name="end" value="${end === null ? '' : T.toLocalInput(end)}"></label>
    ${mayRun ? '<p class="hint">Ende leer lassen = läuft noch.</p>' : ''}
    <label class="field">Notiz<input type="text" name="note" maxlength="200" placeholder="z. B. Kunde, Ort, km" value="${esc(entry?.note ?? '')}"></label>
    <p class="error" hidden></p>
    <div class="actions">
      ${isNew ? '' : '<button type="button" class="btn danger" data-dlg="delete">Löschen</button>'}
      <span class="spacer"></span>
      <button type="button" class="btn" data-dlg="cancel">Abbrechen</button>
      <button type="submit" class="btn primary">Speichern</button>
    </div>`,
  (fd) => {
    const s = T.fromLocalInput(fd.get('start'));
    const e = T.fromLocalInput(fd.get('end'));
    if (s === null) return 'Bitte einen Beginn angeben.';
    if (e === null && !mayRun) return 'Es läuft bereits eine andere Tätigkeit – bitte ein Ende angeben.';
    if (e !== null && e <= s) return 'Das Ende muss nach dem Beginn liegen.';
    if (e === null && s > Date.now()) return 'Ein laufender Eintrag kann nicht in der Zukunft beginnen.';
    const data = { activityId: fd.get('activityId'), start: s, end: e, note: String(fd.get('note') || '').trim() };
    if (isNew) store.addEntry(data);
    else store.updateEntry(entry.id, data);
    toast('Gespeichert');
  },
  {
    delete: () => {
      if (!confirm('Diesen Eintrag wirklich löschen?')) return false;
      store.deleteEntry(entry.id);
      toast('Eintrag gelöscht');
    },
  });
}

// Abwesenheit eintragen (für einen Tag oder Zeitraum) bzw. einen Tag bearbeiten
// date: vorhandene Abwesenheit bearbeiten; from: Vorbelegung für eine neue; type: vorausgewählte Art
function editAbsence({ date = null, from: fromDate = null, type = null }) {
  const existing = date ? store.absenceMap().get(date) ?? null : null;
  const day = existing ? A.fromIso(date) : fromDate ? A.fromIso(fromDate) : T.startOfDay(Date.now());
  const sel = type ?? existing?.type ?? 'urlaub';
  const set = store.settings();
  openDialog(`
    <h2>${existing ? 'Abwesenheit bearbeiten' : 'Abwesenheit eintragen'}</h2>
    <div class="field">Art
      <div class="abs-types">${Object.values(A.ABSENCE_TYPES).map((t) => `
        <label style="--c:${t.color}"><input type="radio" name="type" value="${t.id}" ${t.id === sel ? 'checked' : ''}><span>${t.icon} ${esc(t.name)}</span></label>`).join('')}
      </div>
    </div>
    <div class="two">
      <label class="field">${existing ? 'Datum' : 'Von'}<input type="date" name="from" required value="${T.isoDate(day)}"></label>
      ${existing ? '' : `<label class="field">Bis<input type="date" name="to" value="${T.isoDate(day)}"></label>`}
    </div>
    <label class="check"><input type="checkbox" name="half" ${existing?.half ? 'checked' : ''}> Halber Tag</label>
    <label class="field">Notiz<input type="text" name="note" maxlength="200" placeholder="z. B. Sommerurlaub, AU bis …" value="${esc(existing?.note ?? '')}"></label>
    <p class="hint">Gutschrift: ${T.fmtHM(A.dailyTarget(set))} h je Arbeitstag (Zeitausgleich: keine – baut Überstunden ab).
      ${existing ? '' : 'Bei einem Zeitraum werden arbeitsfreie Tage und Feiertage übersprungen; vorhandene Abwesenheiten werden ersetzt.'}</p>
    <p class="error" hidden></p>
    <div class="actions">
      ${existing ? '<button type="button" class="btn danger" data-dlg="delete">Löschen</button>' : ''}
      <span class="spacer"></span>
      <button type="button" class="btn" data-dlg="cancel">Abbrechen</button>
      <button type="submit" class="btn primary">Speichern</button>
    </div>`,
  (fd) => {
    const from = T.fromLocalInput(fd.get('from'));
    const to = existing ? from : (T.fromLocalInput(fd.get('to')) ?? from);
    if (from === null) return 'Bitte ein Datum angeben.';
    if (to < from) return '„Bis“ darf nicht vor „Von“ liegen.';
    if (to - from > 366 * 24 * T.HOUR) return 'Der Zeitraum darf höchstens ein Jahr umfassen.';
    const kind = fd.get('type');
    const half = fd.get('half') === 'on';
    if (half && to !== from) return 'Ein halber Tag geht nur für ein einzelnes Datum.';
    const dates = A.daysForRange(from, to, kind, set);
    if (!dates.length) return 'Im Zeitraum liegt kein Arbeitstag.';
    const note = String(fd.get('note') || '').trim();
    if (existing && existing.date !== dates[0]) store.deleteAbsence(existing.date);
    store.setAbsences(dates.map((d) => ({ date: d, type: kind, half, note })));
    const t = A.absenceType(kind);
    toast(dates.length === 1 ? `${t.name} eingetragen` : `${t.name}: ${dates.length} Tage eingetragen`);
  },
  {
    delete: () => {
      store.deleteAbsence(existing.date);
      toast('Abwesenheit gelöscht');
    },
  });
}

const EMOJIS = ['💼', '🚗', '🚆', '✈️', '🤝', '📞', '💻', '📝', '🛠️', '🎓', '🏢', '🏠', '📦', '🧾', '⭐'];
const COLORS = ['#2563eb', '#d97706', '#059669', '#7c3aed', '#dc2626', '#0891b2', '#db2777', '#65a30d', '#475569'];

function editActivity(act) {
  const isNew = !act;
  const a = act ?? { name: '', icon: EMOJIS[0], color: COLORS[store.activeActivities().length % COLORS.length], countsAsWork: true };
  openDialog(`
    <h2>${isNew ? 'Neue Tätigkeit' : 'Tätigkeit bearbeiten'}</h2>
    <label class="field">Name<input type="text" name="name" maxlength="30" required value="${esc(a.name)}" placeholder="z. B. Schulung"></label>
    <div class="field">Symbol
      <div class="picker">${EMOJIS.map((e) => `<label><input type="radio" name="icon" value="${e}" ${e === a.icon ? 'checked' : ''}><span>${e}</span></label>`).join('')}
        ${EMOJIS.includes(a.icon) ? '' : `<label><input type="radio" name="icon" value="${esc(a.icon)}" checked><span>${esc(a.icon)}</span></label>`}
      </div>
    </div>
    <div class="field">Farbe
      <div class="picker">${COLORS.map((c) => `<label><input type="radio" name="color" value="${c}" ${c === a.color ? 'checked' : ''}><span class="sw" style="background:${c}"></span></label>`).join('')}
        ${COLORS.includes(a.color) ? '' : `<label><input type="radio" name="color" value="${esc(a.color)}" checked><span class="sw" style="background:${esc(a.color)}"></span></label>`}
      </div>
    </div>
    <label class="check"><input type="checkbox" name="countsAsWork" ${a.countsAsWork ? 'checked' : ''}> Zählt als Arbeitszeit</label>
    <p class="error" hidden></p>
    <div class="actions">
      ${isNew ? '' : '<button type="button" class="btn danger" data-dlg="delete">Entfernen</button>'}
      <span class="spacer"></span>
      <button type="button" class="btn" data-dlg="cancel">Abbrechen</button>
      <button type="submit" class="btn primary">Speichern</button>
    </div>`,
  (fd) => {
    const name = String(fd.get('name') || '').trim();
    if (!name) return 'Bitte einen Namen angeben.';
    const data = { name, icon: fd.get('icon') || '•', color: fd.get('color') || COLORS[0], countsAsWork: fd.get('countsAsWork') === 'on' };
    if (isNew) store.addActivity(data);
    else store.updateActivity(act.id, data);
  },
  {
    delete: () => {
      if (store.current()?.activityId === act.id) { alert('Diese Tätigkeit läuft gerade. Bitte zuerst wechseln oder Feierabend machen.'); return false; }
      if (!confirm(`„${act.name}“ entfernen? Bereits erfasste Zeiten bleiben erhalten.`)) return false;
      store.removeActivity(act.id);
    },
  });
}

// ======================================================================
// Dateien
// ======================================================================

async function saveFile(name, text, type) {
  const blob = new Blob([text], { type });
  const file = new File([blob], name, { type });
  const mobile = matchMedia('(pointer: coarse)').matches;
  if (mobile && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportCsv(kind) {
  const now = Date.now();
  const { from, to } = statsRange();
  const ctx = { settings: store.settings(), absMap: store.absenceMap(), absences: store.absences() };
  const csv = kind === 'days'
    ? S.daysCsv(store.entries(), from, to, now, store.getActivity, store.allActivities(), ctx)
    : S.entriesCsv(store.entries(), from, to, now, store.getActivity, ctx);
  const name = `zeiterfassung_${kind === 'days' ? 'tage' : 'eintraege'}_${T.isoDate(from)}_bis_${T.isoDate(T.addDays(to, -1))}.csv`;
  saveFile(name, csv, 'text/csv');
}

async function requestPersistence() {
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
}

async function showPersistence() {
  const el = document.getElementById('persist');
  if (!el || !navigator.storage?.persisted) return;
  el.textContent = (await navigator.storage.persisted())
    ? '✓ Der Browser hat dauerhaften Speicher zugesagt.'
    : 'Hinweis: Speicher nicht als dauerhaft markiert. Die App am besten zum Startbildschirm hinzufügen.';
}

// ======================================================================
// Ereignisse
// ======================================================================

const actions = {
  start: (b) => {
    store.startActivity(b.dataset.id, Date.now() - ui.backdateMin * T.MIN);
    ui.backdateMin = 0;
    vibrate();
    requestPersistence();
  },
  stop: () => {
    store.stop(Date.now() - ui.backdateMin * T.MIN);
    ui.backdateMin = 0;
    vibrate();
    toast('Feierabend! 🏠');
  },
  backdate: (b) => { ui.backdateMin = Number(b.dataset.min); render(); },

  'day-prev': () => { ui.day = T.addDays(ui.day, -1); render(); },
  'day-next': () => { ui.day = T.addDays(ui.day, 1); render(); },
  'day-today': () => { ui.day = T.startOfDay(Date.now()); render(); },
  'entry-edit': (b) => editEntry(store.entries().find((e) => e.id === b.dataset.id)),
  'entry-new': () => editEntry(null),

  'stats-mode': (b) => { ui.statsMode = b.dataset.mode; render(); },
  'stats-prev': () => { shiftStats(-1); render(); },
  'stats-next': () => { shiftStats(1); render(); },
  'stats-today': () => { ui.statsCursor = Date.now(); render(); },
  'goto-day': (b) => { ui.day = Number(b.dataset.day); ui.tab = 'day'; render(); },
  'csv-entries': () => exportCsv('entries'),
  'csv-days': () => exportCsv('days'),
  'pdf-month': () => {
    const month = T.startOfMonth(ui.statsCursor);
    const pdf = monthReport({
      month,
      entries: store.entries(),
      getActivity: store.getActivity,
      settings: store.settings(),
      absMap: store.absenceMap(),
      name: store.settings().reportName,
    });
    const slug = (store.settings().reportName || '').replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '_').replace(/^_|_$/g, '');
    saveFile(`Arbeitszeitnachweis_${T.isoDate(month).slice(0, 7)}${slug ? `_${slug}` : ''}.pdf`, pdf, 'application/pdf');
  },

  'abs-new': (b) => {
    // Auf der Erfassen-Seite: steht heute schon eine Abwesenheit, wird diese bearbeitet
    const today = T.isoDate(Date.now());
    if (!b.dataset.date && store.absenceMap().has(today)) editAbsence({ date: today, type: b.dataset.type });
    else editAbsence({ type: b.dataset.type, from: b.dataset.date });
  },
  'abs-edit': (b) => editAbsence({ date: b.dataset.date }),
  'workday-toggle': (b) => {
    const n = Number(b.dataset.day);
    const cur = store.settings().workDays;
    store.setSettings({ workDays: (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]).sort() });
  },
  'workdays-preset': (b) => store.setSettings({ workDays: b.dataset.days.split(',').map(Number) }),

  'act-up': (b) => store.moveActivity(b.dataset.id, -1),
  'act-down': (b) => store.moveActivity(b.dataset.id, 1),
  'act-edit': (b) => editActivity(store.getActivity(b.dataset.id)),
  'act-new': () => editActivity(null),
  'backup-export': () => saveFile(`zeiterfassung_backup_${T.isoDate(Date.now())}.json`, store.exportData(), 'application/json'),
  reset: () => {
    const synced = syncStatus().configured;
    if (!confirm(synced
      ? 'Wirklich ALLE Zeiten und Einstellungen auf diesem Gerät löschen? Die Synchronisation wird dabei getrennt, die Datei in Google Drive bleibt erhalten.'
      : 'Wirklich ALLE Zeiten und Einstellungen löschen? Das kann nicht rückgängig gemacht werden.')) return;
    if (synced) syncDisconnect();
    store.resetAll();
    toast('Alle Daten gelöscht');
  },
  ...syncUi.actions,
};

$view.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-action]');
  if (!b || b.disabled) return;
  actions[b.dataset.action]?.(b);
});

$view.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.change === 'report-name') {
    store.setSettings({ reportName: el.value.trim() });
    toast('Gespeichert');
  } else if (el.dataset.change === 'weekly-hours') {
    const v = Number(el.value);
    if (Number.isFinite(v) && v >= 0 && v <= 80) { store.setSettings({ weeklyHours: v }); toast('Gespeichert'); }
  } else if (el.dataset.change === 'holiday-state') {
    store.setSettings({ holidayState: el.value });
    toast('Gespeichert');
  } else if (el.dataset.change === 'special-days') {
    store.setSettings({ specialDays: el.value });
    toast('Gespeichert');
  } else if (el.dataset.change === 'vacation-days') {
    const v = Number(el.value);
    if (Number.isFinite(v) && v >= 0 && v <= 365) { store.setSettings({ vacationDays: v }); toast('Gespeichert'); }
  } else if (el.dataset.change === 'backup-import') {
    const file = el.files?.[0];
    if (!file) return;
    if (!confirm('Backup importieren? Die aktuellen Daten auf diesem Gerät werden ersetzt.')) { el.value = ''; return; }
    try {
      store.importData(await file.text());
      toast('Backup importiert');
    } catch (err) {
      alert(`Import fehlgeschlagen: ${err.message}`);
    }
  } else if (el.dataset.change === 'csv-import') {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    try {
      showCsvImport(file.name, CSV.decode(await file.arrayBuffer()));
    } catch (err) {
      alert(`CSV-Datei konnte nicht gelesen werden: ${err.message}`);
    }
  }
});

$tabs.forEach((b) => b.addEventListener('click', () => {
  ui.tab = b.dataset.tab;
  if (ui.tab === 'day') ui.day = T.startOfDay(Date.now());
  render();
  window.scrollTo(0, 0);
  if (ui.tab === 'settings') showPersistence();
}));

$helpBtn.addEventListener('click', () => {
  if (ui.tab === 'help') {
    ui.tab = ui.prevTab || 'track';
  } else {
    ui.prevTab = ui.tab;
    ui.tab = 'help';
  }
  render();
  window.scrollTo(0, 0);
});

const updateSyncButton = syncUi.init(document.getElementById('sync-btn'));

store.subscribe(() => {
  refresh();
  updateSyncButton();
  if (ui.tab === 'settings') showPersistence();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(updateLive, 1000);

if (location.hash === '#hilfe') ui.tab = 'help';
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service Worker nicht registriert', err));
}
