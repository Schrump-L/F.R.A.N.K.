# F.R.A.N.K.

Fristenbasiertes Ressourcen- und Aushangmanagement mit Nachverfolgung und Koordination.

Hält fest, wo welches Plakat hängt und wann es ausgetauscht werden soll. Der Tracker verwaltet Pläne und Aushänge in einer HTML-Datei. Die optionale Browsererweiterung erinnert persönlich an die gespeicherten Fristen.

## Tracker starten

1. `FRANK-Tracker.html` in Chrome oder Edge öffnen.
2. Gebäudeplan als Bild hinterlegen und mit „Pins setzen“ die Aushangplätze markieren. Ein Schaukasten entspricht genau einem Platz für ein Plakat.
3. Plakattitel und gegebenenfalls die Frist eintragen, den Eintrag bestätigen und unten „Speichern“ wählen. Danach ist automatisches Speichern optional möglich.

Einen tatsächlichen Plakatwechsel mit „Plakat gewechselt“ dokumentieren. „Eintrag aktualisieren“ korrigiert nur die Angaben. Vorhandene Tracker-Daten über **Speicheroptionen → Daten importieren** übernehmen und anschließend speichern.

## Persönliche Browsererinnerungen

1. Den Ordner `Tracker-Watch` dauerhaft lokal ablegen.
2. In Chrome `chrome://extensions`, in Edge `edge://extensions` öffnen. Für eine erlaubte Installation den Entwicklermodus einschalten und über „Entpackte Erweiterung laden“ den Ordner mit der `manifest.json` auswählen. In Firmenbrowsern gelten die Vorgaben der IT.
3. Das Kalender-Auge öffnen und über „Datei auswählen …“ die bereits gespeicherte Tracker-HTML auswählen.

Die Erweiterung liest ausschließlich die gewählte lokale Datei beziehungsweise einen Explorer-erreichbaren Pfad. Standard: drei Tage vorher plus Stichtag. Warnzeitpunkte und persönliche Pausen sind einstellbar. Die Quelle wird beim vollständigen Browserstart oder über „Aktualisieren“ eingelesen; ohne Zugriff bleibt der letzte gültige Stand aktiv.

**Tracker öffnen:** Der Button oben prüft die tatsächliche Zieldatei lesend auf die versionsfreie Kennung im HTML-Header, gültige Daten und die passende Datenbestands-ID. Erst danach öffnet er die HTML-Datei im normalen Browserfenster. Eine fehlende Kennung, ein anderer Datenbestand, ungültige Daten oder eine nicht erreichbare Datei verhindern das Öffnen. Der letzte gespeicherte Stand, Erinnerungen, Pausen und Abgleichzeitpunkt bleiben unverändert. Diese Prüfung erfolgt ausschließlich beim Klick; sie ist kein zusätzlicher Fristenabgleich und erzeugt keine Hintergrundüberwachung.

Bei Einrichtung über einen vollständigen Pfad wird dieser auch zum Öffnen verwendet. Nach der Dateiauswahl per Dialog den vollständigen Pfad derselben Datei im gleichen Einrichtungsbereich einmal ergänzen (Explorer → Rechtsklick auf die Datei → „Als Pfad kopieren“). Über „Browserfreigabe einrichten“ in den Erweiterungsdetails einmal „Zugriff auf Datei-URLs zulassen“ einschalten. Falls noch nötig, anschließend „Prüfzugriff erlauben“ bestätigen. Die bereits vorhandene optionale Dateifreigabe wird nur nach diesem ausdrücklichen Klick angefragt. Das reine Einlesen per Dateiauswahl bleibt ohne sie nutzbar.

Kennung und Datenbestands-ID vermeiden Verwechslungen. Sie sind keine digitale Signatur und kein Nachweis gegen gezielte Manipulation einer Datei.

Für eine gemeinsame Arbeitsdatei die Einstellungen mit „Dateipfad mitgeben“ exportieren. Empfänger bestätigen beim Import „Dateipfad übernehmen“ und richten ihre Browserfreigabe ein. Der Pfad muss auf allen Rechnern auf dieselbe Datei zeigen; die vorhandenen Netzlaufwerksrechte gelten weiterhin.

Für dieses Update nur den Inhalt des bisherigen Ordners `Tracker-Watch` am gleichen Speicherort ersetzen und die Erweiterung neu laden. Die bereits befüllte Tracker-Arbeitsdatei weiterverwenden; sie nicht durch die leere Vorlage aus dem Paket ersetzen. Eine vorherige Deinstallation der Erweiterung kann persönliche Einstellungen löschen.

## Anleitung und Versionsstand

Die ausführliche Bedienung beider Programme steht im beiliegenden **FRANK-Handbuch.pdf**.

Vorabversion `v1.0.2-beta.1`. Die praktische Windows-/Browserabnahme ist noch offen. Die Erweiterung wird als entpacktes Paket bereitgestellt.

## Lizenz und Herkunft

MIT-Lizenz, siehe `LICENSE`. Nutzung, Änderung, Weitergabe und Verkauf sind erlaubt; der Copyright- und Lizenzhinweis muss in Kopien oder wesentlichen Teilen der Software erhalten bleiben.

Konzept, Anforderungen und Projektgestaltung: Linus Terbeck. Fehlermeldungen können über die GitHub-Issues des Projekts gemeldet werden. Es gibt keine zugesagten Support- oder Wartungsfristen.

Code und Handbuch wurden mithilfe von ChatGPT/Codex erstellt. Das Kalender-Auge-Logo wurde mit ChatGPT generiert.

Die Programme liefern keine externen Softwarebibliotheken, Icon-Sammlungen oder Schriftdateien mit. Die Oberfläche verwendet auf dem jeweiligen Rechner vorhandene Schriften. Im PDF-Handbuch sind ausschließlich die benötigten Zeichen folgender Schriften eingebettet:

- **Liberation Sans 2.1.5:** Digitized data copyright (c) 2010 Google Corporation; Copyright (c) 2012 Red Hat, Inc. [SIL Open Font License 1.1](https://github.com/liberationfonts/liberation-fonts/blob/main/LICENSE).
- **Carlito 1.103:** Copyright (c) 2010–2013 by tyPoland Lukasz Dziedzic; Reserved Font Name „Carlito“. [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/carlito/OFL.txt).

Diese eingebetteten Schriftteile bleiben unter der OFL 1.1; die MIT-Lizenz des Projekts ersetzt ihre Lizenz nicht. Die [OFL-FAQ, Abschnitte 1.10–1.13](https://openfontlicense.org/ofl-faq/) erläutert die zulässige PDF-Einbettung.
