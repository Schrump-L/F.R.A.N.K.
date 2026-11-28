# F.R.A.N.K.

![Kalender mit stilisiertem Auge](Tracker-Watch/icons/128.png)

**Fristenbasiertes Ressourcen- und Aushangmanagement mit Nachverfolgung und Koordination**

F.R.A.N.K. hält fest, wo welches Plakat hängt und ab wann es ausgetauscht werden soll. Ein Tracker als eigenständige HTML-Datei verwaltet Pläne und Aushänge. Eine optionale Browsererweiterung erinnert persönlich an die gespeicherten Fristen.

**Stand:** erste Vorabversion. Für Chrome und Edge vorgesehen. 100 automatisierte Logik- und Integrationstests mit Browser-/Dateiadaptern sind erfolgreich. Die praktische Abnahme unter Windows einschließlich echter Dateifreigaben, Benachrichtigungen, Layout und Barrierefreiheit steht aus. Einzelheiten im [Prüfbericht](Pruefbericht.md).

## Herunterladen und starten

Die fertigen Downloads stehen auf der GitHub-Seite unter **Releases**. Für den Einstieg das **Gesamtpaket** herunterladen und entpacken.

1. `FRANK-Tracker.html` in Chrome oder Edge öffnen.
2. Einen Gebäudebereich und einen Grundriss als Bild hinterlegen. Ein Grundriss oder eine Skizze genügt; es wird kein Plakatbild benötigt.
3. „Pins setzen“ wählen. Je Plakatplatz einen Schaukasten anlegen, Plakattitel und optional eine Frist eintragen und den Eintrag bestätigen.
4. Unten „Speichern“ wählen und eine Speicherdatei festlegen. Optional automatisch speichern.

Ein Schaukasten entspricht hier genau **einem Aushangplatz für ein Plakat**. Ein physischer Kasten mit drei Rahmen wird deshalb als drei Schaukästen angelegt. Gleiche Namen, Titel und benachbarte Pin-Positionen sind zulässig.

## Die beiden Programme

| Tracker HTML | Persönliche Browsererweiterung |
|---|---|
| Gebäudepläne und Schaukasten-Pins pflegen | Die ausgewählte gespeicherte Tracker-Datei ausschließlich lesen |
| Aktuelle Plakate und tatsächliche Wechsel dokumentieren | Eigene Warnzeitpunkte und Tabellenfarben einstellen |
| Übersichtskarte mit Referenzen vorhandener Plätze | Erinnerungen pro Aushang bis zu einem Datum pausieren |
| Gemeinsame Listen und Historie | Relevante Aushänge im Icon-Zähler sehen |
| Plan mit Pins auf A4 drucken | Hell-/Dunkelmodus nach Browser-Farbschema |

Der Tracker bleibt eine einzelne HTML-Arbeitsdatei. Die Erweiterung speichert ihre persönlichen Einstellungen und den letzten gültigen Stand im Browserprofil. Sie verändert die gemeinsame Datei nicht.

## Browsererweiterung einrichten

Die Erweiterung wird in diesem Release als **entpackte Erweiterung** bereitgestellt. Sie ist nicht als signiertes Store-Paket enthalten.

1. Den Ordner `Tracker-Watch` dauerhaft lokal ablegen.
2. In Chrome `chrome://extensions` oder in Edge `edge://extensions` öffnen.
3. Für eine erlaubte Testinstallation den Entwicklermodus einschalten und über „Entpackte Erweiterung laden“ den Ordner mit der `manifest.json` auswählen. In verwalteten Firmenbrowsern gelten die Vorgaben der IT.
4. Das Kalender-Auge öffnen, „Datei auswählen …“ anklicken und die bereits gespeicherte Tracker-HTML auswählen.
5. Den angezeigten Datenstand und den letzten erfolgreichen Abgleich prüfen. Standard: drei Tage vorher sowie ab Stichtag erinnern.

Die Quelle wird beim vollständigen Browserstart und über „Aktualisieren“ eingelesen. Die vorhandene Tagesprüfung verwendet ausschließlich den Cache. Es gibt keine laufende Überwachung der Datei. Bei vorübergehend fehlendem Zugriff bleibt der letzte gültige Stand aktiv; nach zwei Wochen ohne erfolgreichen Abgleich erscheint einmal ein Synchronisierungshinweis.

