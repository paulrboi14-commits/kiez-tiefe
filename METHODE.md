# Methode

Wissenschacht ist ein Einzelbeitrag von Paul.

## Was das Spiel macht

Wissenschacht ist ein Quiz im Browser: 12 Runden mit je 7 Fragen zu Berlin. Jede Antwort wird gegen einen offenen Datensatz geprüft, und die Punkte kommen aus den Daten selbst. Ein seltener Vorname gibt mehr Punkte als ein häufiger, ein Klick nah am richtigen Ort mehr als einer weit weg. Mit den Punkten bohrt ein Schacht immer tiefer unter Berlin. Nach jeder Runde zeigt eine Karte oder Grafik, was dieselben Daten über Berlin sagen, mit einem Satz dazu, was sie nicht zeigen.

Die Idee, dass seltene Antworten mehr Punkte geben, kommt vom Wortspiel Krillion. Neu sind hier die Berliner Daten, die Karten- und Malfragen und der Schacht.

## Daten

Alle Quellen mit Link und Lizenz stehen in `DATA.md`. Die Rohdaten liegen in `data/raw/`, die Skripte in `scripts/` machen daraus die kleinen JSON-Dateien in `data/`, die das Spiel lädt:

- **Zählen:** Vornamen 2023 pro Name, Straßenbäume pro Gattung und Bezirk, U-Bahnhöfe pro Bezirk und Ortsteil und Tram-Haltestellen pro Bezirk (VBB), Clubs und Dönerläden pro Bezirk (OpenStreetMap), Weihnachtsmärkte pro Bezirk.
- **Geometrie:** Welcher Halt in welchem Ortsteil liegt, wie groß ein See ist und wie weit ein Ortsteil vom Alexanderplatz weg ist, rechnen die Skripte mit den genauen Umrissen aus. Nur für die Karte im Spiel werden Ortsteile, Bezirke und Gewässer vereinfacht, höchstens 12 m daneben, damit die Seite schnell lädt.
- **Verbinden:** Die Mauer-Karte nach Runde 1 steckt in keinem einzelnen Datensatz. Sie legt drei übereinander: den Verlauf der Mauer 1989, U-Bahn und Tram aus den VBB-Fahrplandaten und die Ortsteile. Ein Halt zählt als West, wenn er innerhalb des Rings liegt, den die Mauer um West-Berlin gezogen hat. Auch die Karten-Antworten verbinden Datensätze: Bei einem Ortsteil zählt das Spiel, welche Haltestellen in seinen Grenzen liegen, bei einem Bahnhof misst es den Abstand zur Mauer.
- **Punkte:** Seltenheit, Abstand oder Fläche, die Formeln stehen im `README.md`. Es gibt keine Punkte nach Gefühl und keine Daten von anderen Spielern.

Die Fehler und Lücken, die beim Bauen in den Daten aufgefallen sind, stehen in `DATA.md` unter „Für das Datenfeedback“.

## Werkzeuge

- HTML, CSS und JavaScript ohne Framework, kein Server, kein Login
- Leaflet 1.9.4 für die Karte, ohne Kartenkacheln
- Python-Skripte zum Laden, Aufbereiten und Prüfen der Daten, ohne extra Pakete
- Playwright für automatische Tests im Browser (`tests/`), axe-core und Lighthouse für die Barriere-Prüfung

## KI-Nutzung

**Tool:** Claude von Anthropic, über claude.ai.

**Wofür:** Claude hat den größten Teil des Codes geschrieben, die Skripte zur Datenaufbereitung, Entwürfe der Texte und die im Code gezeichnete Pixelgrafik. Die Antworten im Spiel prüft keine KI: Alles läuft fest über die Datensätze.

**Was ich (Paul) selbst gemacht habe:**

