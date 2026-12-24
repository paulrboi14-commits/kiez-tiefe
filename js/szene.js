// Lofi-Hintergrund: eine kleine Pixel-Stadt an der Spree (480 × 270 Pixel, groß skaliert).
// Hinten Dunst und Kräne, davor Fernsehturm, Berliner Dom und Rotes Rathaus,
// vorne Altbauten am Ufer, Bäume, Laternen und eine Backsteinbrücke mit U-Bahn.
// Die Tageszeit richtet sich nach der Uhr. Die Stadt wird mit Code gezeichnet. Nur die U-Bahn kommt als
// fertiges Bild aus ubahn.js und wird in voller Auflösung gemalt, damit das Graffiti scharf bleibt.

const Szene = (() => {
  const W = 480, H = 270;
  const KAI = 200;            // Oberkante der Ufermauer
  const WASSER = 207;         // Wasserlinie
  const DECK = 222;           // Oberkante der Brücke
  let TURM_X = 300;           // Fernsehturm: auf dem Handy in der Mitte, auf breiten Bildschirmen im freien Rand (turmStelle)
  const D = 4;                // Leinwand-Pixel pro Stadt-Pixel (die Stadt bleibt grob, der Zug wird fein)
  let ctx, bctx, basis, hinten, brueckeBild, vorne, zeit = 0, letzte = 0, wolken = [], sterne = [], fenster = [], laternen = [], farbe, zeitName;
  let gestirnX = 404, gestirnY = 46;            // wo Sonne oder Mond stehen: für den Lichtstreifen im Wasser

  // Feste Zufallszahlen, damit die Stadt immer gleich aussieht
  let seed = 7;
  const zufall = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Eigener Zufall für kleine Details (Dachaufbauten, Lichter, Schleierwolken): Die Stadt selbst bleibt dabei gleich
  let dekoSeed = 11;
  const deko = () => ((dekoSeed = (dekoSeed * 48271) % 2147483647) / 2147483647);

  const PALETTEN = {
    tag: {
      himmel: ['#7fb8dc', '#a6cfe5', '#cfe4ea', '#f2ead8'], dunst: '#bfd2dc', fern: '#9fb4c3', turm: '#c3ccd3', turmHell: '#e6ebee', turmDunkel: '#8e9aa5',
      kupfer: '#6f9f8c', kupferHell: '#97c2ad', haus: ['#eadcc5', '#dcc7a6', '#cdb99c', '#e6d2b6', '#d8cbb8'], dach: '#8b5d4b', gesims: '#a88f74',
      dunkel: '#45596a', ziegel: '#b5573f', ziegelHell: '#cc6d52', ziegelDunkel: '#7f3b2c', fensterAus: '#5f8299', licht: '#ffd27a', fensterAn: 0.03,
      wasser: ['#6aa0b8', '#3d6d86'], glanz: '#d6eef5', wolke: '#ffffff', wolkeSchatten: '#d5e4ec', sonne: '#fff6d2', sterne: false, voegel: true,
      sonneTief: false, schleier: '#e9f3f7', fernLicht: null,
      baum: '#6a9a55', baumDunkel: '#47763f', laterne: false, kran: '#9aaab6',
    },
    abend: {
      himmel: ['#2f3160', '#6a4a7d', '#c76b79', '#f4a66b'], dunst: '#8b6889', fern: '#614c75', turm: '#77678f', turmHell: '#b48aa0', turmDunkel: '#4a3f66',
      kupfer: '#5b6f82', kupferHell: '#8a91a8', haus: ['#80607a', '#71556c', '#8a687f', '#775c73', '#6a5068'], dach: '#4a3550', gesims: '#5b4566',
      dunkel: '#2b2444', ziegel: '#934b4c', ziegelHell: '#b0625c', ziegelDunkel: '#5c2f3b', fensterAus: '#3c3258', licht: '#ffcf7a', fensterAn: 0.3,
      wasser: ['#5a4670', '#2a2548'], glanz: '#f4a66b', wolke: '#f2a8a0', wolkeSchatten: '#b97a91', sonne: '#ffdf96', sterne: false, voegel: true,
      sonneTief: true, sonneRand: '#ffb46e', schleier: '#e3949a', fernLicht: '#c99a72',
      baum: '#433f5e', baumDunkel: '#2f2c48', laterne: true, kran: '#4f4468',
    },
    nacht: {
      himmel: ['#0a0d23', '#131a3c', '#1d2450', '#2b2c5c'], dunst: '#20274e', fern: '#1b2045', turm: '#2a3062', turmHell: '#3d4580', turmDunkel: '#191d42',
      kupfer: '#243453', kupferHell: '#30476a', haus: ['#272c50', '#23284b', '#2b3056', '#21264a', '#262a4e'], dach: '#151938', gesims: '#1b1f42',
      dunkel: '#0e1029', ziegel: '#3f2b47', ziegelHell: '#523853', ziegelDunkel: '#251a33', fensterAus: '#1a1f40', licht: '#ffd27a', fensterAn: 0.42,
      wasser: ['#161c40', '#0a0e26'], glanz: '#7576b8', wolke: '#353a68', wolkeSchatten: '#262a55', sonne: '#f4f0d6', sterne: true, voegel: false,
      sonneTief: false, schleier: null, fernLicht: '#b88f52',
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

  // '#rrggbb' -> [r, g, b]
  const farbBytes = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  // Gerasterter Verlauf über die ganze Breite. Die Pixel werden direkt geschrieben:
  // 130.000 fillRect-Aufrufe (einer pro Pixel) haben den Start auf Handys spürbar gebremst.
  function verlauf(g, farben, y0, y1) {
    const n = farben.length - 1, bytes = farben.map(farbBytes);
    const bild = g.createImageData(W, y1 - y0), d = bild.data;
    for (let y = y0; y < y1; y++) {
      const f = ((y - y0) / (y1 - y0)) * n, i = Math.floor(f), rest = f - i;
      const a = bytes[i], b = bytes[Math.min(i + 1, n)];
      for (let x = 0, k = (y - y0) * W * 4; x < W; x++, k += 4) {
        const c = raster(x, y, rest) ? b : a;
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
      }
    }
    g.putImageData(bild, 0, y0);
  }

  // Abendsonne: tief über den Dächern, breites gerastertes Glühen, der Rand etwas dunkler
  function abendsonne(g, cx, cy) {
    for (let y = -30; y <= 30; y++) for (let x = -80; x <= 80; x++) {
      const d = Math.hypot(x / 80, y / 30);
      if (d < 1 && raster(cx + x, cy + y, (1 - d) * 0.5)) px(g, farbe.sonneRand, cx + x, cy + y);
    }
    for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
      const d = Math.hypot(x, y);
      if (d <= 13) px(g, d > 10.5 && raster(cx + x, cy + y, 0.6) ? farbe.sonneRand : farbe.sonne, cx + x, cy + y);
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
    for (const [kx, hoehe, arm] of KRANE) {
      px(g, farbe.kran, kx, KAI - hoehe, 2, hoehe);
      for (let y = KAI - hoehe; y < KAI; y += 4) px(g, farbe.kran, kx - 1, y, 4, 1);
      const von = Math.min(kx - 10, kx + arm), bis = Math.max(kx + 10, kx + arm);
      px(g, farbe.kran, von, KAI - hoehe, bis - von, 2);
      px(g, farbe.kran, kx + arm, KAI - hoehe + 2, 1, 22);                         // Seil
      px(g, farbe.kran, kx + arm - 2, KAI - hoehe + 24, 5, 3);
      px(g, farbe.kran, kx - Math.sign(arm) * 9, KAI - hoehe + 2, 4, 3);            // Gegengewicht
      px(g, farbe.kran, kx + Math.sign(arm) * 2, KAI - hoehe + 2, 3, 3);            // Führerhaus
      px(g, farbe.kran, kx, KAI - hoehe - 4, 2, 4);                                 // Turmspitze
    }
  }
  const KRANE = [[70, 96, 44], [430, 88, -40]];

  function fernReihe(g) {
    let x = -4;
    const haeuser = [];
    while (x < W) {
      const b = 10 + Math.floor(zufall() * 22), h = 16 + Math.floor(zufall() * 30);
      px(g, farbe.fern, x, KAI - h, b, h);
      const aufbau = zufall() < 0.35;
      if (aufbau) px(g, farbe.fern, x + 3, KAI - h - 4, Math.max(2, b - 6), 4);
      haeuser.push({ x, b, oben: KAI - h - (aufbau ? 4 : 0) });
      x += b + (zufall() < 0.15 ? 4 : 0);
    }
    for (const hs of haeuser) {
      const r = deko();
      if (r < 0.22) px(g, farbe.fern, hs.x + 2 + Math.floor(deko() * (hs.b - 4)), hs.oben - 5, 1, 5);          // Antenne
      else if (r < 0.36) px(g, farbe.fern, hs.x + 2 + Math.floor(deko() * Math.max(1, hs.b - 8)), hs.oben - 3, 4, 3);  // Wasserkasten
      if (!farbe.fernLicht) continue;
      for (let fy = hs.oben + 4; fy < KAI - 14; fy += 4) for (let fx = hs.x + 2; fx < hs.x + hs.b - 2; fx += 3) {
        if (deko() < (zeitName === 'nacht' ? 0.09 : 0.05)) px(g, farbe.fernLicht, fx, fy);
      }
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
      if (raster(cx, y, 0.75)) px(g, farbe.turmHell, cx - Math.floor(w / 2), y, 1, 1);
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
          if (zeitName === 'tag' && deko() < 0.35) px(g, farbe.glanz, fx, fy, 1, 1);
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
    tuerme(g);
  }

  // Die zwei Türmchen auf der Brücke (stehen vor dem Wasser, darum fahren Schiffe dahinter)
  function tuerme(g) {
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

  // Schleierwolken: dünne, lange Streifen hoch oben. Sie ziehen langsamer als die anderen Wolken (wirkt weiter weg)
  function schleier(breite) {
    const c = document.createElement('canvas');
    c.width = breite; c.height = 4;
    const g = c.getContext('2d');
    for (let x = 0; x < breite; x++) {
      const rand = Math.min(x, breite - 1 - x) / (breite * 0.3);
      for (let y = 0; y < 3; y++) if (raster(x, y + 1, Math.min(1, rand) * (y === 1 ? 0.75 : 0.35))) px(g, farbe.schleier, x, y + (x % 23 < 11 ? 0 : 1));
    }
    return c;
  }

  // Der Fernsehturm soll nicht hinter der Spielkarte verschwinden. Ist rechts neben der Karte genug Platz,
  // steht er dort. Rechnet wie das CSS: object-fit: cover, object-position 62 %.
  function turmStelle() {
    const main = document.querySelector('main');
    if (!main) return 300;
    const vw = innerWidth, s = Math.max(vw / W, innerHeight / H), versatz = (W * s - vw) * 0.62;
    const rechts = main.getBoundingClientRect().right, rand = vw - rechts;
    if (rand < 50) return 300;
    return Math.max(300, Math.min(462, Math.round((rechts + rand / 2 + versatz) / s)));
  }

  function aufbauen() {
    zeitName = tageszeit();
    farbe = PALETTEN[zeitName];
    TURM_X = turmStelle();
    seed = 7; dekoSeed = 11; fenster = [];
    hinten = document.createElement('canvas');
    hinten.width = W; hinten.height = H;
    const g = hinten.getContext('2d');
    verlauf(g, farbe.himmel, 0, WASSER);
    gestirnX = TURM_X > 360 ? 64 : 404;                                            // Sonne/Mond nicht hinter den Turm
    gestirnY = farbe.sonneTief ? 156 : 46;
    if (farbe.sonneTief) abendsonne(g, gestirnX, gestirnY);                         // abends geht sie hinter den Dächern unter
    else gestirn(g, gestirnX, gestirnY);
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
    // Die Brücke liegt auf einer eigenen Ebene über dem Wasser: Glitzern und Lichtstreifen bleiben so auf dem Wasser
    brueckeBild = document.createElement('canvas');
    brueckeBild.width = W; brueckeBild.height = H;
    bruecke(brueckeBild.getContext('2d'));
    sterne = farbe.sterne ? Array.from({ length: 70 }, () => ({ x: Math.floor(zufall() * W), y: Math.floor(zufall() * 130), t: zufall() * 6 })) : [];
    wolken = Array.from({ length: 6 }, (_, i) => ({ bild: wolke(30 + Math.floor(zufall() * 46)), x: zufall() * W, y: 4 + i * 7 + zufall() * 5, v: 0.03 + zufall() * 0.06 }));
    if (farbe.schleier) {
      for (let i = 0; i < 3; i++) wolken.unshift({ bild: schleier(60 + Math.floor(deko() * 70)), x: deko() * W, y: 14 + i * 13 + deko() * 6, v: 0.012 + deko() * 0.01, alpha: 0.55 });
    }
    vorne = document.createElement('canvas');
    vorne.width = W; vorne.height = H;
    tuerme(vorne.getContext('2d'));
    leben = [];
  }

  // Die U-Bahn: fertiges Bild aus ubahn.js, Wagen 84 × 24 Stadt-Pixel groß.
  // Sie rollt jedes Mal von links rein, braucht etwa 20 s durchs Bild, dann ist eine Weile Pause.
  const TEMPO = 38, PAUSE = 16;                  // Stadt-Pixel pro Sekunde, Sekunden ohne Zug
  let zugBild = null, zugBereit = false, zugStart = null;
  const snap = (v) => Math.round(v * D) / D;     // auf Leinwand-Pixel runden: Bewegung bleibt scharf und flüssig

  function zugBauen() {
    if (!zugBereit || typeof UBahn === 'undefined') return;
    zugBild = UBahn.zug(tageszeit());
  }

  function zugMalen(g) {
    if (!zugBild) return;
    const lang = zugBild.width / D, hoch = zugBild.height / D;
    let x = 155;                                                                    // still: Piece in der Mitte
    if (!ruhig) {
      if (zugStart === null) zugStart = zeit;
      const fahrt = (W + lang + 20) / TEMPO, t = (zeit - zugStart) % (fahrt + PAUSE);
      if (t > fahrt) return;
      x = -lang - 10 + t * TEMPO;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(zugBild, Math.round(x * D), (DECK - hoch) * D);
    g.setTransform(D, 0, 0, D, 0, 0);
    if (farbe.laterne) {                                                            // Scheinwerfer im Dunkeln
      const sx = snap(x + lang), sy = DECK - 9;
      g.globalAlpha = 0.32;
      for (let i = 0; i < 16; i++) {
        const breit = 1 + Math.floor(i / 5);
        for (let j = -breit; j <= breit; j++) if (raster(Math.round(sx) + i, sy + j, 0.85 - i / 18)) px(g, '#fff0b0', sx + i, sy + j);
      }
      g.globalAlpha = 1;
    }
  }

  // ---------- Zufälliges Leben: Vögel, Möwe, Schiff, Radfahrer, Flugzeug, Sternschnuppe, Ballon ----------
  // wann: Abstand in Sekunden (von, bis), zeiten: zu welcher Tageszeit es vorkommt
  const LEBEN = {
    voegel: { wann: [6, 16], zeiten: ['tag', 'abend'] },
    moewe: { wann: [12, 26], zeiten: ['tag', 'abend'] },
    schiff: { wann: [22, 50], zeiten: ['tag', 'abend', 'nacht'] },
    rad: { wann: [9, 22], zeiten: ['tag', 'abend'] },
    flugzeug: { wann: [18, 40], zeiten: ['tag', 'abend', 'nacht'] },
    schnuppe: { wann: [8, 20], zeiten: ['nacht'] },
    ballon: { wann: [45, 90], zeiten: ['tag'] },
  };
  let leben = [], naechstes = {};
  const zz = (a, b) => a + Math.random() * (b - a);

  function lebenPlanen() {
    for (const [art, l] of Object.entries(LEBEN)) {
      if (!l.zeiten.includes(zeitName)) continue;
      if (naechstes[art] === undefined) naechstes[art] = zeit + zz(1, l.wann[0]);  // gleich am Anfang passiert schon was
      if (zeit < naechstes[art]) continue;
      leben.push(neuesLeben(art));
      naechstes[art] = zeit + zz(l.wann[0], l.wann[1]);
    }
    leben = leben.filter((e) => zeit - e.t0 < e.dauer);
  }

  function neuesLeben(art) {
    const e = { art, t0: zeit, r: Math.random() < 0.5 ? 1 : -1, p: zz(0, 6) };    // r: 1 = nach rechts, -1 = nach links
    switch (art) {
      case 'voegel':
        e.v = zz(16, 28); e.y = zz(40, 112); e.weg = W + 90;
        e.teile = Array.from({ length: 3 + Math.floor(zz(0, 5)) }, (_, i) => ({ dx: i * zz(6, 10), dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * zz(2, 4), p: zz(0, 6) }));
        break;
      case 'moewe': e.v = zz(12, 18); e.y = zz(140, 180); e.weg = W + 40; break;
      case 'schiff': e.v = zz(7, 11); e.weg = W + 100; e.farbe = ['#2f5d8a', '#2c6b5f', '#7a2f3b'][Math.floor(zz(0, 3))]; break;
      case 'rad': e.v = zz(15, 24); e.weg = W + 30; e.farbe = ['#d9483b', '#2f7fc1', '#f2b632', '#3aa676'][Math.floor(zz(0, 4))]; break;
      case 'flugzeug': e.v = zz(14, 22); e.y = zz(10, 40); e.weg = W + 80; break;
      case 'schnuppe': e.v = 150; e.x = zz(60, W - 40); e.y = zz(8, 60); e.weg = 70; break;
      case 'ballon': e.v = zz(3, 5); e.y = zz(55, 90); e.weg = W + 40; break;
    }
    e.dauer = e.weg / e.v;
    return e;
  }

  // x-Position eines Wesens, das von links oder rechts durchs Bild zieht
  const quer = (e, rand = 30) => {
    const s = (zeit - e.t0) * e.v;
    return e.r > 0 ? -rand + s : W + rand - s;
  };

  // Zeichnet ein kleines Bild aus Rechtecken, gespiegelt je nach Richtung. teile: [farbe, dx, dy, w, h], breite = Gesamtbreite
  function figur(g, x, y, r, breite, teile) {
    for (const [c, dx, dy, w, h] of teile) px(g, c, snap(r > 0 ? x + dx : x + breite - dx - w), snap(y + dy), w, h);
  }

  function schiff(g, e) {
    const x = quer(e, 60), y = WASSER + 2 + Math.sin(zeit * 1.6 + e.p) * 0.4, nacht = farbe.fensterAn > 0.2;
    const fensterFarbe = nacht ? farbe.licht : '#8fb6cc';
    const teile = [
      [e.farbe, 0, 7, 48, 3], [e.farbe, 2, 10, 44, 2],                               // Rumpf
      ['#f3efe6', 1, 6, 46, 1],                                                       // weißer Streifen
      ['#f3efe6', 6, 1, 34, 5], ['#c9c3b6', 6, 1, 34, 1],                             // Aufbau mit Dach
      ['#f3efe6', 12, -2, 16, 3], [farbe.dunkel, 30, -4, 2, 5],                       // Oberdeck, Schornstein
      ['#d9483b', 2, -3, 3, 2], ['#f3efe6', 2, -1, 3, 1], [farbe.dunkel, 1, -3, 1, 9],  // Fahne hinten
    ];
    for (let fx = 8; fx < 38; fx += 4) teile.push([fensterFarbe, fx, 3, 2, 2]);
    figur(g, x, y, e.r, 48, teile);
    g.globalAlpha = 0.5;                                                            // Bugwelle und Kielwasser
    for (let i = 0; i < 4; i++) px(g, farbe.glanz, snap(e.r > 0 ? x - 4 - i * 5 : x + 50 + i * 5), snap(y + 11 + (i % 2)), 3, 1);
    g.globalAlpha = 1;
  }

  function lebenMalen(g) {
    // Schiffe zuerst: Sie fahren hinter den Brückentürmen
    let schiffDa = false;
    for (const e of leben) if (e.art === 'schiff') { schiff(g, e); schiffDa = true; }
    if (schiffDa) g.drawImage(vorne, 100, 170, 52, DECK - 170, 100, 170, 52, DECK - 170);
    for (const e of leben) {
      const alter = zeit - e.t0;
      switch (e.art) {
        case 'voegel': {
          const bx = quer(e, 50);
          for (const b of e.teile) {
            const x = bx - e.r * b.dx, y = e.y + b.dy + Math.sin(zeit * 0.9 + b.p) * 2.5, auf = Math.floor(zeit * 5 + b.p) % 2;
            px(g, farbe.dunkel, snap(x), snap(y));
            px(g, farbe.dunkel, snap(x - 1), snap(y - auf)); px(g, farbe.dunkel, snap(x + 1), snap(y - auf));
            px(g, farbe.dunkel, snap(x - 2), snap(y - 1 - auf)); px(g, farbe.dunkel, snap(x + 2), snap(y - 1 - auf));
          }
          break;
        }
        case 'moewe': {
          const x = quer(e, 20), y = e.y + Math.sin(alter * 0.6 + e.p) * 6, auf = Math.sin(alter * 7) > 0.6 ? 1 : 0;
          const weiss = zeitName === 'abend' ? '#efd3cc' : '#f6f4ee';
          figur(g, x, y, e.r, 9, [[weiss, 3, 0, 3, 2], [weiss, 1, -auf, 2, 1], [weiss, 6, -auf, 2, 1], [farbe.dunkel, 0, -auf - 1, 1, 1], [farbe.dunkel, 8, -auf - 1, 1, 1], ['#f2b632', 6, 1, 1, 1]]);
          break;
        }
        case 'rad': {
          const x = quer(e, 12), y = KAI - 8, tritt = Math.floor(alter * 6) % 2;
          figur(g, x, y, e.r, 8, [
            [farbe.dunkel, 0, 5, 3, 3], [farbe.dunkel, 5, 5, 3, 3],                    // Räder
            [farbe.gesims, 1, 6, 1, 1], [farbe.gesims, 6, 6, 1, 1],
            [farbe.dunkel, 2, 4, 4, 1], [e.farbe, 3, 0, 2, 4],                         // Rahmen, Jacke
            ['#e8c4a0', 4, -2, 2, 2], [farbe.dunkel, 3 + tritt, 4, 1, 2],              // Kopf, Bein
          ]);
          break;
        }
        case 'flugzeug': {
          const x = quer(e, 40), y = e.y;
          if (farbe.fensterAn > 0.2) {                                                // nachts nur blinkende Lichter
            if (Math.floor(alter * 2) % 2 === 0) px(g, '#ff4a3d', snap(x), snap(y));
            if (Math.floor(alter * 2 + 1) % 2 === 0) px(g, '#f4f4f4', snap(x + 4 * e.r), snap(y));
          } else {
            g.globalAlpha = 0.5;                                                        // Kondensstreifen
            for (let i = 1; i < 26; i++) { g.globalAlpha = 0.5 * (1 - i / 26); px(g, '#ffffff', snap(x - e.r * (4 + i * 2)), snap(y + 1), 2, 1); }
            g.globalAlpha = 1;
            figur(g, x - 3, y, e.r, 7, [['#e6ebee', 0, 1, 7, 1], ['#c3ccd3', 0, 0, 1, 1], ['#c3ccd3', 3, 2, 2, 1]]);
          }
          break;
        }
        case 'schnuppe': {
          const t = alter / e.dauer, x = e.x - alter * e.v, y = e.y + alter * e.v * 0.45;
          for (let i = 0; i < 10; i++) { g.globalAlpha = (1 - i / 10) * (1 - t); px(g, '#fff6d8', snap(x + i * 1.6), snap(y - i * 0.72)); }
          g.globalAlpha = 1;
          break;
        }
        case 'ballon': {
          const x = quer(e, 20), y = e.y + Math.sin(alter * 0.4 + e.p) * 3;
          for (let dy = -5; dy <= 5; dy++) {
            const w = Math.round(2 * Math.sqrt(30 - dy * dy * 0.95));
            px(g, Math.abs(dy) < 2 ? '#f3efe6' : '#2f6fb5', snap(x - w / 2), snap(y + dy), w, 1);
          }
          px(g, farbe.dunkel, snap(x - 2), snap(y + 6), 1, 3); px(g, farbe.dunkel, snap(x + 1), snap(y + 6), 1, 3);
          px(g, '#8b5d4b', snap(x - 2), snap(y + 9), 4, 2);
          break;
        }
      }
    }
  }

  // ---------- Malen ----------
  // Die ruhige Stadt (Himmel, Wolken, Fenster, Laternen, Wasser) kommt etwa 20-mal pro Sekunde in eine eigene Ebene.
  // Zug, Schiffe und Tiere werden in jedem Bild neu darübergelegt, damit sie flüssig fahren.
  let wolkenZeit = null;
  function basisMalen() {
    const g = bctx, dt = wolkenZeit === null ? 0 : Math.min(0.5, zeit - wolkenZeit);
    wolkenZeit = zeit;
    g.setTransform(D, 0, 0, D, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(hinten, 0, 0);
    for (const s of sterne) if (Math.sin(zeit * 1.3 + s.t * 7) > -0.3) px(g, '#f2efd8', s.x, s.y);
    for (const w of wolken) {
      w.x += w.v * 20 * dt;
      if (w.x > W) w.x = -w.bild.width;
      g.globalAlpha = w.alpha || 0.85; g.drawImage(w.bild, snap(w.x), Math.round(w.y)); g.globalAlpha = 1;
    }
    for (const f of fenster) {                                                      // Fenster gehen langsam an und aus
      const an = f.an !== (farbe.fensterAn > 0.2 && Math.sin(zeit / 40 + f.t) > 0.97);
      if (an) px(g, farbe.licht, f.x, f.y, 2, 3);
    }
    if (farbe.laterne) {                                                            // Laternen mit Schein und Spiegelung
      for (const lx of laternen) {
        px(g, farbe.licht, lx - 1, KAI - 12, 3, 2);
        g.globalAlpha = 0.18;
        for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 26 && raster(lx + x, KAI - 11 + y, 0.5)) px(g, farbe.licht, lx + x, KAI - 11 + y);
        g.globalAlpha = 0.3;
        for (let y = WASSER + 2; y < DECK; y += 3) {
          const wackeln = Math.round(Math.sin(zeit * 1.5 + y * 0.5 + lx) * 0.8);
          px(g, farbe.licht, lx + wackeln - 1, y, 3, 1);
        }
        g.globalAlpha = 1;
      }
    }
    if (Math.floor(zeit) % 2 === 0) px(g, '#ff4a3d', TURM_X - 1, 38, 2, 2);       // Turmlicht
    if (farbe.laterne && Math.floor(zeit * 0.8) % 2 === 1) {                        // Warnlichter auf den Kränen
      for (const [kx, hoehe, arm] of KRANE) { px(g, '#ff4a3d', kx, KAI - hoehe - 5, 2, 1); px(g, '#ff4a3d', kx + arm, KAI - hoehe - 1, 1, 1); }
    }
    lichtstreifen(g);
    g.fillStyle = farbe.glanz;                                                      // Glitzern auf der Spree
    for (let i = 0; i < 30; i++) {
      const y = WASSER + 3 + (i % 7) * 7, x = ((i * 53 + zeit * (5 + (i % 3) * 3)) % (W + 20)) - 10;
      g.globalAlpha = 0.45; g.fillRect(snap(x), y, 5 + (i % 4) * 2, 1); g.globalAlpha = 1;
    }
    g.drawImage(brueckeBild, 0, 0);
  }

  // Sonne oder Mond spiegeln sich als flimmernder Streifen in der Spree: unten breiter, Stücke blitzen auf und verschwinden
  function lichtstreifen(g) {
    if (zeitName === 'tag') return;
    g.fillStyle = farbe.sonne;
    for (let y = WASSER + 1; y < H; y += 2) {
      const tief = (y - WASSER) / (H - WASSER), breit = 4 + tief * 16;
      for (let k = 0; k < 3; k++) {
        const welle = Math.sin(zeit * 2.1 + y * 0.9 + k * 2.3);
        if (welle < -0.2) continue;
        const w = Math.max(1, Math.round(breit * (0.25 + 0.3 * welle)));
        const x = gestirnX + Math.round((k - 1) * breit * 0.45 + Math.sin(zeit * 1.3 + y * 0.4 + k) * 2) - Math.floor(w / 2);
        g.globalAlpha = (zeitName === 'abend' ? 0.5 : 0.32) * (1 - tief * 0.55);
        g.fillRect(x, y, w, 1);
      }
    }
    g.globalAlpha = 1;
  }

  function bildMalen() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(basis, 0, 0);
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.imageSmoothingEnabled = false;
    lebenMalen(ctx);
    zugMalen(ctx);
  }

  function malen(ms) {
    zeit = ms / 1000;
    basisMalen();
    bildMalen();
  }

  // Solange ein Vollbild (Intro, Bohr-Vollbild) die Stadt ganz verdeckt, ruht sie. Das Vollbild läuft dann flüssiger.
  // Die Pause endet von selbst (hoechstens), damit die Stadt nie stehen bleibt, falls niemand sie weckt.
  let pauseBis = 0;
  const pausieren = (an, hoechstens = 8000) => { pauseBis = an ? performance.now() + hoechstens : 0; };

  function schleife(ms) {
    zeit = ms / 1000;
    if (ms >= pauseBis) {
      if (ms - letzte > 50) { basisMalen(); letzte = ms; }
      lebenPlanen();
      bildMalen();
    }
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
    canvas.width = W * D; canvas.height = H * D;
    ctx = canvas.getContext('2d');
    basis = document.createElement('canvas');
    basis.width = W * D; basis.height = H * D;
    bctx = basis.getContext('2d');
    thema();
    ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Die Stadt kommt in einer eigenen Portion nach dem ersten Bild des Intros. Das verdeckt sie sowieso erst mal.
    if (ruhig) { aufbauen(); malen(0); }
    else setTimeout(() => { aufbauen(); requestAnimationFrame(schleife); });
    // Der Zug kommt, sobald Piece und Tag geladen sind (spätestens nach 1,5 s, notfalls ohne Bild)
    const zugLos = () => { zugBereit = true; zugBauen(); if (ruhig) malen(0); };
    if (typeof UBahn !== 'undefined') UBahn.laden().then(zugLos);
    setTimeout(() => { if (!zugBereit) zugLos(); }, 1500);
    // Fenster größer oder kleiner gezogen: Turm neu platzieren, wenn er woanders hingehört
    let uhr;
    addEventListener('resize', () => {
      clearTimeout(uhr);
      uhr = setTimeout(() => { if (Math.abs(turmStelle() - TURM_X) > 6) { aufbauen(); if (ruhig) malen(zeit * 1000); } }, 300);
    });
  }

  // Schalter umgestellt: Stadt neu zeichnen
  function setze(m) {
    modus = m;
    aufbauen();
    zugBauen();
    thema();
    naechstes = {};
    if (ruhig) malen(0);
  }

  return { start, setze, pausieren };
})();
