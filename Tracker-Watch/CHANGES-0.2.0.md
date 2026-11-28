# Tracker Watch 0.2.0 · Änderungen und Prüfung

19. November 2026.

## Ergebnis

Das neue Kalender-Auge-Motiv liegt in 16, 32, 48 und 128 Pixeln als PNG mit Transparenz vor. Die Erweiterungsleiste nutzt es über das vorhandene Manifest; Browserbenachrichtigungen nutzen dieselbe 128-Pixel-Datei. Das Motiv wurde aus dem bereitgestellten Entwurf als sauberes Einzelmotiv aufbereitet und in die vier technischen Zielgrößen exportiert. Es enthält weder Zahlen noch einen fest eingebauten Zähler.

Das Action Badge zeigt alle aktuell relevanten Fristen: ausschließlich bevorstehend orange, ab mindestens einem überfälligen Aushang rot. Die Zahl umfasst dann beide Gruppen zusammen. Null und die persönliche Einstellung **Erinnern: Aus** blenden das Badge vollständig aus. Eine Meldung über einen überfälligen Dateiabgleich zählt nicht als Frist.

Bereits ausgegebene oder weggeklickte Browserbenachrichtigungen reduzieren die Zahl nicht. Sie beschreibt weiterhin aktuelle Aushänge, keine ungelesenen Toasts. Die gespeicherten Gesendet-Merker und die bestehende Einmal-vorwarnen-/Einmal-überfällig-Logik bleiben erhalten. Eine durch Windows oder den Browser blockierte native Zustellung ändert die Fristenklassifizierung nicht; maßgeblich für das Ausblenden ist die persönliche Einstellung in Tracker Watch.

Die Schrift wurde auf 14 Pixel für Grundtext und Tabelle sowie mindestens 13 Pixel für Status- und Hilfstexte vergrößert. **Datei auswählen …** öffnet den nativen Dateidialog. Die ausgewählte Datei wird über einen nur lesenden, in IndexedDB gespeicherten Handle eingebunden. Der Browser liefert keinen vollständigen absoluten Pfad; die manuelle Pfadeingabe bleibt als Alternative erhalten. Bestehende Pfadkonfigurationen funktionieren weiter. Ein fehlgeschlagener Quellenwechsel übernimmt weder eine fehlerhafte Quelle noch deren Daten.

Der Unternehmensvermerk wurde im Addon durch den unsichtbaren Codekommentar **Konzeption und Entwicklung: Linus Terbeck** ersetzt. Poster Tracker selbst wurde nicht geändert.

## Technische Einbindung und geänderte Dateien

| Datei | Änderung |
| --- | --- |
| `core.mjs` | `deadlineSummary()` verwendet die bestehende `pendingNotices()`-Klassifizierung mit leerem Gesendet-Filter. Ein Aushang erhält genau eine Phase. Optionales Abbruchsignal für das Lesen einer ausgewählten Datei. |
| `background.js` | Globale Action-Badge-APIs; Aktualisierung beim Worker-Anlauf, nach Abgleichen und Einstellungsänderungen sowie innerhalb der vorhandenen lokalen Alarmprüfung. Serialisierte Badge-Schreibvorgänge verhindern, dass eine ältere Berechnung einen späteren Aus-Zustand dauerhaft überschreibt. Datei-Handle als zusätzliche, ausdrücklich gewählte Quellenart. |
| `source-store.mjs` | Speichert ausschließlich den ausdrücklich gewählten Datei-Handle in IndexedDB. Eine neue Referenz wird erst nach erfolgreicher Validierung als aktive Quelle verbunden. Lesefreigaben werden im Hintergrund nur abgefragt, nicht angefordert. |
| `popup.html`, `popup.js`, `popup.css` | Größere Schrift, sichtbare Fristensumme aus derselben Berechnung wie das Badge, nativer Dateiauswahlknopf und ausdrückliche Erneuerung einer entzogenen Lesefreigabe. Bisherige Pfadeingabe bleibt verfügbar. |
| `icons/16.png`, `32.png`, `48.png`, `128.png` | Neues Kalender-Auge-Motiv; auch für Benachrichtigungen verwendet. |
| `manifest.json`, `package.json` | Version 0.2.0. Berechtigungen, Mindest-Browserversion und Content-Security-Policy unverändert. |
| `tests/badge.test.mjs` | Neue Badge-Fälle einschließlich Fehler-/Cache-Verhalten und Übereinstimmung mit Popup-Daten. |
| `tests/file-selection.test.mjs`, `tests/idb-harness.mjs` | Auswahl, gespeicherte Referenz, simulierter Neustart, ungültige Ersatzquelle, Netz-/Freigabefehler und Pfad-Rückfallweg. |
| `tests/popup.test.mjs` | Ausführung des echten Popup-Moduls mit DOM-Adapter: Summe/Klassifizierung, native Auswahl und gezielte Lesefreigabe. |
| Vorhandene Testadapter und `tests/core.test.mjs` | Action-API-Mocks ergänzt; vorhandene Abgleich-/Integrationsprüfungen weiter ausgeführt; Dateistream-Abbruch geprüft. |
| Dokumentation | Anleitung, Prüfstand und vormals vorgemerkte Änderungen aktualisiert. |

## Unveränderte Aktualisierungsarchitektur

