"""Lädt U-Bahnhöfe und Tram-Haltestellen aus den VBB-Fahrplandaten und legt sie in data/raw/ ab:
vbb_ubahn.json (Halte je Linie, in Fahrtreihenfolge) und vbb_tram.json (alle Haltestellen in Berlin).

Quelle: VBB-Fahrplandaten (GTFS), https://daten.berlin.de/datensaetze/vbb-fahrplandaten-gtfs,
CC BY, VBB Verkehrsverbund Berlin-Brandenburg GmbH.

Der VBB bietet immer nur den aktuellen Fahrplan an. Dort fehlt gerade die U6 zwischen
Kurt-Schumacher-Platz und Alt-Tegel (seit November 2022 wegen Bauarbeiten gesperrt). Die npm-Pakete
vbb-lines und vbb-stations sind aus den GTFS-Daten gebaut, und dort gibt es auch alte Stände:
  - U-Bahn, Linien, Reihenfolge und Lage der Halte: August 2022, der letzte Stand mit dem ganzen Netz
  - U-Bahn, Namen: Dezember 2026 (die Mohrenstraße heißt jetzt Anton-Wilhelm-Amo-Straße)
  - Tram: März 2026, der neueste Stand, den es für die Linien gibt
Verbunden werden die Stände über die Stations-ID, die gleich geblieben ist.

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
TRAM_LINIEN, TRAM_HALTE = ("vbb-lines", "5.28.0"), ("vbb-stations", "8.30.0")
RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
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
    """'S+U Hermannstr. (Berlin)' oder 'Berlin, Hermannstr.' -> 'Hermannstraße'"""
    name = re.sub(r"^Berlin, |\s*\((Berlin)\)|\s*\[.*?\]", "", name)
    name = re.sub(r"^(S\+U|U|S)\s+(Berlin\s+)?|\s+Bhf$", "", name)
    return re.sub(r"\bStr\.", "Straße", name).replace("str.", "straße").strip()


def ubahn():
    """Je Linie die Halte in Fahrtreihenfolge: [ID, Name, Breite, Länge]."""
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
        linien[ref] = [[i, namen[i], *mitte(lage[i].values())] for i in folge]
    return linien


def tram():
    """Alle Tram-Haltestellen in Berlin: [ID, Name, Breite, Länge, Linien, Nummern der nächsten Halte]."""
    # 'de:11000:900110010::7' -> 'de:11000:900110010': Was nach :: kommt, ist der Bahnsteig
    station = lambda steig: ":".join(steig.split(":")[:3])
    lage, namen = {}, {}
    for s in paket(*TRAM_HALTE, "full.json"):
        for h in [s, *s["stops"]]:
            lage[h["id"]] = h["location"]
            namen.setdefault(station(h["id"]), sauber(h["name"]))
    steige, linien, nachbarn = {}, {}, {}
    for linie in paket(*TRAM_LINIEN, "data.json"):
        if linie["product"] != "tram":
            continue
        for v in linie["variants"]:
            # 11000 ist der amtliche Gemeindeschlüssel von Berlin. Potsdam, Cottbus und andere fallen so weg.
            for h in (h for h in v["stops"] if h.startswith("de:11000:")):
                steige.setdefault(station(h), {})[h] = lage[h]
                linien.setdefault(station(h), set()).add(linie["name"])
            for a, b in zip(map(station, v["stops"]), map(station, v["stops"][1:])):
                nachbarn.setdefault(min(a, b), set()).add(max(a, b))
    ids = sorted(steige)
    nummer = {i: n for n, i in enumerate(ids)}
    reihe = lambda ref: (ref[0] != "M", int(ref.strip("M")))       # M1, M2 … M17, dann 12, 16 …
    # 5 Nachkommastellen (1 m), denn die Haltestelle Hegemeisterweg liegt nur 2 m neben einer Bezirksgrenze
    return [[i, namen[i], *mitte(steige[i].values(), 5), sorted(linien[i], key=reihe), sorted(nummer[n] for n in nachbarn.get(i, ()) if n in nummer and n != i)]
            for i in ids]


def mitte(orte, stellen=4):
    return [round(sum(p[k] for p in orte) / len(orte), stellen) for k in ("latitude", "longitude")]


def zeilen(liste, einzug):
    return (",\n" + einzug).join(json.dumps(x, ensure_ascii=False) for x in liste)


if __name__ == "__main__":
    linien, halte = ubahn(), tram()
    bahnhoefe, trams = {h[0] for l in linien.values() for h in l}, {l for h in halte for l in h[4]}
    if len(linien) != 9 or len(bahnhoefe) != 175 or len(trams) != 24:
        raise SystemExit(f"Erwartet: 9 U-Bahn-Linien, 175 Bahnhöfe, 24 Tram-Linien. Bekommen: {len(linien)}, {len(bahnhoefe)}, {len(trams)}. Nichts geändert.")
    (RAW / "vbb_ubahn.json").write_text("{\n" + ",\n".join(f' "{ref}": [\n  {zeilen(linien[ref], "  ")}\n ]' for ref in sorted(linien)) + "\n}\n", encoding="utf-8")
    (RAW / "vbb_tram.json").write_text("[\n " + zeilen(halte, " ") + "\n]\n", encoding="utf-8")
    print(f"vbb_ubahn.json: 9 Linien, {len(bahnhoefe)} Bahnhöfe")
    print(f"vbb_tram.json: {len(trams)} Linien, {len(halte)} Haltestellen")
