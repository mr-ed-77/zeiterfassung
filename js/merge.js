// Zusammenführen zweier Datenstände (für die Synchronisation zwischen Geräten).
// Je Datensatz gewinnt der neuere Stand (Feld u = zuletzt geändert, ms). Gelöschte Datensätze sind in
// `deleted` vermerkt (Schlüssel e:<id>, a:<id>, d:<datum> → Löschzeitpunkt), damit sie nicht von einem
// anderen Gerät zurückkommen. Das Ergebnis ist eindeutig sortiert: merge(a, b) liefert auf jedem Gerät
// dasselbe, und merge(x, x) ist die kanonische Form von x.

const TOMBSTONE_DAYS = 400;

const newer = (local, remote) => ((local.u ?? 0) > (remote.u ?? 0) ? local : remote); // Gleichstand → remote

function mergeById(localList, remoteList, keyOf, deleted) {
  const map = new Map();
  for (const r of remoteList) map.set(keyOf(r), r);
  for (const l of localList) {
    const k = keyOf(l);
    map.set(k, map.has(k) ? newer(l, map.get(k)) : l);
  }
  for (const [k, v] of map) if ((deleted[k] ?? -1) >= (v.u ?? 0)) map.delete(k);
  return map;
}

// Mehrere laufende Einträge (auf zwei Geräten gleichzeitig gestempelt): nur der zuletzt begonnene läuft weiter
function closeDoubleRunning(entries) {
  const open = entries.filter((e) => e.end === null).sort((x, y) => x.start - y.start || x.id.localeCompare(y.id));
  const last = open.pop();
  return entries.map((e) => (open.includes(e) ? { ...e, end: Math.max(e.start, last.start), u: Math.max(e.u ?? 0, last.u ?? 0) } : e));
}

export function merge(local, remote, now = Date.now()) {
  const deleted = {};
  const limit = now - TOMBSTONE_DAYS * 86_400_000;
  for (const src of [remote.deleted, local.deleted]) {
    for (const [k, t] of Object.entries(src ?? {})) if (t >= limit && t > (deleted[k] ?? -1)) deleted[k] = t;
  }

  const entries = closeDoubleRunning(
    [...mergeById(local.entries, remote.entries, (e) => `e:${e.id}`, deleted).values()],
  ).sort((x, y) => x.start - y.start || x.id.localeCompare(y.id));

  const absences = [...mergeById(local.absences, remote.absences, (a) => `d:${a.date}`, deleted).values()]
    .sort((x, y) => x.date.localeCompare(y.date));

  // Tätigkeiten: Reihenfolge vom Stand mit der jüngeren Umsortierung, neue Tätigkeiten hinten anhängen
  const acts = mergeById(local.activities, remote.activities, (a) => `a:${a.id}`, deleted);
  const [first, second] = (local.orderAt ?? 0) > (remote.orderAt ?? 0) ? [local, remote] : [remote, local];
  const order = [...new Set([...first.activities, ...second.activities].map((a) => `a:${a.id}`))];
  const activities = order.filter((k) => acts.has(k)).map((k) => acts.get(k));

  const s = (local.settingsAt ?? 0) > (remote.settingsAt ?? 0) ? local : remote;

  return {
    version: 1,
    activities,
    entries,
    absences,
    settings: s.settings,
    settingsAt: s.settingsAt ?? 0,
    orderAt: Math.max(local.orderAt ?? 0, remote.orderAt ?? 0),
    deleted: Object.fromEntries(Object.entries(deleted).sort(([a], [b]) => a.localeCompare(b))),
  };
}
