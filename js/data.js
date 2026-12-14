// Gegevens uit de map data/ (JSON-bestanden die je zelf kunt aanpassen). Ze worden bij het opstarten geladen met loadData().
// Daarvoor moet de app via een webserver draaien (GitHub Pages, of lokaal bijvoorbeeld `python3 -m http.server`):
// browsers laden geen JSON-bestanden als je index.html direct opent (file://).
'use strict';
let HP_DEFAULT = null; // data/warmtepompen.json
let MAT_PRESETS = []; // data/materialen.json, als [id, naam, soort, waarde, kleur]
let PIPES = {}; // data/leidingen.json: {koper: {label, d: {buitendiameter: binnendiameter}}, ...}
let RAD_TYPES = {}; // data/radiatoren.json: {T22: [watt per meter bij 600 mm, omschrijving], ...}
let RAD_L = {}; // data/radiatoren.json: {T22: liter per meter bij 600 mm, ...}
let RAD_H = {}; // data/radiatoren.json, perHoogte: {T22: [{h, w, n, l}, ...] oplopend in hoogte}
let RAD_COL = {}; // data/radiatoren.json, kolomradiatoren: {K3: {pitch: mm per lid, w: watt per lid, l: liter per lid, depth}}
let VV_COVER = {}; // data/vloerverwarming.json: {tegels: [naam, R], ...}
let VV_KH = {}; // data/vloerverwarming.json: {15: [afgiftecoëfficiënt bij R = 0 / 0,05 / 0,10 / 0,15], ...}
let TRV = { lichaam: 0.5, kranen: {} }; // data/thermostaatkranen.json: kv per voorinstelling, debietbegrenzers
let FITTINGS = {}; // data/appendages.json: {vuilfilter: {naam, kv}, ...}
let FANS = { doorlaat: 0.7, ijking: {}, modellen: {} }; // data/ventilatoren.json: pc-ventilatoren als booster
let CLIMATE = { bron: '', standaard: '', stations: {}, postcodes: [] }; // data/klimaat.json: per KNMI-station uren per jaar per buitentemperatuur (°C), en per postcode het dichtstbijzijnde station
let GRID = { jaar: null, gas: {} }; // data/netbeheer.json: vaste kosten gasaansluiting per netbeheerder
let FANCOILS = {}; // data/fancoils.json: {id: {merk, model, soort, verwarmen: {aanvoer, retour, lucht, kW: {stand: kW}}, koelen, inhoud, ...}}
let OPENING_U = { ramen: [], deuren: [] }; // data/ramen-en-deuren.json: richtwaarden {naam, U, uitleg} per soort
let PRICES = { stroom: 0.25, gas: 1.35, maandNaam: '' }; // data/energieprijzen.json: CBS-gemiddelde, elke maand bijgewerkt