## Vorhandene Daten und Updates

Im neuen Tracker unter **Speicheroptionen → Daten importieren** die bisherige gespeicherte HTML auswählen. Ein bestätigter Import ersetzt den Bestand und führt keine zwei Bestände zusammen. Danach speichern. Die Quelldatei bleibt unverändert.

Bei einer schon entpackt installierten Erweiterung die Dateien am bisherigen Ordnerpfad ersetzen und in den Erweiterungsdetails „Neu laden“ wählen. Eine vorherige Deinstallation kann persönliche Einstellungen und Dateifreigaben löschen. Der interne Ordnername `Tracker-Watch` bleibt für diese Aktualisierung bestehen; die Oberfläche heißt F.R.A.N.K.

## Dateizugriff und Daten

- Ausschließlich eine ausdrücklich ausgewählte lokale HTML-Datei beziehungsweise ein Explorer-erreichbarer Pfad. Netzlaufwerke und lokal synchronisierte Ordner können verwendet werden; Online-Links sind keine Datenquelle.
- Die native Dateiauswahl verwendet einen lesenden Dateihandle. Nur die alternative Pfadeingabe verwendet die vorhandene optionale Freigabe für Datei-URLs.
- Keine Web-Hostberechtigungen, keine Content-Scripts, keine Telemetrie, kein Office-Kalender und kein Server.
- Die Erweiterung führt die ausgewählte HTML-Datei nicht aus. Ihr Datenabschnitt wird geprüft. Fehlerhafte Daten ersetzen keinen gültigen Cache.
- Plakatdaten und Pläne gehören in die eigene Arbeitsdatei. Für Beispiele und öffentliche Bildschirmaufnahmen eignen sich selbst erstellte fiktive Testpläne.

Eine gespeicherte Dateifreigabe kann vom Browser widerrufen werden und muss dann ausdrücklich erneut erlaubt werden. Gleichzeitige Änderungen an der Tracker-Datei werden nicht automatisch zusammengeführt; die Datei ist nacheinander zu bearbeiten.

## Anleitung und Tests

- [Handbuch als PDF](Dokumentation/FRANK-Handbuch.pdf)
- [Einseitige Kurzanleitung](Dokumentation/FRANK-Kurzanleitung.pdf)
- [Vollständige Arbeitsgrundlage](FRANK-Arbeitsgrundlage.md)
- [Installation und Aktualisierung der Erweiterung](Tracker-Watch/README.md)
- [Tests und offene praktische Prüfungen](Tracker-Watch/TESTS.md)
- [Zusammenspiel beider Programme](Tracker-Watch/INTEGRATION.md)
- [Änderungsübersicht](CHANGELOG.md)

Zum Ausführen der automatisierten Tests wird Node.js benötigt. Die Bedienung der Programme benötigt Node.js nicht. Der vollständige Testaufruf mit Pfad zur Tracker-HTML steht in der Testanleitung.

## Fehler melden und Mitwirken

Für Fehlermeldungen die GitHub-Issues des Projekts verwenden. Hilfreich sind Versionsstand, Browser/Version, Betriebssystem, Schritte zum Nachstellen und das erwartete Ergebnis. Für Beispiele bitte fiktive Daten verwenden. Änderungen dürfen als Pull Request vorgeschlagen werden.

Das ist ein freiwilliges Projekt. Es bestehen keine zugesagten Reaktionszeiten, Wartungsfristen oder individuellen Supportleistungen.

## Lizenz und Herkunft

Der Quellcode steht unter der [zlib-Lizenz](LICENSE). Nutzung, Änderung und Weitergabe sind auch kommerziell erlaubt. Die ursprüngliche Herkunft darf nicht falsch dargestellt werden; veränderte Quellfassungen müssen als solche erkennbar sein, und der Lizenzhinweis muss bei der Weitergabe des Quellcodes erhalten bleiben.

Konzeption und Entwicklung: **Linus Terbeck**.
