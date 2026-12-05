# Zeiterfassung

Einfache, leichte Zeiterfassung fürs Handy (Android & iPhone) – für Arbeitszeit und Dienstreisen.
Läuft als **Progressive Web App (PWA)**: im Browser öffnen, zum Startbildschirm hinzufügen, fertig.

## Funktionen (Version 1)

- **Ein Tipp zum Stempeln** – große Kacheln je Tätigkeit (Arbeit, Reisezeit, Kunde vor Ort, Kundentermin …)
- **Wechseln mit einem Tipp** – die laufende Tätigkeit endet, die neue beginnt im selben Moment
- **Pause** und **Feierabend** getrennt
- **Rückwirkend stempeln** („vor 5 / 15 / 30 min“) für vergessene Klicks
- **Fehl-Tipp-Schutz** – Einträge unter 1 Minute werden verworfen, die vorherige Tätigkeit läuft weiter
- **Tagesprotokoll** – Einträge bearbeiten, löschen und nachtragen, mit Notiz (Kunde, Ort, km …)
- **Übersicht** nach Tag / Woche / Monat mit Soll, Saldo (Überstunden) und Verteilung nach Tätigkeit
- **CSV-Export** für Excel (einzelne Einträge oder Tagessummen)
- **Hinweise nach ArbZG** – Pausenpflicht, 10-Stunden-Grenze, vergessener Feierabend
- **Tätigkeiten frei konfigurierbar** – Name, Symbol, Farbe, „zählt als Arbeitszeit“
- **Offline-fähig**, Daten bleiben **nur auf dem Gerät** (kein Server, kein Konto)
- **Backup** als JSON-Datei exportieren und importieren

## Installation auf dem Handy

1. Die veröffentlichte Seite (siehe GitHub Pages unten) im Browser öffnen.
2. **iPhone (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“.
   **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
3. Die App startet danach im Vollbild wie eine normale App und funktioniert auch offline.

> **Wichtig:** Die Daten liegen nur lokal auf dem Gerät. Unter iOS können Browserdaten von Web-Apps,
> die nicht zum Home-Bildschirm hinzugefügt wurden, nach längerer Nichtnutzung gelöscht werden.
> Deshalb die App installieren und regelmäßig **Einstellungen → Backup exportieren** nutzen.

## Veröffentlichen mit GitHub Pages

Repository auf GitHub → **Settings → Pages** → *Source: Deploy from a branch* → Branch `main`, Ordner `/ (root)` → Speichern.
Nach ca. 1 Minute ist die App unter `https://<benutzername>.github.io/<repository>/` erreichbar.

> Bei einem kostenlosen GitHub-Konto funktioniert GitHub Pages nur mit **öffentlichen** Repositories.
> Die Zeitdaten sind davon nicht betroffen, denn sie werden nie hochgeladen.

## Lokal entwickeln

Es gibt keinen Build-Schritt und keine Abhängigkeiten – reines HTML, CSS und JavaScript (ES-Module).
Zum Testen einen beliebigen statischen Webserver im Projektordner starten, z. B.:

```bash
python -m http.server 8000
```

und `http://localhost:8000` öffnen. (Service Worker funktionieren nur über `http://localhost` oder `https://`.)

Die App-Icons werden mit `node tools/make-icons.mjs` erzeugt.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst, Tab-Navigation |
| `css/style.css` | Gestaltung (hell/dunkel, mobil zuerst) |
| `js/app.js` | Oberfläche: Erfassen, Tag, Übersicht, Einstellungen |
| `js/store.js` | Datenhaltung (localStorage), Stempel-Logik, Backup |
| `js/stats.js` | Auswertung, Soll/Ist, CSV-Export |
| `js/time.js` | Datums- und Zeitfunktionen |
| `sw.js` | Service Worker (Offline-Betrieb) |
| `manifest.webmanifest` | PWA-Manifest (Name, Icons, Vollbild) |

Nach Änderungen an Dateien die Cache-Version in `sw.js` (`CACHE = 'zeiterfassung-v…'`) erhöhen,
damit installierte Apps die neue Version zuverlässig laden.

## Ideen für später

- Reisekosten: Verpflegungsmehraufwand (Abwesenheit > 8 h), Kilometer, Kunde/Ort je Reise
- Ruhezeit-Prüfung (11 h zwischen zwei Arbeitstagen)
- Synchronisierung zwischen mehreren Geräten
- PDF-Export als Nachweis
