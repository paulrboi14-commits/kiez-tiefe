// „Was sagt das über Berlin?“: Nach jeder Runde eine kleine Grafik aus denselben offenen Daten,
// mit denen gespielt wurde. Alle Zahlen werden hier aus den geladenen Dateien gerechnet, keine steht
// von Hand im Text. Jede Grafik sagt dazu, was die Daten NICHT zeigen.

const Einsicht = (() => {
  // Welche Grafik nach welcher Runde kommt: passend zu den Fragen der Runde
  const PRO_RUNDE = {
    1: 'ubahn_flaeche', 2: 'baum_gattungen', 3: 'baum_selten', 4: 'gewaesser_riesen', 5: 'u7_bezirke', 6: 'badestellen_bezirke',
    7: 'ubahn_mitte', 8: 'maerkte_dauer', 9: 'mauer_ortsteile', 10: 'ortsteile_weite', 11: 'clubs_doener', 12: 'baeume_dichte',
  };

  // ----- Rechnen -----

  // Fläche in km², flach gerechnet: Bei Berlins Größe weicht das um weniger als ein Prozent ab
  const KX = 111.32 * Math.cos((52.5 * Math.PI) / 180), KY = 110.57;
  function ringFlaeche(r) {
    let s = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * KX * r[i][1] * KY - r[i][0] * KX * r[j][1] * KY;
    return Math.abs(s) / 2;
  }
  function flaeche(g) {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return polys.reduce((s, p) => s + ringFlaeche(p[0]) - p.slice(1).reduce((h, r) => h + ringFlaeche(r), 0), 0);
  }

  // Fläche pro Bezirk: die ALKIS-Ortsteile (daten.berlin.de) zusammengezählt
  let flaechen = null;
  function bezirksFlaechen() {
    if (!flaechen) {
      flaechen = {};
      for (const f of D.ORT.features) flaechen[f.properties.bezirk] = (flaechen[f.properties.bezirk] || 0) + flaeche(f.geometry);
    }
    return flaechen;
  }

  const summe = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const pro = (n, gesamt) => `${fmt(Math.round((n / gesamt) * 100))} %`;
  const absteigend = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const zeile = (label, wert, text = fmt(wert)) => ({ label, wert, text });
  const km2 = (x) => `${fmt(Math.round(x))} km²`;

  // Ortsteile, die direkt an der Mauer lagen: ein Randpunkt höchstens 200 m von der Mauer weg,
  // oder ein Stück Mauer mitten im Ortsteil. Wird erst gerechnet, wenn Runde 9 vorbei ist.
  function anDerMauer() {
    const linien = D.MAUER.geometry.coordinates;
    const punkte = linien.flat().map(([lng, lat]) => ({ lat, lng }));
    return D.ORT.features.filter((f) => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const rand = polys.flatMap((p) => p[0]);
      return rand.some(([lng, lat]) => GameMap.distanceToLines({ lat, lng }, linien) <= 0.2)
        || punkte.some((p) => polys.some((q) => insideRing(p, q[0])));
    });
  }
  function insideRing(p, ring) {
    let drin = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > p.lat) !== (yj > p.lat) && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) drin = !drin;
    }
    return drin;
  }

  // Jede Art gibt { werte (für den Text), gruppen: [{ titel, zeilen }], quellen } oder null, wenn die Daten
  // die Aussage nicht (mehr) tragen. Dann bleibt die Box einfach weg.
  const ARTEN = {
    ubahn_flaeche() {
      const F = bezirksFlaechen(), B = proBezirk('bahnhoefe');
      const [gross] = absteigend(F)[0], [meiste, n] = absteigend(B)[0];
      if (B[gross] !== 0) return null;
      return {
        werte: { a: gross, a_km: Math.round(F[gross]), anteil: pro(F[gross], summe(F)), b: meiste, b_n: n, b_km: Math.round(F[meiste]) },
        gruppen: [
          { titel: t('einsicht.flaeche'), zeilen: [zeile(gross, F[gross], km2(F[gross])), zeile(meiste, F[meiste], km2(F[meiste]))] },
          { titel: t('einsicht.ubahnhoefe'), zeilen: [zeile(gross, 0), zeile(meiste, n)] },
        ],
        quellen: ['ortsteile', 'ubahn'],
      };
    },
    baum_gattungen() {
      const G = absteigend(D.BAEUME.gattung), top = G.slice(0, 3), rest = D.BAEUME.total - top.reduce((s, [, n]) => s + n, 0);
      return {
        werte: { p: pro(D.BAEUME.total - rest, D.BAEUME.total), a: top[0][0], b: top[1][0], c: top[2][0], n: G.length, ohne: fmt(D.BAEUME.ohne_gattung) },
        gruppen: [{ titel: t('einsicht.strassenbaeume'), zeilen: [...top.map(([g, n]) => zeile(g, n)), zeile(t('einsicht.alle_anderen'), rest)] }],
        quellen: ['baeume'],
      };
    },
    baum_selten() {
      const G = Object.values(D.BAEUME.gattung);
      const unter = G.filter((n) => n < 100).length, mittel = G.filter((n) => n >= 100 && n < 10000).length, viel = G.filter((n) => n >= 10000).length;
      return {
        werte: { n: G.length, k: unter },
        gruppen: [{ titel: t('einsicht.gattungen'), zeilen: [zeile(t('einsicht.unter_100'), unter), zeile(t('einsicht.bis_10000'), mittel), zeile(t('einsicht.ab_10000'), viel)] }],
        quellen: ['baeume'],
      };
    },
    gewaesser_riesen() {
      const g = [...D.GEWN].sort((a, b) => b.ha - a.ha), alle = g.reduce((s, x) => s + x.ha, 0);
      let k = 1;
      while (k < g.length && g.slice(0, k).reduce((s, x) => s + x.ha, 0) <= alle / 2) k++;
      const rest = alle - g.slice(0, k).reduce((s, x) => s + x.ha, 0);
      return {
        werte: { k, m: fmt(g.length - k) },
        gruppen: [{ titel: t('einsicht.hektar'), zeilen: [...g.slice(0, k).map((x) => zeile(x.name, x.ha, fmt(Math.round(x.ha)))), zeile(t('einsicht.alle_anderen_n', { n: fmt(g.length - k) }), rest, fmt(Math.round(rest)))] }],
        quellen: ['gewaesser'],
      };
    },
    u7_bezirke() {
      const h = D.UB.linien.U7.halte, z = {};
      for (const [name] of h) { const b = D.BF.get(name)?.bezirk; if (b) z[b] = (z[b] || 0) + 1; }
      return {
        werte: { n: h.length, gesamt: D.UB.bahnhoefe.length, k: Object.keys(z).length, von: h[0][0], bis: h.at(-1)[0] },
        gruppen: [{ titel: t('einsicht.u7_titel'), zeilen: absteigend(z).map(([b, n]) => zeile(b, n)) }],
        quellen: ['ubahn'],
      };
    },
    badestellen_bezirke() {
      const B = absteigend(proBezirk('badestellen')), drei = B.slice(0, 3);
      return {
        werte: { x: drei.reduce((s, [, n]) => s + n, 0), n: D.BADE.length, a: drei[0][0], b: drei[1][0], c: drei[2][0], k: B.filter(([, n]) => n === 0).length },
        gruppen: [{ titel: t('einsicht.badestellen'), zeilen: B.filter(([, n]) => n > 0).map(([b, n]) => zeile(b, n)) }],
        quellen: ['badestellen'],
      };
    },
    ubahn_mitte() {
      const F = bezirksFlaechen(), B = absteigend(proBezirk('bahnhoefe')), [a, b] = B;
      const n = a[1] + b[1], gesamt = D.UB.bahnhoefe.length, f = F[a[0]] + F[b[0]], fg = summe(F);
      return {
        werte: { a: a[0], b: b[0], n, gesamt, p_f: pro(f, fg) },
        gruppen: [{ titel: t('einsicht.anteil_zwei', { a: a[0], b: b[0] }), zeilen: [zeile(t('einsicht.an_ubahnhoefen'), n / gesamt, pro(n, gesamt)), zeile(t('einsicht.an_flaeche'), f / fg, pro(f, fg))] }],
        quellen: ['ubahn', 'ortsteile'],
      };
    },
    maerkte_dauer() {
      const datum = (s) => { const [d, m, j] = String(s || '').split('.').map(Number); return j ? Date.UTC(j, m - 1, d) : NaN; };
      const tage = D.WM.map((m) => (datum(m.bis) - datum(m.von)) / 864e5 + 1).filter((x) => x > 0);
      const kurz = tage.filter((x) => x <= 3).length, mittel = tage.filter((x) => x > 3 && x < 30).length, lang = tage.filter((x) => x >= 30).length;
      return {
        werte: { k: kurz, n: tage.length, ohne: D.WM.length - tage.length },
        gruppen: [{ titel: t('einsicht.maerkte_titel'), zeilen: [zeile(t('einsicht.tage_1_3'), kurz), zeile(t('einsicht.tage_4_29'), mittel), zeile(t('einsicht.tage_30'), lang)] }],
        quellen: ['weihnachtsmaerkte'],
      };
    },
    mauer_ortsteile() {
      const k = anDerMauer().length, n = D.ORT.features.length;
      return {
        werte: { k, n, p: pro(k, n) },
        gruppen: [{ titel: t('einsicht.ortsteile'), zeilen: [zeile(t('einsicht.an_mauer'), k), zeile(t('einsicht.nicht_mauer'), n - k)] }],
        quellen: ['mauer', 'ortsteile'],
      };
    },
    ortsteile_weite() {
      const km = D.ORT.features.map((f) => f.properties.km), n = km.length;
      const bis = (a, b) => km.filter((x) => x >= a && x < b).length;
      return {
        werte: { k: bis(10, Infinity), n },
        gruppen: [{ titel: t('einsicht.ortsteile'), zeilen: [zeile(t('einsicht.km_0_5'), bis(0, 5)), zeile(t('einsicht.km_5_10'), bis(5, 10)), zeile(t('einsicht.km_10_15'), bis(10, 15)), zeile(t('einsicht.km_15'), bis(15, Infinity))] }],
        quellen: ['ortsteile'],
      };
    },
    clubs_doener() {
      if (!D.OSM) return null;
      const C = D.OSM.clubs, K = D.OSM.doener, [a, b] = absteigend(C);
      if (Math.min(...Object.values(K)) === 0) return null;
      const c = a[1] + b[1], d = K[a[0]] + K[b[0]];
      return {
        werte: { a: a[0], b: b[0], p_c: pro(c, summe(C)), p_d: pro(d, summe(K)) },
        gruppen: [{ titel: t('einsicht.anteil_zwei', { a: a[0], b: b[0] }), zeilen: [zeile(t('einsicht.clubs'), c / summe(C), pro(c, summe(C))), zeile(t('einsicht.doener'), d / summe(K), pro(d, summe(K)))] }],
        quellen: ['osm'],
      };
    },
    baeume_dichte() {
      const T = D.BAEUME.bezirk, F = bezirksFlaechen(), dichte = (b) => T[b] / F[b];
      const wenigste = absteigend(T).at(-1)[0], meiste = absteigend(T)[0][0], groesste = absteigend(F)[0][0];
      const dichteste = Object.keys(T).sort((x, y) => dichte(y) - dichte(x))[0];
      if (dichteste !== wenigste) return null;
      const drei = [...new Set([wenigste, meiste, groesste])];
      return {
        werte: { a: wenigste, a_d: fmt(Math.round(dichte(wenigste) / 10) * 10) },
        gruppen: [
          { titel: t('einsicht.strassenbaeume'), zeilen: drei.map((b) => zeile(b, T[b])) },
          { titel: t('einsicht.pro_km2'), zeilen: drei.map((b) => zeile(b, dichte(b), fmt(Math.round(dichte(b) / 10) * 10))) },
        ],
        quellen: ['baeume', 'ortsteile'],
      };
    },
  };

  // ----- Zeigen -----

  function balken(zeilen) {
    const max = Math.max(...zeilen.map((z) => z.wert), 1e-9);
    return `<ul class="bars">${zeilen.map((z, i) => `<li style="--i:${i}"><span>${esc(z.label)}</span><i style="--w:${(z.wert / max) * 100}%"></i><b>${esc(z.text)}</b></li>`).join('')}</ul>`;
  }

  function quellenText(keys) {
    return keys.map((k) => D.R.quellen[k]).filter(Boolean)
      .map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.titel)}</a>`).join(' · ');
  }

  // Füllt das Element mit der Grafik zur Runde nr. Ohne passende Daten bleibt es versteckt.
  function zeigen(nr, el) {
    const art = PRO_RUNDE[nr];
    let e = null;
    try { e = art && ARTEN[art](); } catch { e = null; }   // eine Grafik darf nie das Ergebnis kaputt machen
    el.hidden = !e;
    if (!e) { el.innerHTML = ''; return; }
    el.innerHTML = `<p class="label">${t('einsicht.titel')}</p>`
      + `<p class="einsicht-text">${t(`einsicht.${art}.text`, e.werte)}</p>`
      + `<div class="einsicht-gruppen">${e.gruppen.map((g) => `<div><p class="einsicht-titel">${esc(g.titel)}</p>${balken(g.zeilen)}</div>`).join('')}</div>`
      + `<p class="einsicht-grenze">${t(`einsicht.${art}.grenze`, e.werte)}</p>`
      + `<p class="einsicht-quelle">${t('einsicht.offene_daten')} ${quellenText(e.quellen)}</p>`;
  }

  return { zeigen, ARTEN, PRO_RUNDE, bezirksFlaechen };
})();
