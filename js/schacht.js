// Der Schacht: Nach jeder Antwort bohrt es da weiter, wo die letzte aufgehört hat.
// Die Punkte der Runde (höchstens 700) entscheiden, wie tief es geht. Je tiefer, desto seltener und verrückter wird es.
// Die Welt ist 160 Bildpunkte breit und wird scharf hochskaliert, wie Intro und Hintergrund.
// Ab und zu tauchen kleine Überraschungen auf (Ratte, Geist, Fledermaus …), aber nicht in jeder Runde.
// Lautsprecher als kleines SVG (keine Emojis), für den Knopf oben und den im Schacht
function tonKnopfMalen(knopf) {
  const an = Ton.an();
  knopf.setAttribute('aria-pressed', String(an));
  knopf.setAttribute('aria-label', t(an ? 'ton_aus' : 'ton_an'));
  knopf.title = t(an ? 'ton_aus' : 'ton_an');
  knopf.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h3l5-4v14l-5-4H3z" fill="currentColor"/>${an
    ? '<path d="M13.5 7a4 4 0 0 1 0 6M15.5 4.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    : '<path d="M14 7l5 6M19 7l-5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'}</svg>`;
}

const Schacht = (() => {
  // ab wie vielen Punkten der Runde eine Schicht beginnt. Oben dicht, unten weit auseinander: Magma ist selten.
  const AB = [0, 35, 80, 130, 185, 245, 305, 370, 435, 500, 565, 630];
  const SCHICHTEN = t('schichten').map((s, i) => ({ ...s, ab: AB[i] }));
  const MAX = 700;
  const SCHICHT_FARBE = ['#4c5259', '#6e4b32', '#8f4a34', '#6d7378', '#d4ccb6', '#7d8085', '#5ef2ff', '#d9b26a', '#f0a024', '#5b6170', '#3fd6e0', '#ff9a2e'];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const raus = (x) => 1 - (1 - x) ** 3;
  const einInAus = (x) => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const schichtBei = (p) => { let i = 0; while (i < SCHICHTEN.length - 1 && p >= SCHICHTEN[i + 1].ab) i++; return i; };

  // Entdeckte Schichten gelten über alle Runden
  const ENTDECKT = 'kiez-tiefe-schichten';
  const entdeckt = () => { try { return new Set(JSON.parse(localStorage.getItem(ENTDECKT) || '[0]')); } catch { return new Set([0]); } };
  const merke = (i) => { const s = entdeckt(); s.add(i); try { localStorage.setItem(ENTDECKT, JSON.stringify([...s])); } catch { /* ohne Speicher */ } };

  // ---------- Pixel-Welt ----------
  const WW = 160, OBEN = 64, KK = 1.2, MX = 62;
  const Y = (p) => OBEN + p * KK;
  const WH = Math.ceil(Y(MAX) + 40);
  const grenze = (i) => (i < SCHICHTEN.length ? Math.round(Y(SCHICHTEN[i].ab)) : WH);

  let saat = 7;
  const zz = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  let g;
  const px = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  // '#rrggbb' -> [r, g, b]
  const farbBytes = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  // Gerasterter Verlauf. Die Pixel werden direkt geschrieben (ein fillRect pro Pixel war beim Laden spürbar langsam).
  // Rechnet mit der Vergrößerung FEIN, die weltBauen gesetzt hat.
  function verlauf(y0, y1, c0, c1, x0 = 0, x1 = WW) {
    if (y1 <= y0 || x1 <= x0) return;
    const a = farbBytes(c0), b = farbBytes(c1), bw = (x1 - x0) * FEIN;
    const bild = g.createImageData(bw, (y1 - y0) * FEIN), d = bild.data;
    const zeile = bw * 4;
    for (let y = y0; y < y1; y++) {
      const f = (y - y0) / Math.max(1, y1 - y0 - 1), start = (y - y0) * FEIN * zeile;
      // Das Raster wiederholt sich alle 4 Pixel: die ersten 4 malen, dann kopieren
      const muster = Math.min(4, x1 - x0) * FEIN * 4;
      for (let x = x0, i = start; x < x0 + 4 && x < x1; x++) {
        const c = f * 16 > BAYER[y % 4][x % 4] + .5 ? b : a;
        for (let fx = 0; fx < FEIN; fx++, i += 4) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
      }
      for (let n = muster; n < zeile; n *= 2) d.copyWithin(start + n, start, start + Math.min(n, zeile - n));
      for (let fy = 1; fy < FEIN; fy++) d.copyWithin(start + fy * zeile, start, start + zeile);
    }
    g.putImageData(bild, x0 * FEIN, y0 * FEIN);
  }
  function sprenkel(y0, y1, farben, n, gr = 1, x0 = 0, x1 = WW) {
    for (let k = 0; k < n; k++) px(farben[k % farben.length], x0 + zz() * (x1 - x0), y0 + zz() * (y1 - y0 - gr), gr, gr);
  }
  function kreis(cx, cy, r, c, nurOben = false) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .6 && (!nurOben || y <= 0)) px(c, cx + x, cy + y);
  }
  function stein(cx, cy, rx, ry, [hell, mitte, dunkel], rand) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      const licht = -(x / rx) * .5 - (y / ry) * .8;
      px(d > .78 && rand ? rand : licht > .45 ? hell : licht < -.35 ? dunkel : mitte, cx + x, cy + y);
    }
  }
  function wolke(cx, cy, b, farbe, schatten) {
    for (let i = 0; i < 4; i++) kreis(cx - b / 2 + i * b / 3.4, cy - (i === 1 || i === 2 ? 3 : 0), Math.round(b / 5 + (i === 1 ? 2 : 0)), farbe, true);
    px(farbe, cx - b / 2 - 2, cy - 1, b + 6, 3);
    px(schatten, cx - b / 2 - 2, cy + 1, b + 6, 1);
  }

  const HOEHLE = {}, BERN = {}, MEER = {}, MAGMA = {}, KANAL = {};
  // Die Welt wird doppelt so fein gebaut: die Formen bleiben auf dem groben Raster,
  // dazu kommt feine Körnung und eine helle Kante oben an jeder Schicht (Paul: "paar mehr pixel")
  const FEIN = 2;
  function* feinschliff(c, G) {
    const gg = c.getContext('2d'), w = c.width, h = c.height, oben = OBEN * FEIN, streifen = Math.ceil((h - oben) / 4);
    let sa = 11;
    // Gleiche Zufallsfolge wie (sa * 16807) % 2147483647, aber nur mit ganzen Zahlen (Schrage), das ist hier viel schneller
    const r = () => {
      const hi = (sa / 127773) | 0, t = 16807 * (sa - hi * 127773) - 2836 * hi;
      sa = t > 0 ? t : t + 2147483647;
      return sa / 2147483647;
    };
    for (let y = oben; y < h; y += streifen) {
      const bild = gg.getImageData(0, y, w, Math.min(streifen, h - y)), d = bild.data;
      for (let i = 0; i < d.length; i += 4) {
        const z = r();
        if (z < .1) { const k = .84 + r() * .06; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
        else if (z > .93) { const k = 1.08 + r() * .08; d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k); }
      }
      gg.putImageData(bild, 0, y);
      yield;
    }
    gg.setTransform(1, 0, 0, 1, 0, 0);
    gg.fillStyle = 'rgba(255,255,255,.14)';
    for (const [a] of G.slice(1)) gg.fillRect(0, a * FEIN + FEIN, w, 1);
  }

  // Baut die Erde. Nach jeder Schicht macht sie Pause (yield), siehe weiterbauen().
  function* weltBauen(nacht) {
    const c = document.createElement('canvas'); c.width = WW * FEIN; c.height = WH * FEIN;
    g = c.getContext('2d'); g.setTransform(FEIN, 0, 0, FEIN, 0, 0); saat = 7;
    const G = SCHICHTEN.map((_, i) => [grenze(i), grenze(i + 1)]);

    // Himmel, Stadt, Fernsehturm, Bohrturm
    if (nacht) {
      verlauf(0, OBEN, '#121733', '#2b2f63');
      for (let k = 0; k < 26; k++) px(k % 5 ? '#c9cde8' : '#fff7d6', zz() * WW, zz() * (OBEN - 24));
      kreis(22, 12, 4, '#f4ecc8'); kreis(24, 11, 3, '#121733');
      wolke(100, 10, 16, '#3a3f72', '#2e325e'); wolke(146, 24, 14, '#3a3f72', '#2e325e');
    } else {
      verlauf(0, OBEN, '#79b9df', '#cbe7f2');
      wolke(30, 14, 22, '#ffffff', '#dce9f3'); wolke(100, 8, 16, '#ffffff', '#dce9f3'); wolke(146, 22, 14, '#ffffff', '#dce9f3');
    }
    for (const [x, w, h] of [[0, 16, 18], [14, 12, 26], [40, 14, 14], [86, 12, 22], [100, 16, 15], [140, 20, 20]]) {
      px(nacht ? '#2b3358' : '#9fb3c4', x, OBEN - h, w, h);
      for (let fy = OBEN - h + 3; fy < OBEN - 3; fy += 4) for (let fx = x + 2; fx < x + w - 2; fx += 3) px(nacht ? (zz() < .45 ? '#ffd86b' : '#3a4370') : '#c4d3df', fx, fy, 1, 2);
    }
    for (const [x, w, h] of [[20, 14, 10], [50, 10, 12], [74, 12, 9], [112, 14, 11]]) {
      px(nacht ? '#4a4560' : '#e6d6b6', x, OBEN - h, w, h); px(nacht ? '#2e2438' : '#8b5a46', x - 1, OBEN - h - 1, w + 2, 2);
      for (let fx = x + 2; fx < x + w - 2; fx += 4) px(nacht ? (zz() < .6 ? '#ffd86b' : '#2b2f4a') : '#6f93ab', fx, OBEN - h + 4, 2, 3);
    }
    px(nacht ? '#6a7396' : '#c5ced6', 129, 12, 3, OBEN - 12); px(nacht ? '#4f587a' : '#a7b0b8', 131, 12, 1, OBEN - 12);
    kreis(130, 26, 5, nacht ? '#7b84a6' : '#d9dee3'); px(nacht ? '#4f587a' : '#a7b0b8', 125, 26, 11, 1); px(nacht ? '#ffd86b' : '#eef2f5', 127, 22, 3, 2);
    for (let y = 2; y < 12; y++) px(y % 4 < 2 ? '#e0543a' : (nacht ? '#9aa2c4' : '#f4f4f4'), 130, y, 1, 1);
    const eisen = nacht ? '#11141f' : '#3a4148';
    for (let k = 0; k < 26; k++) { px(eisen, MX - 10 + k * 10 / 26, OBEN - k); px(eisen, MX + 10 - k * 10 / 26, OBEN - k); }
    px(eisen, MX - 6, OBEN - 10, 13, 1); px(eisen, MX - 3, OBEN - 18, 7, 1);
    px('#e0543a', MX - 5, OBEN - 31, 11, 6); px('#a83a26', MX - 5, OBEN - 26, 11, 1); px('#14232f', MX - 1, OBEN - 29, 3, 2);
    px(nacht ? '#5a5d70' : '#9a9a94', 0, OBEN - 2, WW, 2);

    yield;
    // 0 Asphalt, darunter altes Kopfsteinpflaster
    {
      const [a, b] = G[0];
      px('#3c4147', 0, a, WW, 5); sprenkel(a, a + 5, ['#4c5259', '#2e3237'], 120);
      px('#5a4a3a', 0, a + 5, WW, b - a - 5);
      for (let y = a + 6, r = 0; y < b - 2; y += 4, r++) for (let x = (r % 2) * 3 - 3; x < WW; x += 6) px(['#8b8378', '#7a7268', '#958c80', '#857d70'][Math.floor(zz() * 4)], x, y, 5, 3);
    }
    // Gully mit Leiter bis in die Kanalisation
    {
      const unten = G[2][0] + 8;
      px('#262a2e', 14, OBEN - 1, 9, 2);
      px('#1d1713', 15, OBEN + 1, 7, unten - OBEN);
      for (let y = OBEN + 3; y < unten; y += 3) px('#8d8f93', 16, y, 5, 1);
      px('#6b6e72', 16, OBEN + 1, 1, unten - OBEN); px('#6b6e72', 20, OBEN + 1, 1, unten - OBEN);
    }
    yield;
    // 1 Rohrpost und Leitungen
    {
      const [a, b] = G[1];
      verlauf(a, b, '#6e4b32', '#5e3f29'); sprenkel(a, b, ['#80583b', '#4f3423'], 180);
      const y1 = a + 8; px('#1f4c75', 0, y1, WW, 5); px('#2f6ea6', 0, y1, WW, 4); px('#5b9bd5', 0, y1, WW, 1);
      for (let x = 6; x < WW; x += 26) px('#1f4c75', x, y1 - 1, 2, 7);
      px('#e5b02a', 0, a + 17, WW, 2); px('#b98a00', 0, a + 18, WW, 1);
      px('#14181b', 0, a + 22, WW, 1); px('#c0392b', 0, a + 23, WW, 1); px('#2e7d4f', 0, a + 24, WW, 1);
      const rp = a + 31; px('#7f9aa8', 0, rp - 1, WW, 5); px('#bcd6e2', 0, rp, WW, 3); px('#e6f3f8', 0, rp, WW, 1);
      for (let x = 4; x < WW; x += 10) px('#5c6b74', x, rp - 1, 2, 5);
      KANAL.rohrpost = rp;
    }
    yield;
    // 2 Kanalisation: Ziegelgewölbe und Wasser
    {
      const [a, b] = G[2];
      verlauf(a, b, '#4f3a2c', '#46331f'); sprenkel(a, b, ['#5f4634', '#3a2a1e'], 120);
      const t0 = a + 8, t1 = b - 8;
      for (let y = t0; y < t1; y++) for (let x = 0; x < WW; x++) {
        const fuge = y % 3 === 0 || (x + (Math.floor(y / 3) % 2) * 3) % 6 === 0;
        px(fuge ? '#5e2f22' : ['#8f4a34', '#a0563c', '#86412e'][(x * 7 + y * 13) % 3], x, y);
      }
      for (let bx = -10; bx < WW + 30; bx += 40) for (let y = t0 + 3; y < t1 - 2; y++) {
        const h = y - (t0 + 3), halb = 16;
        const breite = h < 8 ? Math.round(Math.sqrt(Math.max(0, halb * halb - (8 - h) * (8 - h) * 4))) : halb;
        px(h < 2 ? '#2a1712' : '#18120f', bx - breite, y, breite * 2, 1);
      }
      px('#2e5a54', 0, t1 - 5, WW, 3); px('#4f8a80', 0, t1 - 5, WW, 1);
      px('#6a6058', 0, t1 - 2, WW, 2);
      KANAL.wasser = t1 - 5; KANAL.boden = t1 - 2;
    }
    yield;
    // 3 U-Bahn-Tunnel
    {
      const [a, b] = G[3];
      verlauf(a, b, '#6d7378', '#5d6368'); sprenkel(a, b, ['#7d8388', '#4f555a'], 140);
      const t0 = a + 10, t1 = b - 9;
      px('#16181b', 0, t0, WW, t1 - t0); px('#22262b', 0, t0, WW, 3);
      px('#3a3f45', 0, t0 + 4, WW, 1);
      for (let x = 10; x < WW; x += 32) { px('#ffd27a', x, t0 + 1, 3, 1); px('#5a4a2a', x - 1, t0 + 2, 5, 1); }
      for (let x = 0; x < WW; x += 4) px('#3d3228', x, t1 - 2, 2, 2);
      px('#a8aeb4', 0, t1 - 3, WW, 1);
      KANAL.gleis = t1;
    }
    yield;
    // 4 Geisterbahnhof: Fliesen, Säulen, altes Schild, zugemauerter Ausgang
    {
      const [a, b] = G[4];
      verlauf(a, b, '#5a5862', '#4c4a54'); sprenkel(a, b, ['#6a6872', '#3c3a44'], 100);
      const t0 = a + 9, t1 = b - 10;
      for (let y = t0; y < t1 - 6; y++) for (let x = 0; x < WW; x++) px(x % 5 === 0 || y % 4 === 0 ? '#a8a08c' : (zz() < .06 ? '#9c937c' : '#d4ccb6'), x, y);
      sprenkel(t0, t1 - 6, ['#7b7262', '#8f8672'], 90, 2);
      px('#8c8579', 0, t1 - 6, WW, 3); px('#d8b23a', 0, t1 - 6, WW, 1);
      px('#141217', 0, t1 - 3, WW, 3);
      for (let x = 24; x < WW; x += 38) { px('#a49d8e', x, t0, 4, t1 - t0 - 6); px('#8a8374', x + 3, t0, 1, t1 - t0 - 6); }
      px('#25406a', 88, t0 + 4, 30, 7); for (let k = 0; k < 6; k++) px('#d9e1ec', 91 + k * 4, t0 + 6, 3, 3);
      for (let y = t0; y < t1 - 6; y++) for (let x = 0; x < 16; x++) px(y % 3 === 0 || (x + (Math.floor(y / 3) % 2) * 2) % 5 === 0 ? '#6a3b2c' : '#9a4f38', x, y);
      for (let k = 0; k < 6; k++) { px('#c8c4bb', 140 + k, t0 + k, 1, 1); px('#c8c4bb', 146 - k, t0 + k, 1, 1); }
      KANAL.geist = t0;
    }
    yield;
    // 5 Bunker: dicker Beton, Stahltür, Warnstreifen
    {
      const [a, b] = G[5];
      px('#7d8085', 0, a, WW, b - a);
      for (let y = a + 2; y < b; y += 5) px('#6f7277', 0, y, WW, 1);
      sprenkel(a, b, ['#8d9095', '#62656a'], 160);
      const t0 = a + 14, t1 = b - 12;
      px('#2b2d31', 0, t0, WW, t1 - t0); px('#3a3d42', 0, t1 - 3, WW, 3);
      const tx = 104, th = t1 - t0 - 6;
      for (let y = t0 + 2; y < t0 + 2 + th + 4; y++) for (let x = tx - 3; x < tx + 21; x++) px(((x + y) >> 1) % 2 ? '#e5b02a' : '#1d1d1d', x, y);
      px('#596169', tx, t0 + 4, 18, th); px('#6e7780', tx, t0 + 4, 18, 1);
      for (const [rx, ry] of [[2, 2], [15, 2], [2, th - 3], [15, th - 3]]) px('#a9b0b8', tx + rx, t0 + 4 + ry);
      const ry = t0 + 4 + th / 2;
      for (let k = 0; k < 16; k++) { const w = k / 16 * Math.PI * 2; px('#b9c0c8', tx + 9 + Math.cos(w) * 4, ry + Math.sin(w) * 4); }
      px('#b9c0c8', tx + 5, ry, 9, 1); px('#b9c0c8', tx + 9, ry - 4, 1, 9);
      for (let k = 0; k < 5; k++) px('#d9d9d0', 30 + k * 4, t0 + 5, 3, 4);
      KANAL.bunker = t0;
    }
    yield;
    // 6 Versteckte Höhle mit See, Tropfsteinen und Kristallen
    {
      const [a, b] = G[6];
      verlauf(a, b, '#3a3e4a', '#30333e'); sprenkel(a, b, ['#4a4f5d', '#262932'], 180);
      const oben = [], unten = [];
      for (let x = 0; x < WW; x++) { oben[x] = Math.round(a + 10 + Math.sin(x * .09) * 3 + Math.sin(x * .23 + 1) * 2); unten[x] = Math.round(b - 8 - Math.sin(x * .07 + 2) * 3 - Math.sin(x * .31) * 1.5); }
      for (let x = 0; x < WW; x++) for (let y = oben[x]; y < unten[x]; y++) px('#121622', x, y);
      const see = Math.round(b - 8 - (b - a) * .3);
      for (let x = 0; x < WW; x++) for (let y = Math.max(see, oben[x]); y < unten[x]; y++) {
        const f = (y - see) / Math.max(1, unten[x] - see);
        px(f * 16 > BAYER[y % 4][x % 4] + 3 ? '#123a5c' : '#1f5f8a', x, y);
      }
      px('#5fa8d8', 0, see, WW, 1);
      HOEHLE.see = see; HOEHLE.decke = Math.min(...oben); HOEHLE.zapfen = [];
      for (let k = 0; k < 14; k++) {
        const x = Math.round(4 + zz() * (WW - 8)), l = 3 + Math.round(zz() * 8);
        for (let i = 0; i < l; i++) px(i > l - 3 ? '#8a93a8' : '#5a6172', x - Math.floor((l - i) / 4), oben[x] + i, 1 + Math.floor((l - i) / 2.2), 1);
        HOEHLE.zapfen.push([x, oben[x] + l]);
      }
      for (let k = 0; k < 6; k++) { const x = Math.round(10 + zz() * (WW - 20)), l = 2 + Math.round(zz() * 4); for (let i = 0; i < l; i++) px('#4c5264', x - Math.floor(i / 2), see - i - 1, 1 + i, 1); }
      HOEHLE.kristalle = [];
      for (let k = 0; k < 8; k++) {
        const x = Math.round(6 + zz() * (WW - 12)), oberhalb = zz() < .5, y = oberhalb ? oben[x] + 1 : see - 2, farbe = k % 2 ? '#5ef2ff' : '#c08bff';
        HOEHLE.kristalle.push([x, y, farbe, oberhalb]);
      }
    }
    yield;
    // 7 Eiszeit: Sand, Kies, Mammut-Skelett
    {
      const [a, b] = G[7];
      verlauf(a, b, '#d9b26a', '#c39350');
      for (let y = a + 6; y < b; y += 9) for (let x = 0; x < WW; x++) if (Math.sin(x * .1 + y) > -.2) px('#b8874a', x, y + Math.round(Math.sin(x * .05 + y) * 1.5));
      sprenkel(a, b, ['#e8cc8f', '#a87a40', '#8c7a66'], 280);
      for (let k = 0; k < 4; k++) px('#cfe9f3', 100 + k * 13 + zz() * 4, a + 8 + zz() * 6, 4, 2);
      const mx = 92, my = Math.round(a + (b - a) * .55), k = '#f1e8d4', r = '#b8ab90';
      stein(mx + 34, my - 6, 6, 5, ['#fbf5e8', k, r], r);
      for (let i = 0; i < 14; i++) px('#f7efdc', mx + 38 + i * .9, my - 2 + Math.sin(i / 14 * Math.PI) * 6 - i * .5, 2, 2);
      for (let i = 0; i < 30; i++) px(k, mx + i, my - 8 + Math.sin(i / 30 * Math.PI) * -4, 2, 2);
      for (let i = 0; i < 7; i++) { const x = mx + 6 + i * 3.4; for (let j = 0; j < 9 - Math.abs(i - 3); j++) px(i % 2 ? k : '#e9dec6', x, my - 6 - Math.sin((x - mx) / 30 * Math.PI) * 4 + j); }
      for (const lx of [mx + 4, mx + 9, mx + 24, mx + 29]) { px(k, lx, my + 2, 2, 10); px(r, lx + 1, my + 2, 1, 10); px(k, lx - 1, my + 12, 4, 1); }
      for (let i = 0; i < 6; i++) px(k, mx - 1 - i, my - 6 + i * 1.5, 1, 1);
      KANAL.schatz = [20, Math.round(a + (b - a) * .62)];
    }
    yield;
    // 8 Bernsteinwald: Braunkohle, versteinerte Stämme, Farne, leuchtender Bernstein mit Mücke
    {
      const [a, b] = G[8];
      verlauf(a, b, '#4a3524', '#2e2017'); sprenkel(a, b, ['#5a4230', '#22180f'], 240);
      for (const [y0, h] of [[.16, 4], [.58, 6], [.86, 3]]) {
        const y = Math.round(a + (b - a) * y0);
        for (let x = 0; x < WW; x++) px(BAYER[y % 4][x % 4] > 10 ? '#241a14' : '#140f0b', x, y + Math.round(Math.sin(x * .06 + y0 * 9) * 1.2), 1, h);
      }
      for (const x of [14, 138]) {
        const top = a + 5, bot = b - 5;
        px('#5c4330', x, top, 8, bot - top); px('#7a5a3e', x + 1, top, 2, bot - top); px('#3e2c1f', x + 7, top, 1, bot - top);
        for (let y = top + 3; y < bot; y += 5) px('#3e2c1f', x, y, 8, 1);
        for (let k = 0; k < 5; k++) px('#5c4330', x - 3 + k * 3.5, bot - 1, 2, 1);
      }
      for (const [fx, fy, dir] of [[30, .4, 1], [118, .74, -1]]) {
        const cy = Math.round(a + (b - a) * fy);
        for (let i = 0; i < 20; i++) {
          const x = fx + i * dir, y = cy - Math.round(Math.sin(i / 20 * 1.4) * 7);
          px('#a8916a', x, y);
          if (i % 2 === 0 && i > 1) {
            const l = Math.max(1, Math.round(5 - Math.abs(i - 9) * .4));
            for (let j = 1; j <= l; j++) { px('#8a7552', x + j * dir * .6, y - j); px('#8a7552', x + j * dir * .6, y + j); }
          }
        }
      }
      BERN.tropfen = [];
      for (let k = 0; k < 9; k++) {
        const x = Math.round(24 + zz() * (WW - 48)), y = Math.round(a + 6 + zz() * (b - a - 12)), r = 1 + Math.round(zz() * 1.4);
        kreis(x, y, r, '#e8931c'); px('#ffd36b', x - r + 1, y - r + 1); BERN.tropfen.push([x, y, r]);
      }
      const bx = 92, by = Math.round(a + (b - a) * .4);
      stein(bx, by, 11, 8, ['#ffd36b', '#f0a024', '#b8650f'], '#7a3e08');
      px('#2a1a0e', bx - 3, by, 6, 1); px('#2a1a0e', bx + 3, by - 1, 2, 2); px('#2a1a0e', bx - 5, by + 1, 2, 1);
      px('#c9e3ff', bx - 2, by - 3, 3, 2); px('#c9e3ff', bx + 1, by - 3, 3, 2);
      for (const [lx, ly] of [[-2, 1], [0, 1], [2, 1]]) { px('#2a1a0e', bx + lx, by + ly, 1, 2); px('#2a1a0e', bx + lx - 1, by + ly + 2); }
      px('#fff1c2', bx - 7, by - 5, 3, 1); px('#fff1c2', bx - 8, by - 4, 1, 2);
      BERN.gross = [bx, by];
    }
    yield;
    // 9 Rupelton mit Haizähnen, Schnecken und einem riesigen Kiefer
    {
      const [a, b] = G[9];
      for (let y = a; y < b; y++) { const band = Math.floor((y - a) / 6) % 2; for (let x = 0; x < WW; x++) px(band ? '#555b69' : (BAYER[y % 4][x % 4] > 12 ? '#4c515e' : '#5b6170'), x, y); }
      sprenkel(a, b, ['#646b7a', '#454a56'], 140);
      for (let k = 0; k < 8; k++) {
        const x = Math.round(6 + zz() * 50), y = Math.round(a + 6 + zz() * (b - a - 14));
        for (let i = 0; i < 5; i++) px('#f1ead8', x - (4 - i) / 2, y + i, 5 - i, 1);
        px('#b8ab90', x - 2, y, 5, 1);
      }
      for (const [x, y] of [[26, .78], [142, .2]]) {
        const cy = Math.round(a + (b - a) * y);
        for (let w = 0; w < 26; w += .25) { const r = 1 + w * .22; px(w % 3 < 1.5 ? '#d8c391' : '#b49a68', x + Math.cos(w) * r, cy + Math.sin(w) * r); }
      }
      // Riesenkiefer: Maul offen, Zahnreihen oben und unten
      const jx = 108, jy = Math.round(a + (b - a) * .5), R = 28, H = Math.min(18, (b - a) * .32);
      for (let y = -H; y <= H; y++) for (let x = -R; x <= R; x++) if ((x * x) / (R * R) + (y * y) / (H * H) < .86) px(BAYER[(y + 40) % 4][(x + 40) % 4] > 9 ? '#262a33' : '#1c1f27', jx + x, jy + y);
      for (let w = 0; w <= Math.PI; w += .015) {
        const x = jx + Math.cos(w) * R;
        px('#e9dfc4', x - 1, jy - Math.sin(w) * H - 1, 3, 3); px('#b8ab90', x - 1, jy - Math.sin(w) * H + 1, 3, 1);
        px('#e9dfc4', x - 1, jy + Math.sin(w) * H - 1, 3, 3); px('#b8ab90', x - 1, jy + Math.sin(w) * H - 2, 3, 1);
      }
      for (let k = 0; k < 11; k++) {
        const w = .2 + k * (Math.PI - .4) / 10, x = Math.round(jx + Math.cos(w) * R * .97);
        const yo = Math.round(jy - Math.sin(w) * H + 2), yu = Math.round(jy + Math.sin(w) * H - 2), l = 4 + Math.round(Math.sin(w) * 4);
        for (let i = 0; i < l; i++) { const br = Math.max(1, Math.round((l - i) / 1.6)); px(i < 2 ? '#fffaf0' : '#f1ead8', x - br / 2, yo + i, br, 1); px(i < 2 ? '#fffaf0' : '#e6dcc4', x - br / 2, yu - i, br, 1); }
      }
      MEER.kiefer = [jx, jy, R, H];
    }
    yield;
    // 10 Ur-Meer: tiefes Salzwasser, Lichtstrahlen, versteinerter Fisch
    {
      const [a, b] = G[10];
      verlauf(a, b, '#16525c', '#061a20');
      for (let k = 0; k < 5; k++) for (let y = a; y < b - 10; y++) { const x = 20 + k * 30 + (y - a) * .5; if (BAYER[y % 4][Math.round(x) % 4] < 4) px('#2a7f8a', x, y, 3, 1); }
      px('#2c2a26', 0, b - 9, WW, 9); sprenkel(b - 9, b, ['#4a463c', '#1a1814'], 90);
      for (let k = 0; k < 5; k++) { const x = 70 + k * 18; for (let i = 0; i < 6 + (k % 3) * 3; i++) px(k % 2 ? '#2f8a6a' : '#3aa37c', x + Math.round(Math.sin(i * .8) * 1.5), b - 10 - i); }
      const fx = 24, fy = b - 14;
      for (let i = 0; i < 22; i++) px('#e9e2cc', fx + i, fy, 1, 1);
      for (let i = 2; i < 18; i += 2) { px('#e9e2cc', fx + i, fy - 3, 1, 3); px('#e9e2cc', fx + i, fy + 1, 1, 3); }
      kreis(fx + 23, fy, 2, '#e9e2cc'); px('#061a20', fx + 24, fy - 1);
      for (let i = 0; i < 4; i++) { px('#e9e2cc', fx - i, fy - i); px('#e9e2cc', fx - i, fy + i); }
      MEER.a = a; MEER.b = b;
    }
    yield;
    // 11 Magma: Kruste mit Glutrissen, darunter Lava
    {
      const [a, b] = G[11];
      verlauf(a, a + 34, '#2a120e', '#4a1a10'); sprenkel(a, a + 34, ['#5b2414', '#1a0a08'], 160, 2);
      for (let k = 0; k < 9; k++) { let x = zz() * WW, y = a + 3; for (let i = 0; i < 30; i++) { px(i > 22 ? '#ffb347' : '#ff6a1a', x, y); x += Math.round(zz() * 2 - 1); y += 1; } }
      for (const [x, w] of [[30, 6], [120, 8]]) for (let y = a + 4; y < a + 34; y++) { const f = (y - a) / 30; px(f > .5 ? '#ffd25a' : '#ff8a2a', x + Math.sin(y * .4) * 1.5, y, Math.round(w * (.4 + f * .6)), 1); }
      verlauf(a + 34, b, '#ff7a1f', '#ffe07a');
      for (let k = 0; k < 22; k++) { const x = zz() * WW, y = a + 38 + zz() * (b - a - 44); px(k % 3 ? '#b8441a' : '#7a2a12', x, y, 6 + zz() * 12, 2 + zz() * 2); }
      MAGMA.oben = a + 34;
    }
    for (let i = 1; i < SCHICHTEN.length; i++) px('rgba(0,0,0,.35)', 0, grenze(i), WW, 1);
    yield* feinschliff(c, G);
    return c;
  }

  // ---------- Bühne ----------
  const box = document.createElement('div');
  box.className = 'schacht-box';
  box.innerHTML = `<div class="schacht">
      <canvas role="img"></canvas>
      <div class="s-hud" aria-hidden="true"><div class="s-zaehler"><span class="s-klappen"></span><small>${t('schacht.von')}</small></div><div class="s-flap"></div></div>
      <div class="s-wie" aria-hidden="true">${t('schacht.wie')}</div>
      <div class="s-rekord" aria-hidden="true">${t('schacht.rekord')}</div>
      <div class="s-gross" aria-hidden="true"></div>
      <button type="button" class="s-ton"></button>
    </div>
    <p class="s-neu" hidden></p>
    <p class="s-naechste"></p>`;
  // Beim Bohren füllt der Schacht den ganzen Bildschirm: er hängt dann direkt am <body> (sonst würde ein
  // animierter Bildschirm drumherum das Vollbild verschieben). Der Platzhalter hält solange seinen Platz frei.
  let buehnenEl = null;
  const q = (s) => box.querySelector(s) || buehnenEl?.querySelector(s);
  const buehne = buehnenEl = q('.schacht'), lw = q('canvas'), ctx = lw.getContext('2d');
  const platz = document.createElement('div'); platz.className = 's-platz';

  let welt = null, weltNacht = null, s = 4, VHW = 100, kamera = 0, zoom = null, wackeln = 0, blitz = 0, teile = [], risse = [], letzteZeit = 0;
  let summe = 0, stuecke = [], laeuft = null, serie = 0, rekordAlt = 0, rekordGemeldet = false, freund = null, eier = {};
  let anzeigeT = 0, dreht = false, heiss = false;
  const nacht = () => document.documentElement.dataset.thema === 'dunkel';

  function groesse() {
    const r = lw.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    const breit = Math.max(1, Math.round(r.width * d)), hoch = Math.max(1, Math.round(r.height * d));
    if (lw.width !== breit || lw.height !== hoch) { lw.width = breit; lw.height = hoch; }   // jede Zuweisung leert das Bild, das blitzte braun auf
    s = lw.width / WW;
    // Im Vollbild weiter weg (Paul: "bisschen mehr zoomed out"): gut 240 Pixel Tiefe im Bild, daneben geht die Erde weiter
    if (box.classList.contains('voll')) s = Math.min(lw.width / (WW * 1.15), lw.height / 240);
    VHW = lw.height / s;
    if (!laeuft && zoom === null) kamera = kameraZiel(Y(summe));
  }
  const kameraZiel = (y) => klemm(y - VHW * .45, 0, Math.max(0, WH - VHW));

  // bewegte Kleinigkeiten. eier = seltene Überraschungen, pro Runde neu ausgelost
  function leben(tt) {
    const sicht = (i) => zoom !== null || (grenze(i + 1) > kamera - 10 && grenze(i) < kamera + VHW + 10);
    const P = (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const alpha = (a, f) => { ctx.globalAlpha = a; f(); ctx.globalAlpha = 1; };
    if (sicht(0) && nacht() && (tt % 1.4) < .7) P('#ff5a3a', 130, 2, 1, 2);
    if (sicht(1)) { const rp = KANAL.rohrpost, x = ((tt * 90) % 420) - 60; P('#c0392b', x, rp, 7, 3); P('#8d9aa2', x - 1, rp, 1, 3); P('#8d9aa2', x + 7, rp, 1, 3); }
    if (sicht(2)) {
      const w = KANAL.wasser;
      for (let k = 0; k < 10; k++) P('#9fd1c6', (k * 37 + tt * 14) % WW, w + 1, 3, 1);
      if ((tt % 3.2) < 2.9) { P('#ff3b3b', 128, w - 4); P('#ff3b3b', 131, w - 4); }
      if (eier.ratte) {
        const f = (tt % 7) / 2.4;
        if (f < 1) {
          const x = -14 + f * (WW + 28), y = KANAL.boden - 3, bein = (tt * 16 | 0) % 2;
          P('#6b5d55', x, y, 7, 3); P('#6b5d55', x + 7, y + 1, 2, 2); P('#e8a0a0', x + 9, y + 2); P('#14232f', x + 7, y + 1);
          P('#8a7a70', x - 5, y + 2, 5, 1); P('#5a4d45', x + 1 + bein, y + 3); P('#5a4d45', x + 5 - bein, y + 3);
        }
      }
      if (eier.doener) {
        const x = ((tt * 7) % (WW + 30)) - 15, y = w - 3 + Math.sin(tt * 2) * .6;
        P('#d9a05b', x, y + 1, 9, 2); P('#f3d9a4', x + 1, y, 7, 1); P('#7cc05a', x + 2, y + 1, 2, 1); P('#c94a32', x + 5, y + 1, 2, 1); P('#8a5a3a', x + 1, y + 2, 7, 1);
      }
    }
    if (sicht(3)) {
      const t1 = KANAL.gleis, x0 = ((tt * 55) % 360) - 120;
      for (let w = 0; w < 3; w++) {
        const x = x0 + w * 33;
        P('#f2c200', x, t1 - 15, 31, 10); P('#c99a00', x, t1 - 7, 31, 2); P('#fff3c4', x + 2, t1 - 13, 27, 1);
        for (let f = 0; f < 4; f++) P('#fff1b8', x + 3 + f * 7, t1 - 12, 4, 3);
        P('#14232f', x + 4, t1 - 5, 3, 1); P('#14232f', x + 24, t1 - 5, 3, 1);
      }
      P('#fff6c8', x0 + 97, t1 - 11, 2, 2);
    }
    if (sicht(4) && eier.geist) {
      const f = (tt % 8) / 3.6;
      if (f < 1) {
        const gx = 60 + Math.sin(tt * .9) * 30, gy = KANAL.geist + 6 + Math.sin(tt * 2.3) * 2;
        alpha(.85 * Math.sin(f * Math.PI), () => { P('#f6f7ff', gx, gy + 1, 8, 7); P('#f6f7ff', gx + 1, gy, 6, 1); for (let k = 0; k < 4; k++) P('#f6f7ff', gx + k * 2 + ((tt * 6 | 0) % 2), gy + 8, 1, 1); P('#14232f', gx + 2, gy + 3, 1, 2); P('#14232f', gx + 5, gy + 3, 1, 2); P('#14232f', gx + 3, gy + 6, 2, 1); });
      }
    }
    if (sicht(5)) {
      const an = Math.sin(tt * 13) + Math.sin(tt * 7.3) > -.6;
      P(an ? '#ffe9a6' : '#6b6450', 40, KANAL.bunker + 1, 3, 2);
      if (an) alpha(.18, () => P('#ffe9a6', 30, KANAL.bunker + 3, 23, 10));
    }
    if (sicht(6) && HOEHLE.kristalle) {
      for (const [x, y, farbe, oben] of HOEHLE.kristalle) {
        const pul = .55 + .45 * Math.sin(tt * 2.4 + x);
        alpha(.25 * pul, () => P(farbe, x - 3, y - (oben ? 0 : 4), 7, 6));
        P(farbe, x, oben ? y : y - 3, 1, 4); P(farbe, x - 1, oben ? y + 1 : y - 2, 3, 2);
      }
      const [zx, zy] = HOEHLE.zapfen[Math.floor(tt / 1.6) % HOEHLE.zapfen.length];
      const f = (tt % 1.6) / 1.6, dy = zy + f * f * (HOEHLE.see - zy);
      if (dy < HOEHLE.see) P('#9fd8ff', zx, dy, 1, 2); else P('#9fd8ff', zx - 2, HOEHLE.see - 1, 5, 1);
      for (let k = 0; k < 8; k++) P('#7cc4f0', (k * 23 + tt * 9) % WW, HOEHLE.see + 2 + (k % 3) * 3, 3, 1);
      if (eier.fledermaus) {
        const fl = (tt % 6) / 1.8;
        if (fl < 1) {
          const x = WW + 10 - fl * (WW + 30), y = HOEHLE.decke + 8 + Math.sin(fl * 9) * 4, auf = (tt * 14 | 0) % 2;
          P('#14161c', x, y, 3, 2); P('#ff4a4a', x, y);
          if (auf) { P('#14161c', x - 4, y - 2, 4, 1); P('#14161c', x + 3, y - 2, 4, 1); P('#14161c', x - 3, y - 1, 3, 1); P('#14161c', x + 3, y - 1, 3, 1); }
          else { P('#14161c', x - 4, y + 1, 4, 1); P('#14161c', x + 3, y + 1, 4, 1); }
        }
      }
    }
    if (sicht(7) && eier.schatz) {
      const [sx, sy] = KANAL.schatz;
      P('#3c2a18', sx - 1, sy - 1, 18, 12); P('#7a4a24', sx, sy + 3, 16, 8); P('#5e3818', sx, sy + 9, 16, 2);
      P('#8f5a2e', sx, sy, 16, 4); P('#a96b37', sx, sy, 16, 1); P('#e8b923', sx, sy + 3, 16, 1); P('#e8b923', sx + 7, sy + 2, 3, 4);
      const f = (tt * 1.3) % 1; if (f < .35) { const k = f < .17 ? 1 : 2; P('#fff7c2', sx + 4, sy - 2 - k, 1, k * 2 + 1); P('#fff7c2', sx + 4 - k, sy - 2, k * 2 + 1, 1); }
    }
    if (sicht(8) && BERN.gross) {
      const glut = (x, y, rx, ry, a) => alpha(a, () => { P('#ffb12a', x - rx, y - ry * .55, rx * 2 + 1, ry * 1.1 + 1); P('#ffb12a', x - rx * .7, y - ry * .85, rx * 1.4 + 1, ry * 1.7 + 1); P('#ffb12a', x - rx * .4, y - ry, rx * .8 + 1, ry * 2 + 1); });
      for (const [x, y, r] of BERN.tropfen) glut(x, y, r + 3, r + 3, .14 + .12 * Math.sin(tt * 1.8 + x));
      const [bx, by] = BERN.gross, pul = .5 + .5 * Math.sin(tt * 1.4);
      glut(bx, by, 16, 12, .14 + .12 * pul);
      glut(bx, by, 21, 16, .08 + .08 * pul);
      if ((tt % 2.6) < .2) P('#ffffff', bx - 6, by - 5, 2, 1);
    }
    if (sicht(9) && MEER.kiefer) {
      const [jx, jy, R, H] = MEER.kiefer, k = Math.floor(tt / .9) % 11, w = .2 + k * (Math.PI - .4) / 10;
      if ((tt % .9) < .25) P('#ffffff', jx + Math.cos(w) * R * .97, jy - Math.sin(w) * H + 3, 1, 1);
    }
    if (sicht(10)) {
      const { a, b } = MEER;
      for (let k = 0; k < 9; k++) { const y = b - 10 - ((tt * 12 + k * 17) % (b - a - 12)); P('#bfeff2', 120 + k * 4 + Math.sin(tt * 3 + k) * 2, y, 1, 1); }
      // Leuchtquallen
      for (const [qx, qy, farbe, ph] of [[96, .3, '#7ff5ff', 0], [136, .55, '#ff8ff0', 1.7], [58, .45, '#a9ff8f', 3.1]]) {
        const zug = (Math.sin(tt * 1.6 + ph) + 1) / 2, x = qx + Math.sin(tt * .5 + ph) * 6, y = a + (b - a) * qy - zug * 5;
        alpha(.2, () => { P(farbe, x - 7, y - 4, 15, 12); P(farbe, x - 5, y - 6, 11, 16); });
        P(farbe, x - 5, y, 11, 2); P(farbe, x - 4, y - 1, 9, 1); P(farbe, x - 3, y - 2, 7, 1); alpha(.7, () => P('#ffffff', x - 2, y - 1, 3, 1));
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5 + zug * 4; j++) alpha(.8 - j * .09, () => P(farbe, x - 4 + i * 2 + Math.round(Math.sin(tt * 3 + j * .7 + i) * .9), y + 2 + j, 1, 1));
      }
      if (eier.auge) {
        const f = (tt % 9) / 3;
        if (f < 1) {
          const auf = Math.min(1, Math.sin(f * Math.PI) * 1.6), x = 140, y = Math.round(a + (b - a) * .7);
          alpha(.92, () => {
            const reihen = Math.max(1, Math.round(auf * 3));
            for (let k = -reihen; k <= reihen; k++) { const w = Math.round(14 - (Math.abs(k) / 3) ** 2 * 9); P('#d8f06a', x - w / 2, y + k, w, 1); }
            if (reihen > 1) { const pz = Math.min(reihen, 2); P('#0a0a0a', x - 1, y - pz, 2, pz * 2 + 1); }
            alpha(.25, () => P('#d8f06a', x - 9, y - 5, 19, 11));
          });
        }
      }
    }
    if (sicht(11)) {
      const a = MAGMA.oben;
      alpha(.25 + .1 * Math.sin(tt * 3), () => P('#ffb347', 0, a - 8, WW, 8));
      for (let x = 0; x < WW; x += 2) P('#ffe9a0', x, a + Math.round(Math.sin(x * .2 + tt * 3) * 1.2), 2, 1);
      for (let k = 0; k < 9; k++) { const f = (tt * .8 + k * .37) % 1, x = (k * 29 + 11) % WW; P(f < .7 ? '#ffe08a' : '#7a2a12', x, a + 8 + k * 6 - f * 3, f < .7 ? 3 : 2, 2); }
      for (let k = 0; k < 12; k++) { const f = (tt * .5 + k * .13) % 1, x = (k * 17 + Math.sin(tt + k) * 4) % WW; alpha(1 - f, () => P('#ffcf6b', x, a - f * 44, 1, 1)); }
      // Lava-Fontänen, abwechselnd
      for (const [fx, ph] of [[34, 0], [128, 1.6]]) {
        const f = ((tt + ph) % 3.2) / 1.1;
        if (f < 1) for (let k = 0; k < 10; k++) { const h = Math.sin(f * Math.PI) * (18 + k * 1.5), dx = (k - 4.5) * f * 1.8; P(k % 3 ? '#ffb347' : '#fff1a8', fx + dx, a - h + k * 1.2, 2, 2); }
      }
    }
  }

  function schachtZeichnen(bisPunkte, tt) {
    const P = (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const P2 = (c, x, y, w = .5, h = .5) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h); };   // halbe Pixel für feine Details
    let p0 = 0;
    stuecke.forEach((st, i) => {
      const p1 = Math.min(st.bis, bisPunkte);
      if (p1 > p0) { const a = Math.round(Y(p0)), b = Math.round(Y(p1)); P('#120c0a', MX - 5, a, 11, b - a); P(i % 2 ? '#f5b62d' : '#3fb7b0', MX - 5, a, 2, b - a); P('#2a1e18', MX + 5, a, 1, b - a); }
      p0 = st.bis;
    });
    const y = Math.round(Y(bisPunkte));
    // Schlagbohrer: der Kopf zieht im Takt des Ratterns kurz hoch (gleiche Frequenz wie Ton und Wackeln)
    const L = laeuft, schlaegt = dreht && L && L.rattern;
    const hub = schlaegt ? Math.round(Math.max(0, Math.sin((performance.now() / 1000 - L.ratternT0) * L.rattern * Math.PI * 2)) * 2) / 2 : 0;
    const yb = y - hub, cx = MX + .5;
    P('#9aa3ab', MX - 1, OBEN - 25, 3, yb - OBEN + 20); P('#c9d0d6', MX - 1, OBEN - 25, 1, yb - OBEN + 20);
    P2('#6f7880', MX + 1.5, OBEN - 25, .5, yb - OBEN + 20);
    if (dreht) for (let yy = OBEN - 25 + (tt * 46) % 5; yy < yb - 10; yy += 5) P2('#7d868e', MX - 1, yy, 3, .5);   // Gestänge dreht sich
    const wa = dreht ? Math.round(Math.sin(tt * 60) * 1.4) / 2 : 0;   // zittert um halbe Pixel
    const rand = '#14232f';
    const [k1, k2, k3] = heiss ? ['#ff6a2b', '#ffd27a', '#b8401c'] : ['#f5b62d', '#ffe08a', '#b77a1c'];
    // Motorblock
    P2(rand, MX - 6 + wa, yb - 9, 13, 5); P2('#e0543a', MX - 5 + wa, yb - 8.5, 11, 3.5);
    P2('#ff8f73', MX - 5 + wa, yb - 8.5, 11, .5); P2('#a83a26', MX - 5 + wa, yb - 5.5, 11, .5);
    for (const rx of [-4, 4]) P2(rand, MX + rx + wa, yb - 7, .5, .5);
    for (const rx of [-2, -.5, 1, 2.5]) P2('#b8432f', cx + rx + wa, yb - 7.5, .5, 1.5);   // Lüftungsschlitze
    // Spiralbohrer: die Wendel läuft beim Drehen sichtbar nach unten
    const phase = dreht ? tt * 14 : 0;
    for (let r = 0; r < 12; r++) {
      const w = Math.max(1, Math.round((11 - r * .85) * 2) / 2), yy = yb - 4 + r * .5, links = cx - w / 2 + wa;
      P2(rand, links - .5, yy, w + 1, .5);
      for (let c = 0; c < w * 2; c++) {
        const band = (((c * .5 + r * .5 - phase) % 4) + 4) % 4;   // schräge Rillen, Abstand 4 Pixel
        let f = band < 1 ? k3 : band < 1.5 ? k2 : k1;
        if (c === 0) f = k3; else if (c === w * 2 - 1 && f === k3) f = k1;   // rund: linke Kante im Schatten
        P2(f, links + c * .5, yy);
      }
    }
    P2(rand, cx - .5 + wa, yb + 2, 1, .5); P2('#fff6c8', cx - .25 + wa, yb + 2);
    if (heiss) { ctx.globalAlpha = .3 + .15 * Math.sin(tt * 20); P('#ff8a3d', MX - 8, yb - 10, 17, 14); ctx.globalAlpha = 1; }
    return y;
  }
  // Farbe aufhellen (f > 0) oder abdunkeln (f < 0)
  function mischen(hex, f) {
    const n = parseInt(hex.slice(1), 16), z = f > 0 ? 255 : 0, a = Math.abs(f);
    const k = (v) => Math.round(v + (z - v) * a);
    return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`;
  }
  function funken(y, farbe, n, stark) {
    for (let k = 0; k < n; k++) {
      const seite = Math.random() < .5 ? -1 : 1, z = Math.random();
      teile.push({
        x: MX + .5 + seite * (1 + Math.random() * 4), y: y + 1,
        vx: seite * (8 + Math.random() * (stark ? 80 : 42)), vy: -18 - Math.random() * (stark ? 72 : 36),
        l: .5 + Math.random() * .6, g: Math.random() < .3 ? 1.5 : Math.random() < .5 ? 1 : .5,
        c: z < .22 ? '#ffe08a' : z < .55 ? farbe : z < .8 ? mischen(farbe, -.35) : mischen(farbe, .3),
      });
    }
  }
  // Staub: kleine Wolken, die aufsteigen und verblassen
  function staub(x, y, farbe, n, kraft = 1) {
    for (let k = 0; k < n; k++) {
      const l = .7 + Math.random() * .6, seite = Math.random() < .5 ? -1 : 1;
      teile.push({
        staub: true, x: x + seite * (3 + Math.random() * 3), y: y + (Math.random() - .5) * 3,
        vx: seite * (6 + Math.random() * 12) * kraft, vy: -2 - Math.random() * 6 * kraft,
        r: .8 + Math.random() * 1.2, l0: l, l, c: mischen(farbe, .45),
      });
    }
  }
  // Beim Durchbruch reißt die neue Schicht sternförmig auf
  function reissen(y) {
    for (let k = 0; k < 7; k++) {
      const w0 = (k + .5) / 7 * Math.PI + (Math.random() - .5) * .4, laenge = 7 + Math.random() * 13;
      let x = MX + .5, yy = y + 1, w = w0;
      const pkt = [[x, yy]];
      for (let st = 0; st < 4; st++) { w = w0 + (Math.random() - .5) * .9; x += Math.cos(w) * laenge / 4; yy += Math.sin(w) * laenge / 4; pkt.push([x, yy]); }
      risse.push({ pkt, l0: 1.6, l: 1.6 });
    }
  }
  function risseZeichnen(dt) {
    risse = risse.filter((r) => (r.l -= dt) > 0);
    for (const r of risse) {
      const wachs = Math.min(1, (r.l0 - r.l) / .18), a = Math.min(1, r.l / .6);
      const ges = (r.pkt.length - 1) * wachs;
      for (let i = 0; i < Math.ceil(ges); i++) {
        const [xa, ya] = r.pkt[i], [xb, yb] = r.pkt[i + 1], bis = Math.min(1, ges - i);
        const schritte = Math.ceil(Math.hypot(xb - xa, yb - ya) * 2 * bis);
        for (let k = 0; k <= schritte; k++) {
          const u = schritte ? k / schritte * bis : 0, px = Math.round((xa + (xb - xa) * u) * 2) / 2, py = Math.round((ya + (yb - ya) * u) * 2) / 2;
          ctx.globalAlpha = a * .85; ctx.fillStyle = '#120c0a'; ctx.fillRect(px, py, .5, .5);
          ctx.globalAlpha = a * .25; ctx.fillStyle = '#ffffff'; ctx.fillRect(px + .5, py + .5, .5, .5);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function teileZeichnen(dt) {
    teile = teile.filter((p) => (p.l -= dt) > 0);
    for (const p of teile) {
      if (p.staub) {
        p.vx *= 1 - dt * 2.5; p.vy *= 1 - dt * 1.5; p.x += p.vx * dt; p.y += p.vy * dt;
        const alt = 1 - p.l / p.l0, r = Math.round((p.r + alt * 2.6) * 2) / 2, x = Math.round(p.x * 2) / 2, y = Math.round(p.y * 2) / 2;
        ctx.globalAlpha = .4 * (1 - alt); ctx.fillStyle = p.c;
        ctx.fillRect(x - r, y - r * .5, r * 2, r); ctx.fillRect(x - r * .5, y - r, r, r * 2);   // kleine Pixelwolke
        continue;
      }
      p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, p.l * 2); ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2, p.g || 1, p.g || 1);
    }
    ctx.globalAlpha = 1;
  }

  // Beschriftung in voller Auflösung über den Pixeln
  function schrift(skala, x0, y0) {
    const ent = entdeckt(), d = lw.width / (lw.getBoundingClientRect().width || 1);
    const voll = box.classList.contains('voll'), gf = voll ? 1.45 : 1, hud = (voll ? 140 : 82) * d, knopf = voll ? 64 : 42;
    const Yp = (p) => y0 + Y(p) * skala;
    ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const text = (tx, x, y, farbe, groesse, align = 'left', rand = 'rgba(0,0,0,.6)') => {
      ctx.font = `700 ${groesse * d * gf}px 'DM Sans', system-ui, sans-serif`; ctx.textAlign = align;
      ctx.lineWidth = 3 * d; ctx.strokeStyle = rand; ctx.strokeText(tx, x, y); ctx.fillStyle = farbe; ctx.fillText(tx, x, y);
    };
    const weit = zoom !== null && zoom > .5;
    ctx.globalAlpha = zoom === null ? 1 : Math.min(1, Math.abs(zoom * 2 - 1) * 1.6);
    const schachtX = x0 + MX * skala;
    SCHICHTEN.forEach((sch, i) => {
      const hoehe = (grenze(i + 1) - grenze(i)) * skala;
      if (hoehe < 14 * d || (!weit && i === 0)) return;
      const name = ent.has(i) ? sch.n : '???', farbe = ent.has(i) ? '#ffffff' : '#d9d4cc';
      if (weit) text(name, schachtX - 12 * d, Yp(sch.ab) + Math.min(hoehe / 2 + 4 * d, 16 * d), farbe, 11, 'right');
      else if (Yp(sch.ab) + 14 * d > hud) text(name, x0 + 6 * d, Yp(sch.ab) + 14 * d * gf, farbe, 11);
    });
    if (!weit) for (let p = 50; p <= MAX; p += 50) {
      const y = Yp(p); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x0 + WW * skala - 8 * d, y, 8 * d, 1.5 * d);
      text(String(p), x0 + WW * skala - 11 * d, y + 3.5 * d, '#ffffff', 9.5, 'right', 'rgba(0,0,0,.5)');
    }
    const linie = (p, tx, farbe) => {
      const y = Yp(p), rechts = (weit ? lw.width - 8 * d : x0 + WW * skala - 14 * d) - (y < (knopf + 6) * d ? knopf * d : 0);   // nicht unter den Ton-Knopf
      ctx.save(); ctx.setLineDash([6 * d, 4 * d]); ctx.strokeStyle = farbe; ctx.lineWidth = 2 * d;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(weit ? lw.width : x0 + WW * skala - 12 * d, y); ctx.stroke(); ctx.restore();
      text(tx, rechts, y - 4 * d, farbe, 11, 'right', '#14232f');
    };
    if (freund) linie(freund.punkte, `${freund.name} ${freund.punkte}`, '#7fd6cf');
    if (rekordAlt) linie(rekordAlt, t(summe > rekordAlt && !laeuft ? 'schacht.alter_rekord' : 'schacht.dein_rekord', { p: rekordAlt }), '#ffb199');
    let unten = -1e9;
    stuecke.forEach((st, i) => {
      if (!st.fertig || st.punkte <= 0) return;
      let y = Yp(st.bis) - 2 * d;
      if (weit) { y = Math.max(y, unten + 13 * d); unten = y; }
      text(`${i + 1}: +${st.punkte}`, x0 + (MX + 9) * skala + (weit ? 4 * d : 0), y, '#ffffff', 11, 'left', '#14232f');
    });
    ctx.globalAlpha = 1;
  }

  // Links und rechts geht die Erde weiter, aber dunkler: die Mitte ist der Schacht
  function seiten(x0, breite) {
    const h = lw.height, r = x0 + breite, w = lw.width;
    const li = ctx.createLinearGradient(0, 0, x0, 0); li.addColorStop(0, 'rgba(12,7,5,.62)'); li.addColorStop(1, 'rgba(12,7,5,.22)');
    ctx.fillStyle = li; ctx.fillRect(0, 0, Math.ceil(x0), h);
    const re = ctx.createLinearGradient(r, 0, w, 0); re.addColorStop(0, 'rgba(12,7,5,.22)'); re.addColorStop(1, 'rgba(12,7,5,.62)');
    ctx.fillStyle = re; ctx.fillRect(Math.floor(r), 0, w - Math.floor(r), h);
  }
  // Unter der Erde wird es nach unten dunkler, der Bohrer leuchtet seine Umgebung an
  function licht(x0, y0, skala, yBohrer, tt) {
    const weg = zoom === null ? 1 : 1 - zoom;
    if (weg <= .02) return;
    const ux = x0 + MX * skala, uy = y0 + yBohrer * skala, boden = Math.max(0, y0 + OBEN * skala);
    if (boden >= lw.height) return;
    const tief = Math.min(1, anzeigeT / MAX), a = (.14 + .34 * tief) * weg;
    const dunkel = ctx.createRadialGradient(ux, uy, 10 * skala, ux, uy, 75 * skala);
    dunkel.addColorStop(0, 'rgba(10,5,3,0)'); dunkel.addColorStop(1, `rgba(10,5,3,${a.toFixed(3)})`);
    ctx.fillStyle = dunkel; ctx.fillRect(0, boden, lw.width, lw.height - boden);
    const flackern = dreht ? .2 + .06 * Math.sin(tt * 47) : .1;
    const schein = ctx.createRadialGradient(ux, uy, 0, ux, uy, 24 * skala);
    schein.addColorStop(0, `rgba(255,176,90,${(flackern * weg).toFixed(3)})`); schein.addColorStop(1, 'rgba(255,176,90,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = schein;
    ctx.fillRect(ux - 24 * skala, Math.max(boden, uy - 24 * skala), 48 * skala, 48 * skala);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Bildschirm wackelt im Takt des Bohrer-Ratterns (gleiche Frequenz wie im Ton), nur im Vollbild
  let gewackelt = false;
  function stillhalten() { if (gewackelt) { buehne.style.translate = ''; buehne.style.boxShadow = ''; gewackelt = false; } }
  function ruetteln(tt) {
    const L = laeuft;
    if (L && L.rattern && dreht && box.classList.contains('voll')) {
      const ph = (performance.now() / 1000 - L.ratternT0) * L.rattern * Math.PI * 2;
      const st = (1.5 + 2.5 * Math.min(1, L.tempo / 160)) * (.8 + .2 * Math.min(1, L.schicht / 8));
      const dy = st * Math.sin(ph), dx = st * .45 * Math.sin(ph * .53 + 1.3);
      buehne.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
      if (!gewackelt) { buehne.style.boxShadow = '0 0 0 8px #2b1d16'; gewackelt = true; }   // deckt die Ränder beim Wackeln
    } else stillhalten();
  }

  // Die Welt wird nur einmal pro Hell/Dunkel gebaut, auch das Intro holt sie sich hier. Am Stück hakt die Seite dabei
  // auf langsamen Handys. Darum baut vorbereiten() beim Laden eine Schicht nach der anderen, mit Pausen für den Browser.
  // weltHolen() wartet nicht: Fehlt noch etwas, baut es den Rest sofort.
  let bau = null, bauNacht = null;
  function weiterbauen(n) {   // eine Schicht weiter, true = alles fertig
    if (welt && weltNacht === n) return true;
    if (!bau || bauNacht !== n) { bau = weltBauen(n); bauNacht = n; }
    const { done, value } = bau.next();
    if (done) { welt = value; weltNacht = n; bau = null; }
    return done;
  }
  function weltHolen(n) { while (!weiterbauen(n)) { /* nächste Schicht */ } return welt; }
  async function vorbereiten(n) { do await new Promise((r) => setTimeout(r)); while (!weiterbauen(n)); }

  let aktiv = false, imBild = false, rafId = 0;
  function malen(jetzt) {
    if (!aktiv) return;
    const tt = jetzt / 1000, dt = Math.min(.05, letzteZeit ? tt - letzteZeit : 0); letzteZeit = tt;
    const n = nacht();
    weltHolen(n);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2b1d16'; ctx.fillRect(0, 0, lw.width, lw.height);
    let skala = s, x0 = Math.max(0, Math.round((lw.width - WW * s) / 2)), y0 = -kamera * s;
    if (zoom !== null) {
      const ende = lw.height / Math.min(WH, Y(Math.max(summe, rekordAlt, freund?.punkte || 0)) + 34);
      skala = s + (ende - s) * zoom; y0 = -kamera * s * (1 - zoom);
      x0 = (lw.width - WW * skala) / 2;
    }
    const sx = wackeln > 0 ? (Math.random() - .5) * wackeln * 3 * skala / 4 : 0, sy = wackeln > 0 ? (Math.random() - .5) * wackeln * 3 * skala / 4 : 0;
    wackeln = Math.max(0, wackeln - dt * 3);
    ctx.imageSmoothingEnabled = skala < s * .7;
    const breite = WW * skala;
    for (let k = -Math.ceil(x0 / breite) - 1; x0 + k * breite < lw.width; k++) ctx.drawImage(welt, Math.round(x0 + k * breite + sx), Math.round(y0 + sy), Math.round(breite), Math.round(WH * skala));
    if (x0 > 4) seiten(x0 + sx, breite);
    ctx.setTransform(skala, 0, 0, skala, x0 + sx, y0 + sy);
    ctx.imageSmoothingEnabled = false;
    leben(tt);
    risseZeichnen(dt);
    const y = schachtZeichnen(anzeigeT, tt);
    if (dreht && laeuft) {
      const farbe = SCHICHT_FARBE[schichtBei(anzeigeT)];
      funken(y, farbe, Math.random() < .6 ? 1 : 2, heiss);
      if (Math.random() < .15) staub(MX + .5, y + 1, farbe, 1, .8);
      if (Math.random() < .12 && kamera < OBEN) staub(MX + 3, OBEN - 32, '#b9b4ab', 1, .5);   // Abgas am Bohrturm
    }
    teileZeichnen(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    licht(x0 + sx, y0 + sy, skala, y, tt);
    ctx.setTransform(skala, 0, 0, skala, x0 + sx, y0 + sy);
    // Bei Tempo ziehen Striche am Schacht vorbei, nach oben, weil es nach unten geht
    if (laeuft && laeuft.tempo > 60) {
      ctx.globalAlpha = Math.min(.4, (laeuft.tempo - 60) / 220); ctx.fillStyle = '#fff3dc';
      for (let k = 0; k < 10; k++) { const x = MX + .5 + (k % 2 ? 1 : -1) * (9 + (k * 7) % 22); ctx.fillRect(x, kamera + VHW + 20 - ((tt * 760 + k * 47) % (VHW + 40)), .5, 6 + (k % 3) * 4); }
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (blitz > 0) { ctx.fillStyle = `rgba(255,255,255,${blitz * .45})`; ctx.fillRect(0, 0, lw.width, lw.height); blitz = Math.max(0, blitz - dt * 4); }
    schrift(skala, x0 + sx, y0 + sy);
    ruetteln(tt);
    rafId = requestAnimationFrame(malen);
  }
  // Nur zeichnen, wenn der Schacht zu sehen ist
  function pruefen() {
    const soll = imBild && !document.hidden;
    if (soll && !aktiv) { aktiv = true; letzteZeit = 0; groesse(); rafId = requestAnimationFrame(malen); }
    else if (!soll && aktiv) { aktiv = false; cancelAnimationFrame(rafId); }
  }
  new IntersectionObserver((e) => { imBild = e[e.length - 1].isIntersecting; pruefen(); }).observe(buehne);
  new ResizeObserver(() => groesse()).observe(buehne);
  document.addEventListener('visibilitychange', pruefen);

  // ---------- Ton (gemeinsam mit dem Rest des Spiels, js/ton.js) ----------
  const { knall, ton, rauschen } = Ton;
  const bus = () => Ton.bus(.9);
  function stumm(b) { if (!b) return; try { b.gain.setTargetAtTime(0, b.context.currentTime, .03); setTimeout(() => b.disconnect(), 500); } catch { /* schon weg */ } }
  // Damit es bei sieben Fragen nicht nervt, klingt jeder Trommelwirbel und jeder Bohrer etwas anders
  const zw = Ton.zz;
  function wirbel(b, dauer) {
    if (!b) return;
    const t0 = b.context.currentTime + .02, f = zw(1700, 2600), dicht = zw(.85, 1.15);
    let n = 0;
    for (let x = 0; x < dauer; n++) {
      const p = x / dauer;
      knall(b, t0 + x, { f: f + Math.random() * 400, q: .7, dauer: .07, laut: .04 + .17 * p });
      if (n % 4 === 0 && p > .3) ton(b, t0 + x, zw(150, 190), .09, .05 + .1 * p, 'sine', 90);
      x += (.075 - .047 * p) * dicht;
    }
  }
  // Bohrer: je tiefer, desto dumpfer; das Rattern hat jedes Mal ein anderes Tempo
  function bohrgeraeusch(b, dauer, tief = 0, takt = zw(9, 19)) {
    if (!b) return;
    const a = b.context, so = a.createBufferSource(), fl = a.createBiquadFilter(), gg = a.createGain(), tt = a.currentTime;
    const tiefer = 1 - Math.min(tief, 11) * .045;
    so.buffer = rauschen(a); so.loop = true; fl.type = 'bandpass'; fl.Q.value = zw(2.4, 3.6);
    fl.frequency.setValueAtTime(220 * tiefer * zw(.85, 1.15), tt); fl.frequency.exponentialRampToValueAtTime(900 * tiefer * zw(.85, 1.15), tt + dauer * .8);
    gg.gain.setValueAtTime(.0001, tt); gg.gain.exponentialRampToValueAtTime(.16, tt + .1); gg.gain.setValueAtTime(.16, tt + dauer - .1); gg.gain.exponentialRampToValueAtTime(.0001, tt + dauer);
    const rattern = a.createOscillator(), tiefe = a.createGain(), mix = a.createGain();
    rattern.frequency.value = takt; tiefe.gain.value = zw(.3, .45); mix.gain.value = 1;
    rattern.connect(tiefe); tiefe.connect(mix.gain);
    so.connect(fl); fl.connect(mix); mix.connect(gg); gg.connect(b);
    // darunter ein tiefes Motorbrummen im selben Takt, damit der Bohrer nach Maschine klingt
    const brumm = a.createOscillator(), bf = a.createBiquadFilter(), bg = a.createGain();
    brumm.type = 'sawtooth'; brumm.frequency.value = (62 - Math.min(tief, 11) * 2) * zw(.92, 1.08);
    bf.type = 'lowpass'; bf.frequency.value = 300; bg.gain.value = .12;
    brumm.connect(bf); bf.connect(bg); bg.connect(mix);
    so.start(tt); so.stop(tt + dauer + .05); rattern.start(tt); rattern.stop(tt + dauer + .05); brumm.start(tt); brumm.stop(tt + dauer + .05);
  }
  function durchbruch(b, tief) { if (!b) return; ton(b, null, (95 - tief * 4) * zw(.9, 1.1), .35 + tief * .03, .45, 'sine', 38); knall(b, null, { f: 700 * zw(.8, 1.2), q: 1, dauer: .18 + tief * .02, laut: .35 }); }
  function schlag(p, rekord, ganzUnten) {
    const b = bus(); if (!b) return;
    const tt = b.context.currentTime + .01, r = Ton.eins([523, 587, 440, 494, 392]), w = zw(.06, .08);
    if (p === 0) { ton(b, tt, zw(200, 240), .35, .25, 'triangle', 90); return; }
    ton(b, tt, 140 * zw(.9, 1.1), .35, .5, 'sine', 45);
    knall(b, tt, { f: 6000, q: .4, dauer: .25 + p / 250, laut: .12 + p / 900, typ: 'highpass' });
    if (p >= 60) [1, 1.26, 1.498].forEach((k, i) => ton(b, tt + .08 + i * w, r * k, .35, .12, 'triangle'));
    if (p >= 85) [2, 2.52].forEach((k, i) => ton(b, tt + .3 + i * .08, r * k, .5, .1, 'sine'));
    if (rekord) [1.5, 1.888, 2.245, 3].forEach((k, i) => ton(b, tt + .55 + i * .09, r * k, .4, .1, 'square'));
    if (ganzUnten) { ton(b, tt + .1, 60, 1.2, .5, 'sawtooth', 30); knall(b, tt + .1, { f: 300, q: .7, dauer: 1, laut: .3, typ: 'lowpass' }); }
  }

  // ---------- Fallblatt ----------
  let anzeige = 0;
  function klappenBauen() { q('.s-klappen').innerHTML = '<span>0</span>'.repeat(3); zaehlerSetzen(0, true); }
  function zaehlerSetzen(wert, still) {
    const neu = String(Math.round(wert)).padStart(3, ' ');
    [...q('.s-klappen').children].forEach((el, i) => {
      const ch = neu[i] === ' ' ? (i === 2 ? '0' : '') : neu[i];
      if (el.textContent !== ch) { el.textContent = ch; if (!still && !ruhig) { el.classList.remove('kipp'); void el.offsetWidth; el.classList.add('kipp'); } }
    });
    anzeige = wert;
  }
  const ZEICHEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ-?';
  let flapLauf = 0;
  function flapText(text, neu, b) {
    const lauf = ++flapLauf, el = q('.s-flap'), tx = text.toUpperCase();
    el.classList.toggle('neu', !!neu);
    el.innerHTML = [...tx].map((c) => `<span class="${c === ' ' ? 'lz' : ''}"></span>`).join('');
    const zellen = [...el.children];
    if (ruhig) { zellen.forEach((z, i) => { z.textContent = tx[i] === ' ' ? '' : tx[i]; }); return; }
    zellen.forEach((z, i) => {
      if (tx[i] === ' ') return;
      let n = 2 + Math.floor(i / 2) + Math.floor(Math.random() * 2);
      const dreh = () => {
        if (lauf !== flapLauf) return;
        z.textContent = n <= 0 ? tx[i] : ZEICHEN[Math.floor(Math.random() * ZEICHEN.length)];
        z.classList.remove('kipp'); void z.offsetWidth; z.classList.add('kipp');
        if (b && (i + n) % 2 === 0) knall(b, null, { f: 2600, q: 1.5, dauer: .025, laut: .06 });
        if (n-- > 0) setTimeout(dreh, 45);
      };
      setTimeout(dreh, i * 18);
    });
  }

  // ---------- Ablauf ----------
  function beschreiben() {
    lw.setAttribute('aria-label', t('schacht.bild', { p: summe, bis: SCHICHTEN[schichtBei(summe)].bis }));
  }
  function naechsteText() {
    const n = schichtBei(summe) + 1, ent = entdeckt();
    q('.s-naechste').innerHTML = n < SCHICHTEN.length
      ? t(ent.has(n) ? 'schacht.naechste' : 'schacht.naechste_zu', { p: SCHICHTEN[n].ab - summe, bis: SCHICHTEN[n].bis })
      : t('schacht.ganz_unten');
  }
  function neuZeigen(i) {
    const el = q('.s-neu');
    el.innerHTML = `<b>${t('schacht.neu', { n: SCHICHTEN[i].n })}</b> ${esc(SCHICHTEN[i].f)}`;
    el.hidden = false; el.classList.remove('da'); void el.offsetWidth; el.classList.add('da');
  }

  function neueRunde({ rekord = 0, freund: f = null } = {}) {
    if (laeuft) fertig(true);
    if (schluss) { clearTimeout(schluss.uhr); schluss = null; }
    vollAus(true);
    summe = 0; stuecke = []; serie = 0; rekordAlt = rekord; rekordGemeldet = false; freund = f;
    heiss = false; dreht = false; anzeigeT = 0; zoom = null; kamera = 0; teile = []; risse = []; wackeln = 0; blitz = 0;
    const r = window.__alleEier ? () => 0 : Math.random;   // Testschalter: alle Überraschungen an
    eier = { ratte: r() < .35, doener: r() < .08, geist: r() < .35, fledermaus: r() < .4, schatz: r() < .12, auge: r() < .2 };
    box.classList.remove('ganz');
    klappenBauen(); flapText(SCHICHTEN[0].n, false, null);
    q('.s-neu').hidden = true; q('.s-naechste').innerHTML = '';
    beschreiben();
  }

  // Tempo: jede Bohrung fängt langsam an und zieht dann an. Oben bohrt es gemütlich, je tiefer, desto schneller.
  const bohrweg = (x) => (x < .72 ? .86 * (x / .72) ** 2.4 : .86 + .14 * raus((x - .72) / .28));

  function bohren(punkte, nr = 0) {
    if (laeuft) fertig(true);
    if (schluss) schluss.jetzt();
    return new Promise((ok) => {
      const von = summe, bis = Math.min(MAX, summe + punkte);
      const st = { von, bis, punkte, fertig: false };
      stuecke.push(st);
      serie = punkte >= 60 ? serie + 1 : 0;
      heiss = serie >= 2;
      const b = bus(), finale = nr >= 6;
      const WIRBEL = ruhig ? 0 : finale ? 1.5 : .9;
      const BOHR = ruhig || !punkte ? 0 : (.8 + punkte / 100 * 1.6) * (1 - .5 * Math.min(1, von / 450)) * (heiss ? .85 : 1);
      if (b && WIRBEL) wirbel(b, WIRBEL);
      q('.s-neu').hidden = true; q('.s-naechste').innerHTML = '';
      const gr = q('.s-gross'); gr.classList.remove('da'); gr.textContent = '';
      buehne.classList.toggle('wirbelt', !!WIRBEL);
      vollAn();
      laeuft = { t0: performance.now(), von, bis, st, b, WIRBEL, BOHR, schicht: schichtBei(von), gebohrt: false, punkte, ende: false, tempo: 0, alt: von, ok, finale, neu: [] };
      if (ruhig) { fertig(); return; }
      requestAnimationFrame(schritt);
    });
  }

  function schritt(jetzt) {
    const L = laeuft; if (!L || L.ende) return;
    const tt = (jetzt - L.t0) / 1000;
    if (tt <= L.WIRBEL) {
      dreht = true; anzeigeT = L.von;
      kamera += (kameraZiel(Y(L.von)) - kamera) * .1;
      requestAnimationFrame(schritt); return;
    }
    buehne.classList.remove('wirbelt');
    if (!L.gebohrt) {
      L.gebohrt = true; grossZeigen(L);
      if (L.BOHR) {
        L.rattern = zw(9, 19);
        const a = L.b?.context;
        L.ratternT0 = performance.now() / 1000 + (a ? (a.baseLatency || 0) + (a.outputLatency || 0) : 0);   // Bild wartet, bis der Ton aus dem Lautsprecher kommt
        bohrgeraeusch(L.b, L.BOHR, L.schicht, L.rattern);
      }
    }
    const x = L.BOHR ? klemm((tt - L.WIRBEL) / L.BOHR, 0, 1) : 1;
    const p = L.von + (L.bis - L.von) * bohrweg(x);
    L.tempo = (p - L.alt) * 60; L.alt = p;
    anzeigeT = p; dreht = x < 1;
    const sch = schichtBei(p);
    if (sch !== L.schicht) {
      L.schicht = sch;
      durchbruch(L.b, sch); wackeln = .8 + sch * .06; blitz = 1;
      funken(Y(p), SCHICHT_FARBE[sch], 20 + sch * 3, true);
      reissen(Y(p)); staub(MX + .5, Y(p), SCHICHT_FARBE[sch], 6, 1.4);
      const neu = !entdeckt().has(sch);
      flapText(SCHICHTEN[sch].n, neu, L.b);
      if (neu) { merke(sch); L.neu.push(sch); neuZeigen(sch); }
    }
    if (!rekordGemeldet && rekordAlt && p > rekordAlt) { rekordGemeldet = true; L.rekord = true; }
    if (Math.abs(p - anzeige) >= 1) { zaehlerSetzen(p); if (L.b && Math.round(p) % 3 === 0) knall(L.b, null, { f: 3000, q: 1.2, dauer: .02, laut: .05 }); }
    kamera += (kameraZiel(Y(p)) - kamera) * Math.min(.5, .12 + L.tempo / 900);
    if (x >= 1) { fertig(); return; }
    requestAnimationFrame(schritt);
  }

  function fertig(still, gesprungen) {
    const L = laeuft; if (!L || L.ende) return;
    L.ende = true; laeuft = null; dreht = false;
    buehne.classList.remove('wirbelt'); stillhalten();
    stumm(L.b);
    summe = L.bis; L.st.fertig = true; anzeigeT = summe;
    const ent = entdeckt();
    for (let k = schichtBei(L.von) + 1; k <= schichtBei(summe); k++) if (!ent.has(k)) { merke(k); L.neu.push(k); }
    if (L.neu.length) neuZeigen(L.neu[L.neu.length - 1]);
    if (L.schicht !== schichtBei(summe)) flapText(SCHICHTEN[schichtBei(summe)].n, L.neu.length > 0, null);
    if (!rekordGemeldet && rekordAlt && summe > rekordAlt) { rekordGemeldet = true; L.rekord = true; }
    kamera = kameraZiel(Y(summe));
    zaehlerSetzen(summe);
    if (!still) {
      const z = q('.s-zaehler'); z.classList.add('fertig'); setTimeout(() => z.classList.remove('fertig'), 900);
      schlag(L.punkte, L.rekord, L.finale && summe >= AB[11]);
      if (L.punkte) staub(MX + .5, Y(summe), SCHICHT_FARBE[schichtBei(summe)], 5, 1.1);
      if (L.punkte >= 85) funken(Y(summe), '#ffe08a', 30, true);
      if (L.finale && !ruhig) { wackeln = 1.3; funken(Y(summe), SCHICHT_FARBE[schichtBei(summe)], 40, true); }
      if (L.rekord) { const r = q('.s-rekord'); r.classList.remove('da'); void r.offsetWidth; r.classList.add('da'); }
    }
    naechsteText();
    beschreiben();
    const ergebnis = { summe, schicht: SCHICHTEN[schichtBei(summe)] };
    if (still || !box.classList.contains('voll')) { vollAus(true); L.ok(ergebnis); return; }
    grossZeigen(L);
    // Kurz stehen lassen, damit man sieht, wie tief es ging. Tippen oder Weiter schließt sofort.
    const sch = { uhr: 0 };
    sch.jetzt = () => { if (schluss !== sch) return; clearTimeout(sch.uhr); schluss = null; vollAus(); L.ok(ergebnis); };
    schluss = sch;
    if (gesprungen) sch.jetzt(); else sch.uhr = setTimeout(sch.jetzt, L.finale ? 1300 : 900);
  }

  // ---------- Vollbild beim Bohren ----------
  let schluss = null, vollNr = 0;          // vollNr: ein altes Zuklappen darf ein neues Vollbild nicht schließen
  function vollAn() {
    if (ruhig || box.classList.contains('ganz')) return;
    vollNr++;
    for (const an of buehne.getAnimations?.() || []) an.cancel();
    if (!platz.isConnected) { buehne.before(platz); document.body.appendChild(buehne); }
    box.classList.add('voll'); buehne.classList.add('voll');
    if (typeof Szene !== 'undefined') Szene.pausieren(true, 15000);
    groesse();
  }
  function vollAus(sofort) {
    if (!box.classList.contains('voll')) return;
    if (typeof Szene !== 'undefined') Szene.pausieren(false);
    const nr = vollNr;
    const weg = () => {
      if (nr !== vollNr) return;
      vollNr++; box.classList.remove('voll'); buehne.classList.remove('voll');
      if (platz.isConnected) platz.replaceWith(buehne);
      groesse();
    };
    const r = platz.getBoundingClientRect();
    if (sofort || !buehne.animate || !r.width) return weg();
    // zieht sich auf den kleinen Kasten zusammen
    const ziel = `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 10px)`;
    const a = buehne.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: ziel }], { duration: 380, easing: 'cubic-bezier(.5, 0, .2, 1)' });
    a.onfinish = weg; a.oncancel = weg;
    setTimeout(weg, 600);
  }
  // Nach dem Trommelwirbel: die Punkte groß in die Mitte, dann wird gebohrt
  function grossZeigen(L) {
    if (L.gross) return;
    L.gross = true;
    const g = q('.s-gross');
    g.textContent = `+${L.punkte}`;
    g.classList.toggle('hoch', L.punkte >= 85); g.classList.toggle('null', !L.punkte);
    g.classList.remove('da'); void g.offsetWidth; g.classList.add('da');
    if (L.b && L.punkte) { knall(L.b, null, { f: 1300, q: .6, dauer: .14, laut: .22 }); ton(L.b, null, 260 + L.punkte * 3, .16, .18, 'triangle', 520 + L.punkte * 6); }
  }

  // Am Ende der Runde: rauszoomen auf den ganzen Schacht
  function ganz() {
    if (laeuft) fertig(true);
    if (schluss) schluss.jetzt();
    vollAus(true);
    box.classList.add('ganz');
    q('.s-neu').hidden = true; q('.s-naechste').innerHTML = '';
    flapText(SCHICHTEN[schichtBei(summe)].n, false, null);
    zaehlerSetzen(summe, true);
    groesse();
    if (ruhig) { zoom = 1; return; }
    zoom = 0;
    const t0 = performance.now();
    const fahrt = (j) => { const x = klemm((j - t0 - 350) / 1800, 0, 1); zoom = einInAus(x); if (x < 1 && box.classList.contains('ganz')) requestAnimationFrame(fahrt); };
    requestAnimationFrame(fahrt);
  }

  // Ton an und aus, ohne Emoji: kleiner Lautsprecher als SVG
  const tonKnopf = q('.s-ton');
  const tonZeigen = () => tonKnopfMalen(tonKnopf);
  tonKnopf.addEventListener('click', (e) => { e.stopPropagation(); Ton.umschalten(); });
  Ton.beiAenderung((an) => { if (!an && laeuft) { stumm(laeuft.b); laeuft.b = null; } tonZeigen(); });
  tonZeigen();
  // Tippen auf den Schacht springt zum Ergebnis
  const abkuerzen = () => { if (laeuft) fertig(false, true); else if (schluss) schluss.jetzt(); };
  buehne.addEventListener('pointerdown', (e) => { if (!e.target.closest('.s-ton')) abkuerzen(); });

  neueRunde();
  return {
    box, neueRunde, bohren, ganz,
    abkuerzen,
    laeuft: () => !!laeuft || !!schluss,
    info: () => ({ summe, schicht: SCHICHTEN[schichtBei(summe)], entdeckt: entdeckt().size, von: SCHICHTEN.length }),
    // fürs Intro (js/intro.js): dieselbe Erde und dieselben Bohrgeräusche
    vorbereiten,
    untergrund: (n) => ({ bild: weltHolen(n), WW, OBEN, FEIN, MX, grenzen: SCHICHTEN.map((_, i) => grenze(i)), farben: SCHICHT_FARBE }),
    klang: { bohr: bohrgeraeusch, durchbruch, stumm },
  };
})();
