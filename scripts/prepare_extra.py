"""Zweiter Teil der Datenaufbereitung: Karte (Ortsteile, Mauer), Bäume, Weihnachtsmärkte.

Die Rohdaten in data/raw/ wurden im Browser von den offiziellen Diensten geladen
(siehe DATA.md). Linien und Flächen liegen dort vereinfacht und als
"Encoded Polyline" (Google-Format, 4 Nachkommastellen) vor, damit sie klein sind.

Aufruf (im Projektordner):  python scripts/prepare_extra.py
"""

import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"
ALEX = (13.4132, 52.5219)  # Alexanderplatz, Mittelpunkt für "wie weit draußen"


def decode(s, precision=1e4):
    """Encoded Polyline -> Liste von [lon, lat]."""
    pts, i, lat, lon = [], 0, 0, 0
    while i < len(s):
        vals = []
        for _ in range(2):
            shift = result = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            vals.append(~(result >> 1) if result & 1 else result >> 1)
        lat += vals[0]
        lon += vals[1]
        pts.append([round(lon / precision, 4), round(lat / precision, 4)])
    return pts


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


def centroid(ring):
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    return [sum(xs) / len(xs), sum(ys) / len(ys)]


def km(a, b):
    return math.hypot((a[0] - b[0]) * 67.8, (a[1] - b[1]) * 111.2)


def write(name, data):
    path = OUT / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {path.stat().st_size // 1024} KB")


# Zum Zuordnen die genauen Grenzen aus den Rohdaten, nicht die vereinfachten für die Karte:
# Der U-Bahnhof Yorckstraße liegt nur 5 m neben der Bezirksgrenze.
bezirke = {f["properties"]["Gemeinde_name"]: [p[0] for p in f["geometry"]["coordinates"]]
           for f in sorted(json.loads((RAW / "bezirksgrenzen_odis.geojson").read_text(encoding="utf-8"))["features"],
                           key=lambda f: f["properties"]["Gemeinde_schluessel"])}


def bezirk_of(pt):
    return next((name for name, ringe in bezirke.items() if any(inside(pt, r) for r in ringe)), None)


# Mauer: Linien der Grenzmauer 1989
lines = [decode(s) for s in json.loads((RAW / "mauer_polyline.json").read_text(encoding="utf-8"))]
lines = [l for l in lines if len(l) >= 2]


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


kette, uebrig = rund_um_west_berlin(lines)
# Fläche West-Berlins, nur aus dem Mauerverlauf
WEST = [p for l in kette for p in l]
write("mauer.geojson", {"type": "Feature", "properties": {"name": "Grenzmauer 1989", "ring": len(kette)},
                        "geometry": {"type": "MultiLineString", "coordinates": kette + uebrig}})


def seite(pt):
    """Früheres West- oder Ost-Berlin? Zählt, ob der Punkt innerhalb des Mauer-Rings liegt."""
    return "West" if inside(pt, WEST) else "Ost"


# Ortsteile: Flächen für die Karte + Bezirk + Entfernung zum Alexanderplatz + früher West oder Ost
features = []
for name, rings in json.loads((RAW / "ortsteile_polyline.json").read_text(encoding="utf-8")):
    polys = [[decode(r)] for r in rings]
    polys = [p for p in polys if len(p[0]) >= 4]
    for p in polys:
        if p[0][0] != p[0][-1]:
            p[0].append(p[0][0])
    biggest = max(polys, key=lambda p: len(p[0]))[0]
    c = centroid(biggest)
    features.append({
        "type": "Feature",
        "properties": {"name": name, "bezirk": bezirk_of(c), "km": round(km(c, ALEX), 1), "seite": seite(c)},
        "geometry": {"type": "MultiPolygon", "coordinates": polys},
    })
write("ortsteile.geojson", {"type": "FeatureCollection", "features": features})

# Bäume: Zusammenfassung (keine Einzelbäume)
# Zwei Gattungen sind im Datensatz falsch geschrieben. Im Spiel stehen sie richtig, die Rohdaten bleiben, wie sie sind.
SCHREIBFEHLER = {"Hollunder": "Holunder", "Gelnholz": "Gelbholz"}
baeume = json.loads((RAW / "strassenbaeume_agg.json").read_text(encoding="utf-8"))
baeume["gattung"] = {SCHREIBFEHLER.get(g, g): n for g, n in baeume["gattung"].items()}
write("baeume.json", baeume)

# Weihnachtsmärkte: nur Berlin
wm = json.loads((RAW / "weihnachtsmaerkte_2026.json").read_text(encoding="utf-8"))
write("weihnachtsmaerkte.json", [
    {"name": n, "bezirk_laut_daten": b, "bezirk_laut_karte": bezirk_of(c), "von": v, "bis": e, "lon": c[0], "lat": c[1]}
    for n, b, v, e, c in wm if b != "Brandenburg"
])

# OpenStreetMap: Clubs (c) und Dönerläden (d) als Punkte -> Anzahl pro Bezirk
# Format von data/raw/osm_punkte.txt (siehe scripts/fetch_osm.py):
#   "c4914,3932;d5646,3279;...|Clubname;Clubname;..."  (Breite/Länge minus 52/13, mal 10.000)
osm = RAW / "osm_punkte.txt"
if osm.exists():
    punkte, clubnamen = osm.read_text(encoding="utf-8").strip().split("|")
    zahl = {"clubs": {}, "doener": {}, "punkte": {"clubs": [], "doener": []}}
    for name in bezirke:
        zahl["clubs"][name] = zahl["doener"][name] = 0
    for p in punkte.split(";"):
        lat, lon = (int(v) for v in p[1:].split(","))
        art, pt = "clubs" if p[0] == "c" else "doener", [round(13 + lon / 1e4, 4), round(52 + lat / 1e4, 4)]
        b = bezirk_of(pt)
        if b:
            zahl[art][b] += 1
            zahl["punkte"][art].append(pt)
    zahl["clubnamen"] = sorted(set(clubnamen.split(";")))
    write("osm_bezirke.json", zahl)

# Gewässer: Flächen für die Karte (nur größere, > 2 ha) und alle Namen mit Fläche
shapes = []
for name, polys in json.loads((RAW / "gewaesser_shapes_polyline.json").read_text(encoding="utf-8")):
    coords = []
    for rings in polys:
        rr = [decode(r) for r in rings]
        rr = [r + [r[0]] if r[0] != r[-1] else r for r in rr if len(r) >= 4]
        if rr:
            coords.append(rr)
    shapes.append({"type": "Feature", "properties": {"name": name},
                   "geometry": {"type": "MultiPolygon", "coordinates": coords}})
write("gewaesser.geojson", {"type": "FeatureCollection", "features": shapes})

ART = {"S": "See/Teich", "F": "Fluss/Kanal/Graben", "H": "Hafen"}
write("gewaesser_namen.json", [
    {"name": n, "ha": ha, "art": ART[a]}
    for n, ha, a in json.loads((RAW / "gewaesser_namen.json").read_text(encoding="utf-8")) if ha > 0
])

# U-Bahn: Halte je Linie in Fahrtreihenfolge (VBB-Fahrplandaten, siehe scripts/fetch_vbb.py) + Linienfarben der BVG
FARBEN = {"U1": "#7dad4c", "U2": "#da421e", "U3": "#16683d", "U4": "#f0d722", "U5": "#7e5330",
          "U6": "#8c6dab", "U7": "#528dba", "U8": "#224f86", "U9": "#f3791d"}
ub = json.loads((RAW / "vbb_ubahn.json").read_text(encoding="utf-8"))
linien = {ref: {"farbe": FARBEN[ref], "halte": [[n, lat, lon] for _, n, lat, lon in halte]}
          for ref, halte in sorted(ub.items())}
# U6 Nord: seit November 2022 wegen Bauarbeiten gesperrt (BVG, voraussichtlich bis 2027). Die Bahnhöfe gibt es weiter.
linien["U6"]["gesperrt"] = ["Scharnweberstraße", "Otisstraße", "Holzhauser Straße", "Borsigwerke", "Alt-Tegel"]
# Bahnhöfe: Name -> Linien, Koordinate (Mittel aller Linien), Bezirk, früher West oder Ost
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
                      "bezirk": bezirk_of([lon, lat]), "km": round(km([lon, lat], ALEX), 1),
                      "seite": seite([lon, lat])})
