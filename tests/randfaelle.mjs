// Prüft Randfälle im Browser: Zeit läuft ab, Doppelklick auf „Weiter“, HTML als Antwort, Link eines Freundes,
// Korrektur vor dem Abgeben, eigene Antwort in der Liste, Punkte im Bezirks-Ranking, „So geht’s“ zum Durchklicken,
// Antwort im Feld bei Zeitende, Klick in „Alle Runden“, Grafik „Was sagt das über Berlin?“ zu jeder Runde,
// Seite mit allen Grafiken, „Ohne Zeitdruck“, Karte endet über der Knopfleiste, 100 Punkte bei Bäumen sind selten,
// Auflösung der Bezirks-Fragen zeigt jeden Eintrag als Punkt und ganz Berlin, Erklärung auf dem Handy ohne Scrollen,
// Seen zählen nicht als Fluss, beim Malen zählt die Form und nicht die Zahl der Ecken, beim Laden springt nichts.
// Start:  cd tests && npm install && npx playwright install chromium && npm run randfaelle
import * as playwright from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const datei = path.join(WURZEL, url === '/' ? 'index.html' : url);
  if (!datei.startsWith(WURZEL) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' });
  fs.createReadStream(datei).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const basis = `http://127.0.0.1:${server.address().port}/`;
const motor = process.env.TEST_BROWSER || 'chromium';   // chromium, firefox oder webkit (Safari)
const browser = await playwright[motor].launch({ headless: !process.env.SICHTBAR });
const probleme = [];

// Neue Seite ohne Intro. window.__uhrVor(ms) stellt Date.now vor, damit der Zeitbalken sofort abläuft.
async function neueSeite(hash) {
  const seite = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  seite.fehler = [];
  seite.on('pageerror', (e) => seite.fehler.push(e.message));
  seite.on('console', (m) => { if (m.type() === 'error') seite.fehler.push(m.text()); });
  await seite.addInitScript(() => {
    window.__ohneIntro = true;
    const echt = Date.now.bind(Date);
    let vor = 0;
    Date.now = () => echt() + vor;
    window.__uhrVor = (ms) => { vor += ms; };
  });
  await seite.goto(basis + hash);
  await seite.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 10000 });
  await seite.click('#start');
  // beim ersten Mal kommt vorher die kurze Anleitung „So geht's“
  await seite.waitForSelector('#screen-intro:not([hidden]), #screen-zwischen:not([hidden])', { timeout: 8000 });
  if (await seite.isVisible('#screen-intro')) await seite.click('#intro-ueberspringen');
  return seite;
}
// warten, bis die nächste, noch offene Frage zu sehen ist (nicht mehr die alte, die gerade ausblendet)
const frageDa = (s) => s.waitForFunction(() => ergebnisse.length === aktuell && !document.querySelector('.screen.raus')
  && ['screen-nenne', 'screen-karte', 'screen-schaetzen'].some((id) => !document.getElementById(id).hidden), null, { timeout: 10000 });
// warten, bis die Frage beantwortet ist und der Schacht fertig gebohrt hat
const beantwortet = (s) => s.waitForFunction(() => ergebnisse.length > aktuell && !Schacht.laeuft(), null, { timeout: 20000 });
// Zeit ablaufen lassen: Uhr vorstellen, bis die Frage als beantwortet gilt (der Zeitbalken startet erst kurz nach der Frage)
async function zeitAb(s) {
  for (let n = 0; n < 30 && !(await s.evaluate(() => ergebnisse.length > aktuell)); n++) {
    await s.evaluate(() => window.__uhrVor(120000));
    await s.waitForTimeout(300);
  }
}
const weiterKnopf = (s) => s.evaluate(() => ({ nenne: '#next', karte: '#confirm', schaetzen: '#s-ok' })[runden[aktuell].typ]);
function pruefe(ok, text) { console.log(`${ok ? 'ok  ' : 'FEHLER'} ${text}`); if (!ok) probleme.push(text); }

