# Wissenschacht

Ein Berlin-Quiz aus offenen Daten. Beitrag von Paul zum Open-Data-Ideenwettbewerb Berlin 2026/27. Arbeitstitel, vorher „Kiez-Tiefe“.

Live: https://paulrboi14-commits.github.io/kiez-tiefe/

- **12 Runden mit je 7 Fragen.** Runde 1 („Der Einstieg“) kommt immer zuerst, die anderen sind unter „Alle Runden“ spielbar.
- **Nenne-Fragen:** Nenne etwas, das in einem Datensatz steht, zum Beispiel einen Vornamen oder einen U-Bahnhof. Je seltener die richtige Antwort, desto mehr Punkte.
- **Karten-Fragen:** Tippe auf die Karte oder male nach, etwa die Spree oder die Grenze eines Ortsteils. Je näher dran, desto mehr Punkte.
- **Der Schacht:** Die Punkte einer Runde bohren immer tiefer unter Berlin, durch Kanalisation, U-Bahn und Bunker bis zum Rupelton und weiter.
- **Unter jeder Frage** steht, nach welchem Datensatz sie bewertet wird (zum Beispiel „Straßenbäume · daten.berlin.de“), mit Link.
- Nach jeder Antwort erklärt das Spiel, was die Daten zeigen, mit Quelle: die Top 5 und die eigene Antwort mit ihrem Platz.
- **Am Ende der Runde** zählen die Punkte hoch, gleich darunter geht es mit der nächsten offenen Runde weiter, und unter „Das wusstest du noch nicht“ stehen die Fakten zu den Fragen, die am schlechtesten liefen.
- **Was sagt das über Berlin?** Nach jeder Runde eine kleine Grafik aus denselben Daten, zum Beispiel: Treptow-Köpenick ist der größte Bezirk und hat keinen einzigen U-Bahnhof. Alle Zahlen rechnet das Spiel beim Anzeigen aus den Dateien in `data/`, keine steht von Hand im Text. Darunter steht jeweils, was die Daten nicht zeigen (`js/einsicht.js`).
- **Teilen wie bei Wordle:** Der Link enthält die eigenen Punkte. Wer ihn öffnet, spielt dieselbe Runde und sieht am Ende den Vergleich.

Keine KI im Spiel, kein Server, kein Login, keine fremden Server beim Spielen. Ergebnisse speichert nur der eigene Browser (`localStorage`).

## Starten

Die Seite lädt JSON-Dateien per `fetch`, darum braucht sie einen kleinen Webserver:

