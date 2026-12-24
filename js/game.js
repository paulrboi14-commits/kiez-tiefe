// Wissenschacht (früher Kiez-Tiefe): Ausgaben, Runden, Punkte, Erklärungen.
// Braucht texte.js (alle Texte), match.js (Antworten prüfen), map.js (Karte), szene.js (Hintergrund).

const NENNE_SEKUNDEN = 25;
const KARTE_SEKUNDEN = { rang: 20, kreis: 25, fluss_malen: 30, ortsteil_malen: 30 };   // Bezirk- und Mal-Runden laufen auch auf Zeit
const ZWISCHEN_MS = 1500;                                          // so lange steht „Frage 3/7“ zwischen den Fragen
const SPEICHER = 'kiez-tiefe-ergebnisse';
const fmt = (n) => (n || 0).toLocaleString('de-DE');   // || 0: nie „-0“ anzeigen
const ohneHtml = (s) => String(s).replace(/<[^>]*>/g, '');
const km1 = (x) => x.toFixed(1).replace('.', ',');
const $ = (id) => document.getElementById(id);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const warte = (ms) => new Promise((r) => setTimeout(r, ruhig ? 0 : ms));

// Wartet ms, oder bis man tippt, klickt oder eine Taste drückt
function warteOderTippen(ms) {
  if (ruhig) return Promise.resolve();
  return new Promise((fertig) => {
    const aus = () => { clearTimeout(uhr); removeEventListener('pointerdown', los); removeEventListener('keydown', los); fertig(); };
    const los = (e) => { if (!e.repeat) aus(); };
    const uhr = setTimeout(aus, ms);
    addEventListener('pointerdown', los);
    addEventListener('keydown', los);
  });
}

// Zeitbalken (Nenne-, Bezirk- und Mal-Runden): läuft in `sekunden` leer, dann fertig()
function starteTimer(wrap, sekunden, fertig) {
  const bar = wrap.querySelector('.timer-bar'), zahl = wrap.querySelector('.timer-zahl');
  wrap.classList.remove('knapp', 'aus');
  bar.style.transition = 'none';
  bar.style.transform = 'scaleX(1)';
  bar.getBoundingClientRect();
  // Mit „weniger Bewegung“ läuft keine Animation: Dann springt der Balken jede Sekunde ein Stück weiter (siehe tick)
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!ruhig) {
    bar.style.transition = `transform ${sekunden}s linear, background .3s`;
    bar.style.transform = 'scaleX(0)';
  }
  const ende = Date.now() + sekunden * 1000;
  clearInterval(timer);
  let zuletzt = null;
  const tick = () => {
    const rest = Math.max(0, Math.ceil((ende - Date.now()) / 1000));
    zahl.textContent = rest;
    if (ruhig) bar.style.transform = `scaleX(${rest / sekunden})`;
    wrap.classList.toggle('knapp', rest <= 5);
    if (rest !== zuletzt && zuletzt !== null) {
      if (rest === 5) Ton.klingel(.7);
      else if (rest > 0 && rest < 5) Ton.tick();
      else if (rest === 0) Ton.klingel(1.1);
    }
    zuletzt = rest;
    if (rest <= 0) { stoppeTimer(); fertig(); }
  };
  tick();
  timer = setInterval(tick, 200);
}

// „Ohne Zeitdruck spielen“ auf der Startseite: für alle, die länger lesen, tippen oder zielen
const OHNE_ZEIT = 'kiez-tiefe-ohne-zeit';
const ohneZeit = () => $('ohne-zeit').checked;

// Hält alle Zeitbalken an der aktuellen Stelle an
function stoppeTimer() {
  clearInterval(timer);
  timer = null;
  for (const w of document.querySelectorAll('.timer.knapp')) w.classList.add('aus');
  for (const bar of document.querySelectorAll('.timer-bar')) {
    const stand = getComputedStyle(bar).transform;
    bar.style.transition = 'none';
    if (stand && stand !== 'none') bar.style.transform = stand;
  }
}

const D = {};                         // alle geladenen Daten
let ausgabe = null, runden = [], aktuell = 0, ergebnisse = [], timer = null, karteBereit = false;

// ---------- Ausgaben und Speicher ----------

// Runde 1 ist der Einstieg mit den besten Fragen und kommt immer zuerst. Danach geht es mit Runde 2, 3 … weiter.
const ersteRunde = () => D.AUSGABEN.ausgaben[0];

function gespeichert() {
  try { return JSON.parse(localStorage.getItem(SPEICHER) || '{}'); } catch { return {}; }
}

function speichern(nr, eintrag) {
  try {
    const alle = gespeichert();
    if (!alle[nr] || alle[nr].gesamt < eintrag.gesamt) alle[nr] = eintrag;
    localStorage.setItem(SPEICHER, JSON.stringify(alle));
  } catch { /* privates Fenster: dann eben ohne Speichern */ }
}


// ---------- Punkte ----------

const stufeNachAnteil = (anzahl, max) => D.R.stufen.find((s) => anzahl / max >= s.min);
const stufeNachGrenzen = (wert, grenzen, absteigend) => {
  const i = grenzen.findIndex((g) => (absteigend ? wert >= g : wert < g));
  return D.R.stufen[i === -1 ? D.R.stufen.length - 1 : i];
};
const kmStufe = (km) => stufeNachGrenzen(km, D.R.km_stufen, false);
const haStufe = (ha) => stufeNachGrenzen(ha, D.R.ha_stufen, true);

// Karten-Punkte -> passender Stufenname
function stufenName(punkte) {
  const s = [...D.R.stufen].sort((a, b) => a.punkte - b.punkte);
  return (s.filter((x) => punkte >= x.punkte).pop() || s[0]).name;
}

// Wer auf der Karte etwas tippt oder malt, bekommt mindestens 5 Punkte (Paul: „sollte wenigstens so 5 Punkte geben“)
const MIN_KARTE = 5;
const punktePunkt = (km) => Math.max(MIN_KARTE, Math.round(100 * Math.exp(-km / 2)));     // Ort finden
// Ortsteil/See antippen: das richtige Stück gibt 100, daneben höchstens 55 und weniger, je weiter weg
const punkteFlaeche = (km) => (km === 0 ? 100 : Math.max(MIN_KARTE, Math.round(55 * Math.exp(-km / 1.5))));
// Ortsteil-Grenze malen: Maßstab wächst mit der Fläche, damit Köpenick nicht schwerer ist als Kreuzberg.
// 50 m gehen aufs Messen. Grob an der richtigen Stelle, Form daneben: um 65. Gleich großer Kreis
// an der richtigen Stelle: um 80. 95+ nur fast nachgezeichnet.
const punkteUmriss = (km, km2) => Math.max(MIN_KARTE, Math.round(100 * Math.exp(-((Math.max(0, km - 0.05) / (0.3 * Math.sqrt(km2))) ** 1.5))));
const punkteLinie = (km) => Math.max(MIN_KARTE, Math.round(100 * Math.exp(-km / 1.2)));   // Mauer: strenger
// gemalte Linie: Mittelwert-Abstand. Sauber nachgemalt (~1 km) gibt um 80, 95+ nur bei unter 0,4 km
const punkteMalen = (km) => Math.max(MIN_KARTE, Math.round(100 * Math.exp(-((km / 3) ** 1.5))));
// Bezirk-Ranking: Punkte nach Abstand zur richtigen Zahl, nicht nach Platz. Platz 1 gibt 85, nicht 100:
// Ein Klick auf den naheliegenden Bezirk soll nicht mehr bringen als ein seltener Name (Paul, 22.12.).
// Döner: Mitte 85, Friedrichshain-Kreuzberg 61. Kein U-Bahnhof: Spandau 71, Mitte 5. Gleiche Zahl, gleiche Punkte.
const RANG_MAX = 85;
const punkteRang = (n, beste, schlechteste) => Math.max(MIN_KARTE,
  Math.round(RANG_MAX * (1 - Math.abs(n - beste) / (Math.abs(schlechteste - beste) || 1))));

function quelle(keys) {
  const link = (s) => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.titel)}</a> (${esc(s.lizenz)})`;
  return `${t('quelle')}: ${[keys].flat().map((k) => link(D.R.quellen[k])).join(' · ')}`;
}

// ---------- Antwortlisten ----------

// Automatische Kurzformen: "Großer Müggelsee" -> "Müggelsee", "Landwehrkanal mit Flutgraben" -> "Landwehrkanal",
// "Freie Universität (Thielplatz)" -> "Freie Universität", "Kochstraße/Checkpoint Charlie" -> beide Teile
function kurzformen(label) {
  const formen = new Set();
  const ohneKlammer = label.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  formen.add(ohneKlammer);
  formen.add(ohneKlammer.replace(/\s+mit\s+.*$/, ''));
  formen.add(ohneKlammer.replace(/^(Großer|Große|Kleiner|Kleine|Alter|Alte)\s+/, ''));
  for (const teil of label.split('/')) formen.add(teil.trim());
  const klammer = label.match(/\((.*?)\)/);
  if (klammer) formen.add(klammer[1]);
  return [...formen].map(Match.normalize).filter((k) => k.length > 3);
}

// eintraege: [{label, count, ...}] -> Map + Slang-Liste
function antwortListe(eintraege, art) {
  const antworten = new Map();
  for (const e of eintraege) {
    const key = Match.normalize(e.label);
    const alt = antworten.get(key);
    if (alt) alt.count += e.count; else antworten.set(key, { ...e });
  }
  const slang = { ...(D.R.slang[art] || {}) };
  for (const [key, a] of antworten) {
    for (const k of kurzformen(a.label)) {
      if (antworten.has(k)) continue;
      const vorher = slang[k] && antworten.get(slang[k]);
      if (!vorher || vorher.count < a.count) slang[k] = key;
    }
  }
  // Teilnamen wie „Osloer“ für Osloer Straße, nur bei Orten (bei Vornamen wäre „Ann“ sonst Anna)
  let teile = null;
  if (TEILNAMEN.includes(art)) {
    teile = new Map();
    for (const [key, a] of antworten) {
      for (const k of Match.teilnamen(a.label)) {
        if (antworten.has(k) || slang[k]) continue;
        const liste = teile.get(k) || [];
        if (!liste.includes(key)) liste.push(key);
        teile.set(k, liste);
      }
    }
  }
  return { antworten, slang, teile };
}

const TEILNAMEN = ['ubahn', 'ortsteil', 'badesee', 'gewaesser'];

const rangliste = (antworten) => [...antworten.values()].sort((a, b) => b.count - a.count);

// Endstationen einer Linie. Die U6 fährt wegen Bauarbeiten gerade nur bis Kurt-Schumacher-Platz
// (gesperrt bis voraussichtlich 2027, siehe DATA.md): Dann zählen beide Enden im Norden.
function endenVon(l) {
  const enden = [l.halte[0][0], l.halte.at(-1)[0]];
  if (l.gesperrt) enden.push(l.halte.findLast((h) => !l.gesperrt.includes(h[0]))[0]);
  return enden;
}

function endstationen() {
  const namen = new Map();
  for (const [ref, l] of Object.entries(D.UB.linien)) {
    for (const name of endenVon(l)) {
      const e = namen.get(name) || { label: name, linien: [], km: D.BF.get(name)?.km ?? 0 };
      e.linien.push(ref);
      namen.set(name, e);
    }
  }
  return [...namen.values()];
}

const undListe = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a.at(-1)}`);