- Spielidee und Richtung: ein Krillion-artiges Spiel für Berlin, auch für Jüngere, mit Fragen, die jeder versteht, statt seltener Statistik
- Auswahl der Fragen, zum Beispiel welche in Runde 1 kommen
- Die Entscheidung, nach jeder Runde eine Grafik „Was sagt das über Berlin?“ zu zeigen, statt noch mehr Fragen einzubauen
- Die Punkte-Regeln, nach eigenem Testen: kein Punkt für die Mitte eines Ortsteils (die kann niemand kennen), mindestens 5 Punkte für jeden Kartentipp, faire Punkte pro U-Bahn-Linie, keine Vorschläge beim Tippen (das hat die Antworten verraten), weniger Autokorrektur bei Namen, Korrektur erst nach Enter und mit zweitem Enter bestätigen, Bezirks-Fragen nach Abstand zur richtigen Zahl statt nach Platz (Spandau mit 7 U-Bahnhöfen gab vorher nur 10 Punkte), der richtige Bezirk gibt 85 statt 100 (sonst bringt ein Klick auf Mitte mehr als ein seltener Name), beim Grenzen-Malen zählt die ungefähre Lage mehr als die genaue Form
- Gestaltung: Pixel-Look, kein Emoji, Schacht mit Schichten, Sounds, Intro, kurze Anleitung zum Durchklicken statt Animation, eigene Antwort mit Platz in der Auflösung
- Das Graffiti auf der gezeichneten U-Bahn ist von mir: selbst gemalt, fotografiert und als Pixel-Bild eingesetzt

**Wie geprüft wurde:**

Von mir selbst:

- Die Runden selbst durchgespielt und Fehler gemeldet, die dann behoben wurden

Automatisch, von Claude eingerichtet:

- **Daten gegen andere Quellen (24.12.2026):** `scripts/pruefe_daten.py` vergleicht die Daten im Spiel mit Zahlen aus anderen Quellen. Die Fläche aller Ortsteile kommt auf 891,1 km², genau wie beim Amt für Statistik. Dabei fiel auf, dass in den amtlichen Daten bei 5 Ortsteilen das Feld mit der Fläche nicht zum Umriss passt. Die Reihenfolge der Halte ist auf allen 9 U-Bahn-Linien beim VBB und in OpenStreetMap gleich. West und Ost stimmen für alle Bahnhöfe und Haltestellen in den Bezirken, die ganz auf einer Seite der Mauer lagen. Die ganze Liste steht in `DATA.md`.
- **Faktencheck (22.12.2026):** Claude hat alle Zahlen in den Texten und Grafiken gegen die Rohdaten nachgerechnet und die Fakten zu den Schichten im Schacht mit Quellen abgeglichen. Dabei wurden unter anderem die U6 (Alt-Tegel) und einige zu starke Sätze korrigiert. Die Zahlen in den Grafiken rechnet das Spiel selbst aus den Daten.
- **Test wie eine strenge Jury (24.12.2026):** In meinem Auftrag hat Claude alle Runden gespielt, das Spiel nach den fünf Kriterien bewertet und daraus verbessert: Karten statt Balken nach den Runden, U-Bahn und Tram zusammen auf der Mauer-Karte, jeder Club und jeder U-Bahnhof als Punkt nach den Bezirks-Fragen, Karten-Antworten mit Zahlen aus den Daten, auf dem Handy die Erklärung gleich im Bild, eine neue Reihenfolge in Runde 1, zu jeder Grafik ein „Warum?“ oder „Und heute?“ mit Quelle, amtliche Quellen für Bezirke und U-Bahn, fairere Punkte bei Bäumen und Badeseen, „Ohne Zeitdruck spielen“.
- **Tests im Browser:** Einer spielt alle 12 Runden durch und meldet Fehler. Ein zweiter prüft 44 Randfälle: Zeit läuft ab, Doppelklick auf „Weiter“, HTML als Antwort, Link eines Freundes. Dabei sind mehrere Fehler aufgefallen und behoben worden, zum Beispiel hat ein Doppeltipp eine Frage übersprungen. Beide laufen in Chrome, Firefox und WebKit, dem Motor von Safari. Daten-Prüfung und Tests starten bei jedem neuen Stand auf GitHub von selbst.
- **Barrieren:** axe-core auf neun Bildschirmen, hell und dunkel, am Laptop und am Handy: 0 Verstöße. Dabei fiel auf, dass die Zahl im Zeitbalken im dunklen Look kaum zu lesen war, das ist behoben. Lighthouse: Barrierefreiheit, Best Practices und SEO je 100.
- **Nachbauen:** Die Skripte in `scripts/` laden acht der zehn Datensätze neu und machen aus `data/raw/` genau die Dateien, die das Spiel lädt. Am 24.12.2026 neu geladen: Es kam dasselbe heraus wie beim ersten Mal, nur der Server von OpenStreetMap war nicht erreichbar.
- **Code und Ladezeit:** Prüfung mit ESLint und html-validate, Leistung in Lighthouse 93 bis 94 (Handy, lokal, komprimiert wie auf GitHub Pages). Das Malen der Pixel-Bilder wurde dafür beschleunigt, die Bilder sind Pixel für Pixel gleich geblieben.

