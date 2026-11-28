# Zusammenspiel von Tracker und Erweiterung

## Datenweg

Im Tracker bestätigt der Benutzer einen Eintrag oder tatsächlichen Plakatwechsel. Erst **Speichern** beziehungsweise eingerichtetes automatisches Speichern schreibt den Stand in die HTML-Datei. F.R.A.N.K. liest ausschließlich diese gespeicherte Datei beim vollständigen Browserstart oder bei **Aktualisieren**. Es gibt keine Verbindung zum geöffneten Tracker-Fenster.

Ein tatsächlicher Plakatwechsel erzeugt `current.id` neu und archiviert den früheren Aushang mit tatsächlichem Wechseldatum. `Eintrag aktualisieren` behält diese ID. Der früh bereitgestellte Reader-Abschnitt enthält die aktuelle ID optional als `posterId`. Snooze wird anhand von Datenbestand, Schaukasten und Aushangkennung zugeordnet. Kartenreferenzen erscheinen nicht zusätzlich im Reader.

## Stabiler Vertrag

Die Header-Kennung bleibt `<meta name="poster-tracker-signature" content="poster-tracker">`. Sie enthält keine Programmversion. Das Reader-JSON liegt in `script#poster-tracker-reader[type="application/json"]`. Die Felder `datasetId`, `updatedAt`, `cases` und je Platz `id`, `number`, `name`, `areaId`, `areaName`, `title`, `expiresOn` bleiben in Bedeutung und Typ unverändert. `posterId` ist eine optionale Ergänzung. Höhere Programmversionen werden nicht abgewiesen. Bei späteren internen Umbauten muss dieser Abschnitt weiter erzeugt werden.

Alte Dateien ohne `posterId` sind lesbar. Für sie wird eine deterministische Ersatzkennung verwendet. Der neue Tracker erzeugt dieselbe Ersatzkennung bei Übernahme und behält sie bei Korrekturen; ein ausdrücklich bestätigter Wechsel erzeugt anschließend eine neue Kennung. Ein vollkommen identischer, in einer alten Programmversion ohne Aushangkennung erfasster Wechsel bleibt bis zur Übernahme in die neue Version technisch nicht unterscheidbar.

## Automatisierte Tests ausführen

Die Testanleitung steht in `TESTS.md`. Browser- und Dateischnittstellen werden dort durch Adapter simuliert. Die praktische Windows-/Browserabnahme bleibt eine separate Aufgabe.
