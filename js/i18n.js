// Talen: de interface in het Nederlands, Engels of Duits. De Nederlandse tekst is zelf de sleutel: tt('Hoogte') geeft in
// het Engels 'Height' uit lang/en.js. Ontbreekt een vertaling, dan blijft het Nederlands staan. Invulplekken gaan met
// accolades: tt('Bij {t} °C', { t: nv(te, 0) }). De gegevens in data/*.json en de handleiding blijven Nederlands.
'use strict';
const LANGS = { nl: 'Nederlands', en: 'English', de: 'Deutsch' };
const I18N = self.I18N_DATA || {}; // filled by lang/en.js and lang/de.js, which load before this file
const NUM_LOCALE = { nl: 'nl-NL', en: 'en-GB', de: 'de-DE' };
// the language: ?lang= in the link, otherwise the choice in this browser, otherwise the language of the browser
// (Dutch or German; any other language gets English)
const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (LANGS[q] || q === 'xx') return q; // xx: test language, every translated text between ⟦ ⟧
    const s = localStorage.getItem('wvt.lang');
    if (LANGS[s]) return s;
  } catch (e) {}
  const nav = (
    navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'nl']
  ).map(x => String(x).slice(0, 2).toLowerCase());
  return nav.find(x => LANGS[x]) || 'en';
})();
const LOC = NUM_LOCALE[LANG] || 'en-GB';
const ttMissing = new Set(); // texts without a translation, for checking (tools)
function tt(s, vars) {
  let r = s;
  if (LANG === 'xx') r = '⟦' + s + '⟧';
  else if (LANG !== 'nl') {
    const d = I18N[LANG];
    if (d && Object.hasOwn(d, s)) r = d[s];
    else ttMissing.add(s);
  }
  if (vars) r = r.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m));
  return r;
}
// the fixed texts in index.html: text, aria-label, title and placeholder, translated once when the page loads
const TT_ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
function translateDom(root) {
  if (LANG === 'nl' || !root) return;
  const d = I18N[LANG] || {},
    tr = s => {
      const k = s.replace(/\s+/g, ' ').trim();
      if (!k || !/[a-zA-Z]{2}/.test(k)) return s; // not single letters: the keyboard shortcuts stay
      if (LANG === 'xx') return s.match(/^\s*/)[0] + '⟦' + k + '⟧' + s.match(/\s*$/)[0];
      if (!Object.hasOwn(d, k)) {
        ttMissing.add(k);
        return s;
      }
      return s.match(/^\s*/)[0] + d[k] + s.match(/\s*$/)[0];
    },
    walk = n => {
      if (n.nodeType === 3) n.nodeValue = tr(n.nodeValue);
      else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') {
        TT_ATTRS.forEach(a => n.hasAttribute(a) && n.setAttribute(a, tr(n.getAttribute(a)).trim()));
        n.childNodes.forEach(walk);
      }
    };
  walk(root);
}
function setLang(l) {
  if (!LANGS[l]) return;
  try {
    localStorage.setItem('wvt.lang', l);
  } catch (e) {}
  // a ?lang= in the address would win from the choice: take it out
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.href = u.toString();
}
document.documentElement.lang = LANG === 'xx' ? 'en' : LANG;
document.title = tt('Warmtepomp Tekentafel');
// the language button in the header: a small menu with the three languages, each in its own language
function langMenuHtml() {
  return Object.entries(LANGS)
    .map(
      ([k, n]) =>
        `<button type="button" role="menuitemradio" aria-checked="${k === LANG}" data-lang="${k}" lang="${k}">${n}</button>`
    )
    .join('');
}
(() => {
  const cur = document.getElementById('lang-cur'),
    list = document.getElementById('lang-list'),
    menu = document.getElementById('langmenu');
  if (!cur || !list || !menu) return;
  cur.textContent = LANG.toUpperCase();
  list.innerHTML = langMenuHtml();
  list.addEventListener('click', e => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    menu.open = false;
    if (b.dataset.lang !== LANG) setLang(b.dataset.lang);
  });
  document.addEventListener('click', e => {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      menu.open = false;
      document.getElementById('btn-lang').focus();
    }
  });
})();
translateDom(document.body);
