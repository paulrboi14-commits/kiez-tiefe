// Die gelbe Berliner U-Bahn als Pixel-Bild, für den Hintergrund (szene.js) und das Intro (intro.js).
// Ein Wagen ist 168 × 48 Einheiten groß und wird mit 2 Pixeln pro Einheit gezeichnet (336 × 96 Pixel).
// Die Szenen malen das Bild in voller Auflösung, so bleibt das Graffiti scharf.
// Das Piece kommt aus img/piece-foto.png, der Tag aus img/tag-siam.png. Fehlt eine Datei, fährt der Zug ohne.

const UBahn = (() => {
  const CW = 168, CH = 48, S = 2;               // Wagen in Einheiten, Pixel pro Einheit
  const ANZAHL = 3, LUECKE = 3;                 // Wagen pro Zug, Abstand zwischen den Wagen
  const BEMALT = 1;                             // dieser Wagen trägt das Piece (0 = vorne, rechts)
  const FENSTER = [[5, 22], [51, 30], [85, 30], [141, 22]];
  const TUEREN = [30, 120];
  // Abends und nachts wird der Lack dunkler, die Fenster leuchten weiter
  const TOENUNG = { abend: 'rgba(84, 46, 98, 0.26)', nacht: 'rgba(34, 18, 44, 0.4)' };

  const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const bilder = { piece: null, tag: null };
  const fertig = {};
  let laedt = null;

  function holen(src) {
    const b = new Image();
    b.src = src;
    return b.decode().then(() => b, () => null);
  }

  // Lädt Piece und Tag. Danach werden die Züge neu gebaut.
  function laden() {
    if (!laedt) {
      laedt = Promise.all([holen('img/piece-foto.png'), holen('img/tag-siam.png')]).then(([piece, tag]) => {
        bilder.piece = piece; bilder.tag = tag;
        for (const k of Object.keys(fertig)) delete fertig[k];
      });
    }
    return laedt;
  }

  // Glasflächen eines Wagens in Einheiten: x, y, Breite, Höhe
  function glasFlaechen(vorne) {
    const glas = FENSTER.map(([x, w]) => [x, 8, w, 12]);
    for (const tx of TUEREN) glas.push([tx + 2, 8, 4, 13], [tx + 10, 8, 4, 13]);
    if (vorne) glas.push([CW - 5, 7, 4, 12], [CW - 3, 30, 3, 3]);
    return glas;
  }

  // Dunkelt alles ab außer dem Glas. Farbe, die über einem Fenster liegt, wird trotzdem dunkler.
  function toenen(g, w, h, farbe, glas, bemalung) {
    const t = leinwand(w, h), tg = t.getContext('2d');
    tg.fillStyle = farbe; tg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'destination-out';
    tg.fillStyle = '#000';
    for (const [x, y, gw, gh] of glas) tg.fillRect(x, y, gw, gh);
    tg.globalCompositeOperation = 'source-over';
    if (bemalung) {
      const p = leinwand(w, h), pg = p.getContext('2d');
      pg.drawImage(bemalung, 0, 0);
      pg.globalCompositeOperation = 'source-in';
      pg.fillStyle = farbe; pg.fillRect(0, 0, w, h);
      tg.save();
      tg.beginPath();
      for (const [x, y, gw, gh] of glas) tg.rect(x, y, gw, gh);
      tg.clip();
      tg.drawImage(p, 0, 0);
      tg.restore();
    }
    g.globalCompositeOperation = 'source-atop';
    g.drawImage(t, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }

  // Piece und Tag für einen Wagen, als eigene Ebene in Wagengröße
  function bemalung(nr) {
    if (nr !== BEMALT || (!bilder.piece && !bilder.tag)) return null;
    const c = leinwand(CW * S, CH * S), g = c.getContext('2d');
    if (bilder.piece) g.drawImage(bilder.piece, 46 * S, 10 * S);    // zwischen den Türen, unten bis zur Kante
    if (bilder.tag) g.drawImage(bilder.tag, 132 * S, 36 * S);        // kleiner Tag auf der Tür
    return c;
  }

  // Ein Wagen. art: 'tag', 'abend' oder 'nacht'
  function wagen(art, nr, farbe) {
    const s = S, c = leinwand(CW * s, CH * s), g = c.getContext('2d');
    const r = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x * s, y * s, w * s, h * s); };
    const gelb = '#f3c300', gelbDunkel = '#c99700', gelbHell = '#ffd84a';
    const vorne = nr === 0, hinten = nr === ANZAHL - 1, licht = art !== 'tag';

    // Dach und Kasten
    r('#8f7a2a', 4, 0, CW - 8, 1); r(gelbDunkel, 2, 1, CW - 4, 2);
    r(gelb, 0, 3, CW, 38);
    r(gelbHell, 0, 3, CW, 1);
    r(gelbDunkel, 0, 3, 1, 38); r(gelbDunkel, CW - 1, 3, 1, 38);
    r(gelbDunkel, 1, 22, CW - 2, 1);                                   // Zierlinie unter den Fenstern
    for (const tx of TUEREN) {                                         // Türen
      r('#e2b100', tx, 4, 16, 37);
      r(gelbDunkel, tx, 4, 1, 37); r(gelbDunkel, tx + 15, 4, 1, 37); r(gelbDunkel, tx + 7, 4, 2, 37);
    }
    // Fenster: am Tag spiegelt sich der Himmel, abends und nachts brennt Licht
    const glasOben = licht ? '#ffe9a8' : '#a9cde0', glasUnten = licht ? '#f0c26a' : '#5f8aa6';
    const fenster = (x, y, w, h) => {
      r('#2b2f36', x - 1, y - 1, w + 2, h + 2);
      r(glasOben, x, y, w, Math.ceil(h / 2)); r(glasUnten, x, y + Math.ceil(h / 2), w, Math.floor(h / 2));
      g.globalAlpha = licht ? 0.6 : 0.5;
      if (licht) r('#3b3550', x + Math.floor(w / 3), y + h - 5, 3, 5);  // Fahrgast
      else for (let i = 0; i <= h - 2 && 2 + i < w; i++) r('#ffffff', x + 2 + i, y + h - 2 - i, 1, 1);   // Spiegelung
      g.globalAlpha = 1;
    };
    for (const [fx, fw] of FENSTER) fenster(fx, 8, fw, 12);
    for (const tx of TUEREN) { fenster(tx + 2, 8, 4, 13); fenster(tx + 10, 8, 4, 13); }
    if (vorne) {                                                       // Front mit Scheibe und Scheinwerfer
      r(gelb, CW - 6, 3, 6, 38);
      fenster(CW - 5, 7, 4, 12);
      r(licht ? '#fff6c8' : '#fff1b0', CW - 3, 30, 3, 3);
      r('#e8402f', CW - 3, 36, 3, 2);
    }
    if (hinten) r('#e8402f', 0, 36, 2, 2);                             // Schlusslicht
    if (farbe) g.drawImage(farbe, 0, 0);                               // Graffiti, auch über die Fenster
    g.globalAlpha = 0.3;                                               // Türfugen sieht man über der Farbe
    for (const tx of TUEREN) { r('#6b5600', tx, 23, 1, 18); r('#6b5600', tx + 7, 23, 1, 18); r('#6b5600', tx + 15, 23, 1, 18); }
    g.globalAlpha = 1;
    r(gelbDunkel, 0, 41, CW, 2); r('#2b2b2b', 4, 43, CW - 8, 2);      // Unterkante und Fahrwerk
    for (const bx of [16, 124]) {
      r('#1c1c1c', bx, 44, 28, 3);
      for (const wx of [bx + 3, bx + 19]) { r('#3d3d3d', wx, 44, 6, 4); r('#8a8a8a', wx + 2, 45, 2, 2); }
    }
    if (licht) {
      toenen(g, c.width, c.height, TOENUNG[art], glasFlaechen(vorne).map((q) => q.map((v) => v * s)), farbe);
      g.globalAlpha = 0.12; r('#ffd27a', 0, 20, CW, 4); g.globalAlpha = 1;   // Licht aus den Fenstern auf dem Lack
    }
    return c;
  }

  function bauen(art) {
    const breite = ANZAHL * CW + (ANZAHL - 1) * LUECKE;
    const c = leinwand(breite * S, CH * S), g = c.getContext('2d');
    for (let nr = 0; nr < ANZAHL; nr++) {
      const x = (ANZAHL - 1 - nr) * (CW + LUECKE);                      // vorne ist rechts
      g.drawImage(wagen(art, nr, bemalung(nr)), x * S, 0);
      if (nr > 0) { g.fillStyle = '#2b2b2b'; g.fillRect((x + CW) * S, 30 * S, LUECKE * S, 3 * S); }   // Kupplung
    }
    return c;
  }

  // Fertiges Bild vom ganzen Zug (vorne rechts), pro Tageszeit nur einmal gebaut
  function zug(art = 'tag') {
    if (!fertig[art]) fertig[art] = bauen(TOENUNG[art] || art === 'tag' ? art : 'tag');
    return fertig[art];
  }

  // Wo das Piece liegt (Anteil der Zuglänge), damit die Szenen es ins Bild rücken können
  const pieceMitte = ((ANZAHL - 1 - BEMALT) * (CW + LUECKE) + 46 + 75 / 2) / (ANZAHL * CW + (ANZAHL - 1) * LUECKE);

  return { laden, zug, pieceMitte, S };
})();
