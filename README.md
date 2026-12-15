# Kiez-Tiefe

Ein tägliches Browser-Spiel aus Berliner Open Data. Beitrag zum Open-Data-Ideenwettbewerb Berlin 2026/27.

- **Nenne-Runden:** Nenne etwas, das in einem Datensatz steht. Je seltener die richtige Antwort, desto mehr Punkte.
- **Karten-Runden:** Klicke auf der Berlin-Karte, wo etwas liegt. Je näher, desto mehr Punkte.
- Nach jeder Runde zeigt eine **Insight-Karte**, was die Daten über Berlin sagen, mit Quelle.

Keine KI im Spiel, kein Server, kein Login. Alles läuft als statische Seite (z. B. GitHub Pages).

## Starten

Die Seite lädt JSON-Dateien per `fetch`, darum braucht sie einen kleinen Webserver:

```
python -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Daten neu aufbereiten

Rohdaten liegen in `data/raw/` (Quellen in `DATA.md`). Dann:

```
python scripts/prepare_data.py
```

Das schreibt `data/vornamen_2023.json`, `data/badestellen.json` und `data/bezirke.geojson`.

```
python scripts/fetch_osm.py      # optional: Clubs und Dönerläden pro Bezirk aus OpenStreetMap
python scripts/prepare_extra.py  # Ortsteile, Mauer, Bäume, Weihnachtsmärkte (+ OSM, falls vorhanden)
```

`fetch_osm.py` speichert `data/raw/osm_punkte.txt`. `prepare_extra.py` baut daraus und aus den Rohdaten auch `osm_bezirke.json`, `gewaesser.geojson`, `gewaesser_namen.json` und `ubahn.json`.

## Dateien

```
index.html               Bildschirme (Start, Archiv, Zwischenbild, Nenne, Karte, Insight, Ergebnis)
css/style.css            Aussehen, Übergänge, Handy-Layout
js/texte.js              ALLE Texte (Deutsch). Für Englisch: TEXTE.en ergänzen, SPRACHE umstellen
js/match.js              Antworten prüfen: normalisieren, Slang, Tippfehler (Levenshtein); zeigt die Korrektur an
js/map.js                Leaflet-Karte: Ortsteile, Gewässer, Bezirke, U-Bahn-Linien, Abstände
js/szene.js              Lofi-Pixel-Berlin im Hintergrund (480×270, Fernsehturm, U-Bahn, Wolken, Tageszeit)
js/game.js               Ablauf, Ausgabe des Tages, Archiv, Punkte, Insights, Teilen
data/ausgaben.json       12 handverlesene Ausgaben à 7 Runden
data/regeln.json         Quellen, Punktestufen, Slang-Liste
scripts/prepare_data.py  Vornamen, Badestellen, Bezirke -> data/
scripts/prepare_extra.py Ortsteile, Mauer, Bäume, Märkte, Gewässer, U-Bahn, OSM -> data/
scripts/fetch_osm.py     Clubs/Döner-Punkte von der Overpass API
```

## Tagesrunde und Archiv

Es gibt 12 feste Runden mit je 7 Fragen (`data/ausgaben.json`). Ab dem Startdatum ist jeden Tag die nächste dran, danach geht es wieder von vorn los. Alle Runden sind im Archiv spielbar, Direktlink: `#ausgabe-5`. Ergebnisse speichert der Browser lokal (`localStorage`).

## Punkte

- Nenne-Runde: `p = Anzahl der Antwort / Anzahl der häufigsten Antwort`, Stufen in `data/regeln.json` (10 bis 100 Punkte).
- Ortsteil: Abstand zum Alexanderplatz (weiter draußen = mehr Punkte). Gewässer: kleiner = mehr Punkte.
- U-Bahnhof: Umsteigebahnhof 10, Endstation 15, sonst nach Abstand zum Alexanderplatz.
- Karte: Punkt `100 · e^(−d/2)`, Fläche 100 wenn drin, sonst `90 · e^(−d/1,5)`, Mauer `100 · e^(−d/1,2)`.
- Bezirks-Ranking: Platz 1 = 100, Platz 2 = 60, Platz 3 = 30, sonst 10. Maximal 700 Punkte pro Runde.

## Neue Ausgabe oder Frage

1. Neue Ausgabe in `data/ausgaben.json` eintragen (7 Runden, `art` wie in den anderen Ausgaben).
2. Für eine neue `art`: Text in `js/texte.js`, Antwortliste bzw. Ziel in `js/game.js` (`baueRunde`).
3. Slang/Spitznamen in `data/regeln.json` unter `slang` ergänzen.

## Lizenz

Code: MIT (siehe `LICENSE`). Daten: siehe `DATA.md`.

## Aussehen

Retro, aber modern: Pixel-Schrift (Pixelify Sans) nur im Logo, Überschriften und Zahlen in Space Grotesk, sonst DM Sans (beide Google Fonts, SIL Open Font License). Keine Bilddateien: Die Karte zeichnet nur Vektorformen, das Pixel-Berlin im Hintergrund wird per Canvas gezeichnet. Bei „Bewegung reduzieren“ steht es still.

## KI-Nutzung

Code und Texte wurden mit Hilfe von Claude (Anthropic) entworfen. Alle Zahlen kommen aus den Datensätzen in `DATA.md` und werden von den Skripten berechnet, nicht von einer KI. Wir haben die Ergebnisse stichprobenartig gegen die Originaldaten geprüft.
