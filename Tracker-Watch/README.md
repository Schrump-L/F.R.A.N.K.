# F.R.A.N.K.

Persönliche Fristenübersicht für die gespeicherte F.R.A.N.K.-Tracker-Datei. Version 1.0.0, 28. November 2026. Konzeption und Entwicklung: Linus Terbeck.

## Einrichten

1. ZIP entpacken. Den Ordner **Tracker-Watch** dauerhaft lokal ablegen.
2. In Chrome `chrome://extensions`, in Edge `edge://extensions` öffnen. In einer erlaubten Testinstallation Entwicklermodus einschalten, **Entpackte Erweiterung laden** wählen und den Ordner mit `manifest.json` auswählen. Die Verteilung in verwalteten Browsern ist mit der IT abzustimmen.
3. Das Kalender-Auge im Erweiterungsmenü öffnen. Es erscheint ein eigenes vergrößerbares Fenster. **Datei auswählen …** anklicken und zur gespeicherten Tracker-HTML navigieren. Die Erweiterung benötigt ausschließlich lesenden Zugriff.
4. Die Übersicht und den letzten erfolgreichen Abgleich prüfen. Standardmäßig wird drei Tage vorher sowie ab dem Stichtag erinnert.

Die leere Tracker-Vorlage muss zuerst im Tracker gespeichert werden. Eine bereits gültige Poster-Tracker-Datei mit der unveränderten Kennung bleibt lesbar. Der Dateiname spielt keine Rolle. Die manuelle Eingabe eines Windows-/UNC-Pfads bleibt eine Alternative. Nur dafür wird optional der Zugriff auf Datei-URLs angefragt; er muss gegebenenfalls auch in den Erweiterungsdetails aktiviert werden.

## Alltag

**Aktualisieren** liest den gespeicherten Stand erneut. Automatisch geschieht dies beim vollständigen Browserstart. Es gibt keine laufende Überwachung oder zusätzliche periodische Datei-Abfrage. Die bereits vorhandene Tagesprüfung verwendet nur den letzten gültigen Cache. Ungespeicherte Änderungen eines geöffneten Trackers sind für die Erweiterung unsichtbar.

Ist die Datei vorübergehend nicht erreichbar oder ungültig, bleibt der letzte gültige Stand aktiv. Nach zwei Wochen ohne erfolgreichen Abgleich erscheint einmal pro Ausfallphase „Synchronisierung überfällig“. Eine entzogene Lesefreigabe wird ausschließlich nach Klick auf **Zugriff erneut erlauben** angefragt. Ob native Dateifreigaben vollständige Browserneustarts überstehen, ist auf dem Zielrechner zu prüfen. Die manuelle Pfadvariante bleibt verfügbar.

Unter **Meine Erinnerungen** gibt es individuelle Warnzeilen mit Tageszahl und Farbe. Übernehmen bestätigt Änderungen. Die globale Checkbox schaltet Hinweise unmittelbar aus/ein. Farben gelten für die Tabelle. Das Badge bleibt orange/rot: Anzahl relevanter Aushänge, rot sobald einer fällig oder überfällig ist. Pausen und bereits gemeldete Aushänge bleiben mitgezählt. Globale Deaktivierung blendet auch das Badge und Synchronisierungsmeldungen aus.

Je Aushang wird nur die zuletzt erreichte aktivierte Warnstufe nachgeholt; ältere verpasste Stufen werden nicht einzeln nachgereicht. Gleichzeitige Hinweise sind eine Sammelmeldung ohne Titel und Standorte. **Pausieren** gilt nur persönlich für den gewählten Aushang, immer bis zu einem Datum. **Fortsetzen** hebt die Pause vorzeitig auf. Nach dem Ende kann beim nächsten Prüfen einmal erneut erinnert werden. Ein echter Plakatwechsel mit neuer Aushangkennung beendet die alte Pause nach dem nächsten Abgleich, auch bei gleichem Titel und gleicher Frist.

Ganz unten lassen sich Einstellungen als lesbare TXT exportieren und importieren. Der eigene Dateipfad bleibt standardmäßig erhalten. Eine enthaltene Pfadangabe kann ausdrücklich zusätzlich übernommen werden. Aushänge, Pausen, Gesendet-Merker und Dateiberechtigungen werden nicht exportiert.

## Bestehende Installation aktualisieren

Den bisherigen entpackten Ordner **am selben Pfad** durch den Inhalt des neuen Ordners ersetzen und in den Erweiterungsdetails **Neu laden** wählen. Nicht zuerst deinstallieren: Dabei können persönliche Einstellungen und Dateifreigaben verloren gehen. Die frühere Vorwarnzeit wird beim Lesen in eine Warnzeile übernommen. „Aus“ bleibt aus. Interne Datei-/Ordnernamen enthalten aus Kompatibilitätsgründen teils weiterhin „Tracker-Watch“; die Oberfläche heißt F.R.A.N.K.

Eine vorhandene Tracker-Datei kann weiter gelesen werden. Für einen eigenen stabilen Aushangbezeichner und die neue Oberfläche ihre Daten über **Speicheroptionen → Daten importieren** in den neuen Tracker übernehmen und diesen speichern. Ein Import ersetzt nach Bestätigung den Datenbestand, ohne Historie zusammenzuführen. Die alte Quelldatei bleibt unberührt.

## Sicherheit und technische Unterlagen

Nur lokale Dateien, Explorer-erreichbare Netzlaufwerke oder lokal synchronisierte Dateien. Keine Webadresse, kein Office-Kalender, keine Telemetrie, kein Server, keine Content-Scripts und keine Web-Hostberechtigungen. Importierte HTML wird nicht ausgeführt. Berechtigungen bleiben `storage`, `alarms`, `notifications` und optional `file:///*` für die Pfadvariante. Die native Dateiauswahl verwendet einen einzelnen lesenden Handle.

- `TESTS.md`: Testaufruf, tatsächlich geprüfte Fälle und offene Windows-Abnahme.
- `INTEGRATION.md`: Zusammenspiel mit der Tracker-HTML und stabiles Leseformat.
- `CHANGES-1.0.0.md`: Änderungen dieser Überarbeitung.
- `TEST-RESULTS.tap`: Ergebnis des vollständigen automatisierten Testlaufs.

Keine Virenprüfung, Store-Signatur oder IT-Freigabe ist Bestandteil dieses Pakets. Die TXT-Datei ist ein einsehbares Austauschformat; ihre Endung allein ist kein Sicherheitsnachweis.
