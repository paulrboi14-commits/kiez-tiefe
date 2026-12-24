"""Prüft die fertigen Daten im Spiel gegen andere, unabhängige Quellen.

Jede Zeile vergleicht eine Zahl aus data/ mit einer Zahl, die nicht aus demselben Datensatz kommt,
oder schaut, ob Teile und Summe zusammenpassen. Stimmt etwas nicht, endet das Skript mit Fehler 1.

Aufruf (im Projektordner):  python scripts/pruefe_daten.py
"""

import csv
import json
import math
import re
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
KX, KY = 67.91, 111.277             # Kilometer pro Grad bei 52,5 Grad Nord
fehler = 0


def lade(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def pruefe(ok, text):
    global fehler
    fehler += not ok
    print("ok    " if ok else "FALSCH", text)


def zahl(x, stellen=1):
    return f"{x:,.{stellen}f}".replace(",", " ").replace(".", ",").replace(" ", ".")


def km(a, b):
    return math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)


def teile(g):
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def flaeche(g):
    """In km². Ein Längengrad ist im Süden Berlins etwas breiter als im Norden, darum zählt, auf welcher Breite die Form liegt."""
    def ring(r):
        breite = math.cos(math.radians(sum(p[1] for p in r) / len(r))) / math.cos(math.radians(52.5))
        return abs(sum((a[0] - r[0][0]) * (b[1] - r[0][1]) - (b[0] - r[0][0]) * (a[1] - r[0][1]) for a, b in zip(r, r[1:]))) / 2 * KX * breite * KY
    return sum(ring(p[0]) - sum(map(ring, p[1:])) for p in teile(g))


def drin(pt, g):
    hit = False
    for ring in (r for p in teile(g) for r in p):
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            if (y1 > pt[1]) != (y2 > pt[1]) and pt[0] < (x2 - x1) * (pt[1] - y1) / (y2 - y1) + x1:
                hit = not hit
    return hit


bezirke = {f["properties"]["name"]: f["geometry"] for f in lade("bezirke.geojson")["features"]}
ortsteile = [(f["properties"], f["geometry"]) for f in lade("ortsteile.geojson")["features"]]
genau = {f["properties"]["nam"]: f for f in lade("raw/ortsteile.geojson")["features"]}
ubahn, tram = lade("ubahn.json"), lade("tram.json")

# 1. Flächen: Amt für Statistik Berlin-Brandenburg, 89.112 Hektar Ende 2025
# https://www.statistik-berlin-brandenburg.de/presse/2026/132-flaechenerhebung-berlin-2025
for name, summe in (("97 Ortsteile, genaue Grenzen", sum(flaeche(f["geometry"]) for f in genau.values())),
                    ("97 Ortsteile, vereinfacht für die Karte", sum(flaeche(g) for _, g in ortsteile)),
                    ("12 Bezirke, vereinfacht für die Karte", sum(map(flaeche, bezirke.values())))):
    pruefe(abs(summe / 891.12 - 1) < 0.0005, f"{name}: zusammen {zahl(summe, 2)} km², laut Statistik 891,12 km²")
pruefe(len(bezirke) == 12 and len(ortsteile) == 97, f"{len(bezirke)} Bezirke und {len(ortsteile)} Ortsteile")

# Jeder Ortsteil einzeln: Der vereinfachte Umriss im Spiel muss so groß sein wie die Fläche, die das Amt daneben schreibt
# (Feld gdf, in m²). Bei fünf Ortsteilen liegt es am Datensatz: In Buch, Blankenfelde und Buckow zählt das Feld nur eins von
# mehreren Teilen, in Johannisthal und Niederschöneweide passt es nicht zum Umriss. Steht auch im Datenfeedback in DATA.md.
FELD_PASST_NICHT = {"Blankenfelde", "Buch", "Buckow", "Johannisthal", "Niederschöneweide"}
daneben = {p["name"] for p, g in ortsteile if abs(genau[p["name"]]["properties"]["gdf"] / 1e6 / flaeche(g) - 1) > 0.02}
pruefe(daneben == FELD_PASST_NICHT, f"Ortsteile einzeln: {97 - len(daneben)} von 97 sind auf 2 % so groß wie im Feld gdf, anders sind {', '.join(sorted(daneben))}")

