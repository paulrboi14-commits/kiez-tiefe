// Einfahrt nach Berlin: kurze Pixel-Animation beim Öffnen der Seite.
// Die gelbe U-Bahn fährt auf der Hochbahn in die Stadt, am Ortsschild „Berlin“ vorbei,
// bremst vor dem Fernsehturm, dann gehen Häuser und Himmel wie ein Vorhang zur Seite
// und die Startseite liegt dahinter. Klick oder Taste überspringt. Einmal pro Sitzung.

const Einfahrt = (() => {
  const W = 640, H = 360;
  const BODEN = 318, DECK = 262;          // Straße / Oberkante Hochbahn
  const FAHRT = 2.6, PAUSE = 0.35, VORHANG = 0.85;
  const WEG = 1500;                       // so weit fährt die vordere Ebene

  let seed = 11;
  const zufall = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const FARBEN = {
    tag: {
      himmel: ['#6fb1dc', '#9ccbe6', '#cbe5ef', '#f4ecd9'], wolke: '#ffffff', wolkeSchatten: '#dcebf2',
      fern: ['#a9bccb', '#93a9ba'], turm: '#c9d1d8', turmDunkel: '#8f9ba6', kugel: '#d7dde2',
      haus: ['#efe1c4', '#e8cfa9', '#f3e9d6', '#dcc7a6', '#e9d9c0', '#d8b8a0'], dach: '#8b5a46', fenster: '#6f93ab', licht: '#ffd27a', an: 0.04,
      stahl: '#4f7a5e', stahlDunkel: '#355440', strasse: '#5b6670', strich: '#e9edf0', gehweg: '#b9b2a6', baum: ['#5b9a4a', '#3f7a3a'],
    },
    nacht: {
      himmel: ['#0b0e27', '#16193a', '#262650', '#3b2f5c'], wolke: '#3a3d66', wolkeSchatten: '#2a2c52',
      fern: ['#262a4f', '#1d2042'], turm: '#5a5f86', turmDunkel: '#3a3e63', kugel: '#7c82aa',
      haus: ['#3d3a5e', '#47406a', '#36345a', '#4a4470', '#3f3c63', '#514a72'], dach: '#2a2443', fenster: '#262b4d', licht: '#ffd27a', an: 0.45,
      stahl: '#2f4a46', stahlDunkel: '#1d302e', strasse: '#23263f', strich: '#8a8fae', gehweg: '#3a3a58', baum: ['#24443a', '#1a3329'],
    }
  };

  // Kleine Pixelschrift (5×7) nur für das Ortsschild
  const BUCHST = {
    B: ['1111 ', '1   1', '1   1', '1111 ', '1   1', '1   1', '1111 '],
    e: ['     ', '     ', ' 111 ', '1   1', '11111', '1    ', ' 111 '],
    r: ['     ', '     ', '1 11 ', '11  1', '1    ', '1    ', '1    '],
    l: [' 11  ', '  1  ', '  1  ', '  1  ', '  1  ', '  1  ', ' 111 '],
    i: ['  1  ', '     ', ' 11  ', '  1  ', '  1  ', '  1  ', ' 111 '],
    n: ['     ', '     ', '1 11 ', '11  1', '1   1', '1   1', '1   1'],
  };
  function schrift(g, text, x, y, s, c) {
    for (const ch of text) {
      const b = BUCHST[ch];
      b.forEach((zeile, r) => [...zeile].forEach((v, k) => { if (v === '1') px(g, c, x + k * s, y + r * s, s, s); }));
      x += 6 * s;
    }
  }

  // ---- Ebenen einmal vorzeichnen ----
  function fernEbene(f) {
    const c = leinwand(1400, H), g = c.getContext('2d');
    let x = 0;
    while (x < 1400) {
      const b = 24 + Math.floor(zufall() * 50), h = 40 + Math.floor(zufall() * 70);
      px(g, f.fern[Math.floor(zufall() * 2)], x, DECK - 30 - h, b, h + 30);
      if (zufall() < 0.3) px(g, f.fern[1], x + 4, DECK - 36 - h, 3, 6);
      x += b - 4;
    }
    return c;
  }

  function hausEbene(f) {
    const c = leinwand(2400, H), g = c.getContext('2d');
    let x = 0;
    while (x < 2400) {
      const b = 52 + Math.floor(zufall() * 40), h = 96 + Math.floor(zufall() * 46), top = BODEN - h;
      px(g, f.haus[Math.floor(zufall() * f.haus.length)], x, top, b, h);
      px(g, f.dach, x - 2, top - 8, b + 4, 8);                                       // Dach
      if (zufall() < 0.5) px(g, f.dach, x + b - 14, top - 16, 6, 8);                 // Schornstein
      px(g, 'rgba(0,0,0,.08)', x, top, 3, h);
      for (let fy = top + 12; fy < BODEN - 26; fy += 20)                               // Fenster
        for (let fx = x + 8; fx < x + b - 10; fx += 13) {
          px(g, zufall() < f.an ? f.licht : f.fenster, fx, fy, 6, 10);
          px(g, 'rgba(255,255,255,.25)', fx, fy - 2, 6, 1);
        }
      px(g, f.dach, x + Math.floor(b / 2) - 6, BODEN - 22, 12, 22);                  // Haustür
      if (zufall() < 0.45) {                                                          // Straßenbaum
        const bx = x + b - 4;
        px(g, '#5a4636', bx, BODEN - 30, 3, 30);
        px(g, f.baum[0], bx - 12, BODEN - 58, 28, 24); px(g, f.baum[1], bx - 8, BODEN - 40, 22, 8);
      }
      x += b;
    }
    return c;
  }

  function wolke(f, b) {
    const c = leinwand(b, 20), g = c.getContext('2d');
    for (let i = 0; i < b; i += 4) {
      const h = 6 + Math.round(Math.sin(i / b * Math.PI) * 10);
      px(g, f.wolke, i, 20 - h, 5, h);
    }
    px(g, f.wolkeSchatten, 2, 17, b - 4, 3);
    return c;
  }

  // ---- Bewegliche Teile ----
  function fernsehturm(g, f, x) {
    px(g, f.turm, x - 1, 14, 3, 64);                                    // Antenne mit roten Ringen
    for (const y of [24, 40, 56]) px(g, '#e04a3d', x - 2, y, 5, 5);
    px(g, f.turm, x - 4, 78, 9, 22);
    const R = 19, MY = 100 + R;
    for (let y = -R; y <= R; y++) {                                      // Kugel mit Licht und Schatten
      const w = Math.round(Math.sqrt(R * R - y * y));
      px(g, y < -4 ? f.kugel : f.turm, x - w, MY + y, 2 * w + 1, 1);
      px(g, f.turmDunkel, x + w - 3, MY + y, 3, 1);
    }
    px(g, f.turmDunkel, x - R, MY + 2, 2 * R + 1, 3);                   // Fensterband
    for (let i = -16; i <= 14; i += 5) px(g, f.licht, x + i, MY + 3, 2, 1);
    px(g, f.turm, x - 8, MY + R, 17, DECK - MY - R);                    // Schaft
    px(g, f.turmDunkel, x + 4, MY + R, 4, DECK - MY - R);
  }

  function hochbahn(g, f, off) {
    px(g, f.stahl, 0, DECK, W, 6);
    px(g, f.stahlDunkel, 0, DECK + 6, W, 3);
    for (let x = -((off % 48) + 48); x < W + 48; x += 48) {             // Stützen und Bögen
      px(g, f.stahl, x, DECK + 9, 6, BODEN - DECK - 9);
      px(g, f.stahlDunkel, x + 4, DECK + 9, 2, BODEN - DECK - 9);
      for (let k = 0; k < 42; k += 6) px(g, f.stahlDunkel, x + 6 + k, DECK + 9 + Math.round(Math.abs(k - 21) / 4), 4, 1);
    }
  }

  function strasse(g, f, off) {
    px(g, f.gehweg, 0, BODEN, W, 6);
    px(g, f.strasse, 0, BODEN + 6, W, H - BODEN - 6);
    for (let x = -(off % 60); x < W; x += 60) px(g, f.strich, x, BODEN + 24, 28, 3);
  }

  const GRAFF = ['#ff5fa2', '#3d8bfd', '#36b37e', '#e8402f', '#f2f0e6'];
  function zug(g, f, x) {
    const gelb = '#f2c81e', dunkel = '#c79a12', innen = f.an > 0.2 ? '#fff0b0' : '#8fb9cc';
    for (let w = 0; w < 4; w++) {
      const wx = x + w * 62, y = DECK - 26;
      px(g, gelb, wx, y + 1, 60, 25); px(g, gelb, wx + 1, y, 58, 1);
      for (let fx = 5; fx < 52; fx += 12) px(g, innen, wx + fx, y + 4, 8, 7);
      if (w === 1 || w === 2) {                                         // Graffiti auf den mittleren Wagen
        let gx = 3, n = w * 3;
        while (gx < 55) {
          const b = 6 + ((n * 7) % 5), c = GRAFF[n % GRAFF.length], oben = 13 + (n % 3);
          px(g, '#2b2440', wx + gx, y + oben, b, 25 - oben - 1);
          px(g, c, wx + gx + 1, y + oben + 1, b - 2, 25 - oben - 3);
          gx += b - 1; n++;
        }
      }
      px(g, dunkel, wx, y + 24, 60, 2);
      px(g, '#2b2b2b', wx + 6, y + 26, 10, 2); px(g, '#2b2b2b', wx + 44, y + 26, 10, 2);
    }
    px(g, '#fff6d0', x + 4 * 62 - 4, y0(), 3, 4);                       // Scheinwerfer vorne
    function y0() { return DECK - 12; }
  }

  function ortsschild(g, x) {
    const y = 268;
    px(g, '#7d858c', x + 38, y + 40, 4, BODEN - y - 30);                // Pfosten
    px(g, '#1c1c1c', x, y, 80, 42);                                     // Rand
    px(g, '#f7c600', x + 2, y + 2, 76, 38);                             // gelbes Ortsschild
    px(g, '#1c1c1c', x + 5, y + 5, 70, 1); px(g, '#1c1c1c', x + 5, y + 36, 70, 1);
    schrift(g, 'Berlin', x + 5, y + 11, 2, '#1c1c1c');
    px(g, 'rgba(255,255,255,.35)', x + 2, y + 2, 76, 2);
  }

  // ---- Ablauf ----
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function start(thema) {
    let gesehen = false;
    try { gesehen = sessionStorage.getItem('kiez-tiefe-einfahrt') === '1'; sessionStorage.setItem('kiez-tiefe-einfahrt', '1'); } catch { }
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (gesehen || ruhig) return;

    const f = FARBEN[thema === 'dunkel' ? 'nacht' : 'tag'];
    const c = leinwand(W, H); c.id = 'einfahrt'; c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    const g = c.getContext('2d');
    const bild = leinwand(W, H), b = bild.getContext('2d');             // Stadt ohne Himmel, für den Vorhang
    const fern = fernEbene(f), haeuser = hausEbene(f);
    const wolken = Array.from({ length: 5 }, (_, i) => ({ bild: wolke(f, 40 + Math.floor(zufall() * 50)), x: i * 140 + zufall() * 60, y: 14 + i * 13 }));

    const himmel = g.createLinearGradient(0, 0, 0, DECK);
    f.himmel.forEach((farbe, i) => himmel.addColorStop(i / (f.himmel.length - 1), farbe));

    let t0 = null, sprung = false;
    const ueberspringen = () => { sprung = true; };
    addEventListener('keydown', ueberspringen, { once: true });
    c.addEventListener('pointerdown', ueberspringen);

    function stadt(s) {
      b.clearRect(0, 0, W, H);
      b.drawImage(fern, -Math.round(s * 0.12), 0);
      fernsehturm(b, f, Math.round(W + 170 - s * 0.3));
      b.drawImage(haeuser, -Math.round(s * 0.55), 0);
      strasse(b, f, Math.round(s * 1.1));
      hochbahn(b, f, Math.round(s));
      zug(b, f, 150);
      ortsschild(b, Math.round(236 + (WEG - s) * 1.1));
    }

    function bildchen(ms) {
      if (t0 === null) t0 = ms;
      let t = (ms - t0) / 1000;
      if (sprung && t < FAHRT + PAUSE) { t0 = ms - (FAHRT + PAUSE) * 1000; t = FAHRT + PAUSE; }
      const s = WEG * ease(Math.min(1, t / FAHRT));
      const v = Math.max(0, Math.min(1, (t - FAHRT - PAUSE) / VORHANG)), auf = easeInOut(v);

      stadt(s);
      g.clearRect(0, 0, W, H);
      g.globalAlpha = 1 - auf;                                          // Himmel blendet aus, Wolken ziehen hoch
      g.fillStyle = himmel; g.fillRect(0, 0, W, DECK + 40);
      for (const w of wolken) g.drawImage(w.bild, Math.round(((w.x - s * 0.04) % (W + 100) + W + 100) % (W + 100) - 100), Math.round(w.y - auf * 120));
      g.globalAlpha = 1;
      const weg = Math.round(auf * (W / 2 + 20));                       // Vorhang: linke Hälfte nach links, rechte nach rechts
      g.drawImage(bild, 0, 0, W / 2, H, -weg, 0, W / 2, H);
      g.drawImage(bild, W / 2, 0, W / 2, H, W / 2 + weg, 0, W / 2, H);

      if (v < 1) requestAnimationFrame(bildchen);
      else {
        c.remove(); removeEventListener('keydown', ueberspringen);
        const sicht = document.querySelector('.screen:not([hidden])');           // Startseite kommt sanft dazu
        if (sicht) { sicht.classList.remove('rein'); void sicht.offsetWidth; sicht.classList.add('rein'); }
      }
    }
    requestAnimationFrame(bildchen);
  }

  return { start };
})();