Die Quelldatei wird weiterhin beim vollständigen Browserstart, bei manueller Aktualisierung und bei ausdrücklicher Einrichtung einer Quelle gelesen. Es gibt keine zusätzliche periodische Prüfung, keinen neuen Alarm, keine zusätzliche Zeitsteuerung, keinen Watcher und kein Polling. Der vorhandene Tagesalarm wertet nur den Cache aus. Der bisherige Acht-Sekunden-Zeitbegrenzer wird auch beim ausgewählten Datei-Handle verwendet; ein vom Betriebssystem bereits begonnener `getFile()`-Zugriff selbst lässt sich durch diese API nicht garantiert abbrechen, spätere Ergebnisse werden dann nicht übernommen.

Die einzige bestehende `fetch()`-Stelle bleibt auf die ausdrücklich gespeicherte `file:`-Adresse begrenzt. Die Handle-Auswahl benötigt keine neue Erweiterungsberechtigung und keine HTTP-/HTTPS-Anfrage. Für die manuelle Pfadvariante bleiben die vorhandene optionale Dateiberechtigung und die entsprechende Browserfreigabe maßgeblich. Cache und persönliche Einstellungen werden bei einem Update nicht zurückgesetzt.

## Tatsächlich durchgeführte Prüfungen

75 automatisierte Tests bestanden: 15 für Reader/Kernfunktionen, 14 für den bisherigen Service Worker, 12 für Badge-Regeln, 7 für die Dateiauswahl, 14 für die Speicher-/Lesekette von Poster Tracker und Tracker Watch, 4 für das Popup und 9 für bereits korrigierte Poster-Tracker-Fehler. Der aktuelle Poster Tracker wurde dabei nur als unveränderte Testeingabe verwendet. Ohne diese separate HTML-Datei werden die entsprechenden 23 Tests ausdrücklich übersprungen.

| Geforderter Fall | Durchgeführte Prüfung und Ergebnis |
| --- | --- |
| Keine relevanten Fristen | Zukunft außerhalb der Vorwarnzeit und undatierte Aushänge: leerer Badge-Text. |
| Nur bevorstehend | Drei Aushänge: `3`, orange. |
| Nur überfällig | Zwei Aushänge: `2`, rot. Der Fristtag wird bereits überfällig gezählt. |
| Gemischt | Drei bevorstehend und zwei überfällig: `5`, rot; keine Doppelzählung. |
| Vorwarnzeit ändern / Aus | Sofortige Neuberechnung ohne Dateiabfrage; Aus blendet alle Fristen im Badge aus. |
| Manuelle Aktualisierung nach Quelldateiänderung | Zahl und Farbe wechseln entsprechend der neuen Nutzdaten. Ein anschließend gültiger leerer Stand entfernt das bisherige Badge. |
| Browserneustart | Simulierter frischer Worker mit erhaltenen Speichern und ausgelöstem `onStartup`: Badge ohne Popup initialisiert, danach genau ein Quelldatenabruf. Kein echter installierter Browser wurde neu gestartet. |
| Quelle unerreichbar / beschädigt | Letzter gültiger Stand und dessen Badge bleiben bestehen. Keine Fehlinterpretation als leerer Bestand. |
| Popup stimmt überein | Echter Popup-Code mit DOM-Adapter zeigt `5 relevante Fristen · 2 überfällig · 3 bevorstehend`; drei bevorstehende und zwei überfällige Tabellenzeilen. |
| Dateidialog / gespeicherter Handle | API-/IndexedDB-Adapter: Quelle bleibt nach simuliertem Neustart verbunden; keine neue Hostfreigabe, kein Pfadabruf und keine Rechteanforderung im Hintergrund. |

Zusätzlich wurden JavaScript-Syntax, Manifest, identische Berechtigungen, CSP, Verweise und Einlese-/Alarmstellen geprüft. Die PNG-Dateien wurden auf ihre tatsächlichen Abmessungen und Transparenz geprüft und die vier Größen visuell kontrolliert.

## Ausstehende praktische Prüfungen

Ein tatsächlicher Chrome-/Edge-Lauf unter Windows 11 mit installierter Erweiterung wurde nicht durchgeführt. Offen sind insbesondere: reale Darstellung des Badges und der vergrößerten Oberfläche, nativer Dateidialog aus dem Popup, gespeicherte Lesefreigabe nach vollständigem Browserneustart, echte IndexedDB-Serialisierung eines nativen Handles, Netzlaufwerk-/UNC-/OneDrive-Verhalten, native Benachrichtigungszustellung und Darstellung ihres Icons. Der letzte lokale Chromium-Versuch war durch die Ausführungsumgebung blockiert; es wurde kein erneuter Live-Erfolg behauptet.

Wenn der Browser die Lesefreigabe nicht dauerhaft erhält oder eine Richtlinie sie entzieht, läuft der Cache weiter. Eine erneute Freigabe erfolgt nur über einen ausdrücklichen Klick. Der Pfadmodus bleibt verfügbar. Die Simulationsprüfungen beweisen die Abläufe im Code, nicht die native Berechtigungsdauer auf den Zielrechnern.

Primärdokumentation: [Action Badge](https://developer.chrome.com/docs/extensions/reference/api/action), [Dateiauswahl](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access), [dauerhafte Dateifreigaben](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api).

Icon-Aufbereitung: integrierte Bildgenerierung anhand des bereitgestellten Kalender-Auge-Entwurfs, anschließend technischer PNG-Export mit ImageMagick. Prompt: „Isolate only the large standalone calendar-with-eye symbol on the left; preserve dark navy contours, pale blue header, light calendar face, centered eye with orange iris and navy pupil. Remove browser mockup, notification card, smaller examples, labels, shadows and background. One centered icon on true transparency, no text, numbers or fixed badge, bold contours for 16/32/48/128px.“ Die endgültigen Projektdateien sind `icons/16.png`, `icons/32.png`, `icons/48.png` und `icons/128.png`.