# 2. U-Bahn: BVG nennt 175 Bahnhöfe und 9 Linien (BVG in Zahlen 2025).
# Reihenfolge und Lage müssen außerdem zu OpenStreetMap passen, das andere Leute gezeichnet haben.
# https://www.bvg.de/dam/jcr:b7825abf-7399-4ead-bdd1-5d315d94808a/BVG-in-Zahlen-2025.pdf
pruefe(len(ubahn["bahnhoefe"]) == 175 and len(ubahn["linien"]) == 9, f"U-Bahn: {len(ubahn['bahnhoefe'])} Bahnhöfe, {len(ubahn['linien'])} Linien, laut BVG 175 und 9")
osm, abstand, gleich = lade("raw/ubahn_osm.json"), [], 0
name = lambda n: re.sub(r"[^a-zäöüß]", "", re.sub(r"\(Campus.*?\)", "", n).lower())
for ref, linie in ubahn["linien"].items():
    fahrbar = [h for h in linie["halte"] if h[0] not in linie.get("gesperrt", [])]
    gleich += [name(h[0]) for h in fahrbar] == [name(h[0]) for h in osm[ref]]
    abstand += [(km((a[2], a[1]), (b[2], b[1])), a[0]) for a, b in zip(fahrbar, osm[ref])]
weit = max(abstand)
pruefe(gleich == 9 and weit[0] < 0.15, f"U-Bahn: {gleich} von 9 Linien haben beim VBB und in OpenStreetMap dieselben Halte in derselben Reihenfolge, höchstens {weit[0] * 1000:.0f} m auseinander ({weit[1]})")

# Tram: BVG nennt 22 Linien und 828 Richtungshaltestellen (jede Haltestelle einmal pro Richtung), dieselbe Quelle.
# Die Linien 87 und 88 fahren andere Betriebe, sie haben nur wenige Haltestellen in Berlin.
trams = {l for h in tram["halte"] for l in h["linien"]}
pruefe(len(trams - {"87", "88"}) == 22 and abs(len(tram["halte"]) / (828 / 2) - 1) < 0.03,
       f"Tram: {len(tram['halte'])} Haltestellen und {len(trams - {'87', '88'})} Linien der BVG, laut BVG rund {828 // 2} und 22")

# 3. Mauer: rund 155 km, davon 43 km mitten durch die Stadt (berlin.de)
# https://www.berlin.de/sehenswuerdigkeiten/3561866-3558930-berliner-mauer.html
mauer = lade("mauer.geojson")["geometry"]["coordinates"]
laenge = sum(km(a, b) for l in mauer for a, b in zip(l, l[1:]))
pruefe(abs(laenge / 155 - 1) < 0.06, f"Mauer: {zahl(laenge, 0)} km in den Daten, laut berlin.de rund 155 km")

# 4. West und Ost sind aus dem Verlauf der Mauer berechnet. Gegenprobe mit den Bezirken, die ganz auf einer Seite lagen,
# und mit der Fläche von West-Berlin: 479,9 km² (https://en.wikipedia.org/wiki/West_Berlin)
SEITE = {**dict.fromkeys(["Reinickendorf", "Spandau", "Charlottenburg-Wilmersdorf", "Steglitz-Zehlendorf", "Tempelhof-Schöneberg", "Neukölln"], "West"),
         **dict.fromkeys(["Pankow", "Lichtenberg", "Marzahn-Hellersdorf", "Treptow-Köpenick"], "Ost")}