// ---------- Runden bauen ----------

const NENNE = ['name', 'baum', 'ortsteil', 'badesee', 'gewaesser', 'ubahn', 'endstation'];

function baueRunde(spec) {
  if (spec.ersatz && ['clubs', 'doener'].includes(spec.daten) && !D.OSM) spec = spec.ersatz;
  const r = { spec, art: spec.art, typ: spec.art === 'schaetzen' ? 'schaetzen' : NENNE.includes(spec.art) ? 'nenne' : 'karte' };
  if (r.typ === 'schaetzen') return baueSchaetzen(r);
  if (r.typ === 'karte') return baueKarte(r);

  let eintraege;
  switch (spec.art) {
    case 'name':
      r.text = t(spec.g ? `f_name_${spec.g}` : 'f_name', { b: spec.b });
      r.hint = t('h_name');
      eintraege = Object.entries(D.NAMES.names)
        .filter(([n]) => n.startsWith(spec.b))
        .map(([n, g]) => ({ label: n, count: Object.entries(g).filter(([k]) => !spec.g || k === spec.g).reduce((s, [, v]) => s + v[0], 0) }))
        .filter((e) => e.count > 0);
      r.messung = 'anzahl';
      break;
    case 'baum':
      r.text = t('f_baum'); r.hint = t('h_baum');
      eintraege = Object.entries(D.BAEUME.gattung).map(([label, count]) => ({ label, count }));
      r.messung = 'anzahl';
      break;
    case 'ortsteil':
      r.text = spec.bezirk ? t('f_ortsteil_bezirk', { bezirk: spec.bezirk }) : t('f_ortsteil');
      r.hint = t('h_ortsteil');
      eintraege = D.ORT.features.filter((f) => !spec.bezirk || f.properties.bezirk === spec.bezirk)
        .map((f) => ({ label: f.properties.name, count: f.properties.km }));
      r.messung = 'km';
      break;
    case 'badesee': {
      r.text = t('f_badesee'); r.hint = t('h_badesee');
      const c = {};
      for (const b of D.BADE) c[b.gewaesser] = (c[b.gewaesser] || 0) + 1;
      eintraege = Object.entries(c).map(([label, count]) => ({ label, count }));
      r.messung = 'anzahl';
      break;
    }
    case 'gewaesser': {
      const typ = { S: 'See', F: 'Fluss' }[spec.typ];
      r.text = t(spec.typ ? `f_gewaesser_${spec.typ}` : 'f_gewaesser'); r.hint = t('h_gewaesser');
      // Was als See zählt und was als Fluss, entscheidet scripts/prepare_extra.py. Nur „Gosener Kanal mit Seddinsee“ ist beides.
      const passt = (g) => !typ || g.art.startsWith(typ) || /kanal mit .*see$/i.test(g.name);
      eintraege = D.GEWN.filter(passt).map((g) => ({ label: g.name, count: g.ha }));
      r.messung = 'ha';
      break;
    }
    case 'ubahn': {
      const l = D.UB.linien[spec.linie];
      r.text = t('f_ubahn', { linie: spec.linie }); r.hint = t('h_ubahn');
      r.linie = l;
      eintraege = l.halte.map(([name]) => {
        const b = D.BF.get(name);
        const ende = endenVon(l).includes(name);
        // U1 und U3 teilen sich zwischen Nollendorfplatz und Warschauer Straße das Gleis: dort ist kein echtes Umsteigen
        const umsteigen = b.linien.some((x) => x !== spec.linie && !(GLEICHES_GLEIS[spec.linie] || []).includes(x));
        return { label: name, count: b.km, linien: b.linien, ende, umsteigen };
      });
      r.messung = 'bahnhof';
      // Maßstab der Linie: der weiteste Bahnhof, der weder Endstation noch Umsteigebahnhof ist
      r.weitester = Math.max(...eintraege.filter((e) => !e.ende && !e.umsteigen).map((e) => e.count));
      break;
    }
    case 'endstation':
      r.text = t('f_endstation'); r.hint = t('h_endstation');
      eintraege = endstationen().map((e) => ({ ...e, count: e.km }));
      r.messung = 'weite';
      r.weitester = Math.max(...eintraege.map((e) => e.count));
      break;
  }
  Object.assign(r, antwortListe(eintraege, spec.art === 'endstation' ? 'ubahn' : spec.art));
  r.liste = rangliste(r.antworten);
  r.max = r.liste[0].count;
  return r;
}

const GLEICHES_GLEIS = { U1: ['U3'], U3: ['U1'] };

const FLUSS_TEILE = { Spree: ['Spree', 'Müggelspree', 'Großer Müggelsee'] };

function baueKarte(r) {
  const s = r.spec;
  switch (s.art) {
    case 'mauer': r.text = t('f_mauer'); r.hinweis = t('h_mauer'); break;
    case 'markt':
      r.ziel = D.WM.find((m) => m.name === s.name);
      r.hinweis = t('h_punkt');
      r.text = t('f_markt', { name: D.R.maerkte[s.name] || s.name });
      break;
    case 'badestelle':
      r.ziel = D.BADE.find((b) => b.name === s.name);
      r.hinweis = t('h_punkt');
      r.text = t('f_badestelle', { name: s.name.replace(', Strandbad', '') });
      break;
    case 'ortsteil_finden':
      r.flaeche = D.ORT.features.find((f) => f.properties.name === s.name);
      r.text = t('f_ortsteil_finden', { name: s.name });
      r.hinweis = t('h_tippen');
      r.ohneNamen = true;
      break;
    case 'ortsteil_malen':
      // Leere Karte: nur Berlin und das Wasser zur Orientierung, keine Grenzen
      r.flaeche = D.ORT.features.find((f) => f.properties.name === s.name);
      r.text = t('f_ortsteil_malen', { name: s.name });
      r.hinweis = t('h_ortsteil_malen');
      r.leer = true;
      r.malen = true;
      break;
    case 'see_finden':
      r.flaechen = D.GEW.features.filter((f) => f.properties.name === s.name);
      r.text = t('f_see_finden', { name: s.name });
      r.hinweis = t('h_tippen_see');
      break;
    case 'bahnhof_finden':
      r.ziel = D.BF.get(s.name);
      r.hinweis = t('h_punkt');
      r.text = t('f_bahnhof_finden', { name: s.name });
      break;
    case 'fluss_malen':
      // Die Spree fließt durch den Müggelsee: Seen auf dem Weg zählen mit
      r.flaechen = D.GEW.features.filter((f) => (FLUSS_TEILE[s.name] || [s.name]).includes(f.properties.name));
      r.form = { type: 'MultiPolygon', coordinates: r.flaechen.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)) };
      r.text = t('f_fluss_malen', { name: s.name });
      r.hinweis = t('h_linie');
      r.malen = true;
      break;
    case 'kreis':
      r.text = t(`f_kreis.${s.daten}`);
      r.hinweis = t('h_kreis');
      r.malen = true;
      break;
    case 'rang':
      r.text = t(`f_rang.${s.daten}${s.richtung === 'min' ? '_min' : ''}`);
      r.hinweis = t('h_rang');
      r.mitListe = true;
      break;
  }
  return r;
}

// Zahlen pro Bezirk für die Rang-Runden
function proBezirk(daten) {
  const leer = () => Object.fromEntries(D.BEZIRKE.features.map((f) => [f.properties.name, 0]));
  const zaehle = (liste, feld) => { const z = leer(); for (const x of liste) if (x[feld] in z) z[x[feld]]++; return z; };
  switch (daten) {
    case 'baeume': return D.BAEUME.bezirk;
    case 'clubs': return D.OSM.clubs;
    case 'doener': return D.OSM.doener;
    case 'badestellen': return zaehle(D.BADE, 'bezirk');
    case 'weihnachtsmaerkte': return zaehle(D.WM, 'bezirk_laut_karte');
    case 'bahnhoefe': return zaehle(D.UB.bahnhoefe, 'bezirk');
    case 'tram': return zaehle(D.TRAM.halte, 'bezirk');
  }
  return leer();
}

// Dieselben Daten für die Auflösung auf der Karte: jeder Eintrag als Punkt, Bäume als vier Stufen pro Bezirk
function aufDerKarte(daten, bezirk) {
  const zahlen = proBezirk(daten);
  const kopf = `<i class="flaeche${daten === 'baeume' ? ' nur-rand' : ''}"></i><b>${esc(bezirk)}</b>: ${fmt(zahlen[bezirk])}`;
  const mitPunkten = (punkte) => ({ punkte, zeilen: [kopf, `<i></i>${t(`auf_karte.${daten}`)}`] });
  const orte = (liste) => liste.map((x) => [x.lon, x.lat]);
  switch (daten) {
    case 'clubs': case 'doener': return mitPunkten(D.OSM.punkte[daten]);
    case 'badestellen': return mitPunkten(orte(D.BADE));
    case 'weihnachtsmaerkte': return mitPunkten(orte(D.WM));
    case 'bahnhoefe': return { ...mitPunkten(orte(D.UB.bahnhoefe)), linien: D.UB.linien };
  }
  const alle = Object.values(zahlen), min = Math.min(...alle), max = Math.max(...alle);
  const stufe = (n) => Math.min(4, 1 + Math.floor((4 * (n - min)) / (max - min)));
  const farben = `<svg width="60" height="12" aria-hidden="true">${[1, 2, 3, 4].map((k) => `<rect class="k-s${k}" x="${k * 15 - 14.5}" y=".5" width="14" height="11"/>`).join('')}</svg>`;
  return { stufen: Object.fromEntries(Object.entries(zahlen).map(([b, n]) => [b, stufe(n)])), zeilen: [kopf, t(`auf_karte.${daten}`).replace('{farben}', farben)] };
}

// ---------- Bildschirme und Übergänge ----------

let sichtbar = null;
async function zeige(id) {
  const alt = sichtbar && $(sichtbar);
  if (alt && sichtbar !== id) {
    alt.classList.add('raus');
    await warte(230);
    alt.classList.remove('raus');
    alt.hidden = true;
  }
  for (const s of document.querySelectorAll('.screen')) if (s.id !== id) s.hidden = true;
  const neu = $(id);
  if (alt && sichtbar !== id) Ton.swoosh(id === 'screen-zwischen' ? .3 : .45);
  neu.hidden = false;
  document.body.classList.remove('laedt');   // beim ersten Mal verschwindet das Ladebild
  neu.classList.remove('rein'); void neu.offsetWidth; neu.classList.add('rein');
  sichtbar = id;
  window.scrollTo({ top: 0, behavior: ruhig ? 'auto' : 'smooth' });
}

// Stand oben in jeder Frage: "Frage 3/7 · 140 P."
function tiefe() {
  // solange der Schacht noch bohrt, zählt die letzte Antwort noch nicht (sonst verrät die Zeile die Punkte)
  const gesamt = (Schacht.laeuft() ? ergebnisse.slice(0, -1) : ergebnisse).reduce((sum, r) => sum + r.punkte, 0);
  const text = runden.length ? t('stand', { nr: Math.min(aktuell + 1, runden.length), von: runden.length, punkte: fmt(gesamt) }) : '';
  for (const el of document.querySelectorAll('.stand')) el.textContent = text;
}

