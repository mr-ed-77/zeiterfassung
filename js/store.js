// Datenhaltung: alles lokal im Browser (localStorage)

import { ABSENCE_TYPES, SPECIAL_IDS, STATE_IDS } from './absence.js';
import { merge } from './merge.js';

const KEY = 'zeiterfassung:v1';
const MIN_ENTRY_MS = 60_000; // kürzere Einträge (Fehl-Tipps) werden verworfen

export const PAUSE_ID = 'pause';
export const PAUSE = Object.freeze({
  id: PAUSE_ID, name: 'Pause', icon: '☕', color: '#64748b', countsAsWork: false,
});

const defaults = () => ({
  version: 1,
  activities: [
    { id: 'arbeit', name: 'Arbeit', icon: '💼', color: '#2563eb', countsAsWork: true },
    { id: 'reise', name: 'Reisezeit', icon: '🚗', color: '#d97706', countsAsWork: true },
    { id: 'kunde-vorort', name: 'Kunde vor Ort', icon: '🤝', color: '#059669', countsAsWork: true },
    { id: 'kundentermin', name: 'Kundentermin', icon: '📞', color: '#7c3aed', countsAsWork: true },
  ],
  entries: [],
  absences: [],
  settings: { weeklyHours: 40, reportName: '', workDays: [1, 2, 3, 4, 5], holidayState: 'HB', vacationDays: 30, specialDays: 'half' },
  // Für die Synchronisation: Änderungszeitpunkte (0 = Standardwert, verliert gegen jede echte Änderung)
  settingsAt: 0,
  orderAt: 0,
  deleted: {},
  changedAt: 0,
});

const stamp = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeAbsences(list) {
  if (!Array.isArray(list)) return [];
  const byDate = new Map();
  for (const a of list) {
    if (!a || !ISO_DATE.test(a.date) || !ABSENCE_TYPES[a.type]) continue;
    byDate.set(a.date, {
      date: a.date,
      type: a.type,
      half: a.half === true,
      note: typeof a.note === 'string' ? a.note.slice(0, 200) : '',
      u: stamp(a.u),
    });
  }
  return [...byDate.values()].sort((x, y) => x.date.localeCompare(y.date));
}

const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

const isStr = (v) => typeof v === 'string' && v.length > 0;

function normalize(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Ungültige Daten');
  const d = defaults();
  const activities = Array.isArray(raw.activities)
    ? raw.activities
        .filter((a) => a && isStr(a.id) && isStr(a.name) && a.id !== PAUSE_ID)
        .map((a) => ({
          id: a.id,
          name: String(a.name),
          icon: String(a.icon ?? '•'),
          color: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : '#2563eb',
          countsAsWork: a.countsAsWork !== false,
          ...(a.archived ? { archived: true } : {}),
          u: stamp(a.u),
        }))
    : d.activities;
  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .filter((e) => e && isStr(e.id) && isStr(e.activityId) && Number.isFinite(e.start))
        .map((e) => ({
          id: e.id,
          activityId: e.activityId,
          start: e.start,
          end: Number.isFinite(e.end) ? e.end : null,
          note: typeof e.note === 'string' ? e.note : '',
          u: stamp(e.u),
        }))
    : [];
  const weeklyHours = Number(raw.settings?.weeklyHours);
  const reportName = raw.settings?.reportName;
  const workDays = raw.settings?.workDays;
  const holidayState = raw.settings?.holidayState;
  const vacationDays = Number(raw.settings?.vacationDays);
  const specialDays = raw.settings?.specialDays;
  return {
    version: 1,
    activities,
    entries,
    absences: normalizeAbsences(raw.absences),
    settings: {
      ...d.settings,
      ...(Number.isFinite(weeklyHours) && weeklyHours >= 0 ? { weeklyHours } : {}),
      ...(typeof reportName === 'string' ? { reportName: reportName.slice(0, 80) } : {}),
      ...(Array.isArray(workDays)
        ? { workDays: [...new Set(workDays.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() }
        : {}),
      ...(STATE_IDS.includes(holidayState) ? { holidayState } : {}),
      ...(Number.isFinite(vacationDays) && vacationDays >= 0 && vacationDays <= 365 ? { vacationDays } : {}),
      ...(SPECIAL_IDS.includes(specialDays) ? { specialDays } : {}),
    },
    settingsAt: stamp(raw.settingsAt),
    orderAt: stamp(raw.orderAt),
    deleted: Object.fromEntries(
      Object.entries(raw.deleted && typeof raw.deleted === 'object' ? raw.deleted : {})
        .filter(([k, t]) => /^[ead]:/.test(k) && stamp(t)),
    ),
    changedAt: stamp(raw.changedAt),
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) {
    console.error('Daten konnten nicht geladen werden', err);
  }
  return defaults();
}

let state = load();
const listeners = new Set();

// Datensatz als geändert markieren bzw. Löschung vermerken (für die Synchronisation)
const touch = (obj) => { obj.u = Date.now(); return obj; };
const tomb = (key) => { state.deleted[key] = Date.now(); };

function save() {
  state.changedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}

export const subscribe = (fn) => listeners.add(fn);

// Änderungen aus anderen Tabs übernehmen
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((fn) => fn());
    }
  });
}

