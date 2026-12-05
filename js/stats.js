// Auswertung und CSV-Export

import { PAUSE_ID } from './store.js';
import * as T from './time.js';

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

// Soll-Arbeitszeit: Wochenstunden / 5 je Werktag (Mo–Fr), nur bis einschließlich heute
export function targetMs(from, to, weeklyHours, now) {
  const limit = Math.min(to, T.addDays(T.startOfDay(now), 1));
  let days = 0;
  for (let d = from; d < limit; d = T.addDays(d, 1)) if (T.isWeekday(d)) days++;
  return (days * weeklyHours * T.HOUR) / 5;
}

// ---------- CSV ----------

const cell = (v) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// BOM + Semikolon, damit Excel (deutsch) Umlaute und Spalten korrekt erkennt
const toCsv = (rows) => '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';

export function entriesCsv(entries, from, to, now, getActivity) {
  const rows = [['Datum', 'Wochentag', 'Beginn', 'Ende', 'Dauer (h:mm)', 'Dauer (h)', 'Tätigkeit', 'Arbeitszeit', 'Notiz']];
  for (const e of entriesIn(entries, from, to, now)) {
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

export function daysCsv(entries, from, to, now, getActivity, activities) {
  const acts = activities.filter((a) =>
    entriesIn(entries, from, to, now).some((e) => e.activityId === a.id));
  const rows = [['Datum', 'Wochentag', 'Beginn', 'Ende', 'Arbeitszeit (h:mm)', 'Arbeitszeit (h)', 'Pause (h:mm)', ...acts.map((a) => `${a.name} (h)`)]];
  eachDay(from, to, (d, next) => {
    const s = summarize(entries, d, next, now, getActivity);
    if (!s.total) return;
    rows.push([
      T.fmtDate(d, { day: '2-digit', month: '2-digit', year: 'numeric' }),
      T.fmtDate(d, { weekday: 'short' }),
      T.fmtTime(s.first),
      T.fmtEndTime(s.last, d),
      T.fmtHM(s.work),
      T.hoursDecimal(s.work),
      T.fmtHM(s.pause),
      ...acts.map((a) => T.hoursDecimal(s.byActivity.get(a.id) || 0)),
    ]);
  });
  return toCsv(rows);
}
