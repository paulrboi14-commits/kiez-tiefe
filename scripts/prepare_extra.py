"""Zweiter Teil der Datenaufbereitung: Mauer, Ortsteile, Bäume, Märkte, Clubs und Döner, Gewässer, U-Bahn, Tram.

Gerechnet wird mit den genauen Formen aus data/raw/. Nur was das Spiel zeichnet, ist vereinfacht.
Woher die Rohdaten kommen, steht in DATA.md und in den Skripten fetch_*.py.

Aufruf (im Projektordner):  python scripts/prepare_extra.py
"""

import csv
import json
import math
import re

from prepare_data import KX, KY, OUT, RAW, vereinfache, vereinfache_nachbarn, write

ALEX = (13.4132, 52.5219)  # Alexanderplatz, Mittelpunkt für "wie weit draußen"


def lade(name):
    return json.loads((RAW / name).read_text(encoding="utf-8"))


def km(a, b):
    return math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)


def teile(g):
    """Die Flächen einer Form, jede als Liste von Ringen: erst der Rand, dann die Löcher."""
    if g["type"] == "GeometryCollection":
        return [p for x in g["geometries"] for p in teile(x)]
    return {"Polygon": [g["coordinates"]], "MultiPolygon": g["coordinates"]}.get(g["type"], [])


def rahmen(polygone):
    xs, ys = zip(*(p for ringe in polygone for p in ringe[0]))
    return min(xs), min(ys), max(xs), max(ys)


def inside(pt, ring):
    x, y = pt
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def ring_flaeche(ring):
    """Fläche in km² und Schwerpunkt. Ein Längengrad ist im Süden Berlins etwas breiter als im Norden."""
    x0, y0 = ring[0]
    a = sx = sy = 0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        x1, y1, x2, y2 = x1 - x0, y1 - y0, x2 - x0, y2 - y0
        c = x1 * y2 - x2 * y1
        a, sx, sy = a + c, sx + (x1 + x2) * c, sy + (y1 + y2) * c
    if not a:
        return 0, ring[0]
    mitte = (x0 + sx / (3 * a), y0 + sy / (3 * a))
    return abs(a) / 2 * KY * KX * math.cos(math.radians(mitte[1])) / math.cos(math.radians(52.5)), mitte


def flaeche(polygone):
    return sum(ring_flaeche(p[0])[0] - sum(ring_flaeche(loch)[0] for loch in p[1:]) for p in polygone)


def schwerpunkt(polygone):
    stuecke = [ring_flaeche(p[0]) for p in polygone]
    return [sum(a * m[i] for a, m in stuecke) / sum(a for a, _ in stuecke) for i in (0, 1)]


# Bezirke in der amtlichen Reihenfolge, von 1 (Mitte) bis 12 (Reinickendorf)
BEZIRKE = [f["properties"]["Gemeinde_name"] for f in sorted(lade("bezirksgrenzen_odis.geojson")["features"], key=lambda f: f["properties"]["Gemeinde_schluessel"])]
# Ortsteile mit ihren genauen Grenzen. Die Nummer des Bezirks steckt im amtlichen Schlüssel: 11000010 1005 liegt in Bezirk 10
ORTSTEILE = {f["properties"]["nam"]: teile(f["geometry"]) for f in lade("ortsteile.geojson")["features"]}
BEZIRK = {f["properties"]["nam"]: BEZIRKE[int(f["properties"]["sch"][-4:-2]) - 1] for f in lade("ortsteile.geojson")["features"]}
RAHMEN = {name: rahmen(polygone) for name, polygone in ORTSTEILE.items()}


def ortsteil_von(pt):
    """In welchem Ortsteil liegt ein Punkt? Dafür zählen die genauen Grenzen, nicht die vereinfachten
    für die Karte: Der U-Bahnhof Yorckstraße liegt nur 3 m neben der Bezirksgrenze."""
    for name, (x0, y0, x1, y1) in RAHMEN.items():
        if x0 <= pt[0] <= x1 and y0 <= pt[1] <= y1 and any(inside(pt, rand) and not any(inside(pt, l) for l in loecher) for rand, *loecher in ORTSTEILE[name]):
            return name
    return None


def bezirk_von(pt):
    return BEZIRK.get(ortsteil_von(pt))