// ---------- Ablauf ----------

function starteAusgabe(a) {
  ausgabe = a;
  runden = a.runden.map(baueRunde);
  ergebnisse = [];
  aktuell = 0;
  const v = vergleichFuer(a.nr);
  Schacht.neueRunde({
    rekord: gespeichert()[a.nr]?.gesamt || 0,
    freund: v ? { name: andererName(v), punkte: v.punkte.reduce((x, y) => x + y, 0) } : null,
  });
  spieleRunde();
}

async function spieleRunde() {
  const r = runden[aktuell];
  // kurzes Zwischenbild: "Runde 3/7 · Karten-Runde"
  $('zw-nr').textContent = t('runde', { nr: aktuell + 1, von: runden.length });
  $('zw-art').textContent = t({ nenne: 'nenne_runde', karte: 'karten_runde', schaetzen: 'schaetzen_runde' }[r.typ]);
  $('screen-zwischen').style.setProperty('--zw-dauer', `${ZWISCHEN_MS}ms`);
  document.body.classList.add('zwischenbild');
  await zeige('screen-zwischen');
  tiefe();
  await warteOderTippen(ZWISCHEN_MS);
  document.body.classList.remove('zwischenbild');
  if (runden[aktuell] !== r) return;   // inzwischen wurde über einen Link eine andere Runde geöffnet
  Skizzen.setze(r.spec);
  if (r.typ === 'nenne') spieleNenne(r); else if (r.typ === 'schaetzen') spieleSchaetzen(r); else spieleKarte(r);
}

// ----- Nenne-Runde -----

async function spieleNenne(r) {
  $('q-nenne').innerHTML = ohneTrennung(r.text);
  $('hint').innerHTML = r.hint;
  $('b-nenne').innerHTML = bewertetNach(r);
  $('answer').value = '';
  $('feedback').textContent = '';
  await zeige('screen-nenne');
  $('answer').focus();

  // Läuft die Zeit ab, zählt, was schon eindeutig im Feld steht: die Korrektur nach dem ersten Enter
  // oder ein Name, der genau so in der Liste steht (nur Enter vergessen). Tippfehler zählen nicht.
  $('timer-wrap').hidden = ohneZeit();
  if (!ohneZeit()) starteTimer($('timer-wrap'), NENNE_SEKUNDEN, () => {
    const v = r.vorschlag, eingabe = $('answer').value.trim();
    if (v && eingabe === v.h.label) return beendeNenne(r, v.h, v.eingabe);
    const h = eingabe && (!r.spec.b || eingabe[0].toUpperCase() === r.spec.b)
      ? Match.find(eingabe, r.antworten, r.slang, r.teile, { streng: r.spec.art === 'name' }) : null;
    if (h && !h.mehrdeutig && (h.via === 'exakt' || h.via === 'slang')) beendeNenne(r, h, eingabe);
    else beendeNenne(r, null, '');
  });
}

// Korrektur vor dem Abgeben: Ist die Eingabe nicht exakt ein Name aus der Liste („theodurus“),
// steht nach dem ersten Enter der erkannte Name im Feld („Theodoros“). Erst das zweite Enter gibt ab.
// Exakte Treffer gehen sofort durch. Nichts davon passiert beim Tippen, die Liste bleibt geheim.
function antwortGeben(e) {
  e.preventDefault();
  const r = runden[aktuell];
  const feld = $('answer');
  const eingabe = feld.value.trim();
  if (!eingabe || r.fertig) return;
  const v = r.vorschlag;
  r.vorschlag = null;
  if (v && eingabe === v.h.label) return beendeNenne(r, v.h, v.eingabe);
  if (r.spec.b && eingabe[0].toUpperCase() !== r.spec.b) return falsch(t('falscher_buchstabe', { b: r.spec.b }));
  const treffer = Match.find(eingabe, r.antworten, r.slang, r.teile, { streng: r.spec.art === 'name' });
  // Ein echtes Gewässer, nur hier nicht gesucht: An der Spree gibt es keine offizielle Badestelle, der Müggelsee ist kein Fluss.
  // Das kommt vor jeder Korrektur, sonst macht das Spiel aus dem Müggelsee die Müggelspree.
  const statt = { badesee: 'keine_badestelle', gewaesser: `kein_${r.spec.typ}` }[r.spec.art];
  if (statt && (!treffer || treffer.via === 'tippfehler')) {
    D.GEW_LISTE = D.GEW_LISTE || antwortListe(D.GEWN.map((g) => ({ label: g.name, count: g.ha })), 'gewaesser');
    const gew = Match.find(eingabe, D.GEW_LISTE.antworten, D.GEW_LISTE.slang);
    if (gew && gew.via !== 'tippfehler') return falsch(t(statt, { name: gew.label }));
  }
  if (treffer && treffer.mehrdeutig) return falsch(t('mehrdeutig'));
  if (treffer && treffer.via !== 'exakt' && treffer.label !== eingabe) {
    r.vorschlag = { h: treffer, eingabe };
    feld.value = treffer.label;
    feld.setSelectionRange(feld.value.length, feld.value.length);
    Ton.plopp();
    $('feedback').innerHTML = `<span class="vorschlag">${t('vorschlag', { name: treffer.label })}</span>`;
    return;
  }
  if (!treffer) return falsch(t('nicht_gefunden', { eingabe }));
  beendeNenne(r, treffer, eingabe);
}

function falsch(text) {
  Ton.falsch();
  $('feedback').innerHTML = text;
  const f = $('answer-form');
  f.classList.remove('wackeln'); void f.offsetWidth; f.classList.add('wackeln');
  $('answer').select();
}

function nenneStufe(r, h) {
  if (r.messung === 'km') return kmStufe(h.count);
  if (r.messung === 'ha') return haStufe(h.count);
  const nachWeite = () => {
    const anteil = h.count / r.weitester;
    return D.R.stufen[anteil >= 0.97 ? 5 : anteil >= 0.85 ? 4 : anteil >= 0.65 ? 3 : 2];
  };
  if (r.messung === 'bahnhof') {
    if (h.umsteigen) return D.R.stufen[0];
    if (h.ende) return D.R.stufen[1];
    // Fair pro Linie: Bei der U8 ist 9,5 km schon ganz draußen, bei der U3 erst 13,5 km
    return nachWeite();
  }
  // Endstationen: Die weiteste (Hönow) gibt 100. Mit festen km-Stufen kam keine über 85.
  if (r.messung === 'weite') return h.count / r.weitester < 0.4 ? D.R.stufen[1] : nachWeite();
  // Seltenste Namen (nur zweimal vergeben, weniger zeigen die Daten nicht) geben immer 85:
  // Bei kleinen Buchstaben-Listen wie T reichte der Anteil sonst nur für 60.
  const stufe = stufeNachAnteil(h.count, r.max), mitPunkten = (p) => D.R.stufen.find((s) => s.punkte === p) || stufe;
  if (r.art === 'name' && h.count === r.liste.at(-1).count) return mitPunkten(85);
  // Bäume: 100 nur für Gattungen mit unter 10 Bäumen in der ganzen Stadt. Nach Anteil gab es sie schon für
  // jede unter 300, also für 59 von 89 (sogar für die Tanne).
  if (r.art === 'baum' && stufe.punkte === 100 && h.count >= 10) return mitPunkten(85);
  // Badeseen: Gut die Hälfte hat genau eine Badestelle, das ist die beste Antwort. Nach Anteil brachte sie nur 30.
  if (r.art === 'badesee' && h.count === r.liste.at(-1).count) return mitPunkten(60);
  return stufe;
}

// Zeigt erst nach dem Abschicken, was aus der Eingabe geworden ist: "pberg → Prenzlauer Berg".
// Kein Vorschlag beim Tippen: Der würde verraten, welche Namen in der Liste stehen.
function korrektur(eingabe, h) {
  if (!h || h.via === 'exakt') return '';
  return `<span class="korrektur"><s>${esc(eingabe)}</s> → <b>${esc(h.label)}</b></span>`;
}

// Woher die Punkte kommen: Datensatz pro Fragen-Art (Bezirks-Ranking: je nach gezählten Daten)
const RANG_QUELLE = { baeume: 'baeume', clubs: 'osm', doener: 'osm', badestellen: 'badestellen', weihnachtsmaerkte: 'weihnachtsmaerkte', bahnhoefe: 'ubahn' };
const HERAUSGEBER = { 'gdi.berlin.de': 'Geoportal Berlin' };
const quelleVon = (r) => (r.typ === 'schaetzen' ? r.quelle : QUELLE[r.art] && r.art !== 'rang' ? QUELLE[r.art] : RANG_QUELLE[r.spec.daten]);

// „Bewertet nach: Datensatz, daten.berlin.de“ steht schon unter der Frage, nicht erst in der Auflösung
function bewertetNach(r) {
  const s = D.R.quellen[quelleVon(r)];
  if (!s) return '';
  let wo = '';
  if (!/OpenStreetMap/.test(s.titel)) {
    try { const host = new URL(s.url).hostname.replace(/^www\./, ''); wo = HERAUSGEBER[host] || host; } catch { /* ohne Herkunft */ }
  }
  // gut sichtbar als kleines Daten-Schild, damit bei jeder Frage klar ist, woher die Punkte kommen
  return `${DATEN_SYMBOL}<span>${t('bewertet_nach')} <a href="${s.url}" target="_blank" rel="noopener">${esc(s.titel)}</a>${wo ? ` · <b>${esc(wo)}</b>` : ''}</span>`;
}
const DATEN_SYMBOL = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><ellipse cx="8" cy="3.5" rx="5.5" ry="2"/><path d="M2.5 3.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2"/></svg>';

const QUELLE = { name: 'vornamen', baum: 'baeume', ortsteil: 'ortsteile', badesee: 'badestellen', gewaesser: 'gewaesser', ubahn: 'ubahn', endstation: 'ubahn',
  mauer: 'mauer', markt: 'weihnachtsmaerkte', badestelle: 'badestellen', ortsteil_finden: 'ortsteile', ortsteil_malen: 'ortsteile', see_finden: 'gewaesser', bahnhof_finden: 'ubahn', fluss_malen: 'gewaesser' };

function beendeNenne(r, h, eingabe) {
  if (r.fertig) return;
  r.fertig = true;
  stoppeTimer();
  r.treffer = h;
  const stufe = h ? nenneStufe(r, h) : null;
  const punkte = stufe ? stufe.punkte : 0;
  ergebnisse.push({ punkte });

  let kopf = t('zeit_um');
  if (h) {
    if (r.messung === 'km' || r.messung === 'weite') kopf = t('treffer_km', { km: km1(h.count) });
    else if (r.messung === 'ha') kopf = t('treffer_ha', { ha: fmt(h.count) });
    else if (r.messung === 'bahnhof') {
      const info = h.umsteigen ? t('umsteigen', { linien: h.linien.join(', ') })
        : h.ende ? t('endstation_von', { linien: h.linien[0] }) : t('km_draussen', { km: km1(h.count) });
      kopf = info; // schon fertiges HTML (km fett), nicht noch einmal escapen
    } else {
      const platz = r.liste.findIndex((a) => a.label === h.label) + 1;
      kopf = t('treffer_anzahl', { zahl: fmt(h.count), einheit: t(`${h.count === 1 ? 'einheit1' : 'einheit'}.${r.art}`), platz, von: r.liste.length });
    }
  }
  zeigeErklaerung({ punkte, antwort: h?.label, stufe: stufe ? stufe.name : t('keine_punkte'), korrektur: korrektur(eingabe, h), kopf, ...nenneErklaerung(r), quelle: QUELLE[r.art] });
}