falsch = [x["name"] for x in ubahn["bahnhoefe"] + tram["halte"] + [p for p, _ in ortsteile] if SEITE.get(x["bezirk"], x["seite"]) != x["seite"]]
pruefe(not falsch, f"West und Ost: in den 10 Bezirken, die ganz auf einer Seite lagen, stimmen alle Bahnhöfe, Haltestellen und Ortsteile {falsch or ''}".strip())
west = sum(flaeche(g) for p, g in ortsteile if p["seite"] == "West")
pruefe(abs(west / 479.9 - 1) < 0.02, f"West-Berlin: {zahl(west)} km² aus heutigen Ortsteilen, damals 479,9 km²")

# 5. Lage und Bezirk: Was in den Listen steht, muss zur Karte passen
for datei, art, feld in (("badestellen.json", "Badestellen", "bezirk"), ("weihnachtsmaerkte.json", "Weihnachtsmärkte", "bezirk_laut_daten")):
    liste = lade(datei)
    anders = [f"{x['name']} (Liste: {x[feld]})" for x in liste if x[feld] not in bezirke or not drin((x["lon"], x["lat"]), bezirke[x[feld]])]
    pruefe(len(anders) <= 3, f"{art}: {len(liste) - len(anders)} von {len(liste)} liegen im Bezirk aus der Liste" + (f", Ausnahmen: {'; '.join(anders)}" if anders else ""))

# 6. Straßenbäume: Beide Zählungen müssen dieselbe Summe ergeben
b = lade("baeume.json")
pruefe(sum(b["gattung"].values()) + b["ohne_gattung"] == sum(b["bezirk"].values()) + b["ohne_bezirk"] == b["total"],
       f"Straßenbäume: nach Gattung und nach Bezirk gezählt beide Male {zahl(b['total'], 0)}")

# 7. Vornamen: Keine Bezirkszahl darf größer sein als die Zahl für ganz Berlin
namen = [v for g in lade("vornamen_2023.json")["names"].values() for v in g.values()]
pruefe(all(v[0] >= v[1] and v[0] >= sum(v[2:]) for v in namen), f"Vornamen: {zahl(sum(v[0] for v in namen), 0)} vergebene Namen, keine Teilzahl ist größer als ihre Summe")

# 8. datapackage.json beschreibt jede Datei für andere Programme (Standard von Frictionless Data).
# Die Dateien müssen da sein, und in den beiden CSV-Listen müssen Spalten, Werte und Schlüssel zur Beschreibung passen.
paket = json.loads((DATA.parent / "datapackage.json").read_text(encoding="utf-8"))["resources"]
fehlt = [r["path"] for r in paket if not (DATA.parent / r["path"]).exists()]
fehlt += [f.name for f in DATA.glob("*.*json") if f.name not in ("ausgaben.json", "regeln.json") and f"data/{f.name}" not in [r["path"] for r in paket]]
passt = {"string": lambda x, f: re.fullmatch(f.get("pattern", ".+"), x) and x in f.get("enum", [x]), "integer": lambda x, f: int(x) >= f.get("minimum", 0),
         "number": lambda x, f: f["minimum"] <= float(x) <= f["maximum"], "boolean": lambda x, f: x in ("ja", "nein")}
listen = []
for r in (r for r in paket if "schema" in r):
    with open(DATA.parent / r["path"], encoding="utf-8", newline="") as datei:
        zeilen = list(csv.DictReader(datei))
    felder, schluessel = r["schema"]["fields"], r["schema"]["primaryKey"]
    gut = list(zeilen[0]) == [f["name"] for f in felder] and len({tuple(z[k] for k in schluessel) for z in zeilen}) == len(zeilen) \
        and all(passt[f["type"]](z[f["name"]], f.get("constraints", {})) for z in zeilen for f in felder)
    listen.append((gut, f"{r['name']}.csv mit {len(zeilen)} Zeilen"))
pruefe(not fehlt and all(g for g, _ in listen), f"datapackage.json: {len(paket)} Dateien beschrieben, {' und '.join(x for _, x in listen)} passen dazu" + (f", es fehlen {fehlt}" if fehlt else ""))

print(f"\n{fehler} Fehler." if fehler else "\nAlles stimmt.")
raise SystemExit(1 if fehler else 0)