```
python -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Testen

Zwei Tests im Browser: `alle-runden.mjs` spielt alle 12 Runden durch, nur mit der Tastatur, und meldet JavaScript-Fehler. `randfaelle.mjs` prüft, was beim Spielen schiefgehen kann: Die Zeit läuft bei jeder Frage ab, ein Doppelklick auf „Weiter“, HTML als Antwort, der Link eines Freundes, Tippfehler (Korrektur erst nach Enter), die eigene Antwort in der Liste, die Bezirks-Punkte, „So geht’s“, eine richtige Antwort, die bei Zeitende nur im Feld steht, der Klick in „Alle Runden“ und die Grafik zu jeder Runde.

```
cd tests
npm install
npx playwright install chromium
npm test
```

`npm run alle-runden` oder `npm run randfaelle` startet nur einen der beiden. `RUNDEN=1,5 npm run alle-runden` spielt nur diese Runden, `SICHTBAR=1` zeigt das Browser-Fenster.

## Daten neu aufbereiten

Quellen, Lizenzen und gefundene Datenfehler stehen in `DATA.md`. Rohdaten liegen in `data/raw/`. Dann:

```
python scripts/prepare_data.py     # Vornamen, Badestellen, Bezirke
python scripts/fetch_osm.py        # optional: Clubs und Dönerläden aus OpenStreetMap
python scripts/prepare_extra.py    # Ortsteile, Mauer, Bäume, Märkte, Gewässer, U-Bahn
```

Die beiden Skripte bauen aus `data/raw/` genau die Dateien, die das Spiel lädt (zuletzt nachgebaut und verglichen am 21.12.2026). Welche Rohdaten kein Skript lädt, steht in `DATA.md` unter „Grenzen und Nachbauen“.

## Dateien

```
index.html               Alle Bildschirme
css/style.css            Aussehen, Hell/Dunkel, Handy-Layout
css/schriften.css        Schriften aus fonts/ (kein Google Fonts)
js/texte.js              ALLE Texte (Deutsch). Für Englisch: TEXTE.en ergänzen
js/game.js               Ablauf, Runden, Punkte, Erklärungen, Teilen
js/match.js              Antworten prüfen: Schreibweisen, Slang, Tippfehler (Korrektur erst nach Enter, zweites Enter gibt ab)
js/map.js                Leaflet-Karte: Ortsteile, Gewässer, Bezirke, Abstände, Malen, Tastatur
js/schacht.js            Der Schacht unter Berlin: Pixel-Welt, Bohrer, Vollbild, Schichten
js/ton.js                Alle Sounds, im Browser erzeugt (keine Audiodateien)
js/intro.js              Intro beim Öffnen: Pixel-Berlin mit Hochbahn, 100er-Bus und Späti, dann bohrt ein Bohrturm bis zur Startseite
js/szene.js              Pixel-Berlin im Hintergrund (Fernsehturm, U-Bahn, Wolken, Tageszeit)
js/ubahn.js              Die U-Bahn mit Pauls Graffiti-Piece als Pixel-Bild
js/skizzen.js            Handgezeichnete Skizze zu jeder Frage
js/einsicht.js           „Was sagt das über Berlin?“: eine Grafik nach jeder Runde, aus den Daten gerechnet
data/ausgaben.json       Die 12 Runden mit je 7 Fragen
data/regeln.json         Quellen, Punktestufen, Slang-Liste
scripts/                 Datenaufbereitung (Python)
tests/                   Automatische Tests (Playwright)
vendor/leaflet/          Leaflet 1.9.4
fonts/                   Jersey 10 (Logo), Pixelify Sans, Space Grotesk, DM Sans
img/                     Graffiti-Piece und Tag für die U-Bahn, Vorschaubild für geteilte Links
```

## Punkte

Pro Frage höchstens 100, pro Runde höchstens 700. 95 bis 100 Punkte sollen selten sein.

- **Nenne-Fragen:** Anteil der Antwort an der häufigsten Antwort, Stufen in `data/regeln.json` (10 bis 100). Namen erreichen höchstens 85, weil Namen, die nur einmal vergeben wurden, nicht einzeln in den Daten stehen. Die seltensten Namen der Liste (zweimal vergeben) geben immer 85, auch bei Buchstaben mit kurzer Liste.
- **Ortsteil:** Abstand zum Alexanderplatz, weiter draußen gibt mehr. **Gewässer:** kleiner gibt mehr.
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
- Kontrast mindestens 4,5 : 1 für Text, geprüft mit axe-core (0 Verstöße auf Start, Frage, Karte, Erklärung und Ergebnis, hell und dunkel). Lighthouse: Barrierefreiheit 100.
- „Bewegung reduzieren“ im System schaltet Animationen, Vollbild und Wackeln ab.
- Hell- und Dunkel-Modus, Ton abschaltbar.

## Ladezeit

Keine Frameworks, keine fremden Server, Schriften und Leaflet liegen im Projekt. Die Pixel-Bilder (Stadt, Intro, Schacht) werden beim Start im Browser gemalt, die Farbverläufe dabei direkt in den Bildspeicher statt mit einem Zeichenbefehl pro Pixel. Lighthouse (Handy, lokal ohne Komprimierung): Leistung 94, Total Blocking Time 140 ms.

## Neue Runde oder Frage

1. Neue Runde in `data/ausgaben.json` eintragen (7 Fragen, `art` wie in den anderen Runden).
2. Für eine neue `art`: Text in `js/texte.js`, Antwortliste bzw. Ziel in `js/game.js` (`baueRunde`).
3. Slang und Spitznamen in `data/regeln.json` unter `slang` ergänzen.

## Methode und KI

Wie ich vorgegangen bin, wofür ich KI (Claude von Anthropic) genutzt habe und wie geprüft wurde, steht in `METHODE.md`.

## Lizenzen

- Code: MIT, siehe `LICENSE`
- Inhalte (Texte, Pixelgrafik, Skizzen, Graffiti-Piece): CC BY 4.0, siehe `LICENSE-INHALTE.md`
- Daten: nach ihren Quellen, siehe `DATA.md`
- Leaflet: BSD-2-Clause (`vendor/leaflet/LICENSE`), Schriften: SIL Open Font License (`fonts/OFL.txt`, `fonts/OFL-Jersey10.txt`)
