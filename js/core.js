// Constanten, hulpfuncties, voorbeeldproject, normalizeProject (migratie) en de toestand van de app.
'use strict';
/* ---------- constants & helpers ---------- */
const LS_KEY = 'wvt.projects.v1',
  LS_LAST = 'wvt.last.v1';
const PALETTE = [
  '#C2410C',
  '#0E7490',
  '#7C3AED',
  '#15803D',
  '#B45309',
  '#BE185D',
  '#1D4ED8',
  '#4D7C0F',
  '#9F1239',
  '#0F766E'
];
const ADJ = {
  buiten: tt('Buiten'),
  grond: tt('Grond / kruipruimte'),
  onverwarmd: tt('Onverwarmde ruimte'),
  buurwoning: tt('Buurwoning'),
  temp: tt('Ruimte met vaste temperatuur')
};
const DU_TYPES = new Set(['buiten', 'grond', 'onverwarmd']);
const KINDS = { wand: tt('Wand'), raam: tt('Raam / deur'), vloer: tt('Vloer'), dak: tt('Dak / plafond') };
const RS = { wand: [0.13, 0.04], raam: [0.13, 0.04], vloer: [0.17, 0.04], dak: [0.1, 0.04] };
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAT_ADDED = { 2: ['m-staal'], 3: ['m-supafil-spouw', 'm-supafil-frame', 'm-supafil-loft'], 4: ['m-eps-parels'] }; // presets added later: version -> ids, added once to existing projects
const presetMaterials = () =>
  MAT_PRESETS.map(([id, name, type, v, color]) => ({
    id,
    name,
    type,
    lambda: type === 'lambda' ? v : 0,
    R: type === 'R' ? v : 0,
    color
  }));
// Rλ of unventilated air layers, NEN-EN-ISO 6946 table (thickness mm → m²K/W)
const AIR = {
  h: [
    [0, 0],
    [5, 0.11],
    [7, 0.13],
    [10, 0.15],
    [15, 0.17],
    [25, 0.18],
    [300, 0.18]
  ],
  up: [
    [0, 0],
    [5, 0.11],
    [7, 0.13],
    [10, 0.15],
    [15, 0.16],
    [300, 0.16]
  ],
  down: [
    [0, 0],
    [5, 0.11],
    [7, 0.13],
    [10, 0.15],
    [15, 0.17],
    [25, 0.19],
    [50, 0.21],
    [100, 0.22],
    [300, 0.23]
  ]
};
// the energy prices this project counts with: its own, otherwise the CBS average
const priceEl = () => (P.settings.pEl != null ? P.settings.pEl : PRICES.stroom);
const priceGas = () => (P.settings.pGas != null ? P.settings.pGas : PRICES.gas);
const BOILER_LABEL_DT = 45; // K: the standby loss on a boiler label is measured with the tank at 65 °C in a room of 20 °C
const DEFAULT_SETTINGS = {
  te: -10,
  tGround: 5,
  tUnheated: 5,
  tNeighbour: 15,
  dU: 0.1,
  nInf: 0.5,
  tSupply: -10,
  maxWall: 0.35,
  snap: 0.05,
  height: 2.6,
  hpVol: 3,
  fitPct: 30,
  bufVol: 0,
  minVolL: 15,
  coolOn: false, // show the system volume for cooling (off: no cooling advice, so nobody buys a big vessel by accident)
  north: 0, // degrees: where north points, clockwise from 'up' in the drawing
  tSummer: 30, // °C outside at 15:00 on the design summer day (cooling load)
  tCool: 25, // °C inside when cooling
  qInt: 6, // W/m² internal heat (people, appliances, lighting) for the cooling load
  coolRun: 6, // min: shortest compressor run when cooling (system volume for cooling)
  coolFromVol: false, // true: the shortest run follows from the system volume instead of the other way round
  coolSwing: 3, // K: how far the water may warm up / cool down around the cooling setpoint
  tMax: 55,
  curvePts: [-10, -5, 0, 5, 10], // °C outside: the points of the user's own heating curve control (2–10)
  ventSys: 'D',
  eta: 0.85,
  tRet: 20,
  infMode: 'qv10',
  qv10: 1.0,
  fInf: 1,
  twSup: 35,
  twRet: 30,
  flow: 0, // l/h; 0 = flow follows from the supply/return difference
  // annual use and costs (js/annual.js)
  postcode: '', // 4 digits: picks the nearest KNMI weather station for the annual figures (data/klimaat.json)
  station: '', // KNMI station number for the annual figures; '' = nearest to the postcode
  stook: 15, // °C outside: above this the house needs no heating (internal and solar gains)
  pEl: null, // € per kWh electricity; null = the CBS average in data/energieprijzen.json
  pGas: null, // € per m³ gas; null = the CBS average
  gasFix: 0, // € per year fixed costs of the gas connection, saved when the gas goes
  gasNet: '', // id in data/netbeheer.json whose amount was put in gasFix ('' = own amount)
  etaGas: 0.9, // efficiency of the gas boiler (on the gross calorific value)
  // domestic hot water by the heat pump (js/annual.js): no space heating while the tank heats up
  dhwOn: true,
  dhwPers: 2, // occupants
  dhwKwh: 800, // kWh heat per occupant per year, including pipe losses
  dhwHours: null, // hours per day the heat pump makes hot water on a cold day; null = hot water per day / its power
  dhwVol: 200, // litre: content of the hot water tank
  dhwTemp: 50, // °C tank temperature
  dhwLossW: 50, // W standby loss of the tank as on its label (measured at 65 °C in a room of 20 °C)
  etaTap: 0.75, // efficiency of a combi boiler for hot water (gas comparison)
  trv: 'onbekend' // thermostatic radiator valve for the whole house (data/thermostaatkranen.json); per emitter em.trv
};
// improvement advice: constructions of this kind facing outside/ground/unheated with U above 'on' get the measure, to U 'to'
const ADVICE_DEFAULT = {
  raam: { on: 1.6, to: 1.1, label: tt('Ramen en deuren vervangen door HR++ glas') },
  wand: { on: 0.7, to: 0.4, label: tt('Gevel of spouw na-isoleren') },
  vloer: { on: 0.7, to: 0.29, label: tt('Vloer of kruipruimte isoleren') },
  dak: { on: 0.6, to: 0.2, label: tt('Dak of zoldervloer isoleren') }
};
const VENT_SYS = {
  A: tt('A · natuurlijke toe- en afvoer'),
  C: tt('C · natuurlijke toevoer, mechanische afvoer'),
  D: tt('D · balansventilatie met WTW')
};
// crawl space (NEN-EN-ISO 13370, ventilated crawl space): thermal conductivity of the soil (W/mK), the ground cover
// (λ of a loose layer on the soil; a foil has no thermal resistance) and the ventilation openings per metre perimeter (m²/m)
const CRAWL_SOIL = { zand: [tt('Zand'), 2.0], klei: [tt('Klei of leem'), 1.5], veen: [tt('Veen'), 1.0] };
const CRAWL_COVER = {
  geen: [tt('Geen'), 0],
  folie: [tt('Bodemfolie'), 0],
  schelpen: [tt('Laag schelpen op de bodem'), 0.12],
  eps: [tt('Laag EPS-parels op de bodem'), 0.04]
};
const CRAWL_VENT = {
  weinig: [tt('Weinig ventilatieopeningen'), 0.0005],
  normaal: [tt('Normaal geventileerd'), 0.0015],
  veel: [tt('Veel ventilatieopeningen'), 0.003]
};
const CRAWL_DEF = { soil: 'zand', cover: 'geen', coverD: 200, vent: 'normaal', auto: true };
const RHOC = 0.335; // W per (m³/h)·K  (1,2 kg/m³ × 1005 J/kgK / 3600)