# Mauer: alle Stücke der Grenzmauer 1989, nicht vereinfacht
def rund_um_west_berlin(stuecke):
    """Bringt die Mauerstücke in die Reihenfolge, in der sie um West-Berlin herum standen.

    Die Mauer lief einmal ganz um West-Berlin herum. Der Datensatz hat sie in vielen einzelnen
    Stücken. Hier wird vom längsten aus immer das nächste freie Stück angehängt, bis der Kreis zu ist.
    Lücken (höchstens rund 700 m, dort lag die Grenze im Wasser) werden gerade überbrückt.
    Gibt die geordneten Stücke und den Rest zurück (Stücke, die nicht zum Kreis gehören).
    """
    laenge = lambda l: sum(km(a, b) for a, b in zip(l, l[1:]))
    rest = sorted(stuecke, key=laenge, reverse=True)
    kette = [rest.pop(0)]
    while rest:
        ende = kette[-1][-1]
        naechstes = min(rest, key=lambda l: min(km(ende, l[0]), km(ende, l[-1])))
        sprung = min(km(ende, naechstes[0]), km(ende, naechstes[-1]))
        if sum(map(laenge, kette)) > 100 and km(ende, kette[0][0]) < sprung:
            break                       # Kreis geschlossen
        rest.remove(naechstes)
        kette.append(naechstes if km(ende, naechstes[0]) <= km(ende, naechstes[-1]) else naechstes[::-1])
    return kette, rest


kette, uebrig = rund_um_west_berlin([f["geometry"]["coordinates"] for f in lade("mauer.geojson")["features"]])
# Fläche West-Berlins, nur aus dem Mauerverlauf
WEST = [p for l in kette for p in l]
write("mauer.geojson", {"type": "Feature", "properties": {"name": "Grenzmauer 1989", "ring": len(kette)},
                        "geometry": {"type": "MultiLineString", "coordinates": [[[round(x, 5), round(y, 5)] for x, y in l] for l in kette + uebrig]}})


def seite(pt):
    """Früheres West- oder Ost-Berlin? Zählt, ob der Punkt innerhalb des Mauer-Rings liegt."""
    return "West" if inside(pt, WEST) else "Ost"


def alle_50_meter(linie):
    for a, b in zip(linie, linie[1:]):
        n = max(1, math.ceil(km(a, b) / 0.05))
        yield from ([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] for k in range(n))


MAUERPUNKTE = [p for l in kette + uebrig for p in alle_50_meter(l)]


def an_der_mauer(ringe, nah=0.2):
    """Lief die Mauer durch den Ortsteil oder höchstens 200 m am Rand vorbei?"""
    x0, y0, x1, y1 = rahmen([[r] for r in ringe])
    dx, dy = nah / KX, nah / KY
    punkte = [p for p in MAUERPUNKTE if x0 - dx <= p[0] <= x1 + dx and y0 - dy <= p[1] <= y1 + dy]
    rand = [q for r in ringe for q in alle_50_meter(r)]
    return any(any(inside(p, r) for r in ringe) or any(km(p, q) <= nah for q in rand) for p in punkte)


# Ortsteile: Umriss für die Karte, Bezirk (steht im amtlichen Schlüssel), Entfernung von der Mitte des Ortsteils
# zum Alexanderplatz, früher West oder Ost. Fünf Splitter unter einem Hektar in Buch, Karow und Blankenfelde fallen weg.
umrisse = [(name, rand) for name, polygone in ORTSTEILE.items() for rand, *_ in polygone if ring_flaeche(rand)[0] > 0.01]
karte = {}
for (name, _), ring in zip(umrisse, vereinfache_nachbarn([ring for _, ring in umrisse])):
    karte.setdefault(name, []).append(ring)
features = []
for name, polygone in ORTSTEILE.items():
    mitte = schwerpunkt(polygone)
    features.append({
        "type": "Feature",
        "properties": {"name": name, "bezirk": BEZIRK[name], "km": round(km(mitte, ALEX), 1),
                       "seite": seite(mitte), "mauer": an_der_mauer(karte[name])},
        "geometry": {"type": "MultiPolygon", "coordinates": [[ring] for ring in karte[name]]},
    })
write("ortsteile.geojson", {"type": "FeatureCollection", "features": features})

