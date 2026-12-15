// Antworten prüfen ohne KI: normalisieren, Tippfehler erlauben, Synonyme.
// Wird von game.js genutzt: Match.find(eingabe, antwortliste, synonyme)

const Match = (() => {
  // "Großer Müggelsee" -> "grossermueggelsee"
  function normalize(text) {
    return text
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
  function allowedTypos(word) {
    if (word.length < 5) return 0;
    if (word.length <= 6) return 1;
    return 2;
  }

  // answers: Map normalisierter Schlüssel -> {label, count}
  // slang: {"pberg": "prenzlauerberg", ...} (bereits normalisiert), auch automatische Kurzformen
  // Rückgabe: {key, label, count, via} oder null. via = "exakt" | "slang" | "tippfehler"
  function find(input, answers, slang = {}) {
    let key = normalize(input);
    if (!key) return null;
    if (answers.has(key)) return { key, ...answers.get(key), via: 'exakt' };
    if (slang[key] && answers.has(slang[key])) return { key: slang[key], ...answers.get(slang[key]), via: 'slang' };

    const max = allowedTypos(key);
    let best = null;
    for (const [k, a] of answers) {
      if (Math.abs(k.length - key.length) > max) continue;
      const d = distance(key, k);
      if (d <= max && (!best || d < best.d || (d === best.d && a.count > best.count))) {
        best = { key: k, ...a, d };
      }
    }
    return best ? { ...best, via: 'tippfehler' } : null;
  }

  return { normalize, distance, find };
})();