## Woher die Erklärungen kommen

Die Zahlen in den Grafiken kommen aus den Datensätzen. Die Sätze unter „Warum?“ und „Und heute?“ und die Vergleiche kommen von hier:

- Tram fast nur im Osten, West-Berlin hat sein Netz in den 1960ern stillgelegt: [Fragen zur Teilung Berlins](https://www.berlin.de/politische-bildung/publikationen/broschueren/bab_lzpb_fragen_zur_teilung_berlins_iii_screen.pdf), Berliner Landeszentrale für politische Bildung. Die letzte West-Tram fuhr am 2. Oktober 1967: [entwicklungsstadt.de](https://www.entwicklungsstadt.de/die-letzte-fahrt-1967-wie-west-berlin-seine-strassenbahn-verlor/)
- 1995 fuhr die Tram zum ersten Mal wieder in den Westteil, zum Louise-Schroeder-Platz: [150 Jahre Straßenbahn](https://www.berlin.de/aktuell/ausgaben/2015/dezember/berliner-ereignisse/150-jahre-strassenbahn-404916.php), berlin.de
- Tempo: U-Bahn 30,1 km/h, Tram 17,1 km/h, jeweils mit Halten: [BVG in Zahlen 2025](https://www.bvg.de/dam/jcr:b7825abf-7399-4ead-bdd1-5d315d94808a/BVG-in-Zahlen-2025.pdf)
- Wo die Leute wohnten: 1989 rund 2,13 Millionen in [West-Berlin](https://en.wikipedia.org/wiki/West_Berlin) und 1,28 Millionen in [Ost-Berlin](https://en.wikipedia.org/wiki/East_Berlin), also etwa 6 von 10 im Westen
- U7 zwischen 1963 und 1984: [U7 (Berlin U-Bahn)](https://en.wikipedia.org/wiki/U7_(Berlin_U-Bahn))
- Straßenbäume, 440.000 bis Ende 2027 und bis 2040 im Schnitt alle 15 Meter einer: [§ 6 Berliner Klimaanpassungsgesetz](https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/gvbl/g25330542.pdf) vom 7. November 2025
- „Immer weniger Gattungen, Arten und Sorten“ halten an der Straße durch: [Antwort des Senats 19/24465](https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/SchrAnfr/S19-24465.pdf) vom 8. Dezember 2025
- Vornamen früher nach Paten, Heiligen und Herrschern, seit den 1960er-Jahren freier: [planet-wissen.de](https://www.planet-wissen.de/gesellschaft/kommunikation/namen/namen-wandel-entstehung-100.html)
- Pfuhle aus der Eiszeit: „eiszeitliches Toteisloch“ beim [Kalte-Grund-Pfuhl und Lolopfuhl](https://berlin.de/ba-neukoelln/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/natur-und-artenschutz/begruendung-kalte-grundpfuhl_2024-10-10.pdf), Bezirksamt Neukölln. Wie so ein Loch entsteht: [Nordkurier](https://www.nordkurier.de/panorama/soelle-2385459)
- Regen und Abwasser in denselben Rohren, Überlauf bei Starkregen, neue Speicher: [Berliner Wasserbetriebe](https://bwb.de/de/assets/downloads/Regen-auf-den-richtigen-Wegen.pdf) und [Antwort des Senats 19/26424](https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/SchrAnfr/S19-26424.pdf) vom 8. Juli 2026
- Badeverbot in der Spree 2026: [Pressemitteilung der Senatsverwaltung](https://www.berlin.de/sen/uvk/presse/pressemitteilungen/2026/pressemitteilung.1672248.php) und [Antwort des Senats 19/26759](https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/SchrAnfr/S19-26759.pdf) vom 12. August 2026
- U5 zwischen Tierpark und Hönow als „einzige realisierte U-Bahnstrecke der ehemaligen DDR“: [Landesdenkmalamt Berlin](https://www.berlin.de/landesdenkmalamt/aktivitaeten/kurzmeldungen/2023/u5-denkmal-1383756.php)
- Kurze Weihnachtsmärkte: Namen und Dauer stehen in der Liste selbst. Auch [visitBerlin](https://www.visitberlin.de/de/blog/weihnachtsmarkt-tipps-fuer-den-zweiten-advent) schreibt, dass viele Märkte nur an einem Wochenende stattfinden, und nennt zum Beispiel einen Heimatverein als Veranstalter
- Berliner Mauerweg, 160 km: [berlin.de](https://www.berlin.de/tourismus/touren/mauerweg/)
- Groß-Berlin 1920, von 65,72 auf 878,1 km²: [berlin.de](https://www.berlin.de/geschichte/8481401-3689745-gross-berlin-gesetz.html)
- Erste Techno-Clubs in Ost-Berlin wenige Monate nach dem Mauerfall: [Goethe-Institut](https://www.goethe.de/ins/cz/de/kul/mag/20656781.html). Kulturerbe seit 2024: [Kultusministerkonferenz](https://www.kmk.org/aktuelles/pressearchiv/mitteilung/sechs-neuzugaenge-auf-deutschlands-liste-des-immateriellen-kulturerbes.html)
- Entfernung zum Flughafen BER: Luftlinie vom Alexanderplatz zum Terminal, 18,7 km, selbst gerechnet

Die Sätze zu den Schichten im Schacht:

- Rohrpost, in Ost-Berlin bis 1976: [Rohrpost in Berlin](https://en.wikipedia.org/wiki/Rohrpost_in_Berlin)
- Kanalisation ab 1873, James Hobrecht: [Tagesspiegel](https://www.tagesspiegel.de/berlin/berliner-wirtschaft/bau-der-berliner-kanalisation-ab-1873-dufte-idee-mit-den-abwasserrohren-10221172.html)
- U-Bahn seit 1902: [Berlin U-Bahn](https://en.wikipedia.org/wiki/Berlin_U-Bahn). Geisterbahnhöfe: [Stiftung Berliner Mauer](https://www.stiftung-berliner-mauer.de/en/node/1756). Bunker mit Führungen: [visitBerlin](https://www.visitberlin.de/de/berliner-unterwelten-museum)
- Grundwasser im Urstromtal höchstens wenige Meter tief, etwa 3 Grad mehr pro 100 Meter: [Umweltatlas, Grundwassertemperatur](https://www.berlin.de/umweltatlas/_assets/wasser/grundwassertemperatur/de-texte/k214_2024.pdf). Rosa Rohre halten Baugruben trocken: [Berliner Zeitung](https://www.berliner-zeitung.de/article/das-geheimnis-der-rosa-rohre-in-berlin-10020512)
- Schichten der Eiszeit meist 20 bis 100 Meter dick, Rupelton meist 150 bis 200 Meter tief und rund 80 Meter dick, darunter Salzwasser: [Umweltatlas, Geologische Skizze](https://www.berlin.de/umweltatlas/_assets/boden/geologische-skizze/de-texte/k117.pdf)
- Mammut aus Neukölln: [Museum für Naturkunde](https://www.museumfuernaturkunde.berlin/en/woolly-mammoth-berlin-neukolln). Braunkohle: [LMBV](https://www.lmbv.de/glossareintrag/entstehung-der-braunkohle/?print=pdf). Haizähne aus Rupelton: [steinkern.de](https://www.steinkern.de/fossilien-aller-zeitalter/tertiaer-und-juenger/451-die-praeparation-eines-haizahns-carcharias-acutissimus.html)

## Grenzen

- OpenStreetMap ist unvollständig: Es sind nur rund 680 Dönerläden eingetragen. Die Erklärung im Spiel sagt das dazu.
- Vornamen, die 2023 nur einmal vergeben wurden, stehen aus Datenschutzgründen nicht einzeln in den Daten. Darum gibt der seltenste Name höchstens 85 Punkte.
- Die Mauer-Karte zeigt, wo U-Bahn und Tram halten, nicht, wie gut man irgendwo mit Bus und Bahn wegkommt. S-Bahn und Bus zählt sie nicht.
- Die U6 fährt gerade nur bis Kurt-Schumacher-Platz. Die 5 gesperrten Bahnhöfe bis Alt-Tegel zählen mit, weil es sie weiter gibt.
