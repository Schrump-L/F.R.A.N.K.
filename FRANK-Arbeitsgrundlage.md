# F.R.A.N.K. Arbeitsgrundlage

Stand: 28. November 2026. Diese Fassung beschreibt die umgesetzte Überarbeitung beider Programme. Der ergänzende Prüfbericht unterscheidet automatisierte Prüfungen von noch offenen Tests auf Windows-Rechnern.

## Zweck und gemeinsame Gestaltung

F.R.A.N.K. unterstützt die einfache Verwaltung physischer Plakataushänge: Wo hängt welches Plakat, und ab wann soll es nicht mehr hängen? Die gemeinsame Arbeitsdatei enthält Pläne, Schaukästen, aktuelle Aushänge und deren Historie. Die Browsererweiterung liest diese Datei und verwaltet ausschließlich persönliche Erinnerungen.

Die verwendete Langform lautet **Fristenbasiertes Ressourcen- und Aushangmanagement mit Nachverfolgung und Koordination**. „Watcher“ bleibt ein interner Arbeitsbegriff. Beide Oberflächen verwenden das vorhandene Kalender-Auge-Logo mit dunkelblauen Konturen und orangefarbener Iris. Die Grundgestaltung orientiert sich an Windows 10: Segoe UI/Systemschrift, flache Flächen, rechteckige Bedienelemente, zurückhaltende blaue Aktionen und großzügige Abstände. Die Herkunft steht ausschließlich als Kommentar im Code: **Konzeption und Entwicklung: Linus Terbeck**.

| Eigenschaft | Tracker | Browsererweiterung |
|---|---|---|
| Zweck | Pläne, Aushänge und Wechsel pflegen | Persönlich an Fristen erinnern |
| Format | Eine eigenständige lokale HTML-Datei | Manifest-V3-Erweiterung für Chrome/Edge |
| Darstellung | Dauerhaft hell | Hell/dunkel nach Browser-Farbschema |
| Hauptfläche | Gebäudeplan und zwei gemeinsame Listen | Breite Tabelle mit aktuellen Aushängen |
| Speicherung | Bestätigte Änderungen in gewählter HTML-Datei | Einstellungen und letzter gültiger Stand im Browserprofil |
| Dateizugriff | Lesen und ausdrücklich eingerichtetes Speichern | Ausschließlich lesend |

## Daten und Identitäten

- Ein Schaukasten ist genau **ein Aushangplatz für ein Plakat**. Ein physischer Kasten mit drei Rahmen wird als drei Schaukästen angelegt.
- Jeder Platz hat eine eindeutige Schaukasten-ID und maximal einen aktuellen Aushang. Gleiche Standortnamen, Titel und Pin-Positionen sind zulässig.
- Jeder tatsächliche Aushang hat zusätzlich eine unsichtbare eigene Kennung. Eine Korrektur behält sie; ein ausdrücklich bestätigter Plakatwechsel erzeugt eine neue. Auch gleiche Titel und Fristen können daher verschiedene Aushänge bezeichnen.
- Gültige Altdaten bleiben aktiv. Fehlende Aushangkennungen werden deterministisch aus ihren vorhandenen Informationen abgeleitet; ein erneuter Import erzeugt keine neuen Vorgänge.
- Die Datenbestands-ID bleibt beim Weiterbearbeiten und Import erhalten. Schaukästen werden anhand ihrer IDs zugeordnet, nicht anhand ihrer Namen oder Koordinaten.
- „Nicht mehr aushängen ab“ ist eine **Frist**, kein tatsächliches Wechseldatum. Ein vergangenes Datum archiviert keinen Aushang.
- Eine Historie entsteht durch den ausdrücklich dokumentierten tatsächlichen Wechsel. Ähnliche historische Einträge werden nicht automatisch gelöscht oder vereinigt.

## Tracker Oberfläche und Bearbeitung

Der Kopf zeigt Logo, Name, Langform und eine dezente Hilfe. Darunter stehen die Reiter **Karte**, die Gebäudebereiche und **+** für einen neuen Bereich. Ein Rechtsklick auf einen Reiternamen öffnet „Plan und Namen bearbeiten“. Dieser Zugang funktioniert auch über die Kontextmenütaste beziehungsweise Umschalt + F10. Die vorhandene Hilfe erklärt dies.

Am Plan bleiben Zoomsteuerung, „Gebäudeplan drucken“ und „Pins setzen / Pins fixieren“. Es gibt hier keine Vorwarnzeit-Einstellung, keinen Datei-Button und keinen dauerhaften „Plan & Name“-Button. Die obere Zoomgrenze ist entfernt; Plus, Mausrad und Zwei-Finger-Zoom können über 600 % hinaus vergrößern. „100 %“ passt den vollständigen Plan wieder ein. Hochgeladene Bilder werden mit ihrer ursprünglichen Auflösung eingebettet. Technische Grenzen des Browsers bleiben bestehen.

