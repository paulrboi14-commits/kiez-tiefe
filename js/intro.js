// Intro beim Öffnen der Seite, eine kleine Geschichte in gut vier Sekunden:
// Berlin in Pixeln. Das große „BERLIN“ fällt Buchstabe für Buchstabe in den Himmel, die gelbe U-Bahn fährt über
// die Hochbahn, unten rollt der 100er-Bus vorbei, Tauben picken auf dem Gehweg, Späti und Döner haben offen.
// Dann kracht ein Bohrturm mitten auf die Straße, die Tauben flattern weg, der Bohrer frisst sich durch den Asphalt
// und die Kamera taucht mit ihm in den Untergrund (dieselbe Pixel-Erde wie im Schacht, js/schacht.js). Unten wird es
// dunkel, das Intro blendet aus und die Startseite kommt von unten hoch.
// Läuft bei jedem Öffnen, sobald die Seite wirklich zu sehen ist. Tippen oder eine Taste blendet sofort aus.
// Bei „Bewegung reduzieren“ steht das Bild kurz still und blendet nur aus.
// Der Zug ist derselbe wie im Hintergrund (ubahn.js), mit dem Piece auf dem mittleren Wagen.

const Einfahrt = (() => {
  const D = 3;                                   // Leinwand-Pixel pro Bild-Pixel (der Zug wird so fein wie im Hintergrund)
  // Ablauf in Sekunden
  const TITEL_START = 0.3, TITEL_ABSTAND = 0.1, TITEL_FALL = 0.42, TITEL_FEDER = 0.6, GLANZ_VON = 1.45, GLANZ = 0.5;
  const ZUG_VON = 0.05, ZUG_BIS = 2.3, BUS_MITTE = 1.15, BUS_TEMPO = 150, FUNKELN = 0.9;
  const BOHRER_VON = 1.95, BOHRER_FALL = 0.36, LANDUNG = BOHRER_VON + BOHRER_FALL;
  const DREHEN = 2.48, ANBOHREN = 2.6, TAUCHEN = 3.25, TAUCH_DAUER = 2.3, TIEFE = 600;
  const ENDE_VON = 5.0, ENDE = 0.5, SPRUNG_ENDE = 0.35;
  const RUHIG_STEHEN = 1.6, RUHIG_BLENDE = 0.5;
  const K = 4;                                   // Leinwand-Pixel pro Einheit der Schacht-Erde (= 4/3 Bild-Pixel)

  let seed = 7;
  const zufall = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

  const FARBEN = {
    tag: {
      himmel: ['#5ea7dc', '#8cc3e6', '#c4e2f0', '#f6ead2'], wolke: ['#ffffff', '#f2f7fb', '#dce9f3', '#bfd4e6'], sterne: 0,
      fern: ['#b8c8d5', '#a7b9c8'], fernFenster: '#cdd9e2',
      turm: '#c9d1d8', turmDunkel: '#8f9ba6', kugel: '#dfe4e8',
      stein: '#e8d9b8', steinDunkel: '#c4ae86', tor: '#8a7a5e', patina: '#5f9886', patinaDunkel: '#407563', gold: '#e8b923',
      dom: '#d8cfbd', domDunkel: '#b2a68e', ziegel: '#b85c45', ziegelDunkel: '#8f4433',
      haus: ['#efe1c4', '#e8cfa9', '#f3e9d6', '#dcc7a6', '#e9d9c0', '#d8b8a0'], dach: '#8b5a46', fenster: '#6f93ab', licht: '#ffd27a', an: 0.04,
      stahl: '#4f7a5e', stahlDunkel: '#355440', strasse: '#5b6670', strich: '#e9edf0', gehweg: '#b9b2a6',
      schrift: '#f7c600', schriftHell: '#ffe36b', schriftTief: '#b98a00', rand: '#1c1c1c', glanz: 0,
      glas: '#46657c', glasHell: '#9fc0d4', laden: '#7fa6bf', laterne: '#dfe3e6', mast: '#2d3d36', taube: ['#a3a9b1', '#7b8189', '#565b63'],
      spaeti: ['#24425f', '#ffffff'], doener: ['#9c2a1c', '#ffd84a'], leute: '#2b3a48',
    },
    nacht: {
      himmel: ['#0a0d26', '#151839', '#25264f', '#3b2f5c'], wolke: ['#5d6196', '#474b7d', '#363a69', '#2a2d58'], sterne: 1,
      fern: ['#2a2e55', '#232649'], fernFenster: '#ffd27a',
      turm: '#5a5f86', turmDunkel: '#3a3e63', kugel: '#7c82aa',
      stein: '#6f6890', steinDunkel: '#554f76', tor: '#2d2947', patina: '#3f6670', patinaDunkel: '#2c4a54', gold: '#d9a62a',
      dom: '#5c5780', domDunkel: '#47436a', ziegel: '#6b3d4c', ziegelDunkel: '#512c3a',
      haus: ['#3d3a5e', '#47406a', '#36345a', '#4a4470', '#3f3c63', '#514a72'], dach: '#2a2443', fenster: '#262b4d', licht: '#ffd27a', an: 0.45,
      stahl: '#2f4a46', stahlDunkel: '#1d302e', strasse: '#23263f', strich: '#8a8fae', gehweg: '#3a3a58',
      schrift: '#f7c600', schriftHell: '#ffe36b', schriftTief: '#a87800', rand: '#120f1f', glanz: 1,
      glas: '#ffd27a', glasHell: '#fff0c4', laden: '#ffcf7a', laterne: '#ffe6a3', mast: '#1d2a26', taube: ['#7a7f93', '#585d70', '#3d4152'],
      spaeti: ['#0f1a26', '#7dffa8'], doener: ['#3a0f0c', '#ffcf3a'], leute: '#6a4f4a',
    }
  };

  // Große Blockschrift, 6 × 7 Felder pro Buchstabe
  const GLYPHEN = {
    B: ['11111 ', '11  11', '11  11', '11111 ', '11  11', '11  11', '11111 '],
    E: ['111111', '11    ', '11    ', '11111 ', '11    ', '11    ', '111111'],
    R: ['11111 ', '11  11', '11  11', '11111 ', '11 11 ', '11  11', '11  11'],
    L: ['11    ', '11    ', '11    ', '11    ', '11    ', '11    ', '111111'],
    I: ['111111', '  11  ', '  11  ', '  11  ', '  11  ', '  11  ', '111111'],
    N: ['11  11', '111 11', '111111', '11 111', '11  11', '11  11', '11  11'],
  };
  const TITEL = 'BERLIN';

  // Ein Buchstabe als kleines Bild: dunkler Rand, Tiefe nach rechts unten, Glanzkante oben
  function buchstabe(ch, s, f) {
    const tief = Math.max(2, Math.round(s / 2));
    const zellen = [];
    GLYPHEN[ch].forEach((zeile, r) => [...zeile].forEach((v, k) => { if (v === '1') zellen.push([k, r]); }));
    const voll = (k, r) => !!GLYPHEN[ch][r] && GLYPHEN[ch][r][k] === '1';
    const c = leinwand(6 * s + tief + 2, 7 * s + tief + 2), g = c.getContext('2d');
    for (const [k, r] of zellen) px(g, f.rand, k * s, r * s, s + 2 + tief, s + 2 + tief);
    for (let d = tief; d >= 1; d--) for (const [k, r] of zellen) px(g, f.schriftTief, k * s + 1 + d, r * s + 1 + d, s, s);
    for (const [k, r] of zellen) px(g, f.schrift, k * s + 1, r * s + 1, s, s);
    for (const [k, r] of zellen) if (!voll(k, r - 1)) px(g, f.schriftHell, k * s + 1, r * s + 1, s, Math.max(1, Math.round(s / 4)));
    const riss = leinwand(c.width, c.height), rg = riss.getContext('2d');
    for (const [k, r] of zellen) px(rg, '#fff', k * s + 1, r * s + 1, s, s);
    return { bild: c, riss, s, tief };
  }

  // Kleine Pixelschrift 3 × 5 für Ladenschilder und die Anzeige am Bus. Umlaute sind eine Zeile höher (Punkte oben).
  const MINI = {
    S: ['111', '100', '111', '001', '111'], P: ['111', '101', '111', '100', '100'], Ä: ['101', '000', '010', '101', '111', '101'],
    T: ['111', '010', '010', '010', '010'], I: ['1', '1', '1', '1', '1'], D: ['110', '101', '101', '101', '110'],
    Ö: ['101', '000', '111', '101', '101', '111'], N: ['101', '111', '111', '101', '101'], E: ['111', '100', '110', '100', '111'],
    R: ['110', '101', '110', '101', '101'], 1: ['01', '11', '01', '01', '01'], 0: ['111', '101', '101', '101', '111'],
  };
  const miniBreite = (text) => [...text].reduce((s, ch) => s + MINI[ch][0].length + 1, -1);
  function mini(g, text, x, y, farbe) {
    for (const ch of text) {
      const m = MINI[ch], dy = 6 - m.length;
      m.forEach((zeile, r) => [...zeile].forEach((v, k) => { if (v === '1') px(g, farbe, x + k, y + dy + r); }));
      x += m[0].length + 1;
    }
  }

  // Fluffige Pixelwolke aus mehreren runden Bauschen: oben hell, unten Schatten, dazwischen fein gerastert
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function wolke(f, b) {
    const h = Math.round(b * 0.5) + 4, boden = h - 2;
    const bausche = [];
    const n = 3 + Math.floor(b / 28);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const r = b * (0.13 + 0.17 * Math.sin(t * Math.PI)) * (0.85 + zufall() * 0.3);
      bausche.push({ x: b * (0.1 + 0.8 * t), y: boden - r * (0.55 + zufall() * 0.25), r });
    }
    const c = leinwand(b, h), g = c.getContext('2d');
    // Die Pixel werden direkt geschrieben, ein fillRect pro Pixel war beim Laden spürbar langsam
    const bild = g.createImageData(b, h), pixel = new Uint32Array(bild.data.buffer);
    const [hell, mitte, schatten, tief] = f.wolke.map((hex) => {          // '#rrggbb' -> eine Zahl, im Speicher rot, grün, blau, deckend
      const n = parseInt(hex.slice(1), 16);
      return (255 << 24 | (n & 255) << 16 | n & 0xff00 | n >> 16) >>> 0;
    });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < b; x++) {
        if (y > boden) continue;
        let licht = -9;
        for (const p of bausche) {
          const dx = (x + 0.5 - p.x) / p.r, dy = (y + 0.5 - p.y) / p.r;
          if (dx * dx + dy * dy <= 1) licht = Math.max(licht, -dy * 0.8 - dx * 0.35);
        }
        if (licht === -9) continue;
        const unten = (boden - y) / h;                                    // Unterseite der Wolke ist im Schatten
        const wert = licht * 0.9 - (unten < 0.18 ? 0.9 - unten * 3 : 0) + BAYER[y % 4][x % 4] / 16 * 0.35 - 0.17;
        pixel[y * b + x] = wert > 0.45 ? hell : wert > -0.05 ? mitte : wert > -0.45 ? schatten : tief;
      }
    }
    g.putImageData(bild, 0, 0);
    return c;
  }

  // ---- Wahrzeichen (Mitte cx, Boden b) ----
  function fernsehturm(g, f, x, b) {
    const top = b - 222;
    px(g, f.turm, x - 1, top, 3, 62);                                    // Antenne mit roten Ringen
    for (const y of [10, 26, 42]) px(g, '#e04a3d', x - 2, top + y, 5, 5);
    px(g, f.turm, x - 4, top + 62, 9, 22);
    const R = 19, MY = top + 84 + R;
    for (let y = -R; y <= R; y++) {                                      // Kugel mit Licht und Schatten
      const w = Math.round(Math.sqrt(R * R - y * y));
      px(g, y < -4 ? f.kugel : f.turm, x - w, MY + y, 2 * w + 1, 1);
      px(g, f.turmDunkel, x + w - 3, MY + y, 3, 1);
    }
    px(g, f.turmDunkel, x - R, MY + 2, 2 * R + 1, 3);                   // Fensterband
    for (let i = -16; i <= 14; i += 5) px(g, f.licht, x + i, MY + 3, 2, 1);
    px(g, f.turm, x - 8, MY + R, 17, b - MY - R);                       // Schaft
    px(g, f.turmDunkel, x + 4, MY + R, 4, b - MY - R);
  }

  function brandenburgerTor(g, f, cx, b) {
    const x = cx - 40;
    for (const wx of [x - 16, x + 82]) {                                 // Torhäuser
      px(g, f.stein, wx, b - 30, 14, 30); px(g, f.steinDunkel, wx - 1, b - 32, 16, 2);
      px(g, f.steinDunkel, wx + 4, b - 22, 6, 10);
    }
    px(g, f.tor, x + 2, b - 44, 76, 44);                                 // Durchgänge im Schatten
    for (const k of [3, 16, 29, 45, 58, 71]) {                           // sechs Säulen
      px(g, f.stein, k + x, b - 44, 6, 44);
      px(g, f.steinDunkel, k + x + 4, b - 44, 2, 44);
    }
    px(g, f.stein, x - 2, b - 52, 84, 8);                                // Gebälk
    px(g, f.steinDunkel, x - 2, b - 45, 84, 1);
    for (let k = 0; k < 10; k++) px(g, f.steinDunkel, x + 3 + k * 8, b - 50, 2, 3);
    px(g, f.stein, x + 8, b - 60, 64, 8);                                // Attika
    px(g, f.steinDunkel, x + 8, b - 53, 64, 1);
    px(g, f.stein, x + 26, b - 63, 28, 3);
    px(g, f.patina, x + 27, b - 66, 26, 3);                              // Quadriga
    for (let k = 0; k < 4; k++) { px(g, f.patina, x + 28 + k * 6, b - 72, 4, 6); px(g, f.patinaDunkel, x + 31 + k * 6, b - 72, 1, 6); px(g, f.patina, x + 27 + k * 6, b - 74, 3, 2); }
    px(g, f.patina, x + 38, b - 82, 4, 10);
    px(g, f.patina, x + 34, b - 81, 12, 2);
    px(g, f.patinaDunkel, x + 44, b - 90, 1, 14);
    px(g, f.gold, x + 43, b - 92, 3, 3);
  }

  function dom(g, f, cx, b) {
    px(g, f.dom, cx - 32, b - 40, 64, 40);
    px(g, f.domDunkel, cx + 26, b - 40, 6, 40);
    for (let k = -26; k <= 20; k += 9) { px(g, f.domDunkel, cx + k, b - 32, 4, 8); px(g, f.domDunkel, cx + k, b - 18, 4, 8); }
    for (const tx of [cx - 32, cx + 24]) {                               // Ecktürme
      px(g, f.dom, tx, b - 54, 8, 14); px(g, f.domDunkel, tx + 6, b - 54, 2, 14);
      px(g, f.patina, tx - 1, b - 58, 10, 4); px(g, f.patina, tx + 2, b - 61, 4, 3); px(g, f.gold, tx + 3, b - 64, 2, 3);
    }
    px(g, f.dom, cx - 16, b - 56, 32, 16);                               // Tambour
    for (let k = -12; k <= 9; k += 7) px(g, f.domDunkel, cx + k, b - 52, 3, 8);
    const R = 17, H = 20, MY = b - 56;
    for (let y = -H; y <= 0; y++) {                                      // Kuppel
      const w = Math.round(R * Math.sqrt(1 - (y / H) * (y / H)));
      px(g, f.patina, cx - w, MY + y, 2 * w, 1);
      px(g, f.patinaDunkel, cx + w - 4, MY + y, 4, 1);
    }
    for (let k = -12; k <= 12; k += 6) px(g, f.patinaDunkel, cx + k, MY - 14 + Math.abs(k) / 2, 1, 12 - Math.abs(k) / 2);
    px(g, f.patina, cx - 3, MY - 26, 6, 6);                              // Laterne und Kreuz
    px(g, f.gold, cx - 1, MY - 33, 2, 7); px(g, f.gold, cx - 3, MY - 31, 6, 1);
  }

  function rotesRathaus(g, f, cx, b) {
    px(g, f.ziegel, cx - 26, b - 26, 52, 26);
    for (let k = -22; k <= 18; k += 8) px(g, f.fenster, cx + k, b - 20, 3, 6);
    px(g, f.ziegel, cx - 7, b - 72, 14, 46);                             // Turm
    px(g, f.ziegelDunkel, cx + 3, b - 72, 4, 46);
    px(g, f.ziegelDunkel, cx - 9, b - 76, 18, 4);
    px(g, f.stein, cx - 3, b - 64, 6, 6); px(g, f.rand, cx, b - 63, 1, 3);
    for (const y of [b - 54, b - 44, b - 34]) px(g, f.fenster, cx - 3, y, 2, 5);
    px(g, f.patina, cx - 4, b - 82, 8, 6);
    px(g, f.patinaDunkel, cx, b - 92, 1, 10);
  }

  function siegessaeule(g, f, cx, b) {
    px(g, f.stein, cx - 11, b - 16, 22, 16); px(g, f.steinDunkel, cx + 7, b - 16, 4, 16);
    px(g, f.stein, cx - 4, b - 66, 8, 50);
    px(g, f.steinDunkel, cx + 2, b - 66, 2, 50);
    for (const y of [b - 54, b - 42, b - 30]) px(g, f.gold, cx - 5, y, 10, 2);
    px(g, f.stein, cx - 6, b - 69, 12, 3);
    px(g, f.gold, cx - 2, b - 80, 4, 11);                                // Goldelse
    px(g, f.gold, cx - 6, b - 78, 4, 5); px(g, f.gold, cx + 2, b - 78, 4, 5);
    px(g, f.gold, cx - 1, b - 83, 2, 3);
  }

  // ---- Straße: Läden, Gaslaternen, Ampel ----
  // Die Hochbahn hat alle 48 Pixel einen Pfeiler (bei 10 + 48k). Dazwischen ist Platz für einen Laden.
  function laden(g, f, x, b, text, [brett, schrift], BODEN) {
    const y = BODEN - 16;
    px(g, f.rand, x - 1, y - 1, b + 2, 18);
    px(g, brett, x, y, b, 8);                                            // Schild
    mini(g, text, x + 2, y + 1, schrift);
    px(g, f.laden, x, y + 9, b, 7);                                      // Schaufenster
    px(g, f.rand, x + b - 6, y + 9, 1, 7); px(g, f.sterne ? '#3a2a20' : '#2b3a48', x + b - 5, y + 9, 5, 7);   // Tür
    if (text === 'DÖNER') {                                              // Spieß im Fenster
      px(g, '#6f6f6f', x + 5, y + 9, 1, 7);
      for (let r = 0; r < 5; r++) px(g, r % 2 ? '#8a4a22' : '#b5652c', x + 3 + Math.floor(r / 3), y + 10 + r, 5 - 2 * Math.floor(r / 3), 1);
    } else {                                                             // Flaschen im Regal
      for (let k = 0; k < b - 9; k += 2) px(g, ['#2f7d4a', '#8a5a22', '#c9d6de', '#b8402a'][(k / 2) % 4], x + 2 + k, y + 11 + (k % 4 === 2 ? 1 : 0), 1, 3);
      px(g, f.rand, x + 1, y + 14, b - 8, 1);
    }
  }
  function laterne(g, f, x, BODEN) {
    px(g, f.mast, x - 1, BODEN + 2, 3, 2);
    px(g, f.mast, x, BODEN - 17, 1, 19);
    px(g, f.mast, x - 2, BODEN - 23, 5, 1); px(g, f.mast, x - 1, BODEN - 24, 3, 1);
    px(g, f.mast, x - 2, BODEN - 22, 1, 4); px(g, f.mast, x + 2, BODEN - 22, 1, 4);
    px(g, f.laterne, x - 1, BODEN - 22, 3, 4);
    px(g, f.mast, x - 2, BODEN - 18, 5, 1);
  }
  // Ampel mit dem Ost-Ampelmännchen: oben rot (aus), unten grün (an)
  const MAENNCHEN = {
    geht: ['.##..', '####.', '.##..', '.###.', '#.##.', '.#.#.', '#...#'],
    steht: ['..#..', '.###.', '..#..', '#####', '..#..', '.#.#.', '.#.#.'],
  };
  function ampel(g, f, x, BODEN) {
    px(g, '#3a3f45', x, BODEN - 12, 1, 16);
    px(g, f.rand, x - 4, BODEN - 29, 9, 18);
    px(g, '#2a2e33', x - 3, BODEN - 28, 7, 16);
    const figur = (bild, y, farbe) => bild.forEach((zeile, r) => [...zeile].forEach((v, k) => { if (v === '#') px(g, farbe, x - 2 + k, y + r); }));
    figur(MAENNCHEN.steht, BODEN - 27, '#5a2622');
    figur(MAENNCHEN.geht, BODEN - 19, '#4dff8c');
  }

  // ---- Bühne ----
  function masse() {
    const vw = innerWidth || 390, vh = innerHeight || 844;
    const u = vh > vw ? Math.max(1.4, Math.min(vw / 420, vh / 360))      // CSS-Pixel pro Bild-Pixel, hochkant gröber
      : Math.max(1.2, Math.min(vw / 640, vh / 360));
    return { W: Math.max(240, Math.round(vw / u)), H: Math.max(240, Math.round(vh / u)) };
  }

  function himmelMalen(f, W, H, horizont) {
    const c = leinwand(W, H), g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, horizont);
    f.himmel.forEach((farbe, i) => v.addColorStop(i / (f.himmel.length - 1), farbe));
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (f.sterne) for (let i = 0; i < W * horizont / 900; i++) px(g, zufall() < 0.8 ? '#cfd3f5' : '#ffe9a8', zufall() * W, zufall() * horizont * 0.85, 1, 1);
    return c;
  }

  function stadtMalen(f, W, H, L) {
    const c = leinwand(W, H), g = c.getContext('2d');
    const { BODEN, DECK, BASIS } = L;
    // ferne Blöcke über die ganze Breite
    let x = -10;
    while (x < W + 10) {
      const b = 18 + Math.floor(zufall() * 34), h = 26 + Math.floor(zufall() * 52);
      px(g, f.fern[Math.floor(zufall() * 2)], x, BASIS - h, b, h + 40);
      for (let fy = BASIS - h + 5; fy < BASIS - 6; fy += 6)
        for (let fx = x + 3; fx < x + b - 3; fx += 5) if (zufall() < (f.sterne ? 0.18 : 0.5)) px(g, f.fernFenster, fx, fy, 2, 2);
      x += b - 2;
    }
    // Wahrzeichen, auf schmalen Bildschirmen nur die drei bekanntesten
    const breit = W >= 520;
    brandenburgerTor(g, f, Math.round(W * (breit ? 0.13 : 0.2)), BASIS);
    if (breit) siegessaeule(g, f, Math.round(W * 0.285), BASIS);
    dom(g, f, Math.round(W * (breit ? 0.43 : 0.5)), BASIS);
    if (breit) rotesRathaus(g, f, Math.round(W * 0.61), BASIS);
    fernsehturm(g, f, L.TURM, BASIS);
    // Altbauten vorne, niedrig, damit die Wahrzeichen drüber schauen
    x = -6;
    while (x < W + 6) {
      const b = 34 + Math.floor(zufall() * 30), top = DECK - 32 - Math.floor(zufall() * 16);
      px(g, f.haus[Math.floor(zufall() * f.haus.length)], x, top, b, BODEN - top);
      px(g, f.dach, x - 1, top - 4, b + 2, 4);
      if (zufall() < 0.45) px(g, f.dach, x + b - 10, top - 9, 5, 5);
      px(g, 'rgba(0,0,0,.08)', x, top, 2, BODEN - top);
      for (let fy = top + 5; fy < BODEN - 14; fy += 14)
        for (let fx = x + 5; fx < x + b - 6; fx += 10) px(g, zufall() < f.an ? f.licht : f.fenster, fx, fy, 5, 8);
      x += b;
    }
    // Läden im Erdgeschoss, je einer in einer Lücke zwischen zwei Pfeilern: Späti links, Döner rechts
    const laeden = [];
    for (const [wo, text] of [[0.17, 'SPÄTI'], [0.76, 'DÖNER']]) {
      let k = Math.max(0, Math.round((W * wo - 37) / 48));
      while (laeden.some((l) => l.k === k)) k++;
      const b = miniBreite(text) + 13, lx = 16 + 48 * k + Math.floor((42 - b) / 2);
      if (lx + b > W) continue;
      laden(g, f, lx, b, text, text === 'DÖNER' ? f.doener : f.spaeti, BODEN);
      laeden.push({ k, x: lx, b, text });
    }
    // Straße und Hochbahn
    px(g, f.gehweg, 0, BODEN, W, 5);
    px(g, f.rand, 0, BODEN + 5, W, 1);
    px(g, f.strasse, 0, BODEN + 6, W, H - BODEN - 6);
    for (let sx = 8; sx < W; sx += 56) px(g, f.strich, sx, BODEN + Math.round((H - BODEN) / 2), 26, 2);
    px(g, f.stahl, 0, DECK, W, 6);
    px(g, f.stahlDunkel, 0, DECK + 6, W, 3);
    for (let sx = 10; sx < W + 48; sx += 48) {
      px(g, f.stahl, sx, DECK + 9, 6, BODEN - DECK - 9);
      px(g, f.stahlDunkel, sx + 4, DECK + 9, 2, BODEN - DECK - 9);
      for (let k = 0; k < 42; k += 6) px(g, f.stahlDunkel, sx + 6 + k, DECK + 9 + Math.round(Math.abs(k - 21) / 4), 4, 1);
    }
    // Gaslaternen vor jedem zweiten Pfeiler (Berlin hat die meisten Gaslaternen der Welt), dazu eine Ampel
    const laternen = [];
    for (let k = 1; 13 + 48 * k < W; k += 2) { laterne(g, f, 13 + 48 * k, BODEN); laternen.push(13 + 48 * k); }
    let ka = Math.max(0, Math.round((W * 0.6 - 37) / 48));
    while (laeden.some((l) => l.k === ka)) ka++;
    const ampelX = 20 + 48 * ka;
    if (ampelX < W - 4) ampel(g, f, ampelX, BODEN);
    return { bild: c, laternen, laeden, ampelX };
  }

  // Der 100er: gelber Doppeldecker, fährt nach links (vorne links), oben die Liniennummer
  function busBild(f) {
    const L = 58, HB = 25, c = leinwand(L, HB), g = c.getContext('2d');
    const gelb = '#f2c200', hell = '#ffe36b', dunkel = '#b88f00';
    px(g, f.rand, 1, 0, L - 2, HB - 2); px(g, f.rand, 0, 1, L, HB - 4);
    px(g, gelb, 1, 1, L - 2, HB - 5);
    px(g, hell, 2, 1, L - 4, 1);
    px(g, dunkel, 1, HB - 8, L - 2, 3);
    px(g, '#1c1c1c', 1, HB - 5, L - 2, 3);
    px(g, '#14171b', 2, 2, 13, 7);                                       // Zielanzeige
    mini(g, '100', 4, 2, '#ffb000');
    for (let x = 17; x < L - 4; x += 9) {                                // Fenster oben
      px(g, f.glas, x, 2, 7, 6); px(g, f.glasHell, x, 2, 2, 1);
      if (f.sterne && zufall() < 0.6) { px(g, f.leute, x + 2 + Math.floor(zufall() * 3), 5, 2, 2); px(g, f.leute, x + 1, 7, 4, 1); }
    }
    px(g, f.glas, 2, 11, 3, 8); px(g, f.glasHell, 2, 11, 1, 2);          // Frontscheibe unten
    px(g, '#14171b', 7, 11, 7, 10); px(g, f.glas, 8, 12, 2, 8); px(g, f.glas, 11, 12, 2, 8);   // Tür
    for (let x = 17; x < L - 4; x += 9) {                                // Fenster unten
      px(g, f.glas, x, 11, 7, 6);
      if (f.sterne && zufall() < 0.5) px(g, f.leute, x + 2 + Math.floor(zufall() * 3), 13, 2, 2);
    }
    for (const rx of [11, L - 13]) px(g, '#1c1c1c', rx - 4, HB - 9, 9, 5); // Radkästen
    px(g, f.sterne ? '#fff3b0' : '#fffbe6', 0, HB - 10, 2, 2);          // Scheinwerfer
    px(g, '#e0543a', L - 2, HB - 10, 2, 2);                              // Rücklicht
    return { bild: c, L, HB, raeder: [11, L - 13] };
  }

  // Bohrturm: gelber Gittermast auf einer Plattform mit Warnstreifen, oben die Seilrolle.
  // Motor und Bohrer hängen am Gestänge und werden jedes Bild neu gemalt, wie im Schacht.
  function turmBild(f) {
    const B = 35, HT = 88, M = 17, c = leinwand(B, HT), g = c.getContext('2d');
    const gelb = '#f0b81c', schatten = '#a87a10', strebe = '#c99a16';
    const bein = (y) => { const p = (82 - y) / 72; return [Math.round(3 + 10 * p), Math.round(30 - 10 * p)]; };
    for (let y = 10; y <= 82; y++) {
      const [l, r] = bein(y);
      px(g, f.rand, l - 1, y, 4, 1); px(g, f.rand, r - 1, y, 4, 1);
    }
    for (let y = 16; y < 76; y += 12) {                                  // Kreuzstreben
      const [l0, r0] = bein(y), [l1, r1] = bein(y + 12);
      for (let s = 0; s <= 1; s += 1 / 30) {
        px(g, strebe, l0 + 1 + (r1 - l0 - 1) * s, y + 12 * s);
        px(g, strebe, r0 + (l1 + 1 - r0) * s, y + 12 * s);
      }
      px(g, strebe, l0 + 1, y, r0 - l0, 1);
    }
    for (let y = 10; y <= 82; y++) {
      const [l, r] = bein(y);
      px(g, gelb, l, y, 2, 1); px(g, schatten, l + 1, y, 1, 1);
      px(g, gelb, r, y, 2, 1); px(g, schatten, r + 1, y, 1, 1);
    }
    px(g, f.rand, M - 7, 4, 15, 7); px(g, '#e0543a', M - 6, 5, 13, 5);  // Kopf mit Seilrolle
    px(g, '#ff8f73', M - 6, 5, 13, 1); px(g, '#a83a26', M - 6, 9, 13, 1);
    for (let y = -3; y <= 3; y++) { const w = Math.round(Math.sqrt(9.5 - y * y)); px(g, y === 0 ? '#c9d0d6' : '#9aa3ab', M - w, 2 + y, 2 * w + 1, 1); }
    px(g, f.rand, M, 2, 1, 1);
    px(g, f.rand, 0, 82, B, 1);                                          // Plattform mit Warnstreifen
    for (let y = 83; y < 87; y++) for (let x = 0; x < B; x++) px(g, Math.floor((x + y) / 3) % 2 ? '#1c1c1c' : '#f5c400', x, y);
    px(g, f.rand, 0, 87, B, 1);
    return { bild: c, B, HT, M };
  }

  // ---- Ton (js/ton.js) ----
  // Browser spielen vor dem ersten Tippen meist keinen Ton. Dann bleibt das Intro still.
  const LEITER = [262, 294, 330, 392, 440, 523];                        // B E R L I N steigen wie eine Tonleiter
  const klang = {
    fallen(i, seite) {
      const b = Ton.bus(.3, seite); if (!b) return;
      Ton.ton(b, null, Ton.zz(1350, 1600) + i * 60, TITEL_FALL, .045, 'triangle', Ton.zz(380, 460));
    },
    landen(i, seite) {
      const b = Ton.bus(.45, seite); if (!b) return;
      const t = b.context.currentTime;
      Ton.ton(b, null, Ton.zz(145, 175), .2, .55, 'sine', 48);                       // dumpfer Plumps
      Ton.knall(b, null, { f: Ton.zz(320, 440), q: .7, dauer: .12, laut: .45, typ: 'lowpass' });
      Ton.ton(b, t + .01, LEITER[i], .2, .07, 'square', LEITER[i] * 1.03);           // kleiner Pixel-Ton
      Ton.zug(b, t + .02, { dauer: .3, f1: 1900, f2: 950, f3: 380, spitze: .2, q: .8, laut: .07 });   // Wölkchen puffen
    },
    glanz() {
      const b = Ton.bus(.5, -.45); if (!b) return;
      const t = b.context.currentTime;
      if (b.seite) b.seite.linearRampToValueAtTime(.45, t + GLANZ);
      [2093, 2637, 3136, 3520, 4186].forEach((f, k) => Ton.ton(b, t + k * GLANZ / 6, f, .3, .04, 'sine'));
      Ton.zug(b, null, { dauer: GLANZ, f1: 4000, f2: 9000, f3: 6000, spitze: .5, q: 2, laut: .04 });
    },
    funkeln(seite) {                                                     // Sonne blitzt auf der Turmkugel
      const b = Ton.bus(.35, seite); if (!b) return;
      const t = b.context.currentTime;
      Ton.ton(b, t, 3136, .3, .05, 'sine'); Ton.ton(b, t + .07, 4699, .4, .035, 'sine');
    },
    // Fahrgeräusche: Brummen, das lauter wird, je näher es kommt. Zug mit ta-dam an den Schienenstößen,
    // Bus mit Dieselmotor, der beim Vorbeifahren etwas tiefer wird
    fahrt(art) {
      const b = Ton.bus(.5, .01); if (!b) return null;
      const a = b.context, so = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
      so.buffer = Ton.rauschen(a); so.loop = true; fl.type = 'lowpass'; fl.frequency.value = art === 'bus' ? 240 : 150; fl.Q.value = art === 'bus' ? .9 : 1.5;
      g.gain.value = .0001;
      so.connect(fl); fl.connect(g); g.connect(b); so.start();
      let motor = null, grund = 0;
      if (art === 'bus') {
        motor = a.createOscillator(); const mf = a.createBiquadFilter(), mg = a.createGain();
        grund = Ton.zz(36, 44); motor.type = 'sawtooth'; motor.frequency.value = grund * 1.04;
        mf.type = 'lowpass'; mf.frequency.value = 170; mg.gain.value = .5;
        motor.connect(mf); mf.connect(mg); mg.connect(g); motor.start();
      }
      let aus = false;
      return {
        stellen(naehe, seite, kommt) {
          if (aus) return;
          const t = a.currentTime;
          g.gain.setTargetAtTime(.0001 + (art === 'bus' ? .2 : .32) * naehe, t, .08);
          if (art !== 'bus') fl.frequency.setTargetAtTime(130 + 300 * naehe, t, .08);
          if (motor) motor.frequency.setTargetAtTime(grund * (kommt ? 1.04 : .95), t, .12);
          if (b.seite) b.seite.setTargetAtTime(seite, t, .08);
        },
        klack(naehe) {
          if (aus) return;
          const f = Ton.zz(950, 1200);
          Ton.knall(b, null, { f, q: 2, dauer: .04, laut: .05 + .2 * naehe });
          Ton.knall(b, a.currentTime + .075, { f: f * .85, q: 2, dauer: .04, laut: .04 + .17 * naehe });
        },
        aus() { if (aus) return; aus = true; const t = a.currentTime; g.gain.setTargetAtTime(.0001, t, .12); so.stop(t + .9); motor?.stop(t + .9); },
      };
    },
    bohrerFallen() {                                                      // pfeift beim Fallen immer tiefer
      const b = Ton.bus(.5); if (!b) return;
      Ton.ton(b, null, Ton.zz(950, 1150), BOHRER_FALL, .06, 'triangle', Ton.zz(170, 220));
      Ton.zug(b, null, { dauer: BOHRER_FALL, f1: 600, f2: 2400, f3: 1800, spitze: .9, q: 1, laut: .06 });
    },
    landung() {                                                           // Wumms, Blech und Staub
      const b = Ton.bus(.95); if (!b) return;
      const t = b.context.currentTime;
      Ton.ton(b, null, Ton.zz(60, 70), .7, .9, 'sine', 28);
      Ton.knall(b, null, { f: Ton.zz(220, 300), q: .7, dauer: .45, laut: .75, typ: 'lowpass' });
      for (const [w, fq, l] of [[0, 523, .09], [.004, 787, .07], [.009, 1311, .05], [.013, 1903, .03]])   // Blech: Teiltöne, die nicht zusammenpassen
        Ton.ton(b, t + w, fq * Ton.zz(.97, 1.03), .5, l, 'triangle', fq * .99);
      Ton.zug(b, t + .03, { dauer: .7, f1: 2200, f2: 900, f3: 300, spitze: .1, q: .6, laut: .2 });
    },
    tauben(liste) {                                                       // jede Taube flattert für sich
      for (const tb of liste) {
        const b = Ton.bus(.5, tb.seite); if (!b) return;
        const t = b.context.currentTime + tb.verz;
        for (let k = 0; k < 7; k++) Ton.knall(b, t + k * Ton.zz(.055, .075), { f: Ton.zz(1500, 2400), q: 1.2, dauer: .035, laut: .08 * (1 - k / 9) });
      }
    },
    motor(takt, dauer) {                                                  // Anlassen, dann rattert der Bohrer wie im Schacht
      const b = Ton.bus(.85); if (!b) return null;
      const a = b.context, t = a.currentTime, o = a.createOscillator(), fl = a.createBiquadFilter(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(34, t); o.frequency.exponentialRampToValueAtTime(88, t + .45);
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(220, t); fl.frequency.exponentialRampToValueAtTime(700, t + .45);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
      o.connect(fl); fl.connect(g); g.connect(b); o.start(t); o.stop(t + .65);
      if (typeof Schacht !== 'undefined' && Schacht.klang) Schacht.klang.bohr(b, dauer, 0, takt);
      return b;
    },
    knirschen() {                                                         // Asphalt bricht
      const b = Ton.bus(.75); if (!b) return;
      const t = b.context.currentTime;
      for (let k = 0, w = 0; k < 11; k++, w += Ton.zz(.022, .045)) Ton.knall(b, t + w, { f: Ton.zz(600, 2800), q: Ton.zz(.8, 2), dauer: Ton.zz(.03, .07), laut: Ton.zz(.08, .2) });
      Ton.ton(b, t, 120, .3, .25, 'sine', 55);
    },
    tauchen() {                                                           // es geht abwärts
      const b = Ton.bus(.7); if (!b) return;
      Ton.zug(b, null, { dauer: TAUCH_DAUER + .5, f1: 180, f2: 1300, f3: 140, spitze: .6, q: .7, laut: .24 });
      Ton.ton(b, null, 110, TAUCH_DAUER + .4, .18, 'sine', 40);
    },
  };

  function start(thema) {
    if (window.__ohneIntro) return;                                     // nur für automatische Tests
    // Frühere Versionen haben sich „schon gesehen“ in sessionStorage gemerkt. Der Merker blieb im Tab hängen
    // und hat das Intro dauerhaft abgeschaltet. Darum wird er hier gelöscht und nicht mehr gelesen.
    try { sessionStorage.removeItem('kiez-tiefe-einfahrt'); } catch { }
    if (document.hidden) {                                              // Seite noch im Hintergrund: warten, bis man sie sieht
      const sichtbar = () => { if (!document.hidden) { removeEventListener('visibilitychange', sichtbar); start(thema); } };
      addEventListener('visibilitychange', sichtbar);
      return;
    }
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mitTon = !ruhig && typeof Ton !== 'undefined';
    if (mitTon) Ton.frueh();
    const nacht = thema === 'dunkel';
    const f = FARBEN[nacht ? 'nacht' : 'tag'];
    const { W, H } = masse();
    const BODEN = H - 30, DECK = H - 64, BASIS = DECK - 30;
    const MITTE = Math.floor(W / 2);
    const GY = H - 12;                                                   // hier steht der Bohrturm

    const c = leinwand(W * D, H * D); c.id = 'einfahrt'; c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    if (!ruhig && typeof Szene !== 'undefined') Szene.pausieren(true, (ENDE_VON + 1) * 1000);  // die Stadt dahinter sieht man erst beim Ausblenden
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    const himmel = himmelMalen(f, W, H, BASIS);
    const TURM = Math.round(W * (W >= 520 ? 0.82 : 0.8));
    const stadt = stadtMalen(f, W, H, { BODEN, DECK, BASIS, TURM });
    const bus = busBild(f), turm = turmBild(f);
    const KUGEL_Y = BASIS - 222 + 84 + 19;

    // Titel: so groß wie es passt, hochkant knapp über dem Fernsehturm. Er darf den Turm nicht verdecken.
    const hoch = H > W;
    let s = klemm(Math.floor(W * (W < 480 ? 0.84 : 0.6) / 41), 4, 10), titelY;
    for (; ; s--) {
      titelY = Math.round(hoch ? Math.max(H * 0.22, BASIS - 222 - 7 * s - 40) : H * 0.2);
      const rechts = (W + 41 * s) / 2 + Math.round(s / 2) + 2;
      const kugel = titelY + 7 * s + s > BASIS - 222 + 80;              // reicht der Titel bis zur Kugel runter?
      if (s <= 4 || rechts <= TURM - (kugel ? 23 : 5)) break;
    }
    const titelX = Math.round((W - 41 * s) / 2);
    const titel = [...TITEL].map((ch, i) => ({ ...buchstabe(ch, s, f), x: titelX + i * 7 * s }));

    // Wolken im Himmel, über die Breite verteilt: hinten klein und blass, vorne groß und bauschig
    const himmelHoehe = Math.max(60, BASIS - 120);
    const anzahl = Math.round(3 + W * himmelHoehe / 20000);
    const wolken = [];
    for (let i = 0; i < anzahl * 2; i++) {
      const vorn = i % 2 === 1;
      const b = vorn ? 60 + Math.floor(zufall() * 70) : 30 + Math.floor(zufall() * 34);
      wolken.push({ bild: wolke(f, b), b, vorn, alpha: vorn ? 1 : 0.72,
        x: (Math.floor(i / 2) + zufall() * 0.7) * (W + 80) / anzahl - 60,
        y: (vorn ? 10 : 2) + zufall() * himmelHoehe * (vorn ? 1 : 0.7), v: vorn ? 4 + zufall() * 5 : 1.5 + zufall() * 2 });
    }
    // Wölkchen, die beim Aufprall eines Buchstabens aufpuffen
    const wattebausch = [14, 18, 22].map((b) => wolke(f, b));

    // Tauben picken auf dem Gehweg, bis der Bohrturm kommt
    const tauben = [-41, -29, 26, 38].map((dx, i) => ({
      x: MITTE + dx, blick: dx < 0 ? 1 : -1, pick: zufall() * 6, verz: zufall() * 0.12, flug: dx < 0 ? -1 : 1,
      vx: 55 + zufall() * 45, vy: 70 + zufall() * 40, seite: klemm((MITTE + dx - W / 2) / (W / 2), -1, 1) * .7, nr: i,
    }));

    // Die Schacht-Erde (js/schacht.js). Ohne sie gibt es einfach braune Erde.
    let erde = null;
    const takt = 11 + Math.random() * 5;                                         // Tempo des Ratterns: Ton, Wackeln und Hammer im Gleichtakt

    let zugBild = null, t0 = null, sprung = null, startseite = false, letzt = 0;
    let kamera = 0, kameraV = 0, blitz = 0, durch = 0, stoss = 0, gelandet = false, latenz = 0;
    const teile = [], wolkchen = [], risse = [];

    // Wann welches Geräusch kommt (in Sekunden ab Start), seitlich da, wo es passiert
    const seiteVon = (x) => klemm((x - W / 2) / (W / 2), -1, 1) * .7;
    let bohrTon = null;
    const KLAENGE = !mitTon ? [] : [
      ...titel.flatMap((bu, i) => [
        { t: TITEL_START + i * TITEL_ABSTAND, f: () => klang.fallen(i, seiteVon(bu.x + 3 * s)) },
        { t: TITEL_START + i * TITEL_ABSTAND + TITEL_FALL, f: () => klang.landen(i, seiteVon(bu.x + 3 * s)) },
      ]),
      ...(nacht ? [] : [{ t: FUNKELN, f: () => klang.funkeln(seiteVon(TURM)) }]),
      { t: GLANZ_VON, f: klang.glanz },
      { t: BOHRER_VON, f: klang.bohrerFallen },
      { t: LANDUNG, f: klang.landung },
      { t: LANDUNG + .03, f: () => klang.tauben(tauben) },
      { t: DREHEN, f: () => {
        bohrTon = klang.motor(takt, ENDE_VON + ENDE - DREHEN + .1);
        const a = bohrTon?.context;
        if (a) latenz = (a.baseLatency || 0) + (a.outputLatency || 0);       // Bild wartet, bis der Ton aus dem Lautsprecher kommt
      } },
      { t: ANBOHREN, f: klang.knirschen },
      { t: TAUCHEN, f: klang.tauchen },
    ];
    let zugTon = null, zugAlt = null, zugWeg = 0, busTon = null;
    const leise = () => { zugTon?.aus(); busTon?.aus(); if (bohrTon && typeof Schacht !== 'undefined') Schacht.klang?.stumm(bohrTon); bohrTon = null; };
    function klingen(t) {
      for (const k of KLAENGE) {
        if (k.da || k.t > t) continue;
        k.da = true;
        if (sprung === null) k.f();                                     // nach dem Tippen bleibt alles still
      }
      if (!mitTon || sprung !== null) return;
      // Bus: kommt von rechts, ist bei BUS_MITTE in der Mitte
      const bx = busX(t), bm = bx + bus.L / 2;
      const busNah = klemm(1 - Math.abs(bm - W / 2) / (W / 2 + bus.L), 0, 1);
      if (!busTon && busNah > 0 && t < BOHRER_VON) busTon = klang.fahrt('bus');
      if (busTon) { if (t >= BOHRER_VON + .2) busTon.aus(); else busTon.stellen(busNah, seiteVon(bm), bm > W / 2); }
      if (!zugBild) return;
      if (t >= ZUG_BIS) { zugTon?.aus(); return; }
      if (!zugTon && t >= ZUG_VON) zugTon = klang.fahrt('zug');
      if (!zugTon) return;
      const laenge = zugBild.width / D, zx = zugX(laenge, t), mitte = zx + laenge / 2;
      const naehe = klemm(1 - Math.abs(mitte - W / 2) / (W / 2 + laenge / 2), 0, 1);
      zugTon.stellen(naehe, seiteVon(mitte));
      if (zugAlt !== null && naehe > 0) {
        zugWeg += Math.abs(zx - zugAlt);
        const abstand = laenge / 6;
        while (zugWeg >= abstand) { zugWeg -= abstand; zugTon.klack(naehe); }
      }
      zugAlt = zx;
    }
    // Startseite: kommt von unten hoch, als wäre sie unter der Erde (bei ruhiger Bewegung nur eingeblendet)
    const startseiteRein = () => {
      if (startseite) return;
      startseite = true;
      if (typeof Szene !== 'undefined') Szene.pausieren(false);
      const sicht = document.querySelector('.screen:not([hidden])');
      if (sicht) { sicht.classList.remove('rein', 'hoch'); void sicht.offsetWidth; sicht.classList.add('rein'); if (!ruhig) sicht.classList.add('hoch'); }
    };
    let jetztT = 0;
    const ueberspringen = () => { if (sprung === null) { sprung = jetztT; leise(); } };
    addEventListener('keydown', ueberspringen, { once: true });
    c.addEventListener('pointerdown', ueberspringen);

    function zugX(laenge, t) {
      const mitte = W / 2 - (typeof UBahn !== 'undefined' ? UBahn.pieceMitte : 0.5) * laenge;
      if (ruhig) return mitte;
      const p = klemm((t - ZUG_VON) / (ZUG_BIS - ZUG_VON), 0, 1);
      const q = 0.3 * p + 0.7 * (0.5 + 4 * Math.pow(p - 0.5, 3));        // rein, in der Mitte langsam, wieder raus
      const von = -laenge - 10, bis = W + 10;
      return q < 0.5 ? von + (mitte - von) * (q / 0.5) : mitte + (bis - mitte) * ((q - 0.5) / 0.5);
    }
    const busX = (t) => (ruhig ? W * 0.12 : MITTE - bus.L / 2 + (BUS_MITTE - t) * BUS_TEMPO);

    // Wie tief steckt der Bohrer? Motoroberkante relativ zur Ruhelage (0 = hängt im Turm, Spitze über der Straße)
    function bohrweg(t) {
      if (t < ANBOHREN) return 0;
      if (t < TAUCHEN) { const p = (t - ANBOHREN) / (TAUCHEN - ANBOHREN); return 28 * p * p; }
      const p = klemm((t - TAUCHEN) / TAUCH_DAUER, 0, 1);
      return 28 + TIEFE * (p < 0.5 ? p * p : p - 0.25) / 0.75 + Math.max(0, t - TAUCHEN - TAUCH_DAUER) * 300;
    }
    const RUHE = 36;                                                     // Motor hängt so weit über der Straße
    const BOHRER_LANG = 9 + 18;                                          // Motor 9, Spirale 18 Pixel

    // Stoßwellen: Wackeln beim Aufprall, Rattern im Takt, kleine Stöße beim Durchbruch in eine neue Schicht
    function wackeln(t) {
      let dx = 0, dy = 0;
      const lt = t - LANDUNG;
      if (lt > 0 && lt < 0.8) { const a = 3.2 * Math.exp(-7 * lt); dy += a * Math.sin(lt * 58); dx += a * .5 * Math.sin(lt * 41 + 1); }
      if (t > DREHEN) {
        const ph = (t - DREHEN - latenz) * takt * Math.PI * 2;
        const st = t < ANBOHREN ? .35 : t < TAUCHEN ? .9 : .6;
        dy += st * Math.sin(ph); dx += st * .45 * Math.sin(ph * .53 + 1.3);
      }
      if (stoss > 0) { dy += stoss * 2.2 * Math.sin(t * 70); dx += stoss * 1.2 * Math.sin(t * 53); }
      return [dx, dy];
    }

    // Teilchen: Brocken und Funken (fliegen und fallen), Staubwolken (wachsen und verblassen)
    function brocken(x, y, farben, n, kraft = 1) {
      for (let k = 0; k < n; k++) {
        const seite = Math.random() < .5 ? -1 : 1;
        teile.push({ x: x + seite * Math.random() * 3, y, vx: seite * (20 + Math.random() * 80) * kraft, vy: -(40 + Math.random() * 110) * kraft,
          farbe: farben[Math.floor(Math.random() * farben.length)], gr: Math.random() < .3 ? 2 : 1, leben: .6 + Math.random() * .5, funke: false });
      }
    }
    function funken(x, y, n) {
      for (let k = 0; k < n; k++) {
        const seite = Math.random() < .5 ? -1 : 1;
        teile.push({ x, y, vx: seite * (40 + Math.random() * 140), vy: -(60 + Math.random() * 140), farbe: Math.random() < .5 ? '#ffe08a' : '#fff6c8', gr: 1, leben: .18 + Math.random() * .2, funke: true });
      }
    }
    function staub(x, y, farbe, n, weit = 1) {
      for (let k = 0; k < n; k++) {
        const seite = Math.random() < .5 ? -1 : 1;
        wolkchen.push({ x: x + seite * Math.random() * 6, y: y - Math.random() * 3, vx: seite * (12 + Math.random() * 50) * weit, vy: -(6 + Math.random() * 18),
          r: 2 + Math.random() * 3, vr: 7 + Math.random() * 9, a: .75, va: .9 + Math.random() * .6, farbe });
      }
    }
    const ERDE_FARBEN = ['#3c4147', '#2e3237', '#5a4a3a', '#8b8378', '#4c5259'];
    const STRASSE_FARBEN = [f.strasse, f.rand, '#4c5259', f.strich];

    // Schichtgrenzen der Erde in Bild-Pixeln unter der Straße
    const grenzeY = (i) => H + (erde.grenzen[i] - erde.OBEN) * K / D;

    function erdeMalen(dx, dy) {
      const oben = Math.round((H - kamera + dy) * D);                   // Oberkante der Erde auf der Leinwand
      if (oben >= c.height) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (!erde) {
        const v = g.createLinearGradient(0, oben, 0, oben + 300 * D);
        v.addColorStop(0, '#5a4a3a'); v.addColorStop(1, '#1a100c');
        g.fillStyle = v; g.fillRect(0, oben, c.width, c.height - oben);
        return;
      }
      const F = K / erde.FEIN, r0 = erde.OBEN * erde.FEIN, hoeheW = erde.bild.height;
      const von = Math.max(r0, r0 + Math.floor(-oben / F)), bis = Math.min(hoeheW, r0 + Math.ceil((c.height - oben) / F));
      if (bis > von) {
        const kachel = erde.WW * K, x0 = Math.round((MITTE + .5 + dx) * D - (erde.MX + .5) * K);
        for (let x = x0 - Math.ceil(x0 / kachel) * kachel; x < c.width; x += kachel)
          g.drawImage(erde.bild, 0, von, erde.bild.width, bis - von, x, oben + (von - r0) * F, kachel, (bis - von) * F);
      }
      // nach unten wird es dunkel, an den Seiten auch: das Licht kommt vom Bohrer
      const v = g.createLinearGradient(0, oben, 0, oben + 330 * D);
      v.addColorStop(0, 'rgba(10,5,3,.05)'); v.addColorStop(.55, 'rgba(10,5,3,.5)'); v.addColorStop(1, 'rgba(10,5,3,.9)');
      g.fillStyle = v; g.fillRect(0, Math.max(0, oben), c.width, c.height - Math.max(0, oben));
      const mx = (MITTE + dx) * D, rand = Math.max(60 * D, mx - 90 * D);
      for (const s of [-1, 1]) {
        const h = g.createLinearGradient(mx + s * 30 * D, 0, mx + s * (30 * D + rand), 0);
        h.addColorStop(0, 'rgba(10,5,3,0)'); h.addColorStop(1, 'rgba(10,5,3,.55)');
        g.fillStyle = h;
        if (s < 0) g.fillRect(0, Math.max(0, oben), mx - 30 * D, c.height); else g.fillRect(mx + 30 * D, Math.max(0, oben), c.width, c.height);
      }
    }

    // Bohrturm samt Motor und Spirale. by = Unterkante der Plattform, tief = wie weit der Motor runter ist
    function bohrturmMalen(t, by, quetsch, tief, dreht) {
      const bx = MITTE;
      const hoeheT = Math.round(turm.HT * quetsch);
      g.drawImage(turm.bild, bx - turm.M, by - hoeheT + 1, turm.B, hoeheT);
      if (Math.floor(t * 2.2) % 2 === 0) {                               // Warnlicht oben
        px(g, '#ffb347', bx - 1, by - hoeheT - 1, 3, 2);
        g.globalAlpha = .35; px(g, '#ffb347', bx - 3, by - hoeheT - 3, 7, 6); g.globalAlpha = 1;
      }
      const hub = dreht ? Math.round(Math.max(0, Math.sin((t - DREHEN - latenz) * takt * Math.PI * 2))) : 0;   // Schlagbohrer
      const mo = by - RUHE + tief - hub;                                // Oberkante Motor
      const spitze = mo + BOHRER_LANG;
      // Loch in der Straße und in der Erde
      if (spitze > by + 1) {
        const lo = by + 1, lu = spitze - 2;
        px(g, '#120c0a', bx - 7, lo, 15, lu - lo);
        px(g, '#3fb7b0', bx - 7, lo, 2, lu - lo); px(g, '#2a1e18', bx + 7, lo, 1, lu - lo);
      }
      // Gestänge vom Kopf bis zum Motor, dreht sich sichtbar
      const ko = by - hoeheT + 11;
      if (mo > ko) {
        px(g, '#9aa3ab', bx - 1, ko, 3, mo - ko); px(g, '#c9d0d6', bx - 1, ko, 1, mo - ko);
        if (dreht) for (let y = ko + (t * 60) % 6; y < mo - 1; y += 6) px(g, '#6f7880', bx - 1, y, 3, 1);
      }
      const wa = dreht ? Math.round(Math.sin(t * 61)) : 0;
      // Motor
      px(g, f.rand, bx - 7 + wa, mo, 15, 9);
      px(g, '#e0543a', bx - 6 + wa, mo + 1, 13, 7);
      px(g, '#ff8f73', bx - 6 + wa, mo + 1, 13, 1); px(g, '#a83a26', bx - 6 + wa, mo + 7, 13, 1);
      for (const vx of [-4, -2, 0, 2]) px(g, '#b8432f', bx + vx + wa, mo + 3, 1, 3);
      px(g, f.rand, bx - 5 + wa, mo + 4); px(g, f.rand, bx + 5 + wa, mo + 4);
      // Spirale mit schrägen Rillen, die beim Drehen nach unten laufen
      const phase = dreht ? Math.floor(t * 26) : 0;
      for (let r = 0; r < 18; r++) {
        const w = 13 - 2 * Math.floor(r / 3), y = mo + 9 + r, links = bx - Math.floor(w / 2) + wa;
        px(g, f.rand, links - 1, y, w + 2, 1);
        for (let k = 0; k < w; k++) {
          const band = ((k + r - phase) % 5 + 5) % 5;
          px(g, k === 0 ? '#b77a1c' : band === 0 ? '#b77a1c' : band === 1 ? '#ffe08a' : '#f5b62d', links + k, y);
        }
      }
      px(g, '#fff6c8', bx + wa, mo + 26);
      return spitze;
    }

    function zeichnen(t, dt) {
      const blende = ruhig ? klemm((t - RUHIG_STEHEN) / RUHIG_BLENDE, 0, 1)
        : sprung !== null ? klemm((t - sprung) / SPRUNG_ENDE, 0, 1) : klemm((t - ENDE_VON) / ENDE, 0, 1);
      const [dx, dy] = ruhig ? [0, 0] : wackeln(t);

      // Kamera folgt dem Bohrer nach unten, weich und immer schneller
      const tief = ruhig ? 0 : bohrweg(t);
      const spitzeVoraus = GY - RUHE + tief + BOHRER_LANG;
      if (t >= TAUCHEN && !ruhig) {
        const ziel = Math.max(0, spitzeVoraus - H * 0.45), alt = kamera;
        kamera += (ziel - kamera) * (1 - Math.exp(-dt * 7));
        kameraV = dt > 0 ? (kamera - alt) / dt : 0;
      }

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = f.himmel[0]; g.fillRect(0, 0, c.width, c.height / 2);   // Ränder beim Wackeln
      g.fillStyle = '#2a2e33'; g.fillRect(0, c.height / 2, c.width, c.height / 2);
      const szene = () => g.setTransform(D, 0, 0, D, Math.round(dx * D), Math.round((dy - kamera) * D));
      szene();
      g.drawImage(himmel, 0, 0);
      for (const w of wolken) {                                           // Wolken ziehen langsam
        g.globalAlpha = w.alpha;
        g.drawImage(w.bild, Math.round(w.x + (ruhig ? 0 : t * w.v)), Math.round(w.y));
      }
      g.globalAlpha = 1;

      const fein = (v) => Math.round(v * D) / D;                          // auf echte Pixel runden, nicht auf Bildpixel
      for (let i = 0; i < titel.length; i++) {                           // BERLIN fällt Buchstabe für Buchstabe rein
        const bu = titel[i], bw = bu.bild.width, bh = bu.bild.height;
        const lokal = ruhig ? 9 : t - TITEL_START - i * TITEL_ABSTAND;
        if (lokal <= 0) continue;
        let y = titelY, sx = 1, sy = 1;
        if (lokal < TITEL_FALL) {                                         // Fall: wird schneller und dabei länger
          const p = lokal / TITEL_FALL;
          y = titelY - (1 - p * p) * (titelY + 8 * s);
          sy = 1 + 0.22 * p; sx = 1 - 0.1 * p;
        } else {                                                          // Aufprall: plattdrücken, nachfedern, dann leicht schweben
          const nach = lokal - TITEL_FALL;
          const feder = Math.exp(-7 * nach) * Math.cos(nach * 19);
          sy = 1 - 0.26 * feder; sx = 1 + 0.16 * feder;
          const schweben = ruhig ? 0 : klemm((nach - TITEL_FEDER) / 0.8, 0, 1);
          y = titelY + Math.sin((t - TITEL_START) * 2.4 - i * 0.75) * s * 0.35 * schweben;
          // Der Bohrturm schlägt auf: die Buchstaben hüpfen, außen etwas später
          const lt = t - LANDUNG - Math.abs(bu.x + 3 * s - MITTE) / W * 0.14;
          if (!ruhig && lt > 0) y -= s * 1.5 * Math.exp(-6 * lt) * Math.abs(Math.sin(lt * 15));
          if (!ruhig && nach < 0.5) {                                     // kleine Wölkchen puffen links und rechts weg
            const a = 1 - nach / 0.5, weit = 2 + nach * 30;
            g.globalAlpha = a * 0.95;
            const unten = titelY + 7 * s - 8, l = wattebausch[i % 3], r = wattebausch[(i + 1) % 3];
            g.drawImage(l, fein(bu.x - weit - l.width * 0.6), fein(unten - nach * 8));
            g.drawImage(r, fein(bu.x + 6 * s + weit - r.width * 0.4), fein(unten - nach * 6));
            g.globalAlpha = 1;
          }
        }
        const x = bu.x + bw * (1 - sx) / 2;
        const oben = y + bh * (1 - sy);
        if (f.glanz) { g.shadowColor = 'rgba(255, 214, 102, .55)'; g.shadowBlur = 5 * s * D * (lokal < TITEL_FALL ? 0.4 : 1); }
        g.drawImage(bu.bild, fein(x), fein(oben), fein(bw * sx), fein(bh * sy));
        g.shadowBlur = 0;
        // Glanz: ein heller Streifen wischt einmal schräg über das ganze Wort
        const gl = ruhig ? -1 : (t - GLANZ_VON) / GLANZ;
        if (gl > 0 && gl < 1) {
          const band = titelX - 14 * s + gl * (41 * s + 28 * s);
          g.save();
          g.beginPath();
          g.moveTo(band, titelY - 4 * s); g.lineTo(band + 3 * s, titelY - 4 * s);
          g.lineTo(band - 3 * s, titelY + 11 * s); g.lineTo(band - 6 * s, titelY + 11 * s);
          g.closePath(); g.clip();
          g.globalAlpha = 0.75 * Math.sin(gl * Math.PI);
          g.drawImage(bu.riss, fein(x), fein(oben));
          g.restore();
          g.globalAlpha = 1;
        }
      }

      g.drawImage(stadt.bild, 0, 0);
      // Fernsehturm: tagsüber blitzt die Sonne auf der Kugel, nachts blinkt das rote Licht oben
      if (nacht) {
        if ((t % 1.3) < .45) { px(g, '#ff3b30', TURM - 1, BASIS - 224, 3, 2); g.globalAlpha = .3; px(g, '#ff3b30', TURM - 3, BASIS - 226, 7, 6); g.globalAlpha = 1; }
      } else if (!ruhig && t > FUNKELN && t < FUNKELN + .5) {
        const p = Math.sin((t - FUNKELN) / .5 * Math.PI), a = Math.round(2 + 7 * p), kx = TURM - 8, ky = KUGEL_Y - 9;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = .9 * p; px(g, '#ffffff', kx - a, ky, 2 * a + 1, 1); px(g, '#ffffff', kx, ky - a, 1, 2 * a + 1);
        g.globalAlpha = .6 * p; px(g, '#fff6c8', kx - 1, ky - 1, 3, 3);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      // nachts leuchten Laternen und Läden
      if (nacht) {
        g.globalCompositeOperation = 'lighter';
        for (const lx of stadt.laternen) {
          const r = g.createRadialGradient(lx + .5, BODEN - 20, 0, lx + .5, BODEN - 20, 16);
          r.addColorStop(0, 'rgba(255,214,130,.35)'); r.addColorStop(1, 'rgba(255,214,130,0)');
          g.fillStyle = r; g.fillRect(lx - 16, BODEN - 36, 33, 40);
        }
        for (const l of stadt.laeden) {
          const flimmern = l.text === 'SPÄTI' && (t % 2.3) > 2.15 ? .3 : 1;
          g.globalAlpha = .22 * flimmern; px(g, l.text === 'SPÄTI' ? '#7dffa8' : '#ffcf3a', l.x - 3, BODEN - 18, l.b + 6, 12);
          g.globalAlpha = .12; px(g, '#ffd27a', l.x, BODEN - 7, l.b, 9);
        }
        g.globalAlpha = .3; px(g, '#4dff8c', stadt.ampelX - 4, BODEN - 21, 9, 10);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }

      if (zugBild) {                                                      // Zug in voller Auflösung auf der Hochbahn
        const laenge = zugBild.width / D;
        const zx = zugX(laenge, t);
        if (zx < W && zx + laenge > 0) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.drawImage(zugBild, Math.round((zx + dx) * D), Math.round((DECK - zugBild.height / D + dy - kamera) * D));
          szene();
        }
      }

      // Tauben: picken, bis der Bohrturm aufschlägt, dann flattern sie weg
      for (const tb of tauben) {
        const flug = ruhig ? -1 : t - LANDUNG - tb.verz;
        const [hell, mittel, dunkel] = f.taube;
        if (flug <= 0) {
          const pickt = !ruhig && ((t + tb.pick) % 1.1) < .25;
          const x = tb.x, y = BODEN + 4;
          px(g, hell, x - 2, y - 3, 5, 2); px(g, mittel, x - 2 * tb.blick, y - 2, 3, 1);
          px(g, dunkel, x + 2 * tb.blick, y - (pickt ? 2 : 4), 2, 2);
          px(g, '#5f8f7a', x + tb.blick, y - 3, 1, 1);
          px(g, '#d06a5a', x - 1, y - 1, 1, 1); px(g, '#d06a5a', x + 1, y - 1, 1, 1);
        } else if (flug < 2) {
          const x = tb.x + tb.flug * tb.vx * flug, y = BODEN + 2 - tb.vy * flug - 40 * flug * flug;
          const oben = Math.floor(flug * 14 + tb.nr) % 2 === 0;
          px(g, hell, x - 2, y, 5, 2); px(g, dunkel, x + 2 * tb.flug, y - 1, 2, 2);
          if (oben) { px(g, mittel, x - 3, y - 2, 2, 2); px(g, mittel, x + 2, y - 2, 2, 2); }
          else { px(g, mittel, x - 4, y + 1, 3, 1); px(g, mittel, x + 2, y + 1, 3, 1); }
        }
      }

      // Bus mit drehenden Rädern und Abgaswölkchen
      const bxBus = busX(t);
      if (bxBus < W && bxBus + bus.L > 0) {
        const by = H - 3 - bus.HB + 1;
        g.drawImage(bus.bild, Math.round(bxBus), by);
        for (const rx of bus.raeder) {
          const mx = Math.round(bxBus) + rx, my = H - 4;
          px(g, '#141414', mx - 3, my - 3, 7, 6); px(g, '#141414', mx - 2, my - 4, 5, 8);
          px(g, '#8a9097', mx - 1, my - 1, 3, 2);
          const w = -(bxBus / 3);
          px(g, '#c9ced4', mx + Math.round(Math.cos(w) * 2), my + Math.round(Math.sin(w) * 2) - 1, 1, 1);
        }
        if (!ruhig && Math.random() < dt * 9) wolkchen.push({ x: bxBus + bus.L + 1, y: H - 6, vx: 25, vy: -8, r: 1.5, vr: 5, a: .5, va: 1.2, farbe: nacht ? '#5a5d78' : '#c9cdd2' });
      }

      // Unter der Straße: die Erde aus dem Schacht
      if (!ruhig && t > LANDUNG - .05) { erdeMalen(dx, dy); szene(); }

      // Bohrturm fällt vom Himmel, schlägt auf, bohrt
      let spitze = null;
      if (!ruhig && t >= BOHRER_VON) {
        const p = klemm((t - BOHRER_VON) / BOHRER_FALL, 0, 1);
        const by = GY - (1 - p * p) * (GY + 110);
        const lt = t - LANDUNG;
        const quetsch = lt > 0 ? 1 - 0.14 * Math.exp(-9 * lt) * Math.cos(lt * 24) : 1 + 0.06 * p;
        // Risse im Asphalt rund ums Loch
        if (t > ANBOHREN && !risse.length) for (let k = 0; k < 7; k++) { const w = (k / 7) * Math.PI * 2 + Math.random() * .4; risse.push({ w, l: 4 + Math.random() * 9 }); }
        for (const r of risse) for (let d = 3; d < r.l; d++) px(g, f.rand, MITTE + Math.cos(r.w) * (d + 6), GY + 1 + Math.sin(r.w) * d * .35, 1, 1);
        spitze = bohrturmMalen(t, Math.round(by), quetsch, tief, t > DREHEN);
      }
      const spitzeImBoden = spitze !== null && spitze > GY - 1;
      if (spitzeImBoden && !ruhig && sprung === null) {
        // Brocken fliegen, je nach Schicht in anderen Farben
        let schicht = 0;
        if (erde) while (schicht < erde.grenzen.length - 1 && spitze > grenzeY(schicht + 1)) schicht++;
        const farben = spitze < H ? STRASSE_FARBEN : erde ? [erde.farben[schicht], '#2a1e18', '#8b8378'] : ERDE_FARBEN;
        if (Math.random() < dt * (t < TAUCHEN ? 70 : 30)) brocken(MITTE, spitze, farben, 1 + (t < TAUCHEN ? 1 : 0));
        if (Math.random() < dt * 40) funken(MITTE + (Math.random() - .5) * 6, spitze, 1);
        if (t < TAUCHEN + .2 && Math.random() < dt * 20) staub(MITTE, GY, nacht ? '#6c6a80' : '#b9b4ab', 1, 1.3);
        if (erde && schicht > durch && schicht > 0 && schicht <= 5) {
          // Durchbruch in die nächste Schicht: kurzer Blitz, Stoß, Brocken
          durch = schicht; blitz = 1; stoss = 1;
          brocken(MITTE, spitze, farben, 14, 1.3); staub(MITTE, spitze, erde.farben[schicht], 5, 1);
          if (mitTon && sprung === null && typeof Schacht !== 'undefined') { const b = Ton.bus(.8); Schacht.klang?.durchbruch(b, schicht); }
        }
      }
      if (t >= LANDUNG && !gelandet && !ruhig) {
        gelandet = true;
        staub(MITTE - 14, GY, nacht ? '#6c6a80' : '#cfc8bb', 7, 1.6); staub(MITTE + 14, GY, nacht ? '#6c6a80' : '#cfc8bb', 7, 1.6);
        brocken(MITTE, GY, STRASSE_FARBEN, 10, .8);
      }

      // Teilchen bewegen und malen
      for (let i = teile.length - 1; i >= 0; i--) {
        const p = teile[i];
        p.leben -= dt; if (p.leben <= 0) { teile.splice(i, 1); continue; }
        p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.funke) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, p.leben * 5); }
        px(g, p.farbe, p.x, p.y, p.gr, p.gr);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      for (let i = wolkchen.length - 1; i >= 0; i--) {
        const w = wolkchen[i];
        w.a -= w.va * dt; if (w.a <= 0) { wolkchen.splice(i, 1); continue; }
        w.x += w.vx * dt; w.y += w.vy * dt; w.r += w.vr * dt; w.vx *= Math.exp(-dt * 2.5);
        g.globalAlpha = Math.min(1, w.a);
        const r = Math.round(w.r);
        for (let y = -r; y <= r; y++) { const b = Math.round(Math.sqrt(r * r - y * y)); px(g, w.farbe, w.x - b, w.y + y, 2 * b + 1, 1); }
      }
      g.globalAlpha = 1;

      // Licht am Bohrer und Tempostriche beim Abtauchen
      if (spitze !== null && spitze > H - 8) {
        g.globalCompositeOperation = 'lighter';
        const fl = t > DREHEN ? .26 + .06 * Math.sin(t * 47) : .15;
        const r = g.createRadialGradient(MITTE + .5, spitze, 0, MITTE + .5, spitze, 44);
        r.addColorStop(0, `rgba(255,176,90,${fl.toFixed(3)})`); r.addColorStop(1, 'rgba(255,176,90,0)');
        g.fillStyle = r; g.fillRect(MITTE - 44, spitze - 44, 89, 88);
        g.globalCompositeOperation = 'source-over';
      }
      if (kameraV > 120) {
        g.globalAlpha = Math.min(.45, (kameraV - 120) / 500); g.fillStyle = '#fff3dc';
        for (let k = 0; k < 14; k++) {
          const x = MITTE + (k % 2 ? 1 : -1) * (12 + (k * 13) % 64), y = kamera + H - ((t * kameraV * 1.5 + k * 67) % (H + 30));
          g.fillRect(x, y, 1, 6 + (k % 3) * 5);
        }
        g.globalAlpha = 1;
      }
      if (blitz > 0) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = `rgba(255,240,210,${(blitz * .28).toFixed(3)})`; g.fillRect(0, 0, c.width, c.height);
        blitz = Math.max(0, blitz - dt * 6);
      }
      stoss = Math.max(0, stoss - dt * 5);
      c.style.opacity = String(1 - blende);
      return blende;
    }

    function bildchen(ms) {
      if (t0 === null) { t0 = ms; letzt = ms; }
      const t = (ms - t0) / 1000, dt = Math.min(.05, (ms - letzt) / 1000);
      letzt = ms; jetztT = t;
      klingen(t);
      const fertig = zeichnen(t, dt);
      if (fertig > 0 || (!ruhig && t >= ENDE_VON)) startseiteRein();
      if (fertig < 1) requestAnimationFrame(bildchen);
      else { c.remove(); removeEventListener('keydown', ueberspringen); leise(); }
    }

    // Erstes Bild sofort. Die Uhr läuft erst, wenn die Seite fertig geladen ist (sonst läuft das Intro
    // womöglich hinter einem Ladebild ab) und der Zug mit Piece bereit ist. Höchstens 2,5 s warten.
    // Die Erde für den Tauchgang wird vorher gebaut, damit es mittendrin nicht ruckelt, und zwar in Portionen.
    const mitErde = !ruhig && typeof Schacht !== 'undefined';
    let los = false;
    const losfahren = () => {
      if (los) return;
      los = true;
      if (mitErde) { try { erde = Schacht.untergrund(nacht); } catch { erde = null; } }
      if (typeof UBahn !== 'undefined') zugBild = UBahn.zug(nacht ? 'nacht' : 'tag');
      requestAnimationFrame(bildchen);
    };
    zeichnen(0, 0);
    const warte = (ms) => new Promise((r) => setTimeout(r, ms));
    const seite = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
    const zugFertig = typeof UBahn !== 'undefined' ? Promise.race([UBahn.laden(), warte(400)]) : Promise.resolve();
    Promise.all([seite, zugFertig, mitErde && Schacht.vorbereiten(nacht)]).then(losfahren, losfahren);
    setTimeout(losfahren, 2500);
  }

  return { start };
})();
