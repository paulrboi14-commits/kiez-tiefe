// Lofi-Hintergrund: eine kleine Pixel-Stadt an der Spree (480 × 270 Pixel, groß skaliert).
// Hinten Dunst und Kräne, davor Fernsehturm, Berliner Dom und Rotes Rathaus,
// vorne Altbauten am Ufer, Bäume, Laternen und eine Backsteinbrücke mit U-Bahn.
// Die Tageszeit richtet sich nach der Uhr. Alles wird mit Code gezeichnet, es gibt keine Bilddateien.

const Szene = (() => {
  const W = 480, H = 270;
  const KAI = 200;            // Oberkante der Ufermauer
  const WASSER = 207;         // Wasserlinie
  const DECK = 222;           // Oberkante der Brücke
  const TURM_X = 300;         // Fernsehturm (bleibt auch auf dem Handy im Bild)
  let ctx, hinten, zeit = 0, letzte = 0, wolken = [], sterne = [], fenster = [], laternen = [], voegel = [], farbe;

  // Feste Zufallszahlen, damit die Stadt immer gleich aussieht
  let seed = 7;
  const zufall = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const PALETTEN = {
    tag: {
      himmel: ['#7fb8dc', '#a6cfe5', '#cfe4ea', '#f2ead8'], dunst: '#bfd2dc', fern: '#9fb4c3', turm: '#c3ccd3', turmHell: '#e6ebee', turmDunkel: '#8e9aa5',
      kupfer: '#6f9f8c', kupferHell: '#97c2ad', haus: ['#eadcc5', '#dcc7a6', '#cdb99c', '#e6d2b6', '#d8cbb8'], dach: '#8b5d4b', gesims: '#a88f74',
      dunkel: '#45596a', ziegel: '#b5573f', ziegelHell: '#cc6d52', ziegelDunkel: '#7f3b2c', fensterAus: '#5f8299', licht: '#ffd27a', fensterAn: 0.03,
      wasser: ['#6aa0b8', '#3d6d86'], glanz: '#d6eef5', wolke: '#ffffff', wolkeSchatten: '#d5e4ec', sonne: '#fff6d2', sterne: false, voegel: true,
      baum: '#6a9a55', baumDunkel: '#47763f', laterne: false, kran: '#9aaab6',
    },
    abend: {
      himmel: ['#2f3160', '#6a4a7d', '#c76b79', '#f4a66b'], dunst: '#8b6889', fern: '#614c75', turm: '#77678f', turmHell: '#b48aa0', turmDunkel: '#4a3f66',
      kupfer: '#5b6f82', kupferHell: '#8a91a8', haus: ['#80607a', '#71556c', '#8a687f', '#775c73', '#6a5068'], dach: '#4a3550', gesims: '#5b4566',
      dunkel: '#2b2444', ziegel: '#934b4c', ziegelHell: '#b0625c', ziegelDunkel: '#5c2f3b', fensterAus: '#3c3258', licht: '#ffcf7a', fensterAn: 0.3,
      wasser: ['#5a4670', '#2a2548'], glanz: '#f4a66b', wolke: '#f2a8a0', wolkeSchatten: '#b97a91', sonne: '#ffdf96', sterne: false, voegel: true,
      baum: '#433f5e', baumDunkel: '#2f2c48', laterne: true, kran: '#4f4468',
    },
    nacht: {
      himmel: ['#0a0d23', '#131a3c', '#1d2450', '#2b2c5c'], dunst: '#20274e', fern: '#1b2045', turm: '#2a3062', turmHell: '#3d4580', turmDunkel: '#191d42',
      kupfer: '#243453', kupferHell: '#30476a', haus: ['#272c50', '#23284b', '#2b3056', '#21264a', '#262a4e'], dach: '#151938', gesims: '#1b1f42',
      dunkel: '#0e1029', ziegel: '#3f2b47', ziegelHell: '#523853', ziegelDunkel: '#251a33', fensterAus: '#1a1f40', licht: '#ffd27a', fensterAn: 0.42,
      wasser: ['#161c40', '#0a0e26'], glanz: '#7576b8', wolke: '#353a68', wolkeSchatten: '#262a55', sonne: '#f4f0d6', sterne: true, voegel: false,
      baum: '#1c2840', baumDunkel: '#121b30', laterne: true, kran: '#232a52',
    },
  };

  // Modus vom Schalter: 'hell', 'dunkel' oder 'auto' (nach Uhrzeit)
  let modus = 'auto';
  function tageszeit() {
    if (modus === 'hell') return 'tag';
    if (modus === 'dunkel') return 'nacht';
    const h = new Date().getHours();
    if (h >= 7 && h < 17) return 'tag';
    if (h >= 17 && h < 20) return 'abend';
    return 'nacht';
  }

  // Bayer-Matrix für weiche, pixelige Übergänge
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const raster = (x, y, anteil) => anteil * 16 > BAYER[y & 3][x & 3];

  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  function verlauf(g, farben, y0, y1) {
    const n = farben.length - 1;
    for (let y = y0; y < y1; y++) {
      const f = ((y - y0) / (y1 - y0)) * n, i = Math.floor(f), rest = f - i;
      for (let x = 0; x < W; x++) px(g, raster(x, y, rest) ? farben[Math.min(i + 1, n)] : farben[i], x, y);
    }
  }

  // Sonne oder Mond mit gerastertem Schein
  function gestirn(g, cx, cy) {
    for (let y = -18; y <= 18; y++) for (let x = -18; x <= 18; x++) {
      const d = Math.hypot(x, y);
      if (d <= 9) px(g, farbe.sonne, cx + x, cy + y);
      else if (d < 18 && raster(cx + x, cy + y, ((18 - d) / 9) * 0.45)) px(g, farbe.sonne, cx + x, cy + y);
    }
    if (farbe.sterne) { px(g, '#d9d4b8', cx - 3, cy - 2, 2, 2); px(g, '#d9d4b8', cx + 2, cy + 3, 2, 1); px(g, '#d9d4b8', cx + 4, cy - 4); }
  }

  // Hinten: Dunst-Silhouette mit Baukränen (Berlin ist immer Baustelle)
  function dunst(g) {
    let x = -6;
    while (x < W) {
      const b = 8 + Math.floor(zufall() * 26), h = 26 + Math.floor(zufall() * 34);
      px(g, farbe.dunst, x, KAI - h, b, h);
      x += b;
    }
    for (const [kx, hoehe, arm] of [[70, 96, 44], [430, 88, -40]]) {
      px(g, farbe.kran, kx, KAI - hoehe, 2, hoehe);
      for (let y = KAI - hoehe; y < KAI; y += 4) px(g, farbe.kran, kx - 1, y, 4, 1);
      const von = Math.min(kx - 10, kx + arm), bis = Math.max(kx + 10, kx + arm);
      px(g, farbe.kran, von, KAI - hoehe, bis - von, 2);
      px(g, farbe.kran, kx + arm, KAI - hoehe + 2, 1, 22);                         // Seil
      px(g, farbe.kran, kx + arm - 2, KAI - hoehe + 24, 5, 3);
    }
  }

  function fernReihe(g) {
    let x = -4;
    while (x < W) {
      const b = 10 + Math.floor(zufall() * 22), h = 16 + Math.floor(zufall() * 30);
      px(g, farbe.fern, x, KAI - h, b, h);
      if (zufall() < 0.35) px(g, farbe.fern, x + 3, KAI - h - 4, Math.max(2, b - 6), 4);
      x += b + (zufall() < 0.15 ? 4 : 0);
    }
    // Hochhausscheibe am Alex
    px(g, farbe.fern, TURM_X + 16, 120, 20, KAI - 120);
    for (let y = 124; y < KAI; y += 3) px(g, farbe.turmDunkel, TURM_X + 17, y, 18, 1);
  }

  // Fernsehturm: Schaft, Kugel mit Licht und Schatten, rot-weiße Antenne
  function fernsehturm(g, cx) {
    for (let y = 104; y < KAI; y++) {
      const w = Math.round(4 + ((y - 104) / (KAI - 104)) * 5);
      px(g, farbe.turm, cx - Math.floor(w / 2), y, w, 1);
      px(g, farbe.turmDunkel, cx + Math.ceil(w / 2) - 1, y, 1, 1);
    }
    for (let y = 176; y < KAI; y++) {                                               // Füße
      const s = Math.round((y - 176) / 3);
      px(g, farbe.turm, cx - 5 - s, y, 2, 1); px(g, farbe.turm, cx + 4 + s, y, 2, 1);
    }
    const ky = 92, r = 12;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      const licht = (-x - y) / (r * 1.6);
      let c = farbe.turm;
      if (licht > 0.35 && raster(cx + x, ky + y, licht)) c = farbe.turmHell;
      if (licht < -0.3 && raster(cx + x, ky + y, -licht)) c = farbe.turmDunkel;
      px(g, c, cx + x, ky + y);
    }
    px(g, farbe.turmDunkel, cx - 12, ky - 1, 25, 3);                               // Fensterband
    for (let x = -11; x <= 11; x += 3) px(g, farbe.licht, cx + x, ky, 1, 1);
    px(g, farbe.turm, cx - 2, ky - r - 6, 4, 6);
    for (let y = 40; y < ky - r - 6; y++) px(g, (Math.floor((y - 40) / 5) % 2) ? '#e8e2d6' : '#d45a4a', cx - 1, y, 2, 1);
  }

  // Berliner Dom: Kuppel aus Kupfer mit Laterne, zwei Ecktürme
  function dom(g, cx) {
    const oben = 166;
    px(g, farbe.turm, cx - 24, oben, 48, KAI - oben);
    for (let x = -22; x < 22; x += 5) px(g, farbe.turmDunkel, cx + x, oben + 6, 2, 8);
    px(g, farbe.turm, cx - 13, oben - 8, 26, 8);                                   // Tambour
    for (let x = -11; x < 12; x += 4) px(g, farbe.turmDunkel, cx + x, oben - 6, 1, 4);
    const r = 13, my = oben - 8;
    for (let y = -r; y <= 0; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y * 1.25 > r * r) continue;
      const hell = x < -3 && raster(cx + x, my + y, 0.6);
      px(g, hell ? farbe.kupferHell : farbe.kupfer, cx + x, my + y);
    }
    px(g, farbe.kupfer, cx - 2, my - 15, 4, 4); px(g, farbe.kupferHell, cx - 1, my - 19, 2, 4);
    px(g, farbe.licht, cx, my - 21, 1, 2);
    for (const s of [-22, 22]) {                                                    // Ecktürme
      px(g, farbe.turm, cx + s - 4, oben - 12, 8, 12);
      for (let y = -4; y <= 0; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y * 2 <= 16) px(g, farbe.kupfer, cx + s + x, oben - 12 + y);
      px(g, farbe.kupfer, cx + s, oben - 19, 1, 3);
    }
  }

  // Rotes Rathaus: Backsteinturm mit Ecktürmchen
  function rathaus(g, cx) {
    px(g, farbe.ziegel, cx - 22, 172, 44, KAI - 172);
    for (let x = -20; x < 20; x += 4) px(g, farbe.ziegelDunkel, cx + x, 178, 2, 5);
    px(g, farbe.ziegel, cx - 6, 134, 12, 40);
    px(g, farbe.ziegelHell, cx - 6, 134, 2, 40);
    for (const s of [-7, 5]) px(g, farbe.ziegel, cx + s, 128, 3, 8);
    px(g, farbe.ziegelDunkel, cx - 2, 140, 4, 6);                                  // Uhr
    px(g, farbe.ziegel, cx - 3, 126, 6, 8);
    px(g, farbe.turmDunkel, cx, 116, 1, 10);                                       // Fahnenmast
    px(g, '#d45a4a', cx + 1, 116, 4, 2);
  }

  // Vorne: Altbauten am Ufer mit Gesims, Dach, Fenstern und Läden unten
  function altbauten(g) {
    let x = -6;
    while (x < W) {
      const b = 18 + Math.floor(zufall() * 14), h = 22 + Math.floor(zufall() * 18);
      const oben = KAI - h, wand = farbe.haus[Math.floor(zufall() * farbe.haus.length)];
      px(g, wand, x, oben, b, h);
      px(g, farbe.gesims, x, oben, b, 1);
      px(g, farbe.gesims, x, KAI - 8, b, 1);
      if (zufall() < 0.6) {                                                          // Satteldach mit Schornstein
        for (let i = 0; i < 4; i++) px(g, farbe.dach, x + i, oben - 4 + i, b - 2 * i, 1);
        if (zufall() < 0.5) px(g, farbe.dach, x + Math.floor(b / 2) - 1, oben - 7, 2, 4);
      } else {
        px(g, farbe.gesims, x - 1, oben - 1, b + 2, 1);
      }
      for (let fy = oben + 3; fy < KAI - 10; fy += 5) {
        for (let fx = x + 2; fx < x + b - 2; fx += 4) {
          px(g, farbe.fensterAus, fx, fy, 2, 3);
          fenster.push({ x: fx, y: fy, an: zufall() < farbe.fensterAn, t: zufall() * 400 });
        }
        if (zufall() < 0.25) px(g, farbe.gesims, x + 1, fy + 3, b - 2, 1);             // Balkon
      }
      if (zufall() < 0.45) {                                                         // Laden mit Markise
        const m = ['#c8553d', '#2f7f74', '#d9a63a', '#4b6fa5'][Math.floor(zufall() * 4)];
        for (let mx = x + 1; mx < x + b - 1; mx++) px(g, (mx - x) % 4 < 2 ? m : farbe.haus[0], mx, KAI - 7, 1, 2);
        px(g, farbe.fensterAus, x + 2, KAI - 5, b - 4, 4);
        if (farbe.fensterAn > 0.2) px(g, farbe.licht, x + 3, KAI - 4, b - 6, 2);
      }
      x += b;
    }
  }

  function baeume(g) {
    for (let bx = 22; bx < W; bx += 48 + Math.floor(zufall() * 30)) {
      const r = 5 + Math.floor(zufall() * 3), my = KAI - 6 - r;
      px(g, farbe.dunkel, bx, KAI - 7, 2, 7);
      for (let y = -r; y <= r; y++) for (let x = -r - 1; x <= r + 1; x++) {
        if (x * x * 0.8 + y * y > r * r) continue;
        px(g, (x + y > 1 && raster(bx + x, my + y, 0.7)) ? farbe.baumDunkel : farbe.baum, bx + x, my + y);
      }
    }
  }

  // Ufermauer mit Laternen
  function kai(g) {
    px(g, farbe.dunkel, 0, KAI, W, WASSER - KAI);
    px(g, farbe.gesims, 0, KAI, W, 1);
    for (let x = 0; x < W; x += 6) px(g, farbe.dach, x + ((x / 6) % 2 ? 3 : 0), KAI + 3, 2, 1);
    laternen = [];
    for (let lx = 10; lx < W; lx += 36) {
      px(g, farbe.dunkel, lx, KAI - 12, 1, 12);
      px(g, farbe.dunkel, lx - 1, KAI - 13, 3, 2);
      laternen.push(lx);
    }
  }

  // Backsteinbrücke mit Bögen und zwei Türmchen
  function bruecke(g) {
    const spanne = 44, pfeiler = 7;
    for (let x = 0; x < W; x++) {
      const pos = ((x + 12) % spanne + spanne) % spanne;
      let bis;
      if (pos < pfeiler) bis = H;
      else {
        const u = ((pos - pfeiler) / (spanne - pfeiler)) * 2 - 1;
        bis = Math.round(DECK + 9 + 15 * (1 - Math.sqrt(Math.max(0, 1 - u * u))));
      }
      for (let y = DECK; y < bis; y++) {
        const fuge = (y - DECK) % 3 === 2 || ((x + ((Math.floor((y - DECK) / 3) % 2) * 3)) % 6 === 0);
        px(g, fuge ? farbe.ziegelDunkel : farbe.ziegel, x, y);
      }
      if (pos >= pfeiler && bis < H) px(g, farbe.ziegelDunkel, x, bis - 1);
    }
    px(g, farbe.ziegelHell, 0, DECK, W, 1);
    px(g, farbe.ziegelDunkel, 0, DECK + 4, W, 1);
    for (const tx of [118, 140]) {
      px(g, farbe.ziegel, tx - 5, DECK - 34, 10, 34);
      px(g, farbe.ziegelHell, tx - 5, DECK - 34, 2, 34);
      for (let i = -5; i < 5; i += 2) px(g, farbe.ziegel, tx + i, DECK - 36, 1, 2);    // Zinnen
      px(g, farbe.ziegelDunkel, tx - 1, DECK - 26, 2, 5);
      px(g, farbe.ziegelDunkel, tx - 1, DECK - 14, 2, 5);
      for (let i = 0; i < 6; i++) px(g, farbe.ziegel, tx - 3 + Math.floor(i / 2), DECK - 42 + i, 6 - 2 * Math.floor(i / 2), 1);
    }
  }

  // Spiegelung der Stadt im Wasser (blass)
  function spiegelung(g, quelle) {
    g.save();
    g.globalAlpha = 0.22;
    g.translate(0, WASSER * 2);
    g.scale(1, -1);
    g.drawImage(quelle, 0, WASSER - 70, W, 70, 0, WASSER - 70, W, 70);
    g.restore();
  }

  function wolke(breite) {
    const c = document.createElement('canvas');
    c.width = breite; c.height = Math.ceil(breite / 2.4);
    const g = c.getContext('2d');
    const kreise = 3 + Math.floor(zufall() * 3), teile = [];
    for (let k = 0; k < kreise; k++) {
      const r = c.height / 2 - 1 - zufall() * 3;
      teile.push({ r, mx: r + zufall() * (breite - 2 * r), my: c.height - r - 1 });
    }
    for (let y = 0; y < c.height; y++) for (let x = 0; x < breite; x++) {
      if (!teile.some((t) => (x - t.mx) ** 2 + (y - t.my) ** 2 <= t.r * t.r)) continue;
      const unten = y > c.height * 0.62 && raster(x, y, (y / c.height - 0.55) * 2.2);
      px(g, unten ? farbe.wolkeSchatten : farbe.wolke, x, y);
    }
    return c;
  }

  function aufbauen() {
    farbe = PALETTEN[tageszeit()];
    seed = 7; fenster = [];
    hinten = document.createElement('canvas');
    hinten.width = W; hinten.height = H;
    const g = hinten.getContext('2d');
    verlauf(g, farbe.himmel, 0, WASSER);
    gestirn(g, 404, 46);
    dunst(g);
    fernReihe(g);
    dom(g, 248);
    fernsehturm(g, TURM_X);
    rathaus(g, 352);
    altbauten(g);
    baeume(g);
    kai(g);
    verlauf(g, farbe.wasser, WASSER, H);
    spiegelung(g, hinten);
    bruecke(g);
    sterne = farbe.sterne ? Array.from({ length: 70 }, () => ({ x: Math.floor(zufall() * W), y: Math.floor(zufall() * 130), t: zufall() * 6 })) : [];
    wolken = Array.from({ length: 6 }, (_, i) => ({ bild: wolke(30 + Math.floor(zufall() * 46)), x: zufall() * W, y: 4 + i * 7 + zufall() * 5, v: 0.03 + zufall() * 0.06 }));
    voegel = farbe.voegel ? Array.from({ length: 4 }, (_, i) => ({ dx: i * 9 + zufall() * 4, dy: (i % 2) * 5 + zufall() * 3 })) : [];
  }

  // Gelbe U-Bahn mit Fenstern, Türen und Licht
  // Graffiti für die Wagen: bunte Buchstaben mit dunkler Kontur, einmal fest ausgewürfelt
  const WAGEN = 34, WAGEN_H = 14;
  const GRAFFITI = (() => {
    let sd = 99;
    const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const farben = ['#f2f0e6', '#ff5fa2', '#e8402f', '#36b37e', '#3d8bfd'];
    return [1, 2].map(() => {
      const punkte = [];
      let x = 1;
      while (x < WAGEN - 2) {                                                        // ein „Buchstabe“ nach dem anderen
        const b = 3 + Math.floor(r() * 3), oben = 5 + Math.floor(r() * 3), c = farben[Math.floor(r() * farben.length)];
        for (let i = 0; i < b && x + i < WAGEN - 1; i++) {
          for (let y = oben - (i === 1 ? 1 : 0); y < WAGEN_H - 1; y++) {
            const rand = i === 0 || i === b - 1 || y === oben || y === WAGEN_H - 2;
            punkte.push([x + i, y, rand ? '#2b2440' : c]);
          }
        }
        if (r() < 0.4) punkte.push([x + 1, oben + 3, '#ffd23f']);                   // kleiner Stern
        x += b - 1;
      }
      return punkte;
    });
  })();

  // Gelbe U-Bahn (wie die alten Berliner Kleinprofil-Züge), mittlere Wagen mit Graffiti
  function zug(g, x) {
    const gelb = '#f2c81e', gelbDunkel = '#c79a12', innen = farbe.fensterAn > 0.2 ? '#fff0b0' : '#8fb9cc';
    for (let w = 0; w < 4; w++) {
      const wx = Math.round(x + w * (WAGEN + 2)), y = DECK - WAGEN_H - 1;
      px(g, gelb, wx, y + 1, WAGEN, WAGEN_H - 1);
      px(g, gelb, wx + 1, y, WAGEN - 2, 1);
      for (let f = 3; f < WAGEN - 4; f += 7) px(g, innen, wx + f, y + 2, 5, 3);
      const bild = w === 1 || w === 2 ? GRAFFITI[w - 1] : null;
      if (bild) for (const [gx, gy, c] of bild) px(g, c, wx + gx, y + gy);
      px(g, gelbDunkel, wx, y + WAGEN_H - 1, WAGEN, 1);
      px(g, '#2b2b2b', wx + 3, y + WAGEN_H, 5, 1); px(g, '#2b2b2b', wx + WAGEN - 8, y + WAGEN_H, 5, 1);
      if (w === 3) {
        px(g, '#fff6d0', wx + WAGEN - 2, y + 9, 2, 2);                                // Scheinwerfer
        if (farbe.laterne) { g.globalAlpha = 0.35; px(g, '#fff0b0', wx + WAGEN, y + 8, 10, 3); g.globalAlpha = 1; }
      }
    }
  }

  function malen(ms) {
    zeit = ms / 1000;
    ctx.drawImage(hinten, 0, 0);
    for (const s of sterne) if (Math.sin(zeit * 1.3 + s.t * 7) > -0.3) px(ctx, '#f2efd8', s.x, s.y);
    for (const w of wolken) {
      w.x += w.v;
      if (w.x > W) w.x = -w.bild.width;
      ctx.globalAlpha = 0.85; ctx.drawImage(w.bild, Math.round(w.x), Math.round(w.y)); ctx.globalAlpha = 1;
    }
    if (voegel.length) {                                                            // ab und zu zieht ein Vogelschwarm vorbei
      const v = (zeit % 45) / 45;
      if (v < 0.5) {
        const bx = -30 + v * 2 * (W + 60), by = 70 + Math.sin(zeit * 0.7) * 6;
        for (const b of voegel) {
          const x = Math.round(bx + b.dx), y = Math.round(by + b.dy), auf = Math.floor(zeit * 4 + b.dx) % 2;
          px(ctx, farbe.dunkel, x, y); px(ctx, farbe.dunkel, x - 1, y - auf); px(ctx, farbe.dunkel, x + 1, y - auf);
        }
      }
    }
    for (const f of fenster) {                                                      // Fenster gehen langsam an und aus
      const an = f.an !== (farbe.fensterAn > 0.2 && Math.sin(zeit / 40 + f.t) > 0.97);
      if (an) px(ctx, farbe.licht, f.x, f.y, 2, 3);
    }
    if (farbe.laterne) {                                                            // Laternen mit Schein und Spiegelung
      for (const lx of laternen) {
        px(ctx, farbe.licht, lx - 1, KAI - 12, 3, 2);
        ctx.globalAlpha = 0.18;
        for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 26 && raster(lx + x, KAI - 11 + y, 0.5)) px(ctx, farbe.licht, lx + x, KAI - 11 + y);
        ctx.globalAlpha = 0.3;
        for (let y = WASSER + 2; y < DECK; y += 3) {
          const wackeln = Math.round(Math.sin(zeit * 1.5 + y * 0.5 + lx) * 0.8);
          px(ctx, farbe.licht, lx + wackeln - 1, y, 3, 1);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (Math.floor(zeit) % 2 === 0) px(ctx, '#ff4a3d', TURM_X - 1, 38, 2, 2);     // Turmlicht
    ctx.fillStyle = farbe.glanz;                                                    // Glitzern auf der Spree
    for (let i = 0; i < 30; i++) {
      const y = WASSER + 3 + (i % 7) * 7, x = ((i * 53 + zeit * (5 + (i % 3) * 3)) % (W + 20)) - 10;
      ctx.globalAlpha = 0.45; ctx.fillRect(Math.round(x), y, 5 + (i % 4) * 2, 1); ctx.globalAlpha = 1;
    }
    const runde = (zeit % 28) / 28;                                                 // alle 28 s fährt ein Zug über die Brücke
    if (runde < 0.55) zug(ctx, -150 + (runde / 0.55) * (W + 160));
  }

  function schleife(ms) {
    if (ms - letzte > 50) { malen(ms); letzte = ms; }                              // etwa 20 Bilder pro Sekunde
    requestAnimationFrame(schleife);
  }

  let ruhig = false;
  function thema() {
    const z = tageszeit();
    document.body.dataset.zeit = z;
    document.documentElement.dataset.thema = z === 'nacht' ? 'dunkel' : 'hell';
  }

  function start(canvas, m = 'auto') {
    modus = m;
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    aufbauen();
    thema();
    ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ruhig) malen(0);
    else requestAnimationFrame(schleife);
  }

  // Schalter umgestellt: Stadt neu zeichnen
  function setze(m) {
    modus = m;
    aufbauen();
    thema();
    if (ruhig) malen(0);
  }

  return { start, setze };
})();
