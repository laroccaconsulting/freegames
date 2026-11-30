// The title scene: the whole journey on one night. A sky of stars and a
// haloed moon; the Clockwork Foundry smoking on the far hills, the Lantern
// Library's dome lit in the middle distance, and the Vale's tower on the
// near hill; a gold road winding up through all three; fog and fireflies.
// Drawn for this game as an SVG string (no images), animated in app.css.

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function titleArt() {
  const r = rng(11);
  let stars = '';
  for (let i = 0; i < 70; i++) {
    const x = (r() * 400).toFixed(1);
    const y = (r() * 150).toFixed(1);
    const s = (0.4 + r() * r() * 1.6).toFixed(2);
    stars += `<circle cx="${x}" cy="${y}" r="${s}" class="ts-star" style="animation-delay:${(-r() * 4).toFixed(2)}s"/>`;
  }
  let flies = '';
  for (let i = 0; i < 14; i++) {
    const x = (20 + r() * 360).toFixed(0);
    const y = (190 + r() * 90).toFixed(0);
    flies += `<circle cx="${x}" cy="${y}" r="1.6" class="ts-fly" style="animation-delay:${(-r() * 7).toFixed(2)}s;animation-duration:${(5 + r() * 5).toFixed(1)}s"/>`;
  }
  let smoke = '';
  for (let i = 0; i < 6; i++) smoke += `<circle cx="${i % 2 ? 58 : 76}" cy="128" r="${5 + (i % 3) * 2}" class="ts-smoke" style="animation-delay:${(-i * 1.4).toFixed(1)}s"/>`;
  // Lit windows on the library dome and the foundry.
  const libWin = [176, 188, 200, 212, 224].map((x) => `<rect x="${x}" y="158" width="5" height="9" rx="2.5"/>`).join('');
  const fdyWin = [[40, 150], [52, 150], [64, 150], [88, 154], [100, 154]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="6" rx="1"/>`).join('');
  return `<svg class="title-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs>
  <linearGradient id="ts-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b1c"/><stop offset=".55" stop-color="#1a1630"/><stop offset="1" stop-color="#3a2230"/></linearGradient>
  <radialGradient id="ts-moon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6d8"/><stop offset=".7" stop-color="#f3dfa6"/><stop offset="1" stop-color="#d9b86a"/></radialGradient>
  <radialGradient id="ts-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>
  <radialGradient id="ts-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
  <linearGradient id="ts-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc6e8" stop-opacity="0"/><stop offset=".5" stop-color="#cfc6e8" stop-opacity=".22"/><stop offset="1" stop-color="#cfc6e8" stop-opacity="0"/></linearGradient>
  <linearGradient id="ts-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: var(--table); stop-opacity: 0"/><stop offset="1" style="stop-color: var(--table)"/></linearGradient>
</defs>
<rect width="400" height="300" fill="url(#ts-sky)"/>
<g class="ts-stars" fill="#fff4d6">${stars}</g>
<circle cx="292" cy="28" r="40" fill="url(#ts-halo)" class="ts-halo"/>
<circle cx="292" cy="28" r="14" fill="url(#ts-moon)"/>
<circle cx="297" cy="24" r="2.5" fill="#d6bb7c" opacity=".5"/><circle cx="287" cy="33" r="1.8" fill="#d6bb7c" opacity=".45"/>
<path d="M0 176 L40 150 L70 162 L110 136 L150 158 L190 132 L232 154 L268 138 L310 160 L352 140 L400 158 V300 H0Z" fill="#20193a"/>
<g class="ts-foundry">
  ${smoke}
  <path d="M30 172V146h18v-22h8v22h14v-28h8v28h34v26Z" fill="#150f24"/>
  <g fill="#ffb760">${fdyWin}</g>
</g>
<path d="M0 196 Q70 168 140 182 T280 176 T400 180 V300 H0Z" fill="#2a1f3a"/>
<g class="ts-library">
  <path d="M168 176v-12h66v12Z" fill="#3a2e5a"/>
  <path d="M172 164a29 24 0 0 1 58 0Z" fill="#3a2e5a"/>
  <path d="M174 164h54" stroke="#4d3f72" stroke-width="1.5"/>
  <path d="M201 140v-8M198 134h6" stroke="#3a2e5a" stroke-width="2.5"/>
  <ellipse cx="201" cy="162" rx="44" ry="20" fill="url(#ts-glow)" opacity=".35" class="ts-lamps"/>
  <g fill="#ffd27a" class="ts-lamps">${libWin}</g>
</g>
<rect x="-60" y="168" width="520" height="34" fill="url(#ts-fog)" class="ts-fog ts-fog-1"/>
<path d="M0 232 Q90 200 190 214 T400 206 V300 H0Z" fill="#20172a"/>
<g class="ts-tower">
  <path d="M306 214V132l14-22 14 22v82Z" fill="#0f0a14"/>
  <path d="M300 132h40v-5h-40ZM296 216h48v6h-48Z" fill="#0f0a14"/>
  <circle cx="320" cy="150" r="16" fill="url(#ts-glow)" class="ts-lamp"/>
  <rect x="316" y="144" width="8" height="12" rx="4" fill="#ffd27a"/>
</g>
<path d="M150 300 C170 270 120 250 170 232 S260 220 230 196 S190 184 205 176" fill="none" stroke="#e2b04a" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7" class="ts-road"/>
<g class="ts-xmas">
  <path d="M0 176 L40 150 L70 162 L110 136 L150 158 L190 132 L232 154 L268 138 L310 160 L352 140 L400 158" fill="none" stroke="#e8f0ff" stroke-width="3" stroke-linejoin="round" opacity=".55"/>
  <path d="M0 196 Q70 168 140 182 T280 176 T400 180" fill="none" stroke="#f2f6ff" stroke-width="4" opacity=".6"/>
  <path d="M0 232 Q90 200 190 214 T400 206" fill="none" stroke="#f6f9ff" stroke-width="5" opacity=".75"/>
  <path d="M110 232 L98 232 L108 214 L101 214 L112 196 L106 196 L118 176 L130 196 L124 196 L135 214 L128 214 L138 232 L126 232 L126 240 L114 240 Z" fill="#0f3a2a"/>
  <path d="M118 170l2 4.5 5 .5-3.8 3.2 1.2 4.8-4.4-2.7-4.4 2.7 1.2-4.8-3.8-3.2 5-.5z" fill="#ffd25a"/>
  <g class="ts-bulbs">
    <circle cx="113" cy="200" r="2.2" fill="#ff5a4e" class="ts-bulb"/>
    <circle cx="123" cy="205" r="2.2" fill="#5ad1ff" class="ts-bulb" style="animation-delay:-.5s"/>
    <circle cx="108" cy="219" r="2.2" fill="#ffd25a" class="ts-bulb" style="animation-delay:-1s"/>
    <circle cx="120" cy="223" r="2.2" fill="#7dff9a" class="ts-bulb" style="animation-delay:-.3s"/>
    <circle cx="131" cy="217" r="2.2" fill="#ff8ad8" class="ts-bulb" style="animation-delay:-.8s"/>
    <circle cx="103" cy="230" r="2.2" fill="#5ad1ff" class="ts-bulb" style="animation-delay:-1.3s"/>
    <circle cx="125" cy="232" r="2.2" fill="#ff5a4e" class="ts-bulb" style="animation-delay:-.2s"/>
  </g>
  <circle cx="320" cy="150" r="9" fill="none" stroke="#2f9e5b" stroke-width="3.2"/>
  <circle cx="320" cy="141.5" r="2" fill="#ff5a4e"/>
</g>
<rect x="-80" y="226" width="560" height="40" fill="url(#ts-fog)" class="ts-fog ts-fog-2"/>
<g fill="#ffe08a">${flies}</g>
<rect y="240" width="400" height="60" fill="url(#ts-ground)"/>
</svg>`;
}
