// Antworten prüfen ohne KI: normalisieren, Tippfehler erlauben, Synonyme.
// Wird von game.js genutzt: Match.find(eingabe, antwortliste, synonyme)

const Match = (() => {
  // "Großer Müggelsee" -> "grossermueggelsee"
  function normalize(text) {
    return text
      .replace(/str\.?(?=$|[\s\-/,)])/gi, 'straße') // "Leinestr." -> "Leinestraße"
      .replace(/pl\.?(?=$|[\s\-/,)])/gi, 'platz')   // "Hermannpl." -> "Hermannplatz"
      .toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, '') // Akzente: é -> e
      .replace(/[^a-z0-9]/g, '');                         // Leerzeichen, Bindestriche, Satzzeichen
  }

  // Levenshtein-Abstand: wie viele Buchstaben muss man ändern, einfügen oder löschen?
  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // Wie viele Tippfehler sind erlaubt? Kurze Wörter: keine (sonst wird "Mia" zu "Mira").
  // Vornamen sind strenger (streng): viele Namen sind sich ähnlich, und jeder ist ein eigener Name.
  function allowedTypos(word, streng) {
    if (word.length < 5) return 0;
    if (streng) return word.length >= 9 ? 2 : word.length >= 6 ? 1 : 0;
    if (word.length <= 7) return 1;
    return 2;
  }

  // Wörter, die allein nichts verraten: "Rathaus" oder "Platz" soll nicht schon als Bahnhof zählen
  const ALLEIN_ZU_WENIG = new Set(['strasse', 'platz', 'allee', 'damm', 'weg', 'ufer', 'bruecke', 'chaussee', 'bahnhof', 'rathaus',
    'park', 'garten', 'dorf', 'heim', 'kanal', 'graben', 'see', 'alt', 'neu', 'nord', 'sued', 'ost', 'west', 'mitte', 'berlin',
    'grosser', 'grosse', 'kleiner', 'kleine', 'unter', 'campus', 'fuer', 'der', 'die', 'das', 'den']);
  const FUELLWORT = new Set(['mit', 'am', 'an', 'im', 'und', 'der', 'die', 'das', 'den', 'von', 'zum', 'zur', 'fuer', 'unter']);
  const ENDUNG = /(strasse|platz|allee|damm|weg|ufer|bruecke|chaussee)$/;

  // Teilnamen eines Labels: "Osloer Straße" -> "osloer", "Karl-Bonhoeffer-Nervenklinik" -> "karlbonhoeffer", "bonhoeffer", …
  // "Hermannstraße" -> "hermann". Nur zusammenhängende Wörter, nie das ganze Label.
  function teilnamen(label) {
    const woerter = label.replace(/\(.*?\)/g, ' ').split(/[\s\-/]+/).map(normalize).filter(Boolean);
    const teile = new Set();
    for (let i = 0; i < woerter.length; i++) {
      if (FUELLWORT.has(woerter[i])) continue;
      for (let j = i + 1; j <= woerter.length; j++) {
        if (i === 0 && j === woerter.length) continue;
        if (FUELLWORT.has(woerter[j - 1])) continue;
        teile.add(woerter.slice(i, j).join(''));
      }
      const stamm = woerter[i].replace(ENDUNG, '');
      if (stamm !== woerter[i]) teile.add(woerter.slice(0, i).join('') + stamm);
    }
    return [...teile].filter((k) => k.length >= 4 && !/\d/.test(k) && !ALLEIN_ZU_WENIG.has(k));
  }

  // answers: Map normalisierter Schlüssel -> {label, count}
  // slang: {"pberg": "prenzlauerberg", ...} (bereits normalisiert), auch automatische Kurzformen
  // teile: Map Teilname -> [Schlüssel, …] (aus teilnamen), nur für Orte, nicht für Vornamen
  // Rückgabe: {key, label, count, via} oder null. via = "exakt" | "slang" | "teil" | "tippfehler"
  // Passt ein Teilname auf mehrere Antworten: {mehrdeutig: true}. Die Namen verraten wir nicht.
  // Unterscheiden sich zwei Namen nur am Ende (Theodor/Theodora, Mario/Maria), sind es zwei verschiedene Namen
  // (nur hinten etwas mehr oder weniger, oder nur der letzte Buchstabe anders)
  function nurEndung(a, b) {
    if (a.startsWith(b) || b.startsWith(a)) return true;
    return a.length === b.length && a.slice(0, -1) === b.slice(0, -1);
  }

  // streng: für Vornamen. Dann auch keine Korrektur, wenn nur hinten etwas fehlt oder dazukommt
  // („Theodora“ ist ein anderer Name als „Theodor“, „Mario“ ein anderer als „Maria“).
  function find(input, answers, slang = {}, teile = null, { streng = false } = {}) {
    const key = normalize(input);
    if (!key) return null;
    if (answers.has(key)) return { key, ...answers.get(key), via: 'exakt' };
    if (slang[key] && answers.has(slang[key])) return { key: slang[key], ...answers.get(slang[key]), via: 'slang' };
    const passend = teile && teile.get(key);
    if (passend) {
      if (passend.length > 1) return { mehrdeutig: true };
      return { key: passend[0], ...answers.get(passend[0]), via: 'teil' };
    }

    const max = allowedTypos(key, streng);
    let best = null;
    for (const [k, a] of answers) {
      if (Math.abs(k.length - key.length) > max) continue;
      if (streng && nurEndung(k, key)) continue;
      const d = distance(key, k);
      if (d <= max && (!best || d < best.d || (d === best.d && a.count > best.count))) {
        best = { key: k, ...a, d };
      }
    }
    if (best) return { ...best, via: 'tippfehler' };

    // Teilname mit Tippfehler („Osler“ -> Osloer Straße), nur wenn er eindeutig ist
    if (!teile) return null;
    let naechster = null;
    for (const [k, schluessel] of teile) {
      if (Math.abs(k.length - key.length) > max) continue;
      const d = distance(key, k);
      if (d > max) continue;
      if (!naechster || d < naechster.d) naechster = { d, schluessel: [...schluessel] };
      else if (d === naechster.d) naechster.schluessel = [...new Set([...naechster.schluessel, ...schluessel])];
    }
    if (!naechster) return null;
    if (naechster.schluessel.length > 1) return { mehrdeutig: true };
    return { key: naechster.schluessel[0], ...answers.get(naechster.schluessel[0]), via: 'tippfehler' };
  }

  return { normalize, distance, teilnamen, find };
})();
