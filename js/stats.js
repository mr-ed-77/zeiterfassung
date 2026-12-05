// Auswertung und CSV-Export

import { PAUSE_ID } from './store.js';
import * as T from './time.js';
import { absenceType, dayPlan, fromIso } from './absence.js';

const endOf = (e, now) => e.end ?? now;

export function overlap(e, from, to, now) {
  return Math.max(0, Math.min(endOf(e, now), to) - Math.max(e.start, from));
}

export function entriesIn(entries, from, to, now) {
  return entries
    .filter((e) => e.start < to && endOf(e, now) > from)
    .sort((a, b) => a.start - b.start);
}

// Summen für einen Zeitraum; Einträge über Mitternacht werden anteilig gezählt
export function summarize(entries, from, to, now, getActivity) {
  const byActivity = new Map();
  let work = 0, pause = 0, other = 0, first = null, last = null;
  for (const e of entriesIn(entries, from, to, now)) {
    const ms = overlap(e, from, to, now);
    if (!ms) continue;
    byActivity.set(e.activityId, (byActivity.get(e.activityId) || 0) + ms);
    if (e.activityId === PAUSE_ID) pause += ms;
    else if (getActivity(e.activityId).countsAsWork) work += ms;
    else other += ms;
    const s = Math.max(e.start, from);
    const en = Math.min(endOf(e, now), to);
    first = first === null ? s : Math.min(first, s);
    last = last === null ? en : Math.max(last, en);
  }
  return { work, pause, other, total: work + pause + other, byActivity, first, last };
}

export function eachDay(from, to, fn) {
  const out = [];
  for (let d = from; d < to; d = T.addDays(d, 1)) out.push(fn(d, T.addDays(d, 1)));
  return out;
}


// ---------- CSV ----------

const cell = (v) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// BOM + Semikolon, damit Excel (deutsch) Umlaute und Spalten korrekt erkennt
const toCsv = (rows) => '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';

const dateCell = (t) => T.fmtDate(t, { day: '2-digit', month: '2-digit', year: 'numeric' });

// Abwesenheiten erscheinen als eigene Zeilen ohne Uhrzeit (Tätigkeit = Art, Arbeitszeit = "Abwesenheit"),
// damit ein Re-Import sie wieder als Abwesenheit erkennt
export function entriesCsv(entries, from, to, now, getActivity, { settings, absences } = {}) {
  const rows = [['Datum', 'Wochentag', 'Beginn', 'Ende', 'Dauer (h:mm)', 'Dauer (h)', 'Tätigkeit', 'Arbeitszeit', 'Notiz']];
  const items = entriesIn(entries, from, to, now).map((e) => ({ t: e.start, e }));
  const absMap = new Map((absences || []).map((a) => [a.date, a]));
  for (const a of absences || []) {
    const t = fromIso(a.date);
    if (t >= from && t < to) items.push({ t, a, credit: dayPlan(t, settings, absMap).credit });
  }
  items.sort((x, y) => x.t - y.t || (x.a ? -1 : 1));
  for (const { e, a: abs, t, credit } of items) {
    if (abs) {
      rows.push([dateCell(t), T.fmtDate(t, { weekday: 'short' }), '', '', T.fmtHM(credit), T.hoursDecimal(credit),
        absenceType(abs.type).name, abs.half ? 'Abwesenheit halber Tag' : 'Abwesenheit', abs.note]);
      continue;
    }
    const a = getActivity(e.activityId);
    const end = endOf(e, now);
    rows.push([
      T.fmtDate(e.start, { day: '2-digit', month: '2-digit', year: 'numeric' }),
      T.fmtDate(e.start, { weekday: 'short' }),
      T.fmtTime(e.start),
      e.end === null ? 'läuft' : (T.startOfDay(end) !== T.startOfDay(e.start) ? `${T.fmtShortDate(end)} ` : '') + T.fmtTime(end),
      T.fmtHM(end - e.start),
      T.hoursDecimal(end - e.start),
      a.name,
      e.activityId === PAUSE_ID ? 'Pause' : a.countsAsWork ? 'ja' : 'nein',
      e.note,
    ]);
  }
  return toCsv(rows);
}

export function daysCsv(entries, from, to, now, getActivity, activities, { settings, absMap }) {
  const acts = activities.filter((a) =>
    entriesIn(entries, from, to, now).some((e) => e.activityId === a.id));
  const rows = [['Datum', 'Wochentag', 'Beginn', 'Ende', 'Arbeitszeit (h:mm)', 'Arbeitszeit (h)', 'Pause (h:mm)', 'Abwesenheit', 'Gutschrift (h)', 'Soll (h)', ...acts.map((a) => `${a.name} (h)`)]];
  eachDay(from, to, (d, next) => {
    const s = summarize(entries, d, next, now, getActivity);
    const p = dayPlan(d, settings, absMap);
    if (!s.total && !p.absence) return;
    const absLabel = p.absence
      ? `${absenceType(p.absence.type).name}${p.absence.half ? ' (halber Tag)' : ''}${p.absence.note ? `: ${p.absence.note}` : ''}${!p.absence.auto && p.giftNote ? ` (${p.giftNote})` : ''}`
      : '';
    rows.push([
      dateCell(d),
      T.fmtDate(d, { weekday: 'short' }),
      s.first === null ? '' : T.fmtTime(s.first),
      s.first === null ? '' : T.fmtEndTime(s.last, d),
      T.fmtHM(s.work),
      T.hoursDecimal(s.work),
      T.fmtHM(s.pause),
      absLabel,
      T.hoursDecimal(p.credit),
      T.hoursDecimal(p.target),
      ...acts.map((a) => T.hoursDecimal(s.byActivity.get(a.id) || 0)),
    ]);
  });
  return toCsv(rows);
}