# Bäume: Zusammenfassung (keine Einzelbäume)
# Zwei Gattungen sind im Datensatz falsch geschrieben. Im Spiel stehen sie richtig, die Rohdaten bleiben, wie sie sind.
SCHREIBFEHLER = {"Hollunder": "Holunder", "Gelnholz": "Gelbholz"}
baeume = lade("strassenbaeume.json")
baeume["gattung"] = {SCHREIBFEHLER.get(g, g): n for g, n in baeume["gattung"].items()}
write("baeume.json", {k: baeume[k] for k in ("quelle", "abgerufen", "total", "ohne_gattung", "ohne_bezirk", "gattung", "bezirk")})

# Weihnachtsmärkte: nur Berlin
wm = lade("weihnachtsmaerkte_2026.json")
write("weihnachtsmaerkte.json", [
    {"name": n, "bezirk_laut_daten": b, "bezirk_laut_karte": bezirk_von(c), "von": v, "bis": e, "lon": c[0], "lat": c[1]}
    for n, b, v, e, c in wm if b != "Brandenburg"
])

# OpenStreetMap: Clubs (c) und Dönerläden (d) als Punkte -> Anzahl pro Bezirk
# Format von data/raw/osm_punkte.txt (siehe scripts/fetch_osm.py):
#   "c4914,3932;d5646,3279;...|Clubname;Clubname;..."  (Breite/Länge minus 52/13, mal 10.000)
osm = RAW / "osm_punkte.txt"
if osm.exists():
    punkte, clubnamen = osm.read_text(encoding="utf-8").strip().split("|")
    zahl = {"clubs": {}, "doener": {}, "punkte": {"clubs": [], "doener": []}}
    for name in BEZIRKE:
        zahl["clubs"][name] = zahl["doener"][name] = 0
    for p in punkte.split(";"):
        lat, lon = (int(v) for v in p[1:].split(","))
        art, pt = "clubs" if p[0] == "c" else "doener", [round(13 + lon / 1e4, 4), round(52 + lat / 1e4, 4)]
        b = bezirk_von(pt)
        if b:
            zahl[art][b] += 1
            zahl["punkte"][art].append(pt)
    zahl["clubnamen"] = sorted(set(clubnamen.split(";")))
    write("osm_bezirke.json", zahl)


def gewaesser_art(name, gewart):
    """See, Fluss oder Hafen? Über 100 Seen, Teiche und Becken gelten im Datensatz als Fließgewässer, weil ein Fluss
    oder Bach hindurchfließt (Müggelsee, Karpfenteich). Im Spiel zählen sie als See, denn so heißen sie."""
    if gewart.startswith("Hafen"):
        return "Hafen"
    heisst_see = re.search(r"(see|teiche?|pfuhl|becken)\b", name, re.I) and not re.search(r"graben\b", name, re.I)
    return "See/Teich" if heisst_see or gewart.startswith("Stehendes Gewässer") else "Fluss/Kanal/Graben"


# Gewässer: alle Namen mit Art und Fläche, dazu die Umrisse für die Karte (nur größere, ab 2 Hektar)
gewaesser, shapes = {}, []
for f in lade("gewaesser.geojson")["features"]:
    name, polygone = " ".join(f["properties"]["gewname"].split()), teile(f["geometry"])
    ha = flaeche(polygone) * 100
    gewaesser.setdefault(name, []).append((ha, gewaesser_art(name, f["properties"]["gewart"])))
    if ha >= 2:
        duenn = [[[[round(x, 5), round(y, 5)] for x, y in vereinfache(r, 0.012)] for r in ringe] for ringe in polygone]
        shapes.append({"type": "Feature", "properties": {"name": name},
                       "geometry": {"type": "MultiPolygon", "coordinates": [[r for r in ringe if len(r) > 3] for ringe in duenn if len(ringe[0]) > 3]}})
write("gewaesser.geojson", {"type": "FeatureCollection", "features": shapes})
# Manche Namen gibt es mehrmals (Karpfenteich, Fauler See): Ihre Flächen zählen zusammen
write("gewaesser_namen.json", [
    {"name": name, "ha": max(0.01, round(sum(ha for ha, _ in stuecke), 2)), "art": max(stuecke)[1]}
    for name, stuecke in gewaesser.items()
])

