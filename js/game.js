// Kiez-Tiefe: Ausgaben, Runden, Punkte, Erklärungen.
// Braucht texte.js (alle Texte), match.js (Antworten prüfen), map.js (Karte), szene.js (Hintergrund).

const NENNE_SEKUNDEN = 25;
const SPEICHER = 'kiez-tiefe-ergebnisse';
const fmt = (n) => n.toLocaleString('de-DE');
const km1 = (x) => x.toFixed(1).replace('.', ',');
const $ = (id) => document.getElementById(id);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const warte = (ms) => new Promise((r) => setTimeout(r, ruhig ? 0 : ms));

const D = {};                         // alle geladenen Daten
let ausgabe = null, runden = [], aktuell = 0, ergebnisse = [], timer = null, karteBereit = false;

// ---------- Ausgaben und Speicher ----------

function tagNummer(datum) {
  return Math.floor(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 86400000);
}

function ausgabeVonHeute() {
  const [j, m, t] = D.AUSGABEN.start.split('-').map(Number);
  const tage = tagNummer(new Date()) - tagNummer(new Date(j, m - 1, t));
  const n = D.AUSGABEN.ausgaben.length;
  return D.AUSGABEN.ausgaben[((tage % n) + n) % n];
}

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

// Serie: an wie vielen Tagen hintereinander die Tagesrunde gespielt wurde
const TAGE = 'kiez-tiefe-tage';
function gespielteTage() {
  try { return JSON.parse(localStorage.getItem(TAGE) || '[]'); } catch { return []; }
}
function tagMerken() {
  try {
    const tage = new Set(gespielteTage());
    tage.add(tagNummer(new Date()));
    localStorage.setItem(TAGE, JSON.stringify([...tage].slice(-400)));
  } catch { /* ohne Speicher keine Serie */ }
}
function serie() {
  const tage = new Set(gespielteTage());
  let tag = tagNummer(new Date());
  if (!tage.has(tag)) tag--;                       // heute noch nicht gespielt: Serie von gestern zählt noch
  let n = 0;
  while (tage.has(tag)) { n++; tag--; }
  return n;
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

const punktePunkt = (km) => Math.round(100 * Math.exp(-km / 2));     // Ort finden
const punkteFlaeche = (km) => (km === 0 ? 100 : Math.round(90 * Math.exp(-km / 1.5)));
const punkteLinie = (km) => Math.round(100 * Math.exp(-km / 1.2));   // Mauer: strenger
const punkteMalen = (km) => Math.round(100 * Math.exp(-km / 2)); // gemalte Linie: Mittelwert-Abstand
const RANG_PUNKTE = [100, 60, 30];

function quelle(key) {
  const s = D.R.quellen[key];
  return `${t('quelle')}: <a href="${s.url}" target="_blank" rel="noopener">${esc(s.titel)}</a> (${esc(s.lizenz)})`;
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
  return { antworten, slang };
}

const rangliste = (antworten) => [...antworten.values()].sort((a, b) => b.count - a.count);

const ENDSTATION_KORREKTUR = { 'Kurt-Schumacher-Platz': 'Alt-Tegel' }; // siehe DATA.md (U6 in OSM unvollständig)

function endstationen() {
  const namen = new Map();
  for (const [ref, l] of Object.entries(D.UB.linien)) {
    for (const h of [l.halte[0], l.halte.at(-1)]) {
      const name = ENDSTATION_KORREKTUR[h[0]] || h[0];
      const e = namen.get(name) || { label: name, linien: [], km: D.BF.get(h[0])?.km ?? 0 };
      e.linien.push(ref);
      namen.set(name, e);
    }
  }
  return [...namen.values()];
}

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
      // Der Müggelsee gilt in den Daten als Fließgewässer (die Spree fließt durch). Alles mit "see" im Namen zählt als See.
      const passt = (g) => !typ || g.art.startsWith(typ) || (spec.typ === 'S' && /see\b/i.test(g.name));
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
        const ende = name === l.halte[0][0] || name === l.halte.at(-1)[0];
        return { label: name, count: b.km, linien: b.linien, ende };
      });
      r.messung = 'bahnhof';
      break;
    }
    case 'endstation':
      r.text = t('f_endstation'); r.hint = t('h_endstation');
      eintraege = endstationen().map((e) => ({ ...e, count: e.km }));
      r.messung = 'km';
      break;
  }
  Object.assign(r, antwortListe(eintraege, spec.art === 'endstation' ? 'ubahn' : spec.art));
  r.liste = rangliste(r.antworten);
  r.max = r.liste[0].count;
  return r;
}

