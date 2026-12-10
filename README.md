# ⏱️ Zeiterfassung

Einfache, leichte Zeiterfassung fürs Handy (Android & iPhone) für **Arbeitszeit und Dienstreisen**.
Stempeln mit einem Tipp, Tätigkeit wechseln mit einem Tipp, Auswertung und Monatsbericht als PDF.

**➡️ App öffnen: https://mr-ed-77.github.io/zeiterfassung/**

Die App ist eine **Progressive Web App (PWA)**: im Browser öffnen, zum Startbildschirm hinzufügen und wie eine
normale App nutzen – ohne App Store, ohne Konto, offline-fähig. Alle Daten bleiben **auf dem eigenen Gerät** –
optional werden sie verschlüsselt über das **eigene Google Drive** zwischen mehreren Geräten synchronisiert.

---

## Inhalt

- [Funktionen](#funktionen)
- [Installation auf dem Handy](#installation-auf-dem-handy)
- [Bedienung](#bedienung)
- [Export: CSV und PDF](#export-csv-und-pdf)
- [CSV-Import](#csv-import)
- [Synchronisation über Google Drive](#synchronisation-über-google-drive)
- [Daten und Datenschutz](#daten-und-datenschutz)
- [Technik und Projektaufbau](#technik-und-projektaufbau)
- [Entwicklung](#entwicklung)
- [Veröffentlichung mit GitHub Pages](#veröffentlichung-mit-github-pages)
- [Ideen für später](#ideen-für-später)

---

## Funktionen

### Erfassen
- **Ein Tipp zum Stempeln** – große Kacheln je Tätigkeit: Arbeit, Reisezeit, Kunde vor Ort, Kundentermin
- **Wechseln mit einem Tipp** – die laufende Tätigkeit endet, die neue beginnt im selben Moment
- **Pause** und **Feierabend** getrennt
- **Laufende Uhr** mit Startzeit und Tagessumme
- **Rückwirkend stempeln** – „vor 5 / 15 / 30 min“ für vergessene Klicks
- **Fehl-Tipp-Schutz** – Einträge unter 1 Minute ohne Notiz werden verworfen, die vorherige Tätigkeit läuft weiter
- **Hinweise nach Arbeitszeitgesetz** – Pausenpflicht (30 min ab 6 h, 45 min ab 9 h), 10-Stunden-Grenze,
  vergessener Feierabend (> 12 h)

### Tagesprotokoll
- Alle Einträge eines Tages mit Zeiten, Dauer und Notiz
- Einträge **bearbeiten, löschen und nachtragen**
- **Notizen** je Eintrag, z. B. Kunde, Ort oder Kilometer
- Einträge über Mitternacht werden anteilig auf beide Tage verteilt

### Übersicht
- Zeitraum **Tag / Woche / Monat**, frei blätterbar
- **Arbeitszeit, Abwesenheit, Soll, Saldo** (Über-/Minusstunden), Pause und **Resturlaub**
- Verteilung **nach Tätigkeit** als Balken
- Tagesliste mit Von–Bis, Pause, Arbeitszeit und Abwesenheiten
- Liste der Abwesenheiten im Zeitraum zum Nachpflegen und Bearbeiten

### Urlaub, Krank, Feiertage
- Abwesenheiten **Urlaub, Krank, Feiertag** und **Zeitausgleich** (Überstundenabbau) tageweise eintragen
- Eintragen über **Kacheln** auf der Erfassen-Seite, im **Tagesprotokoll** oder in der **Übersicht** – auch als Zeitraum
  (Wochenenden/arbeitsfreie Tage und Feiertage werden dabei übersprungen), ganzer oder **halber Tag**
- **Gutschrift** mit dem Tages-Soll (Zeitausgleich ohne Gutschrift)
- **Gesetzliche Feiertage** automatisch je Bundesland (inkl. Ostern-abhängiger Feiertage, Buß- und Bettag usw.)
- **Heiligabend & Silvester** wahlweise normaler Arbeitstag, ½ Tag oder ganzer Tag frei (geschenkt) –
  Urlaub an diesen Tagen verbraucht dann nur den Rest (z. B. ½ Urlaubstag)
- **Urlaubsanspruch** je Jahr mit Anzeige des Resturlaubs
- Werden im CSV-Import/-Export, im Backup und im PDF-Bericht berücksichtigt

### Export & Import
- **PDF-Monatsbericht** („Arbeitszeitnachweis“) mit Unterschriftszeilen
- **CSV-Export** für Excel – einzelne Einträge oder Tagessummen
- **CSV-Import** im selben Format wie der Export, mit Vorschau und Fehlerprüfung
- **Backup** aller Daten als JSON-Datei (Export und Wiederherstellung)

### Synchronisation
- Abgleich zwischen **Handy, Tablet und PC** über eine **verschlüsselte Datei im eigenen Google Drive**
- Automatisch nach Änderungen, beim Zurückkehren zur App und alle 5 Minuten; Sync-Knopf mit Status in der Titelleiste

### Einstellungen
- **Tätigkeiten frei konfigurierbar** – Name, Symbol, Farbe, Reihenfolge, „zählt als Arbeitszeit“
- **Wochenstunden** (Soll) und **Arbeitstage** (5- oder 6-Tage-Woche oder frei wählbar) → Tages-Soll
- **Bundesland** für gesetzliche Feiertage (Standard: Bremen), **Urlaubsanspruch** in Tagen
- **Name** für den PDF-Bericht

### Sonstiges
- **Hilfe-Seite** in der App (Knopf **?** oben rechts, direkt aufrufbar über `…/zeiterfassung/#hilfe`)
- Helles und **dunkles Design** (folgt der Systemeinstellung)
- **Offline-fähig** dank Service Worker, automatische Updates

---

## Installation auf dem Handy

1. **https://mr-ed-77.github.io/zeiterfassung/** im Browser öffnen.
2. Zum Startbildschirm hinzufügen:
   - **iPhone (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“
   - **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“
3. Die App startet danach im Vollbild über das eigene Symbol und funktioniert auch ohne Internet.

**Updates** werden beim Öffnen im Hintergrund geladen und sind beim nächsten Start aktiv
(App einmal ganz schließen und zweimal öffnen).

---

## Bedienung

| Ich möchte … | So geht's |
|---|---|
| Arbeit beginnen | **Erfassen** → Kachel **💼 Arbeit** |
| zur Reisezeit wechseln | Kachel **🚗 Reisezeit** – die Arbeit endet automatisch |
| Pause machen | **☕ Pause**, danach wieder auf die Tätigkeit tippen |
| Feierabend machen | **🏠 Feierabend** |
| vor 15 Minuten begonnen haben | erst **vor 15 min**, dann die Kachel antippen |
| eine Zeit korrigieren | **Tag** → Eintrag antippen → Zeiten ändern |
| einen Eintrag nachtragen | **Tag** → **+ Eintrag nachtragen** |
| Überstunden sehen | **Übersicht** → Woche oder Monat → **Saldo** |
| den Monatsnachweis erstellen | **Übersicht** → Monat → **⬇ Arbeitszeitnachweis** |
| eine Tätigkeit hinzufügen | **Einstellungen** → **+ Tätigkeit hinzufügen** |
| meine Daten sichern | **Einstellungen** → **Backup exportieren** |
| auf mehreren Geräten nutzen | **Einstellungen** → **Synchronisation** → Passwort → **Mit Google Drive verbinden** |

Ausführliche Erklärungen stehen in der **Hilfe** der App (Knopf **?** oben rechts).

---

## Export: CSV und PDF

### PDF-Monatsbericht
**Übersicht** → Monat wählen → **⬇ Arbeitszeitnachweis**. Auf dem Handy öffnet sich das Teilen-Menü
(Mail, Dateien, Drucken), am PC wird die Datei heruntergeladen. Der Bericht (A4) enthält:

1. Kopf mit Monat und Name (Name unter **Einstellungen → Monatsbericht**)
2. Kennzahlen: Arbeitszeit, Abwesenheit, Soll, Saldo, Pause, Arbeitstage sowie Abwesenheitstage je Art
3. Summen je Tätigkeit mit Anteil
4. Tagesübersicht aller Tage (arbeitsfreie Tage grau) mit Urlaub/Krank/Feiertagen und Summenzeile
5. Einzelnachweis aller Einträge mit Notizen
6. Unterschriftszeilen für Mitarbeiter/in und Vorgesetzte/r
7. Fußzeile mit Erstellungsdatum und Seitenzahlen

Symbole (Emojis) der Tätigkeiten werden im PDF nicht dargestellt.

### CSV-Export
**Übersicht** → Zeitraum wählen → **Einzelne Einträge** oder **Tagessummen**.
Format für Excel (deutsch): Semikolon als Trennzeichen, Dezimalkomma, UTF-8 mit BOM.

```
Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz
```

Abwesenheiten erscheinen in „Einzelne Einträge“ als eigene Zeilen ohne Uhrzeit (Tätigkeit = Art,
Arbeitszeit = `Abwesenheit`, Dauer = Gutschrift) und lassen sich so wieder importieren.
„Tagessummen“ enthält zusätzlich die Spalten *Abwesenheit*, *Gutschrift (h)* und *Soll (h)*.

---

## CSV-Import

**Einstellungen → CSV-Datei importieren.** Die Datei hat dasselbe Format wie der Export „Einzelne Einträge“:

```
Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz
03.12.2026;Do;08:00;09:30;;;Arbeit;ja;
03.12.2026;;09:30;;2:30;;Reisezeit;ja;Fahrt zum Kunden, 180 km
03.12.2026;;12:00;;;0,5;Pause;Pause;
03.12.2026;;22:00;01:30;;;Reisezeit;ja;Rückfahrt über Mitternacht
04.12.2026;Fr;;;;;Krank;Abwesenheit;
07.12.2026;Mo;;18.12.2026;;;Urlaub;Abwesenheit;Winterurlaub
21.12.2026;Mo;;;4:00;;Urlaub;Abwesenheit halber Tag;
```

| Regel | Verhalten |
|---|---|
| Kopfzeile | optional |
| Wochentag | wird ignoriert |
| Beginn **und** Ende gesetzt | Dauer-Spalten werden ignoriert |
| Ende leer | zuerst *Dauer (h:mm)*, sonst *Dauer (h)* (Komma oder Punkt) |
| Ende vor Beginn | Ende am **Folgetag** (über Mitternacht) |
| Ende mit Datum (`04.12. 01:30`) | wird verstanden (so schreibt es der Export) |
| Tätigkeit | Zuordnung per Name, Groß-/Kleinschreibung egal |
| unbekannte Tätigkeit | wird neu angelegt; „nein“ in *Arbeitszeit* = zählt nicht als Arbeitszeit |
| `Pause` | als Tätigkeit oder in der Spalte *Arbeitszeit* → Pause |
| gleicher Eintrag schon vorhanden | wird übersprungen (kein doppelter Import) |
| zeitliche Überschneidung | Hinweis, Eintrag wird trotzdem importiert |
| Tätigkeit `Urlaub`, `Krank`, `Feiertag`, `Zeitausgleich` (auch `Krankheit`, `AU`, `Gleittag`, `Überstundenabbau` …) oder *Arbeitszeit* = `Abwesenheit` | **Abwesenheit** – Beginn/Ende nicht nötig |
| Abwesenheit mit Datum in *Ende* | Zeitraum; arbeitsfreie Tage und Feiertage werden übersprungen |
| Abwesenheit mit „halber Tag“ in *Arbeitszeit* oder Dauer unter 75 % des Tages-Solls | halber Tag |
| Abwesenheit am selben Tag schon vorhanden | gleiche → übersprungen, andere → ersetzt (Hinweis in der Vorschau) |
| fehlerhafte Zeile | wird übersprungen und mit Zeilennummer gemeldet |
| Datum | `TT.MM.JJJJ`, `TT.MM.JJ` oder `JJJJ-MM-TT` |
| Trennzeichen / Kodierung | `;`, `,` oder Tab · UTF-8 oder Windows-1252 (Excel) |

Vor dem Import zeigt eine **Vorschau** Anzahl und Zeitraum, neue Tätigkeiten, Duplikate,
Überschneidungen und fehlerhafte Zeilen. Erst mit **Importieren** werden die Einträge übernommen.

---

## Synchronisation über Google Drive

**Einstellungen → Synchronisation (Google Drive)**: Passwort für die Sync-Datei festlegen → **Mit Google Drive verbinden**.
Auf jedem weiteren Gerät mit demselben Google-Konto und demselben Passwort wiederholen.

- Alle Daten liegen als **eine verschlüsselte Datei** `zeiterfassung-sync.json` im Google Drive des Nutzers
  (AES-GCM, Schlüssel per PBKDF2 aus dem Passwort). Ohne Passwort ist sie nicht lesbar.
- Die App nutzt nur den Zugriff `drive.file`: sie sieht ausschließlich Dateien, die sie selbst angelegt hat.
- Anmeldung über **Google Identity Services** (Token-Modell). Das Zugriffstoken gilt etwa eine Stunde und liegt nur im
  Arbeitsspeicher; nach dem Öffnen der App einmal auf **☁** tippen.
- **Abgleich:** Datei laden → zusammenführen → hochladen, wenn sich etwas geändert hat. Je Eintrag, Tätigkeit und
  Abwesenheit gewinnt der **neuere Stand** (Feld `u` = Änderungszeitpunkt). Gelöschtes wird als Löschvermerk
  (`deleted`, 400 Tage) mitgeführt, damit es nicht von einem anderen Gerät zurückkommt. Hat ein anderes Gerät
  zwischenzeitlich hochgeladen, wird vor dem Hochladen erneut zusammengeführt.
- Automatisch: wenige Sekunden nach einer Änderung, beim Zurückkehren zur App und alle 5 Minuten (solange angemeldet).
- **Alle Daten auf diesem Gerät löschen** trennt die Synchronisation; die Datei in Drive bleibt erhalten.
  **Backup importieren** gilt als neueste Änderung und wird an alle Geräte verteilt.
- Datenschutzerklärung: [`datenschutz.html`](datenschutz.html)

### Google Drive einrichten (einmalig, nur für den Betreiber der App)

Die App braucht eine Google-OAuth-Client-ID. Sie ist öffentlich und kein Geheimnis.

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt anlegen und die **Google Drive API** aktivieren.
2. **Google Auth Platform → Branding:** App-Name, Startseite (`https://<name>.github.io/zeiterfassung/`),
   Datenschutzerklärung (`…/zeiterfassung/datenschutz.html`) und autorisierte Domain (`<name>.github.io`) eintragen.
   **Zielgruppe:** „Extern“ und „App veröffentlichen“ (Status „In Produktion“). Der Zugriff `drive.file` braucht keine Prüfung durch Google.
3. **Clients → Client erstellen → Webanwendung.** Unter „Autorisierte JavaScript-Quellen“ `https://<name>.github.io`
   und für die Entwicklung `http://localhost:8765` eintragen.
4. Die Client-ID (`….apps.googleusercontent.com`) in `js/config.js` bei `GOOGLE_CLIENT_ID` eintragen und pushen.
   Alternativ kann sie in der App unter Einstellungen eingetragen werden (gilt dann nur für dieses Gerät).

---

## Daten und Datenschutz

- Alle Daten liegen **lokal** im Browser-Speicher (`localStorage`) des Geräts.
  Es gibt keinen Server, kein Konto, kein Tracking und keine Weitergabe. Einzige Ausnahme: die optionale,
  verschlüsselte [Synchronisation](#synchronisation-über-google-drive) ins **eigene** Google Drive.
- Das öffentliche Repository enthält nur den **Programmcode**, niemals Zeitdaten.
- Ohne Synchronisation gilt: **Gerät verloren oder Browserdaten gelöscht = Daten weg.** Deshalb regelmäßig
  **Einstellungen → Backup exportieren** und die Datei sichern.
- Unter iOS kann Safari Daten von Web-Apps, die *nicht* zum Home-Bildschirm hinzugefügt wurden,
  nach längerer Nichtnutzung löschen. Deshalb die App installieren.
- Umzug auf ein neues Gerät: Backup exportieren → auf dem neuen Gerät **Backup importieren**.

---

## Technik und Projektaufbau

- **Kein Build-Schritt, keine Abhängigkeiten** – reines HTML, CSS und JavaScript (ES-Module)
- **PWA**: Web-App-Manifest + Service Worker (Offline-Cache, „stale-while-revalidate“)
- **Eigener PDF-Generator** (~150 Zeilen) mit den Standardschriften Helvetica / Helvetica-Bold
- Daten als JSON in `localStorage` (Schlüssel `zeiterfassung:v1`)

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst, Titelleiste mit Hilfe-Knopf, Tab-Navigation |
| `css/style.css` | Gestaltung (mobil zuerst, hell/dunkel) |
| `js/app.js` | Oberfläche: Erfassen, Tag, Übersicht, Einstellungen, Dialoge, Ereignisse |
| `js/store.js` | Datenhaltung, Stempel-Logik, Tätigkeiten, Backup, CSV-Import-Übernahme, Änderungsvermerke |
| `js/merge.js` | Zusammenführen zweier Datenstände (Synchronisation) |
| `js/sync.js` | Google-Drive-Synchronisation: Anmeldung, Verschlüsselung, Abgleich, Auto-Sync |
| `js/syncui.js` | Sync-Knopf in der Titelleiste und Abschnitt in den Einstellungen |
| `js/config.js` | Google-OAuth-Client-ID |
| `datenschutz.html` | Datenschutzerklärung (für Google-Anmeldung) |
| `js/stats.js` | Auswertung (Summen), CSV-Export |
| `js/absence.js` | Abwesenheiten, gesetzliche Feiertage je Bundesland, Tages-Soll, Gutschrift/Saldo |
| `js/time.js` | Datums- und Zeitfunktionen (lokale Zeit, sommerzeitsicher) |
| `js/csvimport.js` | CSV-Import: Parser, Prüfung, Vorschau-Daten |
| `js/pdf.js` | Minimaler PDF-Generator (Text, Linien, Flächen, Zeilenumbruch) |
| `js/pdfreport.js` | PDF-Monatsbericht (Arbeitszeitnachweis) |
| `js/help.js` | Inhalt der Hilfe-Seite |
| `sw.js` | Service Worker (Offline-Betrieb, Updates) |
| `manifest.webmanifest` | PWA-Manifest (Name, Icons, Vollbild) |
| `icons/` | App-Icons (192, 512, Apple Touch 180) |
| `tools/make-icons.mjs` | Erzeugt die Icons ohne externe Abhängigkeiten |
| `.nojekyll` | GitHub Pages liefert die Dateien unverändert aus |

### Datenmodell

```jsonc
{
  "version": 1,
  "activities": [
    { "id": "arbeit", "name": "Arbeit", "icon": "💼", "color": "#2563eb", "countsAsWork": true }
  ],
  "entries": [
    // end = null → läuft gerade; activityId "pause" = Pause
    { "id": "…", "activityId": "arbeit", "start": 1764914400000, "end": 1764919800000, "note": "", "u": 1764919800000 }
  ],
  "absences": [{ "date": "2026-12-24", "type": "urlaub", "half": false, "note": "", "u": 0 }],
  "settings": { "weeklyHours": 40, "reportName": "", "…": "…" },
  // Synchronisation: Änderungszeitpunkte (u je Datensatz, 0 = Standardwert) und Löschvermerke
  "settingsAt": 0, "orderAt": 0, "deleted": { "e:<id>": 1764919800000 }, "changedAt": 0
}
```

Zeiten sind Millisekunden seit 1970 (UTC). Ausgeblendete Tätigkeiten erhalten `"archived": true`,
damit erfasste Zeiten weiterhin richtig benannt sind.

---

## Entwicklung

Einen beliebigen statischen Webserver im Projektordner starten, z. B.:

```bash
php -S localhost:8765
# oder
python -m http.server 8765
```

und **http://localhost:8765** öffnen. Service Worker funktionieren nur über `localhost` oder `https://`.

**Wichtig nach Änderungen:** die Cache-Version in `sw.js` (`CACHE = 'zeiterfassung-v…'`) erhöhen und
neue Dateien in `ASSETS` eintragen – sonst laden installierte Apps die neue Version nicht zuverlässig.

Icons neu erzeugen:

```bash
node tools/make-icons.mjs
```

---

## Veröffentlichung mit GitHub Pages

Repository → **Settings → Pages** → *Source: Deploy from a branch* → Branch `main`, Ordner `/ (root)` → **Save**.
Jeder Push auf `main` wird nach etwa einer Minute automatisch veröffentlicht.

> Bei einem kostenlosen GitHub-Konto funktioniert GitHub Pages nur mit **öffentlichen** Repositories.
> Die Zeitdaten sind davon nicht betroffen, sie werden nie hochgeladen.

---

## Ideen für später

- Reisekosten: Verpflegungsmehraufwand (Abwesenheit > 8 h), Kilometer, Kunde/Ort je Reise
- Ruhezeit-Prüfung (11 h zwischen zwei Arbeitstagen)
