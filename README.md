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
- **CSV-Import** von Einträgen (Format wie der Export, siehe unten)
- **PDF-Monatsbericht** („Arbeitszeitnachweis“): Kennzahlen, Summen je Tätigkeit, Tagesübersicht,
  Einzelnachweis mit Notizen und Unterschriftszeilen – unter *Übersicht*, Name unter *Einstellungen*

## CSV-Import

**Einstellungen → CSV-Datei importieren.** Die Datei hat dasselbe Format wie der Export „Einzelne Einträge“:

```
Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz
03.12.2026;Do;08:00;09:30;;;Arbeit;ja;
03.12.2026;;09:30;;2:30;;Reisezeit;ja;Fahrt zum Kunden, 180 km
03.12.2026;;12:00;;;0,5;Pause;Pause;
03.12.2026;;22:00;01:30;;;Reisezeit;ja;Rückfahrt über Mitternacht
```

- Die Kopfzeile ist optional. Der **Wochentag** wird ignoriert.
- Sind **Beginn und Ende** gesetzt, werden die Dauer-Spalten ignoriert.
- Fehlt das **Ende**, wird zuerst *Dauer (h:mm)* verwendet, sonst *Dauer (h)* (Dezimalkomma oder -punkt).
- Liegt das Ende vor dem Beginn, gilt es als Uhrzeit am **Folgetag**. Ein Ende mit Datum (`04.12. 01:30`, wie im Export) ist ebenfalls möglich.
- **Tätigkeiten** werden über den Namen zugeordnet (Groß-/Kleinschreibung egal). Unbekannte Namen werden als neue
  Tätigkeit angelegt; „nein“ in der Spalte *Arbeitszeit* bedeutet dann „zählt nicht als Arbeitszeit“.
  `Pause` als Tätigkeit oder in der Spalte *Arbeitszeit* ergibt eine Pause.
- Datum als `TT.MM.JJJJ`, `TT.MM.JJ` oder `JJJJ-MM-TT`; Trennzeichen `;` (auch `,` oder Tab werden erkannt);
  Kodierung UTF-8 oder Windows-1252 (Excel).
- Vor dem Import erscheint eine **Vorschau**: Anzahl, Zeitraum, neue Tätigkeiten, übersprungene Duplikate,
  Überschneidungen und fehlerhafte Zeilen mit Zeilennummer. Fehlerhafte Zeilen und exakte Duplikate werden
  übersprungen, alles andere wird zu den vorhandenen Daten hinzugefügt.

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
| `js/csvimport.js` | CSV-Import: Parser, Prüfung, Vorschau-Daten |
| `js/pdf.js` | Minimaler PDF-Generator (Helvetica, Linien, Flächen) ohne Abhängigkeiten |
| `js/pdfreport.js` | PDF-Monatsbericht (Arbeitszeitnachweis) |
| `js/time.js` | Datums- und Zeitfunktionen |
| `sw.js` | Service Worker (Offline-Betrieb) |
| `manifest.webmanifest` | PWA-Manifest (Name, Icons, Vollbild) |

Nach Änderungen an Dateien die Cache-Version in `sw.js` (`CACHE = 'zeiterfassung-v…'`) erhöhen,
damit installierte Apps die neue Version zuverlässig laden.

## Ideen für später

- Reisekosten: Verpflegungsmehraufwand (Abwesenheit > 8 h), Kilometer, Kunde/Ort je Reise
- Ruhezeit-Prüfung (11 h zwischen zwei Arbeitstagen)
- Synchronisierung zwischen mehreren Geräten