const FLUSS_TEILE = { Spree: ['Spree', 'Müggelspree', 'Großer Müggelsee'] };

function baueKarte(r) {
  const s = r.spec;
  switch (s.art) {
    case 'mauer': r.text = t('f_mauer'); break;
    case 'markt':
      r.ziel = D.WM.find((m) => m.name === s.name);
      r.text = t('f_markt', { name: D.R.maerkte[s.name] || s.name });
      break;
    case 'badestelle':
      r.ziel = D.BADE.find((b) => b.name === s.name);
      r.text = t('f_badestelle', { name: s.name.replace(', Strandbad', '') });
      break;
    case 'ortsteil_finden':
      r.flaeche = D.ORT.features.find((f) => f.properties.name === s.name);
      r.text = t('f_ortsteil_finden', { name: s.name });
      r.ohneNamen = true;
      break;
    case 'see_finden':
      r.flaechen = D.GEW.features.filter((f) => f.properties.name === s.name);
      r.text = t('f_see_finden', { name: s.name });
      break;
    case 'bahnhof_finden':
      r.ziel = D.BF.get(s.name);
      r.text = t('f_bahnhof_finden', { name: s.name });
      break;
    case 'baum_alt': r.text = t('f_baum_alt'); break;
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
  }
  return leer();
}

// ---------- Bildschirme und Übergänge ----------

let sichtbar = null;
async function zeige(id) {
  const alt = sichtbar && $(sichtbar);
  if (alt && sichtbar !== id) {
    alt.classList.add('raus');
    await warte(160);
    alt.classList.remove('raus');
    alt.hidden = true;
  }
  for (const s of document.querySelectorAll('.screen')) if (s.id !== id) s.hidden = true;
  const neu = $(id);
  neu.hidden = false;
  neu.classList.remove('rein'); void neu.offsetWidth; neu.classList.add('rein');
  sichtbar = id;
  window.scrollTo({ top: 0, behavior: ruhig ? 'auto' : 'smooth' });
}

// Stand oben in jeder Frage: "Frage 3/7 · 140 P."
function tiefe() {
  const gesamt = ergebnisse.reduce((sum, r) => sum + r.punkte, 0);
  const text = runden.length ? t('stand', { nr: Math.min(aktuell + 1, runden.length), von: runden.length, punkte: fmt(gesamt) }) : '';
  for (const el of document.querySelectorAll('.stand')) el.textContent = text;
}

// ---------- Ablauf ----------

function starteAusgabe(a) {
  ausgabe = a;
  runden = a.runden.map(baueRunde);
  ergebnisse = [];
  aktuell = 0;
  spieleRunde();
}

async function spieleRunde() {
  const r = runden[aktuell];
  // kurzes Zwischenbild: "Runde 3/7 · Karten-Runde"
  $('zw-nr').textContent = t('runde', { nr: aktuell + 1, von: runden.length });
  $('zw-art').textContent = t({ nenne: 'nenne_runde', karte: 'karten_runde', schaetzen: 'schaetzen_runde' }[r.typ]);
  await zeige('screen-zwischen');
  tiefe();
  await warte(750);
  Skizzen.setze(r.spec);
  if (r.typ === 'nenne') spieleNenne(r); else if (r.typ === 'schaetzen') spieleSchaetzen(r); else spieleKarte(r);
}

// ----- Nenne-Runde -----

async function spieleNenne(r) {
  $('q-nenne').textContent = r.text;
  $('hint').textContent = r.hint;
  $('answer').value = '';
  $('feedback').textContent = '';
  await zeige('screen-nenne');
  $('answer').focus();

  const bar = $('timer-bar');
  bar.style.transition = 'none';
  bar.style.transform = 'scaleX(1)';
  bar.getBoundingClientRect();
  bar.style.transition = `transform ${NENNE_SEKUNDEN}s linear`;
  bar.style.transform = 'scaleX(0)';

  const ende = Date.now() + NENNE_SEKUNDEN * 1000;
  clearInterval(timer);
  const tick = () => {
    const rest = Math.max(0, Math.ceil((ende - Date.now()) / 1000));
    $('timer').textContent = rest;
    $('timer-wrap').classList.toggle('knapp', rest <= 5);
    if (rest <= 0) beendeNenne(r, null, '');
  };
  tick();
  timer = setInterval(tick, 200);
}

