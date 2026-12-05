// PDF-Monatsbericht (Arbeitszeitnachweis)

import { PdfDoc, wrap, truncate } from './pdf.js';
import { PAUSE_ID } from './store.js';
import * as S from './stats.js';
import * as T from './time.js';
import { WEEKDAYS, absenceType, balance, dailyTarget, dayPlan, fmtDays } from './absence.js';

const BLACK = [0.06, 0.09, 0.16];
const GRAY = [0.39, 0.45, 0.55];
const LIGHT = [0.945, 0.96, 0.976];
const WEEKEND = [0.965, 0.97, 0.98];
const LINE = [0.85, 0.88, 0.91];
const BLUE = [0.15, 0.39, 0.92];
const GREEN = [0.02, 0.59, 0.41];
const RED = [0.86, 0.15, 0.15];

const M = 40; // Seitenrand
const TOP = 80; // Inhaltsbeginn unter der Kopfzeile
const BOTTOM = 56; // Platz für die Fußzeile

const dateLong = { day: '2-digit', month: '2-digit', year: 'numeric' };

export function monthReport({ month, entries, getActivity, settings, absMap, name = '', now = Date.now() }) {
  const from = T.startOfMonth(month);
  const to = T.addMonths(from, 1);
  const monthLabel = T.fmtDate(from, { month: 'long', year: 'numeric' });
  const title = `Arbeitszeitnachweis ${monthLabel}`;

  const doc = new PdfDoc();
  const { W, H } = doc;
  const CW = W - 2 * M;
  let y = 0;

  const newPage = () => {
    doc.addPage();
    doc.rect(0, 0, W, 6, { fill: BLUE });
    doc.text(M, 40, title, { size: 15, bold: true, color: BLACK });
    if (name) doc.text(W - M, 40, name, { size: 10, align: 'right', color: GRAY });
    doc.line(M, 52, W - M, 52, { color: LINE, width: 0.8 });
    y = TOP;
  };
  const ensure = (h) => {
    if (y + h <= H - BOTTOM) return false;
    newPage();
    return true;
  };
  const heading = (text) => {
    ensure(60);
    doc.text(M, y, text, { size: 11, bold: true, color: BLACK });
    y += 8;
  };

  // Tabelle mit Kopfzeile (wird auf Folgeseiten wiederholt) und Zeilenumbruch in "wrap"-Spalten
  function table(cols, rows) {
    const size = 8.5, lh = 11, pad = 4;
    const xs = [];
    cols.reduce((x, c) => { xs.push(x); return x + c.w; }, M);
    const textX = (i) => (cols[i].align === 'right' ? xs[i] + cols[i].w - pad : xs[i] + pad);
    const header = () => {
      const h = lh + 2 * pad;
      doc.rect(M, y, CW, h, { fill: LIGHT });
      cols.forEach((c, i) => doc.text(textX(i), y + pad + 8, c.label, { size: 7.5, bold: true, color: GRAY, align: c.align }));
      y += h;
    };
    ensure(3 * (lh + 2 * pad));
    header();
    for (const r of rows) {
      const bold = !!r.bold;
      const lines = cols.map((c, i) => {
        const v = r.cells[i] ?? '';
        return c.wrap ? wrap(v, c.w - 2 * pad, size, bold) : [truncate(v, c.w - 2 * pad, size, bold)];
      });
      const h = Math.max(...lines.map((l) => l.length)) * lh + 2 * pad - 2;
      if (ensure(h)) header();
      if (r.fill) doc.rect(M, y, CW, h, { fill: r.fill });
      lines.forEach((ls, i) => ls.forEach((t, k) =>
        doc.text(textX(i), y + pad + 7.5 + k * lh, t, { size, bold, align: cols[i].align, color: r.color || BLACK })));
      y += h;
      doc.line(M, y, M + CW, y, { color: LINE, width: r.bold ? 0.8 : 0.4 });
    }
    y += 22;
  }

  newPage();

  // ---------- Kennzahlen ----------
  const sum = S.summarize(entries, from, to, now, getActivity);
  const bal = balance(from, to, settings, absMap, now);
  const target = bal.target;
  const saldo = sum.work + bal.credit - target;
  const days = S.eachDay(from, to, (d, next) => ({ d, s: S.summarize(entries, d, next, now, getActivity), p: dayPlan(d, settings, absMap) }));
  const workDays = days.filter((x) => x.s.work > 0).length;
  const partial = now < to;

  const kpis = [
    ['Arbeitszeit', `${T.fmtHM(sum.work)} h`],
    ['Abwesenheit', `${T.fmtHM(bal.credit)} h`],
    [partial ? 'Soll bis heute' : 'Soll', `${T.fmtHM(target)} h`],
    ['Saldo', `${saldo >= 0 ? '+' : ''}${T.fmtHM(saldo)} h`, saldo >= 0 ? GREEN : RED],
    ['Pause', `${T.fmtHM(sum.pause)} h`],
    ['Arbeitstage', String(workDays)],
  ];
  const gap = 8;
  const bw = (CW - gap * (kpis.length - 1)) / kpis.length;
  kpis.forEach(([label, value, color], i) => {
    const x = M + i * (bw + gap);
    doc.rect(x, y, bw, 46, { fill: LIGHT });
    doc.text(x + 9, y + 16, label, { size: 8, color: GRAY });
    doc.text(x + 9, y + 36, value, { size: 13, bold: true, color: color || BLACK });
  });
  y += 46 + 12;
  const wd = WEEKDAYS.filter(([n]) => settings.workDays.includes(n)).map(([, l]) => l).join(', ');
  doc.text(M, y, `Soll: ${String(settings.weeklyHours).replace('.', ',')} Wochenstunden, ${T.fmtHM(dailyTarget(settings))} h je Arbeitstag (${wd || 'keine Arbeitstage'})${partial ? ` · Stand ${T.fmtDate(now, dateLong)}, ${T.fmtTime(now)} Uhr` : ''}`, { size: 7.5, color: GRAY });
  y += 11;
  const absParts = Object.entries(bal.days).filter(([, n]) => n).map(([id, n]) => `${absenceType(id).name} ${fmtDays(n)} ${n === 1 ? 'Tag' : 'Tage'}`);
  doc.text(M, y, `Abwesenheiten: ${absParts.join(' · ') || 'keine'} (Urlaub, Krank, Feiertag = Gutschrift Tages-Soll)`, { size: 7.5, color: GRAY });
  y += 28;

  // ---------- Nach Tätigkeit ----------
  heading('Nach Tätigkeit');
  const actRows = [...sum.byActivity.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, ms]) => {
      const a = getActivity(id);
      return { cells: [a.name, id === PAUSE_ID ? 'Pause' : a.countsAsWork ? 'Arbeitszeit' : 'keine Arbeitszeit', `${T.fmtHM(ms)} h`, sum.total ? `${Math.round((ms / sum.total) * 100)} %` : ''] };
    });
  actRows.push({ bold: true, cells: ['Gesamt erfasst', '', `${T.fmtHM(sum.total)} h`, sum.total ? '100 %' : ''] });
  table([
    { label: 'TÄTIGKEIT', w: 255 },
    { label: 'ART', w: 120 },
    { label: 'STUNDEN', w: 75, align: 'right' },
    { label: 'ANTEIL', w: CW - 450, align: 'right' },
  ], actRows);

  // ---------- Tagesübersicht ----------
  heading('Tagesübersicht');
  const dayRows = days.map(({ d, s, p }) => {
    let acts = [...s.byActivity.entries()]
      .filter(([id]) => id !== PAUSE_ID)
      .sort((a, b) => b[1] - a[1])
      .map(([id, ms]) => `${getActivity(id).name} ${T.fmtHM(ms)}`)
      .join(', ');
    if (p.absence) {
      const ab = p.absence;
      const label = `${absenceType(ab.type).name}${ab.half ? ' (halber Tag)' : ''}${ab.note ? `: ${ab.note}` : ''}${!ab.auto && p.giftNote ? ` (${p.giftNote})` : ''}${p.credit ? ` – Gutschrift ${T.fmtHM(p.credit)}` : ''}`;
      acts = acts ? `${label}; ${acts}` : label;
    }
    return {
      fill: p.workday ? null : WEEKEND,
      color: s.total || p.absence ? BLACK : GRAY,
      cells: [
        T.fmtDate(d, { weekday: 'short', day: '2-digit', month: '2-digit' }),
        s.first === null ? '' : T.fmtTime(s.first),
        s.first === null ? '' : T.fmtEndTime(s.last, d),
        s.pause ? T.fmtHM(s.pause) : '',
        s.work ? T.fmtHM(s.work) : '',
        acts,
      ],
    };
  });
  dayRows.push({ bold: true, cells: ['Summe', '', '', T.fmtHM(sum.pause), T.fmtHM(sum.work), ''] });
  table([
    { label: 'DATUM', w: 70 },
    { label: 'BEGINN', w: 46 },
    { label: 'ENDE', w: 46 },
    { label: 'PAUSE', w: 46, align: 'right' },
    { label: 'ARBEIT', w: 52, align: 'right' },
    { label: 'TÄTIGKEITEN', w: CW - 260, wrap: true },
  ], dayRows);

  // ---------- Einzelnachweis ----------
  const list = S.entriesIn(entries, from, to, now);
  if (list.length) {
    heading('Einzelnachweis');
    table([
      { label: 'DATUM', w: 58 },
      { label: 'VON', w: 38 },
      { label: 'BIS', w: 58 },
      { label: 'DAUER', w: 42, align: 'right' },
      { label: 'TÄTIGKEIT', w: 105 },
      { label: 'NOTIZ', w: CW - 301, wrap: true },
    ], list.map((e) => {
      const end = e.end ?? now;
      const sameDay = T.startOfDay(end) === T.startOfDay(e.start) || end === T.addDays(T.startOfDay(e.start), 1);
      return {
        cells: [
          T.fmtDate(e.start, dateLong),
          T.fmtTime(e.start),
          e.end === null ? 'läuft' : sameDay ? T.fmtEndTime(end, T.startOfDay(e.start)) : `${T.fmtShortDate(end)} ${T.fmtTime(end)}`,
          T.fmtHM(end - e.start),
          getActivity(e.activityId).name,
          e.note,
        ],
      };
    }));
  }

  // ---------- Unterschriften ----------
  ensure(80);
  y += 34;
  const sw = 220;
  for (const [x, label] of [[M, 'Datum, Unterschrift Mitarbeiter/in'], [W - M - sw, 'Datum, Unterschrift Vorgesetzte/r']]) {
    doc.line(x, y, x + sw, y, { color: GRAY, width: 0.6 });
    doc.text(x, y + 12, label, { size: 7.5, color: GRAY });
  }

  // ---------- Fußzeilen ----------
  const created = `Erstellt am ${T.fmtDate(now, dateLong)} um ${T.fmtTime(now)} Uhr mit Zeiterfassung`;
  doc.pages.forEach((p, i) => {
    doc.page = p;
    doc.line(M, H - 40, W - M, H - 40, { color: LINE, width: 0.5 });
    doc.text(M, H - 28, created, { size: 7.5, color: GRAY });
    doc.text(W - M, H - 28, `Seite ${i + 1} von ${doc.pages.length}`, { size: 7.5, color: GRAY, align: 'right' });
  });

  return doc.output({ title, author: name });
}
