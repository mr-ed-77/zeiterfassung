// CSV-Import im selben Format wie der Export "Einzelne Einträge":
// Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz
//
// - Wochentag wird ignoriert
// - Beginn + Ende gesetzt  -> Dauer-Spalten werden ignoriert
// - Ende fehlt             -> Dauer (h:mm), ersatzweise Dauer (h)
// - Ende kleiner/gleich Beginn ohne eigenes Datum -> Ende am Folgetag (über Mitternacht)
// - Abwesenheiten: Tätigkeit "Urlaub", "Krank", "Feiertag", "Zeitausgleich" (o. ä.) oder Arbeitszeit = "Abwesenheit".
//   Beginn/Ende werden nicht benötigt; ein Datum in "Ende" ergibt einen Zeitraum (nur Arbeitstage).
//   Halber Tag: "halb" in der Spalte Arbeitszeit oder eine Dauer unter 75 % des Tages-Solls.

import { PAUSE_ID } from './store.js';
import { HOUR, MIN, addDays } from './time.js';
import { absenceTypeByName, dailyTarget, daysForRange, fromIso } from './absence.js';

const COL = { date: 0, weekday: 1, start: 2, end: 3, durHM: 4, durH: 5, activity: 6, work: 7, note: 8 };
const MAX_DURATION = 24 * HOUR;

// Datei-Inhalt dekodieren: UTF-8, sonst Windows-1252 (Excel "CSV (Trennzeichen-getrennt)")
export function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

// RFC-4180-artiger Parser mit Anführungszeichen; liefert Datensätze mit Zeilennummer
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';
  const records = [];
  let row = [], field = '', quoted = false, line = 1, rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
    } else if (c === '"' && field === '') {
      quoted = true;
    } else if (c === sep) {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      records.push({ line: rowLine, cells: row });
      row = []; line++; rowLine = line;
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) { row.push(field); records.push({ line: rowLine, cells: row }); }
  return records.filter((r) => r.cells.some((c) => c.trim() !== ''));
}

// ---------- Feld-Parser (geben null zurück, wenn ungültig) ----------

function parseDate(s) {
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  let y, mo, d;
  if (m) { [, d, mo, y] = m.map(Number); if (y < 100) y += 2000; }
  else if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, mo, d] = m.map(Number);
  else return null;
  const t = new Date(y, mo - 1, d);
  return t.getFullYear() === y && t.getMonth() === mo - 1 && t.getDate() === d ? t.getTime() : null;
}

// Uhrzeit -> Minuten seit Mitternacht (24:00 erlaubt)
function parseTime(s) {
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (mi > 59 || h > 24 || (h === 24 && mi !== 0)) return null;
  return h * 60 + mi;
}

const atMinutes = (day, minutes) => addDays(day, Math.floor(minutes / 1440)) + (minutes % 1440) * MIN;

// Ende: "HH:MM", "TT.MM. HH:MM" (wie im Export) oder "TT.MM.JJJJ HH:MM"
function parseEnd(s, day, start) {
  const withDate = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})?\s+(\S+)$/);
  if (withDate) {
    const [, d, mo, y] = withDate;
    const time = parseTime(withDate[4]);
    if (time === null) return null;
    const startYear = new Date(start).getFullYear();
    let endDay = parseDate(`${d}.${mo}.${y || startYear}`);
    if (endDay === null) return null;
    if (!y && atMinutes(endDay, time) <= start) endDay = parseDate(`${d}.${mo}.${startYear + 1}`); // Jahreswechsel
    return atMinutes(endDay, time);
  }
  const time = parseTime(s);
  if (time === null) return null;
  let end = atMinutes(day, time);
  if (end < start) end = atMinutes(addDays(day, 1), time); // über Mitternacht (gleich = Dauer 0 -> Fehler)
  return end;
}

function parseDurHM(s) {
  const m = s.match(/^(\d{1,3}):(\d{2})$/);
  if (!m || Number(m[2]) > 59) return null;
  return (Number(m[1]) * 60 + Number(m[2])) * MIN;
}

function parseDurH(s) {
  if (!/^\d+([.,]\d+)?$/.test(s)) return null;
  return Math.round(Number(s.replace(',', '.')) * 60) * MIN;
}

const isHeader = (cells) => /^datum$/i.test(cells[0]?.trim() ?? '');

// ---------- Auswertung ----------

/**
 * Prüft die CSV-Datei gegen den aktuellen Datenbestand.
 * @returns {{ entries, absences, absReplaced, newActivities, errors, duplicates, overlaps, from, to }}
 *   entries: { activityId | newActivity (Name), start, end, note, line }
 *   absences: { date (ISO), type, half, note, line }
 */