function antwortGeben(e) {
  e.preventDefault();
  const r = runden[aktuell];
  const eingabe = $('answer').value.trim();
  if (!eingabe || r.fertig) return;
  if (r.spec.b && eingabe[0].toUpperCase() !== r.spec.b) return falsch(t('falscher_buchstabe', { b: r.spec.b }));
  const treffer = Match.find(eingabe, r.antworten, r.slang);
  if (!treffer) {
    // z. B. „Spree“: echtes Gewässer, aber ohne offizielle Badestelle
    let gew = null;
    if (r.spec.art === 'badesee') {
      D.GEW_LISTE = D.GEW_LISTE || antwortListe(D.GEWN.map((g) => ({ label: g.name, count: g.ha })), 'gewaesser');
      gew = Match.find(eingabe, D.GEW_LISTE.antworten, D.GEW_LISTE.slang);
    }
    return falsch(gew && gew.via !== 'tippfehler' ? t('keine_badestelle', { name: gew.label }) : t('nicht_gefunden', { eingabe }));
  }
  beendeNenne(r, treffer, eingabe);
}

function falsch(text) {
  $('feedback').classList.remove('vorschlag');
  $('feedback').innerHTML = text;
  const f = $('answer-form');
  f.classList.remove('wackeln'); void f.offsetWidth; f.classList.add('wackeln');
  $('answer').select();
}

function nenneStufe(r, h) {
  if (r.messung === 'km') return kmStufe(h.count);
  if (r.messung === 'ha') return haStufe(h.count);
  if (r.messung === 'bahnhof') {
    if (h.linien.length > 1) return D.R.stufen[0];
    if (h.ende) return D.R.stufen[1];
    return D.R.stufen[h.count < 4 ? 2 : h.count < 8 ? 3 : h.count < 12 ? 4 : 5];
  }
  return stufeNachAnteil(h.count, r.max);
}

// Zeigt, was aus der Eingabe geworden ist: "pberg → Prenzlauer Berg"
function korrektur(eingabe, h) {
  if (!h || h.via === 'exakt') return '';
  return `<span class="korrektur"><s>${esc(eingabe)}</s> → <b>${esc(h.label)}</b></span>`;
}

// Schon beim Tippen zeigen, was aus der Eingabe wird: "fhain → Friedrichshain"
let vorschlagZeit = null;
function vorschlagZeigen() {
  clearTimeout(vorschlagZeit);
  vorschlagZeit = setTimeout(() => {
    const r = runden[aktuell];
    const eingabe = $('answer').value.trim();
    const fb = $('feedback');
    if (!r || r.fertig || r.typ !== 'nenne') return;
    const h = eingabe.length >= 2 && Match.find(eingabe, r.antworten, r.slang);
    const ok = h && h.via !== 'exakt' && (!r.spec.b || h.label[0].toUpperCase() === r.spec.b);
    fb.classList.toggle('vorschlag', !!ok);
    if (ok) fb.innerHTML = `<button type="button" class="vorschlag-knopf">→ <b>${esc(h.label)}</b></button>`;
    else if (fb.querySelector('.vorschlag-knopf')) fb.textContent = '';
  }, 120);
}


const QUELLE = { name: 'vornamen', baum: 'baeume', ortsteil: 'ortsteile', badesee: 'badestellen', gewaesser: 'gewaesser', ubahn: 'ubahn', endstation: 'ubahn',
  mauer: 'mauer', markt: 'weihnachtsmaerkte', badestelle: 'badestellen', ortsteil_finden: 'ortsteile', see_finden: 'gewaesser', bahnhof_finden: 'ubahn', baum_alt: 'baeume', fluss_malen: 'gewaesser' };