function nenneErklaerung(r) {
  // Beide Enden der Liste, dazu die eigene Antwort und die direkt darunter, jede Zeile mit ihren Punkten.
  // So sieht man, wo man liegt und welches Ende die meisten Punkte bringt (Paul, 22.12.).
  const balken = (liste, einheit = '') => {
    const zeile = (a, i) => ({ label: a.label, platz: i + 1, wert: a.count, text: `${fmt(a.count)}${einheit}`, p: nenneStufe(r, a).punkte, hl: a.label === r.treffer?.label });
    const n = liste.length, eigen = liste.findIndex((a) => a.label === r.treffer?.label);
    const wahl = n <= 8 ? [...liste.keys()] : [0, 1, 2, n - 1, ...(eigen >= 0 ? [eigen, eigen + 1] : [n - 2])];
    const zeilen = [];
    let vorher = -1;
    for (const i of [...new Set(wahl)].filter((i) => i < n).sort((a, b) => a - b)) {
      if (i > vorher + 1) zeilen.push({ luecke: true });
      zeilen.push(zeile(liste[i], i));
      vorher = i;
    }
    return zeilen;
  };
  const tipps = (liste) => [...liste].sort(() => Math.random() - 0.5).slice(0, 3).map((a) => a.label).join(', ');
  // Zusatzzeile mit seltenen Beispielen, ohne die eigene Antwort; leer wenn es keine gibt
  const x = (key, liste) => {
    const rest = liste.filter((a) => a.label !== r.treffer?.label);
    return rest.length ? t(key, { tipps: tipps(rest) }) : '';
  };
  const l = r.liste;
  switch (r.art) {
    case 'baum':
      return { text: t('e_baum', { gesamt: fmt(D.BAEUME.total) }), balken: balken(l), extra: x('x_baum', l.filter((a) => a.count < 300)) };
    case 'name':
      return { text: t('e_name', { b: r.spec.b, anzahl: l.length }), balken: balken(l), extra: x('x_name', l.filter((a) => a.count / r.max < 0.05)) };
    case 'ortsteil':
      return { text: r.spec.bezirk ? t('e_ortsteil_bezirk', { bezirk: r.spec.bezirk, anzahl: l.length }) : t('e_ortsteil', { anzahl: l.length, fern: l[0].label }), balken: balken(l, ' km') };
    case 'badesee': {
      const ohne = Object.entries(proBezirk('badestellen')).filter(([, n]) => n === 0).map(([b]) => b);
      return { text: t('e_badesee', { anzahl: D.BADE.length, ohne: ohne.join(', ') }), balken: balken(l) };
    }
    case 'gewaesser':
      return { text: t('e_gewaesser', { anzahl: fmt(D.GEWN.length) }), balken: balken(l, ' ha'), extra: x('x_gewaesser', l.filter((a) => a.count < 0.3)) };
    case 'ubahn': {
      // Die besten Antworten: weit draußen, aber weder Endstation noch Umsteigebahnhof
      const h = r.linie.halte;
      const gut = l.filter((a) => !a.ende && !a.umsteigen).sort((a, b) => b.count - a.count);
      const zeilen = balken(gut, ' km');
      // Umsteigebahnhof oder Endstation als Antwort: steht nicht in der Liste, kommt mit Grund unten dran
      const e = r.treffer;
      if (e && (e.umsteigen || e.ende)) zeilen.push({ luecke: true }, { label: e.label, wert: e.count, text: t(e.umsteigen ? 'falle_umsteigen' : 'falle_ende'), p: nenneStufe(r, e).punkte, hl: true });
      return { text: t('e_ubahn', { linie: r.spec.linie, anzahl: h.length, von: h[0][0], bis: h.at(-1)[0] }), balken: zeilen };
    }
    case 'endstation':
      return { text: t('e_endstation', { anzahl: l.length }), balken: balken(l, ' km'), extra: x('x_ubahn', l.slice(5)) };
  }
  return {};
}

// ----- Schätz-Runde (Regler) -----

// Jede Frage holt ihren echten Wert aus den geladenen Daten
const SCHAETZ = {
  baeume: () => ({ wert: D.BAEUME.total, min: 10000, max: 2000000, log: true, quelle: 'baeume' }),
  linden: () => ({ wert: D.BAEUME.gattung.Linde, min: 1000, max: 1000000, log: true, quelle: 'baeume' }),
  mueggelsee: () => {
    const ha = D.GEWN.find((g) => g.name === 'Großer Müggelsee').ha;
    return { wert: Math.round(ha / 0.714), min: 10, max: 10000, log: true, quelle: 'gewaesser', werte: { ha: fmt(Math.round(ha)) } };
  },
  u7: () => {
    const h = D.UB.linien.U7.halte;
    return { wert: h.length, min: 5, max: 80, log: false, quelle: 'ubahn', werte: { von: h[0][0], bis: h.at(-1)[0] } };
  },
  maerkte: () => ({ wert: D.WM.length, min: 5, max: 300, log: true, quelle: 'weihnachtsmaerkte' }),
  badestellen: () => ({ wert: D.BADE.length, min: 1, max: 200, log: true, quelle: 'badestellen' }),
  ortsteile: () => ({ wert: D.ORT.features.length, min: 12, max: 300, log: true, quelle: 'ortsteile', werte: { n: D.ORT.features.length } }),
};

function baueSchaetzen(r) {
  Object.assign(r, SCHAETZ[r.spec.was]());
  r.text = t(`f_schaetzen.${r.spec.was}`);
  r.einheit = t(`einheit_schaetzen.${r.spec.was}`);
  return r;
}

// Reglerstellung 0…1000 <-> Wert (bei großen Spannen logarithmisch)
const reglerWert = (r, pos) => (r.log ? r.min * (r.max / r.min) ** (pos / 1000) : r.min + ((r.max - r.min) * pos) / 1000);
const reglerPos = (r, wert) => (r.log ? (1000 * Math.log(wert / r.min)) / Math.log(r.max / r.min) : (1000 * (wert - r.min)) / (r.max - r.min));
function rund(v) {
  if (v < 100) return Math.round(v);
  const stelle = 10 ** (Math.floor(Math.log10(v)) - 1);
  return Math.round(v / stelle) * stelle;
}
// Faktor 2 daneben = 50 Punkte, Faktor 4 = 0, bis 3 % daneben = 100
function punkteSchaetzen(tipp, wert) {
  const f = Math.abs(Math.log(tipp / wert));
  if (f < 0.03) return 100;
  return Math.max(0, Math.round(100 * (1 - f / Math.log(4))));
}

function schaetzenAnzeigen(r) {
  const tipp = rund(reglerWert(r, +$('s-regler').value));
  $('s-wert').innerHTML = `${fmt(tipp)} <small>${esc(r.einheit)}</small>`;
  $('s-regler').setAttribute('aria-valuetext', `${fmt(tipp)} ${r.einheit}`);
  $('s-regler').style.setProperty('--stand', `${$('s-regler').value / 10}%`);
  return tipp;
}

async function spieleSchaetzen(r) {
  $('q-schaetzen').innerHTML = r.text;
  $('s-hinweis').innerHTML = t('s_hinweis');
  $('b-schaetzen').innerHTML = bewertetNach(r);
  $('s-min').textContent = fmt(r.min);
  $('s-max').textContent = fmt(r.max);
  $('s-regler').value = 500;
  $('s-regler').disabled = false;
  $('s-echt').hidden = true;
  $('schaetzen-aufloesung').hidden = true;
  $('s-ok').textContent = t('festlegen');
  schaetzenAnzeigen(r);
  await zeige('screen-schaetzen');
  $('s-regler').focus({ preventScroll: true });
}

function schaetzenFertig() {
  const r = runden[aktuell];
  if (!r || r.typ !== 'schaetzen') return;
  if (r.fertig) return weiter();
  r.fertig = true;
  const tipp = schaetzenAnzeigen(r);
  const punkte = punkteSchaetzen(tipp, r.wert);
  ergebnisse.push({ punkte });
  $('s-regler').disabled = true;

  const echt = $('s-echt');
  echt.style.setProperty('--pos', Math.min(1, Math.max(0, reglerPos(r, r.wert) / 1000)));
  echt.querySelector('b').textContent = fmt(r.wert);
  echt.hidden = false;

  const werte = { echt: `${fmt(r.wert)} ${r.einheit}`, tipp: fmt(tipp) };
  erklaerungFuellen({
    punkte, stufe: stufenName(punkte), quelle: r.quelle,
    kopf: t(punkte === 100 ? 's_genau' : 's_kopf', werte),
    text: t(`e_schaetzen.${r.spec.was}`, r.werte || {}),
    fakt: t('fakt_schaetzen', werte),
    balken: [{ label: t('dein_tipp'), wert: tipp, text: fmt(tipp), hl: true }, { label: t('richtig'), wert: r.wert, text: fmt(r.wert) }],
  });
  const ziel = $('schaetzen-aufloesung');
  ziel.appendChild($('erklaerung'));
  ziel.hidden = false;
  ziel.classList.remove('rein'); void ziel.offsetWidth; ziel.classList.add('rein');
  $('s-ok').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  aufdecken(punkte, true);
  tiefe();
  $('s-ok').focus({ preventScroll: true });
}

// ----- Karten-Runde -----

let tipp = null, wartend = null;
const KARTE_MIN = 220;   // Pixel, darunter lässt sich Berlin mit dem Finger kaum noch treffen

// Die Karte endet genau über der Knopfleiste. Sonst liegt der Süden Berlins (Treptow-Köpenick!)
// unter „Bestätigen“, und Wischen auf der Karte scrollt die Seite nicht. Gibt zurück, wie viele Pixel fehlen.
function karteHoehe() {
  const m = $('map'), leiste = document.querySelector('#screen-karte .knopf-leiste');
  const oben = m.getBoundingClientRect().top + scrollY;
  const platz = Math.round(innerHeight - oben - leiste.offsetHeight - 4);
  m.style.height = `${Math.min(600, Math.max(KARTE_MIN, platz))}px`;
  return KARTE_MIN - platz;
}
addEventListener('resize', () => {
  if (sichtbar !== 'screen-karte' || wartend || !karteBereit) return;
  karteHoehe();
  GameMap.einpassen();
});

