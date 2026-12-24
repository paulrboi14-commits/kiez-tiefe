"""Lädt die Bezirksgrenzen neu und legt sie als data/raw/bezirksgrenzen_odis.geojson ab.

Quelle: ALKIS Berlin Bezirke (Geoportal Berlin, dl-de/zero-2.0), als GeoJSON bereitgestellt von der
Open Data Informationsstelle Berlin (ODIS). Danach scripts/prepare_data.py und
scripts/prepare_extra.py ausführen.

Aufruf (im Projektordner):  python scripts/fetch_odis.py
"""

import json
import urllib.request
from pathlib import Path

URL = "https://tsb-opendata.s3.eu-central-1.amazonaws.com/bezirksgrenzen/bezirksgrenzen.geojson"
ZIEL = Path(__file__).resolve().parent.parent / "data" / "raw" / "bezirksgrenzen_odis.geojson"

if __name__ == "__main__":
    with urllib.request.urlopen(URL, timeout=60) as antwort:
        roh = antwort.read()
    namen = sorted(f["properties"]["Gemeinde_name"] for f in json.loads(roh)["features"])
    if len(namen) != 12:
        raise SystemExit(f"Erwartet: 12 Bezirke. Bekommen: {len(namen)}. Datei nicht geändert.")
    ZIEL.write_bytes(roh)
    print(f"{ZIEL.name}: {len(roh) // 1024} KB, {', '.join(namen)}")
