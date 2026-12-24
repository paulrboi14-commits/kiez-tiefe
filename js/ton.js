// Leise Geräusche, alles synthetisch (keine Dateien): Swoosh beim Wechsel, Klick, Plopp auf der Karte,
// Brummen bei falscher Antwort, Ticken und Klingeln vom Wecker. Ein Schalter für alles (auch für den Schacht
// und das Intro). Damit es nicht nervt, klingt jedes Geräusch jedes Mal ein bisschen anders: andere Tonhöhe,
// andere Länge, mal etwas links, mal etwas rechts.
// Töne starten erst nach dem ersten Tippen oder Klicken, so wollen es die Browser.
const Ton = (() => {
  const KEY = 'kiez-tiefe-ton';
  const AC = window.AudioContext || window.webkitAudioContext;
  let an = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
  let ac = null, rausch = null, entsperrt = false;
  const hoerer = [];
  // Manche Browser (Safari) lassen Ton nur direkt im Tipp- oder Klick-Ereignis zu, darum hier gleich wecken
  const frei = () => { entsperrt = true; if (an) kontext(); };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, frei, true);

  const zz = (a, b) => a + Math.random() * (b - a);
  const eins = (liste) => liste[Math.floor(Math.random() * liste.length)];

  function kontext() {
    if (!entsperrt || !AC) return null;
    try { ac = ac || new AC(); if (ac.state === 'suspended') ac.resume()?.catch(() => {}); } catch { return null; }   // ohne catch meldet Firefox beim Verlassen der Seite einen Fehler
    return ac;
  }
  // Darf schon Ton kommen, bevor jemand getippt hat? (Manche Browser erlauben das, wenn man die Seite kennt.)
  function frueh() {
    if (!an || !AC) return false;
    if (navigator.userActivation?.hasBeenActive) entsperrt = true;
    if (!entsperrt) {
      try { const a = new AC(); if (a.state === 'running') { ac = a; entsperrt = true; } else a.close()?.catch(() => {}); } catch { /* kein Ton */ }
    }
    return entsperrt;
  }
  function rauschen(a) {
    if (rausch) return rausch;
    const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (rausch = b);
  }
  // Alles läuft am Ende durch einen gemeinsamen Ausgang: ein sanfter Kompressor hält laute Stellen (Wumms, Fanfare)
  // im Zaum, dazu kommt etwas Raumhall. Der Hall ist ein kurzes, abklingendes Rauschen, ganz ohne Datei.
  let master = null;
  function raum(a, dauer) {
    const n = Math.floor(a.sampleRate * dauer), b = a.createBuffer(2, n, a.sampleRate), weich = a.sampleRate * .01;
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4) * (i < weich ? i / weich : 1);
    }
    return b;
  }
  function ausgang(a) {
    if (master && master.context === a) return master;
    const m = a.createGain(), komp = a.createDynamicsCompressor();
    komp.threshold.value = -14; komp.knee.value = 12; komp.ratio.value = 3.5; komp.attack.value = .004; komp.release.value = .2;
    m.connect(komp); komp.connect(a.destination);
    try {
      const hall = a.createConvolver(), senden = a.createGain(), farbe = a.createBiquadFilter();
      hall.buffer = raum(a, 1.2); senden.gain.value = .18;
      farbe.type = 'lowpass'; farbe.frequency.value = 4500;
      m.connect(senden); senden.connect(farbe); farbe.connect(hall); hall.connect(komp);
    } catch { /* dann eben ohne Hall */ }
    return (master = m);
  }
  // Ein Lautstärke-Regler für ein Geräusch, auf Wunsch etwas nach links (−1) oder rechts (+1)
  function bus(laut = 1, seite = 0) {
    if (!an) return null;
    const a = kontext(); if (!a) return null;
    const g = a.createGain(); g.gain.value = laut;
    const raus = ausgang(a);
    if (seite && a.createStereoPanner) {
      const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, seite));
      g.connect(p); p.connect(raus); g.seite = p.pan;
    } else g.connect(raus);
    return g;
  }
  function knall(b, wann, { f = 1800, q = .8, dauer = .05, laut = .2, typ = 'bandpass' } = {}) {
    if (!b) return;
    const a = b.context, so = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = Math.max(wann ?? a.currentTime, a.currentTime);
    so.buffer = rauschen(a); fl.type = typ; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0008, t + dauer);
    so.connect(fl); fl.connect(g); g.connect(b); so.start(t, Math.random() * .5, dauer + .03);
  }
  function ton(b, wann, f, dauer, laut, typ = 'sine', f2) {
    if (!b) return;
    const a = b.context, o = a.createOscillator(), g = a.createGain(), t = Math.max(wann ?? a.currentTime, a.currentTime);
    o.type = typ; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dauer);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    o.connect(g); g.connect(b); o.start(t); o.stop(t + dauer + .05);
  }
  // Rauschen, dessen Filter von f1 über f2 nach f3 fährt (Luftzug, Stoff, Wind)
  function zug(b, wann, { dauer = .3, f1 = 320, f2 = 2600, f3 = 900, spitze = .5, q = 1.4, laut = .3, typ = 'bandpass' } = {}) {
    if (!b) return;
    const a = b.context, so = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = Math.max(wann ?? a.currentTime, a.currentTime) + .005;
    so.buffer = rauschen(a); fl.type = typ; fl.Q.value = q;
    fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dauer * spitze); fl.frequency.exponentialRampToValueAtTime(f3, t + dauer);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + dauer * spitze * .8); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    so.connect(fl); fl.connect(g); g.connect(b); so.start(t, Math.random() * .4, dauer + .05);
  }

  // Swoosh beim Wechsel: jedes Mal andere Länge, Höhe und Richtung, wandert von einer Seite zur anderen
  function swoosh(laut = .5) {
    const b = bus(laut, .01); if (!b) return;
    const dauer = zz(.22, .42), t = b.context.currentTime;
    zug(b, null, { dauer, f1: zz(240, 480), f2: zz(1600, 3400), f3: zz(600, 1300), spitze: zz(.35, .6), q: zz(.9, 1.9), laut: zz(.22, .34), typ: Math.random() < .3 ? 'lowpass' : 'bandpass' });
    if (b.seite) { const s = Math.random() < .5 ? -1 : 1; b.seite.setValueAtTime(-.45 * s, t); b.seite.linearRampToValueAtTime(.45 * s, t + dauer); }
  }
  // Drei Arten Klick, nie zweimal dieselbe hintereinander
  const KLICKS = [
    (b) => { ton(b, null, zz(1350, 1750), .045, .12, 'triangle'); knall(b, null, { f: zz(3800, 4800), q: 2, dauer: .02, laut: .05 }); },
    (b) => { ton(b, null, zz(720, 940), .06, .15, 'sine', zz(480, 600)); knall(b, null, { f: zz(2200, 2800), q: 1.5, dauer: .015, laut: .05 }); },
    (b) => { knall(b, null, { f: zz(3000, 5200), q: 3, dauer: .03, laut: .13 }); ton(b, null, zz(1900, 2500), .03, .05, 'sine'); },
  ];
  let letzterKlick = -1;
  function klick() {
    const b = bus(.4, zz(-.2, .2)); if (!b) return;
    let i; do i = Math.floor(Math.random() * KLICKS.length); while (i === letzterKlick);
    letzterKlick = i; KLICKS[i](b);
  }
  function plopp() {
    const b = bus(.5, zz(-.25, .25)); if (!b) return;
    ton(b, null, zz(330, 480), zz(.1, .16), .3, 'sine', zz(780, 1080));
    if (Math.random() < .35) ton(b, b.context.currentTime + zz(.05, .08), zz(900, 1200), .07, .08, 'sine', zz(1300, 1600));
  }
  function falsch() {
    const b = bus(.5); if (!b) return;
    const f = zz(195, 230), t = b.context.currentTime;
    ton(b, null, f, .12, .18, 'triangle', f * .8); ton(b, t + zz(.12, .15), f * .8, .18, .18, 'triangle', f * .56);
  }
  // Wecker: tick und tack im Wechsel wie eine echte Uhr
  let tack = false;
  function tick() {
    const b = bus(.6, tack ? .15 : -.15); if (!b) return;
    tack = !tack;
    knall(b, null, { f: (tack ? 3600 : 2700) * zz(.95, 1.05), q: 3, dauer: .03, laut: .35 });
    ton(b, null, tack ? 2400 : 1800, .025, .05, 'square');
  }
  // Weckerklingeln: zwei Glöckchen schnell abwechselnd, jedes Mal ein etwas anderes Paar
  function klingel(dauer = .7) {
    const b = bus(.45); if (!b) return;
    const [hoch, tief] = eins([[1568, 1319], [1480, 1245], [1661, 1397], [1760, 1480]]);
    const t = b.context.currentTime + .01, schritt = zz(.05, .06);
    for (let x = 0; x < dauer; x += schritt) {
      const f = (x / schritt) % 2 < 1 ? hoch : tief, l = zz(.07, .1);
      ton(b, t + x, f, .09, l, 'triangle'); ton(b, t + x, f * 2.01, .05, l * .28, 'sine');
    }
  }
  const raste = () => { const b = bus(.3); knall(b, null, { f: zz(4400, 6000), q: 4, dauer: .015, laut: .22 }); };
  // Punkte zählen hoch: leises Tickern, das beim Zählen höher wird
  const zaehl = (x = 0) => { const b = bus(.28, zz(-.15, .15)); ton(b, null, (700 + 900 * x) * zz(.98, 1.02), .035, .05, 'triangle'); };
  // Stempel: dumpfer Schlag mit etwas Papier
  function stempel() {
    const b = bus(.6); if (!b) return;
    ton(b, null, zz(120, 140), .24, .5, 'sine', 50);
    knall(b, null, { f: zz(900, 1300), q: .7, dauer: .09, laut: .25, typ: 'lowpass' });
    knall(b, null, { f: 3500, q: .8, dauer: .05, laut: .06 });
  }
  // Kleine Fanfare am Ende, eine von mehreren Melodien
  const FANFAREN = [
    [[523, 0], [659, .09], [784, .18], [1047, .27]],
    [[392, 0], [523, .07], [659, .14], [784, .21], [1047, .32]],
    [[587, 0], [740, .1], [880, .2], [1175, .3], [880, .42], [1175, .5]],
    [[523, 0], [784, .08], [659, .16], [1047, .26], [1319, .36]],
  ];
  // Jede Note mit leisem Oberton, die letzte klingt länger und bekommt einen Akkord und ein Glitzern obendrauf
  function fanfare() {
    const b = bus(.5); if (!b) return;
    const t = b.context.currentTime + .02, melodie = eins(FANFAREN);
    melodie.forEach(([f, w], i) => {
      const letzte = i === melodie.length - 1, d = letzte ? .75 : .32;
      ton(b, t + w, f, d, .11, 'triangle');
      ton(b, t + w, f * 2, d * .5, .025, 'sine');
      if (letzte) {
        [.5, .63, .75].forEach((k) => ton(b, t + w + .01, f * k, .9, .05, 'sine'));
        [3, 4, 5].forEach((k, j) => ton(b, t + w + .08 + j * .06, f * k * zz(.995, 1.005), .25, .02, 'sine'));
      }
    });
  }

  function setzen(wert) {
    an = wert;
    try { localStorage.setItem(KEY, an ? '1' : '0'); } catch { /* ohne Speicher */ }
    for (const f of hoerer) f(an);
  }

  return {
    an: () => an, umschalten: () => setzen(!an), beiAenderung: (f) => hoerer.push(f),
    kontext, frueh, rauschen, bus, knall, ton, zug, zz, eins,
    swoosh, klick, plopp, falsch, tick, klingel, raste, fanfare, zaehl, stempel,
  };
})();