async function spieleKarte(r) {
  $('q-karte').innerHTML = ohneTrennung(r.text);
  $('karte-aufloesung').hidden = true;
  $('karten-legende').hidden = true;
  $('karte-hinweis').innerHTML = r.hinweis || '';
  $('b-karte').innerHTML = bewertetNach(r);
  $('confirm').disabled = true;
  $('confirm').textContent = t('bestaetigen');
  $('bezirk-wahl').hidden = !r.mitListe;
  $('alt-bezirk').value = '';
  $('alt-bezirk').disabled = false;
  tipp = null;
  wartend = null;
  const sekunden = ohneZeit() ? 0 : KARTE_SEKUNDEN[r.art];
  $('karte-timer').hidden = !sekunden;
  await zeige('screen-karte');
  // Auf sehr kleinen Handys rutscht die Kopfzeile aus dem Bild, bis ganz Berlin über dem Knopf liegt
  const fehlt = karteHoehe();
  if (fehlt > 0) window.scrollTo({ top: fehlt, behavior: ruhig ? 'auto' : 'smooth' });
  if (!karteBereit) { GameMap.init('map', D.ORT, D.GEW, D.BEZIRKE); karteBereit = true; }
  // Beim Fluss-Malen darf man die Lösung nicht sehen; die leere Karte zeigt keine Grenzen
  $('map').classList.toggle('ohne-wasser', r.art === 'fluss_malen');
  $('map').classList.toggle('leer', !!r.leer);
  if (r.malen) {
    GameMap.reset(null, false);
    GameMap.zeichnen((punkte) => { r.zeichnung = punkte; tipp = punkte[0]; $('confirm').disabled = false; Ton.plopp(); });
  } else {
    GameMap.reset((latlng) => { tipp = latlng; $('confirm').disabled = false; Ton.plopp(); }, !r.ohneNamen, r.art === 'rang');
  }
  if (sekunden) starteTimer($('karte-timer'), sekunden, zeitUmKarte);
}

// Zeit abgelaufen: Was schon gewählt oder gemalt ist, zählt. Sonst 0 Punkte, die Lösung gibt es trotzdem.
function zeitUmKarte() {
  if (wartend) return;
  GameMap.strichAbschliessen();
  runden[aktuell].zeitUm = true;
  bestaetigen();
}

function ohneTipp(r) {
  if (r.malen) GameMap.zeigeZeichnungLoesung();
  if (r.art === 'ortsteil_malen') {
    GameMap.showArea(r.flaeche, r.flaeche.properties.name, GameMap.flaechenMitte(r.flaeche.geometry));
    return { punkte: 0, stufe: t('daneben'), kopf: t('zeit_um'), ...ortsteilLoesung(r.flaeche) };
  }
  if (r.art === 'fluss_malen') {
    GameMap.showArea({ type: 'FeatureCollection', features: r.flaechen }, r.spec.name);
    return { punkte: 0, stufe: t('daneben'), kopf: t('zeit_um'), text: t(`e_fluss_malen.${r.spec.name}`) || '' };
  }
  return { ...rangRunde(r), punkte: 0, kopf: t('zeit_um') };
}

function rangRunde(r) {
  const zahlen = proBezirk(r.spec.daten);
  const absteigend = Object.entries(zahlen).sort((a, b) => b[1] - a[1]);
  const reihe = r.spec.richtung === 'min' ? [...absteigend].reverse() : absteigend;
  const gewaehlt = tipp ? GameMap.bezirkAt(tipp) : null;
  const n = zahlen[gewaehlt];
  const beste = reihe[0][1], schlechteste = reihe.at(-1)[1];
  // Platz wie bei Sportergebnissen: Bezirke mit gleicher Zahl teilen sich den Platz
  const platz = n === undefined ? -1 : reihe.findIndex(([, m]) => m === n);
  const punkte = platz === -1 ? 0 : punkteRang(n, beste, schlechteste);
  const bild = aufDerKarte(r.spec.daten, reihe[0][0]);
  GameMap.showBezirk(reihe[0][0], { ...bild, tipp });
  $('karten-legende').innerHTML = bild.zeilen.map((z) => `<li>${z}</li>`).join('');
  $('karten-legende').hidden = false;
  return {
    punkte,
    antwort: gewaehlt,
    stufe: platz === 0 ? t('volltreffer') : platz > 0 ? t('platz', { platz: platz + 1 }) : t('daneben'),
    kopf: gewaehlt ? t('rang_gewaehlt', { platz: platz + 1, von: reihe.length }) : t('rang_keiner'),
    text: t(`e_rang.${r.spec.daten}`, { erster: absteigend[0][0], letzter: undListe(absteigend.filter(([, m]) => m === absteigend.at(-1)[1]).map(([b]) => b)), tram: fmt(proBezirk('tram')[absteigend.at(-1)[0]]) }),
    balken: absteigend.map(([b, m]) => ({ label: b, wert: m, text: fmt(m), p: punkteRang(m, beste, schlechteste), hl: b === gewaehlt })),
    quelle: RANG_QUELLE[r.spec.daten],
  };
}

function punktRunde(ziel, label, text) {
  const km = GameMap.distanceKm(tipp, { lat: ziel.lat, lng: ziel.lon });
  GameMap.showPoint(ziel.lat, ziel.lon, label);
  const punkte = punktePunkt(km);
  return { punkte, stufe: stufenName(punkte), kopf: km < 0.25 ? t('drin') : t('daneben_km', { km: km1(km) }), text };
}

// Ortsteil oder See antippen: richtiges Stück = volle Punkte, sonst zählt der Abstand zum Rand
function flaechenRunde(features, label) {
  const form = flaechenForm(features);
  const km = GameMap.distanceToArea(tipp, form);
  GameMap.showArea({ type: 'FeatureCollection', features }, label, GameMap.flaechenMitte(form));
  const punkte = punkteFlaeche(km);
  return { punkte, stufe: stufenName(punkte), kopf: km === 0 ? t('drin') : t('daneben_km', { km: km1(km) }) };
}

function flaechenForm(features) {
  if (features.length === 1) return features[0].geometry;
  return { type: 'MultiPolygon', coordinates: features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)) };
}

// Auflösung zu einem Ortsteil: alle Haltestellen auf der Karte, dazu ein Satz, was davon hier liegt
function ortsteilLoesung(f) {
  GameMap.showHalte(D.UB.bahnhoefe, D.TRAM.halte);
  $('karten-legende').innerHTML = `<li><i class="halt-u"></i>${t('auf_karte.bahnhoefe')} <i class="halt-tram"></i>${t('auf_karte.tram')}</li>`;
  $('karten-legende').hidden = false;
  return {
    text: `${t('e_ortsteil_finden', { name: f.properties.name, bezirk: f.properties.bezirk, km: km1(f.properties.km) })} ${halteImOrtsteil(f)}`,
    quelle: ['ortsteile', 'ubahn'],
  };
}

// Wie viele U-Bahnhöfe und Tram-Haltestellen im Ortsteil liegen und ob das für seine Seite der Mauer typisch ist
function halteImOrtsteil(f) {
  const darin = (liste) => liste.filter((h) => h.ortsteil === f.properties.name);
  const u = darin(D.UB.bahnhoefe), tram = darin(D.TRAM.halte), alle = [...u, ...tram];
  if (!alle.length) return t('halte.nichts');
  const wort = (art, n) => TEXTE[SPRACHE].halte[art][Math.min(n, 2)].replace('{n}', fmt(n));
  const satz = t(u.length && tram.length ? 'halte.beides' : 'halte.nur_eins', { u: wort('u', u.length), tram: wort('tram', tram.length) });
  const west = alle.filter((h) => h.seite === 'West').length > alle.length / 2;
  const typisch = west ? (tram.length ? 'west_tram' : 'west') : (tram.length ? 'ost' : '');
  return typisch ? `${satz} ${t(`halte.${typisch}`)}` : satz;
}

// Ein Satz mehr zum gesuchten U-Bahnhof: Rand des Netzes, viele Linien, nah an der Mauer (dann kommt sie
// mit auf die Karte) oder auf welcher Seite er liegt
function bahnhofDazu(b) {
  const alle = D.UB.bahnhoefe, lon = alle.map((x) => x.lon), wie = (test) => ({ n: alle.filter(test).length, von: alle.length });
  if (b.lon === Math.min(...lon)) return { satz: t('bahnhof.west'), quelle: 'ubahn' };
  if (b.lon === Math.max(...lon)) return { satz: t('bahnhof.ost'), quelle: 'ubahn' };
  if (b.linien.length > 2) return { satz: t('bahnhof.linien', wie((x) => x.linien.length > 2)), quelle: 'ubahn' };
  const quelle = ['ubahn', 'mauer'], km = GameMap.distanceToLines({ lat: b.lat, lng: b.lon }, D.MAUER.geometry.coordinates);
  if (km < 1) return { satz: t('bahnhof.mauer_m', { n: Math.round(km * 100) * 10 }), quelle, mauer: true };
  if (km < 2) return { satz: t('bahnhof.mauer_km', { n: km1(km) }), quelle, mauer: true };
  return { satz: t(b.seite === 'West' ? 'bahnhof.seite_west' : 'bahnhof.seite_ost', wie((x) => x.seite === b.seite)), quelle };
}

// 1. Klick: Lösung und Erklärung auf der Karten-Seite. 2. Klick: weiter.
function bestaetigen() {
  if (wartend) return weiter();
  const r = runden[aktuell];
  if (!tipp && !r.zeitUm) return;
  stoppeTimer();
  $('map').classList.remove('leer', 'ohne-wasser');
  let e;
  if (!tipp) e = ohneTipp(r);
  else switch (r.art) {
    case 'mauer': {
      const km = GameMap.distanceToLines(tipp, D.MAUER.geometry.coordinates);
      GameMap.showLines(D.MAUER);
      const punkte = punkteLinie(km);
      e = { punkte, stufe: stufenName(punkte), kopf: km < 0.1 ? t('mauer_genau') : t('mauer_daneben', { m: fmt(Math.round(km * 1000)) }), text: t('e_mauer') };
      break;
    }
    case 'markt': {
      const m = r.ziel;
      const [best, n] = Object.entries(proBezirk('weihnachtsmaerkte')).sort((a, b) => b[1] - a[1])[0];
      let text = t('e_markt', { anzahl: D.WM.length, bezirk: best, n, von: m.von, bis: m.bis ? t('e_markt_bis', { bis: m.bis }) : '' });
      if (m.bezirk_laut_daten !== m.bezirk_laut_karte) text += t('e_markt_fehler', { daten: m.bezirk_laut_daten, karte: m.bezirk_laut_karte });
      e = punktRunde(m, D.R.maerkte[m.name] || m.name, text);
      break;
    }
    case 'badestelle': {
      const b = r.ziel;
      e = punktRunde(b, b.name, t('e_badestelle', { name: b.name, gewaesser: b.gewaesser, bezirk: b.bezirk, anzahl: D.BADE.length }));
      break;
    }
    case 'bahnhof_finden': {
      const b = r.ziel, dazu = bahnhofDazu(b);
      GameMap.showUbahn(D.UB.linien, b.linien);
      if (dazu.mauer) GameMap.showLines(D.MAUER);
      e = punktRunde(b, b.name, `${t(b.linien.length > 1 ? 'e_bahnhof_finden' : 'e_bahnhof_finden_1', { linien: undListe(b.linien), bezirk: b.bezirk })} ${dazu.satz}`);
      e.quelle = dazu.quelle;
      break;
    }
    case 'ortsteil_finden': {
      const f = r.flaeche;
      e = { ...flaechenRunde([f], f.properties.name), ...ortsteilLoesung(f) };
      break;
    }
    case 'ortsteil_malen': {
      const f = r.flaeche;
      GameMap.zeigeZeichnungLoesung();
      const { km } = GameMap.umrissAbstand(r.zeichnung, f.geometry);
      GameMap.showArea(f, f.properties.name, GameMap.flaechenMitte(f.geometry));
      const punkte = punkteUmriss(km, GameMap.flaechenMitte(f.geometry).km2);
      e = { punkte, stufe: stufenName(punkte), kopf: t('umriss_daneben', { km: km1(km) }), ...ortsteilLoesung(f) };
      break;
    }
    case 'see_finden': {
      const ha = D.GEWN.find((g) => g.name === r.spec.name)?.ha || 0;
      e = { ...flaechenRunde(r.flaechen, r.spec.name),
        text: t('e_see_finden', { name: r.spec.name, ha: fmt(Math.round(ha)), felder: fmt(Math.round(ha / 0.714)), anzahl: D.GEWN.length, platz: 1 + D.GEWN.filter((g) => g.ha > ha).length }) };
      break;
    }
    case 'rang': e = rangRunde(r); break;
    case 'fluss_malen': {
      GameMap.zeigeZeichnungLoesung();
      const { km } = GameMap.linienAbstand(r.zeichnung, r.form);
      GameMap.showArea({ type: 'FeatureCollection', features: r.flaechen }, r.spec.name);
      const punkte = punkteMalen(km);
      e = { punkte, stufe: stufenName(punkte), kopf: t('linie_daneben', { km: km1(km) }), text: t(`e_fluss_malen.${r.spec.name}`) || '' };
      break;
    }
    case 'kreis': {
      GameMap.zeigeZeichnungLoesung();
      tipp = GameMap.mitte(r.zeichnung);
      e = rangRunde(r);
      break;
    }
  }
  if (r.zeitUm && tipp) e.kopf = `${t('zeit_um')} ${e.kopf}`;
  ergebnisse.push({ punkte: e.punkte });
  wartend = true;
  $('confirm').disabled = false;
  $('alt-bezirk').disabled = true;
  $('bezirk-wahl').hidden = true;
  // Auflösung bleibt auf derselben Seite: Erklärung erscheint unter der Karte
  erklaerungFuellen({ quelle: QUELLE[r.art], ...e });
  const ziel = $('karte-aufloesung');
  ziel.appendChild($('erklaerung'));
  ziel.hidden = false;
  ziel.classList.remove('rein'); void ziel.offsetWidth; ziel.classList.add('rein');
  $('confirm').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  aufdecken(e.punkte, true);
  tiefe();
  $('confirm').focus({ preventScroll: true });
}

