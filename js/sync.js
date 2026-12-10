// Synchronisation über Google Drive.
// Alle Daten liegen als EINE verschlüsselte Datei im Google Drive des Nutzers. Die App erhält nur Zugriff auf
// Dateien, die sie selbst angelegt hat (Scope drive.file). Abgleich: Datei laden → zusammenführen (neuerer Stand
// je Datensatz gewinnt) → Ergebnis wieder hochladen, falls es sich vom Stand in Drive unterscheidet.

import * as store from './store.js';
import { GOOGLE_CLIENT_ID } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE_NAME = 'zeiterfassung-sync.json';
const FORMAT = 'zeiterfassung-sync';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const CONFIG_KEY = 'zeiterfassung:gdrive';
const CLIENT_KEY = 'zeiterfassung:gdrive-client-id';

// ---------- Konfiguration (je Gerät, wird nicht synchronisiert) & Status ----------
// { password, account?, fileId?, remoteTime?, stand?, lastSync? }

function config() {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveConfig(c) {
  if (c) localStorage.setItem(CONFIG_KEY, JSON.stringify(c));
  else localStorage.removeItem(CONFIG_KEY);
}

export const clientIdFromApp = () => GOOGLE_CLIENT_ID;
export const clientId = () => GOOGLE_CLIENT_ID || localStorage.getItem(CLIENT_KEY) || '';

export function setClientId(id) {
  if (id.trim()) localStorage.setItem(CLIENT_KEY, id.trim());
  else localStorage.removeItem(CLIENT_KEY);
  emit({});
}

const fromConfig = (c) => ({ configured: !!c, account: c?.account, lastSync: c?.lastSync, stand: c?.stand });

let status = { signedIn: false, running: false, error: null, report: null, ...fromConfig(config()) };
const listeners = new Set();

function emit(part) {
  status = { ...status, ...part };
  listeners.forEach((fn) => fn(status));
}

export const getStatus = () => status;
export const onStatus = (fn) => listeners.add(fn);

/** Lokale Änderungen, die noch nicht in Drive sind */
export const pending = () => status.configured && store.changedAt() > (status.stand ?? 0);

// ---------- Google-Anmeldung (Google Identity Services, Token-Modell) ----------

const gis = () => window.google?.accounts?.oauth2;

let gisLoading = null;
function loadGis() {
  if (gis()) return Promise.resolve();
  gisLoading ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      gisLoading = null;
      s.remove();
      fail(new Error('Google-Anmeldung konnte nicht geladen werden (keine Internetverbindung?).'));
    };
    document.head.append(s);
  });
  return gisLoading;
}

/** Skript vorab laden, damit das Anmeldefenster beim Tipp nicht vom Popup-Blocker gestoppt wird */
export function prepare() {
  if (clientId() && navigator.onLine) loadGis().catch(() => {});
}

let token = null; // { value, until } – nur im Arbeitsspeicher
const tokenValid = () => !!token && token.until > Date.now() + 60_000;

async function getToken(interactive, hint) {
  if (tokenValid()) return token.value;
  if (!interactive) throw new Error('Nicht bei Google angemeldet.');
  const id = clientId();
  if (!id) throw new Error('Keine Google-Client-ID eingerichtet.');
  await loadGis();
  return new Promise((ok, fail) => {
    const client = gis().initTokenClient({
      client_id: id,
      scope: SCOPE,
      hint,
      callback: (r) => {
        if (r.error) return fail(new Error(`Google-Anmeldung fehlgeschlagen: ${r.error_description ?? r.error}`));
        if (!gis().hasGrantedAllScopes(r, SCOPE)) {
          return fail(new Error('Bitte bei der Anmeldung den Zugriff auf Google Drive erlauben (Häkchen setzen).'));
        }
        token = { value: r.access_token, until: Date.now() + Number(r.expires_in) * 1000 };
        emit({ signedIn: true });
        ok(r.access_token);
      },
      error_callback: (e) => fail(new Error(
        e.type === 'popup_closed' ? 'Anmeldung abgebrochen.'
          : e.type === 'popup_failed_to_open' ? 'Das Google-Anmeldefenster wurde blockiert. Bitte Popups für diese Seite erlauben.'
            : `Google-Anmeldung: ${e.message ?? e.type}`,
      )),
    });
    client.requestAccessToken();
  });
}

// ---------- Google Drive ----------

