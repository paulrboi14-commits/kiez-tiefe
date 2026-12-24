"""Lädt Ortsteile, Mauer, Gewässer und Straßenbäume vom Geoportal Berlin und legt sie in data/raw/ ab.

Quelle: vier WFS-Dienste auf gdi.berlin.de, Datenlizenz Deutschland Zero 2.0, Links in DATA.md.
  ortsteile.geojson     ALKIS Berlin Ortsteile: Name, Schlüssel, amtliche Fläche in m², Umriss
  mauer.geojson         Verlauf der Berliner Mauer, 1989: alle Stücke der Grenzmauer
  gewaesser.geojson     Gewässerkarte Berlin: Name, Art, Umriss
  strassenbaeume.json   Baumbestand Berlin: hier schon gezählt, denn die Liste aller Bäume hat 50 MB

Die Formen bleiben, wie sie sind, nur auf 6 Nachkommastellen (10 cm) gerundet. Jede steht in einer
eigenen Zeile: So zeigt "git diff" nach dem nächsten Abruf, was sich in Berlin geändert hat.

Danach scripts/prepare_extra.py und scripts/pruefe_daten.py ausführen.
Aufruf (im Projektordner):  python scripts/fetch_geoportal.py
"""

import csv
import io
import json
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
HEUTE = date.today()


def wfs(dienst, ebene, felder, form="application/json"):
    """Alle Einträge einer Ebene, Koordinaten als Länge und Breite (WGS 84)."""
    frage = {"SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": f"{dienst}:{ebene}",
             "PROPERTYNAME": ",".join(felder), "SRSNAME": "EPSG:4326", "OUTPUTFORMAT": form}
    return urllib.request.urlopen(f"https://gdi.berlin.de/services/wfs/{dienst}?{urllib.parse.urlencode(frage)}", timeout=300)


def gerundet(k):
    """Rundet Koordinaten, egal wie tief sie in Listen stecken. Fallen Nachbarpunkte zusammen, bleibt einer."""
    if not isinstance(k, list):
        return round(k, 6)
    neu = [gerundet(x) for x in k]
    return [x for i, x in enumerate(neu) if not (i and isinstance(x, list) and x == neu[i - 1])]


def form(g):
    if g["type"] == "GeometryCollection":         # der Sperlingsee: eine Fläche und eine übrig gebliebene Linie
        return {"type": g["type"], "geometries": [form(x) for x in g["geometries"]]}
    return {"type": g["type"], "coordinates": gerundet(g["coordinates"])}


def formen(datei, dienst, ebene, felder):
    with wfs(dienst, ebene, [*felder, "geom"]) as antwort:
        neu = json.load(antwort)
    if not neu["features"] or len(neu["features"]) != neu["numberMatched"]:
        raise SystemExit(f"{ebene}: {len(neu['features'])} von {neu['numberMatched']} bekommen. {datei} nicht geändert.")
    zeilen = [json.dumps({"type": "Feature", "properties": {k: f["properties"][k] for k in felder}, "geometry": form(f["geometry"])},
                         ensure_ascii=False, separators=(",", ":")) for f in neu["features"]]
    kopf = f'{{"type":"FeatureCollection","quelle":"https://gdi.berlin.de/services/wfs/{dienst}, Ebene {ebene}","abgerufen":"{HEUTE}","features":[\n'
    (RAW / datei).write_text(kopf + ",\n".join(zeilen) + "\n]}\n", encoding="utf-8")
    print(f"{datei}: {len(zeilen)} Formen, {(RAW / datei).stat().st_size // 1024} KB")


def strassenbaeume(datei):
    """Zählt die Straßenbäume pro Gattung und Bezirk.

    Bäume, die laut Datensatz vor 1700 oder erst in der Zukunft gepflanzt wurden, stehen einzeln in der Datei.
    Der Stammumfang verrät, ob das stimmen kann: Die Ulme von 1498 hat fast 5 Meter, die Robinie von 1556 nur 1,10.
    """
    gattung, bezirk, auffaellig, ohne_jahr = Counter(), Counter(), [], 0
    felder = ["gisid", "art_dtsch", "pflanzjahr", "standalter", "stammumfg", "strname", "bezirk"]
    with wfs("baumbestand", "strassenbaeume", [*felder, "gattung_deutsch"], "csv") as antwort:
        for b in csv.DictReader(io.TextIOWrapper(antwort, encoding="utf-8-sig", newline="")):
            gattung[b["gattung_deutsch"]] += 1
            bezirk[b["bezirk"]] += 1
            if not b["pflanzjahr"].isdigit():
                ohne_jahr += 1
            elif not 1700 <= int(b["pflanzjahr"]) <= HEUTE.year + 1:
                auffaellig.append({k: b[k] for k in felder})
    if sum(gattung.values()) < 300000:            # im Dezember 2026 waren es 434.765
        raise SystemExit(f"Nur {sum(gattung.values())} Straßenbäume bekommen. {datei} nicht geändert.")
    ohne = {"ohne_gattung": gattung.pop("", 0), "ohne_bezirk": bezirk.pop("", 0), "ohne_pflanzjahr": ohne_jahr}
    sortiert = lambda zahlen: dict(sorted(zahlen.items(), key=lambda x: (-x[1], x[0])))
    daten = {"quelle": "https://gdi.berlin.de/services/wfs/baumbestand, Ebene strassenbaeume", "abgerufen": str(HEUTE),
             "total": sum(gattung.values()) + ohne["ohne_gattung"], **ohne, "gattung": sortiert(gattung), "bezirk": sortiert(bezirk),
             "pflanzjahr_auffaellig": sorted(auffaellig, key=lambda b: int(b["pflanzjahr"]))}
    (RAW / datei).write_text(json.dumps(daten, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{datei}: {daten['total']} Bäume, {len(gattung)} Gattungen")


if __name__ == "__main__":
    formen("ortsteile.geojson", "alkis_ortsteile", "ortsteile", ["nam", "sch", "gdf"])
    formen("mauer.geojson", "berlinermauer", "a_grenzmauer", ["gisid"])
    formen("gewaesser.geojson", "gewaesserkarte", "e_gew_gewaesser_fl", ["gewname", "gewart"])
    strassenbaeume("strassenbaeume.json")
