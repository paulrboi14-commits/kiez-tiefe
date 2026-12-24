"""Lädt Clubs und Dönerläden in Berlin aus OpenStreetMap (Overpass API).

Aufruf:  python3 scripts/fetch_osm.py
Ergebnis: data/raw/osm_punkte.txt  ->  danach scripts/prepare_extra.py laufen lassen.
Daten: © OpenStreetMap-Mitwirkende, ODbL.
"""
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

URL = "https://overpass-api.de/api/interpreter"
QUERY = ('[out:json][timeout:120];area["name"="Berlin"]["admin_level"="4"]->.b;'
         '(nwr["amenity"="nightclub"](area.b);nwr["cuisine"~"kebab"](area.b););out tags center;')

# Overpass will wissen, welches Programm fragt. Mit der Kennung von Python kommt nur "406 Not Acceptable" zurück.
anfrage = urllib.request.Request(URL, urllib.parse.urlencode({"data": QUERY}).encode(), {"User-Agent": "fetch_osm.py/1.0"})
for wait in (0, 30, 60, 120):              # Overpass ist oft voll: mit Pause nochmal versuchen
    time.sleep(wait)
    try:
        with urllib.request.urlopen(anfrage, timeout=180) as r:
            elements = json.load(r)["elements"]
        break
    except Exception as e:
        print("Fehler, nochmal:", e)
else:
    raise SystemExit("Overpass antwortet nicht.")

punkte, clubs = [], []
for e in elements:
    lat = e.get("lat", e.get("center", {}).get("lat"))
    lon = e.get("lon", e.get("center", {}).get("lon"))
    if lat is None:
        continue
    club = e["tags"].get("amenity") == "nightclub"
    punkte.append(("c" if club else "d") + f"{round((lat - 52) * 1e4)},{round((lon - 13) * 1e4)}")
    if club and e["tags"].get("name"):
        clubs.append(e["tags"]["name"])

out = Path(__file__).resolve().parent.parent / "data" / "raw" / "osm_punkte.txt"
out.write_text(";".join(punkte) + "|" + ";".join(clubs), encoding="utf-8")
print(f"{len(punkte)} Punkte gespeichert: {out}")