write("ubahn.json", {"linien": linien, "bahnhoefe": bahnhoefe})

# Dasselbe als Tabelle zum Weiterverwenden: eine Zeile pro Linie und Halt
BF = {b["name"]: b for b in bahnhoefe}
with (OUT / "ubahnhoefe.csv").open("w", encoding="utf-8", newline="") as datei:
    tabelle = csv.writer(datei, lineterminator="\n")
    tabelle.writerow(["linie", "halt_nr", "bahnhof", "vbb_id", "lat", "lon", "bezirk", "seite_1989", "gesperrt"])
    for ref, halte in sorted(ub.items()):
        for nr, (vbb_id, n, lat, lon) in enumerate(halte, 1):
            tabelle.writerow([ref, nr, n, vbb_id, lat, lon, BF[n]["bezirk"], BF[n]["seite"],
                              "ja" if n in linien[ref].get("gesperrt", []) else "nein"])
print(f"data/ubahnhoefe.csv: {sum(map(len, ub.values()))} Halte")

# Tram: alle Haltestellen in Berlin (VBB-Fahrplandaten) mit Linien, Bezirk und früher West oder Ost.
# "strecken" sagt, welche Halte nacheinander kommen (Stellen in der Liste "halte").
tram = json.loads((RAW / "vbb_tram.json").read_text(encoding="utf-8"))
halte = [{"name": n, "linien": l, "lat": round(lat, 4), "lon": round(lon, 4), "bezirk": bezirk_of([lon, lat]), "seite": seite([lon, lat])}
         for _, n, lat, lon, l, _ in tram]
write("tram.json", {"halte": halte, "strecken": [[i, j] for i, h in enumerate(tram) for j in h[5]]})
with (OUT / "tramhalte.csv").open("w", encoding="utf-8", newline="") as datei:
    tabelle = csv.writer(datei, lineterminator="\n")
    tabelle.writerow(["haltestelle", "vbb_id", "linien", "lat", "lon", "bezirk", "seite_1989"])
    for (vbb_id, *_), h in zip(tram, halte):
        tabelle.writerow([h["name"], vbb_id, " ".join(h["linien"]), h["lat"], h["lon"], h["bezirk"], h["seite"]])
print(f"data/tramhalte.csv: {len(halte)} Haltestellen")