// ----- Erklärungskarte -----

// Das wichtigste Ergebnis einer Frage in einem Satz, für „Das wusstest du noch nicht“ am Ende der Runde
function faktAus({ text, balken, fakt }) {
  let s = ohneHtml(fakt ? `${fakt} ${text || ''}` : text || '').trim();
  const b = !fakt && balken && balken[0];
  if (b && !s.includes(b.label)) s += s.endsWith(':') ? ` ${esc(b.label)} (${esc(b.text.trim())}).` : ` ${t('fakt_platz1', { label: b.label, wert: b.text.trim() })}`;
  return s;
}

function erklaerungFuellen({ punkte, antwort = '', korrektur = '', kopf, text, balken, extra, quelle: q, fakt }) {
  if (runden[aktuell]) runden[aktuell].fakt = faktAus({ text, balken, fakt });
  $('i-points').textContent = `+${punkte}`;
  $('i-antwort').textContent = antwort ? `„${antwort}“` : '';   // die eigene Antwort steht oben neben den Punkten
  $('i-tier').textContent = '';                 // Titel gibt es erst am Ende
  $('i-fix').innerHTML = korrektur;
  $('i-head').innerHTML = kopf;
  $('i-text').innerHTML = text || '';
  const max = balken && balken.length ? Math.max(...balken.filter((b) => !b.luecke).map((b) => b.wert), 1) : 1;
  // Rechte Spalte: so viele Punkte hätte die Antwort gebracht (nicht bei der Schätzfrage)
  const mitPunkten = (balken || []).some((b) => b.p !== undefined);
  $('i-bars').classList.toggle('punkte', mitPunkten);
  $('i-bars').innerHTML = (mitPunkten ? `<li class="kopf" aria-hidden="true"><span></span><span></span><span></span><em>${t('spalte_punkte')}</em></li>` : '')
    + (balken || []).map((b, i) => (b.luecke ? '<li class="luecke" aria-hidden="true">…</li>'
      : `<li class="${b.hl ? 'hl' : ''}" style="--i:${i}"><span>${b.platz ? `<small>${b.platz}.</small> ` : ''}${esc(b.label)}</span><i style="--w:${(b.wert / max) * 100}%"></i><b>${esc(b.text)}</b>${b.p !== undefined ? `<em>${b.p}<span class="sr"> ${t('spalte_punkte')}</span></em>` : ''}</li>`)).join('');
  $('i-extra').innerHTML = extra || '';
  $('i-source').innerHTML = quelle(q);
}

async function zeigeErklaerung(e) {
  erklaerungFuellen(e);
  $('screen-insight').insertBefore($('erklaerung'), $('i-knoepfe'));
  $('next').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  aufdecken(e.punkte, false);
  await zeige('screen-insight');
  tiefe();
  $('next').focus();
}

// Auf dem Handy steht der Schacht unter der Erklärung. Darüber schiebt er sie unter den Bildrand, und nach
// Karten- und Schätzfragen sieht man nur die Punkte. Auf langen Handys passt nach Nenne-Fragen beides ins Bild.
const SCHMAL = matchMedia('(max-width: 759px)'), KURZ = matchMedia('(max-height: 760px)');
function schachtPlatz(unterDerFrage) {
  const unten = SCHMAL.matches && (unterDerFrage || KURZ.matches);
  if (unten) $('i-text').after(Schacht.box); else $('erklaerung').prepend(Schacht.box);
  return unten;
}

// Nach jeder Antwort bohrt erst der Schacht (Trommelwirbel), dann kommen Punkte und Erklärung.
// Tippen auf den Schacht oder Weiter springt sofort zum Ergebnis.
let aufdeckLauf = 0;
function aufdecken(punkte, scrollen) {
  const lauf = ++aufdeckLauf, inhalt = $('erklaerung').querySelector('.erkl-inhalt');
  const unten = schachtPlatz(scrollen);
  inhalt.classList.remove('auf');
  if (!ruhig) inhalt.classList.add('wartet');
  if (scrollen) setTimeout(() => (unten ? $('i-text') : Schacht.box).scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'nearest' }), 350);
  Schacht.bohren(punkte, aktuell).then(() => {
    if (lauf !== aufdeckLauf) return;
    inhalt.classList.remove('wartet');
    void inhalt.offsetWidth;
    inhalt.classList.add('auf');
    tiefe();
    if (scrollen) setTimeout(() => inhalt.querySelector('.score').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'nearest' }), 60);
  });
}

function weiter() {
  if (Schacht.laeuft()) { Schacht.abkuerzen(); return; }
  if (ergebnisse.length <= aktuell) return;   // diese Frage ist noch nicht beantwortet (z. B. zweiter Tipp eines Doppeltipps)
  aktuell++;
  if (aktuell < runden.length) spieleRunde(); else zeigeErgebnis();
}

// ----- Ergebnis und Teilen -----

// Punkte pro Frage ohne Emojis: auf der Seite als Balken und kleine Säulen, im Teilen-Text als Zahlen
const HOCH = 85;  // ab hier rot wie die große Punktzahl
// Ältere Spielstände haben nur die Emoji-Reihe gespeichert
const ALT_EMOJI = { '⬛': 0, '🟦': 15, '🟩': 45, '🟨': 70, '🟥': 90 };
function verlauf(e) {
  const punkte = e.verlauf || [...(e.emoji || '')].map((c) => ALT_EMOJI[c]).filter((p) => p !== undefined);
  if (!punkte.length) return '';
  return `<span class="verlauf" aria-hidden="true">${punkte.map((p) => `<i class="${p >= HOCH ? 'hoch' : ''}" style="--h:${p}"></i>`).join('')}</span>`;
}

// Link zum Spiel. Mit Ergebnis (p) kann ein Freund direkt vergleichen: #ausgabe-3&p=60.17.100.85.81.30.85&n=Paul
function spielLink(nr, punkte, name) {
  const meta = document.querySelector('meta[name="spiel-url"]')?.content;
  let basis = '';
  if (meta) basis = meta;
  else if (/^https?:$/.test(location.protocol) && !/claude|usercontent/.test(location.hostname)) basis = `${location.origin}${location.pathname}`;
  if (!basis) return '';
  let hash = `#ausgabe-${nr}`;
  if (punkte) hash += `&p=${punkte.join('.')}`;
  if (punkte && name) hash += `&n=${encodeURIComponent(name.slice(0, 20))}`;
  return basis + hash;
}

// ----- Vergleich mit Freunden (ohne Server: das Ergebnis steckt im Link) -----

const VERGLEICH = 'kiez-tiefe-vergleich', NAME = 'kiez-tiefe-name';
function vergleichAusLink() {
  const nr = location.hash.match(/ausgabe-(\d+)/), p = location.hash.match(/[&?]p=([\d.]+)/), n = location.hash.match(/[&?]n=([^&]*)/);
  if (!nr || !p) return;
  const punkte = p[1].split('.').map(Number);
  if (punkte.length !== 7 || punkte.some((x) => !Number.isInteger(x) || x < 0 || x > 100)) return;
  let name = '';
  try { name = n ? decodeURIComponent(n[1]).slice(0, 20) : ''; } catch { name = ''; }
  try {
    const alle = JSON.parse(localStorage.getItem(VERGLEICH) || '{}');
    alle[nr[1]] = { punkte, name };
    localStorage.setItem(VERGLEICH, JSON.stringify(alle));
  } catch { /* ohne Speicher */ }
  D.VERGLEICH_JETZT = { nr: Number(nr[1]), punkte, name };
}
function vergleichFuer(nr) {
  if (D.VERGLEICH_JETZT?.nr === nr) return D.VERGLEICH_JETZT;
  try { return JSON.parse(localStorage.getItem(VERGLEICH) || '{}')[nr] || null; } catch { return null; }
}
const meinName = () => { try { return localStorage.getItem(NAME) || ''; } catch { return ''; } };
const andererName = (v) => v.name || t('freund');

function teilenText() {
  const gesamt = ergebnisse.reduce((s, r) => s + r.punkte, 0);
  const rang = stufenName(Math.round(gesamt / runden.length));
  const proFrage = ergebnisse.map((r) => r.punkte).join(' · ');
  const link = spielLink(ausgabe.nr, ergebnisse.map((r) => r.punkte), meinName());
  const schacht = t('schacht.teilen', { bis: Schacht.info().schicht.bis });
  return `${t('teilen_text', { nr: ausgabe.nr, punkte: t('punkte', { p: fmt(gesamt) }), rang })}\n${schacht}\n${proFrage}${link ? `\n${link}` : ''}`;
}

