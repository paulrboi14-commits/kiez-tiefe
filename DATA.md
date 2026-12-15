# Daten, Quellen und Lizenzen

| Datei | Quelle | Lizenz |
|---|---|---|
| `data/vornamen_2023.json` | [Liste der häufigen Vornamen 2023](https://daten.berlin.de/datensaetze/liste-der-h-ufigen-vornamen-2023), Standesämter Berlin. Bereinigte Fassung `all_names.json` aus [github.com/berlin/haeufige-vornamen-berlin](https://github.com/berlin/haeufige-vornamen-berlin) | CC BY |
| `data/badestellen.json` | [Liste der Badestellen](https://daten.berlin.de/datensaetze/liste-der-badestellen-opendata-1568631), CSV `https://data.lageso.de/baden/0_letzte/letzte.csv` | CC BY, Landesamt für Gesundheit und Soziales |
| `data/bezirke.geojson` | Bezirksgrenzen aus den Ortsteil-Geometrien des Amts für Statistik Berlin-Brandenburg, zusammengefasst in [github.com/m-hoerz/berlin-shapes](https://github.com/m-hoerz/berlin-shapes) | CC BY 3.0 DE |
| `data/ortsteile.geojson` | [ALKIS Berlin Ortsteile](https://daten.berlin.de/datensaetze/alkis-berlin-ortsteile-wfs-61bd3084), WFS gdi.berlin.de, vereinfacht (Toleranz ca. 90 m) | dl-de/zero-2.0 |
| `data/mauer.geojson` | [Verlauf der Berliner Mauer, 1989](https://daten.berlin.de/datensaetze/verlauf-der-berliner-mauer-1989-wfs-3dcda64c), WFS gdi.berlin.de, vereinfacht | dl-de/zero-2.0 |
| `data/baeume.json` | [Baumbestand Berlin, Straßenbäume](https://daten.berlin.de/datensaetze/baumbestand-berlin-wfs-48ad3a23), WFS, zu Summen pro Gattung und Bezirk zusammengezählt | dl-de/zero-2.0 |
| `data/weihnachtsmaerkte.json` | [Berliner und Brandenburger Weihnachtsmärkte](https://daten.berlin.de/datensaetze/simple_search_wwwberlindesenwebservicemaerktefesteweihnachtsmaerkte) 2026, nur Berlin | CC BY |
| `data/gewaesser.geojson`, `data/gewaesser_namen.json` | Gewässerkarte Berlin (`gewaesserkarte:e_gew_gewaesser_fl`), WFS gdi.berlin.de; Karte nur Flächen > 2 ha, vereinfacht | dl-de/zero-2.0 |
| `data/osm_bezirke.json` | OpenStreetMap über die Overpass API (`amenity=nightclub`, `cuisine~kebab`), gezählt pro Bezirk | © OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright) |
| `data/ubahn.json` | OpenStreetMap, U-Bahn-Linien U1–U9 (`route=subway`) mit Halten; Bezirk per Punkt-im-Polygon | © OpenStreetMap-Mitwirkende, ODbL |

## Was das Skript macht

- **Vornamen:** Alle Positionen (Erst-, Zweit-, Drittname) werden pro Name und Geschlecht zusammengezählt, berlinweit und pro Bezirk. Namen, die pro Bezirk nur einmal vorkommen (`rare_names`), zählen nur berlinweit.
- **Badestellen:** Name, Bezirk, Gewässer, Koordinaten.
- **Bezirke:** Koordinaten auf 4 Nachkommastellen gerundet (ca. 10 m), damit die Datei klein bleibt.

## Noch zu prüfen (Prototyp-Stand 14.12.2026)

- `data/badestellen.json` stammt im Prototyp aus einem automatischen Auszug der LAGeSo-CSV (`data/raw/badestellen_extract.json`), nicht aus der CSV selbst. Bitte die CSV herunterladen, als `data/raw/badestellen.csv` speichern und das Skript neu laufen lassen. Auffällig: Dämeritzsee ist dort dem Gewässer „Großer Müggelsee“ zugeordnet.
- Einwohner (LOR) und Fahrraddiebstahl sind noch nicht eingebaut.
- U-Bahn kommt aus OSM, nicht aus den offiziellen VBB-GTFS-Daten. Später gegen GTFS prüfen.

## Für das Datenfeedback

- Rund 12.000 Vornamen, die 2023 nur einmal vergeben wurden, stehen nur als Summe in den Daten.
- Die Zahlen pro Bezirk sind sehr ungleich: Der häufigste Mädchenname in Marzahn-Hellersdorf kommt auf 10 Kinder, berlinweit auf 330.
- Schreibweisen desselben Namens werden getrennt gezählt (Mohammed, Muhammad …).
- Straßenbäume: Der älteste Baum hat das Pflanzjahr 1556 (Robinie, Wulkower Straße, Marzahn-Hellersdorf). Robinien kamen erst um 1600 nach Europa, das ist sehr wahrscheinlich ein Eingabefehler.
- Straßenbäume: 9.348 Bäume ohne Gattung, 1.589 ohne Bezirk.
- Weihnachtsmärkte: „Weihnachtsmarkt am Schloss Charlottenburg“ steht unter Bezirk Spandau, liegt laut Koordinaten aber in Charlottenburg-Wilmersdorf. „Mexikoplatz“ hat den Bezirk „Zehlendorf“ (alter Bezirksname). Mehrere Termine stehen als freier Text in einem Feld.
- Gewässerkarte: Der Große Müggelsee ist als Fließgewässer eingeordnet (er gehört zur Spree), eine Frage nach Seen muss das extra abfangen.
- OpenStreetMap: Die U6-Linie endet in OSM bei Kurt-Schumacher-Platz, die 5 nördlichen Halte bis Alt-Tegel fehlen in der Relation.
- OpenStreetMap: Nur 680 Dönerläden sind eingetragen, in Wahrheit sind es viel mehr. Ein offizieller Gewerbe-Datensatz fehlt.
- Treptow-Köpenick hat als einziger Bezirk keinen U-Bahnhof (kein Datenfehler, aber eine schöne Frage).