export function analyze(text, { activities, entries: existing, absences: existingAbs = [], settings, now = Date.now() }) {
  const errors = [];
  const result = [];
  const absResult = new Map(); // ISO-Datum -> Abwesenheit (spätere Zeile gewinnt)
  const absExisting = new Map(existingAbs.map((a) => [a.date, a]));
  let absReplaced = 0;
  const daily = dailyTarget(settings);
  const newActivities = new Map(); // lower-case Name -> { name, countsAsWork }
  let duplicates = 0;

  const byName = new Map();
  // aktive Tätigkeiten haben Vorrang vor ausgeblendeten mit gleichem Namen
  for (const a of [...activities].sort((x, y) => Number(!x.archived) - Number(!y.archived))) {
    byName.set(a.name.trim().toLowerCase(), a.id);
  }

  const seen = new Set(existing.map((e) => `${e.activityId}|${e.start}|${e.end}`));

  for (const { line, cells } of parseCsv(text)) {
    if (isHeader(cells)) continue;
    const get = (k) => (cells[COL[k]] ?? '').trim();
    const fail = (msg) => errors.push({ line, msg });

    const day = parseDate(get('date'));
    if (day === null) { fail(`Ungültiges Datum „${get('date')}“`); continue; }

    // ----- Abwesenheit -----
    const workRaw = get('work').toLowerCase();
    const absType = absenceTypeByName(get('activity'));
    if (absType || workRaw.startsWith('abwesenheit')) {
      if (!absType) { fail(`Unbekannte Abwesenheit „${get('activity')}“ (Urlaub, Krank, Feiertag oder Zeitausgleich)`); continue; }
      let until = day;
      const endRaw = get('end');
      if (endRaw && !parseTime(endRaw)) {
        until = parseDate(endRaw);
        if (until === null) { fail(`Ungültiges Ende „${endRaw}“`); continue; }
        if (until < day) { fail('Ende liegt vor dem Datum'); continue; }
        if (until - day > 366 * 24 * HOUR) { fail('Zeitraum ist länger als ein Jahr'); continue; }
      }
      const startMin = parseTime(get('start'));
      const endMin = parseTime(endRaw);
      const dur = startMin !== null && endMin !== null && endMin > startMin
        ? (endMin - startMin) * MIN
        : parseDurHM(get('durHM')) ?? parseDurH(get('durH'));
      const half = until === day && (workRaw.includes('halb') || (dur !== null && dur > 0 && daily > 0 && dur < daily * 0.75));
      for (const date of daysForRange(day, until, absType, settings)) {
        const prev = absExisting.get(date);
        if (prev && prev.type === absType && prev.half === half) { duplicates++; continue; }
        absResult.set(date, { date, type: absType, half, note: get('note'), line, replaces: !!prev });
      }
      continue;
    }

    const startMin = parseTime(get('start'));
    if (startMin === null) { fail(get('start') ? `Ungültiger Beginn „${get('start')}“` : 'Beginn fehlt'); continue; }
    const start = atMinutes(day, startMin);

    let end;
    const endRaw = get('end');
    if (endRaw && !/^läuft$/i.test(endRaw)) {
      end = parseEnd(endRaw, day, start);
      if (end === null) { fail(`Ungültiges Ende „${endRaw}“`); continue; }
    } else {
      const dur = parseDurHM(get('durHM')) ?? parseDurH(get('durH'));
      if (dur === null) { fail('Ende fehlt und keine gültige Dauer angegeben'); continue; }
      end = start + dur;
    }
    if (end <= start) { fail('Dauer ist 0'); continue; }
    if (end - start > MAX_DURATION) { fail('Eintrag ist länger als 24 Stunden'); continue; }

    const actName = get('activity');
    const workFlag = get('work').toLowerCase();
    let activityId = null, newActivity = null;
    if (actName.toLowerCase() === 'pause' || workFlag === 'pause') {
      activityId = PAUSE_ID;
    } else if (!actName) {
      fail('Tätigkeit fehlt'); continue;
    } else if (byName.has(actName.toLowerCase())) {
      activityId = byName.get(actName.toLowerCase());
    } else {
      const key = actName.toLowerCase();
      if (!newActivities.has(key)) newActivities.set(key, { name: actName, countsAsWork: workFlag !== 'nein' });
      newActivity = newActivities.get(key).name;
    }

    const dupKey = `${activityId ?? `new:${newActivity.toLowerCase()}`}|${start}|${end}`;
    if (seen.has(dupKey)) { duplicates++; continue; }
    seen.add(dupKey);

    result.push({ line, activityId, newActivity, start, end, note: get('note') });
  }

  // Überschneidungen (mit vorhandenen Einträgen oder untereinander) – nur als Hinweis
  const all = [...existing.map((e) => ({ start: e.start, end: e.end ?? now })), ...result];
  const overlaps = result.filter((r) => all.some((o) => o !== r && o.start < r.end && o.end > r.start)).map((r) => r.line);

  const absences = [...absResult.values()].sort((a, b) => a.date.localeCompare(b.date));
  absReplaced = absences.filter((a) => a.replaces).length;
  const absTimes = absences.map((a) => fromIso(a.date));
  const starts = [...result.map((r) => r.start), ...absTimes];
  const ends = [...result.map((r) => r.end), ...absTimes.map((t) => addDays(t, 1) - 1)];

  return {
    entries: result,
    absences,
    absReplaced,
    newActivities: [...newActivities.values()],
    errors,
    duplicates,
    overlaps,
    from: starts.length ? Math.min(...starts) : null,
    to: ends.length ? Math.max(...ends) : null,
  };
}
