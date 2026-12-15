"""Bereitet die Rohdaten aus data/raw/ für das Spiel auf (Ausgabe nach data/).

Aufruf (im Projektordner):  python scripts/prepare_data.py

Rohdaten (siehe DATA.md für Quellen und Lizenzen):
  data/raw/vornamen_2023_all_names.json  Vornamen 2023 (github.com/berlin/haeufige-vornamen-berlin)
  data/raw/bezirke.geojson               Bezirksgrenzen (github.com/m-hoerz/berlin-shapes)
  data/raw/badestellen.csv               LAGeSo-CSV (data.lageso.de/baden/0_letzte/letzte.csv)
    oder ersatzweise data/raw/badestellen_extract.json
"""

import csv
import json
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"


def slug(name):
    """'Treptow-Köpenick' -> 'treptow-koepenick' (wie in den Vornamen-Daten)."""
    s = name.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return s.replace(" ", "-")


def build_bezirke():
    """Bezirksgrenzen: Koordinaten auf 4 Nachkommastellen (ca. 10 m) runden."""
    src = json.loads((RAW / "bezirke.geojson").read_text(encoding="utf-8"))
    features = []
    for f in src["features"]:
        name = f["properties"]["spatial_alias"]
        rings = []
        for ring in f["geometry"]["coordinates"]:
            pts = []
            for lon, lat in ring:
                p = [round(lon, 4), round(lat, 4)]
                if not pts or pts[-1] != p:
                    pts.append(p)
            rings.append(pts)
        features.append({
            "type": "Feature",
            "properties": {"name": name, "id": slug(name)},
            "geometry": {"type": "Polygon", "coordinates": rings},
        })
    return {"type": "FeatureCollection", "features": features}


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


def number(s):
    s = (s or "").strip().replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def build_badestellen():
    csv_path = RAW / "badestellen.csv"
    if csv_path.exists():
        # LAGeSo-CSV: Trennzeichen ';', Dezimalkomma
        with csv_path.open(encoding="utf-8-sig") as fh:
            rows = list(csv.DictReader(fh, delimiter=";"))
        return [{
            "name": r["BadName"].strip(),
            "bezirk": r["Bezirk"].strip(),
            "gewaesser": r["Profil"].strip(),
            "lat": number(r["Latitude"]),
            "lon": number(r["Longitude"]),
        } for r in rows]
    # Ersatz: Auszug, der im Prototyp genutzt wurde
    rows = json.loads((RAW / "badestellen_extract.json").read_text(encoding="utf-8"))
    return [{
        "name": r["n"], "bezirk": r["b"], "gewaesser": r["g"],
        "lat": r["lat"], "lon": r["lon"],
    } for r in rows]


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
