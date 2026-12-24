// Spielt alle 12 Runden im Browser durch, nur mit der Tastatur, und meldet JavaScript-Fehler und Lücken in den Erklärungen.
// Start:  cd tests && npm install && npx playwright install chromium && npm test
// Optional: RUNDEN=1,5 npm test   (nur diese Runden)   ·   SICHTBAR=1 npm test   (Browser-Fenster zeigen)
import * as playwright from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// Kleiner Webserver für den Projektordner (das Spiel lädt seine Daten per fetch)
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const datei = path.join(WURZEL, url === '/' ? 'index.html' : url);
  if (!datei.startsWith(WURZEL) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' });
  fs.createReadStream(datei).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const basis = `http://127.0.0.1:${server.address().port}/`;

const runden = (process.env.RUNDEN || '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number);
const motor = process.env.TEST_BROWSER || 'chromium';   // chromium, firefox oder webkit (Safari)
const browser = await playwright[motor].launch({ headless: !process.env.SICHTBAR });
const seite = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const fehler = [];
let aktuelleRunde = 0;
seite.on('pageerror', (e) => fehler.push(`Runde ${aktuelleRunde}: ${e.message}`));
seite.on('console', (m) => { if (m.type() === 'error') fehler.push(`Runde ${aktuelleRunde}: ${m.text()}`); });
await seite.addInitScript(() => { window.__ohneIntro = true; });   // Intro überspringen (Testschalter, kein Speicher)

// Wartet auf einen Zustand im Spiel. Kommt er nicht, steht in der Meldung, wo das Spiel gerade ist.
async function bis(was, test, wert) {
  try { await seite.waitForFunction(test, wert, { timeout: 15000 }); } catch {
    const lage = await seite.evaluate(() => `Bildschirm ${document.querySelector('.screen:not([hidden])')?.id}, Frage ${aktuell + 1}, ${ergebnisse.length} beantwortet, Fokus auf „${document.activeElement.id}“`);
    throw new Error(`Runde ${aktuelleRunde}: warte vergeblich auf „${was}“. ${lage}. ${fehler.join(' | ')}`);
  }
}

for (const nr of runden) {
  aktuelleRunde = nr;
  await seite.goto('about:blank');
  await seite.goto(`${basis}#ausgabe-${nr}`);
  await seite.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 10000 });
  await seite.focus('#start'); await seite.keyboard.press('Enter');
  await seite.waitForTimeout(500);
  if (await seite.isVisible('#screen-intro')) { await seite.focus('#intro-ueberspringen'); await seite.keyboard.press('Enter'); }
  const punkte = [];
  for (let i = 0; i < 7; i++) {
    // Die neue Frage steht da, die alte ist ganz ausgeblendet
    await bis(`Frage ${i + 1}`, (n) => aktuell === n && ergebnisse.length === n && !document.querySelector('.screen.raus')
      && ['screen-nenne', 'screen-karte', 'screen-schaetzen'].some((id) => !document.getElementById(id).hidden), i);
    await seite.waitForTimeout(400);
    const bild = await seite.evaluate(() => document.querySelector('.screen:not([hidden])').id);
    if (bild === 'screen-nenne') {
      const antwort = await seite.evaluate(() => runden[aktuell].liste.at(-1).label);   // eine gültige Antwort aus den Daten
      await seite.fill('#answer', antwort); await seite.keyboard.press('Enter');
    } else if (bild === 'screen-schaetzen') {
      await seite.focus('#s-regler'); await seite.keyboard.press('ArrowRight'); await seite.keyboard.press('Enter');
    } else {
      const malen = await seite.evaluate(() => !!runden[aktuell].malen);
      for (let versuch = 0; versuch < 4; versuch++) {   // die Karte ist nach dem Einblenden erst nach einem Moment bereit
        await seite.waitForTimeout(300);
        await seite.focus('#map');
        if (malen) {
          for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown']) { await seite.keyboard.press(' '); await seite.keyboard.press(k); await seite.waitForTimeout(80); }
          await seite.keyboard.press(' '); await seite.keyboard.press('Enter');
        } else await seite.keyboard.press('Enter');
        await seite.waitForTimeout(150);
        if (!(await seite.evaluate(() => document.getElementById('confirm').disabled))) break;
      }
      if (await seite.evaluate(() => document.getElementById('confirm').disabled)) throw new Error(`Runde ${nr}, Frage ${i + 1}: Karte per Tastatur nicht beantwortbar`);
      await seite.focus('#confirm'); await seite.keyboard.press('Enter');
    }
    await bis(`Antwort ${i + 1}`, (n) => ergebnisse.length === n + 1 && !Schacht.laeuft(), i);
    punkte.push(await seite.evaluate(() => ergebnisse.at(-1).punkte));
    await seite.waitForTimeout(300);
    // Jede Antwort hat eine Erklärung ohne Lücken: kein vergessener Platzhalter, kein „undefined“
    const text = await seite.evaluate(() => ['i-head', 'i-text', 'i-bars', 'i-extra', 'i-source'].map((id) => document.getElementById(id).textContent.trim()));
    if (!text[1] || /[{}]|undefined|NaN|\be_\w/.test(text.join(' '))) fehler.push(`Runde ${nr}, Frage ${i + 1}: Lücke in der Erklärung „${text.join(' · ').slice(0, 200)}“`);
    // Nach jeder Antwort soll der Fokus auf „Weiter“ stehen, damit Enter weiterführt
    const fokus = await seite.evaluate(() => document.activeElement.id);
    if (!['next', 'confirm', 's-ok'].includes(fokus)) fehler.push(`Runde ${nr}, Frage ${i + 1}: Fokus nach der Antwort auf „${fokus || 'nichts'}“ statt auf Weiter`);
    await seite.keyboard.press('Enter');
    await seite.waitForTimeout(300);
  }
  await bis('Ergebnis', () => !document.getElementById('screen-result').hidden);
  console.log(`Runde ${nr}: ${punkte.join(' + ')} = ${punkte.reduce((a, b) => a + b, 0)} Punkte`);
}

await browser.close();
server.close();
if (fehler.length) { console.error('FEHLER:\n' + fehler.join('\n')); process.exit(1); }
console.log('Alles gut: keine Fehler.');
