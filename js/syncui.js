// Oberfläche der Google-Drive-Synchronisation: Knopf in der Titelleiste und Abschnitt in den Einstellungen

import * as sync from './sync.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clock = (t) => {
  if (!t) return '–';
  const d = new Date(t);
  const today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString('de-DE', { ...(today ? {} : { day: '2-digit', month: '2-digit' }), hour: '2-digit', minute: '2-digit' });
};

let message = null; // { ok: boolean, text }

// ---------- Knopf in der Titelleiste ----------

function renderButton(btn) {
  const s = sync.getStatus();
  btn.hidden = !s.configured;
  if (!s.configured) return;
  const pending = sync.pending();
  btn.disabled = s.running;
  btn.classList.toggle('err', !!s.error);
  btn.classList.toggle('pending', !s.error && pending);
  btn.textContent = s.running ? '⟳' : s.error ? '⚠' : pending || !s.signedIn ? '☁' : `☁ ✓ ${clock(s.lastSync)}`;
  const title = s.error
    ? `Synchronisation fehlgeschlagen: ${s.error}`
    : pending
      ? 'Änderungen noch nicht in Google Drive – tippen zum Synchronisieren'
      : `Mit Google Drive synchronisiert (${clock(s.lastSync)}) – tippen zum Abgleichen`;
  btn.title = title;
  btn.setAttribute('aria-label', title);
}

// ---------- Abschnitt in den Einstellungen ----------

export function settingsHtml() {
  const s = sync.getStatus();
  const msg = message ? `<p class="${message.ok ? 'hint ok' : 'error'}">${esc(message.text)}</p>` : '';
  if (!sync.clientId()) {
    return `
      <p class="hint">Für die Synchronisation braucht die App einmalig eine Google-OAuth-Client-ID
        (siehe Hilfe → „Synchronisation“).</p>
      <label class="field">Google OAuth-Client-ID
        <input type="text" id="sync-client" placeholder="…apps.googleusercontent.com" autocomplete="off" spellcheck="false">
      </label>
      <button class="btn block" data-action="sync-client">Client-ID speichern</button>
      ${msg}`;
  }
  if (!s.configured) {
    return `
      <p class="hint">Alle Daten werden verschlüsselt als Datei <b>zeiterfassung-sync.json</b> in deinem Google Drive
        gespeichert und mit jedem verbundenen Gerät abgeglichen. Die App sieht in Drive nur diese eine Datei.
        Auf allen Geräten <b>dasselbe Passwort</b> verwenden – ohne Passwort ist die Datei nicht lesbar.
        <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></p>
      <label class="field">Passwort für die Sync-Datei
        <input type="password" id="sync-password" autocomplete="new-password">
      </label>
      <button class="btn primary block" data-action="sync-connect" ${s.running ? 'disabled' : ''}>
        ${s.running ? 'Verbinde …' : '☁ Mit Google Drive verbinden'}</button>
      ${s.error && !message ? `<p class="error">${esc(s.error)}</p>` : ''}
      ${msg}`;
  }
  return `
    <p class="hint">Verbunden${s.account ? ` mit <b>${esc(s.account)}</b>` : ''}. Letzter Abgleich: <b>${clock(s.lastSync)}</b>
      ${s.report && !s.error ? ` – ${esc(s.report)}` : ''}</p>
    ${s.error ? `<p class="error">${esc(s.error)}</p>` : ''}
    <div class="row">
      <button class="btn" data-action="sync-now" ${s.running ? 'disabled' : ''}>${s.running ? '⟳ Synchronisiere …' : '☁ Jetzt synchronisieren'}</button>
      <button class="btn" data-action="sync-disconnect">Trennen</button>
    </div>
    <p class="hint">Solange du angemeldet bist, werden Änderungen nach wenigen Sekunden automatisch abgeglichen.
      Nach dem Öffnen der App einmal oben auf <b>☁</b> tippen (die Google-Anmeldung gilt jeweils etwa eine Stunde).</p>
    ${msg}`;
}

function renderSettings() {
  const box = document.getElementById('sync-box');
  const focus = document.activeElement;
  // nicht neu zeichnen, während jemand tippt
  if (box && !(box.contains(focus) && focus.tagName === 'INPUT')) box.innerHTML = settingsHtml();
}

// ---------- Aktionen (werden in app.js eingebunden) ----------

const show = (ok, text) => { message = { ok, text }; renderSettings(); };

export const actions = {
  sync: () => sync.sync(true).catch(() => {}),
  'sync-client': () => {
    const id = document.getElementById('sync-client')?.value.trim() ?? '';
    if (!id.endsWith('.apps.googleusercontent.com')) { show(false, 'Die Client-ID endet auf „.apps.googleusercontent.com“.'); return; }
    message = null;
    sync.setClientId(id);
    sync.prepare();
  },
  'sync-connect': async () => {
    const pw = document.getElementById('sync-password')?.value ?? '';
    if (!pw) { show(false, 'Bitte ein Passwort für die Sync-Datei angeben.'); return; }
    message = null;
    try {
      show(true, await sync.connect(pw));
    } catch (e) {
      show(false, e.message);
    }
  },
  'sync-now': async () => {
    message = null;
    try {
      show(true, await sync.sync(true));
    } catch {
      renderSettings();
    }
  },
  'sync-disconnect': () => {
    if (!confirm('Synchronisation auf diesem Gerät beenden? Die Daten hier und die Datei in Google Drive bleiben erhalten.')) return;
    sync.disconnect();
    show(true, 'Getrennt. Die Daten auf diesem Gerät und die Datei in Google Drive bleiben erhalten.');
  },
};

export function init(btn) {
  const update = () => { renderButton(btn); renderSettings(); };
  sync.onStatus(update);
  btn.addEventListener('click', () => actions.sync());
  renderButton(btn);
  sync.startAutoSync();
  return () => renderButton(btn); // nach Datenänderungen aufrufen (Anzeige „noch nicht synchronisiert“)
}
