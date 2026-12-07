// Controle van de vertalingen: welke teksten in tt('…') en in index.html missen een Engelse of Duitse vertaling, welke
// vertalingen worden niet meer gebruikt, en kloppen de invulplekken {x}. Draaien vanuit de map van de repo:
//   node tools/vertalingen.mjs          overzicht
//   node tools/vertalingen.mjs -v       ook de teksten zelf
// Teksten die in alle talen hetzelfde zijn (COP, kW, GitHub), staan in SAME en hoeven geen vertaling.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const verbose = process.argv.includes('-v');
const SAME = new Set([
  'warmtepomptekentafel.nl',
  'GitHub',
  'COP',
  'kW',
  'Rsi',
  'Rse',
  'Δp kPa',
  'd mm',
  'λ W/mK',
  'Max kW',
  'Min kW'
]);
const keys = new Map(); // text → file

// tt('…') and tt("…") in js/, also as the two sides of tt(cond ? '…' : '…')
const str = `'((?:[^'\\\\\\n]|\\\\.)*)'|"((?:[^"\\\\\\n]|\\\\.)*)"`;
const unq = s => s.replace(/\\(.)/g, '$1');
for (const f of readdirSync('js')) {
  if (!f.endsWith('.js') || f === 'i18n.js') continue;
  const t = readFileSync('js/' + f, 'utf8');
  for (const m of t.matchAll(new RegExp(`\\btt\\(\\s*(?:${str})`, 'g'))) keys.set(unq(m[1] ?? m[2]), f);
  for (const m of t.matchAll(new RegExp(`\\btt\\(\\s*[^'"\`()]+?\\?\\s*(?:${str})\\s*:\\s*(?:${str})`, 'g'))) {
    keys.set(unq(m[1] ?? m[2]), f);
    keys.set(unq(m[3] ?? m[4]), f);
  }
}
// the fixed texts in index.html: text between tags and aria-label, title, placeholder, alt (as translateDom sees them)
const html = readFileSync('index.html', 'utf8')
  .replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<head>[\s\S]*?<\/head>/, '<head><title>Warmtepomp Tekentafel</title></head>');
const dec = s =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
for (const m of html.matchAll(/>([^<>]+)</g)) {
  const k = dec(m[1]).replace(/\s+/g, ' ').trim();
  if (/[a-zA-Z]{2}/.test(k)) keys.has(k) || keys.set(k, 'index.html');
}
for (const m of html.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*)"/g)) {
  const k = dec(m[1]).replace(/\s+/g, ' ').trim();
  if (/[a-zA-Z]{2}/.test(k)) keys.has(k) || keys.set(k, 'index.html');
}

const ctx = { self: {} };
ctx.self = ctx;
vm.createContext(ctx);
for (const l of ['en', 'de']) vm.runInContext(readFileSync(`lang/${l}.js`, 'utf8'), ctx);
let bad = 0;
for (const l of ['en', 'de']) {
  const d = ctx.I18N_DATA[l] || {},
    vars = s => JSON.stringify((s.match(/\{\w+\}/g) || []).sort()),
    miss = [...keys.keys()].filter(k => !SAME.has(k) && !Object.hasOwn(d, k)),
    unused = Object.keys(d).filter(k => !keys.has(k)),
    wrong = Object.entries(d).filter(([k, v]) => vars(k) !== vars(v) || /\s$/.test(k) !== /\s$/.test(v));
  bad += miss.length + wrong.length;
  console.log(
    `${l}: ${Object.keys(d).length} vertalingen, ${miss.length} ontbreken, ${unused.length} niet gebruikt, ${wrong.length} met andere invulplekken of spaties`
  );
  if (verbose) {
    miss.forEach(k => console.log(`  ontbreekt (${keys.get(k)}): ${k}`));
    unused.forEach(k => console.log(`  niet gebruikt: ${k}`));
    wrong.forEach(([k]) => console.log(`  invulplekken/spaties: ${k}`));
  }
}
console.log(`${keys.size} teksten in de code en index.html`);
process.exit(bad ? 1 : 0);
