// Handgezeichnete Bilder zu jeder Frage. Sie liegen oben rechts in der Ecke, leicht hinter dem Text.
// Jedes Bild wird aus derselben Zeichnung dreimal gebaut:
//   1. Farbe: Flächen wie mit Aquarell, leicht verschoben und mit unruhigem Rand
//   2. Tinte: dieselben Formen als zittrige Stiftlinie, dazu Schraffuren
//   3. Klar: Schrift, die lesbar bleiben soll
// Klassen in der Zeichnung: nf = nur Farbe, nt = nur Tinte, s = feine Schraffur, klar = obenauf ohne Filter.
// Alles als SVG (viewBox 0 0 240 240), keine Bilddateien.

const Skizzen = (() => {
  const schatten = (cx = 120, cy = 228, rx = 82) => `<ellipse class="nf" cx="${cx}" cy="${cy}" rx="${rx}" ry="7" fill="#1b2430" opacity=".12"/>`;
  const boden = (y = 228, x0 = 24, x1 = 216) => `<path class="nt" d="M${x0} ${y} q${(x1 - x0) / 2} 3 ${x1 - x0} -1"/>`;

  // Schraffur: schräge Striche in einem Rechteck
  function schraffur(x, y, w, h, abstand = 7) {
    let d = '';
    for (let i = 0; i < w + h; i += abstand) {
      const x0 = x + Math.max(0, i - h), y0 = y + Math.min(h, i);
      const x1 = x + Math.min(w, i), y1 = y + Math.max(0, i - w);
      d += `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
    return `<path class="nt s" d="${d}"/>`;
  }

  // ---- U-Bahn-Schild wie am Alexanderplatz: Stahlrahmen, blau leuchtender Kasten ----
  function ubahn({ name = '', linie = '', farbe = '#224f86' } = {}) {
    const g = name.length > 16 ? 11 : name.length > 12 ? 13 : 15;
    const unten = linie
      ? `<rect x="98" y="110" width="44" height="22" rx="4" fill="${farbe}"/>
         <text class="klar" x="120" y="126.5" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${linie}</text>`
      : `<text class="klar" x="120" y="126" text-anchor="middle" font-size="${g}" font-weight="600" fill="#fff">${name}</text>`;
    return `${schatten(120, 228, 70)}
      <circle class="nf" cx="120" cy="92" r="92" fill="#7fb2ff" opacity=".28"/>
      <rect x="54" y="140" width="12" height="88" rx="2" fill="#4a525b"/>
      <rect x="174" y="140" width="12" height="88" rx="2" fill="#4a525b"/>
      ${schraffur(60, 146, 6, 80, 6)}${schraffur(180, 146, 6, 80, 6)}
      <rect x="42" y="44" width="156" height="104" rx="14" fill="#3b434c"/>
      <rect x="52" y="54" width="136" height="84" rx="6" fill="#1d6fe0"/>
      <rect class="nf" x="56" y="57" width="128" height="20" rx="4" fill="#fff" opacity=".22"/>
      <rect class="nf" x="52" y="118" width="136" height="20" rx="4" fill="#0a3f99" opacity=".5"/>
      <text class="klar" x="120" y="101" text-anchor="middle" font-size="40" font-weight="700" fill="#fff">U</text>
      ${unten}
      <path class="nt s" d="M190 52 l6 6 M190 62 l6 6 M190 72 l6 6 M190 82 l6 6 M190 92 l6 6 M190 102 l6 6 M190 112 l6 6 M190 122 l6 6 M190 132 l6 6"/>
      <path class="nt" d="M24 228 h70 M146 228 h70"/>`;
  }

  // ---- Gefaltete Stadtkarte, wahlweise mit Stift ----
  function karte(inhalt, stift) {
    return `${schatten(120, 216, 96)}
      <path d="M20 54 l66 -18 l68 18 l66 -18 v156 l-66 18 l-68 -18 l-66 18 z" fill="#fbf3e2"/>
      <path d="M86 36 v156 l68 18 v-156 z" fill="#efe2c6"/>
      ${schraffur(92, 150, 58, 56, 11)}
      <path class="nt" d="M86 36 v156 M154 54 v156"/>
      <path d="M30 92 l180 -30" stroke="#e0cfa8" stroke-width="6" fill="none"/>
      <path d="M40 172 l170 -22" stroke="#e0cfa8" stroke-width="6" fill="none"/>
      <path class="nt s" d="M30 92 l180 -30 M40 172 l170 -22 M70 50 l18 150 M182 62 l-10 140"/>
      <path d="M152 160 q20 -6 40 6 q-6 20 -30 18 q-14 -10 -10 -24 z" fill="#9bd38a"/>
      ${inhalt}
      ${stift ? `<g transform="translate(${stift[0]} ${stift[1]}) rotate(38)">
        <rect x="-8" y="-84" width="16" height="74" fill="#f5b62d"/>
        <path class="nt s" d="M-3 -82 v70 M3 -82 v70"/>
        <rect x="-8" y="-100" width="16" height="16" rx="3" fill="#ff8fa8"/>
        <rect x="-8" y="-86" width="16" height="5" fill="#c9d0d7"/>
        <path d="M-8 -10 l8 18 l8 -18 z" fill="#f2d2a0"/>
        <path d="M-3 0 l3 8 l3 -8 z" fill="#2b3036"/></g>` : ''}`;
  }

  const S = {
    // ---- Arschbombe vom Steg ins Wasser ----
    sprung: `
      <path d="M0 178 q30 -10 60 0 t60 0 t60 0 t60 0 v62 h-240 z" fill="#4aa8e0"/>
      <path class="nf" d="M0 200 q30 -8 60 0 t60 0 t60 0 t60 0 v40 h-240 z" fill="#2a7cc0" opacity=".6"/>
      <path class="nt s" d="M18 204 q14 -5 28 0 M150 214 q16 -5 32 0 M86 226 q14 -5 28 0 M196 196 q10 -4 20 0"/>
      <rect x="168" y="104" width="72" height="9" fill="#c99a5a"/>
      <path d="M180 113 v70 M226 113 v70" stroke="#8a6238" stroke-width="7" fill="none"/>
      <path class="nt" d="M180 113 v70 M226 113 v70"/>
      <path d="M70 180 l-12 -34 l22 20 l6 -42 l14 40 l12 -50 l10 50 l16 -40 l4 44 l20 -26 l-8 38 z" fill="#e6f6ff"/>
      <path class="nt s" d="M84 176 l4 -16 M100 176 l2 -22 M140 176 l-2 -18"/>
      <circle cx="56" cy="128" r="4" fill="#bfe9ff"/><circle cx="64" cy="104" r="3" fill="#bfe9ff"/><circle cx="176" cy="90" r="3" fill="#bfe9ff"/>
      <g transform="translate(0 -6)">
        <circle cx="108" cy="104" r="30" fill="#f6c39c"/>
        <path d="M80 112 a30 30 0 0 0 52 16 q-20 -6 -30 -24 z" fill="#e8402f"/>
        <path class="nt s" d="M88 122 l8 -8 M96 128 l10 -10 M108 132 l8 -8"/>
        <ellipse cx="124" cy="102" rx="28" ry="13" transform="rotate(-38 124 102)" fill="#f6c39c"/>
        <path d="M140 80 l6 2 l-2 44 l-10 0 z" fill="#f6c39c"/>
        <ellipse cx="146" cy="128" rx="12" ry="6" fill="#f6c39c"/>
        <path d="M104 80 q10 24 38 22" fill="none" stroke="#f6c39c" stroke-width="11" stroke-linecap="round"/>
        <path class="nt" d="M100 76 q8 20 26 25 M110 86 q12 16 32 16"/>
        <circle cx="96" cy="58" r="19" fill="#f6c39c"/>
        <path d="M78 56 q-2 -24 20 -22 q16 2 16 14 q-10 -6 -18 -2 q-8 -2 -18 10 z" fill="#6b4226"/>
        <path class="nt" d="M100 58 q3 3 6 0 M114 60 q4 2 0 6 M98 68 q6 4 10 0"/>
        <ellipse class="nf" cx="98" cy="64" rx="4" ry="2.5" fill="#ff8f8f" opacity=".7"/>
        <path class="nt" d="M62 50 v-14 M74 38 v-16 M150 40 v-16 M164 52 v-14"/>
      </g>`,

    // ---- Prellbock am Ende der Strecke ----
    prellbock: `${schatten()}
      <g fill="#8a7259">${[10, 42, 74, 106, 138].map((x) => `<rect x="${x}" y="206" width="18" height="24" rx="2"/>`).join('')}</g>
      <path d="M0 208 H240 M0 222 H240" stroke="#9aa3ab" stroke-width="5" fill="none"/>
      <path class="nt" d="M0 206 H240 M0 210 H240 M0 220 H240 M0 224 H240"/>
      <path d="M150 128 h70 v86 h-70 z" fill="#4a525b"/>
      ${schraffur(152, 150, 66, 60, 7)}
      <path d="M152 212 L186 130 M218 212 L184 130" stroke="#2b3036" stroke-width="6" fill="none"/>
      <rect x="138" y="116" width="94" height="32" rx="4" fill="#fff"/>
      <g fill="#e8402f"><path d="M138 116 h18 l-12 32 h-6 z"/><path d="M170 116 h18 l-12 32 h-18 z"/><path d="M202 116 h18 l-12 32 h-18 z"/></g>
      <circle cx="185" cy="96" r="11" fill="#ff4a3d"/>
      <circle class="nf" cx="185" cy="96" r="26" fill="#ff4a3d" opacity=".2"/>
      <path class="nt" d="M168 84 l-8 -8 M202 84 l8 -8 M185 78 v-10"/>
      <rect x="182" y="106" width="6" height="10" fill="#2b3036"/>
      <path class="nt s" d="M20 160 h60 M40 176 h70 M10 190 h40"/>`,

    // ---- Berliner Straßenlinde mit Baumscheibe und Bügel ----
    baum: `${schatten()}
      <rect x="18" y="214" width="204" height="14" rx="3" fill="#cfc8bb"/>
      <path class="nt s" d="M44 214 v14 M80 214 v14 M160 214 v14 M196 214 v14"/>
      <ellipse cx="120" cy="214" rx="38" ry="6" fill="#7a5a3c"/>
      <path d="M108 214 q4 -40 -2 -70 h26 q-8 30 -4 70 z" fill="#8a5e3c"/>
      ${schraffur(120, 150, 10, 60, 6)}
      <path class="nt" d="M112 200 q4 -14 0 -28 M124 186 q-3 -16 2 -30"/>
      <path class="nf" d="M116 140 q-16 -10 -26 -28 M124 134 q14 -10 22 -28" stroke="#6b4429" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M86 214 q0 -30 34 -30 q34 0 34 30" fill="none" stroke="#5b6670" stroke-width="5"/>
      <path d="M120 20 c40 -4 64 26 60 54 c24 10 22 50 -6 56 c-6 22 -40 26 -54 14 c-18 14 -50 8 -54 -14 c-28 -6 -30 -42 -6 -54 c-4 -30 24 -58 60 -56 z" fill="#4c9a4c"/>
      <path class="nf" d="M118 28 c32 -2 50 20 48 44 c18 8 16 36 -6 40 c-8 16 -32 18 -42 8 c-16 10 -40 4 -42 -12 c-20 -6 -20 -32 -2 -40 c-2 -24 20 -42 44 -40 z" fill="#74bd5c"/>
      <path class="nf" d="M100 38 c22 -10 44 0 46 20 c-14 -8 -32 -8 -46 -20 z M70 82 c8 -14 26 -16 34 -6 c-14 2 -24 4 -34 6 z" fill="#b5e08a"/>
      <path class="nt s" d="M150 120 l10 -10 M140 128 l12 -12 M126 132 l14 -14 M70 116 l10 -10 M62 108 l8 -8 M176 96 l6 -6"/>
      <g fill="#d6f0a0">${[[88, 58], [140, 56], [112, 94], [156, 104], [76, 108], [128, 128]].map(([x, y]) => `<path d="M${x} ${y} q5 -8 10 0 q-1 7 -5 10 q-4 -3 -5 -10 z"/>`).join('')}</g>`,

    // ---- Kinderwagen für Babynamen ----
    wagen: `${schatten()}
      <path d="M150 104 l26 -42 h18" fill="none" stroke="#5d6772" stroke-width="6" stroke-linecap="round"/>
      <path d="M44 104 c0 -56 40 -76 76 -76 v76 z" fill="#3a78c0"/>
      <path class="nt" d="M60 104 c0 -44 30 -62 60 -64 M80 104 c2 -30 20 -46 40 -48 M98 104 c2 -18 12 -28 22 -30"/>
      <path d="M40 104 h140 c0 44 -30 64 -70 64 c-40 0 -70 -20 -70 -64 z" fill="#e8553e"/>
      ${schraffur(120, 124, 50, 36, 7)}
      <path class="nf" d="M48 110 h124" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
      <path class="nt s" d="M60 132 q50 16 100 0" stroke-dasharray="4 6"/>
      <path d="M78 168 l-6 18 M142 168 l6 18" stroke="#5d6772" stroke-width="5" stroke-linecap="round" fill="none"/>
      ${[[70, 198], [150, 198]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="22" fill="#3a3f47"/><circle cx="${x}" cy="${y}" r="14" fill="#d5dbe0"/><circle cx="${x}" cy="${y}" r="4" fill="#5d6772"/><path class="nt s" d="M${x - 14} ${y} h28 M${x} ${y - 14} v28 M${x - 10} ${y - 10} l20 20 M${x + 10} ${y - 10} l-20 20"/>`).join('')}
      <path d="M178 30 c4 -10 18 -10 18 2 c0 10 -12 18 -18 22 c-6 -4 -18 -12 -18 -22 c0 -12 14 -12 18 -2 z" fill="#ff7f9c"/>
      <path class="nt s" d="M204 22 l6 -4 M206 34 h8"/>`,

    // ---- Fernsehturm mit Wolken und Pavillon ----
    turm: `
      <circle class="nf" cx="120" cy="124" r="102" fill="#bfe1f5" opacity=".7"/>
      <path d="M36 70 q10 -12 24 -6 q8 -12 24 -4 q12 0 12 10 h-60 z" fill="#fff"/>
      <path d="M150 152 q8 -10 20 -4 q8 -10 20 -2 q10 0 10 8 h-50 z" fill="#fff"/>
      <rect x="118" y="6" width="4" height="40" fill="#e3e7eb"/>
      ${[10, 22, 34].map((y) => `<rect x="117" y="${y}" width="6" height="6" fill="#e8402f"/>`).join('')}
      <path d="M114 46 h12 l2 26 h-16 z" fill="#dfe4e8"/>
      <circle cx="120" cy="96" r="28" fill="#d9e0e6"/>
      <path class="nf" d="M120 68 a28 28 0 0 1 28 28 a28 28 0 0 1 -28 28 a20 28 0 0 0 0 -56 z" fill="#8d98a3" opacity=".55"/>
      <path class="nt s" d="M134 76 l8 8 M138 104 l6 6 M132 112 l6 6 M140 94 l6 6"/>
      <path d="M92.5 91 h55 v10 h-55 z" fill="#3a4350"/>
      <g class="nf" fill="#ffd27a">${[96, 104, 112, 120, 128, 136, 144].map((x) => `<rect x="${x - 1}" y="94.5" width="3" height="3"/>`).join('')}</g>
      <ellipse class="nf" cx="110" cy="80" rx="9" ry="5" fill="#fff" opacity=".8"/>
      <path d="M110 124 h20 l8 98 h-36 z" fill="#dfe4e8"/>
      ${schraffur(124, 130, 10, 88, 6)}
      <path d="M56 222 l16 -20 l16 12 l16 -16 l32 0 l16 16 l16 -12 l16 20 z" fill="#cfd5da"/>
      <path class="nt s" d="M60 220 l12 -14 M90 220 l10 -8 M150 220 l-10 -8 M180 220 l-12 -14"/>
      ${boden(224)}`,

    // ---- Mauerstücke mit Graffiti ----
    mauer: `${schatten()}
      ${[30, 92, 154].map((x) => `<rect x="${x}" y="64" width="58" height="158" fill="#dcddd6"/><rect x="${x - 2}" y="52" width="62" height="16" rx="8" fill="#c8cac2"/>${schraffur(x + 46, 70, 12, 150, 7)}`).join('')}
      <path d="M40 160 q12 -40 34 -26 q12 -30 34 -6 q20 -26 38 4 q24 -20 36 10 q20 -8 30 22 q-40 26 -86 18 q-50 12 -86 -22 z" fill="#ffd23f"/>
      <path class="nf" d="M58 150 q10 -16 22 -8 q8 -20 24 -4 q14 -18 26 4 q16 -14 26 6 q14 -4 20 14 q-30 16 -64 12 q-34 6 -54 -24 z" fill="#ff5fa2"/>
      <path d="M120 200 c-26 -16 -36 -30 -36 -42 c0 -12 10 -18 18 -18 c8 0 14 6 18 12 c4 -6 10 -12 18 -12 c8 0 18 6 18 18 c0 12 -10 26 -36 42 z" fill="#e8402f"/>
      <path class="nt" d="M100 152 q4 -6 10 -4"/>
      <path d="M52 90 l8 14 l14 -4 l-8 12 l8 12 l-14 -4 l-8 12 l0 -14 l-14 -6 l14 -4 z" fill="#3d8bfd"/>
      <path d="M168 94 q16 -10 22 8 q-8 16 -22 8 q-6 -8 0 -16 z" fill="#36b37e"/>
      <path d="M66 176 v14 M150 186 v18 M190 178 v10" stroke="#ff5fa2" stroke-width="3" stroke-linecap="round" fill="none"/>
      ${boden(224)}`,

    // ---- Glühwein mit Lichterkette ----
    markt: `
      <path class="nt" d="M0 34 q60 30 120 10 t120 0"/>
      ${[[22, 46, '#ffd23f'], [58, 56, '#ff5fa2'], [96, 56, '#36b37e'], [132, 50, '#3d8bfd'], [170, 44, '#ffd23f'], [208, 42, '#ff5fa2']].map(([x, y, c]) => `<circle class="nf" cx="${x}" cy="${y}" r="14" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="6" fill="${c}"/>`).join('')}
      ${schatten(116, 222, 64)}
      <path d="M150 128 c34 -4 40 44 4 52" fill="none" stroke="#c23a24" stroke-width="12" stroke-linecap="round"/>
      <path d="M64 104 h104 l-8 110 c-10 10 -78 10 -88 0 z" fill="#d9442c"/>
      ${schraffur(136, 116, 26, 90, 7)}
      <ellipse cx="116" cy="104" rx="52" ry="10" fill="#f6efe2"/>
      <ellipse cx="116" cy="106" rx="44" ry="7" fill="#6e1424"/>
      <path d="M96 104 a9 9 0 0 1 18 0 z" fill="#ff9f40"/>
      <rect x="120" y="84" width="6" height="26" rx="2" transform="rotate(18 123 97)" fill="#8a5232"/>
      <path d="M116 176 c-16 -10 -22 -18 -22 -26 c0 -8 6 -12 12 -12 c4 0 8 3 10 7 c2 -4 6 -7 10 -7 c6 0 12 4 12 12 c0 8 -6 16 -22 26 z" fill="#fff"/>
      <path class="nf" d="M76 116 v84" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".3"/>
      <path class="nt" d="M96 88 c-10 -12 6 -18 -2 -30 M120 84 c-10 -12 6 -18 -2 -30 M144 88 c-10 -12 6 -18 -2 -30"/>`,

    // ---- Club: Box mit Lasern ----
    club: `
      <path class="nf" d="M240 0 L40 140 M240 0 L90 210 M240 0 L10 80" stroke="#ff5fa2" stroke-width="3" opacity=".6"/>
      <path class="nf" d="M240 0 L60 180 M240 0 L130 230" stroke="#37e0d0" stroke-width="3" opacity=".6"/>
      ${schatten(110, 228, 66)}
      <rect x="52" y="44" width="116" height="182" rx="8" fill="#2a2f38"/>
      ${schraffur(140, 50, 24, 170, 6)}
      <circle cx="110" cy="84" r="20" fill="#5a6170"/><circle cx="110" cy="84" r="6" fill="#111"/>
      <circle cx="110" cy="164" r="44" fill="#4a5160"/>
      <circle cx="110" cy="164" r="32" fill="#3a404c"/>
      <circle cx="110" cy="164" r="14" fill="#111"/>
      <ellipse class="nf" cx="96" cy="146" rx="10" ry="6" fill="#fff" opacity=".25"/>
      ${[[64, 56], [156, 56], [64, 214], [156, 214]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#8d98a3"/>`).join('')}
      <path class="nt" d="M182 120 q12 24 0 48 M196 108 q20 36 0 72"/>
      <path class="nt s" d="M30 40 l10 10 M24 60 l14 0 M40 24 l0 14"/>`,

    // ---- Dönerspieß und Döner ----
    doener: `${schatten()}
      <rect x="150" y="24" width="64" height="176" rx="10" fill="#4a4f57"/>
      <rect x="158" y="34" width="48" height="156" rx="6" fill="#ff8a3d"/>
      <path class="nt s" d="M162 50 h40 M162 74 h40 M162 98 h40 M162 122 h40 M162 146 h40 M162 170 h40"/>
      <rect class="nf" x="116" y="10" width="6" height="206" rx="3" fill="#9aa3ab"/>
      <path class="nt" d="M116 30 v-20 h6 v20 M116 188 v20 M122 188 v20"/>
      <path d="M90 34 q29 -10 58 0 l12 150 q-41 14 -82 0 z" fill="#b8692f"/>
      <path class="nf" d="M128 34 q10 0 20 0 l12 150 q-12 4 -24 6 z" fill="#7a3d18" opacity=".6"/>
      <path class="nt s" d="M88 60 q30 8 62 0 M86 86 q32 8 66 0 M84 112 q34 8 70 0 M82 138 q36 8 74 0 M80 162 q38 8 78 0"/>
      <path class="nf" d="M100 44 q8 60 0 130" stroke="#f0a060" stroke-width="5" stroke-linecap="round" opacity=".7"/>
      <rect x="70" y="208" width="100" height="10" rx="3" fill="#5d6772"/>
      <path d="M18 196 q-6 -40 30 -52 q46 -6 52 34 q-30 30 -82 18 z" fill="#ecc88f"/>
      <path d="M30 178 q14 -24 40 -20 q16 4 26 18" fill="none" stroke="#5aa84f" stroke-width="8" stroke-linecap="round"/>
      <circle cx="46" cy="168" r="6" fill="#e8402f"/><circle cx="70" cy="164" r="6" fill="#e8402f"/>
      <path class="nf" d="M38 180 q20 -10 50 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path class="nt s" d="M30 196 l8 -8 M44 198 l8 -8 M58 196 l8 -8 M72 192 l8 -8"/>`,

    // ---- Karten mit Stift ----
    malen: karte(`
      <path d="M30 150 q30 -40 60 -16 t60 -20 t60 -40" fill="none" stroke="#4aa8e0" stroke-width="12" stroke-linecap="round"/>
      <path class="klar" d="M30 150 q30 -40 60 -16 t60 -20 t60 -40" fill="none" stroke="#e8402f" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="9 7"/>`, [176, 92]),

    kreis: karte(`
      <ellipse cx="112" cy="120" rx="48" ry="38" fill="#74bd5c" opacity=".6"/>
      <path class="klar" d="M112 74 c40 -2 60 22 58 48 c-2 28 -30 42 -60 40 c-32 -2 -54 -18 -52 -44 c2 -24 26 -40 56 -42 c18 0 30 6 38 14" fill="none" stroke="#e8402f" stroke-width="4.5" stroke-linecap="round"/>`, [162, 88]),

    nadel: karte(`
      ${schatten(120, 166, 18)}
      <path d="M120 162 c-26 -32 -38 -54 -38 -72 c0 -22 17 -38 38 -38 s38 16 38 38 c0 18 -12 40 -38 72 z" fill="#e8553e"/>
      ${schraffur(126, 64, 26, 70, 6)}
      <circle cx="120" cy="90" r="13" fill="#fff"/>
      <ellipse class="nf" cx="106" cy="72" rx="8" ry="5" fill="#fff" opacity=".5"/>`),

    // ---- Wecker mit zwei Glocken, klingelt in den letzten 5 Sekunden ----
    wecker: `${schatten(120, 224, 60)}
      <path d="M78 196 l-18 24 M162 196 l18 24" stroke="#3b434c" stroke-width="9" stroke-linecap="round" fill="none"/>
      <g transform="rotate(-30 70 64)"><path d="M38 80 c0 -24 14 -38 32 -38 c18 0 32 14 32 38 z" fill="#f5b62d"/><path class="nf" d="M48 74 c2 -14 10 -22 20 -24" stroke="#fff3c4" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="70" cy="38" r="6" fill="#3b434c"/></g>
      <g transform="rotate(30 170 64)"><path d="M138 80 c0 -24 14 -38 32 -38 c18 0 32 14 32 38 z" fill="#f5b62d"/><path class="nf" d="M148 74 c2 -14 10 -22 20 -24" stroke="#fff3c4" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="170" cy="38" r="6" fill="#3b434c"/></g>
      <path d="M120 58 v-22 M106 36 h28" stroke="#3b434c" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="120" cy="134" r="76" fill="#e0543a"/>
      <path class="nf" d="M66 110 c10 -34 40 -50 70 -48" stroke="#ff9b84" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/>
      <path class="nt s" d="M176 172 l8 -8 M168 184 l10 -10 M156 194 l12 -12 M142 202 l12 -12"/>
      <circle cx="120" cy="134" r="57" fill="#fffaf1"/>
      <path class="nt s" d="M120 84 v9 M120 175 v9 M70 134 h9 M161 134 h9 M95 91 l4 7 M145 91 l-4 7 M95 177 l4 -7 M145 177 l-4 -7 M77 109 l7 4 M163 109 l-7 4 M77 159 l7 -4 M163 159 l-7 -4"/>
      <path d="M120 134 l-4 -40 M120 134 l30 16" stroke="#14232f" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="120" cy="134" r="7" fill="#14232f"/>
      <path class="nt" d="M24 70 l-16 -6 M22 96 l-18 2 M30 46 l-12 -12 M216 70 l16 -6 M218 96 l18 2 M210 46 l12 -12"/>`,
  };

  // Welches Bild zu welcher Frage gehört
  const LINIEN = () => (typeof D !== 'undefined' && D.UB ? D.UB.linien : {});
  const linienBild = (l) => ubahn({ linie: l, farbe: LINIEN()[l]?.farbe });
  function fuer(spec) {
    const d = spec.daten;
    switch (spec.art) {
      case 'gewaesser': case 'badesee': case 'badestelle': case 'see_finden': return S.sprung;
      case 'ubahn': return linienBild(spec.linie);
      case 'bahnhof_finden': return ubahn({ name: spec.name });
      case 'endstation': return S.prellbock;
      case 'baum': return S.baum;
      case 'name': return S.wagen;
      case 'ortsteil': return S.turm;
      case 'ortsteil_finden': return S.nadel;
      case 'mauer': return S.mauer;
      case 'markt': return S.markt;
      case 'fluss_malen': case 'ortsteil_malen': return S.malen;
      case 'kreis': return d === 'clubs' ? S.club : d === 'doener' ? S.doener : S.kreis;
      case 'rang': return { clubs: S.club, doener: S.doener, bahnhoefe: ubahn({ name: 'Bahnhof' }), badestellen: S.sprung, weihnachtsmaerkte: S.markt }[d] || S.baum;
      case 'schaetzen': return { baeume: S.baum, linden: S.baum, mueggelsee: S.sprung, u7: linienBild('U7'), maerkte: S.markt, badestellen: S.sprung, ortsteile: S.nadel }[spec.was] || S.turm;
      default: return S.turm;
    }
  }

  const FILTER = `<defs>
    <filter id="sk-wackel" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>
    <filter id="sk-aquarell" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="8" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="9" result="v"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="k"/>
      <feColorMatrix in="k" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.15" result="korn"/>
      <feComposite in="v" in2="korn" operator="in"/>
    </filter></defs>`;

  function svg(inhalt) {
    return `<svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <g class="farbe" filter="url(#sk-aquarell)" transform="translate(3 2)">${inhalt}</g>
      <g class="tinte" filter="url(#sk-wackel)">${inhalt}</g>
      <g class="klar">${inhalt}</g></svg>`;
  }

  // Setzt das passende Bild in den .skizze-Platz der Frage
  function filterEinsetzen() {
    if (document.getElementById('sk-filter')) return;
    document.body.insertAdjacentHTML('beforeend', `<svg id="sk-filter" width="0" height="0" aria-hidden="true" style="position:absolute">${FILTER}</svg>`);
  }

  function setze(spec) {
    filterEinsetzen();
    const html = svg(fuer(spec));
    for (const el of document.querySelectorAll('.skizze')) {
      el.innerHTML = html;
      el.classList.remove('neu'); void el.offsetWidth; el.classList.add('neu');
    }
  }

  return { setze, svg, fuer, filterEinsetzen, alle: { ...S, ubahn: ubahn({ name: 'Alexanderplatz' }), ubahnLinie: ubahn({ linie: 'U8', farbe: '#224f86' }) } };
})();
