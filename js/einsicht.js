// „Was sagt das über Berlin?“: Nach jeder Runde eine Karte oder kleine Grafik aus denselben offenen Daten,
// mit denen gespielt wurde. Alle Zahlen werden hier aus den geladenen Dateien gerechnet, keine steht
// von Hand im Text. Jede Grafik sagt dazu, was die Daten NICHT zeigen, und lässt sich als CSV laden.
// Alle zwölf zusammen stehen auf der Seite „Berlin in 12 Grafiken“ (#grafiken).

const Einsicht = (() => {
  // Welche Grafik nach welcher Runde kommt: passend zu den Fragen der Runde
  const PRO_RUNDE = {
    1: 'mauer_ubahn', 2: 'baum_gattungen', 3: 'vornamen_breite', 4: 'gewaesser_riesen', 5: 'u7_linie', 6: 'badestellen_bezirke',
    7: 'ortsteile_ohne_ubahn', 8: 'maerkte_dauer', 9: 'mauer_ortsteile', 10: 'ortsteile_weite', 11: 'clubs_doener', 12: 'baeume_dichte',
  };

  // So viele Straßenbäume soll Berlin bis Ende 2027 haben: § 6 Berliner Klimaanpassungsgesetz (GVBl. 2025, Nr. 33, S. 542)
  const ZIEL_2027 = 440000;

  // ----- Rechnen -----

  // Kilometer pro Grad bei 52,5° Nord. Flach gerechnet kommt ganz Berlin so auf 891,1 km², genau wie in der Statistik.
  const KX = 67.91, KY = 111.28;
  const teile = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
  function ringFlaeche(r) {
    let s = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * KX * r[i][1] * KY - r[i][0] * KX * r[j][1] * KY;
    return Math.abs(s) / 2;
  }
  function flaeche(g) {
    return teile(g).reduce((s, p) => s + ringFlaeche(p[0]) - p.slice(1).reduce((h, r) => h + ringFlaeche(r), 0), 0);
  }

  // Fläche nach einem Merkmal der Ortsteile zusammengezählt: pro Bezirk, oder früherer Westen und Osten
  const flaechen = {};
  function flaechenNach(merkmal) {
    if (!flaechen[merkmal]) {
      const z = flaechen[merkmal] = {};
      for (const f of D.ORT.features) z[f.properties[merkmal]] = (z[f.properties[merkmal]] || 0) + flaeche(f.geometry);
    }
    return flaechen[merkmal];
  }

  const summe = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const pro = (n, gesamt) => `${fmt(Math.round((n / gesamt) * 100))}\u00a0%`;   // festes Leerzeichen, damit Zahl und % zusammenbleiben
  const absteigend = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const zeile = (label, wert, text = fmt(wert)) => ({ label, wert, text });

  function insideRing(p, ring) {
    let drin = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > p.lat) !== (yj > p.lat) && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) drin = !drin;
    }
    return drin;
  }

  // „05.12.2026“ -> Tagesnummer, zum Rechnen mit Datum. Leeres Enddatum gibt NaN.
  const tag = (s) => { const [d, m, j] = String(s || '').split('.').map(Number); return j ? Date.UTC(j, m - 1, d) / 864e5 : NaN; };
  const datumText = (x) => new Date(x * 864e5).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

  // Der Ring um West-Berlin: Die ersten Stücke in mauer.geojson liegen der Reihe nach, der Rest gehört nicht dazu
  const mauerRing = () => D.MAUER.geometry.coordinates.slice(0, D.MAUER.properties.ring).flat();

  // Ortsteile, die direkt an der Mauer lagen: ein Randpunkt höchstens 200 m von der Mauer weg,
  // oder ein Stück Mauer mitten im Ortsteil. Wird erst gerechnet, wenn die Grafik gebraucht wird.
  function anDerMauer() {
    const linien = D.MAUER.geometry.coordinates;
    const punkte = linien.flat().map(([lng, lat]) => ({ lat, lng }));
    return new Set(D.ORT.features.filter((f) => {
      const polys = teile(f.geometry);
      return polys.flatMap((p) => p[0]).some(([lng, lat]) => GameMap.distanceToLines({ lat, lng }, linien) <= 0.2)
        || punkte.some((p) => polys.some((q) => insideRing(p, q[0])));
    }));
  }

  // Bahnhöfe oder Haltestellen pro Ortsteil. Zwei Bahnhöfe und drei Tram-Haltestellen liegen genau in der Lücke zwischen
  // vereinfachten Grenzen und fehlen hier: Ihre Ortsteile haben noch andere, darum ändert das nicht, wer leer ausgeht.
  function proOrtsteil(halte) {
    const z = new Map(D.ORT.features.map((f) => [f, 0]));
    for (const h of halte) {
      const f = D.ORT.features.find((x) => teile(x.geometry).some((p) => insideRing({ lat: h.lat, lng: h.lon }, p[0])));
      if (f) z.set(f, z.get(f) + 1);
    }
    return z;
  }

  // ----- Bausteine für die Karten -----

  const ort = (art) => (f) => ({ form: f.geometry, art: typeof art === 'function' ? art(f) : art, name: f.properties.name });
  const land = () => D.ORT.features.map((f) => ({ form: f.geometry, art: 'k-land' }));
  const wasser = () => D.GEW.features.map((f) => ({ form: f.geometry, art: 'k-wasser' }));
  const netz = (nur) => Object.entries(D.UB.linien).filter(([ref]) => !nur || ref === nur)
    .map(([, l]) => ({ wege: [l.halte.map(([, lat, lon]) => [lon, lat])], art: 'k-netz' }));
  const bahnhof = (art) => (b) => ({ lng: b.lon, lat: b.lat, art, name: `${b.name} (${b.linien.join(', ')})` });
  const tramHalt = (h) => ({ lng: h.lon, lat: h.lat, art: 'k-tram', eckig: true, name: `${h.name} (Tram ${h.linien.join(', ')})` });
  const tramNetz = () => ({ wege: D.TRAM.strecken.map((s) => s.map((i) => [D.TRAM.halte[i].lon, D.TRAM.halte[i].lat])), art: 'k-tramnetz' });

  // Jede Art gibt { werte (für den Text), dazu gruppen (Balken) oder karte, karten, zeit, kinder + legende, tabelle (für die CSV), quellen }
  // oder null, wenn die Daten die Aussage nicht (mehr) tragen. Dann bleibt die Box einfach weg.
  const ARTEN = {
    mauer_ubahn() {
      const B = D.UB.bahnhoefe, H = D.TRAM.halte, F = flaechenNach('seite'), west = F.West / summe(F);
      const zahl = (liste, seite) => liste.filter((x) => x.seite === seite).length;
      const u = { w: zahl(B, 'West'), o: zahl(B, 'Ost') }, h = { w: zahl(H, 'West'), o: zahl(H, 'Ost') };
      // Nur wenn beide Netze viel ungleicher verteilt sind als die Fläche, trägt die Aussage
      if (u.w / B.length < west + 0.1 || h.o / H.length < 1 - west + 0.1) return null;
      return {
        werte: { u_w: u.w, u_o: u.o, u_n: B.length, t_w: h.w, t_o: h.o, t_n: H.length, p_f: pro(F.West, summe(F)) },
        karte: {
          // Erst alles wie der Osten, darüber die Fläche innerhalb der Mauer. So stimmt es auch in Staaken, das geteilt war.
          flaechen: [...D.ORT.features.map((f) => ({ form: f.geometry, art: 'k-land k-ost' })), { form: { type: 'Polygon', coordinates: [mauerRing()] }, art: 'k-land' }],
          linien: [tramNetz(), ...netz(), { wege: D.MAUER.geometry.coordinates, art: 'k-mauer' }],
          punkte: [...H.map(tramHalt), ...B.map(bahnhof('k-a'))],
          namen: [{ text: t('einsicht.west'), lng: 13.205, lat: 52.424 }, { text: t('einsicht.ost'), lng: 13.672, lat: 52.42, art: 'k-im-osten' }],
        },
        spannend: true,
        spalten: [t('einsicht.im_westen'), t('einsicht.im_osten')],
        legende: [
          { art: 'k-a', text: t('einsicht.ubahnhoefe'), werte: [u.w, u.o] },
          { art: 'k-tram', eckig: true, text: t('einsicht.tramhalte'), werte: [h.w, h.o] },
          { art: 'k-mauer', linie: true, text: t('einsicht.mauer_1989') },
        ],
        tabelle: {
          kopf: ['netz', 'halt', 'linien', 'bezirk', 'seite', 'lat', 'lon'],
          zeilen: [['U-Bahn', B], ['Tram', H]].flatMap(([name, liste]) => liste.map((x) => [name, x.name, x.linien.join(' '), x.bezirk, x.seite, x.lat, x.lon])),
        },
        quellen: ['mauer', 'ubahn', 'ortsteile'],
      };
    },
    baum_gattungen() {
      const G = absteigend(D.BAEUME.gattung), top = G.slice(0, 3), rest = D.BAEUME.total - top.reduce((s, [, n]) => s + n, 0);
      return {
        werte: { p: pro(D.BAEUME.total - rest, D.BAEUME.total), p_a: pro(top[0][1], D.BAEUME.total), a: top[0][0], b: top[1][0], c: top[2][0], n: G.length, ohne: fmt(D.BAEUME.ohne_gattung) },
        gruppen: [{ titel: t('einsicht.strassenbaeume'), zeilen: [...top.map(([g, n]) => zeile(g, n)), zeile(t('einsicht.alle_anderen'), rest)] }],
        tabelle: { kopf: ['gattung', 'strassenbaeume'], zeilen: G },
        quellen: ['baeume'],
      };
    },
    vornamen_breite() {
      // Nur der erste Vorname jedes Kindes, der häufigste zuerst
      const N = absteigend(Object.fromEntries(Object.entries(D.NAMES.names).map(([name, g]) => [name, Object.values(g).reduce((s, v) => s + v[1], 0)]))).filter(([, n]) => n > 0);
      const alle = N.reduce((s, [, n]) => s + n, 0);
      // Name des Kindes, das an dieser Stelle steht, wenn sich alle Kinder nach ihrem Namen aufreihen
      const platzBei = (stelle) => { let i = 0, bis = N[0][1]; while (bis < stelle) bis += N[++i][1]; return i; };
      // 100 Kinder stehen für alle: aus jedem Hundertstel der Reihe eins aus der Mitte
      const STUFEN = [[10, 'top_10'], [100, 'top_100'], [1000, 'top_1000'], [Infinity, 'seltener']];
      const kinder = [...Array(100)].map((_, k) => {
        const i = platzBei(((k + 0.5) / 100) * alle);
        return { art: `k-kind${STUFEN.findIndex(([p]) => i < p) + 1}`, name: t('einsicht.kind_tipp', { name: N[i][0], platz: fmt(i + 1), n: fmt(N[i][1]) }) };
      });
      const zahl = STUFEN.map((_, i) => kinder.filter((x) => x.art === `k-kind${i + 1}`).length);
      return {
        werte: { k: zahl[0], k2: zahl[1], k3: zahl[2], k4: zahl[3], a: N[0][0], a_n: fmt(N[0][1]), h: fmt(platzBei(alle / 2) + 1), n: fmt(N.length) },
        kinder,
        legende: STUFEN.map(([, key], i) => ({ art: `k-kind${i + 1}`, figur: true, text: t(`einsicht.${key}`), wert: fmt(zahl[i]) })),
        tabelle: { kopf: ['platz', 'vorname', 'kinder_2023'], zeilen: N.map(([name, n], i) => [i + 1, name, n]) },
        quellen: ['vornamen'],
      };
    },
    gewaesser_riesen() {
      const g = [...D.GEWN].sort((a, b) => b.ha - a.ha), alle = g.reduce((s, x) => s + x.ha, 0);
      let k = 1, ha = g[0].ha;
      while (k < g.length && ha <= alle / 2) ha += g[k++].ha;
      const riesen = g.slice(0, k).map((x) => x.name);
      return {
        werte: { k, m: fmt(g.length - k), n: fmt(g.length), pf: g.filter((x) => /pfuhl/i.test(x.name)).length, liste: undListe(riesen), mitte: fmt(g[Math.floor(g.length / 2)].ha) },
        karte: {
          flaechen: [...land(), ...D.GEW.features.map((f) => ({ form: f.geometry, art: riesen.includes(f.properties.name) ? 'k-riese' : 'k-wasser', name: f.properties.name }))],
        },
        legende: [
          { art: 'k-riese', flaeche: true, text: t('einsicht.die_riesen', { k }), wert: `${fmt(Math.round(ha))} ha` },
          { art: 'k-wasser', flaeche: true, text: t('einsicht.alle_anderen_n', { n: fmt(g.length - k) }), wert: `${fmt(Math.round(alle - ha))} ha` },
        ],
        tabelle: { kopf: ['gewaesser', 'art', 'hektar'], zeilen: g.map((x) => [x.name, x.art, x.ha]) },
        quellen: ['gewaesser'],
      };
    },
    u7_linie() {
      const h = D.UB.linien.U7.halte, an = D.UB.bahnhoefe.filter((b) => b.linien.includes('U7')), rest = D.UB.bahnhoefe.filter((b) => !b.linien.includes('U7'));
      const laengste = Object.values(D.UB.linien).every((l) => l.halte.length <= h.length);
      if (!laengste || an.some((b) => b.seite !== 'West')) return null;
      return {
        werte: { n: an.length, gesamt: D.UB.bahnhoefe.length, p: pro(an.length, D.UB.bahnhoefe.length), k: new Set(an.map((b) => b.bezirk)).size, von: h[0][0], bis: h.at(-1)[0] },
        karte: {
          flaechen: land(),
          linien: [...netz(), { wege: D.MAUER.geometry.coordinates, art: 'k-mauer k-zart' }, { ...netz('U7')[0], art: 'k-u7' }],
          punkte: [...rest.map(bahnhof('k-klein')), ...an.map(bahnhof('k-a'))],
        },
        legende: [
          { art: 'k-a', text: t('einsicht.an_u7'), wert: fmt(an.length) },
          { art: 'k-klein', text: t('einsicht.andere_linien'), wert: fmt(rest.length) },
          { art: 'k-mauer k-zart', linie: true, text: t('einsicht.mauer_1989') },
        ],
        tabelle: { kopf: ['halt_nr', 'bahnhof', 'bezirk', 'seite'], zeilen: h.map(([name], i) => [i + 1, name, D.BF.get(name).bezirk, D.BF.get(name).seite]) },
        quellen: ['ubahn', 'mauer'],
      };
    },
    badestellen_bezirke() {
      const Z = proBezirk('badestellen'), B = absteigend(Z), drei = B.slice(0, 3), ohne = B.filter(([, n]) => n === 0);
      return {
        werte: { x: drei.reduce((s, [, n]) => s + n, 0), n: D.BADE.length, a: drei[0][0], b: drei[1][0], c: drei[2][0], k: ohne.length },
        karte: {
          flaechen: [...D.BEZIRKE.features.map((f) => ({ form: f.geometry, art: Z[f.properties.name] ? 'k-land k-rand' : 'k-leer k-rand', name: `${f.properties.name}: ${Z[f.properties.name]}` })), ...wasser()],
          punkte: D.BADE.map((b) => ({ lng: b.lon, lat: b.lat, art: 'k-a', name: b.name })),
        },
        legende: [
          { art: 'k-a', text: t('einsicht.badestelle'), wert: fmt(D.BADE.length) },
          { art: 'k-leer k-rand', flaeche: true, text: t('einsicht.ohne_badestelle'), wert: fmt(ohne.length) },
        ],
        tabelle: { kopf: ['bezirk', 'badestellen'], zeilen: B },
        quellen: ['badestellen', 'bezirke'],
      };
    },
    ortsteile_ohne_ubahn() {
      const z = proOrtsteil(D.UB.bahnhoefe), tram = proOrtsteil(D.TRAM.halte), leer = [...z].filter(([, n]) => n === 0), ohne = leer.length;
      const [voll, voll_n] = [...z].sort((a, b) => b[1] - a[1])[0];
      const gross = absteigend(flaechenNach('bezirk'))[0][0];
      if (proBezirk('bahnhoefe')[gross] !== 0) return null;
      return {
        werte: { o: ohne, n: z.size, gross, a: voll.properties.name, a_n: voll_n, tram: leer.filter(([f]) => tram.get(f)).length },
        karte: {
          flaechen: D.ORT.features.map(ort((f) => (z.get(f) ? 'k-mit k-rand' : 'k-land k-rand'))),
          punkte: D.UB.bahnhoefe.map(bahnhof('k-klein')),
        },
        legende: [
          { art: 'k-land k-rand', flaeche: true, text: t('einsicht.ortsteil_ohne'), wert: fmt(ohne) },
          { art: 'k-mit k-rand', flaeche: true, text: t('einsicht.ortsteil_mit'), wert: fmt(z.size - ohne) },
          { art: 'k-klein', text: t('einsicht.ubahnhof'), wert: fmt(D.UB.bahnhoefe.length) },
        ],
        tabelle: { kopf: ['ortsteil', 'bezirk', 'ubahnhoefe', 'tramhaltestellen'], zeilen: [...z].map(([f, n]) => [f.properties.name, f.properties.bezirk, n, tram.get(f)]) },
        quellen: ['ubahn', 'ortsteile'],
      };
    },
    maerkte_dauer() {
      const M = D.WM.map((m) => { const von = tag(m.von), bis = tag(m.bis); return { ...m, ab: von, zu: bis, tage: bis - von + 1 }; });
      const mit = M.filter((m) => m.tage > 0).sort((a, b) => a.ab - b.ab || a.tage - b.tage), kurz = mit.filter((m) => m.tage <= 3);
      // An welchem Tag laufen die meisten kurzen Märkte gleichzeitig?
      const offen = (x) => kurz.filter((m) => m.ab <= x && x <= m.zu).length;
      const voll = kurz.map((m) => m.ab).sort((a, b) => offen(b) - offen(a) || a - b)[0];
      const lang = mit.filter((m) => m.tage >= 30).length;
      return {
        werte: { k: kurz.length, n: mit.length, l: lang, m: offen(voll), datum: datumText(voll), ohne: M.length - mit.length },
        zeit: mit.map((m) => ({ von: m.ab, bis: m.zu, art: m.tage <= 3 ? 'k-a' : 'k-lang', name: `${m.name}: ${m.tage === 1 ? m.von : `${m.von} bis ${m.bis}`}` })),
        legende: [
          { art: 'k-a', balken: true, text: t('einsicht.kurz'), wert: fmt(kurz.length) },
          { art: 'k-lang', balken: true, text: t('einsicht.lang'), wert: fmt(mit.length - kurz.length) },
          { art: 'k-wochenende', flaeche: true, text: t('einsicht.wochenende') },
        ],
        tabelle: { kopf: ['markt', 'bezirk', 'von', 'bis', 'tage'], zeilen: M.map((m) => [m.name, m.bezirk_laut_karte, m.von, m.bis, m.tage > 0 ? m.tage : '']) },
        quellen: ['weihnachtsmaerkte'],
      };
    },
    mauer_ortsteile() {
      const an = anDerMauer(), n = D.ORT.features.length, k = an.size;
      return {
        werte: { k, n, p: pro(k, n) },
        karte: {
          flaechen: D.ORT.features.map(ort((f) => (an.has(f) ? 'k-gold k-rand' : 'k-land k-rand'))),
          linien: [{ wege: D.MAUER.geometry.coordinates, art: 'k-mauer' }],
        },
        legende: [
          { art: 'k-gold k-rand', flaeche: true, text: t('einsicht.an_mauer'), wert: fmt(k) },
          { art: 'k-land k-rand', flaeche: true, text: t('einsicht.nicht_mauer'), wert: fmt(n - k) },
          { art: 'k-mauer', linie: true, text: t('einsicht.mauer_1989') },
        ],
        tabelle: { kopf: ['ortsteil', 'bezirk', 'an_der_mauer'], zeilen: D.ORT.features.map((f) => [f.properties.name, f.properties.bezirk, an.has(f) ? 'ja' : 'nein']) },
        quellen: ['mauer', 'ortsteile'],
      };
    },
    ortsteile_weite() {
      const F = [...D.ORT.features].sort((a, b) => a.properties.km - b.properties.km), fern = F.at(-1).properties;
      const STUFEN = [[0, 5, 'km_0_5'], [5, 10, 'km_5_10'], [10, 15, 'km_10_15'], [15, Infinity, 'km_15']];
      const stufe = (km) => STUFEN.findIndex(([a, b]) => km >= a && km < b);
      const zahl = STUFEN.map((_, i) => F.filter((f) => stufe(f.properties.km) === i).length);
      return {
        werte: { k: zahl[2] + zahl[3], n: F.length, fern: fern.name, fern_km: km1(fern.km) },
        karte: {
          flaechen: D.ORT.features.map((f) => ({ ...ort(`k-s${stufe(f.properties.km) + 1} k-rand`)(f), name: `${f.properties.name}, ${km1(f.properties.km)} km` })),
          punkte: [{ lng: ALEX.lng, lat: ALEX.lat, art: 'k-alex', eckig: true, name: 'Alexanderplatz' }],
        },
        legende: STUFEN.map(([, , key], i) => ({ art: `k-s${i + 1} k-rand`, flaeche: true, text: t(`einsicht.${key}`), wert: fmt(zahl[i]) })),
        tabelle: { kopf: ['ortsteil', 'bezirk', 'km_vom_alexanderplatz'], zeilen: F.map((f) => [f.properties.name, f.properties.bezirk, f.properties.km]) },
        quellen: ['ortsteile'],
      };
    },
    clubs_doener() {
      if (!D.OSM?.punkte) return null;
      const C = D.OSM.clubs, K = D.OSM.doener, [a, b] = absteigend(C);
      if (Math.min(...Object.values(K)) === 0) return null;
      const c = a[1] + b[1], d = K[a[0]] + K[b[0]], punkt = (art, eckig) => ([lng, lat]) => ({ lng, lat, art, eckig });
      return {
        werte: { a: a[0], b: b[0], p_c: pro(c, summe(C)), p_d: pro(d, summe(K)) },
        karte: {
          flaechen: D.BEZIRKE.features.map((f) => ({ form: f.geometry, art: 'k-land k-rand', name: t('einsicht.clubs_doener_tipp', { b: f.properties.name, c: C[f.properties.name], d: K[f.properties.name] }) })),
          punkte: [...D.OSM.punkte.doener.map(punkt('k-doener', true)), ...D.OSM.punkte.clubs.map(punkt('k-a'))],
        },
        legende: [
          { art: 'k-a', text: t('einsicht.club'), wert: fmt(summe(C)) },
          { art: 'k-doener', eckig: true, text: t('einsicht.doenerladen'), wert: fmt(summe(K)) },
        ],
        tabelle: { kopf: ['bezirk', 'clubs', 'doenerlaeden'], zeilen: absteigend(C).map(([x, n]) => [x, n, K[x]]) },
        quellen: ['osm', 'bezirke'],
      };
    },
    baeume_dichte() {
      const T = D.BAEUME.bezirk, F = flaechenNach('bezirk'), rund10 = (x) => fmt(Math.round(x / 10) * 10);
      const dichte = Object.fromEntries(Object.entries(T).map(([b, n]) => [b, n / F[b]]));
      const letzter = absteigend(T).at(-1)[0], n = Object.keys(T).length;
      if (absteigend(dichte)[0][0] !== letzter) return null;
      const form = D.BEZIRKE.features.find((f) => f.properties.name === letzter).geometry;
      // Vier gleich breite Stufen vom kleinsten bis zum größten Wert, für beide Karten gleich gebaut
      const karte = (titel, werte, text) => {
        const v = Object.values(werte), min = Math.min(...v), stufe = (x) => Math.min(4, 1 + Math.floor((4 * (x - min)) / (Math.max(...v) - min)));
        return {
          titel,
          flaechen: [...D.BEZIRKE.features.map((f) => ({ form: f.geometry, art: `k-s${stufe(werte[f.properties.name])} k-rand`, name: `${f.properties.name}: ${text(werte[f.properties.name])}` })),
            { form, art: 'k-um' }],
        };
      };
      return {
        werte: { a: letzter, a_n: fmt(T[letzter]), a_d: rund10(dichte[letzter]), n, gesamt: fmt(D.BAEUME.total), fehlt: fmt(Math.max(0, ZIEL_2027 - D.BAEUME.total)) },
        karten: [karte(t('einsicht.platz_gesamt', { platz: n }), T, fmt), karte(t('einsicht.platz_km2', { platz: 1 }), dichte, rund10)],
        legende: [
          { art: 'k-um', flaeche: true, text: letzter },
          { art: 'k-s1 k-rand', flaeche: true, text: t('einsicht.wenige') },
          { art: 'k-s4 k-rand', flaeche: true, text: t('einsicht.viele') },
        ],
        tabelle: { kopf: ['bezirk', 'strassenbaeume', 'km2', 'strassenbaeume_pro_km2'], zeilen: absteigend(T).map(([b, x]) => [b, x, F[b].toFixed(1), Math.round(dichte[b])]) },
        quellen: ['baeume', 'bezirke', 'ortsteile'],
      };
    },
  };

  // ----- Karte zeichnen (SVG, ohne Kartenkacheln) -----

  const ALEX = { lng: 13.4132, lat: 52.5219 };
  const MASS = 10, LUFT = 8;                      // 10 Einheiten = 1 km, 8 Einheiten Luft am Rand
  let rahmen = null;
  function kartenRahmen() {
    if (!rahmen) {
      const p = D.ORT.features.flatMap((f) => f.geometry.coordinates.flat(2));
      const lng = p.map((q) => q[0]), lat = p.map((q) => q[1]);
      const x0 = Math.min(...lng), y1 = Math.max(...lat);
      rahmen = { x0, y1, b: (Math.max(...lng) - x0) * KX * MASS + 2 * LUFT, h: (y1 - Math.min(...lat)) * KY * MASS + 2 * LUFT };
    }
    return rahmen;
  }
  function inKarte([lng, lat]) {
    const { x0, y1 } = kartenRahmen();
    return [(lng - x0) * KX * MASS + LUFT, (y1 - lat) * KY * MASS + LUFT];
  }
  const xy = (p) => inKarte(p).map((v) => v.toFixed(1)).join(' ');

  // Ein Zeichen als Pfad: Kreis oder Quadrat. So hängt die Bedeutung nie nur an der Farbe.
  const GROESSE = { 'k-klein': 2, 'k-doener': 1.9, 'k-tram': 2.1, 'k-alex': 5 };
  function zeichen(x, y, art, eckig) {
    const r = GROESSE[art] || 3.6;
    return eckig ? `M${(x - r).toFixed(1)} ${(y - r).toFixed(1)}h${2 * r}v${2 * r}h${-2 * r}z`
      : `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  }

  function kartenSvg({ flaechen: fl = [], linien = [], punkte = [], namen = [] }, alt) {
    const { b, h } = kartenRahmen();
    const form = (g) => teile(g).flat().map((r) => `M${r.map(xy).join('L')}Z`).join('');
    // Punkte derselben Art liegen in einem einzigen Pfad: 800 Läden sind so ein Element statt 800
    const arten = new Map();
    for (const p of punkte) arten.set(p.art, (arten.get(p.art) || '') + zeichen(...inKarte([p.lng, p.lat]), p.art, p.eckig));
    return `<svg viewBox="0 0 ${b.toFixed(0)} ${h.toFixed(0)}" role="img" aria-label="${esc(alt)}">`
      + `<g class="k-flaechen">${fl.map((f) => `<path class="${f.art}" d="${form(f.form)}"${f.name ? ` data-n="${esc(f.name)}"` : ''}/>`).join('')}</g>`
      + linien.map((l) => `<path class="${l.art}" d="${l.wege.map((w) => `M${w.map(xy).join('L')}`).join('')}"/>`).join('')
      + [...arten].map(([art, d]) => `<path class="${art}" d="${d}"/>`).join('')
      + namen.map((n) => { const [x, y] = inKarte([n.lng, n.lat]); return `<text class="k-name ${n.art || ''}" x="${x.toFixed(0)}" y="${y.toFixed(0)}">${esc(n.text)}</text>`; }).join('')
      + '<circle class="k-wahl" r="7" hidden/></svg>';
  }

  // Zeitstrahl: ein Strich pro Markt, Wochenenden grau hinterlegt. Die Achse endet am 6. Januar;
  // was länger läuft, geht bis zum Rand und bekommt eine Spitze.
  function zeitSvg(reihen, alt) {
    const HOCH = 7, OBEN = 24, b = 456, von = Math.min(...reihen.map((x) => x.von)), bis = tag(`06.01.${new Date(Math.max(...reihen.map((x) => x.von)) * 864e5).getUTCFullYear() + 1}`);
    const h = OBEN + reihen.length * HOCH + 6, x = (d) => ((d - von) / (bis + 1 - von)) * b, tage = [...Array(bis - von + 1)].map((_, i) => von + i);
    const datum = (d) => new Date(d * 864e5), wochenende = tage.filter((d) => datum(d).getUTCDay() === 6);
    const marken = tage.filter((d) => [1, 15].includes(datum(d).getUTCDate()));
    return `<svg viewBox="0 0 ${b} ${h}" role="img" aria-label="${esc(alt)}">`
      + wochenende.map((d) => `<rect class="k-wochenende" x="${x(d).toFixed(1)}" y="${OBEN - 4}" width="${(x(d + 2) - x(d)).toFixed(1)}" height="${h - OBEN + 4}"/>`).join('')
      + marken.map((d) => `<text class="k-achse" x="${x(d).toFixed(1)}" y="12">${datum(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</text>`).join('')
      + reihen.map((r, i) => {
        const y = OBEN + i * HOCH, x0 = x(r.von), x1 = Math.min(b - 1, x(r.bis + 1)), ueber = r.bis > bis;
        return `<g data-n="${esc(r.name)}"><rect class="k-treffer" x="0" y="${y}" width="${b}" height="${HOCH}"/>`
          + `<path class="${r.art}" d="M${x0.toFixed(1)} ${y + 1}H${(ueber ? x1 - 4 : x1).toFixed(1)}${ueber ? `L${x1} ${y + 3.5}L${x1 - 4} ${y + 6}` : 'v5'}H${x0.toFixed(1)}z"/></g>`;
      }).join('') + '</svg>';
  }

  // Pixelfigur, 7 breit und 10 hoch, als Umriss: s ist die Kantenlänge eines Pixels
  const FIGUR = 'M2 0H5V1H6V3H5V4H6V5H7V7H6V6H5V10H4V8H3V10H2V6H1V7H0V5H1V4H2V3H1V1H2Z';
  const figur = (x, y, s, art) => `<path class="${art}" transform="translate(${x} ${y}) scale(${s})" d="${FIGUR}"/>`;

  // 100 Kinder in Zehnerreihen, vom häufigsten zum seltensten Namen
  function kinderSvg(kinder, alt) {
    const B = 45, H = 40, S = 3.2;
    return `<svg viewBox="0 0 ${10 * B} ${10 * H}" role="img" aria-label="${esc(alt)}">${kinder.map((k, i) => {
      const x = (i % 10) * B, y = Math.floor(i / 10) * H;
      return `<g data-n="${esc(k.name)}"><rect class="k-treffer" x="${x}" y="${y}" width="${B}" height="${H}"/>${figur(x + (B - 7 * S) / 2, y + (H - 10 * S) / 2, S, k.art)}</g>`;
    }).join('')}</svg>`;
  }

  // Mit spalten wird aus der Legende eine kleine Tabelle, der größere Wert jeder Zeile ist fett
  function legendeHtml(legende, spalten) {
    const form = (l) => (l.figur ? figur(3, 0.5, 1.45, l.art) : l.linie ? `<path class="${l.art}" d="M1 8h14"/>` : l.balken ? `<path class="${l.art}" d="M1 5h14v6h-14z"/>` : l.flaeche ? `<rect class="${l.art}" x="2" y="2" width="12" height="12" rx="2"/>` : `<path class="${l.art}" d="${zeichen(8, 8, l.art, l.eckig)}"/>`);
    const bild = (l) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${form(l)}</svg>`;
    if (spalten) {
      const wert = (l) => (n) => `<td>${n === Math.max(...l.werte) ? `<b>${fmt(n)}</b>` : fmt(n)}</td>`;
      return `<table class="legende"><thead><tr><td></td>${spalten.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${legende.map((l) => `<tr><th scope="row"${l.werte ? '' : ` colspan="${spalten.length + 1}"`}>${bild(l)}${esc(l.text)}</th>${(l.werte || []).map(wert(l)).join('')}</tr>`).join('')}</tbody></table>`;
    }
    return `<ul class="legende">${legende.map((l) => `<li>${bild(l)}<span>${esc(l.text)}</span>${l.wert ? `<b>${esc(l.wert)}</b>` : ''}</li>`).join('')}</ul>`;
  }

  // Maus drüber oder antippen: Name des nächsten Punkts, sonst der Fläche. Die Punkte sind zum genauen Treffen zu klein.
  function tippAnschalten(el, punkte = []) {
    const svg = el.querySelector('svg'), tipp = el.querySelector('.karten-tipp'), wahl = el.querySelector('.k-wahl');
    const benannt = punkte.filter((p) => p.name).map((p) => ({ name: p.name, ort: inKarte([p.lng, p.lat]) }));
    const { width: b, height: h } = svg.viewBox.baseVal;
    const aus = () => { tipp.hidden = true; wahl?.setAttribute('hidden', ''); };
    const an = (e) => {
      const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * b, y = ((e.clientY - r.top) / r.height) * h;
      let nah = null, d = 13;
      for (const p of benannt) { const a = Math.hypot(p.ort[0] - x, p.ort[1] - y); if (a < d) { d = a; nah = p; } }
      const name = nah ? nah.name : e.target.closest?.('[data-n]')?.dataset.n;
      if (!name) return aus();
      const [px, py] = nah ? nah.ort : [x, y];
      if (nah) { wahl.setAttribute('cx', px); wahl.setAttribute('cy', py); wahl.removeAttribute('hidden'); } else wahl?.setAttribute('hidden', '');
      tipp.textContent = name;
      tipp.hidden = false;
      tipp.style.left = `${Math.min(82, Math.max(18, (px / b) * 100))}%`;
      tipp.style.top = `${(py / h) * 100}%`;
    };
    svg.addEventListener('pointermove', an);
    svg.addEventListener('pointerdown', an);
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') aus(); });
  }

  // Runde 1: Erst liegen nur die beiden Netze da, dann zeichnet sich zwischen ihnen die Mauer, dann kommen West und Ost dazu.
  // Läuft einmal, sobald die Karte im Bild ist. Mit „weniger Bewegung“ steht alles gleich fertig da.
  let masken = 0;
  function enthuellen(bild) {
    const mauer = bild.querySelector('.k-mauer');
    if (!mauer || matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return;
    const id = `mauer-${++masken}`, ring = mauerRing().map(xy).join('L');
    // Eine Maske fährt den Ring einmal ab, dahinter erscheint die Mauer
    mauer.insertAdjacentHTML('beforebegin', `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="600" height="600"><path class="k-spur" pathLength="1" d="M${ring}"/></mask>`);
    mauer.setAttribute('mask', `url(#${id})`);
    bild.classList.add('verdeckt');
    const wache = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      wache.disconnect();
      setTimeout(() => bild.classList.remove('verdeckt'), 1400);
    }, { threshold: 0.6 });
    wache.observe(bild);
  }

  // ----- Zeigen -----

  function balken(zeilen) {
    const max = Math.max(...zeilen.map((z) => z.wert), 1e-9);
    return `<ul class="bars">${zeilen.map((z, i) => `<li style="--i:${i}"><span>${esc(z.label)}</span><i style="--w:${(z.wert / max) * 100}%"></i><b>${esc(z.text)}</b></li>`).join('')}</ul>`;
  }

  function quellenText(keys) {
    return keys.map((k) => D.R.quellen[k]).filter(Boolean)
      .map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.titel)}</a>`).join(' · ');
  }

  // Die Zahlen hinter der Grafik zum Weiterrechnen: CSV mit Komma, UTF-8, Punkt als Dezimalzeichen
  function csvLink(nr, { kopf, zeilen }) {
    const feld = (x) => (/[",\n]/.test(String(x ?? '')) ? `"${String(x).replace(/"/g, '""')}"` : String(x ?? ''));
    const text = [kopf, ...zeilen].map((z) => z.map(feld).join(',')).join('\n');
    return `<a class="csv" download="wissenschacht-runde-${nr}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(`${text}\n`)}">${t('einsicht.csv')}</a>`;
  }

  // Füllt das Element mit der Grafik zur Runde nr. Ohne passende Daten bleibt es versteckt.
  // titel=false lässt die Zeile „Was sagt das über Berlin?“ weg (auf der Seite mit allen Grafiken steht dort die Frage).
  function zeigen(nr, el, titel = true) {
    const art = PRO_RUNDE[nr];
    let e = null;
    try { e = art && ARTEN[art](); } catch { e = null; }   // eine Grafik darf nie das Ergebnis kaputt machen
    el.hidden = !e;
    if (!e) { el.innerHTML = ''; return false; }
    const roh = (teil) => { const s = t(`einsicht.${art}.${teil}`, e.werte); return s.startsWith('einsicht.') ? '' : s; };
    const txt = (teil) => ohneTrennung(roh(teil));
    const satz = (teil) => (txt(teil) ? `<p class="einsicht-warum"><b>${t(`einsicht.${teil}`)}</b> ${txt(teil)}</p>` : '');
    const worte = `${titel ? `<p class="label">${t('einsicht.titel')}</p>` : ''}<h3 class="einsicht-kopf">${txt('kopf')}</h3><p class="einsicht-text">${txt('text')}</p>`;
    const grund = `${satz('warum')}${satz('heute')}`;
    const fuss = `<div class="einsicht-fuss">${grund ? `<div>${grund}</div>` : ''}<div><p class="einsicht-grenze">${txt('grenze')}</p>`
      + `<p class="einsicht-quelle">${t('einsicht.offene_daten')} ${quellenText(e.quellen)} · ${csvLink(nr, e.tabelle)}</p></div></div>`;
    const zeichnen = (k, alt) => (e.zeit ? zeitSvg(e.zeit, alt) : e.kinder ? kinderSvg(e.kinder, alt) : kartenSvg(k, `${k.titel ? `${k.titel}. ` : ''}${alt}`));
    const bilder = e.karten || (e.karte ? [e.karte] : e.zeit || e.kinder ? [{}] : []);
    const bild = (k) => `<div class="mini-karte">${k.titel ? `<p class="einsicht-titel">${esc(k.titel)}</p>` : ''}<div class="mini-bild">${zeichnen(k, roh('alt'))}<span class="karten-tipp" aria-hidden="true" hidden></span></div></div>`;
    el.classList.toggle('mit-karte', bilder.length === 1);
    el.classList.toggle('mit-karten', bilder.length > 1);
    el.innerHTML = bilder.length
      ? `<div class="einsicht-worte">${worte}</div>${bilder.map(bild).join('')}<div class="einsicht-mehr">${legendeHtml(e.legende, e.spalten)}<p class="einsicht-tipp">${t('einsicht.antippen')}</p></div>${fuss}`
      : `${worte}<div class="einsicht-gruppen">${e.gruppen.map((g) => `<div><p class="einsicht-titel">${esc(g.titel)}</p>${balken(g.zeilen)}</div>`).join('')}</div>${fuss}`;
    el.querySelectorAll('.mini-bild').forEach((x, i) => tippAnschalten(x, bilder[i].punkte));
    if (e.spannend) enthuellen(el.querySelector('.mini-bild'));
    return true;
  }

  return { zeigen, ARTEN, PRO_RUNDE, flaechenNach };
})();