// ---------- Lesen ----------

export const entries = () => state.entries;
export const settings = () => state.settings;
export const allActivities = () => state.activities;
export const activeActivities = () => state.activities.filter((a) => !a.archived);
export const current = () => state.entries.find((e) => e.end === null) || null;
export const absences = () => state.absences;

// Abwesenheiten nach ISO-Datum; wird neu aufgebaut, sobald sich die Liste ändert
let absCache = { list: null, map: new Map() };
export function absenceMap() {
  if (absCache.list !== state.absences) absCache = { list: state.absences, map: new Map(state.absences.map((a) => [a.date, a])) };
  return absCache.map;
}

export function getActivity(id) {
  if (id === PAUSE_ID) return PAUSE;
  return (
    state.activities.find((a) => a.id === id) ||
    { id, name: '(unbekannt)', icon: '❔', color: '#94a3b8', countsAsWork: false }
  );
}

const latestEnd = () => state.entries.reduce((m, e) => Math.max(m, e.end ?? e.start), 0);

// ---------- Stempeln ----------

// Beendet einen laufenden Eintrag. Sehr kurze Einträge ohne Notiz gelten als Fehl-Tipp und
// werden entfernt; dann gilt dessen Beginn als Wechselzeitpunkt.
function closeAt(entry, at) {
  entry.end = Math.max(at, entry.start);
  touch(entry);
  if (entry.end - entry.start < MIN_ENTRY_MS && !entry.note) {
    state.entries = state.entries.filter((e) => e !== entry);
    tomb(`e:${entry.id}`);
    return { at: entry.start, prev: state.entries.find((e) => e.end === entry.start) || null };
  }
  return { at: entry.end, prev: null };
}

export function startActivity(activityId, at = Date.now()) {
  const cur = current();
  if (cur) {
    if (cur.activityId === activityId) return;
    const res = closeAt(cur, at);
    at = res.at;
    // Fehl-Tipp und direkt zurück zur vorherigen Tätigkeit: diese einfach fortsetzen
    if (res.prev && res.prev.activityId === activityId) {
      res.prev.end = null;
      touch(res.prev);
      save();
      return;
    }
  } else {
    // Rückdatieren darf nicht in den vorherigen Eintrag hineinreichen
    at = Math.max(at, Math.min(latestEnd(), Date.now()));
  }
  state.entries.push(touch({ id: uid(), activityId, start: at, end: null, note: '' }));
  save();
}

export function stop(at = Date.now()) {
  const cur = current();
  if (!cur) return;
  closeAt(cur, at);
  save();
}

// ---------- Einträge bearbeiten ----------

export function addEntry({ activityId, start, end = null, note = '' }) {
  state.entries.push(touch({ id: uid(), activityId, start, end, note }));
  save();
}

export function updateEntry(id, patch) {
  const e = state.entries.find((x) => x.id === id);
  if (!e) return;
  touch(Object.assign(e, patch));
  save();
}

export function deleteEntry(id) {
  state.entries = state.entries.filter((e) => e.id !== id);
  tomb(`e:${id}`);
  save();
}

// ---------- Tätigkeiten ----------

export function addActivity({ name, icon, color, countsAsWork }) {
  const slug = name.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '') || 'taetigkeit';
  state.activities.push(touch({ id: `${slug}-${uid().slice(0, 6)}`, name, icon, color, countsAsWork }));
  save();
}

export function updateActivity(id, patch) {
  const a = state.activities.find((x) => x.id === id);
  if (!a) return;
  touch(Object.assign(a, patch));
  save();
}

export function moveActivity(id, dir) {
  const list = state.activities;
  const visible = list.filter((a) => !a.archived);
  const i = visible.findIndex((a) => a.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= visible.length) return;
  const ai = list.indexOf(visible[i]);
  const aj = list.indexOf(visible[j]);
  [list[ai], list[aj]] = [list[aj], list[ai]];
  state.orderAt = Date.now();
  save();
}

