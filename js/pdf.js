// Minimaler PDF-Generator ohne Abhängigkeiten: Text (Helvetica / Helvetica-Bold), Linien, Rechtecke.
// Koordinaten in Punkt, Ursprung oben links (wird intern auf PDF-Koordinaten umgerechnet).

// Zeichenbreiten (1/1000 em) für ASCII 32–126
const W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

// Unicode -> WinAnsi (Windows-1252) für Sonderzeichen außerhalb von Latin-1
const WIN_EXTRA = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '−': 0x2d, ' ': 0x20, '\t': 0x20 };
const W_EXTRA = { 0x80: 556, 0x82: 222, 0x84: 333, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000 };

// Wandelt in eine "Binär-Zeichenkette" (je Zeichen ein Byte); nicht darstellbare Zeichen (z. B. Emojis) entfallen
export function toWinAnsi(str) {
  let out = '';
  for (const ch of String(str ?? '')) {
    const c = ch.codePointAt(0);
    if ((c >= 32 && c < 127) || (c >= 0xa1 && c <= 0xff)) out += ch;
    else if (WIN_EXTRA[ch] !== undefined) out += String.fromCharCode(WIN_EXTRA[ch]);
  }
  return out;
}

function charWidth(code, bold) {
  const table = bold ? W_BOLD : W_REG;
  if (code >= 32 && code < 127) return table[code - 32];
  if (W_EXTRA[code]) return W_EXTRA[code];
  if (code === 0xdf) return 611; // ß
  const base = String.fromCharCode(code).normalize('NFD').charCodeAt(0); // ä -> a
  return base >= 32 && base < 127 ? table[base - 32] : 556;
}

const encWidth = (enc, size, bold) => {
  let w = 0;
  for (let i = 0; i < enc.length; i++) w += charWidth(enc.charCodeAt(i), bold);
  return (w * size) / 1000;
};

export const textWidth = (str, size, bold = false) => encWidth(toWinAnsi(str), size, bold);

export function truncate(str, maxW, size, bold = false) {
  let s = String(str ?? '');
  if (textWidth(s, size, bold) <= maxW) return s;
  while (s.length && textWidth(`${s}…`, size, bold) > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

// Zeilenumbruch an Leerzeichen; überlange Wörter werden gekürzt
export function wrap(str, maxW, size, bold = false) {
  const lines = [];
  for (const para of String(str ?? '').split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (textWidth(test, size, bold) <= maxW) line = test;
      else {
        if (line) lines.push(line);
        line = truncate(word, maxW, size, bold);
      }
    }
    lines.push(line);
  }
  return lines.length ? lines : [''];
}

const num = (v) => String(Math.round(v * 100) / 100);
const rgb = (c) => c.map((v) => num(v)).join(' ');
const escPdf = (s) => s.replace(/[\\()]/g, (m) => `\\${m}`);

export class PdfDoc {
  constructor() {
    this.W = 595.28; // A4
    this.H = 841.89;
    this.pages = [];
    this.page = null;
  }

  addPage() {
    this.page = { ops: [] };
    this.pages.push(this.page);
    return this.page;
  }

  // y = Grundlinie, von oben gemessen
  text(x, y, str, { size = 10, bold = false, color = [0, 0, 0], align = 'left' } = {}) {
    const enc = toWinAnsi(str);
    if (!enc) return;
    const w = encWidth(enc, size, bold);
    if (align === 'right') x -= w;
    else if (align === 'center') x -= w / 2;
    this.page.ops.push(`BT /${bold ? 'F2' : 'F1'} ${num(size)} Tf ${rgb(color)} rg ${num(x)} ${num(this.H - y)} Td (${escPdf(enc)}) Tj ET`);
  }

  line(x1, y1, x2, y2, { width = 0.5, color = [0, 0, 0] } = {}) {
    this.page.ops.push(`${num(width)} w ${rgb(color)} RG ${num(x1)} ${num(this.H - y1)} m ${num(x2)} ${num(this.H - y2)} l S`);
  }

  rect(x, y, w, h, { fill = [0.9, 0.9, 0.9] } = {}) {
    this.page.ops.push(`${rgb(fill)} rg ${num(x)} ${num(this.H - y - h)} ${num(w)} ${num(h)} re f`);
  }

  // Erzeugt die PDF-Datei als Uint8Array
  output({ title = '', author = '' } = {}) {
    const objs = [];
    const add = (body) => { objs.push(body); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(null); // Platzhalter Seitenbaum
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = this.pages.map((p) => {
      const content = p.ops.join('\n');
      const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(this.W)} ${num(this.H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`);
    });
    objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    const date = `D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const info = add(`<< /Title (${escPdf(toWinAnsi(title))}) /Author (${escPdf(toWinAnsi(author))}) /Producer (Zeiterfassung) /CreationDate (${date}) >>`);

    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets = [];
    objs.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(out, (ch) => ch.charCodeAt(0));
  }
}