function beendeNenne(r, h, eingabe) {
  if (r.fertig) return;
  r.fertig = true;
  clearInterval(timer);
  const stufe = h ? nenneStufe(r, h) : null;
  const punkte = stufe ? stufe.punkte : 0;
  ergebnisse.push({ punkte });

  let kopf = t('zeit_um');
  if (h) {
    if (r.messung === 'km') kopf = t('treffer_km', { antwort: h.label, km: km1(h.count) });
    else if (r.messung === 'ha') kopf = t('treffer_ha', { antwort: h.label, ha: fmt(h.count) });
    else if (r.messung === 'bahnhof') {
      const info = h.linien.length > 1 ? t('umsteigen', { linien: h.linien.join(', ') })
        : h.ende ? t('endstation_von', { linien: h.linien[0] }) : t('km_draussen', { km: km1(h.count) });
      kopf = t('treffer_bahnhof', { antwort: h.label, linien: info });
    } else {
      const platz = r.liste.findIndex((a) => a.label === h.label) + 1;
      kopf = t('treffer_anzahl', { antwort: h.label, zahl: fmt(h.count), einheit: t(`${h.count === 1 ? 'einheit1' : 'einheit'}.${r.art}`), platz, von: r.liste.length });
    }
  }
  zeigeErklaerung({ punkte, stufe: stufe ? stufe.name : t('keine_punkte'), korrektur: korrektur(eingabe, h), kopf, ...nenneErklaerung(r), quelle: QUELLE[r.art] });
}

function nenneErklaerung(r) {
  const balken = (liste, einheit = '') => liste.map((a) => ({ label: a.label, wert: a.count, text: `${fmt(a.count)}${einheit}` }));
  const tipps = (liste) => [...liste].sort(() => Math.random() - 0.5).slice(0, 3).map((a) => a.label).join(', ');
  // Zusatzzeile mit seltenen Beispielen, leer wenn es keine gibt
  const x = (key, liste) => (liste.length ? t(key, { tipps: tipps(liste) }) : '');
  const l = r.liste;
  switch (r.art) {
    case 'baum':
      return { text: t('e_baum', { gesamt: fmt(D.BAEUME.total) }), balken: balken(l.slice(0, 5)), extra: x('x_baum', l.filter((a) => a.count < 300)) };
    case 'name':
      return { text: t('e_name', { b: r.spec.b, anzahl: l.length }), balken: balken(l.slice(0, 5)), extra: x('x_name', l.filter((a) => a.count / r.max < 0.05 && a.label !== r.treffer?.label)) };
    case 'ortsteil':
      return { text: r.spec.bezirk ? t('e_ortsteil_bezirk', { bezirk: r.spec.bezirk, anzahl: l.length }) : t('e_ortsteil', { anzahl: l.length, fern: l[0].label }), balken: balken(l.slice(0, 5), ' km') };
    case 'badesee': {
      const ohne = Object.entries(proBezirk('badestellen')).filter(([, n]) => n === 0).map(([b]) => b);
      return { text: t('e_badesee', { anzahl: D.BADE.length, ohne: ohne.join(', ') }), balken: balken(l.slice(0, 5)) };
    }
    case 'gewaesser':
      return { text: t('e_gewaesser', { anzahl: fmt(D.GEWN.length) }), balken: balken(l.slice(0, 5), ' ha'), extra: x('x_gewaesser', l.filter((a) => a.count < 0.3)) };
    case 'ubahn': {
      const h = r.linie.halte;
      return { text: t('e_ubahn', { linie: r.spec.linie, anzahl: h.length, von: h[0][0], bis: h.at(-1)[0] }), extra: x('x_ubahn', l) };
    }
    case 'endstation':
      return { text: t('e_endstation', { anzahl: l.length }), balken: balken(l.slice(0, 5), ' km'), extra: x('x_ubahn', l) };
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
  $('q-schaetzen').textContent = r.text;
  $('s-hinweis').textContent = t('s_hinweis');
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
    balken: [{ label: t('dein_tipp'), wert: tipp, text: fmt(tipp) }, { label: t('richtig'), wert: r.wert, text: fmt(r.wert), hl: true }],
  });
  const ziel = $('schaetzen-aufloesung');
  ziel.appendChild($('erklaerung'));
  ziel.hidden = false;
  ziel.classList.remove('rein'); void ziel.offsetWidth; ziel.classList.add('rein');
  $('s-ok').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  tiefe();
  $('s-ok').focus({ preventScroll: true });
  setTimeout(() => ziel.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'nearest' }), 350);
}

