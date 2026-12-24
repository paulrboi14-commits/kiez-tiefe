# Wissenschacht

Ein Berlin-Quiz aus zehn offenen Datensätzen. Beitrag von Paul zum Open-Data-Ideenwettbewerb Berlin 2026/27.

**[Spielen](https://paulrboi14-commits.github.io/kiez-tiefe/)** · **[Berlin in 12 Grafiken](https://paulrboi14-commits.github.io/kiez-tiefe/#grafiken)** · [Daten](DATA.md) · [Methode](METHODE.md)

| Raten | Verstehen |
|---|---|
| ![Frage: Nenne einen Berliner Ortsteil, möglichst weit draußen](docs/spiel.png) | ![Karte: 128 von 175 U-Bahnhöfen liegen im früheren West-Berlin, 387 von 408 Tram-Haltestellen im früheren Osten](docs/mauer.png) |

- **12 Runden mit je 7 Fragen.** Runde 1 („Der Einstieg“) kommt immer zuerst, die anderen stehen unter „Alle Runden“.
- **Nenne-Fragen:** Nenne etwas, das in einem Datensatz steht, zum Beispiel einen Vornamen oder einen U-Bahnhof. Je seltener die richtige Antwort, desto mehr Punkte.
- **Karten-Fragen:** Tippe auf die Karte oder male nach, etwa die Spree oder die Grenze eines Ortsteils. Je näher dran, desto mehr Punkte.
- **Der Datensatz steht unter jeder Frage**, mit Link. Nach der Antwort zeigt das Spiel, was in den Daten steht: die besten drei, die eigene Antwort mit ihrem Platz und die letzte. Bei Bezirks-Fragen kommt jeder Eintrag als Punkt auf die Karte, zum Beispiel alle 138 Clubs, bei Ortsteil-Fragen jeder U-Bahnhof und jede Tram-Haltestelle.
- **Was sagt das über Berlin?** Nach jeder Runde kommt eine Karte oder Grafik aus denselben Daten. Runde 1 legt U-Bahn und Tram auf den Verlauf der Mauer: 128 von 175 U-Bahnhöfen liegen im früheren West-Berlin, 387 von 408 Tram-Haltestellen im früheren Osten. Darunter steht, warum das so ist und was die Daten nicht zeigen, und die Zahlen gibt es als CSV.
- **Der Schacht:** Die Punkte bohren immer tiefer unter Berlin, durch Kanalisation, U-Bahn und Bunker bis zum Rupelton und weiter.
- **Teilen wie bei Wordle:** Der Link enthält die eigenen Punkte. Wer ihn öffnet, spielt dieselbe Runde und sieht am Ende den Vergleich.

Kein Server, kein Login, keine KI im Spiel und keine fremden Server beim Spielen. Ergebnisse speichert nur der eigene Browser (`localStorage`). Das Projekt hieß am Anfang Kiez-Tiefe, darum heißt das Repository noch so.

## Starten

Die Seite lädt JSON-Dateien per `fetch`, darum braucht sie einen kleinen Webserver:

```
python -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Testen

```
python scripts/pruefe_daten.py     # Daten gegen Statistikamt, BVG, berlin.de und OpenStreetMap
cd tests
npm install
npx playwright install chromium
npm test                           # Spiel im Browser

npx playwright install firefox webkit
TEST_BROWSER=firefox npm test      # dasselbe in Firefox, mit webkit im Motor von Safari
```

`alle-runden.mjs` spielt alle 12 Runden durch, nur mit der Tastatur, und meldet JavaScript-Fehler und Lücken in den Erklärungen. `randfaelle.mjs` prüft 44 Dinge, die schiefgehen können: Die Zeit läuft ab, ein Doppelklick auf „Weiter“, HTML als Antwort, der Link eines Freundes, Tippfehler, die Bezirks-Punkte, ein See auf die Frage nach einem Fluss, die Grafik zu jeder Runde, „Ohne Zeitdruck“, ob die Karte auf fünf Bildschirmgrößen über der Knopfleiste endet, ob sie nach der Antwort jeden Eintrag zeigt, ob man die Erklärung auf dem Handy ohne Scrollen liest und ob beim Laden etwas springt.

`npm run alle-runden` oder `npm run randfaelle` startet nur einen der beiden. `RUNDEN=1,5 npm run alle-runden` spielt nur diese Runden, `SICHTBAR=1` zeigt das Browser-Fenster.

Bei jedem Pull Request und jedem neuen Stand läuft das alles auf GitHub von selbst, in Chrome, Firefox und dem Motor von Safari ([pruefen.yml](.github/workflows/pruefen.yml)). Dazu werden alle Daten aus den Rohdaten neu gebaut, und dabei darf sich nichts ändern.

## Daten neu aufbereiten

Quellen, Lizenzen, Prüfung und gefundene Datenfehler stehen in [DATA.md](DATA.md). Rohdaten liegen in `data/raw/`.

```
python scripts/fetch_geoportal.py  # optional neu laden: Ortsteile, Mauer, Gewässer, Straßenbäume
python scripts/fetch_lageso.py     # optional neu laden: Badestellen
python scripts/fetch_odis.py       # optional neu laden: Bezirke
python scripts/fetch_vbb.py        # optional neu laden: U-Bahn und Tram
python scripts/fetch_osm.py        # optional neu laden: Clubs und Dönerläden
python scripts/prepare_data.py     # Vornamen, Badestellen, Bezirke
python scripts/prepare_extra.py    # Ortsteile, Mauer, Bäume, Märkte, Gewässer, U-Bahn, Tram
python scripts/pruefe_daten.py     # stimmt alles?
```

Die Skripte brauchen nur Python, keine Pakete. Sie bauen aus `data/raw/` genau die Dateien, die das Spiel lädt.

## Für eine andere Stadt

Am Spiel hängt wenig, das nur zu Berlin passt. Für eine andere Stadt:

1. **Daten:** die Dateien in `data/` im selben Aufbau anlegen (Tabelle in [DATA.md](DATA.md)). Ortsteile, Bezirke und Vornamen hat fast jede Stadt. Fragen zu Daten, die es nicht gibt, lässt man in Schritt 2 weg.
2. **Runden:** `data/ausgaben.json` neu schreiben. Eine Frage ist eine Zeile, zum Beispiel `{"art": "name", "b": "T"}` oder `{"art": "bahnhof_finden", "name": "Hermannplatz"}`.
3. **Quellen und Spitznamen:** `data/regeln.json`. Von dort kommt der Datensatz unter jeder Frage.
4. **Texte:** alle in `js/texte.js`. Eine zweite Sprache wäre dort ein zweiter Block.
5. **Mitte der Stadt:** `ALEX` in `js/einsicht.js` und `scripts/prepare_extra.py`, dazu die Kilometer pro Grad `KX` und `KY` in `js/map.js`, `js/einsicht.js` und `scripts/prepare_data.py`.

## Neue Runde oder Frage

1. Neue Runde in `data/ausgaben.json` eintragen (7 Fragen, `art` wie in den anderen Runden).
2. Für eine neue `art`: Text in `js/texte.js`, Antwortliste oder Ziel in `js/game.js` (`baueRunde`).
3. Slang und Spitznamen in `data/regeln.json` unter `slang` ergänzen.
4. Grafik zur Runde in `js/einsicht.js` (`PRO_RUNDE` und `ARTEN`).

## Dateien

```
index.html               Alle Bildschirme
css/style.css            Aussehen, Hell/Dunkel, Handy-Layout
css/schriften.css        Schriften aus fonts/ (kein Google Fonts)
js/texte.js              ALLE Texte (Deutsch). Für Englisch: TEXTE.en ergänzen
js/game.js               Ablauf, Runden, Punkte, Erklärungen, Teilen
js/match.js              Antworten prüfen: Schreibweisen, Slang, Tippfehler (Korrektur erst nach Enter, zweites Enter gibt ab)
js/map.js                Leaflet-Karte: Ortsteile, Gewässer, Bezirke, Abstände, Malen, Tastatur
js/einsicht.js           „Was sagt das über Berlin?“ und „Berlin in 12 Grafiken“: Karten und Grafiken, aus den Daten gerechnet
js/schacht.js            Der Schacht unter Berlin: Pixel-Welt, Bohrer, Vollbild, Schichten
js/ton.js                Alle Sounds, im Browser erzeugt (keine Audiodateien)
js/intro.js              Intro beim Öffnen: Pixel-Berlin mit Hochbahn, 100er-Bus und Späti, dann bohrt ein Bohrturm bis zur Startseite
js/szene.js              Pixel-Berlin im Hintergrund (Fernsehturm, U-Bahn, Wolken, Tageszeit)
js/ubahn.js              Die U-Bahn mit Pauls Graffiti-Piece als Pixel-Bild
js/skizzen.js            Handgezeichnete Skizze zu jeder Frage
data/ausgaben.json       Die 12 Runden mit je 7 Fragen
data/regeln.json         Quellen, Punktestufen, Slang-Liste
data/ubahnhoefe.csv      Alle U-Bahnhöfe als Tabelle zum Weiterverwenden
data/tramhalte.csv       Alle Tram-Haltestellen als Tabelle zum Weiterverwenden
datapackage.json         Beschreibt alle Daten-Dateien für andere Programme (Standard von Frictionless Data)
scripts/                 Daten laden, aufbereiten und prüfen (Python)
tests/                   Automatische Tests (Playwright)
vendor/leaflet/          Leaflet 1.9.4
fonts/                   Jersey 10 (Logo), Pixelify Sans, Space Grotesk, DM Sans
img/                     Graffiti-Piece für die U-Bahn, Vorschaubild für geteilte Links
docs/                    Bilder für dieses README
```

## Punkte

Pro Frage höchstens 100, pro Runde höchstens 700. 95 bis 100 Punkte sollen selten sein.

- **Nenne-Fragen:** Anteil der Antwort an der häufigsten Antwort, Stufen in `data/regeln.json` (10 bis 100). Namen erreichen höchstens 85, weil Namen, die nur einmal vergeben wurden, nicht einzeln in den Daten stehen. Die seltensten Namen der Liste (zweimal vergeben) geben immer 85, auch bei Buchstaben mit kurzer Liste.
- **Bäume:** wie oben, aber 100 nur für Gattungen, von denen weniger als 10 an Berlins Straßen stehen. Das sind 24 von 89.
- **Badeseen:** Je weniger Badestellen, desto mehr. Seen mit nur einer Badestelle geben 60, mehr geht nicht, weil das gut die Hälfte ist.
- **Ortsteil:** Abstand zum Alexanderplatz, weiter draußen gibt mehr. **Gewässer:** kleiner gibt mehr. Was See, Teich, Pfuhl oder Becken heißt, zählt als See, alles andere so, wie es im Datensatz steht.
- **U-Bahnhof einer Linie:** Umsteigebahnhof 10, Endstation 15, sonst Abstand zum Alexanderplatz im Verhältnis zum weitesten Bahnhof der Linie (ab 97 % = 100, ab 85 % = 85, ab 65 % = 60, sonst 30). So kann jede Linie 100 geben.
- **Endstation:** Abstand zum Alexanderplatz im Verhältnis zur weitesten Endstation (Hönow): ab 97 % = 100, ab 85 % = 85, ab 65 % = 60, ab 40 % = 30, sonst 15. Kurt-Schumacher-Platz zählt mit, solange die U6 dort wegen Bauarbeiten endet.
- **Punkt finden** (Bahnhof, Badestelle, Markt): `100 · e^(−d/2)`, d in km. **Mauer:** `100 · e^(−d/1,2)`.
- **Fläche antippen** (Ortsteil, See): drin = 100, sonst `55 · e^(−d/1,5)`.
- **Fluss malen:** `100 · e^(−(d/3)^1,5)`, d = mittlerer Abstand zwischen gemalter Linie und Fluss.
- **Grenze malen** (leere Karte): `100 · e^(−((d − 0,05)/s)^1,5)` mit `s = 0,3 · √Fläche in km²`. Grob an der richtigen Stelle mit schiefer Form gibt um 65, ein gleich großer Kreis am richtigen Ort um 80, 95+ nur fast nachgezeichnet.
- **Bezirks-Ranking:** Zählt, wie nah die Zahl des getippten Bezirks an der richtigen liegt: `85 × (1 − Abstand / Spannweite)`, mindestens 5. Der richtige Bezirk gibt 85, nicht 100, weil ein Klick auf den naheliegenden Bezirk (Döner: Mitte) nicht mehr bringen soll als ein seltener Name. Beispiele: Döner, Friedrichshain-Kreuzberg 61; „kein U-Bahnhof“, Spandau (7 Bahnhöfe) 71, Mitte (43) 5. Gleiche Zahl, gleiche Punkte.
- **Schätzen:** je näher am echten Wert, desto mehr.
- Jeder Kartentipp gibt mindestens 5 Punkte.

## Barrierefreiheit

- Alles geht mit der Tastatur. Auf der Karte: Pfeiltasten verschieben, Plus und Minus zoomen, Enter setzt den Punkt im Fadenkreuz. Beim Malen setzt die Leertaste Punkte, Enter schließt die Linie ab. Für Bezirks-Fragen gibt es zusätzlich eine Auswahlliste.
- „Ohne Zeitdruck spielen“ auf der Startseite schaltet alle Zeitbalken ab.
- Karten und Grafiken haben eine Beschreibung für Screenreader und eine CSV mit allen Zahlen. Bedeutung hängt nie nur an der Farbe: Ein U-Bahnhof ist ein Kreis, eine Tram-Haltestelle ein Quadrat.
- Kontrast mindestens 4,5 : 1 für Text. axe-core findet 0 Verstöße auf neun Bildschirmen (Start, „Alle Runden“, „Berlin in 12 Grafiken“, Fragen, Auflösungen, Ergebnis), hell und dunkel, am Laptop und am Handy (24.12.2026). Lighthouse: Barrierefreiheit 100.
- „Bewegung reduzieren“ im System schaltet Animationen, Vollbild und Wackeln ab.
- Hell- und Dunkel-Modus, Ton abschaltbar.

## Ladezeit

Keine Frameworks, keine fremden Server, Schriften und Leaflet liegen im Projekt. Beim Öffnen steht sofort der Name da, bis Skripte und Daten geladen sind, und danach springt nichts mehr. Die Pixel-Bilder (Stadt, Intro, Schacht) werden beim Start im Browser gemalt, die Farbverläufe dabei direkt in den Bildspeicher statt mit einem Zeichenbefehl pro Pixel. Die Erde für den Schacht entsteht Schicht für Schicht mit kleinen Pausen, damit ein langsames Handy beim Start nicht hakt. Lighthouse (Handy, lokal, komprimiert wie auf GitHub Pages, fünf Messungen am 24.12.2026): Leistung 94 bis 97, Total Blocking Time 140 bis 260 ms, je nach Rechner.

## Methode und KI

Wie ich vorgegangen bin, wofür ich KI (Claude von Anthropic) genutzt habe und wie geprüft wurde, steht in [METHODE.md](METHODE.md).

## Lizenzen

- Code: MIT, siehe `LICENSE`
- Inhalte (Texte, Pixelgrafik, Skizzen, Graffiti-Piece): CC BY 4.0, siehe `LICENSE-INHALTE.md`
- Daten: nach ihren Quellen, siehe `DATA.md`
- Leaflet: BSD-2-Clause (`vendor/leaflet/LICENSE`), Schriften: SIL Open Font License (`fonts/OFL.txt`, `fonts/OFL-Jersey10.txt`)
