// Prüft Randfälle im Browser: Zeit läuft ab, Doppelklick auf „Weiter“, HTML als Antwort, Link eines Freundes,
// Korrektur vor dem Abgeben, eigene Antwort in der Liste, Punkte im Bezirks-Ranking, „So geht’s“ zum Durchklicken,
// Antwort im Feld bei Zeitende, Klick in „Alle Runden“, Grafik „Was sagt das über Berlin?“ zu jeder Runde.
// Start:  cd tests && npm install && npx playwright install chromium && npm run randfaelle
import { chromium } from 'playwright';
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
const browser = await chromium.launch({ headless: !process.env.SICHTBAR });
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

// 10) „Was sagt das über Berlin?“: Zu jeder Runde gibt es eine Grafik mit Zahlen aus den Daten
{
  const s = await neueSeite('#ausgabe-1');
  const boxen = await s.evaluate(() => D.AUSGABEN.ausgaben.map((a) => { const el = document.createElement('section'); Einsicht.zeigen(a.nr, el); return !el.hidden && /\d/.test(el.textContent) && el.querySelectorAll('.bars li').length >= 2; }));
  pruefe(boxen.every(Boolean), `Was sagt das über Berlin: ${boxen.filter(Boolean).length} von ${boxen.length} Runden mit Grafik`);
  pruefe(!s.fehler.length, `Grafiken: keine JavaScript-Fehler ${s.fehler.join(' | ')}`);
  await s.close();
}

await browser.close();
server.close();
if (probleme.length) { console.log(`\n${probleme.length} Problem(e).`); process.exit(1); }
console.log('\nAlles gut: keine Fehler.');