// ----- Karten-Runde -----

let tipp = null, wartend = null;

async function spieleKarte(r) {
  $('q-karte').textContent = r.text;
  $('karte-aufloesung').hidden = true;
  $('karte-hinweis').textContent = r.hinweis || '';
  $('confirm').disabled = true;
  $('confirm').textContent = t('bestaetigen');
  $('bezirk-wahl').hidden = !r.mitListe;
  $('alt-bezirk').value = '';
  $('alt-bezirk').disabled = false;
  tipp = null;
  wartend = null;
  await zeige('screen-karte');
  if (!karteBereit) { GameMap.init('map', D.ORT, D.GEW, D.BEZIRKE); karteBereit = true; }
  if (r.malen) {
    GameMap.reset(null, false);
    GameMap.zeichnen((punkte) => { r.zeichnung = punkte; tipp = punkte[0]; $('confirm').disabled = false; });
  } else {
    GameMap.reset((latlng) => { tipp = latlng; $('confirm').disabled = false; }, !r.ohneNamen);
  }
}

function rangRunde(r) {
  const zahlen = proBezirk(r.spec.daten);
  const absteigend = Object.entries(zahlen).sort((a, b) => b[1] - a[1]);
  const reihe = r.spec.richtung === 'min' ? [...absteigend].reverse() : absteigend;
  const gewaehlt = GameMap.bezirkAt(tipp);
  const platz = reihe.findIndex(([b]) => b === gewaehlt);
  const punkte = platz === -1 ? 0 : (RANG_PUNKTE[platz] ?? 10);
  GameMap.showBezirk(reihe[0][0]);
  if (r.spec.daten === 'bahnhoefe') GameMap.showUbahn(D.UB.linien);
  return {
    punkte,
    stufe: platz === 0 ? t('volltreffer') : platz > 0 ? t('platz', { platz: platz + 1 }) : t('daneben'),
    kopf: gewaehlt ? t('rang_gewaehlt', { bezirk: gewaehlt, platz: platz + 1, von: reihe.length }) : t('rang_keiner'),
    text: t(`e_rang.${r.spec.daten}`, { erster: absteigend[0][0], letzter: absteigend.at(-1)[0] }),
    balken: absteigend.map(([b, n]) => ({ label: b, wert: n, text: fmt(n), hl: b === gewaehlt })),
    quelle: { baeume: 'baeume', clubs: 'osm', doener: 'osm', badestellen: 'badestellen', weihnachtsmaerkte: 'weihnachtsmaerkte', bahnhoefe: 'ubahn' }[r.spec.daten],
  };
}

function punktRunde(ziel, label, text) {
  const km = GameMap.distanceKm(tipp, { lat: ziel.lat, lng: ziel.lon });
  GameMap.showPoint(ziel.lat, ziel.lon, label);
  const punkte = punktePunkt(km);
  return { punkte, stufe: stufenName(punkte), kopf: km < 0.25 ? t('drin') : t('daneben_km', { km: km1(km) }), text };
}

