#!/usr/bin/env node
// Dev tool: checks text contrast on a page in headless Chromium. Walks every
// visible element with its own text, finds the colour behind it (solid
// backgrounds composited up the tree; for gradients, every stop) and reports
// text under WCAG AA: 4.5:1, or 3:1 for large text (24px, or 18.7px bold).
// Text drawn over a canvas or image (title art) can't be measured and is
// skipped; check those by eye.
//
//   node scripts/contrast.mjs <url> [--look christmas|hallows|classic] [--scheme light|dark] [--script file]
//
// The script file, as in shot.mjs, is the body of an async function with
// `page` in scope; it runs before the check (open a dialog, reach a screen).
// Exits 1 if anything fails.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function contrastProbe() {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, under) => {
    const a = top.a + under.a * (1 - top.a);
    if (!a) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (k) => (top[k] * top.a + under[k] * under.a * (1 - top.a)) / a;
    return { r: ch('r'), g: ch('g'), b: ch('b'), a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const colorsIn = (img) => (img.match(/rgba?\([^)]+\)/g) || []).map(parse);
  // Splits a background-image list into layers (commas inside () don't count).
  const layersOf = (img) => {
    const out = [];
    let depth = 0;
    let cur = '';
    for (const ch of img) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && !depth) {
        out.push(cur);
        cur = '';
      } else cur += ch;
    }
    out.push(cur);
    return out.map((l) => l.trim()).filter((l) => l && l !== 'none');
  };
  // Every candidate colour behind an element. Each element paints its
  // background colour, then its image layers bottom to top; a layer's
  // gradient stops are alternatives (the text may sit over any of them).
  const backdrops = (el) => {
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (n !== el && n.matches('.title-hero, canvas, svg')) return null;
      chain.push(n);
    }
    let base = [{ r: 255, g: 255, b: 255, a: 1 }];
    const root = parse(getComputedStyle(document.documentElement).backgroundColor);
    if (root && root.a) base = [over(root, base[0])];
    for (let i = chain.length - 1; i >= 0; i--) {
      const cs = getComputedStyle(chain[i]);
      const bc = parse(cs.backgroundColor);
      if (bc && bc.a > 0) base = base.map((b) => over(bc, b));
      const img = cs.backgroundImage;
      if (img && img !== 'none') {
        if (/url\(/.test(img)) return null;
        for (const layer of layersOf(img).reverse()) {
          const stops = colorsIn(layer).filter((c) => c.a > 0.2);
          if (!stops.length) continue;
          // Soft glows and highlights (a radial fading to transparent) may or may not be under the text.
          const optional = /transparent|rgba\([^)]*,\s*0\)/.test(layer);
          const next = stops.flatMap((c) => base.map((b) => over(c, b)));
          base = optional ? base.concat(next) : next;
          if (base.length > 64) base = base.slice(0, 64);
        }
      }
    }
    return base;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
    }
    return true;
  };
  const fails = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    const ph = el.matches('input[placeholder]') && !el.value ? el.placeholder : '';
    const text = own || (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea, button') ? el.value || ph : '');
    if (!text || el.closest('[aria-hidden="true"], script, style, .sr-only')) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (/text/.test(cs.webkitBackgroundClip || cs.backgroundClip)) continue; // gradient text
    let fg = parse(cs.color);
    let op = 1;
    for (let n = el; n; n = n.parentElement) op *= +getComputedStyle(n).opacity;
    fg = { ...fg, a: fg.a * op };
    if (fg.a < 0.15) continue; // drawn invisible on purpose (labels for screen readers, hidden marks)
    const bgs = backdrops(el);
    if (!bgs) continue;
    const size = parseFloat(cs.fontSize);
    const bold = +cs.fontWeight >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const disabled = el.closest(':disabled, [aria-disabled="true"], .disabled');
    if (disabled) continue; // WCAG exempts inactive controls
    let worst = Infinity;
    let worstBg;
    for (const b of bgs) {
      const r = ratio(over(fg, b), b);
      if (r < worst) [worst, worstBg] = [r, b];
    }
    if (worst < need) {
      const id = el.id ? `#${el.id}` : '';
      const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
      const rgb = (c) => `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`;
      fails.push({ text: text.slice(0, 40), el: `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 70), ratio: +worst.toFixed(2), need, fg: rgb(fg), bg: rgb(worstBg) });
    }
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const url = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
  const opt = (k) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : null);
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    playwright = await import(join(execSync('npm root -g').toString().trim(), 'playwright', 'index.mjs'));
  }
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, colorScheme: opt('scheme') || 'dark' });
  await page.goto(url);
  if (opt('look')) {
    await page.evaluate((look) => localStorage.setItem('freegames:look', JSON.stringify({ look, at: Date.now() + 60000 })), opt('look'));
    await page.reload();
  }
  await page.waitForTimeout(700);
  if (opt('script')) await new Function('page', `return (async () => { ${readFileSync(opt('script'), 'utf8')} })()`)(page);
  const fails = await page.evaluate(contrastProbe);
  for (const f of fails) console.log(`${f.ratio} < ${f.need}  ${f.fg} on ${f.bg}  ${f.el}  "${f.text}"`);
  console.log(fails.length ? `${fails.length} below AA` : 'contrast ok');
  await browser.close();
  process.exit(fails.length ? 1 : 0);
}