Pins öffnen einen kleinen am Plan verankerten Editor. Er enthält Schaukastenname, Plakattitel, die optionale Frist und bei vorhandenem Aushang das tatsächliche Wechseldatum. Die Aktionen bleiben getrennt:

- **Eintrag speichern / Eintrag aktualisieren** bestätigt den ersten Eintrag oder eine Korrektur.
- **Abbrechen** verwirft den unbestätigten Entwurf.
- **Plakat gewechselt** archiviert den bisherigen Aushang mit tatsächlichem Wechseldatum und übernimmt das neue Plakat mit neuer Kennung. Die Aktion steht unter den Bearbeitungsaktionen.

Bleibt bei einem Wechsel eine vorhandene Frist unverändert, erscheint der besprochene Hinweis. Man kann sie bewusst übernehmen oder zur Bearbeitung zurückkehren. Das bloße Tippen wird nicht als Wechsel gespeichert. Ein zukünftiges tatsächliches Wechseldatum wird abgewiesen. Für einen vorübergehend leeren Platz kann „leer“ ohne Frist verwendet werden; der Titel hat keine versteckte Sonderlogik.

Unter dem Plan stehen Terminliste und Schaukastentabelle. Beide greifen auf denselben Datenbestand über alle Bereiche zu. Kleine Pfeile wechseln den gemeinsamen Bereichsfilter. „Alte Aushänge anzeigen“ blendet historische Einträge hinzu; die Ausgangsansicht zeigt nur aktuelle Aushänge. Vergangene, noch aktive Fristen bleiben sichtbar. Statusfarben werden durch Text ergänzt.

Die Fußzeile enthält **Speichern** als Hauptaktion, **Speicheroptionen**, **Historie exportieren**, den Speicherstatus und **Automatisch speichern**. Der Tracker verschickt selbst keine Benachrichtigungen. Seine bereits vorhandene interne Vorlaufangabe bleibt zur Erhaltung gültiger Altbestände und ihrer visuellen Einstufung erhalten; sie ist nicht mehr als einstellbare Erinnerungsfunktion sichtbar.

## Übersichtskarte

„Karte“ hat ein eigenes Bild, beispielsweise einen Stadtplan, Lageplan oder Gesamtgebäudeplan. Sie besitzt keine eigenen Schaukasten-Datensätze. Im Setzmodus wählt man auf einer freien Stelle einen bereits vorhandenen Schaukasten aus und platziert dessen Referenz. Ein Platz ist auf dieser Übersicht höchstens einmal referenziert.

Die Kartenposition ist unabhängig von der Position im Gebäudeplan. Inhalte, Fristen und Historie gehören weiterhin dem ursprünglichen Schaukasten. Ein Klick auf die Kartenmarkierung öffnet gemäß der ausdrücklichen Entscheidung das Menü **Hier bearbeiten** / **Im Gebäudeplan öffnen**. Im Setzmodus lässt sich die Markierung außerdem von der Karte entfernen. Dies löscht weder Schaukasten noch Historie. Die Erweiterung zählt ausschließlich die ursprünglichen Aushänge, niemals die Kartenreferenzen.

Die A4-Druckfunktion gibt den vollständigen ausgewählten Plan mit nummerierten Pins aus, unabhängig vom Bildschirmzoom. Sie funktioniert auch für die Karte mit ihren Referenzen.

## Speichern Import und Programmaktualisierung

Die HTML-Einzeldatei ist die bewusst gewählte gemeinsame Arbeitsdatei. In unterstützten Chromium-Browsern kann eine feste Speicherdatei verbunden werden. Automatisch speichern betrifft ausschließlich bestätigte Änderungen. Ein zusätzlicher Download ist nur eine bewusst gewählte Sicherung oder der Rückfallweg bei fehlender direkter Speicherfunktion.

Die Speicheroptionen bündeln Speicherziel, Öffnen, Datenimport aus einer älteren Programmversion und Sicherungskopie. Die bestehende Konfliktprüfung vor dem Schreiben bleibt erhalten. Es gibt keine Live-Zusammenführung gleichzeitiger Änderungen. Änderungen anderer Personen werden durch erneutes Öffnen übernommen.

Ein Datenimport wird zunächst vollständig validiert und ersetzt den bisherigen Bestand erst nach Bestätigung. Er führt keine Bestände zusammen. Doppelte Schaukasten-IDs und mehrere gleichzeitig aktive Plakate pro Platz werden mit Nummer/ID und vorhandenen Titeln erklärt. Widersprüche brechen den Import ohne Datenänderung ab. Gleiche Titel oder Orte sind keine Duplikatmerkmale. Historische Fristen allein beweisen keine zeitliche Überschneidung. Das bestehende Modell enthält keine vollständigen tatsächlichen Belegungsintervalle; fehlende Zeitangaben werden nicht ergänzt oder als bekannt behandelt. Es entstehen weder Reservierungsverwaltung noch zusätzliche Datumsfelder.