async function loadData() {
  const get = f =>
    fetch('data/' + f, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(f + ' (' + r.status + ')');
      return r.json();
    });
  const [hp, mat, pipes, rad, vv, trv, fit, fans, klimaat, netbeheer, prijzen, ramen, fc] = await Promise.all([
    get('warmtepompen.json'),
    get('materialen.json'),
    get('leidingen.json'),
    get('radiatoren.json'),
    get('vloerverwarming.json'),
    get('thermostaatkranen.json'),
    get('appendages.json'),
    get('ventilatoren.json'),
    get('klimaat.json'),
    get('netbeheer.json'),
    get('energieprijzen.json').catch(() => null), // optional: without it the app uses the built-in prices
    get('ramen-en-deuren.json').catch(() => null), // optional: without it there is no list of typical values
    get('fancoils.json').catch(() => null) // optional: without it fancoils are only filled in by hand
  ]);
  HP_DEFAULT = hp;
  MAT_PRESETS = mat.materialen.map(m => [m.id, m.naam, m.soort, +m.waarde || 0, m.kleur]);
  PIPES = Object.fromEntries(
    Object.entries(pipes.leidingen).map(([k, v]) => [k, { label: v.naam, d: v.binnendiameter }])
  );
  RAD_TYPES = Object.fromEntries(
    Object.entries(rad.paneelradiatoren).map(([k, v]) => [k, [v.wattPerMeter, v.omschrijving]])
  );
  RAD_L = Object.fromEntries(Object.entries(rad.paneelradiatoren).map(([k, v]) => [k, v.literPerMeter]));
  RAD_H = Object.fromEntries(
    Object.entries(rad.paneelradiatoren)
      .map(([k, v]) => [
        k,
        Object.entries(v.perHoogte || {})
          .map(([h, x]) => ({ h: +h, w: +x.watt, n: +x.n || 1.3, l: +x.liter || 0 }))
          .filter(x => x.h > 0 && x.w > 0)
          .sort((a, b) => a.h - b.h)
      ])
      .filter(([, T]) => T.length)
  );
  // column radiators: per section; per metre as well, so everything that works with the length keeps working
  RAD_COL = Object.fromEntries(
    Object.entries(rad.kolomradiatoren || {})
      .filter(([, v]) => +v.lidbreedte > 0 && +v.wattPerLid > 0)
      .map(([k, v]) => [k, { pitch: +v.lidbreedte, w: +v.wattPerLid, l: +v.literPerLid || 0, depth: +v.diepte || 0 }])
  );
  for (const [k, c] of Object.entries(RAD_COL)) {
    RAD_TYPES[k] = [(c.w * 1000) / c.pitch, rad.kolomradiatoren[k].omschrijving];
    RAD_L[k] = (c.l * 1000) / c.pitch;
  }
  VV_COVER = Object.fromEntries(Object.entries(vv.vloerafwerkingen).map(([k, v]) => [k, [v.naam, v.R]]));
  VV_KH = vv.afgifteCoefficient;
  TRV = trv;
  FITTINGS = fit.appendages;
  FANS = fans;
  // an own klimaat.json in the old form (one set of hours) still works: it becomes the only station
  CLIMATE =
    klimaat && klimaat.stations
      ? { ...klimaat, postcodes: Array.isArray(klimaat.postcodes) ? klimaat.postcodes : [] }
      : {
          bron: (klimaat && klimaat.bron) || '',
          standaard: 'eigen',
          stations: {
            eigen: { naam: (klimaat && klimaat.bron) || 'eigen klimaat', uren: (klimaat && klimaat.uren) || {} }
          },
          postcodes: []
        };
  const okU = a => (Array.isArray(a) ? a.filter(x => x && x.naam && +x.U > 0) : []);
  if (fc && fc.fancoils) FANCOILS = fc.fancoils;
  if (ramen) OPENING_U = { ramen: okU(ramen.ramen), deuren: okU(ramen.deuren) };
  GRID = { jaar: netbeheer.jaar, gas: netbeheer.gas || {} };
  if (prijzen && +prijzen.stroom > 0 && +prijzen.gas > 0)
    PRICES = { stroom: +prijzen.stroom, gas: +prijzen.gas, maandNaam: String(prijzen.maandNaam || '') };
}

function showDataError(err) {
  const local = location.protocol === 'file:';
  const msg = local
    ? tt(
        'De gegevens in de map data/ kunnen niet worden geladen omdat index.html direct is geopend. Start een webserver in de map van de app, bijvoorbeeld met `python3 -m http.server`, en open http://localhost:8000.'
      )
    : tt('De gegevens in de map data/ konden niet worden geladen: ') +
      (err && err.message ? err.message : err) +
      '. Controleer of de JSON-bestanden geldig zijn.';
  const s = document.getElementById('status');
  if (s) {
    s.textContent = tt('Fout bij laden');
    s.className = 'pill bad';
  }
  const b = document.getElementById('pbody');
  if (b)
    b.innerHTML =
      '<div class="sec"><h2>Kan niet starten</h2><div class="warnbox">' +
      msg.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) +
      '</div></div>';
  console.error(err);
}
