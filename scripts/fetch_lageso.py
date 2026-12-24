"""Lädt die Liste der Badestellen und legt sie unverändert als data/raw/badestellen.csv ab.

Quelle: Landesamt für Gesundheit und Soziales (LAGeSo), CC BY. In der Liste stehen auch die letzten
Messwerte zum Wasser, sie ändert sich in der Badesaison also oft. Das Spiel nimmt davon nur Name,
Bezirk, Gewässer und Lage. Danach scripts/prepare_data.py ausführen.

Aufruf (im Projektordner):  python scripts/fetch_lageso.py
"""

import urllib.request
from pathlib import Path

URL = "https://data.lageso.de/baden/0_letzte/letzte.csv"
ZIEL = Path(__file__).resolve().parent.parent / "data" / "raw" / "badestellen.csv"

if __name__ == "__main__":
    with urllib.request.urlopen(URL, timeout=60) as antwort:
        roh = antwort.read()
    kopf, *zeilen = roh.decode("utf-8-sig").splitlines()
    if not zeilen or not {"BadName", "Bezirk", "Profil", "Latitude", "Longitude"} <= set(kopf.split(";")):
        raise SystemExit("Die Liste sieht anders aus als erwartet. Datei nicht geändert.")
    ZIEL.write_bytes(roh)
    print(f"{ZIEL.name}: {len(zeilen)} Badestellen")