## Stabile Erkennung und Lesen durch die Erweiterung

Möglichst früh im HTML-Kopf steht unverändert:

```html
<meta name="poster-tracker-signature" content="poster-tracker">
```

Diese Kennung ist versionsfrei und bleibt beim Speichern erhalten. Der Dateiname und eine zukünftige Programmversionsnummer werden nicht zur Erkennung verwendet. Das frühe JSON-Leseformat `poster-tracker-reader` bleibt von internen Programmdaten getrennt:

- `datasetId`, `updatedAt`, `cases`
- je Platz `id`, `number`, `name`, `areaId`, `areaName`, `title`, `expiresOn`
- ergänzend optional `posterId` für die Kennung des aktuellen Aushangs

Die bisherigen Felder und ihre Bedeutung bleiben lesbar. `expiresOn` ist `YYYY-MM-DD` oder leer. `posterId` wird bei neuen gespeicherten Dateien mitgegeben; alte Dateien sind ohne dieses Feld lesbar. Höhere Programmversionen werden nicht abgewiesen. Bei einem späteren internen Umbau muss dieser Leseabschnitt weiter bereitgestellt werden. Die Erweiterung führt die importierte HTML-Datei nicht aus.

## Erweiterung Oberfläche und persönliche Einstellungen

Ein Klick auf das Icon oder eine Browsermeldung öffnet beziehungsweise fokussiert ein eigenes, vergrößerbares Fenster, anfänglich etwa **1170 × 900 Pixel**. Das kleine Action-Popup ist ersetzt. Dafür werden keine zusätzlichen Manifest-Berechtigungen angefordert.

Oben stehen Logo, Name, Langform und „Aktualisieren“. Die Tabelle zeigt **Frist | Plakat | Bereich / Plan | Schaukasten | Erinnerung**. Lange Texte werden umgebrochen. Darunter stehen der letzte erfolgreiche Abgleich, einklappbare Erinnerungen und die verbundene Datei. Einstellungen exportieren/einlesen sind dezent ganz unten platziert.

Die Erweiterung verwendet 16-Pixel-Grundtext, 18-Pixel-Schaltflächen, mindestens 44 Pixel hohe Bedienflächen und mindestens 14-Pixel-Hilfstext. Tastaturfokus, Beschriftungen und Datums-/Statusangaben ergänzen Farben. Dies ersetzt keine praktische Barrierefreiheitsprüfung.

Persönliche Warnzeitpunkte stehen als Zeilen mit Tageszahl und Farbauswahl zur Verfügung. Ausgangseinstellung: **eine Warnstufe 3 Tage vorher**, dazu **Ab Stichtag erinnern** aktiviert. Weitere Stufen lassen sich hinzufügen und entfernen. Doppelte Tageswerte sind ungültig. Änderungen werden mit „Erinnerungen übernehmen“ bestätigt. Die globale Checkbox für Benachrichtigungen wirkt unmittelbar.

Bei mehreren passenden Stufen erhält die Tabellenzeile die Farbe der **kürzesten erreichten Vorfrist**. Ab dem Stichtag gilt die Fälligkeitsfarbe. Individuelle Farben betreffen ausschließlich die Tabelle. Native Browsermeldungen bleiben neutral. Hell/dunkel folgt auch bei geöffnetem Fenster per CSS dem vom Browser gemeldeten Farbschema.

## Erinnerung Snooze Badge und Abgleich

Eine Warnstufe wird beim nächsten bestehenden Prüfanlass nach ihrer Fälligkeit nachgeholt. Pro Aushang wird nur die zuletzt erreichte aktivierte Stufe gemeldet; übersprungene ältere Stufen werden mit abgegolten. Alle neu auszugebenden Hinweise werden in einer neutralen Sammelmeldung zusammengefasst. Bereits gemeldete Stufen wiederholen sich nicht bei jedem Start. Auch bei deaktivierter Stichtagsoption geht eine bislang verpasste Vorwarnung durch einen inzwischen vergangenen Stichtag nicht verloren.

Eine Pause gilt persönlich für **einen tatsächlichen Aushang**. Sie kann auch im Voraus gesetzt werden. Zur Wahl stehen morgen, in drei Tagen, in einer Woche oder ein benutzerdefiniertes Enddatum. Die Zeile zeigt „Pausiert bis …“. Die Pause kann geändert oder vorzeitig mit „Fortsetzen“ beendet werden. Ab dem Enddatum ist beim nächsten Prüfen die zuletzt relevante Warnung einmal wieder möglich. Ein neuer Aushang beendet seine alte Pause nach dem nächsten erfolgreichen Abgleich, auch bei gleichem Titel und gleicher Frist.

