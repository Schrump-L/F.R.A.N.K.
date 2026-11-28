# Tracker Watch 0.2.1 und Poster Tracker · Änderungen und Prüfung

19. November 2026.

Das Popup verwendet ausdrücklich 780 × 590 Pixel und eine rechteckige, breite Anordnung. Die bisherige Begrenzung durch `max-width:100vw` und die schon bei 700 Pixeln einsetzende Tab-Seiten-Regel wurden entfernt. Dadurch hängt die angeforderte Popup-Breite nicht mehr von einem anfangs schmalen Popup-Viewport ab. Die tatsächliche Größenbegrenzung durch Chrome/Edge und den verfügbaren Bildschirmplatz bleibt maßgeblich. In einem regulären Browser-Tab wächst dieselbe Übersicht ab 900 Pixeln mit.

Die fünf Spalten Schaukasten, Bereich, Plakat, Frist und Status halten Einträge kompakt. Die vollständige Zeile ist blau, orange oder rot entsprechend der bestehenden Klassifizierung. Lange Werte sind als Tooltip hinterlegt und werden beim Tastaturfokus der Zeile vollständig umgebrochen. Die Frist wird getrennt vom Status angezeigt; ohne Frist steht im Datum ein Strich und im Status „Ohne Frist“. Die Statuswörter bleiben zusätzlich zur Farbe erhalten.

Buttons und Erinnerungs-Auswahl verwenden 18-Pixel-Schrift (1,125 rem bei 16-Pixel-Grundschrift) sowie mindestens 44 × 44 Pixel große Bedienflächen. Hinweistext ist mindestens 14 Pixel groß. Es gibt deutliche Fokusmarkierungen. Die Quelldatei-Einrichtung bleibt einklappbar, mit vorhandener nativer Dateiauswahl und alternativer Pfadeingabe. Die Pfadeingabe und ihre beiden Buttons stehen nebeneinander. Bei Platzbedarf kann der Inhaltsbereich scrollen.

Beide Programme enthalten denselben unsichtbaren Herkunftskommentar: **Konzeption und Entwicklung: Linus Terbeck**. Der alte Unternehmensvermerk wurde aus Poster Tracker entfernt. Die maschinenlesbare Kennung `poster-tracker-signature` bleibt davon unabhängig unverändert.

Poster Tracker nutzt nun bis zu 1280 Pixel Breite. Seine Terminliste und Schaukastentabelle verwenden dieselben Hintergrundfarben wie Tracker Watch, weiterhin nach der bereits vorhandenen eigenen Vorwarnzeit. Die hochgeladene HTML-Vorlage entsprach dem früheren Stand vor den bereits vereinbarten Korrekturen. Übernommen wurden deshalb auch der Hinweis beim Wechsel mit unveränderter Frist, der Startfehlerschutz, die Prüfung gegen ein zukünftiges tatsächliches Wechseldatum und die Kennzeichnung aktueller Standortnamen in der Historie. Diese Korrekturen waren im zuletzt bearbeiteten Hauptstand bereits vorhanden. Eingebettete Nutzdaten beider Vorlagen waren identisch und bleiben bytegleich erhalten. Importvalidierung, Hilfe, Speicherlogik und öffentliche Nutzdaten wurden nicht neu gestaltet.

## Geänderte Dateien gegenüber 0.2.0 beziehungsweise dem letzten Hauptstand

