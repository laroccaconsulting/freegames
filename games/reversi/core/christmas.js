// Christmas: the winter look's scenery. A winter night behind the game: a
// bright star, snowy hills with snow-dusted pines, a cottage with lit
// windows and a smoking chimney, a fir hung with twinkling lights, and
// snow falling. Drawn in code (inline SVG + CSS), so it works offline and
// costs nothing to ship. Colours live in base.css under
// :root[data-season='christmas']; this file only draws the scenery.
//
// The hub page (site/) uses this file too: scripts/sync-core.mjs copies it.

const CSS = `
.xmas-scene{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;contain:strict}
.xmas-scene svg{position:absolute;display:block}
.xm-sky{inset:0;width:100%;height:70%}
.xm-sky .tw{animation:xm-twinkle 3.4s ease-in-out infinite alternate}
.xm-sky .tw2{animation-delay:-1.7s}
.xm-star{position:absolute;top:calc(env(safe-area-inset-top,0px) + 11vh);right:12vw;width:clamp(26px,5vmin,46px);aspect-ratio:1;
  background:radial-gradient(circle,#fffbe8 0 18%,rgba(255,240,190,.55) 24%,transparent 62%);
  clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:xm-glint 4s ease-in-out infinite alternate}
.xm-star::after{content:'';position:absolute;inset:-120%;border-radius:50%;background:radial-gradient(circle,rgba(255,236,170,.22),transparent 60%)}
.xm-land{left:0;right:0;bottom:0;width:100%;height:min(30vh,260px)}
.xm-land .bulb{animation:xm-bulb 1.8s ease-in-out infinite alternate}
.xm-land .b2{animation-delay:-.6s}.xm-land .b3{animation-delay:-1.2s}
.xm-land .smoke{animation:xm-smoke 7s linear infinite;opacity:0}
.xm-flake{position:absolute;top:-20px;border-radius:50%;background:#fff;opacity:.85;animation:xm-fall linear infinite}
.xm-flake i{display:block;width:100%;height:100%;border-radius:50%;background:inherit;animation:xm-sway 3.6s ease-in-out infinite alternate}
@keyframes xm-twinkle{from{opacity:.25}to{opacity:1}}
@keyframes xm-glint{from{transform:scale(.9) rotate(0)}to{transform:scale(1.08) rotate(8deg)}}
@keyframes xm-bulb{from{opacity:.35}to{opacity:1}}
@keyframes xm-smoke{0%{transform:translate(0,0) scale(.6);opacity:0}15%{opacity:.35}100%{transform:translate(-30px,-80px) scale(2.4);opacity:0}}
@keyframes xm-fall{from{transform:translateY(0)}to{transform:translateY(calc(100vh + 40px))}}
@keyframes xm-sway{from{transform:translateX(-10px)}to{transform:translateX(10px)}}
body.no-effects .xmas-scene *{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.xm-flake{display:none}.xmas-scene *{animation:none!important}}
`;

// A tiny seeded RNG so the stars and trees land in the same place every visit.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function sky() {
  const rand = rng(12);
  let dots = '';
  for (let i = 0; i < 70; i++) {
    const cls = i % 5 === 0 ? 'tw' : i % 5 === 1 ? 'tw tw2' : '';
    dots += `<circle cx="${(rand() * 1000).toFixed(1)}" cy="${(rand() * 600).toFixed(1)}" r="${(0.5 + rand() * rand() * 1.6).toFixed(2)}"${cls ? ` class="${cls}"` : ''}/>`;
  }
  return `<svg class="xm-sky" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" fill="#f4f8ff">${dots}</svg>`;
}