// Bereits verwendete Tätigkeiten werden nur ausgeblendet, damit die Historie lesbar bleibt
export function removeActivity(id) {
  const used = state.entries.some((e) => e.activityId === id);
  if (used) {
    const a = state.activities.find((x) => x.id === id);
    if (a) touch(a).archived = true;
  } else {
    state.activities = state.activities.filter((a) => a.id !== id);
    tomb(`a:${id}`);
  }
  save();
}

// ---------- Abwesenheiten ----------

// Setzt Abwesenheiten (je Datum höchstens eine; vorhandene am selben Tag werden ersetzt)
function mergeAbsences(list) {
  const map = new Map(state.absences.map((a) => [a.date, a]));
  for (const a of list) map.set(a.date, touch({ date: a.date, type: a.type, half: !!a.half, note: a.note || '' }));
  state.absences = [...map.values()].sort((x, y) => x.date.localeCompare(y.date));
}

export function setAbsences(list) {
  mergeAbsences(list);
  save();
}

export function deleteAbsence(date) {
  state.absences = state.absences.filter((a) => a.date !== date);
  tomb(`d:${date}`);
  save();
}

// ---------- CSV-Import ----------

const IMPORT_COLORS = ['#dc2626', '#0891b2', '#db2777', '#65a30d', '#475569', '#2563eb', '#d97706', '#059669', '#7c3aed'];

// Legt fehlende Tätigkeiten an und übernimmt alle Einträge in einem Schritt
export function importEntries(newActivities, items, absenceItems = []) {
  mergeAbsences(absenceItems);
  const idByName = new Map();
  newActivities.forEach((a, i) => {
    const id = `import-${uid().slice(0, 8)}`;
    state.activities.push(touch({
      id, name: a.name, icon: '📌', color: IMPORT_COLORS[i % IMPORT_COLORS.length], countsAsWork: a.countsAsWork,
    }));
    idByName.set(a.name.toLowerCase(), id);
  });
  for (const it of items) {
    state.entries.push(touch({
      id: uid(),
      activityId: it.activityId ?? idByName.get(it.newActivity.toLowerCase()),
      start: it.start,
      end: it.end,
      note: it.note || '',
    }));
  }
  save();
}

// ---------- Einstellungen & Backup ----------

export function setSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  state.settingsAt = Date.now();
  save();
}

export const exportData = () => JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);

// Backup wiederherstellen: ersetzt alle Daten. Für die Synchronisation gilt der wiederhergestellte Stand als
// neueste Änderung; was im Backup fehlt, wird als gelöscht vermerkt.
export function importData(text) {
  const next = normalize(JSON.parse(text));
  const now = Date.now();
  const keep = new Set([
    ...next.entries.map((e) => `e:${e.id}`),
    ...next.activities.map((a) => `a:${a.id}`),
    ...next.absences.map((a) => `d:${a.date}`),
  ]);
  const deleted = { ...state.deleted, ...next.deleted };
  for (const k of [
    ...state.entries.map((e) => `e:${e.id}`),
    ...state.activities.map((a) => `a:${a.id}`),
    ...state.absences.map((a) => `d:${a.date}`),
  ]) if (!keep.has(k)) deleted[k] = now;
  for (const k of keep) delete deleted[k];
  for (const x of [...next.entries, ...next.activities, ...next.absences]) x.u = now;
  state = { ...next, settingsAt: now, orderAt: now, deleted };
  save();
}

export function resetAll() {
  state = defaults();
  save();
}

// ---------- Synchronisation ----------

// Zuletzt lokal geändert (ms)
export const changedAt = () => state.changedAt;

// Daten für die Sync-Datei (ohne gerätebezogene Angaben)
export function syncData() {
  const { changedAt: _, ...data } = state;
  return JSON.parse(JSON.stringify(data));
}

// Führt einen Stand aus der Sync-Datei mit den lokalen Daten zusammen.
// Liefert die kanonische Form des Ergebnisses und ob es sich vom entfernten Stand unterscheidet.
export function mergeRemote(remoteRaw) {
  const remote = normalize(remoteRaw);
  const local = syncData();
  const merged = merge(local, remote);
  const json = JSON.stringify(merged);
  if (json !== JSON.stringify(merge(local, local))) {
    state = { ...normalize(merged), changedAt: state.changedAt };
    save();
  }
  return { data: merged, differsFromRemote: json !== JSON.stringify(merge(remote, remote)) };
}