# U-Bahn: Halte je Linie in Fahrtreihenfolge (VBB-Fahrplandaten, siehe scripts/fetch_vbb.py) + Linienfarben der BVG
FARBEN = {"U1": "#7dad4c", "U2": "#da421e", "U3": "#16683d", "U4": "#f0d722", "U5": "#7e5330",
          "U6": "#8c6dab", "U7": "#528dba", "U8": "#224f86", "U9": "#f3791d"}
ub = lade("vbb_ubahn.json")
linien = {ref: {"farbe": FARBEN[ref], "halte": [[n, lat, lon] for _, n, lat, lon in halte]}
          for ref, halte in sorted(ub.items())}
# U6 Nord: seit November 2022 wegen Bauarbeiten gesperrt (BVG, voraussichtlich bis 2027). Die Bahnhöfe gibt es weiter.
linien["U6"]["gesperrt"] = ["Scharnweberstraße", "Otisstraße", "Holzhauser Straße", "Borsigwerke", "Alt-Tegel"]
# Bahnhöfe: Name -> Linien, Koordinate (Mittel aller Linien), Ortsteil, Bezirk, früher West oder Ost
bf = {}
for ref, l in linien.items():
    for n, lat, lon in l["halte"]:
        b = bf.setdefault(n, {"linien": [], "pts": []})
        b["linien"].append(ref)
        b["pts"].append((lon, lat))
bahnhoefe = []
for n, b in sorted(bf.items()):
    lon = round(sum(p[0] for p in b["pts"]) / len(b["pts"]), 4)
    lat = round(sum(p[1] for p in b["pts"]) / len(b["pts"]), 4)
    bahnhoefe.append({"name": n, "linien": b["linien"], "lat": lat, "lon": lon,
                      "ortsteil": ortsteil_von([lon, lat]), "bezirk": bezirk_von([lon, lat]),
                      "km": round(km([lon, lat], ALEX), 2), "seite": seite([lon, lat])})
write("ubahn.json", {"linien": linien, "bahnhoefe": bahnhoefe})

# Dasselbe als Tabelle zum Weiterverwenden: eine Zeile pro Linie und Halt
BF = {b["name"]: b for b in bahnhoefe}
with (OUT / "ubahnhoefe.csv").open("w", encoding="utf-8", newline="") as datei:
    tabelle = csv.writer(datei, lineterminator="\n")
    tabelle.writerow(["linie", "halt_nr", "bahnhof", "vbb_id", "lat", "lon", "ortsteil", "bezirk", "seite_1989", "gesperrt"])
    for ref, halte in sorted(ub.items()):
        for nr, (vbb_id, n, lat, lon) in enumerate(halte, 1):
            tabelle.writerow([ref, nr, n, vbb_id, lat, lon, BF[n]["ortsteil"], BF[n]["bezirk"], BF[n]["seite"],
                              "ja" if n in linien[ref].get("gesperrt", []) else "nein"])
print(f"data/ubahnhoefe.csv: {sum(map(len, ub.values()))} Halte")

# Tram: alle Haltestellen in Berlin (VBB-Fahrplandaten) mit Linien, Ortsteil, Bezirk und früher West oder Ost.
# "strecken" sagt, welche Halte nacheinander kommen (Stellen in der Liste "halte").
tram = lade("vbb_tram.json")
halte = [{"name": n, "linien": l, "lat": round(lat, 4), "lon": round(lon, 4), "ortsteil": ortsteil_von([lon, lat]), "bezirk": bezirk_von([lon, lat]), "seite": seite([lon, lat])}
         for _, n, lat, lon, l, _ in tram]
write("tram.json", {"halte": halte, "strecken": [[i, j] for i, h in enumerate(tram) for j in h[5]]})
with (OUT / "tramhalte.csv").open("w", encoding="utf-8", newline="") as datei:
    tabelle = csv.writer(datei, lineterminator="\n")
    tabelle.writerow(["haltestelle", "vbb_id", "linien", "lat", "lon", "ortsteil", "bezirk", "seite_1989"])
    for (vbb_id, *_), h in zip(tram, halte):
        tabelle.writerow([h["name"], vbb_id, " ".join(h["linien"]), h["lat"], h["lon"], h["ortsteil"], h["bezirk"], h["seite"]])
print(f"data/tramhalte.csv: {len(halte)} Haltestellen")
