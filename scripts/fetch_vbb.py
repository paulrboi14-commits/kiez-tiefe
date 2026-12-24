"""Lädt alle U-Bahnhöfe aus den VBB-Fahrplandaten und legt sie als data/raw/vbb_ubahn.json ab.

Quelle: VBB-Fahrplandaten (GTFS), https://daten.berlin.de/datensaetze/vbb-fahrplandaten-gtfs,
CC BY, VBB Verkehrsverbund Berlin-Brandenburg GmbH.

Der VBB bietet immer nur den aktuellen Fahrplan an. Dort fehlt gerade die U6 zwischen
Kurt-Schumacher-Platz und Alt-Tegel (seit November 2022 wegen Bauarbeiten gesperrt). Die npm-Pakete
vbb-lines und vbb-stations sind aus den GTFS-Daten gebaut, und dort gibt es auch alte Stände:
  - Linien, Reihenfolge und Lage der Halte: August 2022, der letzte Stand mit dem ganzen Netz
  - Namen: Dezember 2026 (die Mohrenstraße heißt jetzt Anton-Wilhelm-Amo-Straße)
Verbunden werden beide über die Stations-ID, die gleich geblieben ist.

Danach scripts/prepare_extra.py ausführen.
Aufruf (im Projektordner):  python scripts/fetch_vbb.py
"""

import io
import json
import re
import tarfile
import urllib.request
from pathlib import Path

LINIEN, HALTE, NAMEN = ("vbb-lines", "5.2.0"), ("vbb-stations", "8.2.0"), ("vbb-stations", "9.7.0")
ZIEL = Path(__file__).resolve().parent.parent / "data" / "raw" / "vbb_ubahn.json"
# Womit jede Linie in der Datei anfängt (die Daten enthalten beide Richtungen)
ANFANG = {"U1": "Uhlandstraße", "U2": "Pankow", "U3": "Krumme Lanke", "U4": "Innsbrucker Platz", "U5": "Hauptbahnhof",
          "U6": "Alt-Mariendorf", "U7": "Rudow", "U8": "Hermannstraße", "U9": "Osloer Straße"}


def paket(name, version, datei):
    """Eine JSON-Datei aus einem npm-Paket, ohne es zu installieren oder auszuführen."""
    url = f"https://registry.npmjs.org/{name}/-/{name}-{version}.tgz"
    with urllib.request.urlopen(url, timeout=120) as antwort:
        archiv = tarfile.open(fileobj=io.BytesIO(antwort.read()), mode="r:gz")
    daten = json.load(archiv.extractfile(f"package/{datei}"))
    return list(daten.values()) if isinstance(daten, dict) else daten


def sauber(name):
    """'S+U Hermannstr. (Berlin)' -> 'Hermannstraße'"""
    name = re.sub(r"\s*\((Berlin)\)|\s*\[.*?\]", "", name)
    name = re.sub(r"^(S\+U|U|S)\s+(Berlin\s+)?|\s+Bhf$", "", name)
    return re.sub(r"\bStr\.", "Straße", name).replace("str.", "straße").strip()


if __name__ == "__main__":
    halte = {h["id"]: (s["id"], h["location"]) for s in paket(*HALTE, "full.json") for h in s["stops"]}
    namen = {s["id"]: sauber(s["name"]) for s in paket(*NAMEN, "full.json")}
    linien = {}
    for linie in paket(*LINIEN, "data.json"):
        ref = linie["name"]
        if ref not in ANFANG or linie["product"] != "subway":      # Busse im Ersatzverkehr heißen auch U5 oder U9
            continue
        laengste = max(len(v["stops"]) for v in linie["variants"])
        # Bahnhof -> Lage der Bahnsteige in beiden Richtungen. Der Punkt für die Karte liegt dazwischen.
        lage, folge = {}, None
        for v in linie["variants"]:
            if len(v["stops"]) != laengste:                        # kurze Fahrten, etwa in der Nacht
                continue
            ids = [halte[h][0] for h in v["stops"]]
            for h in v["stops"]:
                lage.setdefault(halte[h][0], {})[h] = halte[h][1]
            if namen[ids[0]] == ANFANG[ref]:
                folge = ids
        linien[ref] = [[i, namen[i],
                        round(sum(p["latitude"] for p in lage[i].values()) / len(lage[i]), 4),
                        round(sum(p["longitude"] for p in lage[i].values()) / len(lage[i]), 4)] for i in folge]
    bahnhoefe = {h[0] for l in linien.values() for h in l}
    if len(linien) != 9 or len(bahnhoefe) != 175:
        raise SystemExit(f"Erwartet: 9 Linien, 175 Bahnhöfe. Bekommen: {len(linien)}, {len(bahnhoefe)}. Datei nicht geändert.")
    zeilen = [f' "{ref}": [\n  ' + ",\n  ".join(json.dumps(h, ensure_ascii=False) for h in linien[ref]) + "\n ]" for ref in sorted(linien)]
    ZIEL.write_text("{\n" + ",\n".join(zeilen) + "\n}\n", encoding="utf-8")
    print(f"{ZIEL.name}: 9 Linien, {len(bahnhoefe)} Bahnhöfe")