const rid = () => Math.random().toString(36).slice(2, 10);
const esc = s =>
  String(s == null ? '' : s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const fmt = (v, d = 2) =>
  Number.isFinite(v) ? v.toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
const fmtW = v => (Number.isFinite(v) ? Math.round(v).toLocaleString(LOC) : '–');
const nv = (v, d = 3) =>
  Number.isFinite(v) ? v.toLocaleString(LOC, { maximumFractionDigits: d, useGrouping: false }) : '';
const num = s => {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.');
  if (t === '') return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
};
const r3 = v => Math.round(v * 1000) / 1000;
const clone = o => JSON.parse(JSON.stringify(o));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const $ = id => document.getElementById(id);

/* ---------- example project ---------- */
function rectPts(x0, y0, x1, y1) {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 }
  ];
}
function seg(cid, adj, openings) {
  return { cid: cid || '', adj: adj || 'auto', adjT: 20, openings: openings || [] };
}
function opening(name, w, h, cid) {
  return { id: rid(), name, w, h, cid };
}
// an ordinary inner door (hollow core or thin solid wood): about 2,2 W/m²K with room air on both sides. Indicative.
const INNER_DOOR = {
  id: 'c10',
  name: tt('Binnendeur, niet geïsoleerd'),
  kind: 'raam',
  U: 2.2,
  color: '#9F1239',
  inner: true
};
function exampleProject() {
  const Ly = (mid, d, extra) => Object.assign({ id: rid(), mid, d, vent: 'niet', mix: null }, extra || {});
  const C = [
    {
      id: 'c1',
      name: 'Spouwmuur kalkzandsteen + 100 mm PIR',
      kind: 'wand',
      U: 0.21,
      color: PALETTE[1],
      mode: 'lagen',
      layers: [
        Ly('m-pleister', 10),
        Ly('m-kzs', 100),
        Ly('m-pir', 100),
        Ly('m-spouw', 40, { vent: 'zwak' }),
        Ly('m-baksteen', 100)
      ]
    },
    {
      id: 'c2',
      name: 'Houtskeletwand 140 mm glaswol',
      kind: 'wand',
      U: 0.27,
      color: PALETTE[4],
      mode: 'lagen',
      layers: [
        Ly('m-gips', 12.5),
        Ly('m-dampremmend', 0),
        Ly('m-glaswol', 140, { mix: { mid: 'm-hout', pct: 12 } }),
        Ly('m-osb', 12),
        Ly('m-dampopen', 0),
        Ly('m-spouw', 25, { vent: 'sterk' }),
        Ly('m-hout', 18)
      ]
    },
    {
      id: 'c3',
      name: 'Binnenwand kalkzandsteen 100 mm',
      kind: 'wand',
      U: 2.4,
      color: PALETTE[6],
      inner: true,
      mode: 'lagen',
      layers: [Ly('m-pleister', 10), Ly('m-kzs', 100), Ly('m-pleister', 10)]
    },
    { id: 'c7', name: 'Woningscheidende wand kalkzandsteen', kind: 'wand', U: 1.9, color: PALETTE[2] },
    { id: 'c4', name: 'HR++ glas in houten kozijn', kind: 'raam', U: 1.8, color: PALETTE[0] },
    { id: 'c8', name: 'Geïsoleerde voordeur', kind: 'raam', U: 1.4, color: PALETTE[5] },
    clone(INNER_DOOR),
    { id: 'c5', name: 'Begane grondvloer Rc 3,7', kind: 'vloer', U: 0.26, color: PALETTE[3] },
    { id: 'c6', name: 'Houten verdiepingsvloer', kind: 'dak', U: 1.6, color: PALETTE[7] },
    { id: 'c9', name: 'Hellend dak 160 mm minerale wol', kind: 'dak', U: 0.24, color: PALETTE[8] }
  ];
  const fl = () => ({ cid: 'c5', adj: 'grond', t: 20 }),
    ce = t => ({ cid: 'c6', adj: 'temp', t: t });
  const rooms = [
    {
      id: 'r1',
      name: 'Woonkamer',
      temp: 20,
      height: 2.6,
      sup: 100,
      ext: 0,
      pts: rectPts(0, 0, 6, 4.5),
      floor: fl(),
      ceil: ce(20),
      walls: [
        { cuts: [2.4], segs: [seg('c2', 'buiten'), seg('c1', 'buiten', [opening('Raam voorgevel', 2.4, 1.5, 'c4')])] },
        { cuts: [], segs: [seg('c3', 'auto')] },
        { cuts: [], segs: [seg('c1', 'buiten', [opening('Schuifpui', 2.4, 2.1, 'c4')])] },
        { cuts: [], segs: [seg('c7', 'buurwoning')] }
      ]
    },
    {
      id: 'r2',
      name: 'Keuken',
      temp: 20,
      height: 2.6,
      sup: 0,
      ext: 100,
      pts: rectPts(6, 0, 9, 3),
      floor: fl(),
      ceil: ce(20),
      walls: [
        { cuts: [], segs: [seg('c1', 'buiten', [opening('Keukenraam', 1.2, 1.2, 'c4')])] },
        { cuts: [], segs: [seg('c1', 'buiten')] },
        { cuts: [], segs: [seg('c3', 'auto')] },
        { cuts: [], segs: [seg('c3', 'auto')] }
      ]
    },
    {
      id: 'r3',
      name: 'Hal',
      temp: 15,
      height: 2.6,
      sup: 0,
      ext: 0,
      pts: rectPts(6, 3, 9, 4.5),
      floor: fl(),
      ceil: ce(18),
      walls: [
        { cuts: [], segs: [seg('c3', 'auto')] },
        { cuts: [], segs: [seg('c1', 'buiten')] },
        { cuts: [], segs: [seg('c1', 'buiten', [opening('Voordeur', 1.0, 2.3, 'c8')])] },
        { cuts: [], segs: [seg('c3', 'auto')] }
      ]
    }
  ];
  const up = (id, name, temp, pts, walls) => ({
    id,
    name,
    temp,
    height: 2.5,
    sup: id === 'r5' ? 0 : id === 'r4' ? 50 : 25,
    ext: id === 'r5' ? 75 : 0,
    pts,
    floorId: 'f1',
    floor: { cid: 'c6', adj: 'temp', t: 20 },
    ceil: { cid: 'c6', adj: 'temp', t: 18 },
    walls
  });
  rooms.push(
    up('r4', 'Slaapkamer 1', 18, rectPts(0, 0, 4.5, 4.5), [
      { cuts: [], segs: [seg('c1', 'buiten', [opening('Raam', 1.6, 1.3, 'c4')])] },
      { cuts: [], segs: [seg('c3', 'auto')] },
      { cuts: [], segs: [seg('c1', 'buiten')] },
      { cuts: [], segs: [seg('c7', 'buurwoning')] }
    ]),
    up('r5', 'Badkamer', 22, rectPts(4.5, 0, 9, 2.5), [
      { cuts: [], segs: [seg('c1', 'buiten', [opening('Raam', 0.8, 0.8, 'c4')])] },
      { cuts: [], segs: [seg('c1', 'buiten')] },
      { cuts: [], segs: [seg('c3', 'auto')] },
      { cuts: [], segs: [seg('c3', 'auto')] }
    ]),
    up('r6', 'Slaapkamer 2', 18, rectPts(4.5, 2.5, 9, 4.5), [
      { cuts: [], segs: [seg('c3', 'auto')] },
      { cuts: [], segs: [seg('c1', 'buiten')] },
      { cuts: [], segs: [seg('c1', 'buiten', [opening('Raam', 1.2, 1.3, 'c4')])] },
      { cuts: [], segs: [seg('c3', 'auto')] }
    ])
  );
  rooms.push({
    id: 'r7',
    name: 'Zolder',
    temp: 18,
    height: 2.4,
    sup: 0,
    ext: 0,
    floorId: 'f2',
    pts: rectPts(0, 0, 9, 4.5),
    floor: { cid: 'c6', adj: 'temp', t: 18 },
    ceil: { cid: 'c6', adj: 'onverwarmd', t: 5 },
    roof: { type: 'zadel', pitch: 45, knee: 0.6, edge: 0, low: 'min', cid: 'c9', adj: 'buiten', t: 20 },
    walls: [
      { cuts: [], segs: [seg('c1', 'buiten')] },
      { cuts: [], segs: [seg('c1', 'buiten', [opening('Raam topgevel', 0.8, 1.0, 'c4')])] },
      { cuts: [], segs: [seg('c1', 'buiten')] },
      { cuts: [], segs: [seg('c7', 'buurwoning')] }
    ]
  });
  rooms.slice(0, 3).forEach(r => (r.floorId = 'f0'));
  const rad = (name, ax, ay, bx, by, p, kind, dn) => ({
    id: rid(),
    kind: kind || 'rad',
    name,
    a: { x: ax, y: ay },
    b: { x: bx, y: by },
    p,
    n: { rad: 1.3, conv: 1.4, fan: 1 }[kind || 'rad'],
    pipe: { mat: 'koper', dn: dn || '15' }
  });
  const byId = id => rooms.find(r => r.id === id);
  byId('r1').emitters = [
    {
      id: rid(),
      kind: 'vv',
      name: 'Vloerverwarming',
      pts: rectPts(0.3, 0.3, 5.7, 4.2),
      spacing: 15,
      cover: 'tegels',
      p: 0,
      n: 1,
      pipe: { mat: 'pex', dn: '16' }
    }
  ];
  byId('r2').emitters = [rad('Radiator keuken', 6.6, 0.2, 8.4, 0.2, 1400)];
  byId('r3').emitters = [rad('Convector hal', 7.4, 4.3, 8.2, 4.3, 600, 'conv', '12')];
  byId('r4').emitters = [rad('Radiator onder raam', 0.8, 0.2, 2.6, 0.2, 1800)];
  byId('r5').emitters = [rad('Handdoekradiator', 8.8, 0.5, 8.8, 1.3, 700)];
  byId('r6').emitters = [rad('Radiator', 5.5, 4.3, 6.9, 4.3, 1100)];
  return normalizeProject({
    id: 'p' + rid(),
    name: 'Voorbeeldwoning',
    example: true,
    updatedAt: 0,
    settings: { ...DEFAULT_SETTINGS },
    materials: presetMaterials(),
    floors: [
      { id: 'f0', name: 'Begane grond' },
      { id: 'f1', name: '1e verdieping' },
      { id: 'f2', name: 'Zolder' }
    ],
    constructions: C,
    rooms,
    transfers: [
      { id: 't1', from: 'r1', to: 'r2', q: 100 },
      { id: 't2', from: 'r4', to: 'r5', q: 50 },
      { id: 't3', from: 'r6', to: 'r5', q: 25 }
    ]
  });
}
function emptyProject(name) {
  const p = exampleProject();
  return normalizeProject({
    id: 'p' + rid(),
    name: name || tt('Nieuw project'),
    example: false,
    updatedAt: Date.now(),
    settings: { ...DEFAULT_SETTINGS },
    materials: p.materials,
    constructions: p.constructions,
    floors: [{ id: 'f' + rid(), name: tt('Begane grond') }],
    rooms: []
  });
}
/* A project can come from anywhere: a shared link, an imported file, the browser storage. Much of it ends up in HTML
   and SVG attributes (ids, kinds, colours, coordinates), and only names are escaped everywhere. So before anything
   else: no quotes or angle brackets in any text except names, numbers for coordinates, real colours and images.
   Without this a crafted link could run its own script on the site. */