async function zeigeErgebnis() {
  const gesamt = ergebnisse.reduce((s, r) => s + r.punkte, 0);
  const rang = stufenName(Math.round(gesamt / runden.length));
  speichern(ausgabe.nr, { gesamt, rang, verlauf: ergebnisse.map((r) => r.punkte), datum: new Date().toISOString().slice(0, 10) });

  $('r-label').textContent = t('ergebnis_label', { nr: ausgabe.nr });
  $('r-title').textContent = t('ergebnis_titel', { punkte: fmt(ruhig ? gesamt : 0), max: fmt(runden.length * 100) });
  $('r-tier').textContent = rang;
  $('r-tier').classList.remove('stempel');
  $('r-tier').classList.toggle('wartet', !ruhig);
  $('r-mehr').classList.toggle('wartet', !ruhig);
  const v = vergleichFuer(ausgabe.nr);
  $('r-rows').innerHTML = runden.map((r, i) =>
    // Punkte groß direkt neben dem Balken, dann die Frage (Paul: „Punktzahl muss daneben stehen und größer“)
    `<li style="--i:${i}"><span class="pegel ${ergebnisse[i].punkte >= HOCH ? 'hoch' : ''}" aria-hidden="true"><i style="--p:${ergebnisse[i].punkte}%"></i></span><b>${ergebnisse[i].punkte}</b><span>${ohneTrennung(esc(ohneHtml(r.text)))}</span>${v ? `<small>${v.punkte[i]}</small>` : ''}</li>`).join('');
  $('r-rows').classList.toggle('mit-vergleich', !!v);
  // Das wusstest du noch nicht: die Fakten zu den (höchstens zwei) Fragen mit den wenigsten Punkten
  const schwach = runden.map((r, i) => ({ r, p: ergebnisse[i].punkte })).filter((x) => x.r.fakt).sort((a, b) => a.p - b.p);
  const gelernt = schwach.filter((x) => x.p < 60).slice(0, 2);
  const fakten = gelernt.length ? gelernt : schwach.slice(0, 1);
  Einsicht.zeigen(ausgabe.nr, $('r-einsicht'));
  $('r-gelernt').hidden = !fakten.length;
  $('r-gelernt-titel').textContent = t(gelernt.length ? 'gelernt_titel' : 'gelernt_titel_stark');
  $('r-gelernt-liste').innerHTML = fakten.map((x) => `<li><b>${ohneTrennung(esc(ohneHtml(x.r.text)))}</b>${ohneTrennung(x.r.fakt)}</li>`).join('');
  if (v) {
    const ihr = v.punkte.reduce((a, b) => a + b, 0);
    const wer = andererName(v);
    $('r-vergleich').innerHTML = t(gesamt > ihr ? 'vergleich_besser' : gesamt === ihr ? 'vergleich_gleich' : 'vergleich_schlechter',
      { name: wer, du: fmt(gesamt), ihr: fmt(ihr), diff: fmt(Math.abs(gesamt - ihr)) });
    $('r-rows').dataset.kopf = wer;
  } else $('r-vergleich').innerHTML = '';
  $('r-name').value = meinName();
  $('share-text').textContent = teilenText();
  $('share').textContent = t('teilen');
  weiterKnopf();
  const s = Schacht.info();
  $('r-schicht').innerHTML = t('schacht.ende', { bis: s.schicht.bis, n: s.entdeckt, von: s.von });
  $('r-schacht').appendChild(Schacht.box);
  await zeige('screen-result');
  tiefe();
  Schacht.ganz();
  // Punkte zählen hoch, dann kommt der Titel wie ein Stempel, dann die Fanfare
  hochzaehlen(gesamt, runden.length * 100, () => {
    if (sichtbar !== 'screen-result') return;
    const el = $('r-tier');
    el.classList.remove('wartet'); void el.offsetWidth; el.classList.add('stempel');
    $('r-mehr').classList.remove('wartet');
    if (!ruhig) Ton.stempel();
    setTimeout(() => { if (sichtbar === 'screen-result') Ton.fanfare(); }, ruhig ? 300 : 280);
  });
}

function hochzaehlen(gesamt, max, fertig) {
  const el = $('r-title'), text = (p) => t('ergebnis_titel', { punkte: fmt(p), max: fmt(max) });
  if (ruhig || !gesamt) { el.textContent = text(gesamt); fertig(); return; }
  const dauer = 800 + Math.min(700, gesamt * 1.4), t0 = performance.now();
  let alt = -1, tick = 0;
  const schritt = (jetzt) => {
    if (sichtbar !== 'screen-result') { el.textContent = text(gesamt); return; }
    const x = Math.min(1, Math.max(0, (jetzt - t0) / dauer)), p = Math.round(gesamt * (1 - Math.pow(1 - x, 3)));
    if (p !== alt) { el.textContent = text(p); alt = p; if (jetzt - tick > 70) { Ton.zaehl(x); tick = jetzt; } }
    if (x < 1) requestAnimationFrame(schritt); else fertig();
  };
  requestAnimationFrame(schritt);
}

// Gleich weiterspielen: oben direkt unter dem Titel und noch einmal unten. Ziel ist die nächste Runde,
// die noch nicht gespielt ist. Sind alle gespielt, geht es nochmal in diese Runde (Rekord schlagen).
// Dazu 12 kleine Kacheln: gespielte Runden voll, diese Runde rot.
let weiterZiel = null;
function weiterKnopf() {
  const alle = D.AUSGABEN.ausgaben, gesp = gespeichert(), i = alle.indexOf(ausgabe);
  const offen = [...alle.slice(i + 1), ...alle.slice(0, i)].find((a) => !gesp[a.nr]);
  weiterZiel = offen || ausgabe;
  const text = offen ? t('naechste', { nr: offen.nr }) : t('nochmal');
  $('r-weiter-oben').textContent = text;
  $('r-weiter').hidden = false;
  $('r-weiter').textContent = text;
  const n = alle.filter((a) => gesp[a.nr]).length;
  $('r-fortschritt').textContent = offen ? t('runden_gespielt', { n, von: alle.length }) : t('alle_gespielt', { von: alle.length });
  $('r-kacheln').innerHTML = alle.map((a) => `<i class="${a === ausgabe ? 'jetzt' : gesp[a.nr] ? 'an' : ''}"></i>`).join('');
}

async function teilen() {
  const text = $('share-text').textContent;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text }); return; } catch (e) {
      if (e && e.name === 'AbortError') return;   // Teilen-Menü einfach geschlossen
      // Teilen ist hier gesperrt (z. B. eingebettet in einer App): dann wenigstens kopieren
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    $('share').textContent = t('kopiert');
  } catch {
    $('share').textContent = t('kopieren_fehler');
  }
}

// ----- Start und Archiv -----

let gewaehlt = null;

function startBildschirm(a) {
  stoppeTimer();   // falls mitten in einer Frage ein Link geöffnet wird: die alte Uhr darf nicht mehr ablaufen
  gewaehlt = a;
  $('today').innerHTML = `${t('ausgabe', { nr: a.nr })} · ${esc(a.titel)}`;
  const alt = gespeichert()[a.nr];
  $('played').innerHTML = alt ? `${t('schon_gespielt', { punkte: t('punkte', { p: fmt(alt.gesamt) }), rang: alt.rang })} ${verlauf(alt)}` : '';
  const v = vergleichFuer(a.nr);
  $('herausforderung').innerHTML = v ? t('herausforderung', { name: andererName(v), p: fmt(v.punkte.reduce((x, y) => x + y, 0)) }) : '';
  $('start').textContent = alt ? t('nochmal') : t('los');
  kachelnZeigen(a);
  runden = []; ergebnisse = [];
  zeige('screen-start').then(tiefe);
}

// Die 7 Fragen der Runde als verdeckte Karten. Sie bleiben auch nach dem Spielen verdeckt:
// Die Startseite sieht jedes Mal aus wie neu und verrät keine Frage (Paul, 22.12.).
function kachelnZeigen(a) {
  $('kacheln').innerHTML = a.runden.map((_, i) => `<li style="--i:${i}"><b>${i + 1}</b><span class="kachel-zu" aria-hidden="true">?</span></li>`).join('');
  $('vorschau-titel').textContent = t('ausgabe', { nr: a.nr });
  $('vorschau-info').textContent = t('vorschau_titel');
}

// ----- Intro beim ersten Besuch -----

// „So geht’s“ vor der ersten Runde: drei kurze Folien zum Durchklicken (oder Wischen), nichts läuft von allein.
// Neuer Schlüssel, damit auch wer die alten Hilfe-Seiten schon kannte, die Einleitung einmal sieht.
const INTRO = 'kiez-tiefe-einleitung';
let introDanach = null, folieJetzt = 0;
const folien = () => [...$('karussell').children];

// Kleine Beispiele unter dem Text: die drei Antwort-Arten und Linde gegen Ginkgo aus den echten Baumdaten
function folienBeispiel(i) {
  if (i === 0) return `<p class="arten">${t('einleitung_arten').map((a) => `<span>${esc(a)}</span>`).join('')}</p>`;
  if (i === 1) {
    const g = D.BAEUME.gattung, max = g.Linde;
    const zeile = (name, cls) => `<li class="${cls}"><span>${name}</span><i style="--w:${(g[name] / max) * 100}%"></i><b>${t('einleitung_baeume', { n: fmt(g[name]) })}</b></li>`;
    return `<ol class="bars beispiel">${zeile('Linde', '')}${zeile('Ginkgo', 'hl')}</ol>`;
  }
  // nur die obersten drei Schichten, der Rest bleibt eine Überraschung
  return `<ol class="schichten-mini">${t('schichten').slice(0, 3).map((x) => `<li>${esc(x.n)}</li>`).join('')}<li>${t('einleitung_tiefer')}</li></ol>`;
}

async function introZeigen(danach) {
  introDanach = danach;
  const texte = t('einleitung');
  $('karussell').innerHTML = texte.map(([titel, satz], i) => `<div class="folie" role="group" aria-roledescription="Folie" aria-label="${t('folie', { i: i + 1, n: texte.length })}">
    <h2>${esc(titel)}</h2><p>${esc(satz)}</p>${folienBeispiel(i)}</div>`).join('');
  $('intro-punkte').innerHTML = texte.map((_, i) => `<button type="button" aria-label="${t('folie', { i: i + 1, n: texte.length })}"></button>`).join('');
  folieZeigen(0, false);
  await zeige('screen-intro');
  $('karussell').scrollLeft = 0;
  $('intro-weiter').focus({ preventScroll: true });
}

// Springt zu Folie i. Wischen und Scrollen landen über das scroll-Ereignis auch hier.
function folieZeigen(i, scrollen = true) {
  const n = folien().length;
  folieJetzt = Math.max(0, Math.min(n - 1, i));
  const k = $('karussell');
  if (scrollen) k.scrollTo({ left: folieJetzt * k.clientWidth, behavior: ruhig ? 'auto' : 'smooth' });
  folien().forEach((f, j) => f.setAttribute('aria-hidden', j === folieJetzt ? 'false' : 'true'));
  [...$('intro-punkte').children].forEach((p, j) => p.setAttribute('aria-current', j === folieJetzt ? 'true' : 'false'));
  $('intro-zurueck').style.visibility = folieJetzt === 0 ? 'hidden' : '';
  $('intro-weiter').textContent = folieJetzt === n - 1 ? t('einleitung_los') : t('weiter');
}
function introVor() {
  if (folieJetzt >= folien().length - 1) introWeiter();
  else folieZeigen(folieJetzt + 1);
}
function introWeiter() {
  try { localStorage.setItem(INTRO, '1'); } catch { /* egal */ }
  const danach = introDanach;
  introDanach = null;
  danach?.();
}
const introGesehen = () => { try { return localStorage.getItem(INTRO) === '1'; } catch { return true; } };

