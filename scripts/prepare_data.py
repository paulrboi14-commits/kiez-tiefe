"""Bereitet die Rohdaten aus data/raw/ für das Spiel auf (Ausgabe nach data/).

Aufruf (im Projektordner):  python scripts/prepare_data.py

Rohdaten (siehe DATA.md für Quellen und Lizenzen):
  data/raw/vornamen_2023_all_names.json  Vornamen 2023 (github.com/berlin/haeufige-vornamen-berlin)
  data/raw/bezirksgrenzen_odis.geojson   ALKIS Berlin Bezirke, Download der ODIS (siehe scripts/fetch_odis.py)
  data/raw/badestellen.csv               Liste der Badestellen vom LAGeSo (siehe scripts/fetch_lageso.py)
"""

import csv
import json
import math
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"
KX, KY = 67.91, 111.277             # Kilometer pro Grad bei 52,5 Grad Nord


def slug(name):
    """'Treptow-Köpenick' -> 'treptow-koepenick' (wie in den Vornamen-Daten)."""
    s = name.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return s.replace(" ", "-")


def vereinfache(linie, toleranz):
    """Douglas-Peucker: lässt Punkte weg, die weniger als `toleranz` km neben der Linie liegen."""
    if len(linie) < 3:
        return linie
    (x1, y1), (x2, y2) = ((x * KX, y * KY) for x, y in (linie[0], linie[-1]))
    dx, dy = x2 - x1, y2 - y1
    laenge = math.hypot(dx, dy)

    def abstand(p):
        x, y = p[0] * KX - x1, p[1] * KY - y1
        return abs(x * dy - y * dx) / laenge if laenge else math.hypot(x, y)

    i = max(range(1, len(linie) - 1), key=lambda k: abstand(linie[k]))
    if abstand(linie[i]) <= toleranz:
        return [linie[0], linie[-1]]
    return vereinfache(linie[: i + 1], toleranz)[:-1] + vereinfache(linie[i:], toleranz)


def vereinfache_nachbarn(ringe, toleranz=0.012):
    """Vereinfacht Flächen, die aneinander liegen, auf rund 12 Meter. So bleiben die Dateien klein.

    Nachbarn teilen sich ihre Grenze Punkt für Punkt. Damit keine Lücken entstehen, wird jede
    gemeinsame Grenze nur einmal vereinfacht: Die Ringe werden an den Knoten zerschnitten, also
    dort, wo ein Punkt mehr als zwei verschiedene Nachbarpunkte hat.
    """
    ringe = [[tuple(p) for p in r[:-1]] for r in ringe]         # der letzte Punkt ist wieder der erste
    nachbarn = {}
    for r in ringe:
        for i, p in enumerate(r):
            nachbarn.setdefault(p, set()).update((r[i - 1], r[(i + 1) % len(r)]))
    knoten = {p for p, n in nachbarn.items() if len(n) > 2}

    fertig = {}                                   # Grenzstück -> vereinfachtes Grenzstück

    def stueck(punkte):
        vorwaerts = punkte[0] <= punkte[-1]
        key = tuple(punkte if vorwaerts else punkte[::-1])
        if key not in fertig:
            fertig[key] = vereinfache(list(key), toleranz)
        return fertig[key] if vorwaerts else fertig[key][::-1]

    for r in ringe:
        start = next(i for i, p in enumerate(r) if p in knoten)
        r = r[start:] + r[:start + 1]             # beginnt und endet an einem Knoten
        ring, teil = [], [r[0]]
        for p in r[1:]:
            teil.append(p)
            if p in knoten:
                ring += stueck(teil)[:-1]
                teil = [p]
        pts = []
        for lon, lat in ring:
            q = [round(lon, 4), round(lat, 4)]
            if not pts or pts[-1] != q:
                pts.append(q)
        yield pts + [pts[0]]


def build_bezirke():
    """Bezirksgrenzen (ALKIS), vereinfacht. Von Pankow zählt nur das größte Stück: Die vier anderen
    Teile sind winzig (Splitterflächen und ein Loch, je unter 20 Punkte)."""
    src = json.loads((RAW / "bezirksgrenzen_odis.geojson").read_text(encoding="utf-8"))
    ringe = {}
    for f in sorted(src["features"], key=lambda f: f["properties"]["Gemeinde_schluessel"]):
        groesster = max((p[0] for p in f["geometry"]["coordinates"]), key=len)
        ringe[f["properties"]["Gemeinde_name"]] = [(round(x, 6), round(y, 6)) for x, y in groesster]
    return {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"name": name, "id": slug(name)}, "geometry": {"type": "Polygon", "coordinates": [ring]}}
        for name, ring in zip(ringe, vereinfache_nachbarn(ringe.values()))
    ]}


def build_vornamen(bezirk_ids):
    """Pro Name und Geschlecht: Anzahl in ganz Berlin und pro Bezirk.

    Alle Positionen (Erst-, Zweit-, Drittname ...) werden zusammengezählt.
    'rare_names' (pro Bezirk nur 1x, berlinweit öfter) zählen nur berlinweit.
    """
    src = json.loads((RAW / "vornamen_2023_all_names.json").read_text(encoding="utf-8"))
    names = {}

    def entry(name, g):
        return names.setdefault(name, {}).setdefault(g, {"total": 0, "first": 0, "bezirk": [0] * len(bezirk_ids)})

    for bezirk, by_name in src["common_names"].items():
        i = bezirk_ids.index(bezirk)
        for name, by_gender in by_name.items():
            for g, by_pos in by_gender.items():
                e = entry(name, g)
                n = sum(by_pos.values())
                e["total"] += n
                e["first"] += by_pos.get("1", 0)
                e["bezirk"][i] += n

    for name, by_gender in src["rare_names"].items():
        for g, by_pos in by_gender.items():
            e = entry(name, g)
            e["total"] += sum(by_pos.values())
            e["first"] += by_pos.get("1", 0)

    # kompakt: [gesamt, als Erstname, Bezirk 0..11]
    compact = {n: {g: [e["total"], e["first"]] + e["bezirk"] for g, e in gs.items()} for n, gs in names.items()}
    return {
        "year": src["year"],
        "bezirke": bezirk_ids,
        "unique_names": src["unique_names"],
        "format": "name -> geschlecht (m/w/d) -> [gesamt, davon Erstname, Anzahl pro Bezirk in Reihenfolge 'bezirke']",
        "names": compact,
    }


def build_badestellen():
    # Trennzeichen ist das Semikolon, Dezimalzeichen das Komma
    with (RAW / "badestellen.csv").open(encoding="utf-8-sig", newline="") as fh:
        zeilen = list(csv.DictReader(fh, delimiter=";"))
    grad = lambda s: float(s.replace(",", "."))
    return [{
        "name": z["BadName"].strip(),
        "bezirk": z["Bezirk"].strip(),
        "gewaesser": z["Profil"].strip(),
        "lat": grad(z["Latitude"]),
        "lon": grad(z["Longitude"]),
    } for z in zeilen]


def write(name, data):
    path = OUT / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    bezirke = build_bezirke()
    ids = [f["properties"]["id"] for f in bezirke["features"]]
    write("bezirke.geojson", bezirke)
    write("vornamen_2023.json", build_vornamen(ids))
    write("badestellen.json", build_badestellen())
