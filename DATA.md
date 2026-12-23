# Daten, Quellen und Lizenzen

| Datei | Quelle | Lizenz |
|---|---|---|
| `data/vornamen_2023.json` | [Liste der häufigen Vornamen 2023](https://daten.berlin.de/datensaetze/liste-der-h-ufigen-vornamen-2023), BerlinOnline GmbH auf Basis von Daten des Landesamts für Bürger- und Ordnungsangelegenheiten (LABO). Bereinigte Fassung `all_names.json` aus [github.com/berlin/haeufige-vornamen-berlin](https://github.com/berlin/haeufige-vornamen-berlin) | CC BY 3.0 DE |
| `data/badestellen.json` | [Liste der Badestellen](https://daten.berlin.de/datensaetze/liste-der-badestellen-opendata-1568631), CSV `https://data.lageso.de/baden/0_letzte/letzte.csv` | CC BY, Landesamt für Gesundheit und Soziales |
| `data/bezirke.geojson` | Bezirksgrenzen aus den Ortsteil-Geometrien des Amts für Statistik Berlin-Brandenburg, zusammengefasst in [github.com/m-hoerz/berlin-shapes](https://github.com/m-hoerz/berlin-shapes) | CC BY 3.0 DE |
| `data/ortsteile.geojson` | [ALKIS Berlin Ortsteile](https://daten.berlin.de/datensaetze/alkis-berlin-ortsteile-wfs-61bd3084), WFS gdi.berlin.de, vereinfacht (Toleranz ca. 90 m) | dl-de/zero-2.0 |
| `data/mauer.geojson` | [Verlauf der Berliner Mauer, 1989](https://daten.berlin.de/datensaetze/verlauf-der-berliner-mauer-1989-wfs-3dcda64c), WFS gdi.berlin.de, vereinfacht | dl-de/zero-2.0 |
| `data/baeume.json` | [Baumbestand Berlin, Straßenbäume](https://daten.berlin.de/datensaetze/baumbestand-berlin-wfs-48ad3a23), WFS, zu Summen pro Gattung und Bezirk zusammengezählt | dl-de/zero-2.0 |
| `data/weihnachtsmaerkte.json` | [Berliner und Brandenburger Weihnachtsmärkte](https://daten.berlin.de/datensaetze/simple_search_wwwberlindesenwebservicemaerktefesteweihnachtsmaerkte) 2026, nur Berlin | CC BY, Senatsverwaltung für Wirtschaft, Energie und Betriebe |
| `data/gewaesser.geojson`, `data/gewaesser_namen.json` | Gewässerkarte Berlin (`gewaesserkarte:e_gew_gewaesser_fl`), WFS gdi.berlin.de; Karte nur Flächen > 2 ha, vereinfacht | dl-de/zero-2.0 |
| `data/osm_bezirke.json` | OpenStreetMap über die Overpass API (`amenity=nightclub`, `cuisine~kebab`), gezählt pro Bezirk | © OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright) |
| `data/ubahn.json` | OpenStreetMap, U-Bahn-Linien U1–U9 (`route=subway`) mit Halten; Bezirk per Punkt-im-Polygon. Die 5 Halte der U6 von Scharnweberstraße bis Alt-Tegel aus den [VBB-Fahrplandaten (GTFS)](https://daten.berlin.de/datensaetze/vbb-fahrplandaten-gtfs), Rohdatei `data/raw/vbb_u6_nord.json` | © OpenStreetMap-Mitwirkende, ODbL; VBB: CC BY, VBB Verkehrsverbund Berlin-Brandenburg GmbH |

## Was das Skript macht

- **Vornamen:** Alle Positionen (Erst-, Zweit-, Drittname) werden pro Name und Geschlecht zusammengezählt, berlinweit und pro Bezirk. Namen, die pro Bezirk nur einmal vorkommen (`rare_names`), zählen nur berlinweit.
- **Badestellen:** Name, Bezirk, Gewässer, Koordinaten.
- **Bezirke:** Koordinaten auf 4 Nachkommastellen gerundet (ca. 10 m), damit die Datei klein bleibt.

## Grenzen und Nachbauen

- **Nachbauen:** `python scripts/prepare_data.py` und danach `python scripts/prepare_extra.py` bauen aus `data/raw/` alle Dateien in `data/`. Nur `ausgaben.json` (die Runden) und `regeln.json` (Punktestufen, Slang) sind von Hand geschrieben. Am 21.12.2026 nachgebaut und verglichen: Alle neu gebauten Dateien sind inhaltlich gleich mit denen im Spiel.
- **Was kein Skript lädt:** Die Rohdaten aus den WFS-Diensten (Ortsteile, Mauer, Gewässer, Straßenbäume), die Weihnachtsmärkte und die U-Bahn-Halte aus OpenStreetMap wurden einmal im Browser abgerufen und dabei schon verkleinert: Linien und Flächen als „Encoded Polyline“, Straßenbäume nur als Summen pro Gattung und Bezirk (Abruf 14.12.2026). Für eine neue Fassung muss man diese Abrufe wiederholen. Clubs und Dönerläden lädt `scripts/fetch_osm.py` neu.
- **Badestellen:** Die Datei wurde aus der LAGeSo-CSV ausgelesen, der Auszug liegt in `data/raw/badestellen_extract.json`. Wer sie neu bauen will, legt die aktuelle CSV als `data/raw/badestellen.csv` ab und startet `scripts/prepare_data.py`. Das Skript nimmt dann die CSV statt des Auszugs. Im Auszug ist der Dämeritzsee dem Gewässer „Großer Müggelsee“ zugeordnet. In der CSV des LAGeSo steht das genauso.
- **U-Bahn:** Linien und Reihenfolge der Halte kommen aus OpenStreetMap. Die U6 ist seit November 2022 zwischen Kurt-Schumacher-Platz und Alt-Tegel wegen Bauarbeiten gesperrt (laut BVG bis voraussichtlich 2027), darum endet sie in OSM am Kurt-Schumacher-Platz. Die 5 Bahnhöfe dahinter gibt es weiter: Sie kommen aus den VBB-Fahrplandaten und sind in `ubahn.json` als `gesperrt` markiert. Zusammen 175 Bahnhöfe, so viele nennt auch die BVG. In der Endstation-Frage zählen Alt-Tegel und Kurt-Schumacher-Platz.

## Für das Datenfeedback

- Die Zahlen pro Bezirk sind sehr ungleich: In `all_names.json` stehen für Tempelhof-Schöneberg 6.178 Vornamen, für Reinickendorf nur 251 (jeweils Namen, die im Bezirk mehr als einmal vorkommen). Die Beschreibung sagt nicht, ob ein Kind im Bezirk der Geburt (also der Klinik) oder im Wohnbezirk gezählt wird. Die Zahlen sehen nach dem Geburtsort aus. Ein Satz dazu in der Beschreibung würde helfen. Das Spiel nutzt darum nur die Zahlen für ganz Berlin.
- Schreibweisen desselben Namens werden getrennt gezählt (Mohammed, Muhammad …).
- Straßenbäume: Der älteste Baum hat das Pflanzjahr 1556 (Robinie, Wulkower Straße, Marzahn-Hellersdorf). Robinien kamen erst um 1600 nach Europa, das ist sehr wahrscheinlich ein Eingabefehler.
- Straßenbäume: 9.348 Bäume ohne Gattung, 1.589 ohne Bezirk.
- Weihnachtsmärkte: „Weihnachtsmarkt am Schloss Charlottenburg“ steht unter Bezirk Spandau, liegt laut Koordinaten aber in Charlottenburg-Wilmersdorf. „Mexikoplatz“ hat den Bezirk „Zehlendorf“ (alter Bezirksname). Mehrere Termine stehen als freier Text in einem Feld.
- Gewässerkarte: Der Große Müggelsee ist als Fließgewässer eingeordnet (er gehört zur Spree), eine Frage nach Seen muss das extra abfangen.
- OpenStreetMap: Nur 680 Dönerläden sind eingetragen, in Wahrheit sind es viel mehr. Ein offizieller Gewerbe-Datensatz fehlt.
- Treptow-Köpenick hat als einziger Bezirk keinen U-Bahnhof (kein Datenfehler, aber eine schöne Frage).
