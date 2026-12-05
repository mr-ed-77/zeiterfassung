// Abwesenheiten (Urlaub, Krank, Feiertag, Zeitausgleich), gesetzliche Feiertage und Tages-Soll

import * as T from './time.js';

// credit: Abwesenheit wird mit dem Tages-Soll gutgeschrieben (Zeitausgleich nicht – baut Überstunden ab)
export const ABSENCE_TYPES = Object.freeze({
  urlaub: { id: 'urlaub', name: 'Urlaub', icon: '🏖️', color: '#0891b2', credit: true },
  krank: { id: 'krank', name: 'Krank', icon: '🤒', color: '#dc2626', credit: true },
  feiertag: { id: 'feiertag', name: 'Feiertag', icon: '🎉', color: '#7c3aed', credit: true },
  ausgleich: { id: 'ausgleich', name: 'Zeitausgleich', icon: '⚖️', color: '#475569', credit: false },
});

export const absenceType = (id) => ABSENCE_TYPES[id] || ABSENCE_TYPES.urlaub;

// Namen, die beim CSV-Import als Abwesenheit erkannt werden
const ALIASES = {
  urlaub: 'urlaub', urlaubstag: 'urlaub', sonderurlaub: 'urlaub',
  krank: 'krank', krankheit: 'krank', krankheitstag: 'krank', arbeitsunfähig: 'krank', au: 'krank',
  feiertag: 'feiertag',
  zeitausgleich: 'ausgleich', überstundenabbau: 'ausgleich', gleittag: 'ausgleich', freizeitausgleich: 'ausgleich',
};
export const absenceTypeByName = (name) => ALIASES[String(name ?? '').trim().toLowerCase()] ?? null;

export const WEEKDAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];

export const STATES = [
  ['', 'keine automatischen Feiertage'],
  ['DE', 'nur bundesweite Feiertage'],
  ['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['BE', 'Berlin'], ['BB', 'Brandenburg'],
  ['HB', 'Bremen'], ['HH', 'Hamburg'], ['HE', 'Hessen'], ['MV', 'Mecklenburg-Vorpommern'],
  ['NI', 'Niedersachsen'], ['NW', 'Nordrhein-Westfalen'], ['RP', 'Rheinland-Pfalz'], ['SL', 'Saarland'],
  ['SN', 'Sachsen'], ['ST', 'Sachsen-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thüringen'],
];
export const STATE_IDS = STATES.map(([id]) => id);

// Ostersonntag (gregorianisch, anonymer Algorithmus)
export function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day).getTime();
}

const cache = new Map();

// Gesetzliche Feiertage eines Jahres: Map ISO-Datum -> Name
export function holidays(year, state) {
  if (!state) return new Map();
  const key = `${year}|${state}`;
  if (cache.has(key)) return cache.get(key);
  const out = new Map();
  const fixed = (m, d, name) => out.set(T.isoDate(new Date(year, m - 1, d).getTime()), name);
  const rel = (n, name) => out.set(T.isoDate(T.addDays(easter(year), n)), name);
  const inS = (...list) => list.includes(state);

  fixed(1, 1, 'Neujahr');
  if (inS('BW', 'BY', 'ST')) fixed(1, 6, 'Heilige Drei Könige');
  if ((inS('BE') && year >= 2019) || (inS('MV') && year >= 2023)) fixed(3, 8, 'Internationaler Frauentag');
  rel(-2, 'Karfreitag');
  rel(1, 'Ostermontag');
  fixed(5, 1, 'Tag der Arbeit');
  rel(39, 'Christi Himmelfahrt');
  rel(50, 'Pfingstmontag');
  if (inS('BW', 'BY', 'HE', 'NW', 'RP', 'SL')) rel(60, 'Fronleichnam');
  if (inS('SL')) fixed(8, 15, 'Mariä Himmelfahrt');
  if (inS('TH') && year >= 2019) fixed(9, 20, 'Weltkindertag');
  fixed(10, 3, 'Tag der Deutschen Einheit');
  if (inS('BB', 'MV', 'SN', 'ST', 'TH') || (inS('HB', 'HH', 'NI', 'SH') && year >= 2018) || year === 2017) {
    fixed(10, 31, 'Reformationstag');
  }
  if (inS('BW', 'BY', 'NW', 'RP', 'SL')) fixed(11, 1, 'Allerheiligen');
  if (inS('SN')) {
    const nov22 = new Date(year, 10, 22);
    fixed(11, 22 - ((nov22.getDay() - 3 + 7) % 7), 'Buß- und Bettag');
  }
  fixed(12, 25, '1. Weihnachtstag');
  fixed(12, 26, '2. Weihnachtstag');

  cache.set(key, out);
  return out;
}

export const holidayName = (t, state) => holidays(new Date(t).getFullYear(), state).get(T.isoDate(t)) ?? null;

export const isWorkday = (t, settings) => settings.workDays.includes(new Date(t).getDay());