// 1. Klick: Lösung und Erklärung auf der Karten-Seite. 2. Klick: weiter.
function bestaetigen() {
  if (wartend) return weiter();
  if (!tipp) return;
  const r = runden[aktuell];
  let e;
  switch (r.art) {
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
      const b = r.ziel;
      GameMap.showUbahn(D.UB.linien, b.linien);
      e = punktRunde(b, b.name, t(b.linien.length > 1 ? 'e_bahnhof_finden' : 'e_bahnhof_finden_1', { linien: b.linien.join(', '), bezirk: b.bezirk }));
      break;
    }
    case 'baum_alt': {
      const [jahr, art, strasse, bezirk, [lon, lat]] = D.BAEUME.aelteste[0];
      e = punktRunde({ lat, lon }, `${art}, ${strasse}`, t('e_baum_alt', { art, strasse, bezirk, jahr, vor1900: fmt(D.BAEUME.vor_1900) }));
      break;
    }
    case 'ortsteil_finden': {
      const f = r.flaeche;
      const km = GameMap.distanceToArea(tipp, f.geometry);
      GameMap.showArea(f, f.properties.name);
      const punkte = punkteFlaeche(km);
      e = { punkte, stufe: stufenName(punkte), kopf: km === 0 ? t('drin') : t('daneben_km', { km: km1(km) }),
        text: t('e_ortsteil_finden', { name: f.properties.name, bezirk: f.properties.bezirk, km: km1(f.properties.km) }) };
      break;
    }
    case 'see_finden': {
      const km = Math.min(...r.flaechen.map((f) => GameMap.distanceToArea(tipp, f.geometry)));
      GameMap.showArea({ type: 'FeatureCollection', features: r.flaechen }, r.spec.name);
      const ha = D.GEWN.find((g) => g.name === r.spec.name)?.ha || 0;
      const punkte = punkteFlaeche(km);
      e = { punkte, stufe: stufenName(punkte), kopf: km === 0 ? t('drin') : t('daneben_km', { km: km1(km) }),
        text: t('e_see_finden', { name: r.spec.name, ha: fmt(ha), felder: fmt(Math.round(ha / 0.714)) }) };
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
  ergebnisse.push({ punkte: e.punkte });
  wartend = true;
  $('alt-bezirk').disabled = true;
  $('bezirk-wahl').hidden = true;
  // Auflösung bleibt auf derselben Seite: Erklärung erscheint unter der Karte
  erklaerungFuellen({ quelle: QUELLE[r.art], ...e });
  const ziel = $('karte-aufloesung');
  ziel.appendChild($('erklaerung'));
  ziel.hidden = false;
  ziel.classList.remove('rein'); void ziel.offsetWidth; ziel.classList.add('rein');
  $('confirm').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  tiefe();
  $('confirm').focus({ preventScroll: true });
  setTimeout(() => ziel.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'nearest' }), 350);
}

// ----- Erklärungskarte -----

function erklaerungFuellen({ punkte, stufe, korrektur = '', kopf, text, balken, extra, quelle: q }) {
  $('i-points').textContent = `+${punkte}`;
  $('i-tier').textContent = stufe;
  $('i-fix').innerHTML = korrektur;
  $('i-head').innerHTML = kopf;
  $('i-text').innerHTML = text || '';
  const max = balken && balken.length ? Math.max(...balken.map((b) => b.wert), 1) : 1;
  $('i-bars').innerHTML = (balken || []).map((b, i) =>
    `<li class="${b.hl ? 'hl' : ''}" style="--i:${i}"><span>${esc(b.label)}</span><i style="--w:${(b.wert / max) * 100}%"></i><b>${esc(b.text)}</b></li>`).join('');
  $('i-extra').innerHTML = extra || '';
  $('i-source').innerHTML = quelle(q);
}

async function zeigeErklaerung(e) {
  erklaerungFuellen(e);
  $('screen-insight').insertBefore($('erklaerung'), $('next'));
  $('next').textContent = aktuell + 1 < runden.length ? t('weiter') : t('ergebnis');
  await zeige('screen-insight');
  tiefe();
  $('next').focus();
}

function weiter() {
  aktuell++;
  if (aktuell < runden.length) spieleRunde(); else zeigeErgebnis();
}

// ----- Ergebnis und Teilen -----

const EMOJI = (p) => (p === 0 ? '⬛' : p < 30 ? '🟦' : p < 60 ? '🟩' : p < 85 ? '🟨' : '🟥');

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
  const emoji = ergebnisse.map((r) => EMOJI(r.punkte)).join('');
  const link = spielLink(ausgabe.nr, ergebnisse.map((r) => r.punkte), meinName());
  return `${t('teilen_text', { nr: ausgabe.nr, punkte: t('punkte', { p: fmt(gesamt) }), rang })}\n${emoji}${link ? `\n${link}` : ''}`;
}

