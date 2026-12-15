// Karten-Runden: Leaflet-Karte mit allen 97 Ortsteilen (Kiezen), Seen und Flüssen
// und den Bezirksgrenzen. Ein Kiez leuchtet beim Antippen. Ohne Kartenkacheln,
// damit das Spiel ohne fremde Server läuft (nur Leaflet kommt von cdnjs).

const GameMap = (() => {
  let map, kiezLayer, wasserLayer, bezirkLayer, markLayer, guess, onPick, picked, showNames = true;

  function init(elementId, ortsteile, gewaesser, bezirke) {
    map = L.map(elementId, { zoomSnap: 0.25, maxBounds: [[52.25, 12.95], [52.75, 13.95]], zoomControl: false });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('Geoportal Berlin · © OpenStreetMap-Mitwirkende');

    kiezLayer = L.geoJSON(ortsteile, {
      style: { className: 'kiez', weight: 1 },
      onEachFeature: (f, layer) => {
        layer.bindTooltip(f.properties.name, { sticky: true, direction: 'top', className: 'kiez-tip' });
        layer.on('tooltipopen', () => { if (!showNames) layer.closeTooltip(); });
        layer.on('click', (e) => pick(e.latlng, layer));
      },
    }).addTo(map);
    // Wasser liegt über den Kiezen, lässt Klicks aber durch
    wasserLayer = L.geoJSON(gewaesser, { style: { className: 'wasser', weight: 0.8 }, interactive: false }).addTo(map);
    bezirkLayer = L.geoJSON(bezirke, { style: { className: 'bezirk', weight: 2.2, fill: false }, interactive: false }).addTo(map);
    markLayer = L.layerGroup().addTo(map);
    reset();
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
  function reset(callback, namen = true) {
    zeichnenAus();
    onPick = callback;
    guess = null;
    showNames = namen;
    setPicked(null);
    markLayer.clearLayers();
    map.invalidateSize();
    map.fitBounds(kiezLayer.getBounds(), { padding: [4, 4] });
  }

  function pick(latlng, layer) {
    if (!onPick) return;
    guess = latlng;
    setPicked(layer);
    markLayer.clearLayers();
    L.circleMarker(latlng, { radius: 7, className: 'pin', weight: 3 }).addTo(markLayer);
    onPick(latlng);
  }

  // Auswahl per Liste (Tastatur, Screenreader): Mitte des Bezirks
  function pickBezirk(name) {
    const l = bezirkLayer.getLayers().find((x) => x.feature.properties.name === name);
    if (l) pick(l.getBounds().getCenter(), null);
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

  // Lösung zeigen und Malen beenden
  function zeigeZeichnungLoesung() {
    zeichnenAus();
  }

  // Linie in gleichmäßige Punkte zerlegen (alle ca. schritt km)
  function verdichten(ring, schritt = 0.2) {
    const kx = 67.8, ky = 111.2, out = [];
    for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
      const n = Math.max(1, Math.ceil(Math.hypot((x2 - x1) * kx, (y2 - y1) * ky) / schritt));
      for (let k = 0; k < n; k++) out.push({ lng: x1 + ((x2 - x1) * k) / n, lat: y1 + ((y2 - y1) * k) / n });
    }
    return out;
  }

  // Wie gut passt eine gemalte Linie zu einer Fläche (z. B. der Spree)?
  // Mittel aus: wie weit die gemalten Punkte vom Fluss weg sind, und wie weit der Fluss von der Linie weg ist.
  function linienAbstand(punkte, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const gemalt = verdichten(punkte.map((p) => [p.lng, p.lat]));
    if (!gemalt.length) return Infinity;
    const genau = gemalt.reduce((s, p) => s + distanceToArea(p, geometry), 0) / gemalt.length;
    const ziel = polys.flatMap((rings) => verdichten(rings[0], 0.3));
    const linie = [gemalt.map((p) => [p.lng, p.lat])];
    const abdeckung = ziel.reduce((s, p) => s + distanceToLines(p, linie), 0) / ziel.length;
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
    const kx = 67.8, ky = 111.2; // km pro Grad in Berlin
    let min = Infinity;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [x1, y1] = line[i - 1], [x2, y2] = line[i];
        const dx = (x2 - x1) * kx, dy = (y2 - y1) * ky;
        const px = (p.lng - x1) * kx, py = (p.lat - y1) * ky;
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

  // Abstand zu einer (Multi-)Fläche in km: 0, wenn der Punkt drin liegt (oder fast: die Ränder sind vereinfacht)
  function distanceToArea(p, geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    if (polys.some((rings) => insideRing(p, rings[0]) && !rings.slice(1).some((h) => insideRing(p, h)))) return 0;
    const d = distanceToLines(p, polys.flat());
    return d < 0.15 ? 0 : d;
  }

  // In welchem Bezirk liegt ein Punkt?
  function bezirkAt(latlng) {
    const l = bezirkLayer.getLayers().find((x) => insideRing(latlng, x.feature.geometry.coordinates[0]));
    return l ? l.feature.properties.name : null;
  }

  // ----- Lösungen zeigen -----

  function fly(bounds) {
    map.flyToBounds(bounds.pad(0.4), { maxZoom: 13, duration: 0.7 });
  }

  function showPoint(lat, lon, label) {
    onPick = null;
    const t = L.latLng(lat, lon);
    if (guess) L.polyline([guess, t], { className: 'miss', weight: 3, dashArray: '6 6' }).addTo(markLayer);
    L.circleMarker(t, { radius: 9, className: 'target', weight: 3 })
      .bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -8], className: 'sol-tip' })
      .addTo(markLayer);
    fly(L.latLngBounds([t, guess || t]));
  }

  function showArea(feature, label) {
    onPick = null;
    const layer = L.geoJSON(feature, { style: { className: 'solution', weight: 3 }, interactive: false }).addTo(markLayer);
    L.tooltip({ permanent: true, direction: 'center', className: 'sol-tip' })
      .setLatLng(layer.getBounds().getCenter()).setContent(esc(label)).addTo(markLayer);
    const b = layer.getBounds();
    fly(guess ? b.extend(guess) : b);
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

  function showBezirk(name) {
    const l = bezirkLayer.getLayers().find((x) => x.feature.properties.name === name);
    if (l) showArea(l.feature, name);
  }

  return { init, reset, zeichnen, zeigeZeichnungLoesung, linienAbstand, mitte, pickBezirk, distanceKm, distanceToLines, distanceToArea, bezirkAt, showPoint, showArea, showLines, showUbahn, showBezirk };
})();
