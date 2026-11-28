# Prüfbericht zur Überarbeitung

Stand: 28. November 2026. 100 automatisierte Tests bestanden, 0 fehlgeschlagen, 0 übersprungen.

## Reproduzieren

Voraussetzung: Node.js mit integriertem Testläufer. Der Testadapter für den Tracker benötigt die mitgelieferte aktuelle HTML-Datei. Linux/macOS, aus dem Erweiterungsordner:

```sh
POSTER_TRACKER_HTML="/vollstaendiger/Pfad/FRANK-Tracker.html" TZ=Europe/Berlin node --test --test-reporter=tap tests/*.test.mjs
```

Windows PowerShell, im Erweiterungsordner:

```powershell
$env:POSTER_TRACKER_HTML = "C:\vollstaendiger\Pfad\FRANK-Tracker.html"
$env:TZ = "Europe/Berlin"
node --test --test-reporter=tap tests/*.test.mjs
```

Ohne HTML-Pfad werden Tracker-/Integrationstests ausdrücklich übersprungen; das ist kein vollständiger erfolgreicher Gesamtlauf. Das Ergebnis des ausgeführten Gesamtlaufs steht in `TEST-RESULTS.tap`.

## Tatsächlich geprüft

| Fall | Ergebnis und Prüfart |
|---|---|
| Keine relevanten Fristen | Badge entfernt, Tabelle bleibt verfügbar; produktive Logik mit API-Adaptern |
| Nur bevorstehend | Richtige Gesamtzahl, orange Badge |
| Nur fällig/überfällig | Richtige Gesamtzahl, rot Badge |
| Gemischt | Jeder Aushang einmal, gemeinsame Gesamtzahl, rot |
| Vorwarnzeit ändern | Badge/Zeilen folgen derselben Klassifizierung, keine neue Dateiabfrage |
| Mehrere Warnstufen und Farben | Kürzeste erreichte Vorfrist; Stichtagsfarbe ab Stichtag |
| Manuelle Aktualisierung | Geänderte gespeicherte Quelle wird eingelesen, Null entfernt altes Badge |
| Browserstart | Chrome-onStartup-Ereignis simuliert, genau ein asynchroner Quellzugriff; kein echter Browserneustart |
| Worker-/Übersichtstart | Cache sofort verfügbar; kein Quellzugriff nur wegen Öffnen der Übersicht |
| Fehlende/fehlerhafte Quelle | Letzter gültiger Cache und Badge erhalten, keine Übernahme eines leeren Ersatzstands |
| Zwei Wochen ohne Abgleich | Ein Synchronisierungshinweis je Ausfallphase |
| Warnungen nach Urlaub/Wochenende | Nur letzte erreichte Stufe je Aushang, ältere Stufen abgegolten, spätere Fälligkeitsstufe einmal |
| Pause im Voraus und Ende | Keine persönliche Meldung während Pause; Aushang bleibt gezählt; einmalige erneute Meldung möglich |
| Manuelles Fortsetzen | Genau eine neue Meldung, danach keine Wiederholung |
| Neuer identischer Aushang | Neue ID im gespeicherten Reader beendet alte Pause und alte Gesendet-Merker |
| Globale Deaktivierung | Native Meldungen, Synchronisierungshinweis und Badge aus; Abgleich bleibt erhalten |
| TXT | Lesbarer Export, Roundtrip, optionale Pfadmitgabe, strikte Validierung, keine Aushänge/Pausen im Export |
| Import ohne Pfadübernahme | Eigene Quelle und Pausen erhalten; kein Dateizugriff |
| Import ungültiger Ersatzquelle | Einstellungen, Quelle, Cache und Merker vollständig unverändert |
| Dateiauswahl | Nur lesender Handle, keine neue breite Hostfreigabe; Erneuerung nur auf Klick |
| Großes Fenster | Icon öffnet Fenster, Wiederverwendung statt zweitem Fenster; keine neue Berechtigung |
| Tracker Speichern | Reale Programmfunktionen mit Datei-Adaptern; danach liest produktive Erweiterung die erzeugten HTML-Bytes |
| Importvalidierung | Doppelte IDs / mehrere aktive Plakate erklärt; alte aktive und ähnliche historische Einträge bleiben erhalten |
| Übersichtskarte | Referenzen, unabhängige Position, Bearbeiten/Navigieren, Entfernen nur der Markierung; kein doppelter Reader-Eintrag |
| Zoom/Druck | Zoom weit über 600 %; erzeugte A4-SVG-Druckansicht enthält Karten-Pins |
| Sicherheit des Lesers | Header-Erkennung, Streamgrenzen, frühes Leseende vor großen Bilddaten, ungültige Quellen/Webadressen abgewiesen |
| Tagesgrenzen | Lokale Kalendertage und Sommerzeit in mehreren Zeitzonen |

