// Hilfe-Seite der App (statischer Inhalt, offline verfügbar)

const section = (title, body, open = false) => `
  <details class="help-sec"${open ? ' open' : ''}>
    <summary>${title}</summary>
    <div class="help-body">${body}</div>
  </details>`;

export function renderHelp() {
  return `
    <p class="help-intro">Zeiterfassung für Arbeitszeit und Dienstreisen – ein Tipp zum Stempeln, alles bleibt auf deinem Gerät.</p>

    ${section('🚀 Schnellstart', `
      <ol>
        <li>Im Tab <b>⏱️ Erfassen</b> auf eine Tätigkeit tippen, z. B. <b>💼 Arbeit</b> – die Uhr läuft.</li>
        <li>Tätigkeit wechseln? Einfach auf die nächste Kachel tippen, z. B. <b>🚗 Reisezeit</b>.
          Die vorherige endet automatisch im selben Moment.</li>
        <li>Mittagspause: <b>☕ Pause</b>. Danach wieder auf die Tätigkeit tippen.</li>
        <li>Am Ende des Tages: <b>🏠 Feierabend</b>.</li>
      </ol>
      <p>Die laufende Tätigkeit ist farbig hervorgehoben und mit „läuft“ markiert.</p>`, true)}

    ${section('⏪ Vergessen zu stempeln?', `
      <p>Über den Kacheln kannst du einen früheren <b>Zeitpunkt</b> wählen: <b>vor 5 / 15 / 30 min</b>.
        Der nächste Tipp (Start, Wechsel, Pause oder Feierabend) gilt dann für diesen Zeitpunkt.
        Danach springt die Auswahl wieder auf „jetzt“.</p>
      <p>Für größere Korrekturen: Tab <b>📋 Tag</b> → Eintrag antippen und Zeiten ändern,
        oder <b>+ Eintrag nachtragen</b>.</p>`)}

    ${section('👆 Aus Versehen getippt?', `
      <p>Einträge, die <b>kürzer als 1 Minute</b> sind und keine Notiz haben, werden automatisch verworfen.
        Tippst du also versehentlich auf die falsche Kachel und gleich danach auf die richtige,
        entsteht kein Mini-Eintrag. Gehst du direkt zur vorherigen Tätigkeit zurück, läuft diese einfach weiter.</p>`)}

    ${section('📋 Tagesprotokoll', `
      <ul>
        <li>Mit <b>‹ ›</b> blätterst du zwischen den Tagen, ein Tipp auf das Datum springt zu heute.</li>
        <li>Oben siehst du Arbeitszeit, Pause und „Von – Bis“ des Tages.</li>
        <li><b>Eintrag antippen</b>: Tätigkeit, Beginn, Ende und Notiz ändern oder den Eintrag löschen.</li>
        <li><b>Ende leer lassen</b> bedeutet „läuft noch“ (nur möglich, wenn gerade nichts anderes läuft).</li>
        <li>In die <b>Notiz</b> passen z. B. Kunde, Ort oder gefahrene Kilometer – sie erscheint im CSV- und PDF-Export.</li>
        <li>Einträge über Mitternacht werden in der Auswertung anteilig auf beide Tage verteilt.</li>
      </ul>`)}

    ${section('📊 Übersicht &amp; Überstunden', `
      <ul>
        <li>Oben zwischen <b>Tag, Woche und Monat</b> wählen, mit <b>‹ ›</b> blättern.</li>
        <li><b>Arbeitszeit</b> zählt alle Tätigkeiten mit „zählt als Arbeitszeit“ – Pausen nie.</li>
        <li><b>Soll bis heute</b>: Wochenstunden ÷ 5 für jeden Werktag (Mo–Fr) bis einschließlich heute.
          Feiertage und Urlaub werden (noch) nicht berücksichtigt.</li>
        <li><b>Saldo</b> = Arbeitszeit − Soll, also deine Über- (grün) oder Minusstunden (rot).</li>
        <li>In der Tagesliste führt ein Tipp auf einen Tag direkt ins Tagesprotokoll.</li>
      </ul>`)}

    ${section('📄 PDF-Monatsbericht', `
      <p><b>Übersicht</b> → gewünschten Monat wählen → <b>⬇ Arbeitszeitnachweis</b>.
        Auf dem Handy öffnet sich das Teilen-Menü (z. B. Mail, Dateien, Drucken), am PC wird die Datei heruntergeladen.</p>
      <p>Der Bericht enthält Kennzahlen, Summen je Tätigkeit, eine Tagesübersicht aller Tage,
        den Einzelnachweis mit Notizen und Unterschriftszeilen.</p>
      <p>Deinen <b>Namen</b> für den Bericht trägst du unter <b>Einstellungen → Monatsbericht</b> ein.
        Symbole (Emojis) der Tätigkeiten erscheinen im PDF nicht.</p>`)}

    ${section('⬇️ CSV-Export für Excel', `
      <p><b>Übersicht</b> → Zeitraum wählen → <b>Einzelne Einträge</b> oder <b>Tagessummen</b>.
        Die Datei öffnet sich direkt in Excel (Semikolon-getrennt, Dezimalkomma, Umlaute korrekt).</p>
      <p>Spalten „Einzelne Einträge“:</p>
      <pre>Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz</pre>`)}

    ${section('⬆️ CSV-Import', `
      <p><b>Einstellungen → CSV-Datei importieren.</b> Gleiches Format wie der Export „Einzelne Einträge“, z. B.:</p>
      <pre>Datum;Wochentag;Beginn;Ende;Dauer (h:mm);Dauer (h);Tätigkeit;Arbeitszeit;Notiz
03.12.2026;Do;08:00;09:30;;;Arbeit;ja;
03.12.2026;;09:30;;2:30;;Reisezeit;ja;180 km
03.12.2026;;12:00;;;0,5;Pause;Pause;
03.12.2026;;22:00;01:30;;;Reisezeit;ja;über Mitternacht</pre>
      <ul>
        <li>Kopfzeile optional, <b>Wochentag</b> wird ignoriert.</li>
        <li><b>Beginn + Ende</b> gesetzt → Dauer-Spalten werden ignoriert.</li>
        <li><b>Ende leer</b> → zuerst <i>Dauer (h:mm)</i>, sonst <i>Dauer (h)</i>.</li>
        <li>Ende vor Beginn → Ende am <b>Folgetag</b>.</li>
        <li>Tätigkeiten werden per Name zugeordnet; unbekannte werden neu angelegt
          („nein“ in <i>Arbeitszeit</i> = zählt nicht als Arbeitszeit).</li>
        <li>Vor dem Import zeigt eine <b>Vorschau</b> Anzahl, neue Tätigkeiten, Duplikate,
          Überschneidungen und fehlerhafte Zeilen. Duplikate und fehlerhafte Zeilen werden übersprungen.</li>
      </ul>`)}

    ${section('🏷️ Tätigkeiten anpassen', `
      <ul>
        <li><b>Einstellungen → Tätigkeiten</b>: mit <b>✎</b> Name, Symbol, Farbe und „Zählt als Arbeitszeit“ ändern.</li>
        <li>Mit <b>↑ ↓</b> die Reihenfolge der Kacheln festlegen.</li>
        <li><b>+ Tätigkeit hinzufügen</b> für weitere Kacheln, z. B. „Schulung“ oder „Büro“.</li>
        <li><b>Entfernen</b> blendet eine Tätigkeit aus; bereits erfasste Zeiten bleiben erhalten.</li>
        <li>Ob <b>Reisezeit</b> als Arbeitszeit zählt, hängt von deinem Arbeitsvertrag ab – einfach den Schalter setzen.</li>
      </ul>`)}

    ${section('⚠️ Hinweise zum Arbeitszeitgesetz', `
      <p>Auf der Erfassen-Seite erscheinen Hinweise, wenn</p>
      <ul>
        <li>nach mehr als <b>6 Stunden</b> Arbeit weniger als <b>30 Minuten</b> Pause erfasst sind,</li>
        <li>nach mehr als <b>9 Stunden</b> weniger als <b>45 Minuten</b> Pause,</li>
        <li>mehr als <b>10 Stunden</b> Arbeitszeit am Tag erreicht sind,</li>
        <li>eine Tätigkeit seit über <b>12 Stunden</b> läuft (Feierabend vergessen?).</li>
      </ul>
      <p>Die Hinweise sind nur eine Orientierung, keine Rechtsberatung.</p>`)}

    ${section('📱 Als App installieren', `
      <ul>
        <li><b>iPhone:</b> Seite in <b>Safari</b> öffnen → Teilen-Symbol → „Zum Home-Bildschirm“.</li>
        <li><b>Android:</b> Seite in <b>Chrome</b> öffnen → Menü ⋮ → „App installieren“.</li>
      </ul>
      <p>Danach startet die Zeiterfassung im Vollbild und funktioniert auch <b>ohne Internet</b>.
        Updates werden automatisch im Hintergrund geladen und sind beim nächsten Start aktiv.</p>`)}

    ${section('🔒 Daten &amp; Backup', `
      <ul>
        <li>Alle Daten liegen <b>nur auf diesem Gerät</b> im Browser-Speicher – kein Server, kein Konto, keine Weitergabe.</li>
        <li>Daher gilt: <b>Gerät weg oder Browserdaten gelöscht = Daten weg.</b></li>
        <li>Regelmäßig <b>Einstellungen → Backup exportieren</b> und die Datei z. B. in der Cloud oder per Mail sichern.</li>
        <li>Mit <b>Backup importieren</b> stellst du den Stand wieder her oder ziehst auf ein neues Handy um
          (ersetzt die Daten auf dem Gerät).</li>
        <li>Unter iOS bitte die App zum Home-Bildschirm hinzufügen – sonst kann Safari die Daten nach
          längerer Nichtnutzung löschen.</li>
      </ul>`)}

    ${section('❓ Häufige Fragen', `
      <p><b>Läuft die Uhr weiter, wenn ich die App schließe?</b><br>
        Ja. Gespeichert wird der Startzeitpunkt – die Zeit wird beim nächsten Öffnen einfach weitergerechnet.</p>
      <p><b>Kann ich mehrere Geräte nutzen?</b><br>
        Nicht automatisch. Du kannst aber per Backup-Datei oder CSV-Import Daten übertragen.</p>
      <p><b>Ich sehe eine neue Funktion noch nicht.</b><br>
        Die App einmal ganz schließen und zweimal neu öffnen – dann ist das Update aktiv.</p>`)}

    <p class="hint help-foot">Quellcode: <a href="https://github.com/mr-ed-77/zeiterfassung" target="_blank" rel="noopener">github.com/mr-ed-77/zeiterfassung</a></p>`;
}