// Klick auf eine Runde startet sie gleich, ohne Umweg über die Startseite (Paul, 22.12.)
function rundeStarten(nr) {
  gewaehlt = D.AUSGABEN.ausgaben.find((a) => a.nr === nr);
  if (introGesehen()) starteAusgabe(gewaehlt); else introZeigen(() => starteAusgabe(gewaehlt));
}

function archiv() {
  const alle = gespeichert(), erste = ersteRunde();
  $('archiv-liste').innerHTML = D.AUSGABEN.ausgaben.map((a, i) => {
    const e = alle[a.nr];
    return `<li style="--i:${i}"><button data-nr="${a.nr}" class="${a === erste ? 'heute' : ''}">
      <b>#${a.nr}</b><span>${esc(a.titel)}${a === erste ? ` · ${t('einstieg')}` : ''}</span>
      <small>${e ? `${t('punkte', { p: fmt(e.gesamt) })} · ${esc(e.rang)} ${verlauf(e)}` : t('nicht_gespielt')}</small></button></li>`;
  }).join('');
  zeige('screen-archiv').then(tiefe);
}

// ----- Berlin in 12 Grafiken -----

// Alle Grafiken der Rundenenden auf einer Seite: als Fragen zum Aufklappen. Gezeichnet wird erst beim Öffnen.
// #grafiken öffnet die Seite mit der ersten Grafik, #grafik-5 gleich die fünfte.
function grafiken(nr) {
  stoppeTimer();
  runden = []; ergebnisse = [];
  $('grafiken-liste').innerHTML = D.AUSGABEN.ausgaben.filter((a) => Einsicht.PRO_RUNDE[a.nr]).map((a) => `<details class="grafik" data-nr="${a.nr}">
    <summary>${ohneTrennung(t(`einsicht.${Einsicht.PRO_RUNDE[a.nr]}.frage`))}<small>${t('grafiken_runde', { nr: a.nr })}</small></summary>
    <div class="einsicht"></div>
    <button type="button" class="grafik-spielen">${t('grafiken_spielen', { nr: a.nr })}</button></details>`).join('');
  for (const d of $('grafiken-liste').children) {
    d.addEventListener('toggle', () => { const e = d.querySelector('.einsicht'); if (d.open && !e.innerHTML) Einsicht.zeigen(Number(d.dataset.nr), e, false); });
  }
  const offen = $('grafiken-liste').querySelector(`[data-nr="${nr || 1}"]`);
  if (offen) offen.open = true;
  zeige('screen-grafiken').then(() => { tiefe(); if (nr) offen?.scrollIntoView({ block: 'start' }); });
}
const grafikAusLink = () => { const m = location.hash.match(/^#grafik(?:en|-(\d+))$/); return m && { nr: Number(m[1]) || 0 }; };

// ---------- Laden ----------

function texteEinsetzen() {
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = t(el.dataset.t);
  $('tagline').textContent = t('tagline', { n: Object.keys(D.R?.quellen || {}).length || '' });
  $('start-punkte').innerHTML = t('start_punkte').map((p, i) => `<li style="--i:${i}">${esc(p)}</li>`).join('');
  for (const el of document.querySelectorAll('[data-t-placeholder]')) el.placeholder = t(el.dataset.tPlaceholder);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
}

async function laden() {
  const get = (f, optional) => fetch(f).then((r) => {
    if (r.ok) return r.json();
    if (optional) return null;
    throw new Error(f);
  });
  [D.R, D.AUSGABEN, D.NAMES, D.BADE, D.BEZIRKE, D.ORT, D.MAUER, D.BAEUME, D.WM, D.GEW, D.GEWN, D.UB, D.TRAM, D.OSM] = await Promise.all([
    get('data/regeln.json'), get('data/ausgaben.json'), get('data/vornamen_2023.json'), get('data/badestellen.json'),
    get('data/bezirke.geojson'), get('data/ortsteile.geojson'), get('data/mauer.geojson'), get('data/baeume.json'),
    get('data/weihnachtsmaerkte.json'), get('data/gewaesser.geojson'), get('data/gewaesser_namen.json'), get('data/ubahn.json'),
    get('data/tram.json'), get('data/osm_bezirke.json', true).catch(() => null),
  ]);
  D.BF = new Map(D.UB.bahnhoefe.map((b) => [b.name, b]));
  texteEinsetzen();
  $('alt-bezirk').innerHTML = `<option value="">${t('bezirk_waehlen')}</option>` +
    D.BEZIRKE.features.map((f) => `<option>${esc(f.properties.name)}</option>`).join('');
  $('start').disabled = false;
  vergleichAusLink();
  const anzahl = D.AUSGABEN.ausgaben.length;
  $('grafiken-titel').textContent = t('grafiken', { n: anzahl });
  $('open-grafiken').textContent = t('grafiken', { n: anzahl });
  $('r-grafiken').textContent = t('grafiken_link', { n: anzahl });
  gewaehlt = ersteRunde();
  const ausLink = () => {
    const g = grafikAusLink(), a = ausgabeAusLink();
    if (g) grafiken(g.nr); else if (a) startBildschirm(a);
    return g || a;
  };
  if (!ausLink()) startBildschirm(ersteRunde());
  addEventListener('hashchange', () => { vergleichAusLink(); ausLink(); });
}

// Link wie ".../#ausgabe-3" öffnet direkt diese Ausgabe
function ausgabeAusLink() {
  const m = location.hash.match(/ausgabe-(\d+)/);
  return m && D.AUSGABEN.ausgaben.find((x) => x.nr === Number(m[1]));
}

// Hell / Auto / Dunkel, gespeichert im Browser
const THEMA = 'kiez-tiefe-thema';
const themaJetzt = () => { try { return localStorage.getItem(THEMA) || 'auto'; } catch { return 'auto'; } };
function themaKnoepfe(m) {
  for (const b of document.querySelectorAll('#thema button')) b.setAttribute('aria-pressed', String(b.dataset.m === m));
}
document.getElementById('thema').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]');
  if (!b) return;
  try { localStorage.setItem(THEMA, b.dataset.m); } catch { /* privater Modus */ }
  Szene.setze(b.dataset.m);
  themaKnoepfe(b.dataset.m);
});
themaKnoepfe(themaJetzt());
Szene.start($('szene'), themaJetzt());
// Wecker in die Zeitbalken (handgezeichnet wie die Bilder zu den Fragen)
Skizzen.filterEinsetzen();
for (const w of document.querySelectorAll('.wecker')) w.innerHTML = Skizzen.svg(Skizzen.alle.wecker);

// Ton: Knopf oben, leiser Klick bei jedem Knopf
const tonKnopf = $('ton-knopf');
tonKnopfMalen(tonKnopf);
tonKnopf.addEventListener('click', () => Ton.umschalten());
Ton.beiAenderung(() => tonKnopfMalen(tonKnopf));
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled && b.id !== 'ton-knopf' && !b.classList.contains('s-ton')) Ton.klick(); });

Einfahrt.start(document.documentElement.dataset.thema);
$('start').textContent = t('laden');
$('start').addEventListener('click', () => (introGesehen() ? starteAusgabe(gewaehlt) : introZeigen(() => starteAusgabe(gewaehlt))));
$('intro-weiter').addEventListener('click', introVor);
$('intro-zurueck').addEventListener('click', () => folieZeigen(folieJetzt - 1));
$('intro-ueberspringen').addEventListener('click', introWeiter);
$('intro-punkte').addEventListener('click', (e) => {
  const p = e.target.closest('button');
  if (p) folieZeigen([...$('intro-punkte').children].indexOf(p));
});
$('karussell').addEventListener('scroll', () => {
  // erst wenn eine Folie ganz da ist, nicht schon mitten im Wischen
  const k = $('karussell'), w = Math.max(1, k.clientWidth), i = Math.round(k.scrollLeft / w);
  if (i !== folieJetzt && Math.abs(k.scrollLeft - i * w) < 2) folieZeigen(i, false);
}, { passive: true });
$('screen-intro').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); folieZeigen(folieJetzt + (e.key === 'ArrowRight' ? 1 : -1)); }
});
$('r-name').addEventListener('input', () => {
  try { localStorage.setItem(NAME, $('r-name').value.trim()); } catch { /* egal */ }
  $('share-text').textContent = teilenText();
  $('share').textContent = t('teilen');
});
$('wie').addEventListener('click', () => introZeigen(() => startBildschirm(gewaehlt)));
$('open-archive').addEventListener('click', archiv);
$('open-grafiken').addEventListener('click', () => grafiken());
$('r-grafiken').addEventListener('click', () => grafiken());
$('grafiken-zurueck').addEventListener('click', () => { if (grafikAusLink()) history.replaceState(null, '', location.pathname + location.search); startBildschirm(gewaehlt || ersteRunde()); });
$('grafiken-liste').addEventListener('click', (e) => { const d = e.target.closest('.grafik-spielen')?.closest('details'); if (d) rundeStarten(Number(d.dataset.nr)); });
$('r-archive').addEventListener('click', archiv);
$('archiv-zurueck').addEventListener('click', () => startBildschirm(gewaehlt || ersteRunde()));
$('r-weiter').addEventListener('click', () => { if (weiterZiel) starteAusgabe(weiterZiel); });
$('r-weiter-oben').addEventListener('click', () => { if (weiterZiel) starteAusgabe(weiterZiel); });
$('archiv-liste').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-nr]');
  if (b) rundeStarten(Number(b.dataset.nr));
});
try { $('ohne-zeit').checked = localStorage.getItem(OHNE_ZEIT) === '1'; } catch { /* privater Modus */ }
$('ohne-zeit').addEventListener('change', () => { try { localStorage.setItem(OHNE_ZEIT, ohneZeit() ? '1' : '0'); } catch { /* privater Modus */ } });
$('answer-form').addEventListener('submit', antwortGeben);
$('alt-bezirk').addEventListener('change', (e) => e.target.value && GameMap.pickBezirk(e.target.value));
$('confirm').addEventListener('click', bestaetigen);
$('next').addEventListener('click', weiter);
let letzteRaste = 0;
$('s-regler').addEventListener('input', () => {
  const r = runden[aktuell];
  if (r?.typ === 'schaetzen' && !r.fertig) schaetzenAnzeigen(r);
  if (performance.now() - letzteRaste > 70) { letzteRaste = performance.now(); Ton.raste(); }
});
$('s-regler').addEventListener('keydown', (e) => { if (e.key === 'Enter') schaetzenFertig(); });
$('s-ok').addEventListener('click', schaetzenFertig);
$('share').addEventListener('click', teilen);
// Ohne Daten geht kein Spiel. Die Startseite kommt trotzdem, mit dem Fehler auf dem (gesperrten) Knopf.
laden().catch((err) => {
  try { texteEinsetzen(); } catch { /* dann eben ohne Texte */ }
  $('start').textContent = t('ladefehler', { fehler: err.message });
  zeige('screen-start');
});