Die Oberflächentests verwenden den produktiven JavaScript-Code und DOM-Adapter, keinen echten Browser-Renderer. CSS- und HTML-Struktur wurden statisch geprüft. PNG-Icongrößen und das Vorhandensein der Herkunfts- und Dateikennung wurden zusätzlich geprüft.

## Nicht durchgeführt

- Tatsächliche Installation/Aktualisierung in Chrome und Edge unter Windows 11 und vollständiger echter Browserneustart.
- Dauerhafte Dateihandle-Freigaben, Browser-Richtlinien, nicht verbundene Netzlaufwerke und lokal synchronisiertes OneDrive auf Zielrechnern.
- Windows-Toastzustellung, Klick/Deaktivieren im nativen Toast, Fokusassistent, Betriebssystem-Benachrichtigungsrechte und Browser-Hintergrundmodus.
- Tatsächlich gerenderte Oberflächen, Farbschemawechsel, Tastatur-/Screenreader-Bedienung, 200–400 % Browser-Vergrößerung sowie kleine Bildschirme.
- Physischer A4-Ausdruck und Druckdialog/PDF-Ausgabe in den Zielbrowsern.
- Virenscanner-Prüfung, IT-Freigabe, signiertes Store-Paket oder Veröffentlichung auf GitHub.

Die 100 Tests belegen die ausgeführten Logik- und Adapterprüfungen. Sie sind keine vollständige Freigabe für die Betriebsumgebung. Handbuch und Kurzanleitung beschreiben die neue Oberfläche; alte Entwurfsbilder werden nicht als aktuelle echte Screenshots ausgegeben.

## Geänderte Dateien und technische Umsetzung

- `FRANK-Tracker.html`: gemeinsames helles Erscheinungsbild, Fußzeile und Reiter-Kontextmenüs, Übersichtskarte mit Referenzen, uneingeschränkte Zoomsteuerung, Bildauflösung, interne Aushangkennung und optionales Reader-Feld `posterId`. Bestehender Dateispeicher, Konfliktschutz und Historienablauf bleiben erhalten.
- `manifest.json`: sichtbarer Name F.R.A.N.K., Version 1.0.0, Action-Popup entfernt. Berechtigungen und CSP erhalten.
- `popup.html`, `popup.css`, `popup.js`: große Fensteransicht, automatische helle/dunkle Darstellung, lesbare Tabelle, Warnzeilen/Farben, datierte persönliche Pause und TXT-Dialoge. Native Dateiauswahl weiterverwendet.
- `core.mjs`: normalisierte und validierte Mehrfachwarnungen, gemeinsame Fristenklassifizierung, einmalige Nachholung, Aushangidentität, Snooze, abwärtskompatible Merker und TXT-Format.
- `background.js`: Action-Klick öffnet/fokussiert ein Fenster; dessen ID liegt nur in `storage.session`. Neue Benutzeraktionen für Pause und Einstellungsimport, sofortige Badge-Neuberechnung über die bestehenden Abläufe. Kein zusätzlicher Quell-Abfragezyklus.
- `package.json`: Paketname/Version aktualisiert.
- `tests/frank-features.test.mjs`: neue Funktions-, Fehler- und Kartenprüfungen. Bestehende `core`, `background`, `badge`, `integration`, `popup`, `poster-review`-Tests sowie ihre DOM-/API-Adapter und die HTML-Fixture an die neue Oberfläche und die neue Meldungsformulierung angepasst.
- README, Änderungen, Integration, Prüfbericht und Testprotokoll aktualisiert; die erledigte alte Planungsliste entfernt. Arbeitsgrundlage, Handbuch und Kurzanleitung an beide Programme angepasst.

`source-store.mjs` und die vier vorhandenen PNG-Icons sind unverändert weiterverwendet. Die Dateiauswahl fordert keine neue Hostberechtigung an. Die unterstützte manuelle Pfadvariante verwendet weiterhin die vorhandene optionale Freigabe für `file:`.
