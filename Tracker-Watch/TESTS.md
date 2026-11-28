# Automatisierte Tests ausführen

Voraussetzung ist Node.js mit integriertem Testläufer. Für den vollständigen Lauf muss `POSTER_TRACKER_HTML` auf die aktuelle Tracker-HTML zeigen. Die Bedienung des Trackers und der Erweiterung benötigt Node.js nicht.

## Linux oder macOS

Im Erweiterungsordner:

```sh
POSTER_TRACKER_HTML="/vollstaendiger/Pfad/FRANK-Tracker.html" TZ=Europe/Berlin node --test --test-reporter=tap tests/*.test.mjs
```

## Windows PowerShell

Im Erweiterungsordner:

```powershell
$env:POSTER_TRACKER_HTML = "C:\vollstaendiger\Pfad\FRANK-Tracker.html"
$env:TZ = "Europe/Berlin"
node --test --test-reporter=tap tests/*.test.mjs
```

## Einordnung

Ohne HTML-Pfad werden die entsprechenden Tracker- und Integrationstests übersprungen. Das ist kein vollständiger Gesamtlauf.

Die Tests führen den Programmcode mit Browser-/Dateiadaptern beziehungsweise in einer Node-VM mit DOM-Adapter aus. Sie ersetzen keine praktische Prüfung in installiertem Chrome/Edge unter Windows. Eine echte Dateifreigabe, native Benachrichtigungszustellung, Darstellung, Barrierefreiheit und Druckausgabe müssen in der jeweiligen Umgebung geprüft werden.

Die Testergebnisse werden beim Ausführen im Terminal angezeigt. Ausführliche interne Prüfberichte und gespeicherte Laufprotokolle sind nicht Teil der öffentlichen Pakete.