const FREE_TEXT = new Set(['name', 'label']); // escaped with esc() wherever they are shown
const NUM_KEYS = new Set(['x', 'y', 'z']);
const COLOR_RE = /^#[0-9a-f]{3,8}$/i;
const IMAGE_RE = /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/]+=*$/i;
function scrubProject(o, depth = 0) {
  if (depth > 40 || !o || typeof o !== 'object') return;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (/[^\w.-]/.test(k) || k === '__proto__') delete o[k];
    else if (typeof v === 'string') {
      if (k === 'color') o[k] = COLOR_RE.test(v) ? v : '';
      else if (NUM_KEYS.has(k)) o[k] = Number.isFinite(+v) ? +v : 0;
      else if (!FREE_TEXT.has(k)) o[k] = v.replace(/[<>"'`&\\\u0000-\u001f]/g, '');
    } else if (v && typeof v === 'object') scrubProject(v, depth + 1);
    else if (NUM_KEYS.has(k) && typeof v !== 'number') o[k] = Number.isFinite(+v) ? +v : 0;
  }
}
function normalizeProject(p) {
  if (!p || typeof p !== 'object') return null;
  const imgs = p.images && typeof p.images === 'object' ? p.images : {};
  delete p.images; // checked on their own below: the base64 in them must stay as it is
  scrubProject(p);
  p.images = imgs;
  p.id = String(p.id || 'p' + rid()).replace(/[^A-Za-z0-9_-]/g, '') || 'p' + rid();
  p.name = String(p.name || tt('Project'));
  if (typeof p.shared !== 'string') delete p.shared; // fingerprint of the share link this copy came from (js/share.js)
  const legacy = p.settings && !p.settings.ventSys; // projects from before ventilation per room: keep their results
  // the standby loss used to be kWh per day at the tank temperature; now watts as on the label (65 °C, room 20 °C)
  if (p.settings && p.settings.dhwLossW == null && Number.isFinite(+p.settings.dhwLoss))
    p.settings.dhwLossW = Math.round(
      (((+p.settings.dhwLoss * 1000) / 24) * BOILER_LABEL_DT) / Math.max(5, (+p.settings.dhwTemp || 50) - 20)
    );
  if (p.settings) delete p.settings.dhwLoss;
  p.settings = { ...DEFAULT_SETTINGS, ...(p.settings || {}) };
  p.settings.curvePts = (Array.isArray(p.settings.curvePts) ? p.settings.curvePts : DEFAULT_SETTINGS.curvePts)
    .slice(0, 10)
    .map(t => (t === null || t === '' || !Number.isFinite(+t) ? null : Math.max(-30, Math.min(25, +t))));
  if (typeof p.settings.gasNet !== 'string') p.settings.gasNet = '';
  p.settings.postcode = String(p.settings.postcode == null ? '' : p.settings.postcode)
    .replace(/\s/g, '')
    .slice(0, 6);
  p.settings.station =
    typeof p.settings.station === 'string' || typeof p.settings.station === 'number' ? String(p.settings.station) : '';
  // energy prices: an own price, or null for the current average. The old built-in prices (0,25 and 1,35) become the average.
  // hot water hours: the old built-in 1,5 hours becomes the calculated value
  {
    const v = p.settings.dhwHours;
    p.settings.dhwHours = v == null || v === '' || !Number.isFinite(+v) || +v === 1.5 ? null : +v;
  }
  ['pEl', 'pGas'].forEach(k => {
    const v = p.settings[k];
    if (v == null || v === '' || !Number.isFinite(+v) || +v === { pEl: 0.25, pGas: 1.35 }[k]) p.settings[k] = null;
    else p.settings[k] = +v;
  });
  p.settings.dhwOn = p.settings.dhwOn !== false;
  p.settings.coolOn = p.settings.coolOn === true;
  if (p.settings.trv === 'heimeier-eclipse') p.settings.trv = 'heimeier-eclipse-150'; // key renamed (11-2026)
  const adv = p.settings.advice || {};
  p.settings.advice = {};
  Object.keys(ADVICE_DEFAULT).forEach(k => {
    p.settings.advice[k] = { ...ADVICE_DEFAULT[k], ...(adv[k] || {}) };
  });
  p.advSel = p.advSel && typeof p.advSel === 'object' ? p.advSel : {};
  if (legacy) {
    const S = p.settings;
    S.infMode = 'n';
    S.ventSys = 'C';
    if (S.tSupply > S.te) {
      S.ventSys = 'D';
      S.eta = Math.max(0, Math.min(1, Math.round(((S.tSupply - S.te) / (S.tRet - S.te)) * 1000) / 1000));
    }
  }
  p.constructions = Array.isArray(p.constructions) ? p.constructions : [];
  // constructions added to the presets later: added once to existing projects (removing them afterwards is respected)
  if ((p.conPresetV | 0) < 1) {
    [INNER_DOOR].forEach(c => {
      if (!p.constructions.some(x => x.id === c.id || x.name === c.name)) p.constructions.push(clone(c));
    });
    p.conPresetV = 1;
  }
  p.materials = Array.isArray(p.materials) && p.materials.length ? p.materials : presetMaterials();
  {
    const v = p.matPresetV | 0;
    Object.keys(MAT_ADDED)
      .map(Number)
      .filter(k => k > v)
      .forEach(k =>
        MAT_ADDED[k].forEach(id => {
          if (!p.materials.some(m => m.id === id)) p.materials.push(presetMaterials().find(m => m.id === id));
        })
      );
    p.matPresetV = Math.max(v, ...Object.keys(MAT_ADDED).map(Number));
  }
  p.materials.forEach(m => {
    m.id = m.id || rid();
    m.type = ['lambda', 'R', 'spouw'].includes(m.type) ? m.type : 'lambda';
    m.lambda = +m.lambda || 0;
    m.R = +m.R || 0;
    m.color = m.color || '#BBBBBB';
    m.name = String(m.name || tt('Materiaal'));
  });
  p.constructions.forEach((c, i) => {
    c.id = c.id || rid();
    c.kind = KINDS[c.kind] ? c.kind : 'wand';
    c.U = Number(c.U) || 0;
    c.color = c.color || PALETTE[i % PALETTE.length];
    c.name = String(c.name || tt('Constructie'));
    c.mode = c.mode === 'lagen' ? 'lagen' : 'U';
    c.inner = !!c.inner;
    if (+c.Una > 0) c.Una = +c.Una;
    else delete c.Una;
    // g-value of the glass (cooling load); absent = estimated from the U-value
    if (c.g !== '' && c.g != null && Number.isFinite(+c.g) && +c.g >= 0 && +c.g <= 1) c.g = +c.g;
    else delete c.g;
    c.layers = Array.isArray(c.layers)
      ? c.layers.map(l => ({
          id: l.id || rid(),
          mid: l.mid || '',
          d: +l.d || 0,
          vent: ['niet', 'zwak', 'sterk'].includes(l.vent) ? l.vent : 'niet',
          mix: l.mix && l.mix.mid ? { mid: l.mix.mid, pct: +l.mix.pct || 0 } : null,
          ...(l.off ? { off: true } : {}),
          ...(l.meas === 'new' || l.meas === 'gone' ? { meas: l.meas } : {})
        }))
      : [];
    syncU(c, p);
  });
  p.rooms = Array.isArray(p.rooms) ? p.rooms.filter(r => r && Array.isArray(r.pts) && r.pts.length >= 3) : [];
  p.floors = Array.isArray(p.floors) && p.floors.length ? p.floors.filter(f => f && f.id) : [];
  if (!p.floors.length) p.floors = [{ id: 'f' + rid(), name: tt('Begane grond') }];
  p.floors.forEach(f => {
    f.name = String(f.name || tt('Verdieping'));
    f.below = f.below === 'kelder' || f.below === 'kruip' ? f.below : '';
    // underlay image: position and size in metres, opacity 0.1–1, rotation in degrees around its centre
    const b = f.bg;
    if (b && typeof b.img === 'string' && +b.w > 0 && +b.h > 0)
      f.bg = {
        img: b.img,
        x: +b.x || 0,
        y: +b.y || 0,
        w: +b.w,
        h: +b.h,
        op: Math.min(1, Math.max(0.1, +b.op || 0.5)),
        ...(Number.isFinite(+b.rot) && +b.rot ? { rot: ((((+b.rot + 180) % 360) + 360) % 360) - 180 } : {}),
        ...(b.flip ? { flip: true } : {}) // mirrored left-right in the image itself, before the rotation
      };
    else delete f.bg;
  });
  p.images = p.images && typeof p.images === 'object' ? p.images : {};
  // images that no floor uses any more (removed or replaced underlays) are dropped when a project is opened
  Object.keys(p.images).forEach(k => {
    if (
      /[^\w.-]/.test(k) ||
      typeof p.images[k] !== 'string' ||
      !IMAGE_RE.test(p.images[k]) ||
      !p.floors.some(f => f.bg && f.bg.img === k)
    )
      delete p.images[k];
  });
  const rids = new Set(p.rooms.map(r => r.id));
  p.transfers = (Array.isArray(p.transfers) ? p.transfers : [])
    .map(t => ({ id: t.id || rid(), from: t.from, to: t.to, q: Math.max(0, +t.q || 0) }))
    .filter(t => rids.has(t.from) && rids.has(t.to));
  // air flows over to one other room (the amount follows by itself)
  p.rooms.forEach(
    r => (r.flowTo = typeof r.flowTo === 'string' && rids.has(r.flowTo) && r.flowTo !== r.id ? r.flowTo : '')
  );
  // a vide up to the roof can take its roof from a chosen room (otherwise from the sloped room next to it)
  p.rooms.forEach(
    r => (r.roofFrom = typeof r.roofFrom === 'string' && rids.has(r.roofFrom) && r.roofFrom !== r.id ? r.roofFrom : '')
  );
  // older projects: a room with exactly one manual transfer that carries exactly what is left becomes 'flows over to'
  p.rooms.forEach(r => {
    if (r.flowTo) return;
    const out = p.transfers.filter(t => t.from === r.id);
    if (out.length !== 1) return;
    const inn = (+r.sup || 0) + p.transfers.filter(t => t.to === r.id).reduce((a, t) => a + t.q, 0);
    if (Math.abs(inn - (+r.ext || 0) - out[0].q) < 0.5) {
      r.flowTo = out[0].to;
      p.transfers = p.transfers.filter(t => t !== out[0]);
    }
  });
  p.rooms.forEach(r => {
    if (!p.floors.some(f => f.id === r.floorId)) r.floorId = p.floors[0].id;
  });
  // where the heat pump stands (start of the pipe network)
  p.hpPos =
    p.hpPos &&
    p.floors.some(f => f.id === p.hpPos.floorId) &&
    Number.isFinite(+p.hpPos.x) &&
    Number.isFinite(+p.hpPos.y)
      ? { floorId: p.hpPos.floorId, x: +p.hpPos.x, y: +p.hpPos.y }
      : null;
  // appendages in the main pipe at the heat pump: type (data/appendages.json), number, kv
  p.fittings = (Array.isArray(p.fittings) ? p.fittings : [])
    .filter(x => x && typeof x === 'object')
    .map(x => ({
      id: x.id || rid(),
      type: String(x.type || 'anders'),
      n: Math.max(1, Math.round(+x.n) || 1),
      kv: +x.kv > 0 ? +x.kv : 10
    }));
  p.pipes = (Array.isArray(p.pipes) ? p.pipes : [])
    .filter(x => x && Array.isArray(x.pts) && x.pts.length >= 2 && p.floors.some(f => f.id === x.floorId))
    .map(x => {
      const mat = PIPES[x.mat] ? x.mat : 'pex';
      let dn = String(x.dn || '');
      if (mat === 'staal' && OLD_STEEL[dn]) dn = OLD_STEEL[dn];
      if (!PIPES[mat].d[dn]) dn = Object.keys(PIPES[mat].d)[0];
      return {
        id: x.id || rid(),
        floorId: x.floorId,
        pts: x.pts.map(q => ({ x: +q.x || 0, y: +q.y || 0 })),
        mat,
        dn,
        extra: Math.max(0, +x.extra || 0),
        name: String(x.name || tt('Leiding')),
        ...(x.hidden ? { hidden: true } : {}), // in floor, wall or boxing: flow noise not audible
        // height: along the floor (default), along the ceiling, or at its own height above the floor (m)
        ...(['plafond', 'invloer', 'inplafond'].includes(x.at)
          ? { at: x.at }
          : x.at === 'hoogte'
            ? { at: 'hoogte', z: Math.max(0, +x.z || 0) }
            : {})
      };
    });
  // risers: a vertical pipe at one point, from one floor to another. Older projects joined the same point on two
  // floors that follow each other; those become risers here, with the material of the pipe on the lower floor.
  if (!Array.isArray(p.risers)) {
    const key = (f, q) => f + '|' + Math.round(q.x * 100) + '|' + Math.round(q.y * 100),
      at = new Map();
    p.pipes.forEach(pp => pp.pts.forEach(q => at.has(key(pp.floorId, q)) || at.set(key(pp.floorId, q), pp)));
    p.risers = [];
    p.floors.slice(0, -1).forEach((f, i) => {
      const up = p.floors[i + 1].id,
        done = new Set();
      p.pipes
        .filter(pp => pp.floorId === f.id)
        .forEach(pp =>
          pp.pts.forEach(q => {
            const k = key(up, q);
            if (!at.has(k) || done.has(k)) return;
            done.add(k);
            // one riser through several floors in the same place, when it is the same pipe
            const on = p.risers.find(
              rs =>
                rs.to === f.id &&
                rs.mat === pp.mat &&
                rs.dn === pp.dn &&
                Math.abs(rs.x - q.x) < 0.01 &&
                Math.abs(rs.y - q.y) < 0.01
            );
            if (on) on.to = up;
            else p.risers.push({ x: q.x, y: q.y, from: f.id, to: up, mat: pp.mat, dn: pp.dn, hidden: pp.hidden });
          })
        );
    });
  }
  p.risers = p.risers
    .filter(x => x && Number.isFinite(+x.x) && Number.isFinite(+x.y))
    .map((x, i) => {
      let a = p.floors.findIndex(f => f.id === x.from),
        b = p.floors.findIndex(f => f.id === x.to);
      if (a > b) [a, b] = [b, a];
      if (a < 0 || a === b) return null;
      const mat = PIPES[x.mat] ? x.mat : 'pex';
      let dn = String(x.dn || '');
      if (mat === 'staal' && OLD_STEEL[dn]) dn = OLD_STEEL[dn];
      if (!PIPES[mat].d[dn]) dn = Object.keys(PIPES[mat].d)[0];
      return {
        id: x.id || rid(),
        x: +x.x,
        y: +x.y,
        from: p.floors[a].id,
        to: p.floors[b].id,
        mat,
        dn,
        name: String(x.name || tt('Stijgleiding ') + (i + 1)),
        ...(x.hidden ? { hidden: true } : {})
      };
    })
    .filter(Boolean);
  p.rooms.forEach(r => {
    // an unheated room (crawl space, basement, storage): no heat loss of its own, its temperature counts for its neighbours
    r.heated = r.heated !== false;
    // a crawl space: soil, ground cover and ventilation for its heat balance (see crawlBalance)
    if (r.crawl && typeof r.crawl === 'object') {
      const c = r.crawl;
      r.crawl = {
        soil: CRAWL_SOIL[c.soil] ? c.soil : 'zand',
        cover: CRAWL_COVER[c.cover] ? c.cover : 'geen',
        coverD: Math.max(0, Math.min(1000, +c.coverD || 0)),
        vent: CRAWL_VENT[c.vent] ? c.vent : 'normaal',
        auto: c.auto !== false
      };
    } else delete r.crawl;
    // counts as living space (woonoppervlak): true/false when the user chose, otherwise guessed from name and heating
    if (typeof r.go !== 'boolean') delete r.go;
    r.id = r.id || rid();
    r.name = String(r.name || tt('Ruimte'));
    r.temp = Number.isFinite(+r.temp) ? +r.temp : 20;
    r.height = +r.height > 0 ? +r.height : p.settings.height;
    if (r.sup == null && r.ext == null) {
      r.sup = r3((Number(r.qv) || 0) * 3.6);
      r.ext = 0;
    }
    delete r.qv;
    r.sup = Math.max(0, +r.sup || 0);
    r.ext = Math.max(0, +r.ext || 0);
    r.floor = r.floor || { cid: '', adj: 'grond', t: 20 };
    r.ceil = r.ceil || { cid: '', adj: 'temp', t: 20 };
    // optional second construction for the part of a floor/ceiling with nothing below/above (overhang, flat roof)
    ['floor', 'ceil'].forEach(k => (r[k].cidOut = typeof r[k].cidOut === 'string' ? r[k].cidOut : ''));
    const dakC = (p.constructions.find(c => c.kind === 'dak') || {}).id || '';
    r.emitters = (Array.isArray(r.emitters) ? r.emitters : [])
      .filter(e => e && (e.kind === 'vv' ? Array.isArray(e.pts) && e.pts.length >= 3 : e.a && e.b))
      .map(e => {
        const kind = EM_KINDS[e.kind] ? e.kind : 'rad';
        const mat = PIPES[e.pipe && e.pipe.mat] ? e.pipe.mat : kind === 'vv' ? 'pex' : 'koper';
        let dn = String((e.pipe && e.pipe.dn) || (kind === 'vv' ? '16' : '15'));
        if (mat === 'staal' && OLD_STEEL[dn]) dn = OLD_STEEL[dn];
        if (!PIPES[mat].d[dn]) dn = Object.keys(PIPES[mat].d)[1];
        return {
          id: e.id || rid(),
          kind,
          name: String(e.name || EM_KINDS[kind]),
          a: e.a,
          b: e.b,
          pts: e.pts,
          p: Math.max(0, +e.p || 0),
          n: +e.n || EM_N[kind] || 1.3,
          spacing: [10, 15, 20].includes(+e.spacing) ? +e.spacing : 15,
          cover: VV_COVER[e.cover] ? e.cover : 'tegels',
          boost: !!e.boost && (kind === 'rad' || kind === 'conv'),
          boostPct: Number.isFinite(+e.boostPct) && +e.boostPct >= 0 ? +e.boostPct : 40,
          // how the boost is counted: fixed percentage, own fans (count, model, speed) or built in by the maker
          boostMode: ['pct', 'fans', 'fab'].includes(e.boostMode) ? e.boostMode : 'pct',
          fan: {
            model: FANS.modellen[e.fan && e.fan.model] ? e.fan.model : 'arctic-p14',
            count: e.fan && +e.fan.count >= 0 ? Math.round(+e.fan.count) : 2,
            pct: e.fan && Number.isFinite(+e.fan.pct) ? Math.min(100, Math.max(0, +e.fan.pct)) : 100,
            m3h: e.fan && +e.fan.m3h > 0 ? +e.fan.m3h : 100
          },
          pipe: { mat, dn },
          rt: RAD_TYPES[e.rt] ? e.rt : '',
          // fancoil from the list (data/fancoils.json) and the fan speed it is designed for
          fc: kind === 'fan' && FANCOILS[e.fc] ? e.fc : '',
          fcStand: FC_STANDS[e.fcStand] ? e.fcStand : '',
          ...(kind === 'fan' && +e.pCool > 0 ? { pCool: +e.pCool } : {}), // own fancoil: sensible cooling (W)
          rh: +e.rh > 0 ? +e.rh : 600,
          rl: +e.rl > 0 ? +e.rl : 0,
          loops: [1, 2, 3, 4].includes(+e.loops) ? +e.loops : 1,
          // planned: 'new' (comes in) or 'gone' (goes out), see emAbsent
          ...(e.plan === 'new' || e.plan === 'gone' ? { plan: e.plan } : {}),
          // what replaces this radiator or convector (see emEff)
          ...(e.up && typeof e.up === 'object' && (kind === 'rad' || kind === 'conv')
            ? {
                up: {
                  rt: kind === 'rad' && RAD_TYPES[e.up.rt] ? e.up.rt : '',
                  rh: +e.up.rh > 0 ? +e.up.rh : 600,
                  rl: +e.up.rl > 0 ? +e.up.rl : 1000,
                  p: Math.max(0, +e.up.p || 0),
                  n: +e.up.n >= 0.8 && +e.up.n <= 2 ? +e.up.n : EM_N[kind] || 1.3,
                  boost: !!e.up.boost
                }
              }
            : {}),
          // the pipe this emitter is connected to: a pipe that ends on it; then it does not hang on another pipe nearby
          ...(typeof e.link === 'string' && e.link ? { link: e.link } : {}),
          trv: typeof e.trv === 'string' ? (e.trv === 'heimeier-eclipse' ? 'heimeier-eclipse-150' : e.trv) : '' // '' = the valve chosen for the whole house
        };
      });
    r.emitters.forEach(syncRad);
    r.kind = ['normaal', 'trap', 'vide'].includes(r.kind) ? r.kind : 'normaal';
    if (r.stair && typeof r.stair === 'object')
      r.stair = {
        shape: STAIR_SHAPES[r.stair.shape] ? r.stair.shape : 'recht',
        edge: r.stair.edge | 0,
        side: r.stair.side === 'b' ? 'b' : 'a',
        w: +r.stair.w > 0 ? +r.stair.w : 0.85
      };
    else delete r.stair;
    {
      const bi = p.floors.findIndex(x => x.id === r.floorId),
        ti = p.floors.findIndex(x => x.id === r.spanTo);
      if (!(ti > bi)) r.spanTo = null;
    }
    r.roof = Object.assign(
      { type: 'plat', pitch: 45, knee: 0.6, edge: 0, low: 'min', cid: dakC, adj: 'buiten', t: 20 },
      r.roof || {}
    );
    // knee walls (knieschotten) under a sloped roof: on/off and height (drawing only)
    // roof windows and dormers on a sloped roof
    r.roof.items = (Array.isArray(r.roof.items) ? r.roof.items : [])
      .filter(it => it && (it.kind === 'raam' || it.kind === 'kapel'))
      .map(it => ({
        id: it.id || rid(),
        kind: it.kind,
        name: String(it.name || (it.kind === 'raam' ? tt('Dakraam') : tt('Dakkapel'))),
        slope: it.slope | 0,
        ...(it.shade === 'binnen' || it.shade === 'buiten' ? { shade: it.shade } : {}),
        w: +it.w > 0 ? +it.w : 1,
        h: +it.h > 0 ? +it.h : 1,
        hf: +it.hf > 0 ? +it.hf : 1.5,
        cid: it.cid || '',
        cidW: it.cidW || '',
        cidR: it.cidR || '',
        winw: +it.winw >= 0 ? +it.winw : 1.6,
        winh: +it.winh >= 0 ? +it.winh : 1,
        wincid: it.wincid || '',
        ...(Number.isFinite(+it.u) && it.u !== null && it.u !== '' ? { u: +it.u } : {}),
        ...(Number.isFinite(+it.d) && it.d !== null && it.d !== '' ? { d: +it.d } : {})
      }));
    r.roof.kneeOn = !!r.roof.kneeOn;
    r.roof.kneeH = +r.roof.kneeH > 0 ? +r.roof.kneeH : 1;
    if (!ROOF_TYPES[r.roof.type]) r.roof.type = 'plat';
    if (typeof r.roof.flat !== 'boolean') r.roof.flat = true; // older projects: the room height always acted as a flat ceiling under a sloped roof
    r.roof.edge = Math.max(0, Math.min(r.pts.length - 1, r.roof.edge | 0));
    r.walls = Array.isArray(r.walls) ? r.walls : [];
    while (r.walls.length < r.pts.length) r.walls.push({ cuts: [], segs: [seg('', 'auto')] });
    r.walls.length = r.pts.length;
    r.walls.forEach(w => {
      w.cuts = (w.cuts || [])
        .map(Number)
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      w.segs = w.segs || [];
      while (w.segs.length < w.cuts.length + 1) w.segs.push(seg('', 'auto'));
      w.segs.length = w.cuts.length + 1;
      w.segs.forEach(s => {
        s.adj = s.adj || 'auto';
        s.adjT = Number.isFinite(+s.adjT) ? +s.adjT : 20;
        s.openings = (s.openings || []).map(o => ({
          id: o.id || rid(),
          name: o.name || tt('Raam'),
          w: +o.w || 0,
          h: +o.h || 0,
          cid: o.cid || '',
          ...(o.lk ? { lk: String(o.lk) } : {}),
          ...(o.vr ? { vr: true } : {}),
          ...(o.shade === 'binnen' || o.shade === 'buiten' ? { shade: o.shade } : {}),
          ...(typeof o.at === 'number' && isFinite(o.at) ? { at: o.at } : {}),
          ...(typeof o.sill === 'number' && isFinite(o.sill) && o.sill >= 0 ? { sill: o.sill } : {})
        }));
      });
    });
  });
  return p;
}

/* ---------- state ---------- */
let all = {}; // id -> project
let P = null; // current project
let tab = 'sel',
  sel = null,
  tool = 'select';
let view = { s: 60, tx: 60, ty: 70 };
let drawPts = [],
  hover = null,
  drag = null,
  pan = null,
  spaceDown = false,
  hoverSplit = null,
  cursorW = null;
let undoStack = [],
  redoStack = [],
  undoArmed = false;
let confirmDel = false,
  hoverSeg = null;
let curFloor = null,
  showUnder = true;
try {
  showUnder = localStorage.getItem('wvt.under') !== '0';
} catch (_) {}
const floorIdx = id => P.floors.findIndex(f => f.id === id);
const curRooms = () => P.rooms.filter(r => r.floorId === curFloor);
// the underlay: by default the floor directly below; per floor another floor can be picked (per viewer)
let underPick = {};
try {
  underPick = JSON.parse(localStorage.getItem('wvt.underpick') || '{}') || {};
} catch (_) {}
function defaultUnder(fid) {
  const i = floorIdx(fid);
  return i > 0 ? P.floors[i - 1] : null;
}
function underFloor() {
  const id = underPick[curFloor];
  const f = id && id !== curFloor ? P.floors.find(x => x.id === id) : null;
  return f || defaultUnder(curFloor);
}
function setUnder(id) {
  if (id) {
    showUnder = true;
    if (defaultUnder(curFloor) && defaultUnder(curFloor).id === id) delete underPick[curFloor];
    else underPick[curFloor] = id;
  } else showUnder = false;
  try {
    localStorage.setItem('wvt.under', showUnder ? '1' : '0');
    localStorage.setItem('wvt.underpick', JSON.stringify(underPick));
  } catch (_) {}
  renderFloorbar();
  renderCanvas();
}
function toggleUnder() {
  if (underFloor()) setUnder(showUnder ? '' : underFloor().id);
}
const underRooms = () => {
  const f = underFloor();
  return showUnder && f ? P.rooms.filter(r => r.floorId === f.id && !presentOn(r, curFloor)) : [];
};
// a room spans from its own floor up to spanTo (stairwell, void)
function levelsOf(r) {
  const a = floorIdx(r.floorId),
    b = r.spanTo ? floorIdx(r.spanTo) : -1;
  return [a, b > a ? b : a];
}
const spans = r => {
  const l = levelsOf(r);
  return l[1] > l[0];
};
function presentOn(r, fid) {
  const i = floorIdx(fid),
    l = levelsOf(r);
  return i >= l[0] && i <= l[1];
}
function levelsMeet(r, o) {
  const a = levelsOf(r),
    b = levelsOf(o);
  return a[0] <= b[1] && b[0] <= a[1];
}
const videRooms = () => P.rooms.filter(r => r.floorId !== curFloor && presentOn(r, curFloor));
const snapRooms = () => curRooms().concat(underRooms(), videRooms());
function setFloor(id, keepSel) {
  if (!P.floors.some(f => f.id === id)) id = P.floors[0].id;
  if (curFloor === id) return;
  if (pendSplit) closeAsk();
  curFloor = id;
  if (!keepSel) sel = null;
  drawPts = [];
  drag = null;
  try {
    localStorage.setItem('wvt.floor.' + P.id, id);
  } catch (_) {}
  renderAll();
}
// layers in the drawing that can be switched off (per viewer)
let layers = { pipes: true, emit: true, air: true, stairs: true };
try {
  Object.assign(layers, JSON.parse(localStorage.getItem('wvt.layers') || '{}'));
} catch (_) {}
let layersOpen = false,
  underOpen = false;
const layerOn = k => layers[k] !== false;
const LAYERS = [
  ['pipes', tt('Leidingen en warmtepomp')],
  ['emit', tt('Radiatoren en vloerverwarming')],
  ['air', tt('Luchtstromen (ventilatie)')],
  ['stairs', tt('Trappen')],
  ['bg', tt('Onderlegger (afbeelding)')]
];
function setLayer(k, on) {
  if (layerOn(k) === on) return;
  layers[k] = on;
  try {
    localStorage.setItem('wvt.layers', JSON.stringify(layers));
  } catch (_) {}
  renderFloorbar();
  renderCanvas();
}
function renderFloorbar() {
  const uf = underFloor(),
    df = defaultUnder(curFloor),
    others = P.floors.filter(f => f.id !== curFloor).reverse();
  $('floorbar').innerHTML =
    `<div class="floors" role="group" aria-label="${tt('Verdieping')}">${P.floors.map(f => `<button data-floor="${f.id}" aria-pressed="${f.id === curFloor}">${esc(f.name)} <span style="opacity:.7">${P.rooms.filter(r => r.floorId === f.id).length}</span></button>`).join('')}<button data-floor="__add" title="${tt('Verdieping toevoegen')}" aria-label="${tt('Verdieping toevoegen')}">+</button></div>
  <details class="layersmenu undmenu" ${underOpen && others.length ? 'open' : ''}><summary class="btn small undbtn" id="btn-under" aria-pressed="${!!(showUnder && uf)}" ${others.length ? '' : 'aria-disabled="true"'} title="${others.length ? tt('Kies welke verdieping lichtgrijs als ondergrond staat (O zet hem aan of uit)') : tt('Er is geen andere verdieping')}">${tt('Ondergrond: {v}', { v: showUnder && uf ? esc(uf.name) : tt('uit') })}</summary><div class="lmenu"><label class="chk"><input type="radio" name="under" data-under="" ${showUnder && uf ? '' : 'checked'}> ${tt('Uit')}</label>${others.map(f => `<label class="chk"><input type="radio" name="under" data-under="${f.id}" ${showUnder && uf && uf.id === f.id ? 'checked' : ''}> ${esc(f.name)}${df && df.id === f.id ? ` <span style="opacity:.6">(${tt('eronder')})</span>` : ''}</label>`).join('')}</div></details>
  <details class="layersmenu" ${layersOpen ? 'open' : ''}><summary class="btn small" title="${tt('Lagen in de tekening aan of uit zetten')}">${tt('Lagen')}${LAYERS.some(([k]) => !layerOn(k)) ? ' ·' + tt('{n} uit', { n: LAYERS.filter(([k]) => !layerOn(k)).length }) : ''}</summary><div class="lmenu">${LAYERS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-layer="${k}" ${layerOn(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></details>
  <button class="btn small" data-heatview aria-pressed="${heatView}" title="${tt('Kleur elk vlak naar zijn warmteverlies per m²: groen is weinig, rood is veel')}">${tt('Warmtebeeld')}</button>`;
}
$('floorbar').addEventListener('change', e => {
  const c = e.target.closest('[data-layer]');
  if (c) setLayer(c.dataset.layer, c.checked);
  const u = e.target.closest('[data-under]');
  if (u && u.checked) {
    underOpen = false;
    setUnder(u.dataset.under);
  }
});
$('floorbar').addEventListener(
  'toggle',
  e => {
    const cl = e.target.classList;
    if (cl && cl.contains('undmenu')) underOpen = e.target.open;
    else if (cl && cl.contains('layersmenu')) layersOpen = e.target.open;
  },
  true
);
$('floorbar').addEventListener('click', e => {
  if (e.target.closest('summary[aria-disabled="true"]')) {
    e.preventDefault();
    return;
  }
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.hasAttribute('data-heatview')) {
    setHeatView(!heatView);
    return;
  }
  if (b.dataset.floor === '__add') {
    addFloor();
    return;
  }
  setFloor(b.dataset.floor);
  requestAnimationFrame(fitIfEmptyView);
});
function addFloor() {
  pushUndo();
  const n = P.floors.length;
  const f = {
    id: 'f' + rid(),
    name: n === 1 ? '1e verdieping' : n === 2 ? '2e verdieping' : n === 3 ? tt('Zolder') : n + 'e verdieping'
  };
  P.floors.push(f);
  markDirty();
  showUnder = true;
  setFloor(f.id);
  toast(`${f.name} toegevoegd. De verdieping eronder staat lichtgrijs als ondergrond.`);
}
// a crawl space or basement: an extra storey under the lowest one; its rooms are unheated by default
function addBelow(kind) {
  pushUndo();
  const f = {
    id: 'f' + rid(),
    name: kind === 'kelder' ? tt('Kelder') : tt('Kruipruimte'),
    below: kind === 'kelder' ? 'kelder' : 'kruip'
  };
  P.floors.unshift(f);
  markDirty();
  setFloor(f.id);
  toast(
    `${f.name} toegevoegd onder de laagste verdieping. Teken hier de ruimte; die is onverwarmd en telt niet mee in het warmteverlies.`
  );
}
// <select> to move an element to another floor
function floorSelect(id, f, cur, label) {
  return `<label class="f" for="${id}">${label || tt('Verdieping')}<select class="in" id="${id}" data-f="${f}">${P.floors
    .map(fl => `<option value="${fl.id}" ${fl.id === cur ? 'selected' : ''}>${esc(fl.name)}</option>`)
    .reverse()
    .join('')}</select></label>`;
}
function fitIfEmptyView() {}