// Heiligabend und Silvester: vom Arbeitgeber geschenkte freie Zeit (Einstellung specialDays)
export const SPECIAL_DAYS = [
  ['none', 'normaler Arbeitstag'],
  ['half', '½ Tag frei (geschenkt)'],
  ['full', 'ganzer Tag frei (geschenkt)'],
];
export const SPECIAL_IDS = SPECIAL_DAYS.map(([id]) => id);

function specialDay(t) {
  const d = new Date(t);
  if (d.getMonth() !== 11) return null;
  return d.getDate() === 24 ? 'Heiligabend' : d.getDate() === 31 ? 'Silvester' : null;
}

// Anteil des Tages, der geschenkt ist (0, 0.5 oder 1) – nur an Arbeitstagen ohne gesetzlichen Feiertag
export function giftFraction(t, settings) {
  const mode = settings.specialDays;
  if (!mode || mode === 'none' || !specialDay(t)) return 0;
  return mode === 'full' ? 1 : 0.5;
}

// Tages-Soll in ms: Wochenstunden gleichmäßig auf die Arbeitstage verteilt
export function dailyTarget(settings) {
  const n = settings.workDays.length;
  return n ? (settings.weeklyHours * T.HOUR) / n : 0;
}

/**
 * Plan für einen Tag (unabhängig von erfassten Zeiten).
 * @returns {{ workday, target, credit, absence, holiday, base, used, giftNote }}
 *   absence: eingetragene Abwesenheit oder automatischer (halber) Feiertag ({ type, half, note, auto })
 *   base:    ohnehin freier Anteil des Tages (Feiertag = 1, Heiligabend/Silvester = 0,5 oder 1)
 *   used:    Anteil, den die eingetragene Abwesenheit tatsächlich verbraucht (z. B. Urlaubstage)
 */
export function dayPlan(d, settings, absMap) {
  const workday = isWorkday(d, settings);
  const daily = dailyTarget(settings);
  const holiday = holidayName(d, settings.holidayState);
  const gift = workday && !holiday ? giftFraction(d, settings) : 0;
  const giftNote = gift ? `${specialDay(d)}: ${gift === 1 ? 'frei' : '½ Tag frei'}` : null;
  const manual = absMap.get(T.isoDate(d)) || null;
  let absence = manual;
  if (!absence && holiday) absence = { type: 'feiertag', half: false, note: holiday, auto: true };
  if (!absence && gift) absence = { type: 'feiertag', half: false, note: giftNote, auto: true };
  const base = workday ? (holiday ? 1 : gift) : 0;
  const used = workday && manual ? Math.min(manual.half ? 0.5 : 1, 1 - base) : 0;
  const target = workday ? daily : 0;
  const credit = daily * (base + (manual && absenceType(manual.type).credit ? used : 0));
  return { workday, target, credit, absence, holiday, base, used, giftNote };
}

// Soll und Gutschrift für einen Zeitraum – nur bis einschließlich heute.
// days: Anzahl Abwesenheitstage je Art im ganzen Zeitraum (auch geplante, halbe Tage = 0,5)
export function balance(from, to, settings, absMap, now) {
  const limit = Math.min(to, T.addDays(T.startOfDay(now), 1));
  let target = 0, credit = 0;
  const days = { urlaub: 0, krank: 0, feiertag: 0, ausgleich: 0 };
  for (let d = from; d < to; d = T.addDays(d, 1)) {
    const p = dayPlan(d, settings, absMap);
    if (d < limit) { target += p.target; credit += p.credit; }
    days.feiertag += p.base;
    if (p.used) days[p.absence.type] += p.used;
  }
  return { target, credit, days };
}

// Genommene/geplante Urlaubstage eines Kalenderjahres (nur Arbeitstage; Feiertage und
// geschenkte Anteile an Heiligabend/Silvester werden nicht abgezogen)
export function vacationUsed(year, settings, absences) {
  let used = 0;
  for (const a of absences) {
    if (a.type !== 'urlaub' || !a.date.startsWith(`${year}-`)) continue;
    used += dayPlan(fromIso(a.date), settings, new Map([[a.date, a]])).used;
  }
  return used;
}

export function fromIso(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

// Tage eines Zeitraums, für die eine Abwesenheit angelegt wird. Bei mehreren Tagen werden
// arbeitsfreie Tage (und für Urlaub/Krank/Zeitausgleich auch Feiertage) übersprungen.
export function daysForRange(fromT, toT, type, settings) {
  if (fromT === toT) return [T.isoDate(fromT)];
  const out = [];
  for (let d = fromT; d <= toT; d = T.addDays(d, 1)) {
    if (type !== 'feiertag' && (!isWorkday(d, settings) || holidayName(d, settings.holidayState) || giftFraction(d, settings) === 1)) continue;
    out.push(T.isoDate(d));
  }
  return out;
}

export const fmtDays = (n) => String(n).replace('.', ',');
