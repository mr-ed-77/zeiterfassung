// Zeit- und Datums-Hilfsfunktionen (alles in lokaler Zeit)

export const MIN = 60_000;
export const HOUR = 3_600_000;

export const pad = (n) => String(n).padStart(2, '0');

export function startOfDay(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// DST-sicher: über das Kalenderdatum statt +24h rechnen
export function addDays(t, n) {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

// Woche beginnt am Montag
export function startOfWeek(t) {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export function startOfMonth(t) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

export function addMonths(t, n) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
}

export const isWeekday = (t) => {
  const wd = new Date(t).getDay();
  return wd >= 1 && wd <= 5;
};

export function isoWeek(t) {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // Donnerstag der Woche
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 86_400_000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

export function fmtTime(t) {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Ende eines Zeitraums: Mitternacht des Folgetags als 24:00 anzeigen
export const fmtEndTime = (t, dayStart) => (t === addDays(dayStart, 1) ? '24:00' : fmtTime(t));

export function fmtDate(t, opts = { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) {
  return new Date(t).toLocaleDateString('de-DE', opts);
}

export const fmtShortDate = (t) => fmtDate(t, { day: '2-digit', month: '2-digit' });

// Dauer als H:MM (z. B. 7:05), negativ mit Minuszeichen
export function fmtHM(ms) {
  const neg = ms < 0;
  const m = Math.round(Math.abs(ms) / MIN);
  return `${neg ? '−' : ''}${Math.floor(m / 60)}:${pad(m % 60)}`;
}

// Laufende Uhr HH:MM:SS
export function fmtTimer(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

// Dezimalstunden mit Komma (für Excel in deutscher Sprache)
export const hoursDecimal = (ms) => (ms / HOUR).toFixed(2).replace('.', ',');

export function isoDate(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Für <input type="datetime-local">
export const toLocalInput = (t) => `${isoDate(t)}T${fmtTime(t)}`;

export function fromLocalInput(s) {
  if (!s) return null;
  const [date, time = '00:00'] = s.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const t = new Date(y, m - 1, d, hh, mm).getTime();
  return Number.isFinite(t) ? t : null;
}