| Datei | Änderung |
| --- | --- |
| `popup.css` | Explizite Popup-Größe; größere Schriften und Bedienflächen; fünf Spalten; ganze Statuszeilen; sichtbarer Tastaturfokus; kompakte Dateieinrichtung. |
| `popup.html` | Fünf getrennte Tabellenüberschriften und Spalten. |
| `popup.js` | Fünf Textzellen pro Aushang, Tooltip und Fokusfähigkeit; vorhandene Statusklassifizierung unverändert. |
| `manifest.json`, `package.json` | Version 0.2.1; sonst unverändert. |
| `tests/popup.test.mjs` | Zuordnung der fünf Zellen, unveränderte Klassifizierung und Tastaturfokus mitgeprüft. |
| `tests/integration.test.mjs` | Herkunftskommentar bleibt nach echtem Speichervorgang erhalten; Unternehmensvermerk nicht enthalten. |
| `README.md`, `TESTS.md`, `INTEGRATION.md`, `TESTER-REVIEW.md`, dieses Protokoll und `TEST-RESULTS.tap` | Anleitung, aktueller Prüfstand und Testausgabe. Ältere Änderungsprotokolle sind als historische Fassungen weiterhin enthalten. |
| Separate Datei `Poster Tracker.html` | Herkunftskommentar, breitere Arbeitsfläche, farbige vollständige Statuszeilen der Tabelle und Terminliste. Bereits vereinbarte Fehlerkorrekturen im gelieferten Stand enthalten. |

Hintergrundskript, Kernlogik, Datei-Handle-Speicher und alle vier Icon-Dateien sind gegenüber 0.2.0 bytegleich. Berechtigungen, CSP, Aktualisierung beim Start/manuellen Einlesen und bestehende lokale Erinnerungsprüfungen sind unverändert. Keine neue Netzwerkanfrage, kein Watcher, kein Timer und keine neue Datenstruktur.

## Tatsächlich durchgeführte Tests

**75 Tests bestanden, 0 fehlgeschlagen, 0 übersprungen.** Verwendet wurden die tatsächlich gelieferten Programmdateien. Die HTML-/Watch-Integration verwendet das Hauptskript des Poster Trackers und dessen Speicherfunktion; vollständige HTML-Testdateien werden geschrieben und anschließend vom unveränderten Watch-Reader und Hintergrundskript eingelesen. Browser-APIs, DOM und Dateidialoge sind Testadapter.

Die Suite umfasst weiterhin: keine relevanten Fristen, nur bevorstehende, nur überfällige, gemischte Fristen, Vorwarnzeitänderung, Aus, manuelle Aktualisierung nach Quelldateiänderung, simulierten Browser-/Worker-Neustart, unerreichbare und fehlerhafte Quelldateien, Plakatwechsel, unveränderte Frist, Historie, gleichnamige Plakate und Standorte sowie erhaltene Dateiauswahl. Popup-Summe und Zeilenklassifizierung werden gemeinsam geprüft. Der komplette Lauf steht in `TEST-RESULTS.tap`.

Zusätzlich statisch verglichen: App-State und öffentlicher Reader der hochgeladenen Vorlage unverändert; versionsfreie Kennung erhalten; Herkunftskommentar in beiden Programmen; eindeutige HTML-IDs; CSS-Struktur und Größenangaben; unveränderte Hintergrunddateien, Berechtigungen, CSP und Icons; JavaScript-Syntax. Die geprüften Text-/Hintergrundpaare für aktuelle, bevorstehende und überfällige Zeilen, Tabellenkopf, primären Button, Eingabefelder und normalen Hinweistext erreichen mindestens 4,5:1 Kontrast. Das ist keine vollständige Barrierefreiheitsprüfung.

## Noch nicht praktisch geprüft

Kein Live-Lauf der überarbeiteten Oberfläche als installierte Chrome-/Edge-Erweiterung unter Windows 11. Damit sind insbesondere tatsächliche Popup-Abmessungen und Positionierung, Clipping bei kleinen Bildschirmen beziehungsweise Vergrößerung, Tastatur- und Screenreader-Bedienung sowie Betriebssystem-Schriftvergrößerung noch praktisch zu prüfen. Auch reale Dateiauswahl, Erhalt nativer Lesefreigaben nach Browserneustart, Netzlaufwerke/OneDrive und native Benachrichtigungen sind weiterhin nicht auf einem Windows-Zielrechner geprüft. Die automatisierten Simulationen ersetzen diese Prüfungen nicht.

Zum Aktualisieren die Dateien im bisherigen entpackten Erweiterungsordner ersetzen und die Erweiterung neu laden. Nicht entfernen und neu installieren, damit die bestehende Dateiauswahl und persönlichen Einstellungen erhalten bleiben.
