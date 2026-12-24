# Daten, Quellen und Lizenzen

Zehn offene Datensätze, neun davon stehen auf daten.berlin.de.

| Datei | Quelle | Lizenz |
|---|---|---|
| `data/vornamen_2023.json` | [Liste der häufigen Vornamen 2023](https://daten.berlin.de/datensaetze/liste-der-h-ufigen-vornamen-2023), BerlinOnline GmbH auf Basis von Daten des Landesamts für Bürger- und Ordnungsangelegenheiten (LABO). Bereinigte Fassung `all_names.json` aus [github.com/berlin/haeufige-vornamen-berlin](https://github.com/berlin/haeufige-vornamen-berlin) | CC BY 3.0 DE |
| `data/badestellen.json` | [Liste der Badestellen](https://daten.berlin.de/datensaetze/liste-der-badestellen-opendata-1568631), CSV `https://data.lageso.de/baden/0_letzte/letzte.csv` | CC BY, Landesamt für Gesundheit und Soziales |
| `data/bezirke.geojson` | [ALKIS Berlin Bezirke](https://daten.berlin.de/datensaetze/alkis-berlin-bezirke-wfs-ced31d7d), als GeoJSON von der [ODIS](https://odis-berlin.de), vereinfacht (Toleranz 12 m) | dl-de/zero-2.0 |
| `data/ortsteile.geojson` | [ALKIS Berlin Ortsteile](https://daten.berlin.de/datensaetze/alkis-berlin-ortsteile-wfs-61bd3084), WFS gdi.berlin.de, vereinfacht (Toleranz 12 m) | dl-de/zero-2.0 |
| `data/mauer.geojson` | [Verlauf der Berliner Mauer, 1989](https://daten.berlin.de/datensaetze/verlauf-der-berliner-mauer-1989-wfs-3dcda64c), WFS gdi.berlin.de, alle Punkte | dl-de/zero-2.0 |
| `data/baeume.json` | [Baumbestand Berlin, Straßenbäume](https://daten.berlin.de/datensaetze/baumbestand-berlin-wfs-48ad3a23), WFS, zu Summen pro Gattung und Bezirk zusammengezählt | dl-de/zero-2.0 |
| `data/weihnachtsmaerkte.json` | [Berliner und Brandenburger Weihnachtsmärkte](https://daten.berlin.de/datensaetze/simple_search_wwwberlindesenwebservicemaerktefesteweihnachtsmaerkte) 2026, nur Berlin | CC BY, Senatsverwaltung für Wirtschaft, Energie und Betriebe |
| `data/gewaesser.geojson`, `data/gewaesser_namen.json` | [Gewässerkarte Berlin](https://daten.berlin.de/datensaetze/gewasserkarte-wms-e1bd384a). Die Seite nennt nur den WMS, die Flächen gibt es als WFS: `https://gdi.berlin.de/services/wfs/gewaesserkarte`, Ebene `e_gew_gewaesser_fl`. Karte nur Flächen ab 2 ha, vereinfacht (Toleranz 12 m) | dl-de/zero-2.0 |
| `data/ubahn.json`, `data/ubahnhoefe.csv`, `data/tram.json`, `data/tramhalte.csv` | [VBB-Fahrplandaten (GTFS)](https://daten.berlin.de/datensaetze/vbb-fahrplandaten-gtfs), gelesen aus den npm-Paketen [vbb-lines](https://github.com/derhuerst/vbb-lines) und [vbb-stations](https://github.com/derhuerst/vbb-stations), die daraus gebaut werden | CC BY, VBB Verkehrsverbund Berlin-Brandenburg GmbH |
| `data/osm_bezirke.json` | OpenStreetMap über die Overpass API (`amenity=nightclub`, `cuisine~kebab`), Punkte und Anzahl pro Bezirk | © OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright) |

Reinschauen geht ohne GIS-Programm im [WFS-Explorer der ODIS](https://wfsexplorer.odis-berlin.de/?wfs=https%3A%2F%2Fgdi.berlin.de%2Fservices%2Fwfs%2Falkis_bezirke).

## Zum Weiterverwenden

- **`data/ubahnhoefe.csv`**: alle 175 U-Bahnhöfe mit Linie, Reihenfolge, VBB-Nummer, Koordinaten, Ortsteil, Bezirk und früherer Seite der Mauer. So eine Liste habe ich fertig nirgends gefunden, darum steht sie hier als eigene Datei.
- **`data/tramhalte.csv`**: dasselbe für alle 408 Tram-Haltestellen in Berlin, eine Zeile pro Haltestelle.
- **`data/ortsteile.geojson`**: alle 97 Ortsteile als kleine Karte, 130 KB statt 1,8 MB, mit Bezirk und früherer Seite der Mauer. Zwischen Nachbarn gibt es keine Lücken.
- **[`datapackage.json`](datapackage.json)**: beschreibt alle 14 Daten-Dateien nach dem Standard von [Frictionless Data](https://specs.frictionlessdata.io/data-package/), mit Lizenz und Quelle, bei den beiden Listen auch jede Spalte. Damit laden zum Beispiel Python und R die Listen direkt mit den richtigen Typen.
- **CSV zu jeder Grafik:** Unter jeder der [12 Grafiken](https://paulrboi14-commits.github.io/kiez-tiefe/#grafiken) steht „Zahlen als CSV“.

| Datei | Aufbau |
|---|---|
| `vornamen_2023.json` | `names`: Name, dann Geschlecht (m, w, d), dann `[gesamt, davon Erstname, Anzahl pro Bezirk]` in der Reihenfolge von `bezirke` |
| `badestellen.json` | `name`, `bezirk`, `gewaesser`, `lat`, `lon` |
| `bezirke.geojson` | `name` |
| `ortsteile.geojson` | `name`, `bezirk`, `km` (Luftlinie von der Mitte des Ortsteils zum Alexanderplatz), `seite` (West oder Ost), `mauer` (lag an der Mauer) |
| `mauer.geojson` | 118 Linien: erst 115, die der Reihe nach einmal um West-Berlin herum führen, dann 3 einzelne |
| `baeume.json` | `total`, `gattung`, `bezirk`, dazu `ohne_gattung`, `ohne_bezirk` und das Datum des Abrufs |
| `weihnachtsmaerkte.json` | `name`, `bezirk_laut_daten`, `bezirk_laut_karte`, `von`, `bis`, `lat`, `lon` |
| `gewaesser_namen.json` | `name`, `ha`, `art` |
| `ubahn.json` | `linien`: Farbe und Halte in Fahrtreihenfolge, `bahnhoefe`: Linien, Koordinaten, Ortsteil, Bezirk, `km`, `seite` |
| `tram.json` | `halte`: Name, Linien, Koordinaten, Ortsteil, Bezirk, `seite`, dazu `strecken`: welche Halte nacheinander kommen (Stelle in der Liste) |
| `osm_bezirke.json` | `clubs` und `doener` pro Bezirk, `punkte` als `[lon, lat]` |

## Was die Skripte machen

- **Vornamen:** Alle Positionen (Erst-, Zweit-, Drittname) werden pro Name und Geschlecht zusammengezählt, berlinweit und pro Bezirk. Namen, die pro Bezirk nur einmal vorkommen (`rare_names`), zählen nur berlinweit. Die Grafik „Heißen die Kinder in Berlin alle gleich?“ nimmt nur den ersten Vornamen, damit jedes Kind einmal zählt.
- **Badestellen:** Name, Bezirk, Gewässer, Koordinaten.
- **Ortsteile und Bezirke:** Für die Karte vereinfacht: Punkte, die weniger als 12 m neben der Linie liegen, fallen weg. Nachbarn teilen sich dieselbe Grenze, darum gibt es keine Lücken. Gerechnet wird mit den genauen Grenzen, zum Beispiel, in welchem Ortsteil eine Haltestelle liegt und wo die Mitte eines Ortsteils ist.
- **Gewässer:** Die Fläche kommt aus dem genauen Umriss, bei gleichen Namen (Karpfenteich, Fauler See) zusammengezählt. Heißt ein Gewässer See, Teich, Pfuhl oder Becken, zählt es im Spiel als See, auch wenn es im Datensatz als Fließgewässer steht.
- **U-Bahn:** Zum Herunterladen gibt es nur den aktuellen Fahrplan, und dort fehlt gerade die U6 zwischen Kurt-Schumacher-Platz und Alt-Tegel (seit November 2022 gesperrt, laut BVG voraussichtlich bis 2027). Die npm-Pakete behalten auch alte Stände. Darum kommen Linien, Reihenfolge und Lage aus dem Stand vom August 2022, dem letzten mit dem ganzen Netz, und die Namen aus dem Stand vom Dezember 2026. Verbunden wird beides über die Stationsnummer. Die 5 gesperrten Bahnhöfe sind als `gesperrt` markiert.
- **Tram:** alle Halte in Berlin aus dem Stand vom März 2026, dem neuesten mit Linien. Bahnsteige derselben Haltestelle werden zusammengefasst, der Punkt auf der Karte liegt dazwischen.
- **West und Ost:** Keiner der Datensätze sagt, was früher West-Berlin war. Das Skript setzt 115 der 118 Mauerstücke zu einem Ring zusammen und schaut, ob ein Bahnhof, eine Haltestelle oder die Mitte eines Ortsteils darin liegt.

## Geprüft gegen andere Quellen

`python scripts/pruefe_daten.py` vergleicht die fertigen Dateien mit anderen Zahlen, die meisten kommen aus einer anderen Quelle. Stand 24.12.2026 stimmt alles:

| Im Spiel | Vergleich |
|---|---|
| 97 Ortsteile zusammen 891,1 km² | 891,1 km² laut [Amt für Statistik](https://www.statistik-berlin-brandenburg.de/presse/2026/132-flaechenerhebung-berlin-2025) |
| Jeder Ortsteil einzeln | 92 von 97 so groß wie im Feld `gdf` (Fläche) desselben Datensatzes. Bei den 5 anderen passt das Feld nicht zum Umriss, siehe unten |
| 175 U-Bahnhöfe, 9 Linien | 175 und 9 laut [BVG in Zahlen 2025](https://www.bvg.de/dam/jcr:b7825abf-7399-4ead-bdd1-5d315d94808a/BVG-in-Zahlen-2025.pdf) |
| 408 Tram-Haltestellen, 22 Linien der BVG | rund 414 und 22, dieselbe Quelle. Sie nennt 828 „Richtungshaltestellen“, also zwei pro Haltestelle |
| Reihenfolge der Halte auf 9 U-Bahn-Linien | gleich wie in OpenStreetMap, höchstens 111 m auseinander |
| Mauer 162 km | rund 155 km laut [berlin.de](https://www.berlin.de/sehenswuerdigkeiten/3561866-3558930-berliner-mauer.html) |
| Früheres West-Berlin 485,6 km² | [479,9 km²](https://en.wikipedia.org/wiki/West_Berlin) in den Grenzen von damals |
| West oder Ost | richtig bei allen Bahnhöfen, Haltestellen und Ortsteilen in den 10 Bezirken, die ganz auf einer Seite lagen |
| 434.765 Straßenbäume | nach Gattung und nach Bezirk gezählt dieselbe Summe |
| 39 Badestellen | alle liegen auf der Karte in dem Bezirk, der in der Liste steht |
| `datapackage.json` | Spalten, Werte und Schlüssel beider Listen passen zur Beschreibung, auch das Prüfprogramm [frictionless](https://framework.frictionlessdata.io) meldet keinen Fehler |

## Nachbauen

`python scripts/prepare_data.py` und danach `python scripts/prepare_extra.py` bauen aus `data/raw/` alle Dateien in `data/`. Nur `ausgaben.json` (die Runden) und `regeln.json` (Punktestufen, Slang, Quellen) sind von Hand geschrieben. Zuletzt nachgebaut am 24.12.2026: Die Dateien sind Zeichen für Zeichen gleich mit denen im Spiel.

Acht der zehn Datensätze lädt ein Skript neu:

| Skript | Lädt |
|---|---|
| `fetch_geoportal.py` | Ortsteile, Mauer, Gewässer und Straßenbäume vom Geoportal Berlin (`gdi.berlin.de`) |
| `fetch_lageso.py` | Badestellen vom LAGeSo |
| `fetch_odis.py` | Bezirke von der ODIS |
| `fetch_vbb.py` | U-Bahn und Tram, Fahrplandaten des VBB |
| `fetch_osm.py` | Clubs und Dönerläden aus OpenStreetMap |

- **Getestet am 24.12.2026:** Die ersten vier laufen, zusammen in rund einer Minute, und es kam dasselbe heraus wie beim ersten Abruf zehn Tage vorher, zum Beispiel wieder 434.765 Bäume. Der Server von OpenStreetMap hat die Verbindung an dem Tag jedes Mal abgebrochen. Clubs und Dönerläden sind darum noch vom ersten Abruf im Dezember 2026.
- **Von Hand:** Die Vornamen sind die Datei `all_names.json` für 2023 aus dem GitHub-Projekt von BerlinOnline, unverändert. Die Weihnachtsmärkte wurden am 14.12.2026 im Browser abgerufen, die Liste gilt nur für dieses Jahr.
- **Was hat sich geändert?** In `data/raw/` steht jede Form in einer eigenen Zeile. Nach einem neuen Abruf zeigt `git diff` darum genau, welcher Ortsteil oder See anders ist.

## Grenzen

- **Bahnhöfe auf der Bezirksgrenze:** Yorckstraße liegt 3 m und Frankfurter Allee 19 m neben der Grenze. Mit den Koordinaten aus OpenStreetMap kämen beide in den Nachbarbezirk. Hier zählt die Lage beim VBB.
- **Tram-Haltestellen:** Gezählt wird nach der Nummer beim VBB. An 19 Kreuzungen gibt es denselben Namen zweimal, weil dort zwei Haltestellen um die Ecke liegen. Zusammengelegt wären es 389, der Anteil im Osten bliebe bei 95 %. Drei Haltestellen an der Bernauer Straße liegen nur 11 bis 19 m neben dem Mauerverlauf. Die Straße gehörte zu West-Berlin, darum zählen sie dort.
- **Vornamen:** Namen, die 2023 nur einmal vergeben wurden, stehen nicht einzeln in den Daten.
- **OpenStreetMap:** Clubs und Dönerläden tragen Freiwillige ein. 680 Dönerläden sind drin, in Wahrheit sind es viel mehr.
- **Badestellen:** Der Dämeritzsee ist dem Gewässer „Großer Müggelsee“ zugeordnet. In der CSV des LAGeSo steht das genauso.
- **West und Ost:** Mit den heutigen Ortsteilen gerechnet, die Grenze von damals lief an ein paar Stellen anders.

## Für das Datenfeedback

- **Vornamen:** Die Zahlen pro Bezirk sind sehr ungleich: In `all_names.json` stehen für Tempelhof-Schöneberg 6.178 Vornamen, für Reinickendorf nur 251 (jeweils Namen, die im Bezirk mehr als einmal vorkommen). Auf der Datensatzseite steht nicht, ob der Bezirk der Geburt (also der Klinik) oder der Wohnbezirk zählt. Nur im README auf GitHub steht nebenbei „Geburtsbezirk“. Ein Satz auf der Datensatzseite würde helfen. Das Spiel nutzt darum nur die Zahlen für ganz Berlin.
- **Vornamen:** Schreibweisen desselben Namens werden getrennt gezählt (Mohammed, Muhammad …).
- **Ortsteile (ALKIS):** Das Feld `gdf` („Fläche (m2)“) passt bei 5 von 97 Ortsteilen nicht zum Umriss. Buch hat dort 631 m² statt 18,2 km², Blankenfelde 139 m² statt 13,3 km² und Buckow 1,6 statt 6,3 km²: Diese Ortsteile bestehen aus mehreren Teilen, und das Feld kennt nur einen davon. Zwischen Johannisthal (Feld 6,5 km², Umriss 7,0) und Niederschöneweide (Feld 3,5, Umriss 3,0) liegt ein halber Quadratkilometer mal auf der einen, mal auf der anderen Seite. Welche Grenze gilt, steht nirgends. Wer das Feld einfach addiert, dem fehlen 36 km² Berlin. `pruefe_daten.py` rechnet alle 97 nach.
- **Straßenbäume:** Neun Bäume haben ein Pflanzjahr, das nicht stimmen kann: 8, 13, 20, 32, 19911 und 19853333314434713336, dazu 1556, 1668 und 1681 bei Stämmen mit nur 1,10 bis 2,55 m Umfang. Das Feld `standalter` rechnet damit weiter, eine Linde in Alt-Biesdorf ist laut Daten −17.885 Jahre alt. Ein erlaubter Bereich für das Jahr würde das verhindern. Sehr alt heißt aber nicht falsch: Die Ulme von 1498 in Rahnsdorf (Umfang 4,86 m) ist [laut Bezirksamt](https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/naturschutz/artikel.1072822.php) wirklich über 520 Jahre alt. Alle elf Bäume mit einem Jahr vor 1700 oder in der Zukunft stehen mit Nummer in `data/raw/strassenbaeume.json`.
- **Straßenbäume:** 9.348 Bäume haben keine Gattung, 1.755 kein Pflanzjahr, 1.589 keinen Bezirk. Zwei Gattungen sind falsch geschrieben: „Hollunder“ (80 Bäume) und „Gelnholz“ statt Gelbholz (7). Im Spiel stehen sie richtig.
- **Weihnachtsmärkte:** „Weihnachtsmarkt am Schloss Charlottenburg“ steht unter Bezirk Spandau, liegt laut Koordinaten aber in Charlottenburg-Wilmersdorf. „Mexikoplatz“ hat den Bezirk „Zehlendorf“ (alter Bezirksname). Mehrere Termine stehen als freier Text in einem Feld, bei 5 Märkten fehlt das Enddatum.
- **Gewässerkarte:** 105 Seen, Teiche und Becken stehen nur als Fließgewässer drin, vom Großen Müggelsee bis zum Krautpfuhl (0,12 ha). Bei manchen fließt wirklich ein Fluss hindurch, aber wer nach Seen sucht, findet sie nicht. Der Sperlingsee besteht aus einer Fläche und einer übrig gebliebenen Linie, daran scheitern manche Programme. Die Datensatzseite nennt nur den WMS, dass es auch einen WFS gibt, muss man wissen.
- **VBB-Fahrplandaten:** Zum Herunterladen gibt es nur den aktuellen Stand, ältere nur auf Anfrage. Ist eine Strecke länger gesperrt wie die U6 nach Alt-Tegel, verschwinden ihre Bahnhöfe aus den Daten.
- **Es fehlt:** ein offener Datensatz zu Gewerbe (Clubs, Imbisse).