// Snowy hills, pines dusted with snow, a cottage and a lit fir. The snow
// is night-tinted blue-grey, so toolbar labels stay readable over it.
function land() {
  const rand = rng(31);
  const pine = (x, base, h, w) => {
    const t = (base - h).toFixed(1);
    return {
      tree: `M${(x - w).toFixed(1)} ${base}L${x.toFixed(1)} ${t}L${(x + w).toFixed(1)} ${base}Z`,
      snow: `M${(x - w * 0.42).toFixed(1)} ${(base - h * 0.58).toFixed(1)}L${x.toFixed(1)} ${t}L${(x + w * 0.42).toFixed(1)} ${(base - h * 0.58).toFixed(1)}Q${x.toFixed(1)} ${(base - h * 0.5).toFixed(1)} ${(x - w * 0.42).toFixed(1)} ${(base - h * 0.58).toFixed(1)}Z`,
    };
  };
  let trees = '';
  let snow = '';
  for (let x = -10; x < 1210; x += 18 + rand() * 26) {
    if (x > 640 && x < 900) continue; // leave room for the cottage and the fir
    const base = 250 - Math.sin(x / 210) * 16 + rand() * 6;
    const p = pine(x, +base.toFixed(1), 34 + rand() * 46, 11 + rand() * 8);
    trees += p.tree;
    snow += p.snow;
  }
  // The lit fir: tiers, a star on top, and bulbs that twinkle.
  const fx = 840;
  const fir = 'M840 120L806 176h14L796 214h18L784 254h112L866 214h18L860 176h14Z';
  const colors = ['#ff5a4e', '#ffd25a', '#5ad1ff', '#7dff9a', '#ff8ad8'];
  const bulbs = [
    [828, 168], [852, 164], [818, 198], [842, 204], [866, 196], [806, 234], [830, 240], [856, 236], [880, 228], [844, 182],
  ]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${colors[i % colors.length]}" class="bulb b${(i % 3) + 1}"/>`)
    .join('');
  return `<svg class="xm-land" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="xm-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6e8e"/><stop offset="1" stop-color="#2c3b54"/></linearGradient>
<filter id="xm-glow" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="3"/></filter></defs>
<path fill="#3d4f6c" opacity=".7" d="M0 300V220Q200 180 420 206T820 192T1200 184V300Z"/>
<path fill="#123326" d="${trees}"/>
<path fill="#a9b8d2" d="${snow}"/>
<g>
  <path d="M700 252v-46l40-30 40 30v46Z" fill="#3a2418"/>
  <path d="M690 210l50-40 50 40" fill="none" stroke="#b7c5dc" stroke-width="9" stroke-linejoin="round"/>
  <path d="M760 184v-24h12v34Z" fill="#3a2418"/>
  <path d="M758 160h16v-5h-16Z" fill="#b7c5dc"/>
  <circle cx="766" cy="148" r="6" fill="#cfd6e6" class="smoke"/><circle cx="766" cy="148" r="5" fill="#cfd6e6" class="smoke" style="animation-delay:-3.5s"/>
  <g fill="#ffcf6b" filter="url(#xm-glow)" opacity=".85"><rect x="714" y="214" width="16" height="16" rx="2"/><rect x="750" y="214" width="16" height="16" rx="2"/></g>
  <g fill="#ffe29a"><rect x="714" y="214" width="16" height="16" rx="2"/><rect x="750" y="214" width="16" height="16" rx="2"/></g>
  <path d="M722 214v16M714 222h16M758 214v16M750 222h16" stroke="#3a2418" stroke-width="1.6"/>
</g>
<path d="${fir}" fill="#0f3a2a"/>
<path d="M806 176h68M796 214h88" stroke="#b7c5dc" stroke-width="3" stroke-linecap="round" opacity=".7"/>
<path d="M${fx} 104l4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z" fill="#ffd25a"/>
${bulbs}
<path fill="url(#xm-snow)" d="M0 300V250Q150 226 330 240T640 246T930 238T1200 230V300Z"/>
</svg>`;
}

function flakes() {
  const rand = rng(5);
  let out = '';
  for (let i = 0; i < 34; i++) {
    const size = (2 + rand() * 4).toFixed(1);
    const dur = (9 + rand() * 10).toFixed(1);
    out += `<div class="xm-flake" style="left:${(rand() * 100).toFixed(1)}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${(-rand() * 18).toFixed(1)}s;opacity:${(0.5 + rand() * 0.45).toFixed(2)}"><i style="animation-delay:${(-rand() * 3).toFixed(1)}s"></i></div>`;
  }
  return out;
}

function build() {
  const scene = document.createElement('div');
  scene.className = 'xmas-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `${sky()}<div class="xm-star"></div>${land()}${flakes()}`;
  return scene;
}

// Shows or hides the scenery. Safe to call repeatedly.
export function setChristmas(on) {
  const existing = document.querySelector('.xmas-scene');
  if (!on) {
    existing?.remove();
    return;
  }
  if (existing) return;
  if (!document.getElementById('xmas-css')) {
    const style = document.createElement('style');
    style.id = 'xmas-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  document.body.prepend(build());
}