async function drive(url, init = {}) {
  const t = await getToken(false);
  const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${t}` } });
  if (r.status === 401) {
    token = null;
    emit({ signedIn: false });
    throw new Error('Google-Anmeldung abgelaufen – bitte erneut synchronisieren.');
  }
  if (!r.ok && r.status !== 404) {
    let text = '';
    try { text = (await r.json()).error?.message ?? ''; } catch { /* egal */ }
    throw new Error(`Google Drive meldet Fehler ${r.status}${text ? `: ${text}` : ''}`);
  }
  return r;
}

async function loadAccount() {
  const r = await drive(`${API}/about?fields=user(emailAddress)`);
  return r.ok ? (await r.json()).user?.emailAddress : undefined;
}

async function fileInfo(id) {
  const r = await drive(`${API}/files/${id}?fields=id,modifiedTime,trashed`);
  if (r.status === 404) return undefined;
  const j = await r.json();
  return j.trashed ? undefined : j;
}

async function findFile() {
  const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const r = await drive(`${API}/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&fields=files(id,modifiedTime)`);
  return (await r.json()).files?.[0];
}

const downloadFile = async (id) => (await drive(`${API}/files/${id}?alt=media`)).text();

async function upload(id, text) {
  const meta = id ? {} : { name: FILE_NAME, mimeType: 'application/json', description: 'Synchronisation der App Zeiterfassung (verschlüsselt)' };
  const boundary = `zt${crypto.randomUUID()}`;
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
    + `--${boundary}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${boundary}--`;
  const r = await drive(`${UPLOAD}/files${id ? `/${id}` : ''}?uploadType=multipart&fields=id,modifiedTime`, {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return r.json();
}

// ---------- Verschlüsselung (AES-GCM, Schlüssel per PBKDF2 aus dem Passwort) ----------

const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Schlüsselableitung ist absichtlich langsam – den zuletzt benutzten Schlüssel merken
let keyCache = null; // { password, salt, key }
async function deriveKey(password, saltB64) {
  if (keyCache?.password === password && keyCache.salt === saltB64) return keyCache.key;
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: unb64(saltB64), iterations: 250_000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
  keyCache = { password, salt: saltB64, key };
  return key;
}

async function encrypt(data, password) {
  const salt = keyCache?.password === password ? keyCache.salt : b64(crypto.getRandomValues(new Uint8Array(16)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  return JSON.stringify({ format: FORMAT, version: 1, created: new Date().toISOString(), salt, iv: b64(iv), data: b64(new Uint8Array(cipher)) });
}

async function decrypt(text, password) {
  let f;
  try { f = JSON.parse(text); } catch { f = null; }
  if (f?.format !== FORMAT) throw new Error(`Die Datei ${FILE_NAME} in Google Drive ist keine Sync-Datei dieser App.`);
  try {
    const key = await deriveKey(password, f.salt);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) }, key, unb64(f.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error('Passwort falsch oder Sync-Datei beschädigt.');
  }
}

// ---------- Abgleich ----------

async function run(c, interactive) {
  await getToken(interactive, c.account);
  if (!c.account) c.account = await loadAccount().catch(() => undefined);
  let file = (c.fileId && (await fileInfo(c.fileId))) || (await findFile());
  const before = JSON.stringify(store.syncData());
  let uploaded = false;
  let upToDate = !!file && file.modifiedTime === c.remoteTime && store.changedAt() <= (c.stand ?? 0);

  for (let attempt = 0; !upToDate; attempt++) {
    let data = store.syncData();
    let mustUpload = true;
    if (file) {
      const remote = await decrypt(await downloadFile(file.id), c.password);
      const res = store.mergeRemote(remote);
      data = res.data;
      mustUpload = res.differsFromRemote;
      c.fileId = file.id;
      c.remoteTime = file.modifiedTime;
    }
    if (!mustUpload) break;
    // Hat ein anderes Gerät inzwischen hochgeladen? Dann zuerst erneut zusammenführen.
    if (file && attempt < 3) {
      const now = await fileInfo(file.id);
      if (now && now.modifiedTime !== c.remoteTime) { file = now; continue; }
    }
    const saved = await upload(c.fileId, await encrypt(data, c.password));
    c.fileId = saved.id;
    c.remoteTime = saved.modifiedTime;
    uploaded = upToDate = true;
  }

  c.stand = store.changedAt();
  c.lastSync = Date.now();
  saveConfig(c);
  const received = JSON.stringify(store.syncData()) !== before;
  if (received) return uploaded ? 'Daten abgeglichen (empfangen und hochgeladen).' : 'Daten aus Google Drive übernommen.';
  return uploaded ? 'Änderungen in Google Drive gespeichert.' : 'Alles auf dem neuesten Stand.';
}

let running = null;

async function execute(c, interactive) {
  emit({ running: true, error: null });
  try {
    const report = await run(c, interactive);
    emit({ running: false, report, ...fromConfig(config()) });
    return report;
  } catch (e) {
    emit({ running: false, error: e.message });
    throw e;
  }
}

/** Abgleich mit Google Drive. interactive = durch Tipp ausgelöst (darf das Anmeldefenster öffnen). */
export function sync(interactive = true) {
  const c = config();
  if (!c) return Promise.reject(new Error('Die Synchronisation ist nicht eingerichtet.'));
  running ??= execute(c, interactive).finally(() => { running = null; });
  return running;
}

/** Erstes Verbinden dieses Geräts. Gespeichert wird nur, wenn der Abgleich klappt (z. B. Passwort richtig). */
export async function connect(password) {
  if (!password) throw new Error('Bitte ein Passwort für die Sync-Datei angeben.');
  if (running) await running.catch(() => {});
  const p = execute({ password }, true);
  running = p.catch(() => {}).finally(() => { running = null; }); // Fehler meldet der Aufrufer über p
  return p;
}

export function disconnect() {
  if (token) gis()?.revoke(token.value);
  token = null;
  keyCache = null;
  saveConfig(null);
  emit({ signedIn: false, error: null, report: null, ...fromConfig(null) });
}

/** Automatischer Abgleich: nach Änderungen (kurz verzögert), beim Zurückkehren zur App und alle 5 Minuten – solange angemeldet */
export function startAutoSync() {
  if (status.configured) prepare();
  const quiet = () => sync(false).catch(() => {});
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    if (!pending() || !tokenValid() || status.error) return;
    timer = setTimeout(() => { if (!status.running) quiet(); else schedule(); }, 5000);
  };
  store.subscribe(schedule);
  onStatus(schedule);
  const check = () => {
    if (document.visibilityState === 'visible' && config() && tokenValid() && navigator.onLine) quiet();
  };
  document.addEventListener('visibilitychange', check);
  setInterval(check, 5 * 60_000);
}