Pausierte Aushänge bleiben in Tabelle und Badge enthalten. Das Badge zählt jeden relevanten Aushang einmal: nur bevorstehend orange, mindestens einer fällig/überfällig rot. Null entfernt den Zähler. Bereits gesendete Hinweise zählen weiter. Globale Deaktivierung unterdrückt Browsermeldungen, Synchronisierungshinweis und Badge; die Übersicht und der Startabgleich bleiben verfügbar.

Die Quelldatei wird beim vollständigen Browserstart und auf manuelle Aktualisierung eingelesen. Die vorhandene lokale Tagesprüfung bewertet ausschließlich den Cache. Es gibt keine neue Dateiüberwachung, kein Polling und keine zusätzlichen periodischen Dateiabfragen. Ein langsamer Abgleich blockiert nicht die Übersicht; der bestehende Abbruch nach acht Sekunden bleibt bestehen.

Bei nicht erreichbarer oder fehlerhafter Quelle bleibt der letzte gültige Stand aktiv. Ein misslungener Zugriff wird nicht als leerer Bestand interpretiert. Nach 14 Tagen ohne erfolgreichen Abgleich gibt es einmal je Ausfallphase „Synchronisierung überfällig“. Ein erfolgreicher Abgleich setzt diese Phase zurück.

Die Datei wird einmal im normalen Dateidialog gewählt. Lesefreigaben werden gespeichert, soweit der Browser dies erlaubt. Fehlende Berechtigungen werden ausschließlich nach einem ausdrücklichen Klick erneut angefragt. Die manuelle Pfadvariante bleibt als Alternative bestehen. Vollständige Pfade sind über einen nativen Dateihandle technisch nicht auslesbar. Bei einem anderen Datenbestand unter demselben automatisch eingelesenen Pfad bleibt der bisherige Cache bestehen, bis die Datei bewusst neu übernommen wird.

## Einstellungen als lesbare TXT und Sicherheit

Exportiert werden Warnzeitpunkte, Farben, Stichtagsoption und globaler Benachrichtigungszustand als verständlich beschriftete TXT-Zeilen. Aushänge, Pläne, Historie, persönliche Pausen, Gesendet-Merker und Dateiberechtigungen gehören nicht hinein.

Ein manuell hinterlegter vollständiger Pfad kann optional mitgegeben werden; die Option ist zunächst aus. Bei der Dateiauswahl per Handle gibt der Browser keinen vollständigen Pfad heraus. Beim Import wird eine enthaltene Pfadangabe nur nach ausdrücklicher Auswahl übernommen; standardmäßig bleibt die eigene Quelle bestehen. Bei gewählter neuer Quelle müssen auch deren Daten gültig lesbar sein, bevor Einstellungen und Quelle gemeinsam übernommen werden.

Die Erweiterung hat keine Web-Hostfreigaben, keine Content-Scripts, kein Office-/Kalender-API, keinen Server und keine Telemetrie. Der einzige Fetch ist eine geprüfte `file:`-Adresse; die bevorzugte Dateiauswahl verwendet einen lesenden Handle. TXT und Tracker-Inhalte werden als Daten validiert, nicht als Code ausgeführt. Die bestehende CSP und die Berechtigungen `storage`, `alarms`, `notifications` sowie optional `file:///*` bleiben bestehen.

## Übergabe und noch offene praktische Abnahme

Die Auslieferung enthält den leeren Tracker, die entpackbare Erweiterung, Handbuch, Kurzanleitung, Arbeitsgrundlage, Quellcode und Prüfbericht mit reproduzierbaren Tests. Der interne Ordnername `Tracker-Watch` bleibt für Updates bestehender entpackter Installationen bestehen; die sichtbare Bezeichnung ist F.R.A.N.K.

100 automatisierte Tests sind erfolgreich. Geprüft wurden unter anderem reale Speicherfunktionen mit Dateiadaptern, danach das Einlesen derselben gespeicherten HTML durch die Erweiterung, historische Daten, Kennungen, Karte, Mehrfachwarnungen, Snooze, Badge, Cachefehler und TXT-Import. Nicht durchgeführt: tatsächliche Installation und vollständiger Neustart von Chrome/Edge unter Windows, dauerhafte native Dateifreigaben, echte Netzlaufwerke/OneDrive, native Meldungszustellung, praktische Darkmode-/Layout-/Druckabnahme und Screenreader-/Vergrößerungsprüfung. Es gibt keine behauptete Virenprüfung oder IT-Freigabe. GitHub-Veröffentlichung und signierte Store-/Unternehmensverteilung sind nicht durchgeführt.