async function zeigeErgebnis() {
  const gesamt = ergebnisse.reduce((s, r) => s + r.punkte, 0);
  const rang = stufenName(Math.round(gesamt / runden.length));
  const emoji = ergebnisse.map((r) => EMOJI(r.punkte)).join('');
  speichern(ausgabe.nr, { gesamt, rang, emoji, datum: new Date().toISOString().slice(0, 10) });

  $('r-label').textContent = t('ergebnis_label', { nr: ausgabe.nr });
  $('r-title').textContent = t('ergebnis_titel', { punkte: fmt(gesamt), max: fmt(runden.length * 100) });
  $('r-tier').textContent = rang;
  const v = vergleichFuer(ausgabe.nr);
  $('r-rows').innerHTML = runden.map((r, i) =>
    `<li style="--i:${i}"><span>${EMOJI(ergebnisse[i].punkte)}</span><span>${esc(r.text)}</span><b>${ergebnisse[i].punkte}</b>${v ? `<small>${v.punkte[i]}</small>` : ''}</li>`).join('');
  $('r-rows').classList.toggle('mit-vergleich', !!v);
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
  await zeige('screen-result');
  tiefe();
  if (ausgabe === ausgabeVonHeute()) tagMerken();
  countdown();
}

function countdown() {
  const jetzt = new Date(), mitternacht = new Date(jetzt);
  mitternacht.setHours(24, 0, 0, 0);
  const min = Math.ceil((mitternacht - jetzt) / 60000);
  const s = serie();
  $('r-next').textContent = t('naechste', { zeit: `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` }) + (s > 1 ? ` · ${t('serie', { n: s })}` : '');
}

async function teilen() {
  const text = $('share-text').textContent;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    $('share').textContent = t('kopiert');
  } catch {
    $('share').textContent = t('kopieren_fehler');
  }
}

// ----- Start und Archiv -----

let gewaehlt = null;

function startBildschirm(a) {
  gewaehlt = a;
  const heute = ausgabeVonHeute();
  $('today').innerHTML = a === heute
    ? t('ausgabe_heute', { nr: a.nr, titel: a.titel })
    : `${t('ausgabe', { nr: a.nr })} · ${esc(a.titel)}`;
  const alt = gespeichert()[a.nr];
  $('played').innerHTML = alt ? `${t('schon_gespielt', { punkte: t('punkte', { p: fmt(alt.gesamt) }), rang: alt.rang })} ${alt.emoji}` : '';
  const s = serie();
  if (s > 1) $('played').innerHTML += `${alt ? '<br>' : ''}${t('serie', { n: s })}`;
  const v = vergleichFuer(a.nr);
  $('herausforderung').innerHTML = v ? t('herausforderung', { name: andererName(v), p: fmt(v.punkte.reduce((x, y) => x + y, 0)) }) : '';
  $('start').textContent = alt ? t('nochmal') : t('los');
  runden = []; ergebnisse = [];
  zeige('screen-start').then(tiefe);
}

// ----- Intro beim ersten Besuch -----

const INTRO = 'kiez-tiefe-intro';
let introSchritt = 0, introDanach = null;
function introZeigen(danach) {
  introDanach = danach;
  introSchritt = 0;
  introMalen();
  zeige('screen-intro');
}
function introMalen() {
  const schritte = document.querySelectorAll('#screen-intro .schritt');
  schritte.forEach((s, i) => { s.hidden = i !== introSchritt; });
  document.querySelectorAll('#intro-punkte i').forEach((p, i) => p.classList.toggle('an', i === introSchritt));
  const letzter = introSchritt === schritte.length - 1;
  $('intro-weiter').textContent = letzter ? t('los') : t('weiter');
  $('intro-weiter').focus({ preventScroll: true });
}
function introWeiter() {
  const anzahl = document.querySelectorAll('#screen-intro .schritt').length;
  if (introSchritt < anzahl - 1) { introSchritt++; introMalen(); return; }
  try { localStorage.setItem(INTRO, '1'); } catch { /* egal */ }
  introDanach?.();
}
const introGesehen = () => { try { return localStorage.getItem(INTRO) === '1'; } catch { return true; } };

function archiv() {
  const alle = gespeichert(), heute = ausgabeVonHeute();
  $('archiv-liste').innerHTML = D.AUSGABEN.ausgaben.map((a, i) => {
    const e = alle[a.nr];
    return `<li style="--i:${i}"><button data-nr="${a.nr}" class="${a === heute ? 'heute' : ''}">
      <b>#${a.nr}</b><span>${esc(a.titel)}${a === heute ? ` · ${t('heute')}` : ''}</span>
      <small>${e ? `${t('punkte', { p: fmt(e.gesamt) })} · ${esc(e.rang)} ${e.emoji}` : t('nicht_gespielt')}</small></button></li>`;
  }).join('');
  zeige('screen-archiv').then(tiefe);
}

