# Methode

Wissenschacht ist ein Einzelbeitrag von Paul.

## Was das Spiel macht

Wissenschacht ist ein Quiz im Browser: 12 Runden mit je 7 Fragen zu Berlin. Jede Antwort wird gegen einen offenen Datensatz geprüft, und die Punkte kommen aus den Daten selbst. Ein seltener Vorname gibt mehr Punkte als ein häufiger, ein Klick nah am richtigen Ort mehr als einer weit weg. Mit den Punkten bohrt ein Schacht immer tiefer unter Berlin. Nach jeder Runde zeigt eine kleine Grafik, was dieselben Daten über Berlin sagen, mit einem Satz dazu, was sie nicht zeigen.

Die Idee, dass seltene Antworten mehr Punkte geben, kommt vom Wortspiel Krillion. Neu sind hier die Berliner Daten, die Karten- und Malfragen und der Schacht.

## Daten

Alle Quellen mit Link und Lizenz stehen in `DATA.md`. Die Rohdaten liegen in `data/raw/`, die Skripte in `scripts/` machen daraus die kleinen JSON-Dateien in `data/`, die das Spiel lädt:

- **Zählen:** Vornamen 2023 pro Name und Bezirk, Straßenbäume pro Gattung und Bezirk, Clubs und Dönerläden pro Bezirk (OpenStreetMap), Weihnachtsmärkte pro Bezirk.
- **Geometrie:** Ortsteile, Bezirke, Gewässer und Mauerverlauf werden vereinfacht, damit die Seite schnell lädt. Abstände rechnet das Spiel im Browser in Kilometern.
- **Punkte:** Seltenheit, Abstand oder Fläche, die Formeln stehen im `README.md`. Es gibt keine Punkte nach Gefühl und keine Daten von anderen Spielern.

Die Fehler und Lücken, die beim Bauen in den Daten aufgefallen sind, stehen in `DATA.md` unter „Für das Datenfeedback“.

## Werkzeuge

- HTML, CSS und JavaScript ohne Framework, kein Server, kein Login
- Leaflet 1.9.4 für die Karte, ohne Kartenkacheln
- Python-Skripte für die Datenaufbereitung
- Playwright für automatische Tests im Browser (`tests/`), axe-core und Lighthouse für die Barriere-Prüfung

## KI-Nutzung

**Tool:** Claude von Anthropic, über claude.ai.

**Wofür:** Claude hat den größten Teil des Codes geschrieben, die Skripte zur Datenaufbereitung, Entwürfe der Texte und die im Code gezeichnete Pixelgrafik. Die Antworten im Spiel prüft keine KI: Alles läuft fest über die Datensätze.

**Was ich (Paul) selbst gemacht habe:**

- Spielidee und Richtung: ein Krillion-artiges Spiel für Berlin, auch für Jüngere, mit Fragen, die jeder versteht, statt seltener Statistik
- Auswahl und Reihenfolge der Fragen, zum Beispiel welche Fragen in Runde 1 kommen
- Die Entscheidung, nach jeder Runde eine Grafik „Was sagt das über Berlin?“ zu zeigen, statt noch mehr Fragen einzubauen
- Die Punkte-Regeln, nach eigenem Testen: kein Punkt für die Mitte eines Ortsteils (die kann niemand kennen), mindestens 5 Punkte für jeden Kartentipp, faire Punkte pro U-Bahn-Linie, keine Vorschläge beim Tippen (das hat die Antworten verraten), weniger Autokorrektur bei Namen, Korrektur erst nach Enter und mit zweitem Enter bestätigen, Bezirks-Fragen nach Abstand zur richtigen Zahl statt nach Platz (Spandau mit 7 U-Bahnhöfen gab vorher nur 10 Punkte), der richtige Bezirk gibt 85 statt 100 (sonst bringt ein Klick auf Mitte mehr als ein seltener Name), beim Grenzen-Malen zählt die ungefähre Lage mehr als die genaue Form
- Gestaltung: Pixel-Look, kein Emoji, Schacht mit Schichten, Sounds, Intro, kurze Anleitung zum Durchklicken statt Animation, eigene Antwort mit Platz in der Auflösung
- Das Graffiti-Piece auf der U-Bahn habe ich selbst gemalt und fotografiert

**Wie geprüft wurde:**

Von mir selbst:

- Die Runden selbst durchgespielt und Fehler gemeldet, die dann behoben wurden

Automatisch, von Claude eingerichtet:

- Beim Übertragen der Geodaten eine Prüfsumme verglichen, damit nichts verloren geht
- Faktencheck (22.12.2026): Claude hat alle Zahlen in den Texten und Grafiken gegen die Rohdaten nachgerechnet und die Fakten zu den Schichten im Schacht mit Quellen abgeglichen. Dabei wurden unter anderem die U6 (Alt-Tegel) und einige zu starke Sätze korrigiert. Die Zahlen in den Grafiken rechnet das Spiel selbst aus den Daten.
- Automatische Tests spielen alle 12 Runden im Browser durch und melden Fehler. Ein zweiter Test prüft Randfälle: Zeit läuft ab, Doppelklick auf „Weiter“, HTML als Antwort, Link eines Freundes. Dabei sind drei Fehler aufgefallen und behoben worden (unter anderem hat ein Doppeltipp eine Frage übersprungen).
- Barriere-Prüfung mit axe-core: Kontrast verbessert, Karte per Tastatur bedienbar gemacht. Lighthouse: Barrierefreiheit, Best Practices und SEO je 100.
- Code-Prüfung mit ESLint und html-validate
- Datenaufbereitung nachgebaut: Die Skripte in `scripts/` machen aus `data/raw/` genau die Dateien, die das Spiel lädt (verglichen am 21.12.2026)
- Ladezeit mit Lighthouse gemessen und verbessert (Leistung von 89 auf 94, die Bilder bleiben Pixel für Pixel gleich)

## Grenzen

- OpenStreetMap ist unvollständig: Es sind nur rund 680 Dönerläden eingetragen. Die Erklärung im Spiel sagt das dazu.
- Vornamen, die 2023 nur einmal vergeben wurden, stehen aus Datenschutzgründen nicht einzeln in den Daten. Darum gibt der seltenste Name höchstens 85 Punkte.
- Die U-Bahn kommt aus OpenStreetMap. Die U6 fährt dort nur bis Kurt-Schumacher-Platz, weil die Strecke nach Alt-Tegel gerade gesperrt ist. Die 5 Bahnhöfe dahinter kommen aus den VBB-Fahrplandaten.