// 1) Bei keiner Frage antworten: die Zeit läuft ab, jede Frage bekommt trotzdem Punkte, am Ende kommt das Ergebnis
{
  const s = await neueSeite('#ausgabe-1');
  for (let i = 0; i < 7; i++) {
    await frageDa(s);
    await s.waitForTimeout(300);
    if (await s.isVisible('#screen-schaetzen')) await s.click('#s-ok');
    else await zeitAb(s);
    await beantwortet(s);
    await s.click(await weiterKnopf(s));
  }
  await s.waitForSelector('#screen-result:not([hidden])', { timeout: 10000 });
  const punkte = await s.evaluate(() => ergebnisse.map((e) => e.punkte));
  pruefe(punkte.length === 7 && punkte.every(Number.isInteger), `Zeit läuft ab: 7 Ergebnisse (${punkte.join(', ')})`);
  pruefe(!s.fehler.length, `Zeit läuft ab: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  // „Schaffst du mehr?“ oben im Ergebnis startet die nächste noch offene Runde
  await s.click('#r-weiter-oben');
  await frageDa(s);
  pruefe(await s.evaluate(() => ausgabe.nr) === 2, 'Ergebnis: Knopf oben startet Runde #2');
  await s.close();
}

// 2) Doppelklick auf „Weiter“ darf keine Frage überspringen. 3) HTML in der Antwort wird nur als Text gezeigt.
{
  const s = await neueSeite('#ausgabe-1');
  await frageDa(s);
  await s.fill('#answer', '<img src=x onerror="window.__xss=1">Spandau');
  await s.keyboard.press('Enter');
  await s.waitForTimeout(500);
  pruefe(!(await s.evaluate(() => window.__xss)), 'HTML als Antwort wird nicht ausgeführt');
  pruefe((await s.textContent('#feedback')).includes('<img'), 'HTML als Antwort erscheint als Text');
  await s.fill('#answer', 'Spandau');
  await s.keyboard.press('Enter');
  await beantwortet(s);
  await s.dblclick('#next');
  await s.waitForTimeout(800);
  pruefe(await s.evaluate(() => aktuell) === 1, 'Doppelklick auf „Weiter“ geht genau eine Frage weiter');
  pruefe(!s.fehler.length, `Doppelklick und HTML: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

// 4) Link eines Freundes mit seinen Punkten: Herausforderung auf der Startseite, Vergleich im Ergebnis
{
  const s = await neueSeite('#ausgabe-1&p=10.20.30.40.50.60.70&n=Alex');
  for (let i = 0; i < 7; i++) {
    await frageDa(s);
    await s.waitForTimeout(300);
    if (await s.isVisible('#screen-schaetzen')) await s.click('#s-ok');
    else await zeitAb(s);
    await beantwortet(s);
    await s.click(await weiterKnopf(s));
  }
  await s.waitForSelector('#screen-result:not([hidden])', { timeout: 10000 });
  pruefe((await s.textContent('#r-vergleich')).includes('Alex'), 'Link eines Freundes: Vergleich im Ergebnis');
  pruefe(!s.fehler.length, `Link eines Freundes: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

// 5) Tippfehler: erstes Enter setzt den richtigen Namen ins Feld, erst das zweite gibt ab.
//    Danach steht die eigene Antwort mit ihrem Platz in der Liste, auch wenn sie nicht unter den Top 5 ist.
{
  const s = await neueSeite('#ausgabe-1');
  await frageDa(s);
  await s.fill('#answer', 'Kreuzbrg');
  await s.keyboard.press('Enter');
  await s.waitForTimeout(400);
  pruefe(await s.inputValue('#answer') === 'Kreuzberg' && await s.evaluate(() => ergebnisse.length === 0),
    'Tippfehler: „Kreuzbrg“ wird zu „Kreuzberg“, noch nicht abgegeben');
  pruefe((await s.textContent('#feedback')).includes('Kreuzberg'), 'Tippfehler: Hinweis nennt den richtigen Namen');
  await s.keyboard.press('Enter');
  await beantwortet(s);
  pruefe((await s.textContent('#i-fix')).includes('Kreuzbrg'), 'Tippfehler: Korrektur steht auch in der Auflösung');
  const eigene = await s.evaluate(() => [document.querySelectorAll('#i-bars li.luecke').length, document.querySelector('#i-bars li.hl')?.textContent || '']);
  pruefe(eigene[0] === 1 && /^\d+\. Kreuzberg/.test(eigene[1]), `Eigene Antwort mit Platz in der Liste (${eigene[1]})`);
  pruefe(!s.fehler.length, `Korrektur: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

// 6) Bezirks-Ranking nach Abstand zur richtigen Zahl, gleiche Zahl gleiche Punkte
{
  const s = await neueSeite('#ausgabe-1');
  const p = await s.evaluate(() => [punkteRang(0, 0, 43), punkteRang(7, 0, 43), punkteRang(43, 0, 43), punkteRang(39, 47, 0)]);
  pruefe(p.join() === '85,71,5,71', `Bezirks-Punkte nach Abstand (${p.join(', ')})`);
  await s.close();
}

// 7) „So geht’s“: drei Folien, Weiter blättert, die letzte startet die Runde
{
  const s = await browser.newPage({ viewport: { width: 390, height: 800 } });
  await s.addInitScript(() => { window.__ohneIntro = true; });
  await s.goto(basis + '#ausgabe-1');
  await s.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 10000 });
  await s.click('#start');
  await s.waitForSelector('#screen-intro:not([hidden])', { timeout: 8000 });
  const folien = await s.locator('#karussell .folie').count();
  for (let i = 0; i < folien; i++) { await s.click('#intro-weiter'); await s.waitForTimeout(700); }
  await s.waitForSelector('#screen-zwischen:not([hidden]), #screen-nenne:not([hidden])', { timeout: 8000 });
  pruefe(folien === 3, `„So geht’s“: ${folien} Folien, nach der letzten startet die Runde`);
  await s.close();
}

// 8) Zeit läuft ab, die richtige Antwort steht aber schon im Feld (nur Enter vergessen): Sie zählt.
{
  const s = await neueSeite('#ausgabe-1');
  await frageDa(s);
  await s.fill('#answer', 'Schmöckwitz');
  await zeitAb(s);
  const p = await s.evaluate(() => ergebnisse[0].punkte);
  pruefe(p === 100, `Zeit um mit Antwort im Feld: zählt (${p} Punkte)`);
  await s.close();
}

// 9) „Alle Runden“: Ein Klick auf eine Runde startet sie gleich
{
  const s = await neueSeite('#ausgabe-1');
  await frageDa(s);
  await s.evaluate(() => archiv());
  await s.click('#archiv-liste button[data-nr="3"]');
  await s.waitForFunction(() => ausgabe.nr === 3 && ['screen-nenne', 'screen-karte', 'screen-schaetzen', 'screen-zwischen'].some((id) => !document.getElementById(id).hidden), null, { timeout: 10000 });
  pruefe(true, 'Alle Runden: Klick auf Runde 3 startet sie direkt');
  await s.close();
}

// 10) „Was sagt das über Berlin?“: Zu jeder Runde gibt es eine Grafik mit Aussage, Zahlen, Quelle und CSV.
//     Karten und Zeitstrahl haben eine Beschreibung für Screenreader, kein Text hat einen vergessenen {Platzhalter}.
{
  const s = await neueSeite('#ausgabe-1');
  const boxen = await s.evaluate(() => D.AUSGABEN.ausgaben.map((a) => {
    const el = document.createElement('section');
    Einsicht.zeigen(a.nr, el);
    const bild = [...el.querySelectorAll('svg[role=img]')], balken = el.querySelectorAll('.bars li').length;
    const gut = !el.hidden && /\d/.test(el.querySelector('.einsicht-kopf').textContent + el.querySelector('.einsicht-text').textContent)
      && (balken >= 2 || bild.length > 0) && bild.every((b) => b.getAttribute('aria-label').length > 40 && b.querySelectorAll('path').length >= 4)
      && !/[{}]|undefined|NaN|einsicht\./.test(el.textContent) && !!el.querySelector('.einsicht-quelle a[href^="http"]');
    const zeilen = decodeURIComponent(el.querySelector('a.csv')?.href.split(',').slice(1).join(',') || '').trim().split('\n').length;
    return gut && zeilen > 10;
  }));
  pruefe(boxen.every(Boolean), `Was sagt das über Berlin: ${boxen.filter(Boolean).length} von ${boxen.length} Runden mit Grafik, Quelle und CSV`);
  // Die Aussage zu Runde 1 aus den Daten nachgezählt: U-Bahn vor allem im Westen, Tram vor allem im Osten
  const r1 = await s.evaluate(() => {
    const el = document.createElement('section');
    Einsicht.zeigen(1, el);
    const z = (liste, x) => liste.filter((h) => h.seite === x).length, B = D.UB.bahnhoefe, H = D.TRAM.halte;
    return { u: [z(B, 'West'), z(B, 'Ost')], h: [z(H, 'West'), z(H, 'Ost')], text: el.textContent };
  });
  pruefe(r1.u[0] + r1.u[1] === 175 && r1.text.includes(`${r1.u[0]} von 175`), `Runde 1: ${r1.u[0]} U-Bahnhöfe im früheren Westen, ${r1.u[1]} im Osten`);
  pruefe(r1.text.includes(`${r1.h[1]} von ${r1.h[0] + r1.h[1]}`), `Runde 1: ${r1.h[0]} Tram-Haltestellen im früheren Westen, ${r1.h[1]} im Osten`);
  // Die Erklärung zur letzten Frage: Der Bezirk ohne U-Bahnhof hat die meisten Tram-Haltestellen
  const [bezirk, halte, ohneBahn] = await s.evaluate(() => {
    const [b, n] = Object.entries(proBezirk('tram')).sort((x, y) => y[1] - x[1])[0];
    return [b, n, proBezirk('bahnhoefe')[b] === 0];
  });
  pruefe(ohneBahn, `Meiste Tram-Haltestellen: ${bezirk} (${halte}), dort gibt es keinen U-Bahnhof`);
  // Die 100 Kinder zu Runde 3 müssen zum echten Anteil der Top-10-Vornamen passen
  const [kinder, top, anteil] = await s.evaluate(() => {
    const el = document.createElement('section');
    Einsicht.zeigen(3, el);
    const n = Object.values(D.NAMES.names).map((g) => Object.values(g).reduce((x, v) => x + v[1], 0)).sort((a, b) => b - a);
    const summe = (a) => a.reduce((x, y) => x + y, 0);
    return [el.querySelectorAll('svg[role=img] path').length, el.querySelectorAll('svg[role=img] .k-kind1').length, (100 * summe(n.slice(0, 10))) / summe(n)];
  });
  pruefe(kinder === 100 && Math.abs(top - anteil) < 1, `Runde 3: ${top} von ${kinder} Kindern mit Top-10-Vornamen, genau ${anteil.toFixed(1)} %`);
  pruefe(!s.fehler.length, `Grafiken: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

// 11) Seite mit allen Grafiken: Link öffnet sie, die passende ist aufgeklappt, von dort lässt sich die Runde starten
{
  const s = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  await s.addInitScript(() => { window.__ohneIntro = true; });
  await s.goto(`${basis}#grafik-12`);
  await s.waitForSelector('#screen-grafiken:not([hidden]) details[data-nr="12"][open] svg', { timeout: 10000 });
  const anzahl = await s.locator('#grafiken-liste details').count(), offen = await s.locator('#grafiken-liste details[open]').count();
  pruefe(anzahl === 12 && offen === 1, `Alle Grafiken: ${anzahl} Stück, ${offen} aufgeklappt`);
  await s.click('details[data-nr="12"] .grafik-spielen');
  await s.click('#intro-ueberspringen');
  await s.waitForFunction(() => ausgabe?.nr === 12, null, { timeout: 5000 });
  pruefe(true, 'Alle Grafiken: „Runde 12 spielen“ startet Runde 12');
  await s.close();
}

// 12) „Ohne Zeitdruck spielen“: kein Zeitbalken, und auch nach langer Zeit läuft nichts ab
{
  const s = await neueSeite('#ausgabe-1');
  await frageDa(s);
  await s.evaluate(() => { startBildschirm(ersteRunde()); });
  await s.waitForSelector('#screen-start:not([hidden])');
  await s.check('#ohne-zeit');
  await s.click('#start');
  await frageDa(s);
  await s.evaluate(() => window.__uhrVor(600000));
  await s.waitForTimeout(700);
  pruefe(await s.isHidden('#timer-wrap') && await s.evaluate(() => ergebnisse.length === 0 && timer === null), 'Ohne Zeitdruck: kein Zeitbalken, die Frage bleibt offen');
  await s.close();
}

// 13) Die Karte endet über der Knopfleiste, damit der Süden Berlins nicht verdeckt ist
for (const [w, h] of [[1180, 800], [1440, 900], [390, 664], [360, 640], [375, 553]]) {
  const s = await neueSeite('#ausgabe-1');
  await s.setViewportSize({ width: w, height: h });
  await frageDa(s);
  await s.evaluate(() => { stoppeTimer(); aktuell = 6; ergebnisse = Array(6).fill({ punkte: 0 }); spieleRunde(); });
  await s.waitForFunction(() => sichtbar === 'screen-karte' && !document.querySelector('.screen.raus') && !!document.querySelector('#map path'), null, { timeout: 10000 });
  await s.waitForTimeout(700);
  const [unten, leiste] = await s.evaluate(() => [document.getElementById('map').getBoundingClientRect().bottom, document.querySelector('#screen-karte .knopf-leiste').getBoundingClientRect().top]);
  pruefe(unten <= leiste + 1, `Karte bei ${w} × ${h}: endet bei ${Math.round(unten)}, Knopfleiste ab ${Math.round(leiste)}`);
  await s.close();
}

// 14) 100 Punkte sind bei Bäumen selten, beim Badesee bringt die beste Antwort 60
{
  const s = await neueSeite('#ausgabe-2');
  const z = await s.evaluate(() => {
    const p = (spec) => { const r = baueRunde(spec); return r.liste.map((a) => nenneStufe(r, a).punkte); };
    const baum = p({ art: 'baum' });
    return { hundert: baum.filter((x) => x === 100).length, baeume: baum.length, see: Math.max(...p({ art: 'badesee' })) };
  });
  pruefe(z.hundert > 0 && z.hundert < z.baeume / 3, `Bäume: 100 Punkte für ${z.hundert} von ${z.baeume} Gattungen`);
  pruefe(z.see === 60, `Badesee: beste Antwort bringt ${z.see}`);
  await s.close();
}

// 15) Auflösung der Bezirks-Fragen: Ganz Berlin bleibt im Bild, jeder gezählte Eintrag ist ein Punkt.
//     Zwei Karten nacheinander auf einem kleinen Handy, die zweite ist niedriger.
{
  const s = await neueSeite('#ausgabe-1');
  await s.setViewportSize({ width: 360, height: 640 });
  await frageDa(s);
  for (const nr of [4, 6]) {
    await s.evaluate((n) => { stoppeTimer(); aktuell = n; ergebnisse = Array(n).fill({ punkte: 0 }); spieleRunde(); }, nr);
    await s.waitForFunction((n) => aktuell === n && sichtbar === 'screen-karte' && !wartend && !document.querySelector('.screen.raus') && !!document.querySelector('#map path'), nr, { timeout: 10000 });
    await s.waitForTimeout(700);
    await s.selectOption('#alt-bezirk', 'Lichtenberg');
    await s.click('#confirm');
    await beantwortet(s);
    await s.waitForTimeout(900);
    const z = await s.evaluate(() => {
      const m = document.getElementById('map').getBoundingClientRect(), { daten } = runden[aktuell].spec;
      return {
        daten,
        soll: Object.values(proBezirk(daten)).reduce((a, b) => a + b, 0),
        punkte: document.querySelectorAll('#map .datenpunkt').length,
        drin: [...document.querySelectorAll('#map .kiez')].map((e) => e.getBoundingClientRect())
          .every((r) => r.top >= m.top && r.bottom <= m.bottom && r.left >= m.left && r.right <= m.right),
        legende: document.getElementById('karten-legende').innerText.replace(/\s+/g, ' ').trim(),
      };
    });
    pruefe(z.punkte === z.soll && z.drin, `Auflösung ${z.daten}: ${z.punkte} Punkte, ganz Berlin ${z.drin ? 'im Bild' : 'NICHT im Bild'} (${z.legende})`);
  }
  pruefe(!s.fehler.length, `Auflösung: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

// 16) Handy: Nach jeder Fragenart stehen Punkte und Erklärung gleich im Bild, über der Knopfleiste
for (const [w, h] of [[390, 664], [360, 640]]) {
  const s = await neueSeite('#ausgabe-1');
  await s.setViewportSize({ width: w, height: h });
  await frageDa(s);
  const sichtbar = [];
  for (const [nr, bild, knopf] of [[0, 'screen-nenne'], [3, 'screen-schaetzen', '#s-ok'], [4, 'screen-karte', '#confirm']]) {
    if (nr) await s.evaluate((n) => { stoppeTimer(); aktuell = n; ergebnisse = Array(n).fill({ punkte: 0 }); spieleRunde(); }, nr);
    await s.waitForFunction((id) => !document.getElementById(id).hidden && !document.querySelector('.screen.raus'), bild, { timeout: 10000 });
    await s.waitForTimeout(700);
    if (bild === 'screen-karte') await s.selectOption('#alt-bezirk', 'Lichtenberg');
    if (knopf) await s.click(knopf); else { await s.fill('#answer', 'Lichtenrade'); await s.press('#answer', 'Enter'); }
    await beantwortet(s);
    await s.waitForTimeout(1200);
    sichtbar.push(await s.evaluate(() => {
      const kasten = (e) => e.getBoundingClientRect();
      const leiste = [...document.querySelectorAll('.knopf-leiste')].find((e) => e.offsetParent);
      return kasten(document.querySelector('.score')).top >= 0 && kasten(document.getElementById('i-text')).bottom <= kasten(leiste).top + 14;
    }));
  }
  pruefe(sichtbar.every(Boolean), `Handy ${w} × ${h}: Erklärung ohne Scrollen im Bild (Nenne, Schätzen, Karte: ${sichtbar.map((x) => (x ? 'ja' : 'NEIN')).join(', ')})`);
  await s.close();
}

// 17) Seen und Flüsse sind getrennt: Der Müggelsee ist kein Fluss und die Spree kein See, und das Spiel sagt es auch so.
for (const [hash, nr, eingabe, antwort] of [['#ausgabe-2', 5, 'Müggelsee', /Großer Müggelsee“ ist kein Fluss/], ['#ausgabe-6', 4, 'Spree', /Spree“ ist kein See/]]) {
  const s = await neueSeite(hash);
  await frageDa(s);
  await s.evaluate((n) => { stoppeTimer(); aktuell = n; ergebnisse = Array(n).fill({ punkte: 0 }); spieleRunde(); }, nr);
  await s.waitForFunction((n) => aktuell === n && sichtbar === 'screen-nenne' && !document.querySelector('.screen.raus'), nr, { timeout: 10000 });
  await s.waitForTimeout(400);
  await s.fill('#answer', eingabe);
  await s.press('#answer', 'Enter');
  const text = await s.textContent('#feedback'), offen = await s.evaluate(() => ergebnisse.length === aktuell);
  pruefe(offen && antwort.test(text), `${eingabe} zählt hier nicht: „${text}“`);
  if (nr === 5) {
    const beides = await s.evaluate(() => [['F', 'Gosener Kanal'], ['S', 'Seddinsee']].map(([typ, name]) => {
      const r = baueRunde({ art: 'gewaesser', typ });
      return Match.find(name, r.antworten, r.slang, r.teile)?.label;
    }));
    pruefe(beides.every((x) => x === 'Gosener Kanal mit Seddinsee'), `Gosener Kanal zählt als Kanal, Seddinsee als See (${beides.join(', ')})`);
  }
  await s.close();
}

// 18) Grenze malen: Es zählt die Form und nicht, wie viele Ecken die Grenze in den Daten hat
{
  const s = await neueSeite('#ausgabe-2');
  const [wenig, viel] = await s.evaluate(() => {
    const g = D.ORT.features.find((f) => f.properties.name === 'Prenzlauer Berg').geometry;
    // Dieselbe Form, nur auf der ersten Hälfte mit neun Punkten zusätzlich auf jeder Strecke
    const dichter = (r) => r.flatMap((p, i) => (i && i < r.length / 2 ? [...Array(9)].map((_, k) => r[i - 1].map((v, j) => v + ((p[j] - v) * (k + 1)) / 10)) : []).concat([p]));
    const kreis = [...Array(40)].map((_, k) => L.latLng(52.54 + Math.sin(k / 6.4) * 0.015, 13.43 + Math.cos(k / 6.4) * 0.025));
    return [g, { type: 'MultiPolygon', coordinates: g.coordinates.map((p) => p.map(dichter)) }].map((x) => GameMap.umrissAbstand(kreis, x).km);
  });
  pruefe(wenig > 0.1 && Math.abs(wenig - viel) < 0.005, `Grenze malen: ${Math.round(wenig * 1000)} m daneben, mit mehr Ecken ${Math.round(viel * 1000)} m`);
  await s.close();
}

// 19) Beim Laden steht erst nur der Name da, danach springt nichts (Layout-Sprünge meldet nur Chrome)
{
  const s = await browser.newPage({ viewport: { width: 412, height: 823 } });
  await s.addInitScript(() => {
    window.__ohneIntro = true;
    window.__sprung = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__sprung += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await s.route('**/js/game.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1000)); await r.continue(); });
  const offen = s.goto(basis);
  await s.waitForSelector('#ladebild .logo');
  const zuFrueh = await s.isVisible('#oben');
  await offen;
  await s.waitForSelector('#start:not([disabled])');
  await s.waitForTimeout(800);
  const sprung = await s.evaluate(() => window.__sprung);
  pruefe(!zuFrueh && !(await s.isVisible('#ladebild')) && sprung < 0.01, `Laden: erst der Name, dann die Startseite, Sprung ${sprung.toFixed(3)}`);
  await s.close();
}

await browser.close();
server.close();
if (probleme.length) { console.log(`\n${probleme.length} Problem(e).`); process.exit(1); }
console.log('\nAlles gut: keine Fehler.');