// ---------- Laden ----------

function texteEinsetzen() {
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-placeholder]')) el.placeholder = t(el.dataset.tPlaceholder);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  $('strata').innerHTML = D.R.stufen.map((s) => `<li><span>${esc(s.name)}</span><b>${s.punkte}</b></li>`).join('');
}

async function laden() {
  const get = (f, optional) => fetch(f).then((r) => {
    if (r.ok) return r.json();
    if (optional) return null;
    throw new Error(f);
  });
  [D.R, D.AUSGABEN, D.NAMES, D.BADE, D.BEZIRKE, D.ORT, D.MAUER, D.BAEUME, D.WM, D.GEW, D.GEWN, D.UB, D.OSM] = await Promise.all([
    get('data/regeln.json'), get('data/ausgaben.json'), get('data/vornamen_2023.json'), get('data/badestellen.json'),
    get('data/bezirke.geojson'), get('data/ortsteile.geojson'), get('data/mauer.geojson'), get('data/baeume.json'),
    get('data/weihnachtsmaerkte.json'), get('data/gewaesser.geojson'), get('data/gewaesser_namen.json'), get('data/ubahn.json'),
    get('data/osm_bezirke.json', true).catch(() => null),
  ]);
  D.BF = new Map(D.UB.bahnhoefe.map((b) => [b.name, b]));
  texteEinsetzen();
  $('alt-bezirk').innerHTML = `<option value="">${t('bezirk_waehlen')}</option>` +
    D.BEZIRKE.features.map((f) => `<option>${esc(f.properties.name)}</option>`).join('');
  $('start').disabled = false;
  vergleichAusLink();
  startBildschirm(ausgabeAusLink() || ausgabeVonHeute());
  addEventListener('hashchange', () => { vergleichAusLink(); const a = ausgabeAusLink(); if (a) startBildschirm(a); });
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
Einfahrt.start(document.documentElement.dataset.thema);
$('start').textContent = t('laden');
$('start').addEventListener('click', () => (introGesehen() ? starteAusgabe(gewaehlt) : introZeigen(() => starteAusgabe(gewaehlt))));
$('intro-weiter').addEventListener('click', introWeiter);
$('r-name').addEventListener('input', () => {
  try { localStorage.setItem(NAME, $('r-name').value.trim()); } catch { /* egal */ }
  $('share-text').textContent = teilenText();
  $('share').textContent = t('teilen');
});
$('intro-skip').addEventListener('click', () => { introSchritt = 99; introWeiter(); });
$('wie').addEventListener('click', () => introZeigen(() => startBildschirm(gewaehlt)));
$('open-archive').addEventListener('click', archiv);
$('r-archive').addEventListener('click', archiv);
$('archiv-zurueck').addEventListener('click', () => startBildschirm(ausgabeVonHeute()));
$('archiv-liste').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-nr]');
  if (b) startBildschirm(D.AUSGABEN.ausgaben.find((a) => a.nr === Number(b.dataset.nr)));
});
$('answer-form').addEventListener('submit', antwortGeben);
$('answer').addEventListener('input', vorschlagZeigen);
$('feedback').addEventListener('click', (e) => {
  const k = e.target.closest('.vorschlag-knopf');
  if (!k) return;
  $('answer').value = k.querySelector('b').textContent;
  $('feedback').textContent = '';
  $('answer').focus();
});
$('alt-bezirk').addEventListener('change', (e) => e.target.value && GameMap.pickBezirk(e.target.value));
$('confirm').addEventListener('click', bestaetigen);
$('next').addEventListener('click', weiter);
$('s-regler').addEventListener('input', () => { const r = runden[aktuell]; if (r?.typ === 'schaetzen' && !r.fertig) schaetzenAnzeigen(r); });
$('s-regler').addEventListener('keydown', (e) => { if (e.key === 'Enter') schaetzenFertig(); });
$('s-ok').addEventListener('click', schaetzenFertig);
$('share').addEventListener('click', teilen);
laden().catch((err) => { $('start').textContent = t('ladefehler', { fehler: err.message }); });
