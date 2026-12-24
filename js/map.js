// Karten-Runden: Leaflet-Karte mit allen 97 Ortsteilen (Kiezen), Seen und Flüssen
// und den Bezirksgrenzen. Ein Kiez leuchtet beim Antippen. Ohne Kartenkacheln,
// damit das Spiel ohne fremde Server läuft (Leaflet liegt in vendor/).

const GameMap = (() => {
  let map, kiezLayer, bezirkLayer, markLayer, guess, onPick, picked, showNames = true, ganzerBezirk = false;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KX = 67.91, KY = 111.277;   // Kilometer pro Grad bei 52,5° Nord

  function init(elementId, ortsteile, gewaesser, bezirke) {
    map = L.map(elementId, { zoomSnap: 0.25, maxBounds: [[52.25, 12.95], [52.75, 13.95]], zoomControl: false });
    // Zoom oben rechts: unten liegt auf dem Handy die feste Leiste mit „Bestätigen“ darüber
    L.control.zoom({ position: 'topright' }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('Geoportal Berlin · VBB');

    kiezLayer = L.geoJSON(ortsteile, {
      style: { className: 'kiez', weight: 1 },
      onEachFeature: (f, layer) => {
        layer.bindTooltip(f.properties.name, { sticky: true, direction: 'top', className: 'kiez-tip' });
        layer.on('tooltipopen', () => { if (!showNames) layer.closeTooltip(); });
        layer.on('click', (e) => pick(e.latlng, layer));
      },
    }).addTo(map);
    // Wasser liegt über den Kiezen, lässt Klicks aber durch
    L.geoJSON(gewaesser, { style: { className: 'wasser', weight: 0.8 }, interactive: false }).addTo(map);
    bezirkLayer = L.geoJSON(bezirke, { style: { className: 'bezirk', weight: 2.2, fill: false }, interactive: false }).addTo(map);
    markLayer = L.layerGroup().addTo(map);
    map.getContainer().addEventListener('keydown', taste);
    map.getContainer().dataset.tipp = t('karte_tasten');
    reset();
  }

  // Tastatur: Pfeiltasten verschieben, + und - zoomen (macht Leaflet), Enter oder Leertaste setzt den Punkt
  // im Fadenkreuz in der Mitte. Beim Malen setzt die Leertaste einen Punkt der Linie, Enter schließt sie ab.
  function taste(e) {
    if (e.target !== map.getContainer() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const m = map.getCenter();
    if (malen) {
      if (e.key === ' ' || !malen.linie) {
        if (!malen.linie) { markLayer.clearLayers(); malen.punkte = []; malen.linie = L.polyline([], { className: 'zeichnung', weight: 4, interactive: false }).addTo(markLayer); }
        malen.punkte.push(m); malen.linie.addLatLng(m);
        if (malen.punkte.length === 1) L.circleMarker(m, { radius: 3, className: 'pin', weight: 2 }).addTo(markLayer);
      } else {
        const pk = malen.punkte;
        if (pk.length >= 2) malen.cb(pk.length > 3 ? pk.slice() : verdichten(pk.map((q) => [q.lng, q.lat]), 0.05).concat(pk.at(-1)).map((q) => L.latLng(q.lat, q.lng)));
        malen.linie = null;
      }
      return;
    }
    if (!onPick) return;
    let layer = null;
    kiezLayer.eachLayer((l) => {
      const g = l.feature.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      if (!layer && polys.some((r) => insideRing(m, r[0]))) layer = l;
    });
    pick(m, layer);
  }

  function setPicked(layer) {
    if (picked) picked.getElement()?.classList.remove('on');
    picked = layer;
    if (layer) {
      const el = layer.getElement();
      if (el) { el.classList.remove('on'); void el.getBoundingClientRect(); el.classList.add('on'); }
    }
  }

  // Neue Runde: Pins löschen, ganze Stadt zeigen. namen=false versteckt die Kiez-Namen.
  // bezirk=true: Bei Bezirks-Fragen leuchtet beim Antippen der ganze Bezirk, nicht nur der Ortsteil.
  function reset(callback, namen = true, bezirk = false) {
    zeichnenAus();
    onPick = callback;
    ganzerBezirk = bezirk;
    guess = null;
    showNames = namen;
    setPicked(null);
    markLayer.clearLayers();
    einpassen();
    // Die 97 Ortsteile sollen keine 97 Tab-Stopps sein: die Karte selbst ist per Tastatur bedienbar (taste)
    kiezLayer.eachLayer((l) => l.getElement()?.setAttribute('tabindex', '-1'));
  }

  // Ganze Stadt zeigen, das Gewählte bleibt. Auch wenn das Fenster sich ändert oder das Handy gedreht wird.
  function einpassen() {
    if (!map) return;
    map.invalidateSize();
    map.setMinZoom(0);
    // Ohne Animation: Sonst nennt getZoom() danach noch den alten Zoom
    map.fitBounds(kiezLayer.getBounds(), { padding: [4, 4], animate: false });
    // Rauszoomen über die ganze Stadt hinaus bringt nichts (Mausrad machte Berlin briefmarkenklein)
    map.setMinZoom(map.getZoom());
  }

  function pick(latlng, layer) {
    if (!onPick) return;
    guess = latlng;
    if (ganzerBezirk) {
      const name = bezirkAt(latlng);
      layer = bezirkLayer.getLayers().find((x) => x.feature.properties.name === name) || null;
    }
    setPicked(layer);
    markLayer.clearLayers();
    L.circleMarker(latlng, { radius: 7, className: 'pin', weight: 3 }).addTo(markLayer);
    onPick(latlng);
  }

  // Auswahl per Liste (Tastatur, Screenreader): Mitte des Bezirks
  function pickBezirk(name) {
    const l = bezirkLayer.getLayers().find((x) => x.feature.properties.name === name);
    if (!l) return;
    // Nicht die Mitte des Rahmens: die kann bei krummen Bezirken draußen liegen
    const m = flaechenMitte(l.feature.geometry);
    pick(L.latLng(m.lat, m.lng), l);
  }

  // ----- Malen: Linie oder Kreis mit Maus oder Finger -----

  let malen = null; // { cb, punkte, linie, zeiger }

  function zeichnen(cb) {
    onPick = null;
    showNames = false;
    map.dragging.disable();
    map.doubleClickZoom.disable();
    const el = map.getContainer();
    el.classList.add('malen');
    el.dataset.tipp = t('karte_tasten_malen');
    malen = { cb, punkte: [], linie: null, zeiger: new Set() };
    el.addEventListener('pointerdown', runter);
    el.addEventListener('pointermove', ziehen);
    el.addEventListener('pointerup', hoch);
    el.addEventListener('pointercancel', hoch);
  }

  function zeichnenAus() {
    if (!malen) return;
    const el = map.getContainer();
    el.classList.remove('malen');
    el.dataset.tipp = t('karte_tasten');
    el.removeEventListener('pointerdown', runter);
    el.removeEventListener('pointermove', ziehen);
    el.removeEventListener('pointerup', hoch);
    el.removeEventListener('pointercancel', hoch);
    map.dragging.enable();
    map.doubleClickZoom.enable();
    malen = null;
  }

  function runter(e) {
    if (e.target.closest('.leaflet-control')) return;
    malen.zeiger.add(e.pointerId);
    if (malen.zeiger.size > 1) { malen.punkte = []; malen.linie?.remove(); malen.linie = null; return; } // zwei Finger: zoomen
    e.preventDefault();
    markLayer.clearLayers();
    malen.punkte = [map.mouseEventToLatLng(e)];
    malen.linie = L.polyline(malen.punkte, { className: 'zeichnung', weight: 4, interactive: false }).addTo(markLayer);
  }

  function ziehen(e) {
    if (!malen.linie || malen.zeiger.size !== 1) return;
    const p = map.mouseEventToLatLng(e);
    const letzter = malen.punkte[malen.punkte.length - 1];
    if (map.latLngToContainerPoint(p).distanceTo(map.latLngToContainerPoint(letzter)) < 4) return;
    malen.punkte.push(p);
    malen.linie.addLatLng(p);
  }

  function hoch(e) {
    malen.zeiger.delete(e.pointerId);
    if (!malen.linie) return;
    if (malen.punkte.length > 3) malen.cb(malen.punkte.slice());
    malen.linie = null;
  }

  // Eine Linie, die gerade noch gemalt wird, zählt noch (z. B. wenn die Zeit abläuft)
  function strichAbschliessen() {
    if (malen?.linie && malen.punkte.length > 3) malen.cb(malen.punkte.slice());
    if (malen) malen.linie = null;
  }

  // Lösung zeigen und Malen beenden
  function zeigeZeichnungLoesung() {
    zeichnenAus();
  }

  // Linie in gleichmäßige Punkte zerlegen: alle schritt km einer, egal wie viele Ecken sie hat.
  // Sonst würde eine kurvige Stelle beim Vergleichen mehr zählen als eine gerade.
  function verdichten(ring, schritt = 0.2) {
    const out = [];
    let weg = 0;                    // so weit ist es bis zum nächsten Punkt
    for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
      const laenge = Math.hypot((x2 - x1) * KX, (y2 - y1) * KY);
      for (; weg < laenge; weg += schritt) out.push({ lng: x1 + ((x2 - x1) * weg) / laenge, lat: y1 + ((y2 - y1) * weg) / laenge });
      weg -= laenge;
    }
    return out;
  }

  // Wie gut passt eine gemalte Linie zu einer Fläche (z. B. der Spree)?
  // Mittel aus: wie weit die gemalten Punkte vom Fluss weg sind, und wie weit der Fluss von der Linie weg ist.
  function linienAbstand(punkte, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const gemalt = verdichten(punkte.map((p) => [p.lng, p.lat]));
    if (!gemalt.length) return { km: Infinity };
    const genau = gemalt.reduce((s, p) => s + distanceToArea(p, geometry), 0) / gemalt.length;
    const ziel = polys.flatMap((rings) => verdichten(rings[0], 0.3));
    const linie = [gemalt.map((p) => [p.lng, p.lat])];
    const abdeckung = ziel.reduce((s, p) => s + distanceToLines(p, linie), 0) / ziel.length;
    return { km: (genau + abdeckung) / 2, genau, abdeckung };
  }

  // Wie gut passt ein gemalter Umriss zur Grenze einer Fläche (z. B. Wedding)?
  // Mittel aus: wie weit die gemalten Punkte von der Grenze weg sind, und wie weit die Grenze vom Umriss weg ist.
  function umrissAbstand(punkte, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const linie = punkte.map((p) => [p.lng, p.lat]);
    linie.push(linie[0]);                       // Anfang und Ende verbinden
    const gemalt = verdichten(linie);
    if (!gemalt.length) return { km: Infinity };
    const raender = polys.map((rings) => rings[0]);
    const genau = gemalt.reduce((s, p) => s + distanceToLines(p, raender), 0) / gemalt.length;
    const ziel = raender.flatMap((r) => verdichten(r, 0.2));
    const abdeckung = ziel.reduce((s, p) => s + distanceToLines(p, [linie]), 0) / ziel.length;
    return { km: (genau + abdeckung) / 2, genau, abdeckung };
  }

  // Mittelpunkt einer gemalten Form
  function mitte(punkte) {
    const n = punkte.length;
    return L.latLng(punkte.reduce((s, p) => s + p.lat, 0) / n, punkte.reduce((s, p) => s + p.lng, 0) / n);
  }

  // ----- Rechnen -----

  // Abstand zwischen zwei Punkten in km (Haversine-Formel)
  function distanceKm(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Kleinster Abstand von einem Punkt zu vielen Linien (km), z. B. zur Mauer
  function distanceToLines(p, lines) {
    let min = Infinity;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [x1, y1] = line[i - 1], [x2, y2] = line[i];
        const dx = (x2 - x1) * KX, dy = (y2 - y1) * KY;
        const px = (p.lng - x1) * KX, py = (p.lat - y1) * KY;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        min = Math.min(min, Math.hypot(px - t * dx, py - t * dy));
      }
    }
    return min;
  }

  function insideRing(p, ring) {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > p.lat) !== (yj > p.lat) && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }

  // Liegt der Punkt wirklich in der (Multi-)Fläche? (Löcher zählen nicht)
  function innen(p, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polys.some((rings) => insideRing(p, rings[0]) && !rings.slice(1).some((h) => insideRing(p, h)));
  }

  // Abstand zu einer (Multi-)Fläche in km: 0, wenn der Punkt drin liegt (oder fast: die Ränder sind vereinfacht)
  function distanceToArea(p, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    if (innen(p, geometry)) return 0;
    const d = distanceToLines(p, polys.flat());
    return d < 0.15 ? 0 : d;
  }

  // Mitte einer Fläche: der Punkt, der am weitesten vom Rand weg liegt (für das Namensschild).
  // Bei krummen Formen (z. B. Wannsee) liegt er anders als der Schwerpunkt immer in der Fläche.
  const mitten = new WeakMap();
  function flaechenMitte(geometry) {
    if (mitten.has(geometry)) return mitten.get(geometry);
    const flaeche = (ring) => Math.abs(ring.reduce((s, [x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length];
      return s + (x1 * y2 - x2 * y1);
    }, 0)) / 2 * KX * KY;
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const { rings, km2 } = polys
      .map((r) => ({ rings: r, km2: flaeche(r[0]) - r.slice(1).reduce((s, h) => s + flaeche(h), 0) }))
      .sort((a, b) => b.km2 - a.km2)[0];
    const drin = (p) => insideRing(p, rings[0]) && !rings.slice(1).some((h) => insideRing(p, h));
    const xs = rings[0].map((c) => c[0]), ys = rings[0].map((c) => c[1]);
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let best = null, bestD = -1;
    // grob suchen, dann zweimal enger um den besten Punkt
    for (let runde = 0; runde < 3; runde++) {
      const n = 24;
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n; j++) {
          const p = { lng: x0 + ((x1 - x0) * i) / n, lat: y0 + ((y1 - y0) * j) / n };
          if (!drin(p)) continue;
          const d = distanceToLines(p, rings);
          if (d > bestD) { bestD = d; best = p; }
        }
      }
      if (!best) break;
      const wx = (x1 - x0) / 6, wy = (y1 - y0) / 6;
      x0 = best.lng - wx; x1 = best.lng + wx; y0 = best.lat - wy; y1 = best.lat + wy;
    }
    if (!best) best = { lng: (Math.min(...xs) + Math.max(...xs)) / 2, lat: (Math.min(...ys) + Math.max(...ys)) / 2 };
    const m = { lat: best.lat, lng: best.lng, km2 };
    mitten.set(geometry, m);
    return m;
  }

  // In welchem Bezirk liegt ein Punkt?
  function bezirkAt(latlng) {
    const l = bezirkLayer.getLayers().find((x) => innen(latlng, x.feature.geometry));
    return l ? l.feature.properties.name : null;
  }

  // ----- Lösungen zeigen -----

  function fly(bounds, optionen = { maxZoom: 13 }) {
    if (ruhig) map.fitBounds(bounds, { ...optionen, animate: false });
    else map.flyToBounds(bounds, { ...optionen, duration: 0.7 });
  }

  function showPoint(lat, lon, label) {
    onPick = null;
    const t = L.latLng(lat, lon);
    if (guess) L.polyline([guess, t], { className: 'miss', weight: 3, dashArray: '6 6' }).addTo(markLayer);
    L.circleMarker(t, { radius: 9, className: 'target', weight: 3 })
      .bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -8], className: 'sol-tip' })
      .addTo(markLayer);
    fly(L.latLngBounds([t, guess || t]).pad(0.4));
  }

  // labelPunkt (optional): wo der Name stehen soll, z. B. flaechenMitte (sonst Mitte des Rahmens)
  function showArea(feature, label, labelPunkt) {
    onPick = null;
    const layer = L.geoJSON(feature, { style: { className: 'solution', weight: 3 }, interactive: false }).addTo(markLayer);
    L.tooltip({ permanent: true, direction: 'center', className: 'sol-tip' })
      .setLatLng(labelPunkt ? L.latLng(labelPunkt.lat, labelPunkt.lng) : layer.getBounds().getCenter())
      .setContent(esc(label)).addTo(markLayer);
    const b = layer.getBounds();
    fly((guess ? b.extend(guess) : b).pad(0.4));
  }

  function showLines(geojson) {
    onPick = null;
    L.geoJSON(geojson, { style: { className: 'mauer', weight: 4 }, interactive: false }).addTo(markLayer);
  }

  // U-Bahn-Linien in ihren Farben (gerade Striche zwischen den Bahnhöfen)
  function showUbahn(linien, nur) {
    for (const [ref, l] of Object.entries(linien)) {
      if (nur && !nur.includes(ref)) continue;
      L.polyline(l.halte.map(([, lat, lon]) => [lat, lon]), { color: l.farbe, weight: 4, opacity: 0.9, interactive: false, className: 'ulinie' }).addTo(markLayer);
    }
  }

  // Haltestellen als kleine Zeichen, U-Bahn rund und Tram eckig wie in den Grafiken, nie nur an der Farbe zu erkennen.
  // Leaflet kennt nur runde Punkte in fester Größe, darum zeichnet Quadrat sich seinen Rand selbst.
  const Quadrat = L.CircleMarker.extend({
    _updatePath() {
      const { x, y } = this._point, r = this._radius;
      this._renderer._setPath(this, this._empty() ? 'M0 0' : `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`);
    },
  });
  function showHalte(ubahn, tram) {
    for (const h of tram) new Quadrat([h.lat, h.lon], { radius: 2.8, weight: 1, className: 'halt-tram', interactive: false }).addTo(markLayer);
    for (const h of ubahn) L.circleMarker([h.lat, h.lon], { radius: 4.2, weight: 1, className: 'halt-u', interactive: false }).addTo(markLayer);
  }

  // Bezirks-Fragen: Die ganze Stadt bleibt im Bild und zeigt, was gezählt wurde: jeden Club, jeden Bahnhof als Punkt.
  // Bäume gibt es nur als Summe pro Bezirk, die Karte hat dann vier Farbstufen (stufen: Bezirk -> 1 bis 4).
  // Der Name steht in der Legende (game.js) und nicht auf der Karte, dort würde er in der Innenstadt alles verdecken.
  function showBezirk(name, { punkte = [], linien, stufen, tipp }) {
    onPick = null;
    setPicked(null);
    const flaeche = (l, className, weight) => L.geoJSON(l.feature, { style: { className, weight }, interactive: false }).addTo(markLayer);
    if (stufen) bezirkLayer.eachLayer((l) => flaeche(l, `stufe k-s${stufen[l.feature.properties.name]}`, 1));
    bezirkLayer.eachLayer((l) => { if (l.feature.properties.name === name) flaeche(l, stufen ? 'solution nur-rand' : 'solution', 3); });
    if (linien) showUbahn(linien);
    // Viele Punkte oder eine kleine Karte: kleinere Punkte
    const radius = (punkte.length > 300 ? 2.2 : punkte.length > 150 ? 2.8 : 3.6) * (map.getSize().x < 500 ? 0.75 : 1);
    for (const [lng, lat] of punkte) L.circleMarker([lat, lng], { radius, weight: 1, className: 'datenpunkt', interactive: false }).addTo(markLayer);
    // Der eigene Tipp bleibt obenauf: ein gemalter Kreis und der Punkt, der zählt
    markLayer.eachLayer((l) => { if (l.options.className === 'zeichnung') l.bringToFront(); });
    if (tipp) L.circleMarker(tipp, { radius: 7, className: 'pin', weight: 3, interactive: false }).addTo(markLayer);
    fly(kiezLayer.getBounds(), { padding: [4, 4] });
  }

  return { init, reset, einpassen, zeichnen, strichAbschliessen, zeigeZeichnungLoesung, linienAbstand, umrissAbstand, mitte, pickBezirk, distanceKm, distanceToLines, distanceToArea, innen, flaechenMitte, bezirkAt, showPoint, showArea, showLines, showUbahn, showHalte, showBezirk };
})();
