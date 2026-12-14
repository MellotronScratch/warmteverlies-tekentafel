// Afgifte (radiatoren, convectoren, vloerverwarming), leidingen en systeeminhoud.
'use strict';
/* ---------- heat emitters and their connection pipes ---------- */
const EM_KINDS = { rad: tt('Radiator'), conv: tt('Convector'), fan: tt('Fancoil'), vv: tt('Vloerverwarming') };
const EM_N = { rad: 1.3, conv: 1.4, fan: 1.0, vv: 1.0 };
const EM_NOM = { rad: [75, 65, 20], conv: [75, 65, 20], fan: [35, 30, 20] }; // conditions the stated output refers to
/* ---------- supply/return difference and flow ----------
   Without a set flow, the return temperature from the settings applies and the flow follows from it.
   With a set flow (l/h), the difference follows from the design heat load: ΔT = Φ / (1,163 × q). A higher flow gives a
   smaller ΔT, a higher return and mean water temperature and so more output from the emitters. */
// heat loss of the rooms that are heated by an emitter, in the room itself or elsewhere in its heating zone
const designLoad = () =>
  calcAll().per.reduce((a, x) => {
    const z = zoneOf(x.room);
    return a + ((z ? z.ems.length : (x.room.emitters || []).length) ? roomNeed(x.room) : 0);
  }, 0);
let _dtMemo = null;
function sysDT() {
  const S = P.settings;
  if (!(+S.flow > 0)) return Math.max(0.5, S.twSup - S.twRet);
  if (_dtMemo == null) {
    _dtMemo = Math.min(S.twSup - 15, Math.max(0.5, designLoad() / (1.163 * S.flow)));
    Promise.resolve().then(() => (_dtMemo = null));
  }
  return Math.max(0.5, _dtMemo);
}
const tRet = () => P.settings.twSup - sysDT();
// flow of the whole system at the design load (l/h)
const sysFlow = () => (+P.settings.flow > 0 ? +P.settings.flow : designLoad() / (1.163 * sysDT()));
// rule of thumb for steel panel radiators: output per metre length at 75/65/20 °C (EN 442) for a height of 600 mm,
// scaled with (height/600)^0.9. Within ±10 % of common brands; the manufacturer's table is always better.
// Column radiators (data/radiatoren.json) are given per section; data.js turns that into output per metre as well.
// With a table per height (data/radiatoren.json, perHoogte): output per metre, exponent n and litres per metre for that
// height, in a straight line between two heights in the table and with (height / edge)^0.9 outside it.
function radAt(t, h) {
  h = Math.max(100, +h || 600);
  const T = RAD_H[t];
  if (!T)
    return {
      w: (RAD_TYPES[t] ? RAD_TYPES[t][0] : 0) * Math.pow(h / 600, 0.9),
      n: EM_N.rad,
      l: ((RAD_L[t] || 0) * h) / 600,
      tab: false
    };
  const lo = T[0],
    hi = T[T.length - 1];
  if (h <= lo.h) return { w: lo.w * Math.pow(h / lo.h, 0.9), n: lo.n, l: (lo.l * h) / lo.h, tab: h === lo.h };
  if (h >= hi.h) return { w: hi.w * Math.pow(h / hi.h, 0.9), n: hi.n, l: (hi.l * h) / hi.h, tab: h === hi.h };
  const i = T.findIndex(x => x.h >= h),
    a = T[i - 1],
    b = T[i],
    f = (h - a.h) / (b.h - a.h);
  return { w: a.w + (b.w - a.w) * f, n: a.n + (b.n - a.n) * f, l: a.l + (b.l - a.l) * f, tab: f === 1 };
}
const radP = (t, h, l) => (RAD_TYPES[t] ? Math.round((radAt(t, h).w * Math.max(0, l)) / 1000 / 10) * 10 : 0);
// the exponent n of a radiator type: from the table per height, otherwise the usual 1.3 (a column radiator keeps its own)
const radN = (t, h) => (RAD_H[t] ? Math.round(radAt(t, h).n * 1000) / 1000 : RAD_COL[t] ? null : EM_N.rad);
// short text for reports: "T22 600×1200"
const radText = em => `${em.rt} ${fmtW(em.rh)}×${fmtW(em.rl)}`;
// change the length of a radiator/convector line: the start stays, the end moves along the same direction
function setEmLen(em, mm) {
  const L = emLen(em),
    ux = L > 1e-6 ? (em.b.x - em.a.x) / L : 1,
    uy = L > 1e-6 ? (em.b.y - em.a.y) / L : 0;
  em.b = { x: r3(em.a.x + (ux * mm) / 1000), y: r3(em.a.y + (uy * mm) / 1000) };
}
/* ---------- fancoils uit de lijst (data/fancoils.json) ----------
   em.fc = id in FANCOILS, em.fcStand = ventilatorstand. Het vermogen bij de stand wordt omgerekend naar 35/30/20 °C
   (EM_NOM.fan) met n = 1,0, zodat de rest van de berekening gewoon met em.p werkt. */
const FC_STANDS = {
  uit: tt('ventilator uit'),
  laagst: tt('laagste stand'),
  min: tt('lage stand'),
  midden: tt('middelste stand'),
  max: tt('hoogste stand')
};
const fcOf = em => (em.kind === 'fan' && FANCOILS[em.fc]) || null;
// the chosen speed, or the middle one (else the highest the maker gives)
function fcStand(em, F) {
  const kW = F.verwarmen.kW;
  if (kW[em.fcStand] > 0) return em.fcStand;
  return kW.midden > 0
    ? 'midden'
    : Object.keys(FC_STANDS)
        .filter(s => kW[s] > 0)
        .pop();
}
// W at 35/30/20 °C from the stated output at the maker's conditions (n = 1,0)
function fcP(F, stand) {
  const V = F.verwarmen,
    d = lmtd(V.aanvoer, V.retour, V.lucht);
  return d > 0 ? Math.round((V.kW[stand] * 1000 * lmtd(...EM_NOM.fan)) / d) : 0;
}
function syncRad(em) {
  const F = fcOf(em);
  if (F && F.verwarmen && F.verwarmen.kW) {
    em.fcStand = fcStand(em, F);
    em.p = fcP(F, em.fcStand);
    em.n = EM_N.fan;
  }
  if (em.kind !== 'rad') return;
  if (RAD_TYPES[em.rt]) {
    em.p = radP(em.rt, em.rh, em.rl);
    const n = radN(em.rt, em.rh);
    if (n && !(em.boost && em.boostMode === 'fab')) em.n = n;
  }
  if (em.up && RAD_TYPES[em.up.rt]) {
    em.up.p = radP(em.up.rt, em.up.rh, em.up.rl);
    const n = radN(em.up.rt, em.up.rh);
    if (n) em.up.n = n;
  }
}
/* ---------- vervanging: een radiator of convector die je door een andere vervangt ----------
   em.up = { rt, rh, rl, p, n, boost }: wat ervoor in de plaats komt. De installatie (afgifte, stooklijn, leidingen,
   systeeminhoud) rekent met de vervanging, net als met aangevinkte verbeteradviezen; withEmNow rekent met wat er nu hangt.
   De instellingen van de ventilatoren (boostMode, boostPct, fan) gelden voor beide. */
let _emNow = false;
const canUp = em => em.kind === 'rad' || em.kind === 'conv';
function emEff(em) {
  if (!em.up) return em;
  const o = { ...em };
  delete o.up;
  if (_emNow || !canUp(em)) return o;
  const u = em.up;
  Object.assign(o, { p: u.p, n: u.n, boost: !!u.boost });
  if (em.kind === 'rad') Object.assign(o, { rt: u.rt, rh: u.rh, rl: u.rl });
  return o;
}
function withEmNow(fn) {
  const was = _emNow;
  _emNow = true;
  try {
    return fn();
  } finally {
    _emNow = was;
  }
}
// em.plan: 'new' (comes in, for example underfloor heating instead of a radiator) or 'gone' (goes out). Like the
// replacement: the installation counts with the situation after the change, withEmNow with the situation of now.
const emAbsent = em => (em.plan === 'new' && _emNow) || (em.plan === 'gone' && !_emNow);
const emChanged = em => em.plan === 'new' || em.plan === 'gone' || !!(em.up && canUp(em));
// all emitters that change: replaced, new or going out
const emUps = () => P.rooms.flatMap(r => (r.emitters || []).filter(emChanged).map(em => ({ em, room: r })));
const PLAN_LABEL = () => ({ '': tt('Bestaat al'), new: tt('Komt erbij'), gone: tt('Vervalt') });
// short text for an emitter: "T22 600×1200 met boosters", or the output at 75/65/20
const emText = em =>
  (em.kind === 'rad' && RAD_TYPES[em.rt] ? radText(em) : `${EM_KINDS[em.kind]} ${fmtW(em.p)} W`) +
  (em.boost ? ' met boosters' : '');
// the notice wherever the installation counts with the replacements
function emUpNote() {
  const U = emUps();
  if (!U.length) return '';
  const what = x =>
    x.em.plan === 'new' ? tt('komt erbij') : x.em.plan === 'gone' ? tt('vervalt') : tt('wordt vervangen');
  return `<p class="note"><b>${tt('Met aanpassing van de afgifte:')}</b> ${tt('de installatie rekent met de afgifte na de aanpassing')} (${U.map(x => `<button class="crumb" data-act="selem" data-r="${x.room.id}" data-e="${x.em.id}">${esc(x.em.name)}</button> ${what(x)}`).join(', ')}). ${tt('Tot die klaar is, is de afgifte zoals in de kolom Nu.')}</p>`;
}
// older projects used threaded gas pipe sizes for steel: map them to the steel tube with the nearest bore
// (also without the inch mark: normalizeProject takes quotes out of everything except names)
const OLD_STEEL = { '3/8': '15', '1/2': '18', '3/4': '22', 1: '28', '1 1/4': '35' };
Object.keys(OLD_STEEL).forEach(k => (OLD_STEEL[k + '"'] = OLD_STEEL[k]));
// "32×3 mm" for (alu)pex, "22×1 mm" for copper, "22×1,2 mm" for steel
function dnLabel(mat, dn) {
  const m = PIPES[mat] || PIPES.koper,
    d = m.d[dn];
  return dn + '×' + nv((+dn - d) / 2, 1) + ' mm';
} // outside diameter × wall
const pipeLpm = (mat, dn) => {
  const d = (PIPES[mat] || PIPES.koper).d[dn] || 13;
  return (Math.PI * d * d) / 4000;
}; // litres of water per metre of pipe
const pipeLen = pp => pp.pts.reduce((a, p, i) => (i ? a + dist(pp.pts[i - 1], p) : a), 0);
// storey height of a floor: from its floor to the floor above (the highest room on it)
function storeyH(fid) {
  const rs = P.rooms.filter(r => r.floorId === fid && !spans(r));
  return rs.length ? Math.max(...rs.map(roomTop)) : P.settings.height;
}
// height of a pipe above its floor (m): along the floor, along the ceiling (just under it) or its own height
const pipeZ = pp =>
  pp.at === 'plafond'
    ? Math.max(0, storeyH(pp.floorId) - 0.05)
    : pp.at === 'inplafond'
      ? storeyH(pp.floorId)
      : pp.at === 'hoogte'
        ? pp.z || 0
        : 0;
const pipeAtText = pp =>
  ({ plafond: 'langs het plafond', invloer: 'in de vloer', inplafond: 'in het plafond' })[pp.at] ||
  (pp.at === 'hoogte' ? 'op ' + fmt(pp.z || 0, 2) + ' m' : '');
// water content (litres), indicative: panel radiators per metre at 600 mm high; otherwise per kW of rated output
function emVolume(em) {
  if (emAbsent(em)) return 0;
  em = emEff(em);
  if (em.kind === 'vv') return vvLoop(em) * pipeLpm('pex', '16');
  if (em.kind === 'rad' && RAD_TYPES[em.rt]) return radAt(em.rt, em.rh).l * (em.rl / 1000);
  if (em.kind === 'conv') return Math.max(0, emLen(em) - 0.15) * 2 * (em.loops || 1) * pipeLpm('koper', '15'); // loop(s) of 15 mm copper through the fins
  const F = fcOf(em);
  if (F && +F.inhoud > 0) return +F.inhoud;
  return (Math.max(0, em.p) / 1000) * (em.kind === 'rad' ? 3.4 : 0.5);
}
function systemVolume() {
  const S = P.settings;
  let rad = 0,
    vv = 0,
    fan = 0;
  P.rooms.forEach(r =>
    (r.emitters || []).forEach(em => {
      const v = emVolume(em);
      if (em.kind === 'vv') vv += v;
      else rad += v;
      if (em.kind === 'fan') fan += v;
    })
  );
  // drawn pipes with the vertical pieces to emitters, plus the risers
  const N = (P.pipes || []).length || (P.risers || []).length ? network() : null,
    lpm = pp => 2 * pipeLpm(pp.mat, pp.dn),
    pipes = N
      ? N.edges.filter(e => e.pp && !e.pp.from).reduce((a, e) => a + e.L * lpm(e.pp), 0) +
        N.risers.reduce((a, x) => a + x.L * lpm(x.rs), 0)
      : 0;
  return { pipes, rad, fan, vv, hp: S.hpVol, buf: S.bufVol, total: pipes + rad + vv + S.hpVol + S.bufVol };
}
function pipeCapacity(mat, dn, v = V_OK) {
  const d = ((PIPES[mat] || PIPES.koper).d[dn] || 13) / 1000,
    dT = sysDT();
  return ((v * Math.PI * d * d) / 4) * 1000 * 4.19 * dT;
} // kW at speed v (m/s)
function viewPipe(pp) {
  const len = pipeLen(pp),
    tot = len + pp.extra,
    vol = tot * 2 * pipeLpm(pp.mat, pp.dn),
    vl = vLimit(pp),
    cap = pipeCapacity(pp.mat, pp.dn, vl),
    S = P.settings;
  return `<div class="sec"><button class="crumb" data-act="desel">${tt('← Alle ruimtes')}</button><input class="title" id="f-pipe-name" data-f="pipe.name" value="${esc(pp.name)}" aria-label="${tt('Naam leiding')}"></div>
  <div class="fields">${floorSelect('f-pipe-fl', 'pipe.floorId', pp.floorId)}</div>
  <div class="fields"><label class="f" for="f-pipe-mat">${tt('Materiaal')}<select class="in" id="f-pipe-mat" data-f="pipe.mat">${Object.entries(
    PIPES
  )
    .map(([k, v]) => `<option value="${k}" ${pp.mat === k ? 'selected' : ''}>${v.label}</option>`)
    .join('')}</select></label>
    <label class="f" for="f-pipe-dn">${tt('Diameter')}<select class="in" id="f-pipe-dn" data-f="pipe.dn">${Object.keys(
      PIPES[pp.mat].d
    )
      .map(
        d =>
          `<option value="${esc(d)}" ${pp.dn === d ? 'selected' : ''}>${esc(dnLabel(pp.mat, d))} (inwendig ${nv(PIPES[pp.mat].d[d], 1)} mm)</option>`
      )
      .join('')}</select></label>
    ${numField('f-pipe-x', 'pipe.extra', tt('Extra lengte'), 'm', pp.extra, 1)}</div>
  <div class="fields"><label class="f" for="f-pipe-at">${tt('Hoogte')}<select class="in" id="f-pipe-at" data-f="pipe.at">${[
    ['vloer', tt('Langs de vloer')],
    ['invloer', tt('In de vloer')],
    ['plafond', tt('Langs het plafond')],
    ['inplafond', tt('In het plafond')],
    ['hoogte', tt('Op een eigen hoogte')]
  ]
    .map(([k, l]) => `<option value="${k}" ${(pp.at || 'vloer') === k ? 'selected' : ''}>${l}</option>`)
    .join(
      ''
    )}</select></label>${pp.at === 'hoogte' ? numField('f-pipe-z', 'pipe.z', tt('Boven de vloer'), 'm', pp.z || 0, 2) : ''}</div>
  ${pp.at === 'invloer' ? '<p class="note">De leiding ligt in de vloer, bijvoorbeeld in een mantelbuis in het beton gestort. Hij telt daarom als weggewerkt.</p>' : ''}
  ${pp.at && pp.at !== 'invloer' ? `<p class="note">De leiding loopt ${pipeAtText(pp)} (${fmt(pipeZ(pp), 2)} m boven de vloer${pp.at === 'inplafond' ? ', in de vloer van de verdieping erboven' : ''}). Het stuk omlaag naar een radiator, convector, vloerverwarming of de warmtepomp telt mee in de lengte, en een stijgleiding begint of eindigt op deze hoogte.</p>` : ''}
  ${pipeRiserHtml(pp)}
  <label class="chk"><input type="checkbox" id="f-pipe-hid" data-f="pipe.hidden" ${pp.hidden ? 'checked' : ''}> ${tt('Weggewerkt: in de vloer, een muur, een koof of de kruipruimte')}</label>
  <p class="note">Stromingsgeluid hoor je alleen bij een leiding die in een kamer in het zicht loopt. Een weggewerkte leiding mag daarom sneller stromen: tot ${nv(V_MAX, 1)} m/s in plaats van ${nv(V_OK, 1)} m/s. Daarboven is ook een weggewerkte leiding te klein, omdat het drukverlies snel oploopt. In de tekening is een weggewerkte leiding gestreept.</p>
  ${netPipeHtml(pp)}
  <div class="det">Getekend ${fmt(len)} m + extra ${fmt(pp.extra)} m = ${fmt(tot)} m<br>Inhoud aanvoer + retour: <b>${fmt(vol, 1)} liter</b><br>Draagt bij ${nv(vl, 1)} m/s ongeveer ${fmt(cap, 1)} kW (ΔT ${fmt(sysDT(), 1)} K)</div>
  <p class="note">Eén lijn staat voor aanvoer én retour. Vul bij <i>Extra lengte</i> stukken in die je niet tekent. Koppelingen en bochten tellen niet mee. De inhoud gaat mee in de systeeminhoud onder <button class="crumb" data-act="gotab" data-tab="heat">${tt('Verwarmen')}</button>.</p>
  <p class="note">Hoekpunt verslepen: sleep het. Klik op een + om een punt toe te voegen, en dubbelklik op een punt om het weg te halen.</p>
  <div class="row"><button class="btn danger" data-act="delpipe">${tt('Leiding verwijderen')}</button></div>`;
}
// risers at the ends of a pipe, or buttons to add one
function pipeRiserHtml(pp) {
  const fi = floorIdx(pp.floorId),
    other = P.floors[fi + 1] || P.floors[fi - 1];
  if (!other) return '';
  const ends = [
    ['begin', 'beginpunt', pp.pts[0]],
    ['eind', 'eindpunt', pp.pts[pp.pts.length - 1]]
  ];
  const parts = ends.map(([k, l, q]) => {
    const rs = riserAt(q, pp.floorId);
    return rs
      ? `<button class="crumb" data-act="selriser" data-q="${rs.id}">↕ ${esc(rs.name)}</button> bij het ${l}`
      : `<button class="btn small" data-act="addriser" data-end="${k}">↕ Stijgleiding bij het ${l}</button>`;
  });
  return `<div class="row">${parts.join(' ')}</div>`;
}
// the riser at a point on a floor (within a few centimetres)
const riserAt = (q, fid) =>
  (P.risers || []).find(
    rs => dist(rs, q) <= RISER_TOL && floorIdx(fid) >= floorIdx(rs.from) && floorIdx(fid) <= floorIdx(rs.to)
  );
function viewRiser(rs) {
  const N = network(),
    info = N.risers.find(x => x.rs === rs) || { L: 0, nodes: [] },
    // floors where a pipe, an emitter or the heat pump connects to it
    floors = [
      ...new Set(info.nodes.filter(n => n.ems.length || n === N.root || n.adj.some(e => e.pp !== rs)).map(n => n.f))
    ],
    fl = id => esc(P.floors[floorIdx(id)].name),
    open = [rs.from, rs.to].filter(f => !floors.includes(f)),
    vol = info.L * 2 * pipeLpm(rs.mat, rs.dn);
  return `<div class="sec"><button class="crumb" data-act="desel">${tt('← Alle ruimtes')}</button><input class="title" id="f-rs-name" data-f="riser.name" value="${esc(rs.name)}" aria-label="${tt('Naam stijgleiding')}"></div>
  <div class="fields">${floorSelect('f-rs-from', 'riser.from', rs.from, tt('Van'))}${floorSelect('f-rs-to', 'riser.to', rs.to, tt('Tot en met'))}</div>
  <div class="fields"><label class="f" for="f-rs-mat">${tt('Materiaal')}<select class="in" id="f-rs-mat" data-f="riser.mat">${Object.entries(
    PIPES
  )
    .map(([k, v]) => `<option value="${k}" ${rs.mat === k ? 'selected' : ''}>${v.label}</option>`)
    .join('')}</select></label>
    <label class="f" for="f-rs-dn">${tt('Diameter')}<select class="in" id="f-rs-dn" data-f="riser.dn">${Object.keys(
      PIPES[rs.mat].d
    )
      .map(
        d =>
          `<option value="${esc(d)}" ${rs.dn === d ? 'selected' : ''}>${esc(dnLabel(rs.mat, d))} (inwendig ${nv(PIPES[rs.mat].d[d], 1)} mm)</option>`
      )
      .join('')}</select></label></div>
  <label class="chk"><input type="checkbox" id="f-rs-hid" data-f="riser.hidden" ${rs.hidden ? 'checked' : ''}> ${tt('Weggewerkt: in een koker, muur of kast')}</label>
  ${netPipeHtml(rs)}
  <div class="det">Lengte ${fmt(info.L, 2)} m (van de leiding onderaan tot de leiding bovenaan)<br>Inhoud aanvoer + retour: <b>${fmt(vol, 1)} liter</b>${floors.length ? `<br>Aangesloten op ${floors.map(fl).join(', ')}` : ''}</div>
  ${open.length ? `<p class="note" style="color:var(--warn)">⚠ Op ${open.map(fl).join(' en ')} sluit nog niets aan. Ga naar die verdieping en teken een leiding vanaf het rondje, of sleep het rondje naar het uiteinde van een radiator.</p>` : ''}
  <p class="note">Een stijgleiding verbindt de leidingen die op deze plek beginnen, eindigen of langslopen, op alle verdiepingen van <i>Van</i> tot en met <i>Tot en met</i>. Sleep het ↕-teken om hem te verplaatsen: de leidingpunten erop gaan mee.</p>
  <div class="row"><button class="btn danger" data-act="delriser">${tt('Stijgleiding verwijderen')}</button></div>`;
}
// Minimum system volume for cooling: one minimal compressor run (smallest cooling power × shortest run time) must fit in
// the allowed swing of the water temperature. No defrosting, but a much smaller swing than when heating.
function coolVolume(hp) {
  const S = P.settings,
    kp = hp && hp.koelen && Array.isArray(hp.koelen.punten) ? hp.koelen.punten.filter(p => +p.min > 0) : [];
  if (!kp.length) return null;
  const pMin = Math.max(...kp.map(p => +p.min)),
    own = +hp.koelen.minInhoud > 0;
  return { pMin, own, req: own ? +hp.koelen.minInhoud : (pMin * 1000 * (S.coolRun / 60)) / (1.163 * S.coolSwing) };
}
// the other way round: the shortest compressor run (minutes) that a volume (litres) allows at the smallest cooling power (kW)
const coolRunOf = (vol, pMin, swing) => (pMin > 0 ? (vol * 1.163 * swing * 60) / (pMin * 1000) : 0);
// a card with the required volume and whether there is enough
const volChip = (have, need) =>
  have >= need
    ? `<span class="chip ok">✓ voldoende inhoud (${fmt(have, 0)} l)</span>`
    : `<span class="chip bad">⚠ ${fmt(need - have, 0)} l te weinig: overweeg een schakelvat</span>`;
const volCard = (title, have, need, note) =>
  `<div class="kcard"><div class="kh"><span>${title}</span><b>${fmt(need, 0)} l</b></div><div class="row">${volChip(have, need)}</div><span class="note">${note}</span></div>`;
// the water that counts when cooling: dry (floor or wall, everything) and condensing (fancoils: the floor and radiators are closed)
const coolVols = v => ({ dry: v.total, cond: v.pipes + v.fan + v.hp + v.buf });
// the volume needed for heating (the manufacturer's figure, otherwise the rule of thumb per kW)
function heatVolReq(hp) {
  const max7 = hpAt(hp, 7, 'max');
  return { max7, req: +hp.minInhoud > 0 ? +hp.minInhoud : P.settings.minVolL * max7 };
}
function volumeHtml() {
  if (!hpList) return '';
  const S = P.settings,
    v = systemVolume(),
    hp = curHp();
  const row = (l, x) => `<tr><td>${l}</td><td>${fmt(x, 1)} l</td></tr>`;
  let h = `<div class="sec"><h3>${tt('Systeeminhoud')}</h3>
    <div class="tablewrap"><table class="calc"><tbody>${row(tt('Leidingen (getekend, aanvoer + retour)'), v.pipes)}${row(tt('Radiatoren, convectoren en fancoils'), v.rad)}${row(tt('Vloerverwarming (lussen 16×2)'), v.vv)}${row(tt('Warmtepomp'), v.hp)}${v.buf > 0 ? row(tt('Schakelvat'), v.buf) : ''}<tr class="sum"><td>${tt('Totaal')}</td><td>${fmt(v.total, 0)} l</td></tr></tbody></table></div>
    <div class="fields">${numField('f-s-hpvol', 'set.hpVol', tt('Inhoud warmtepomp'), 'l', S.hpVol, 1)}${numField('f-s-buf', 'set.bufVol', tt('Schakelvat (extra inhoud)'), 'l', S.bufVol, 0)}${numField('f-s-minv', 'set.minVolL', tt('Vuistregel minimaal'), 'l per kW', S.minVolL, 1)}</div>`;
  if (!hp) h += '<p class="note">Kies hierboven een warmtepomp om de inhoud te beoordelen.</p>';
  else {
    const { max7, req } = heatVolReq(hp);
    h += volCard(
      `${tt('Verwarmen')}: ${esc(hp.merk)} ${esc(hp.model)}`,
      v.total,
      req,
      +hp.minInhoud > 0
        ? tt('Minimale inhoud volgens de opgave in de warmtepomplijst.')
        : `Vuistregel: ${nv(S.minVolL, 1)} l per kW maximaal vermogen bij +7 °C (${fmt(max7, 1)} kW). Kijk in de installatiehandleiding voor de echte eis.`
    );
    if (S.coolOn)
      h += `<p class="note">De inhoud bij koelen staat onder <button class="crumb" data-act="gotab" data-tab="cool">${tt('Koelen')}</button>.</p>`;
  }
  return (
    h +
    `<p class="note">Een warmtepomp heeft genoeg water in het systeem nodig om te kunnen ontdooien en niet te vaak aan en uit te gaan. Tel alleen kringen mee die altijd open staan. Hebben radiatoren thermostaatkranen of heeft de vloerverwarming ruimteregeling, dan is de werkelijke inhoud lager. Is de inhoud te klein, dan vergroot een <b>schakelvat</b> de systeeminhoud; bij koelen moet dat tegen condens geïsoleerd zijn. Een <b>buffervat</b> tussen aanvoer en retour (hydraulische scheiding) is iets anders: dat heb je nodig als de warmtepomp meer water moet rondpompen dan het afgiftesysteem aankan, of bij meerdere pompgroepen, zoals vloerverwarming met een eigen mengpomp. Dat volgt niet uit de inhoud maar uit het debiet. Overleg het met de installateur.</p>
    <p class="note">Indicatieve inhoud: paneelradiatoren per meter (bij 600 mm hoog: T11 3 l, T22 5,8 l, T33 8,5 l), kolomradiatoren per lid (staal 0,4 tot 1 l, gietijzer 0,8 tot 1,3 l), andere radiatoren 3,4 l per kW, convectoren een of meer lussen koperbuis 15 mm over de lengte min 15 cm (een lus is twee buizen), fancoils 0,5 l per kW. Aansluitleidingen naar de radiatoren tellen alleen mee als je ze tekent.</p></div>`
  );
}
// the system volume when cooling (tab Koelen): required volume, or the other way round the shortest run it allows
function coolVolumeHtml() {
  const S = P.settings,
    hp = curHp();
  let h = `<div class="sec"><h3>${tt('Systeeminhoud bij koelen')}</h3>`;
  if (!hp)
    return (
      h +
      `<p class="note">Kies onder <button class="crumb" data-act="gotab" data-tab="heat">${tt('Verwarmen')}</button> een warmtepomp om de inhoud bij koelen te beoordelen.</p></div>`
    );
  const cool = coolVolume(hp);
  if (!cool)
    return (
      h +
      (hp.koelen && Array.isArray(hp.koelen.punten) && hp.koelen.punten.length
        ? `<p class="note">De fabrikant geeft voor deze warmtepomp geen kleinste koelvermogen op, alleen ${fmt(Math.max(...hp.koelen.punten.map(p => +p.max || 0)), 1)} kW bij ${nv(+hp.koelen.aanvoer || 18, 0)} °C aanvoer. Zonder kleinste koelvermogen beoordeelt de app de inhoud bij koelen niet.</p>`
        : `<p class="note">Voor deze warmtepomp staan geen koelgegevens in de lijst, dus de app beoordeelt de inhoud bij koelen niet.</p>`) +
      '</div>'
    );
  const v = systemVolume(),
    { dry, cond } = coolVols(v),
    fromVol = !!S.coolFromVol,
    how = cool.own
      ? 'Minimale inhoud bij koelen volgens de opgave in de warmtepomplijst.'
      : `${fmt(cool.pMin, 1)} kW kleinste koelvermogen × ${nv(S.coolRun, 1)} min ÷ (1,16 Wh per liter per K × ${nv(S.coolSwing, 1)} K).`,
    // the other way round: how long the compressor runs at least with the volume there is, and how often it starts at most
    run = vol => coolRunOf(vol, cool.pMin, S.coolSwing),
    runTxt = vol => {
      const t = run(vol);
      return t > 0
        ? `${fmt(t, 1)} min kortste looptijd, hooguit ${fmt(60 / (4 * t), 1)} starts per uur`
        : 'geen inhoud, dus geen looptijd';
    },
    runCard = (title, vol, note) =>
      `<div class="kcard"><div class="kh"><span>${title}</span><b>${fmt(run(vol), 1)} min</b></div><div class="row"><span class="chip">${fmt(vol, 0)} l · ${runTxt(vol)}</span></div><span class="note">${note}</span></div>`,
    dryNote = 'Telt alles mee, net als bij verwarmen.',
    condNote = `Telt alleen leidingen, fancoils, de warmtepomp en het schakelvat: vloerverwarming en radiatoren gaan dicht, anders slaat er vocht op neer.${v.fan > 0 ? '' : ' <b>Er zijn geen fancoils getekend.</b>'}`;
  h += `<p class="note">Totale inhoud ${fmt(v.total, 0)} l; hoe die is opgebouwd en de inhoud van de warmtepomp en een schakelvat staan onder <button class="crumb" data-act="gotab" data-tab="heat">${tt('Verwarmen')}</button>.</p>`;
  h += `<label class="chk"><input type="checkbox" id="f-s-cfromvol" data-f="set.coolFromVol" ${fromVol ? 'checked' : ''}> ${tt('Looptijd laten volgen uit de systeeminhoud')}</label>`;
  h += `<div class="fields">${fromVol ? '' : numField('f-s-crun', 'set.coolRun', tt('Kortste looptijd compressor bij koelen'), 'min', S.coolRun, 1)}${numField('f-s-cswing', 'set.coolSwing', tt('Schommeling koelwater'), 'K', S.coolSwing, 1)}</div>`;
  if (fromVol) {
    const how2 = `Inhoud × 1,16 Wh per liter per K × ${nv(S.coolSwing, 1)} K ÷ ${fmt(cool.pMin, 1)} kW kleinste koelvermogen.`;
    h += runCard(tt('Koelen, droog (vloer of wand)'), dry, `${how2} ${dryNote}`);
    h += runCard(tt('Koelen, condenserend (fancoils)'), cond, `${how2} ${condNote}`);
  } else {
    h += volCard(
      tt('Koelen, droog (vloer of wand)'),
      dry,
      cool.req,
      `${how} Met de inhoud die er nu is: ${runTxt(dry)}. ${dryNote}`
    );
    h += volCard(
      tt('Koelen, condenserend (fancoils)'),
      cond,
      cool.req,
      `${how} Met de inhoud die er nu is: ${runTxt(cond)}. ${condNote}`
    );
  }
  h += `<p class="note">Bij koelen hoeft de warmtepomp niet te ontdooien, maar het water mag maar een paar graden schommelen. Droog koelen gebeurt met water van ongeveer 18 °C: kouder geeft condens op de vloer. Condenserend koelen met fancoils gebeurt met water van ongeveer 7 °C: kouder geeft kans op bevriezing in de warmtewisselaar. De eis per kW is voor beide gelijk; het verschil zit in wat meetelt. Het koelvermogen komt uit de lijst (bij ${nv(+hp.koelen.aanvoer || 18, 0)} °C aanvoer). Bij 7 °C is het kleiner, dus de eis voor condenserend koelen is dan iets lager dan hier staat.</p>
        <p class="note"><b>Wat de kortste looptijd betekent.</b> Is de koelvraag groter dan het kleinste koelvermogen, dan draait de warmtepomp gewoon door. Pas als het huis minder koude vraagt, moet hij aan en uit. De looptijd is dan hoe lang de compressor minstens draait voordat het water de toegestane schommeling kouder is geworden; met koelvraag erbij draait hij langer. Daarna staat hij stil tot het huis het water weer zo veel heeft opgewarmd. Aan en uit samen duren het kortst als de koelvraag de helft van het kleinste koelvermogen is: dan vier keer de kortste looptijd. Bij 6 minuten is dat 24 minuten, dus hooguit 2,5 starts per uur, en alleen bij die ene koelvraag. Het is dus een ondergrens, geen streefwaarde. Fabrikanten geven vaak een kortste looptijd of een grootste aantal starts per uur op (bijvoorbeeld 6 per uur); houd die aan. Een langere looptijd geeft rustiger bedrijf, maar vraagt evenredig meer inhoud: 10 minuten geeft hooguit 1,5 starts per uur.</p>`;
  return h + '</div>';
}
const V_OK = 0.5, // m/s: above this a visible pipe gives audible flow noise
  V_MAX = 0.8; // m/s: above this a pipe is too small (much pressure drop), also when it is hidden away
// hidden: in the floor, a wall, a boxing or the crawl space. Flow noise is not heard there, so up to V_MAX is fine.
const pipeHidden = pp => !!(pp && pp.hidden);
const vLimit = pp => (pipeHidden(pp) ? V_MAX : V_OK); // highest speed without a warning
// 'ok', 'warn' (visible pipe between V_OK and V_MAX: flow noise) or 'bad' (too small: pressure drop, and noise if visible)
function vState(v, pp) {
  return v > V_MAX ? 'bad' : v > V_OK && !pipeHidden(pp) ? 'warn' : 'ok';
}
function lmtd(ts, tr, ti) {
  if (ts <= ti || tr <= ti) return 0;
  if (Math.abs(ts - tr) < 1e-6) return ts - ti;
  return (ts - tr) / Math.log((ts - ti) / (tr - ti));
}
const emArea = em => (em.kind === 'vv' && em.pts ? Math.abs(polyArea(em.pts)) : 0);
const emLen = em => (em.a && em.b ? dist(em.a, em.b) : 0);
const emMid = em => (em.kind === 'vv' ? centroid(em.pts) : { x: (em.a.x + em.b.x) / 2, y: (em.a.y + em.b.y) / 2 });
function emOutput(em, room, ts, tr) {
  const S = P.settings;
  if (emAbsent(em)) return 0;
  em = emEff(em);
  if (ts == null) {
    ts = S.twSup;
    tr = tRet();
  }
  const ti = room.temp,
    dt = lmtd(ts, tr, ti);
  if (dt <= 0) return 0;
  if (em.kind === 'vv') {
    const R = (VV_COVER[em.cover] || VV_COVER.tegels)[1],
      row = VV_KH[em.spacing] || VV_KH[15];
    const x = Math.min(3, Math.max(0, R / 0.05)),
      i = Math.min(2, Math.floor(x));
    const kh = row[i] + (row[i + 1] - row[i]) * (x - i);
    const qmax = 8.92 * Math.pow(Math.max(0, 29 - ti), 1.1); // floor surface at most 29 °C
    return Math.min(kh * dt, qmax) * emArea(em);
  }
  const nom = EM_NOM[em.kind] || EM_NOM.rad,
    d0 = lmtd(nom[0], nom[1], nom[2]),
    q = Math.max(0, em.p) * Math.pow(dt / d0, em.n || EM_N[em.kind] || 1.3),
    bk = boostKind(em);
  if (bk === 'pct') return q * (1 + (em.boostPct || 0) / 100);
  if (bk === 'fans') return Math.max(q, fanHeat(em, (ts + tr) / 2 - ti, d0));
  return q; // 'fab': the stated output and n already include the fans
}
// '' (no boost), 'pct' (fixed percentage), 'fans' (own fans) or 'fab' (built in by the maker)
const boostKind = em => (em.boost && (em.kind === 'rad' || em.kind === 'conv') ? em.boostMode || 'pct' : '');
const fanModel = em =>
  FANS.modellen[em.fan && em.fan.model] || FANS.modellen.anders || { m3h: 100, rpmMin: 0, rpmMax: 100 };
// air through the emitter in m³/h: fans × free-air flow × speed fraction × share that gets through the fins
function fanAir(em, pct) {
  const f = em.fan || {},
    M = fanModel(em);
  pct = pct == null ? f.pct : pct;
  if (!(pct > 0) || !(f.count > 0)) return 0;
  const m3h = f.model === 'anders' ? f.m3h : M.m3h,
    rpm = M.rpmMin + ((M.rpmMax - M.rpmMin) * pct) / 100;
  return f.count * m3h * (rpm / M.rpmMax) * (FANS.doorlaat || 0.7);
}
// forced convection (effectiveness-NTU): the fins transfer UA = UA without fans × ratio, calibrated on Jaga
// Mini Canal Hybrid; the air can at most warm up to the mean water temperature
function fanHeat(em, dTm, d0, pct) {
  const V = fanAir(em, pct);
  if (!(V > 0) || !(dTm > 0) || !(em.p > 0)) return 0;
  const I = FANS.ijking || {},
    C = (V * 1.2 * 1005) / 3600,
    L = emLen(em),
    r = (I.verhouding || 5.5) * Math.pow(L > 0 ? V / (L * (I.luchtPerMeter || 195)) : 1, I.exponent || 0.6),
    eps = 1 - Math.exp(-((em.p / d0) * r) / C);
  return eps * C * dTm;
}
// lowest fan speed (%) at which this emitter, together with the other emitters in its room or heating zone,
// covers the heat loss at the design temperatures: {need, rest, pct} with pct 0 (no fans needed) or Infinity
function fanNeed(em, room) {
  const S = P.settings,
    ts = S.twSup,
    tr = tRet(),
    z = zoneOf(room),
    need = z && z.ems.length ? zoneNeed(z) : roomNeed(room),
    others = z && z.ems.length ? zoneEmit(z, ts, tr) - emOutput(em, room, ts, tr) : roomEmit(room) - emOutput(em, room),
    rest = Math.max(0, need - others),
    at = pct => emOutput({ ...em, fan: { ...em.fan, pct } }, room, ts, tr);
  if (at(0) >= rest) return { need, rest, pct: 0 };
  if (at(100) < rest) return { need, rest, pct: Infinity, max: at(100) };
  let lo = 0,
    hi = 100;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    if (at(m) < rest) lo = m;
    else hi = m;
  }
  return { need, rest, pct: hi, at };
}
function boostLabel(em) {
  const bk = boostKind(em);
  return bk === 'fans' ? ` met ${em.fan.count} ventilator${em.fan.count === 1 ? '' : 'en'}` : bk ? ' met boosters' : '';
}
// the pipe an emitter hangs on, taken from the drawn network (null: not connected)
function emPipe(em, N) {
  if (!(P.pipes || []).length) return null;
  N = N || network();
  const o = N.ems.find(x => x.em === em);
  if (!o || !o.node) return null;
  const e =
    (o.reach && o.node.parent) ||
    o.node.adj
      .filter(x => x.pp)
      .sort((a, b) => (PIPES[a.pp.mat]?.d[a.pp.dn] || 99) - (PIPES[b.pp.mat]?.d[b.pp.dn] || 99))[0];
  return e && e.pp ? e.pp : null;
}
// water flow and velocity in the connecting pipe; state 'los' when no pipe is drawn to the emitter
function pipeCheck(em, W, N) {
  const dT = sysDT();
  const Q = W / (4190 * dT) / 1000, // m³/s
    pp = emPipe(em, N);
  if (!pp) return { lh: Q * 3.6e6, v: 0, pmax: 0, di: 0, state: 'los', pp: null };
  const mat = PIPES[pp.mat] || PIPES.koper;
  const di = (mat.d[pp.dn] || 13) / 1000,
    Ar = (Math.PI * di * di) / 4;
  const v = Q / Ar;
  return {
    lh: Q * 3.6e6,
    v,
    pmax: vLimit(pp) * Ar * 1000 * 4190 * dT,
    di: di * 1000,
    pp,
    state: { ok: 'ok', warn: 'krap', bad: 'te klein' }[vState(v, pp)]
  };
}
const pipeBad = pc => pc.state === 'krap' || pc.state === 'te klein';
function roomEmit(room, ts, tr) {
  return (room.emitters || []).reduce((a, e) => a + emOutput(e, room, ts, tr), 0);
}
/* ---------- heating zones ----------
   Heated rooms joined by an open connection (no wall, for example a kitchen open to the living room, or a hall open to the
   stairwell) share their warmth. For the emitters they count as one zone: the heat loss of all rooms together against the
   output of all radiators and floor heating in them. ISSO 51 also allows open-connected rooms to be taken as one room. */
let _zoneKey = '',
  _zones = null,
  _zoneObjs = [];
function heatZones() {
  const key = JSON.stringify(
      P.rooms.map(r => [r.id, r.floorId, r.spanTo, r.heated, r.pts, r.walls.map(w => [w.cuts, w.segs.map(s => s.adj)])])
    ),
    // the zones hold the room and emitter objects themselves: after undo, another project or a new or removed
    // emitter those are other objects, also when the drawing is the same
    objs = P.rooms.flatMap(r => [r, ...(r.emitters || [])]);
  if (key === _zoneKey && _zones && objs.length === _zoneObjs.length && objs.every((o, i) => o === _zoneObjs[i]))
    return _zones;
  _zoneObjs = objs;
  const heated = P.rooms.filter(r => r.heated !== false),
    up = {};
  heated.forEach(r => (up[r.id] = r.id));
  const find = id => (up[id] === id ? id : (up[id] = find(up[id])));
  heated.forEach(r =>
    r.walls.forEach((w, i) => {
      if (!w.segs.some(s => s.adj === 'open')) return;
      w.segs.forEach((s, j) => {
        if (s.adj !== 'open') return;
        // only when the other side is open as well: a stairwell running through several floors can touch rooms
        // that have an ordinary wall there
        partnersOf(r, i, j).forEach(p => {
          const back = p.o.walls[p.k] && p.o.walls[p.k].segs[p.jj];
          // the back side must be open too, except a vide: that is open on a floor where the room next to it is open
          if (up[p.o.id] == null || !back || (back.adj !== 'open' && !spans(p.o))) return; // an unheated room is not part of a zone
          up[find(p.o.id)] = find(r.id);
        });
      });
    })
  );
  const groups = {};
  heated.forEach(r => (groups[find(r.id)] = groups[find(r.id)] || []).push(r));
  const map = new Map();
  Object.values(groups).forEach(rooms => {
    const ems = rooms.flatMap(r => (r.emitters || []).map(em => ({ em, room: r })));
    // the room with the most (nominal) output leads, its name first; without emitters the largest room.
    // Nominal, not at the design temperatures: those depend on the flow, which depends on the zones.
    const out = r => (r.emitters || []).reduce((a, e) => a + (e.kind === 'vv' ? emArea(e) * 60 : +e.p || 0), 0),
      lead = rooms.slice().sort((a, b) => out(b) - out(a) || Math.abs(polyArea(b.pts)) - Math.abs(polyArea(a.pts)))[0];
    const z = {
      id: lead.id,
      rooms,
      ems,
      lead,
      multi: rooms.length > 1,
      name: [lead, ...rooms.filter(r => r !== lead)].map(r => r.name).join(' + ')
    };
    rooms.forEach(r => map.set(r.id, z));
  });
  _zoneKey = key;
  _zones = map;
  return map;
}
const zoneOf = room => heatZones().get(room.id) || null;
// all zones, in the order of their first room
const zoneList = () => [...new Set(P.rooms.map(r => zoneOf(r)).filter(Boolean))];
// the heat loss the installation is designed for (sel: another choice of measures than the ticked ones): with ticked improvement measures (Resultaten › Verbeteradviezen)
// the loss after those measures. Per construction with a ticked measure: its own U after the measure, otherwise the
// U from the advice rules (only when the construction is above the threshold, as in computeAdvice).
function designTo(sel) {
  const R = P.settings.advice || {},
    to = {},
    on = sel || P.advSel || {};
  Object.keys(on).forEach(id => {
    if (!on[id]) return;
    const con = conById(id);
    if (!con) return;
    const own = measU(con),
      r = R[con.kind],
      u = own != null ? own : r && con.U > r.on ? r.to : null;
    if (u != null && u < con.U) to[id] = u;
  });
  return to;
}
const designAfter = () => Object.keys(designTo()).length > 0;
// heat loss of a room after the measures in to (construction id → U after): per line (U − U after) × A × ΔT less
function roomNeedAfter(room, to) {
  const c = calcRoom(room);
  if (c.unheated) return 0;
  const save = (c.lines || []).reduce((a, l) => {
    const con = l.cid && to[l.cid] != null ? conById(l.cid) : null;
    return con && l.dT > 0 && l.A > 0 ? a + l.A * (con.U - to[l.cid]) * l.dT : a;
  }, 0);
  return Math.max(0, c.total - Math.max(0, save));
}
const roomNeedNow = room => Math.max(0, calcRoom(room).total);
const roomNeed = (room, to) => {
  to = to || designTo();
  return Object.keys(to).length ? roomNeedAfter(room, to) : roomNeedNow(room);
};
const zoneNeed = z => {
  const to = designTo();
  return z.rooms.reduce((a, r) => a + roomNeed(r, to), 0);
};
const zoneNeedNow = z => z.rooms.reduce((a, r) => a + roomNeedNow(r), 0);
// the notice wherever the installation is designed for the loss after the measures
function designNote(short) {
  if (!designAfter()) return '';
  const L = [
    ...new Set(
      computeAdvice(calcAll())
        .filter(a => P.advSel[a.con.id])
        .map(a => a.label.toLowerCase())
    )
  ];
  return short
    ? `<p class="note"><b>Na isoleren:</b> gerekend met het warmteverlies na de aangevinkte verbeteradviezen.</p>`
    : `<div class="warnbox"><b>Gerekend voor na het isoleren.</b> De afgifte, de aanvoertemperatuur, de stooklijn en de leidingdebieten gaan uit van het warmteverlies ná de aangevinkte verbeteradviezen (${L.map(esc).join(', ')}). Dat klopt pas als die maatregelen zijn uitgevoerd; tot die tijd is er meer afgifte of een hogere aanvoertemperatuur nodig. Vink de adviezen uit onder <button class="crumb" data-act="gotab" data-tab="res">${tt('Resultaten')}</button> om met het huis van nu te rekenen.</div>`;
}
const zoneEmit = (z, ts, tr) => z.ems.reduce((a, x) => a + emOutput(x.em, x.room, ts, tr), 0);
// lowest supply temperature at which the emitters of a zone cover its heat loss
function zoneNeededSupply(z, need, dT) {
  dT = dT || sysDT();
  if (!z.ems.length || need <= 0) return null;
  let lo = Math.max(...z.rooms.map(r => r.temp)) + dT + 0.05,
    hi = 90;
  if (zoneEmit(z, hi, hi - dT) < need) return Infinity;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (zoneEmit(z, m, m - dT) >= need) hi = m;
    else lo = m;
  }
  return hi;
}
// crumbs to the rooms of a zone
const zoneLinks = z =>
  z.rooms.map(r => `<button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>`).join(' + ');

// lowest supply temperature (same ΔT as the design) at which the room's emitters cover its heat loss
function neededSupply(room, need, dT) {
  dT = dT || sysDT();
  if (!(room.emitters || []).length || need <= 0) return null;
  let lo = room.temp + dT + 0.05,
    hi = 90;
  if (roomEmit(room, hi, hi - dT) < need) return Infinity;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (roomEmit(room, m, m - dT) >= need) hi = m;
    else lo = m;
  }
  return hi;
}
const vvLoop = em => emArea(em) / ((+em.spacing || 15) / 100) + 10; // pipe in the floor plus ~2×5 m to the manifold
function pointInPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i],
      b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
function shiftEm(em, dx, dy) {
  const e = clone(em);
  const m = p => ({ x: r3(p.x + dx), y: r3(p.y + dy) });
  if (e.a) e.a = m(e.a);
  if (e.b) e.b = m(e.b);
  if (e.pts) e.pts = e.pts.map(m);
  return e;
}
function addEmitter(kind, geom) {
  const mid = kind === 'vv' ? centroid(geom.pts) : { x: (geom.a.x + geom.b.x) / 2, y: (geom.a.y + geom.b.y) / 2 };
  const room = curRooms().find(r => pointInPoly(mid, r.pts));
  if (!room) {
    toast(tt('Teken het afgifte-element binnen een ruimte.'));
    renderCanvas();
    return;
  }
  pushUndo();
  room.emitters = room.emitters || [];
  const n = room.emitters.length + 1;
  const em =
    kind === 'vv'
      ? {
          id: rid(),
          kind: 'vv',
          name: tt('Vloerverwarming') + (n > 1 ? ' ' + n : ''),
          pts: geom.pts,
          spacing: 15,
          cover: 'tegels',
          p: 0,
          n: 1,
          pipe: { mat: 'pex', dn: '16' }
        }
      : {
          id: rid(),
          kind: 'rad',
          name: tt('Radiator ') + n,
          a: geom.a,
          b: geom.b,
          p: Math.round(emLen(geom) * 100) * 10,
          n: 1.3,
          pipe: { mat: 'koper', dn: '15' }
        };
  room.emitters.push(em);
  sel = { t: 'em', r: room.id, e: em.id };
  tab = 'sel';
  markDirty();
  renderAll();
  toast(
    kind === 'vv'
      ? `Vloerverwarming toegevoegd aan ${room.name}.`
      : `${em.name} toegevoegd aan ${room.name}. Vul het vermogen van de typeplaat in.`
  );
}
function selEm() {
  const r = selRoom();
  return r && sel.t === 'em' ? (r.emitters || []).find(x => x.id === sel.e) : null;
}
// the minimum flow of the chosen heat pump (from the list), if known
function hpMinFlow() {
  const hp = typeof hpList !== 'undefined' && hpList && hpList.find(x => x.id === hpSel);
  return hp && +hp.minDebiet > 0 ? { hp, q: +hp.minDebiet } : null;
}
function flowWarnHtml() {
  const m = hpMinFlow(),
    q = sysFlow();
  if (!m || !(q > 0) || q >= m.q) return '';
  return `<div class="warnbox">Het debiet (${fmtW(q)} l/h) is lager dan het minimale debiet van de ${esc(m.hp.merk)} ${esc(m.hp.model)} (${fmtW(m.q)} l/h). Dan kan de warmtepomp gaan pendelen of in storing gaan. Stel het debiet in op minstens ${fmtW(m.q)} l/h: de ΔT wordt kleiner en de radiatoren geven meer af. Kan het afgiftesysteem dat debiet niet aan (te veel drukverlies), dan is een buffervat tussen aanvoer en retour nodig, zodat de warmtepomp zijn eigen debiet kan rondpompen.</div>`;
}
function twFieldsHtml() {
  const S = P.settings,
    fixed = +S.flow > 0,
    q = sysFlow();
  return `<div class="card"><b>Afgiftesysteem</b><div class="fields">${numField('f-tw-s', 'set.twSup', tt('Aanvoertemperatuur'), '°C', S.twSup, 1)}${fixed ? '' : numField('f-tw-r', 'set.twRet', tt('Retourtemperatuur'), '°C', S.twRet, 1)}${numField('f-tw-q', 'set.flow', tt('Debiet warmtepomp'), 'l/h', fixed ? S.flow : 0, 0)}</div>
  <div class="det">${fixed ? `Debiet ${fmtW(S.flow)} l/h → ΔT ${fmt(sysDT(), 1)} K → retour ${fmt(tRet(), 1)} °C` : `ΔT ${fmt(sysDT(), 1)} K → debiet ${q > 0 ? fmtW(q) : '–'} l/h`} bij een ontwerpvermogen van ${fmt(designLoad() / 1000, 2)} kW</div>
  ${flowWarnHtml()}
  <p class="note">Alle afgiftevermogens worden bij deze temperaturen berekend. Geldt voor het hele project. Vul je een debiet in (bijvoorbeeld wat de warmtepomp minimaal rondpompt), dan volgt de retourtemperatuur daaruit: ΔT = vermogen / (1,163 × debiet). Een hoger debiet geeft een hogere gemiddelde watertemperatuur en dus meer afgifte, maar ook meer drukverlies in de leidingen. 0 = het debiet volgt uit de retourtemperatuur.</p></div>`;
}
function pipeChip(pc) {
  return pc.state === 'ok'
    ? `<span class="chip ok">✓ ${fmt(pc.v, 2)} m/s: leiding is ruim genoeg</span>`
    : pc.state === 'krap'
      ? `<span class="chip bad">⚠ ${fmt(pc.v, 2)} m/s: hoorbaar stromingsgeluid</span>`
      : pipeHidden(pc.pp)
        ? `<span class="chip bad">⚠ ${fmt(pc.v, 2)} m/s: te klein, veel drukverlies (geluid hoor je niet)</span>`
        : `<span class="chip bad">⚠ ${fmt(pc.v, 2)} m/s: te klein, stromingsgeluid en veel drukverlies</span>`;
}
function roomEmitHtml(room, c) {
  c = c || calcRoom(room);
  const S = P.settings,
    ems = room.emitters || [],
    z = zoneOf(room);
  const fillBtn = `<div class="row"><button class="btn small" data-act="vvfill" data-r="${room.id}">Vloerverwarming in de hele ruimte</button></div>`;
  const multi = z && z.multi,
    others = multi ? z.ems.filter(x => x.room !== room) : [];
  if (!ems.length && !others.length)
    return `<h3>${tt('Afgifte')}</h3><p class="note">Nog geen afgifte in deze ruimte. Teken een radiator met <b>Radiator</b> (A) of vloerverwarming met <b>Vloerverw.</b> (H).</p>${radAdviceHtml(room, multi ? zoneNeed(z) : roomNeed(room))}${fillBtn}`;
  const emit = multi ? zoneEmit(z) : roomEmit(room),
    need = multi ? zoneNeed(z) : roomNeed(room),
    ns = multi ? zoneNeededSupply(z, need) : neededSupply(room, need),
    ok = emit >= need - 1;
  const row = (em, r) => {
    const o = emOutput(em, r),
      pc = pipeCheck(em, o);
    return `<button class="linkrow" data-act="selem" data-r="${r.id}" data-e="${em.id}"><span>${esc(em.name)} <span class="note">· ${EM_KINDS[em.kind]}${boostLabel(em)}${em.up && canUp(em) ? ' · wordt vervangen' : ''}${r !== room ? ' · in ' + esc(r.name) : ''}${pipeBad(pc) ? ' · ⚠ leiding ' + pc.state : pc.state === 'los' && (P.pipes || []).length ? ' · niet aangesloten' : ''}</span></span><span>${fmt(o / 1000, 2)} kW</span></button>`;
  };
  return `<h3>${tt('Afgifte')}</h3>${
    multi
      ? `<p class="note">${ems.length ? '' : `${esc(room.name)} heeft geen eigen afgifte, maar wordt verwarmd via ${others.length ? [...new Set(others.map(x => x.room.name))].map(esc).join(' en ') : 'de ruimtes ernaast'}. `}Deze ruimte is open verbonden met ${z.rooms
          .filter(r => r !== room)
          .map(r => `<button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>`)
          .join(
            ', '
          )}: samen één verwarmingszone. De afgifte van alle ruimtes in de zone telt samen tegen het warmteverlies van de hele zone.</p>`
      : ''
  }<div class="kcard"><div class="kh"><span>${multi ? tt('Afgifte zone') : tt('Afgifte')} bij ${nv(S.twSup, 1)}/${fmt(tRet(), 1)} °C</span><b>${fmt(emit / 1000, 2)} kW</b></div>
    <div class="seglegend"><span style="--c:transparent">warmteverlies ${multi ? 'zone ' : ''}${designAfter() ? 'na isoleren ' : ''}${fmt(need / 1000, 2)} kW${multi ? ` (deze ruimte ${fmt(roomNeed(room) / 1000, 2)})` : ''}${designAfter() ? ` · nu ${fmt((multi ? zoneNeedNow(z) : roomNeedNow(room)) / 1000, 2)} kW` : ''}</span></div>
    <div class="row">${ok ? `<span class="chip ok">✓ voldoende${need > 0 ? ` (${fmtW((emit / need) * 100)}%)` : ''}</span>` : `<span class="chip bad">⚠ tekort ${fmt((need - emit) / 1000, 2)} kW</span>`}</div>
    <span class="note">${ns == null ? '' : ns === Infinity ? tt('Ook bij 90 °C aanvoer niet voldoende: meer of grotere afgifte nodig.') : `Minimaal nodige aanvoertemperatuur ${multi ? 'in deze zone' : 'in deze ruimte'}: ${fmt(ns, 1)} °C (bij ΔT ${fmt(sysDT(), 1)} K).`}</span></div>
    ${ems.map(em => row(em, room)).join('')}${others.map(x => row(x.em, x.room)).join('')}
    ${radAdviceHtml(room, need, multi ? emit - roomEmit(room) : 0)}${fillBtn}${twFieldsHtml()}`;
}
const pCoolField = em =>
  numField('f-em-pc', 'em.pCool', tt('Koelvermogen voelbaar'), 'W bij 7/12 °C', em.pCool || NaN, 0);
// choose a fancoil from the list, grouped by brand
function fcSelectHtml(em) {
  const brands = {};
  Object.entries(FANCOILS).forEach(([id, F]) => (brands[F.merk] = brands[F.merk] || []).push([id, F]));
  return `<label class="f" for="f-em-fc">${tt('Fancoil uit de lijst')}<select class="in" id="f-em-fc" data-f="em.fc"><option value="" ${fcOf(em) ? '' : 'selected'}>${tt('Zelf invullen (productblad)')}</option>${Object.entries(
    brands
  )
    .map(
      ([b, list]) =>
        `<optgroup label="${esc(b)}">${list.map(([id, F]) => `<option value="${esc(id)}" ${em.fc === id ? 'selected' : ''}>${esc(F.merk + ' ' + F.model)}</option>`).join('')}</optgroup>`
    )
    .join('')}</select></label>`;
}
// the chosen fancoil: speed, how its output is converted, cooling and the other data from the sheet
function fcDetHtml(em, F) {
  const V = F.verwarmen,
    st = fcStand(em, F),
    K = F.koelen,
    m = F.maten,
    per = (o, s, d, u) => (o && o[s] != null ? `${fmt(o[s], d)} ${u}` : ''),
    lines = [
      `${fmt(V.kW[st], 2)} kW bij ${nv(V.aanvoer, 0)}/${nv(V.retour, 0)}/${nv(V.lucht, 0)} °C × (${fmt(lmtd(...EM_NOM.fan), 1)} K / ${fmt(lmtd(V.aanvoer, V.retour, V.lucht), 1)} K) = <b>${fmtW(em.p)} W bij ${EM_NOM.fan.join('/')} °C</b>`
    ];
  if (K && K.totaal && K.totaal[st] != null)
    lines.push(
      `Koelen bij ${nv(K.aanvoer, 0)}/${nv(K.retour, 0)} °C water en ${nv(K.lucht, 0)} °C lucht: ${fmt(K.totaal[st], 2)} kW totaal${K.voelbaar ? `, ${fmt(fcSens(K, st), 2)} kW voelbaar${K.voelbaar[st] == null ? ' (geschat uit de hoogste stand)' : ''}` : ''}`
    );
  else if (K && K.totaal) lines.push('Koelvermogen alleen opgegeven bij een andere stand.');
  const extra = [
    per(F.debiet, st, 0, 'l/h'),
    per(F.drukverlies, st, 1, 'kPa'),
    per(F.geluid, st, 0, 'dB(A)'),
    +F.inhoud > 0 ? `inhoud ${fmt(F.inhoud, 2)} l` : '',
    m ? `${fmtW(m.b)} × ${fmtW(m.h)} × ${fmtW(m.d)} mm (b × h × d)` : ''
  ].filter(Boolean);
  if (extra.length) lines.push(extra.join(' · '));
  return `<label class="f" for="f-em-fcst">${tt('Ventilatorstand')}<select class="in" id="f-em-fcst" data-f="em.fcStand">${Object.keys(
    FC_STANDS
  )
    .filter(s => V.kW[s] > 0)
    .map(s => `<option value="${s}" ${s === st ? 'selected' : ''}>${FC_STANDS[s]} (${fmt(V.kW[s], 2)} kW)</option>`)
    .join('')}</select></label>
    <div class="det">${lines.join('<br>')}</div>
    <div class="fields">${numField('f-em-len', 'em.len', tt('Lengte'), 'mm', Math.round(emLen(em) * 1000), 0)}${P.settings.coolOn && !(K && K.voelbaar) ? pCoolField(em) : ''}</div>
    <p class="note">Waarden uit het productblad: ${esc(F.bron || '')} Reken bij voorkeur met de middelste stand: op de hoogste stand maakt een fancoil meer geluid. Kies <i>Zelf invullen</i> om het vermogen zelf aan te passen.</p>`;
}
// how the stated output (75/65/20, fancoil 35/30/20) is converted to the design temperatures
function convHtml(em, room, out) {
  const S = P.settings,
    nom = EM_NOM[em.kind] || EM_NOM.rad,
    n = em.n || EM_N[em.kind] || 1.3,
    d0 = lmtd(nom[0], nom[1], nom[2]),
    d1 = lmtd(S.twSup, tRet(), room.temp),
    f = d0 > 0 ? Math.pow(d1 / d0, n) : 0,
    bk = boostKind(em),
    boost = bk === 'pct' ? 1 + (em.boostPct || 0) / 100 : 1;
  if (bk === 'fans')
    return `<div class="det">Zonder ventilatoren: ${fmtW(em.p)} W bij ${nom[0]}/${nom[1]}/${nom[2]} °C × (${fmt(d1, 1)} K / ${fmt(d0, 1)} K)^${nv(n, 2)} = ${fmtW(em.p * f)} W<br><b>Met ventilatoren: ${fmtW(out)} W bij ${nv(S.twSup, 1)}/${fmt(tRet(), 1)}/${nv(room.temp, 1)} °C</b> (${fmtW(em.p > 0 ? (out / em.p) * 100 : 0)}% van het opgegeven vermogen). De berekening staat hieronder bij de ventilatoren.</div>`;
  return `<div class="det">Omrekening: ${fmtW(em.p)} W bij ${nom[0]}/${nom[1]}/${nom[2]} °C × (${fmt(d1, 1)} K / ${fmt(d0, 1)} K)^${nv(n, 2)}${boost !== 1 ? ` × ${nv(boost, 2)} (boosters)` : ''}<br><b>= ${fmtW(out)} W bij ${nv(S.twSup, 1)}/${fmt(tRet(), 1)}/${nv(room.temp, 1)} °C</b> (${fmtW(f * boost * 100)}% van het opgegeven vermogen)</div>
  <p class="note">K is het gemiddelde temperatuurverschil tussen water en lucht (logaritmisch). Bij lage aanvoertemperaturen geeft een radiator maar een klein deel van zijn vermogen bij 75/65 °C af: bij 35/30 °C ongeveer een zesde.</p>`;
}
// what speed the fans need: exact, and with some margin because the fan model is an estimate
function fanNeedHtml(em, room) {
  const F = fanNeed(em, room),
    z = zoneOf(room),
    multi = z && z.multi,
    where = multi ? 'de zone ' + esc(z.rooms.map(r => r.name).join(' + ')) : esc(room.name),
    share =
      F.rest < F.need - 1 ? ` (${fmtW(F.need)} W, waarvan de andere afgifte ${fmtW(F.need - F.rest)} W levert)` : '';
  let h = `<div class="sec"><h3>${tt('Benodigd toerental')}</h3>`;
  if (F.pct === 0)
    return (
      h +
      `<p class="note">Zonder ventilatoren geeft dit element al genoeg voor ${where}: ${fmtW(F.rest)} W nodig${share}. De ventilatoren zijn bij de ontwerptemperatuur niet nodig; ze helpen wel om sneller op te warmen.</p></div>`
    );
  if (F.pct === Infinity)
    return (
      h +
      `<div class="warnbox">Ook op 100% geven ${em.fan.count} ventilatoren te weinig: ${fmtW(F.max)} W van de ${fmtW(F.rest)} W die ${where} nodig heeft${share}. Neem meer of grotere ventilatoren, of een hogere aanvoertemperatuur.</div></div>`
    );
  // advice: a little above the minimum, because how much air really gets through the fins differs per emitter.
  // The speed at which the output is 15% more than needed, at most 20 points above the minimum, rounded up to 5%.
  const exact = Math.max(1, Math.ceil(F.pct));
  let lo = F.pct,
    hi = 100;
  if (F.at(100) < F.rest * 1.15) lo = hi = 100;
  else
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2;
      if (F.at(m) < F.rest * 1.15) lo = m;
      else hi = m;
    }
  const safe = Math.max(exact, Math.min(100, exact + 20, Math.ceil(hi / 5) * 5));
  // output at a few speeds: shows that faster gives less and less extra
  const steps = [...new Set([exact, safe, 50, 75, 100])].filter(p => p >= exact).sort((x, y) => x - y);
  const tbl = `<div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Toerental')}</th><th>${tt('Afgifte element')}</th><th>${tt('t.o.v. nodig')}</th></tr></thead><tbody>${steps
    .map(p => {
      const W = F.at(p);
      return `<tr${p === safe ? ' class="sum"' : ''}><td>${p}%${p === exact ? ' (minimaal)' : p === safe ? ' (advies)' : ''}</td><td>${fmtW(W)} W</td><td>${fmtW((W / F.rest) * 100)}%</td></tr>`;
    })
    .join('')}</tbody></table></div>`;
  return (
    h +
    `<div class="kcard"><div class="kh"><span>${em.fan.count} × ${esc(fanModel(em).naam)}</span><b>${exact}%</b></div>
    <div class="seglegend"><span style="--c:transparent">minimaal ${exact}%, advies ${safe}%</span><span style="--c:transparent">${fmtW(F.rest)} W nodig</span></div></div>
    <p class="note">Bij ${nv(P.settings.twSup, 1)}/${fmt(tRet(), 1)} °C en ${nv(P.settings.te, 0)} °C buiten heeft ${where} ${fmtW(F.rest)} W van dit element nodig${share}. Dat halen deze ventilatoren vanaf <b>${exact}%</b>. ${safe > exact ? `Zet ze op ${safe}% voor wat speling: hoeveel lucht er echt door de lamellen gaat, verschilt per radiator en per ventilator.` : ''} ${exact < 6 ? tt('Veel ventilatoren stoppen onder ongeveer 5% PWM of draaien dan op hun minimum. ') : ''}</p>
    ${tbl}
    <p class="note">Sneller draaien levert steeds minder extra op: de lucht komt dan al bijna zo warm uit de radiator als het water, en de ventilatoren maken meer geluid. Probeer een ander aantal of type hierboven: het toerental rekent meteen mee. Een regeling op de watertemperatuur (zoals een HeatMeister) mag dit toerental bijna gelijk houden over de hele stooklijn: de stooklijn verlaagt de aanvoer al in dezelfde mate als het warmteverlies.</p>
    <div class="row">${em.fan.pct !== safe ? `<button class="btn small" data-act="fanpct" data-v="${safe}">Zet toerental op ${safe}%</button>` : ''}</div></div>`
  );
}
// the booster card: how the fans are counted
function boostHtml(em, room, out) {
  const S = P.settings,
    bk = boostKind(em),
    modes = [
      ['pct', tt('Vaste meerafgifte in procenten')],
      ['fans', tt('Eigen ventilatoren (aantal, type en toerental)')],
      ['fab', tt('Ingebouwd door de fabrikant (Hybrid, DBE)')]
    ],
    off = emOutput({ ...em, boost: false }, room);
  let h = `<label class="f" for="f-em-bm">${tt('Hoe rekenen')}<select class="in" id="f-em-bm" data-f="em.boostMode">${modes
    .map(([k, l]) => `<option value="${k}" ${bk === k ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label>`;
  if (bk === 'pct')
    return (
      h +
      `<div class="fields">${numField('f-em-bp', 'em.boostPct', tt('Meerafgifte door boosters'), '%', em.boostPct, 0)}</div>
      <p class="note">Zonder boosters ${fmt(off / 1000, 2)} kW, met boosters ${fmt(out / 1000, 2)} kW. Fabrikanten noemen bij lage watertemperatuur 30 tot 100% meer afgifte, afhankelijk van radiatortype en aantal ventilatoren. 40% is een voorzichtige waarde; gebruik bij voorkeur de opgave van de fabrikant, of kies <i>Eigen ventilatoren</i>.</p>`
    );
  if (bk === 'fab')
    return (
      h +
      `<p class="note">Vul hierboven bij <i>Vermogen</i> het vermogen bij 75/65/20 °C <b>met de ventilatoren aan</b> in (de stand die je gebruikt) en bij <i>Exponent n</i> de waarde van de fabrikant. Bij Jaga Hybrid en DBE is dat ongeveer 1,05 tot 1,13; de ventilatoren zitten dan al in het vermogen en in de lagere n, dus de app telt niets extra op.</p>`
    );
  const f = em.fan,
    M = fanModel(em),
    nom = EM_NOM[em.kind] || EM_NOM.rad,
    d0 = lmtd(nom[0], nom[1], nom[2]),
    dTm = (S.twSup + tRet()) / 2 - room.temp,
    V = fanAir(em),
    L = emLen(em),
    m3h = f.model === 'anders' ? f.m3h : M.m3h,
    rpm = M.rpmMin + ((M.rpmMax - M.rpmMin) * f.pct) / 100,
    I = FANS.ijking || {},
    C = (V * 1.2 * 1005) / 3600,
    r = (I.verhouding || 5.5) * Math.pow(L > 0 ? V / (L * (I.luchtPerMeter || 195)) : 1, I.exponent || 0.6),
    UA = (em.p / d0) * r,
    eps = C > 0 ? 1 - Math.exp(-UA / C) : 0;
  h += `<label class="f" for="f-em-fm">${tt('Ventilator')}<select class="in" id="f-em-fm" data-f="em.fan.model">${Object.entries(
    FANS.modellen
  )
    .map(([k, x]) => `<option value="${k}" ${f.model === k ? 'selected' : ''}>${esc(x.naam)}</option>`)
    .join('')}</select></label>
    <div class="fields">${numField('f-em-fc', 'em.fan.count', tt('Aantal'), 'st.', f.count, 0)}${numField('f-em-fp', 'em.fan.pct', tt('Toerental (PWM)'), '%', f.pct, 0)}${f.model === 'anders' ? numField('f-em-fq', 'em.fan.m3h', tt('Luchtdebiet per stuk bij 100%'), 'm³/h', f.m3h, 0) : ''}</div>`;
  const speeds = [20, 40, 60, 80, 100];
  h += `<div class="det">Lucht: ${f.count} × ${fmtW(m3h)} m³/h${f.model === 'anders' ? '' : ` × ${fmtW(rpm)}/${fmtW(M.rpmMax)} toeren`} × ${nv((FANS.doorlaat || 0.7) * 100, 0)}% doorlaat = <b>${fmtW(V)} m³/h</b>${L > 0 ? ` (${fmtW(V / L)} m³/h per meter)` : ''}<br>
    Lamellenblok: UA ${fmtW(em.p / d0)} W/K zonder ventilatoren × ${fmt(r, 1)} = ${fmtW(UA)} W/K; lucht ${fmtW(C)} W/K<br>
    Rendement ε = 1 − exp(−${fmtW(UA)} / ${fmtW(C)}) = ${fmtW(eps * 100)}%<br>
    <b>${fmtW(eps * 100)}% × ${fmtW(C)} W/K × ${fmt(dTm, 1)} K = ${fmtW(fanHeat(em, dTm, d0))} W</b> (zonder ventilatoren ${fmtW(off)} W)</div>
    <div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Toerental')}</th>${speeds.map(p => `<th>${p}%</th>`).join('')}</tr></thead><tbody><tr><td>${tt('kW')}</td>${speeds
      .map(p => `<td>${fmt(Math.max(off, fanHeat(em, dTm, d0, p)) / 1000, 2)}</td>`)
      .join('')}</tr></tbody></table></div>
    <p class="note">Bij ${nv(S.twSup, 1)}/${fmt(tRet(), 1)} °C en ${nv(room.temp, 1)} °C in de ruimte. Vul bij <i>Vermogen</i> het vermogen <b>zonder</b> ventilatoren in. De ventilatoren blazen lucht door het lamellenblok; die lucht warmt op tot hoogstens de gemiddelde watertemperatuur (${fmt(dTm, 1)} K boven de ruimte). Hoe goed dat lukt (ε) hangt af van het lamellenblok en de hoeveelheid lucht: meer lucht geeft meer warmte, maar steeds minder per m³. De verhouding van ${nv(I.verhouding || 5.5, 1)} bij ${fmtW(I.luchtPerMeter || 195)} m³/h per meter komt uit de opgave van Jaga voor de Mini Canal Hybrid tegenover de gewone Mini Canal. Het blijft een schatting: meten aan het water (debiet × temperatuurverschil) is nauwkeuriger. Vul het toerental in dat de ventilatoren bij de ontwerptemperatuur (${nv(S.te, 0)} °C buiten) halen: een regeling op de aanvoertemperatuur laat ze dan meestal het hardst draaien.</p>`;
  h += fanNeedHtml(em, room);
  return h;
}
// the card for a replacement: what comes in its place, with or without fans, and whether that is enough
// existing, comes in (for example underfloor heating instead of a radiator) or goes out
function planHtml(em) {
  const plan = em.plan || '',
    L = PLAN_LABEL();
  return `<label class="f" for="f-em-plan">${tt('Situatie')}<select class="in" id="f-em-plan" data-f="em.plan">${Object.entries(
    L
  )
    .map(([k, l]) => `<option value="${k}" ${plan === k ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label>${
    plan === 'new'
      ? `<p class="note">${tt('Dit element komt er nieuw bij. De afgifte, de stooklijn en het leidingnet rekenen ermee; in de kolom Nu onder Verwarmen telt het nog niet mee. Zet de radiator die het vervangt op Vervalt.')}</p>`
      : plan === 'gone'
        ? `<p class="note">${tt('Dit element gaat eruit. Het telt alleen mee voor de situatie van nu (de kolom Nu onder Verwarmen en Geschikt voor een warmtepomp), niet meer voor de afgifte, de stooklijn en het leidingnet.')}</p>`
        : ''
  }`;
}
function upHtml(em, room, out, outNow) {
  if (!em.up)
    return `<div class="card"><b>Vervangen</b><p class="note">Vervang je deze ${em.kind === 'conv' ? 'convector' : 'radiator'}, geef dan op wat ervoor in de plaats komt. De afgifte, de stooklijn en het leidingnet rekenen daarna met de nieuwe; wat er nu hangt, blijft ernaast zichtbaar.</p><div class="row"><button class="btn small" data-act="emup">${tt('Vervanging opgeven')}</button></div></div>`;
  const S = P.settings,
    u = em.up,
    byType = em.kind === 'rad' && RAD_TYPES[u.rt],
    z = zoneOf(room),
    zone = z && z.ems.length > 1,
    need = zone ? zoneNeed(z) : roomNeed(room),
    has = zone ? zoneEmit(z) : roomEmit(room),
    hasNow = withEmNow(() => (zone ? zoneEmit(z) : roomEmit(room))),
    where = zone ? 'de zone ' + zoneLinks(z) : esc(room.name);
  let h = `<div class="card"><b>Vervangen door</b>`;
  if (em.kind === 'rad')
    h += `<label class="f" for="f-up-rt">${tt('Type')}<select class="in" id="f-up-rt" data-f="emup.rt"><option value="" ${byType ? '' : 'selected'}>Zelf invullen (vermogen uit de catalogus)</option>${Object.entries(
      RAD_TYPES
    )
      .map(([k, v]) => `<option value="${k}" ${u.rt === k ? 'selected' : ''}>${v[1]}</option>`)
      .join('')}</select></label>`;
  if (byType)
    h += `<div class="fields">${numField('f-up-rh', 'emup.rh', tt('Hoogte'), 'mm', u.rh, 0)}${numField('f-up-rl', 'emup.rl', RAD_COL[u.rt] ? tt('Breedte') : tt('Lengte'), 'mm', u.rl, 0)}</div><div class="det">${esc(u.rt)} ${fmtW(u.rh)}×${fmtW(u.rl)} mm: ${fmtW(u.p)} W bij 75/65/20 °C</div>`;
  else {
    const nom = EM_NOM[em.kind] || EM_NOM.rad;
    h += `<div class="fields">${numField('f-up-p', 'emup.p', `Vermogen bij ${nom[0]}/${nom[1]}/${nom[2]} °C`, 'W', u.p, 0)}${numField('f-up-n', 'emup.n', tt('Exponent n'), '–', u.n, 2)}</div>`;
  }
  h += `<label class="chk"><input type="checkbox" id="f-up-boost" data-f="emup.boost" ${u.boost ? 'checked' : ''}> ${tt('Met ventilatoren (boosters)')}</label>`;
  if (u.boost && !em.boost) h += boostHtml(emEff(em), room, out);
  else if (u.boost) h += `<p class="note">De ventilatoren rekenen zoals hierboven ingesteld.</p>`;
  const ok = has >= need - 1,
    okNow = hasNow >= need - 1;
  h += `<div class="det"><span>Nu: ${esc(emText(withEmNow(() => emEff(em))))}, ${fmtW(outNow)} W</span><span>Na vervanging: ${esc(emText(emEff(em)))}, <b>${fmtW(out)} W</b> (${out >= outNow ? '+' : '−'}${fmtW(Math.abs(out - outNow))} W)</span><span>${where} heeft ${fmtW(need)} W nodig: nu ${okNow ? 'genoeg' : `${fmtW(need - hasNow)} W tekort`}, na vervanging <b>${ok ? 'genoeg' : `${fmtW(need - has)} W tekort`}</b></span></div>
  <p class="note">Bij ${nv(S.twSup, 1)}/${fmt(tRet(), 1)} °C. De installatie rekent met de vervanging: de afgifte, de stooklijn, de leidingen en de systeeminhoud. Onder <i>Geschikt voor een warmtepomp?</i> zie je ook hoe het huis er nu voor staat.</p>
  <div class="row"><button class="btn small" data-act="emupdel">${tt('Vervanging weghalen')}</button></div></div>`;
  return h;
}
// how the output of a panel radiator follows from its type, height and length
function radDetHtml(em) {
  const a = radAt(em.rt, em.rh),
    T = RAD_H[em.rt];
  let how;
  if (!T) how = `${fmtW(RAD_TYPES[em.rt][0])} W/m bij 600 mm hoog<br>× (${fmtW(em.rh)}/600)^0,9`;
  else if (a.tab) how = `${fmtW(a.w)} W/m bij ${fmtW(em.rh)} mm hoog (tabel)`;
  else {
    const lo = T.filter(x => x.h < em.rh).pop(),
      hi = T.find(x => x.h > em.rh);
    how =
      lo && hi
        ? `${fmtW(a.w)} W/m bij ${fmtW(em.rh)} mm hoog (tussen ${fmtW(lo.h)} en ${fmtW(hi.h)} mm in de tabel)`
        : `${fmtW((lo || hi).w)} W/m bij ${fmtW((lo || hi).h)} mm<br>× (${fmtW(em.rh)}/${fmtW((lo || hi).h)})^0,9 = ${fmtW(a.w)} W/m`;
  }
  return `<div class="det">${esc(em.rt)}: ${how}<br>× ${fmt(em.rl / 1000, 2)} m<br><b>= ${fmtW(em.p)} W bij 75/65/20 °C</b>${T ? `, exponent n = ${nv(em.n, 3)}` : ''}</div>`;
}
function viewEm(room, em) {
  const S = P.settings,
    up = emChanged(em),
    out = emOutput(em, room),
    outNow = up ? withEmNow(() => emOutput(em, room)) : out,
    plan = em.plan || '',
    topLab =
      plan === 'new' ? tt('Komt erbij') : plan === 'gone' ? tt('Vervalt') : up ? tt('Na vervanging') : tt('Afgifte'),
    pc = pipeCheck(em, out),
    isV = em.kind === 'vv';
  const kinds = (isV ? ['vv'] : ['rad', 'conv', 'fan'])
    .map(k => `<option value="${k}" ${em.kind === k ? 'selected' : ''}>${EM_KINDS[k]}</option>`)
    .join('');
  let h = `<div class="sec"><button class="crumb" data-act="selroom" data-r="${room.id}">← ${esc(room.name)}</button><input class="title" id="f-em-name" data-f="em.name" value="${esc(em.name)}" aria-label="${tt('Naam')}"></div>
  <div class="kcard"><div class="kh"><span>${topLab} · ${nv(S.twSup, 1)}/${fmt(tRet(), 1)} °C</span><b>${fmt((plan === 'gone' ? outNow : out) / 1000, 2)} kW</b></div>
    <div class="seglegend">${up && plan !== 'gone' ? `<span style="--c:transparent">${tt('nu')} ${fmt(outNow / 1000, 2)} kW</span>` : ''}<span style="--c:transparent">${fmtW(pc.lh)} l/h water</span><span style="--c:transparent">inhoud ca. ${fmt(emVolume(em), 1)} l</span><span style="--c:transparent">ruimte ${nv(room.temp, 1)} °C</span></div></div>
  ${planHtml(em)}
  ${isV ? '' : convHtml(em, room, out)}
  ${netEmHtml(em)}
  ${
    em.kind === 'rad' || em.kind === 'conv'
      ? `<label class="f" for="f-em-trv">${tt('Thermostaatkraan')}<select class="in" id="f-em-trv" data-f="em.trv"><option value="" ${em.trv && TRV.kranen[em.trv] ? '' : 'selected'}>Zoals voor het hele huis (${esc((TRV.kranen[S.trv] || TRV.kranen.onbekend || {}).naam || '')})</option>${Object.entries(
          TRV.kranen
        )
          .map(([k, x]) => `<option value="${k}" ${em.trv === k ? 'selected' : ''}>${esc(x.naam)}</option>`)
          .join('')}</select></label>`
      : ''
  }
  <div class="fields"><label class="f" for="f-em-kind">${tt('Soort')}<select class="in" id="f-em-kind" data-f="em.kind" ${isV ? 'disabled' : ''}>${kinds}</select></label>`;
  if (!isV) {
    const nom = EM_NOM[em.kind],
      byType = em.kind === 'rad' && RAD_TYPES[em.rt];
    h += `</div>`;
    const F = fcOf(em);
    if (em.kind === 'fan' && Object.keys(FANCOILS).length) h += fcSelectHtml(em);
    if (em.kind === 'rad')
      h += `<label class="f" for="f-em-rt">${tt('Vermogen bepalen')}<select class="in" id="f-em-rt" data-f="em.rt"><option value="" ${byType ? '' : 'selected'}>Zelf invullen (typeplaat of catalogus)</option>${Object.entries(
        RAD_TYPES
      )
        .map(([k, v]) => `<option value="${k}" ${em.rt === k ? 'selected' : ''}>${v[1]}</option>`)
        .join('')}</select></label>`;
    const col = byType && RAD_COL[em.rt];
    if (col) {
      const wL = Math.round(col.w * Math.pow(Math.max(100, em.rh) / 600, 0.9));
      h += `<div class="fields">${numField('f-em-rh', 'em.rh', tt('Hoogte'), 'mm', em.rh, 0)}${numField('f-em-rl', 'em.rl', tt('Breedte'), 'mm', em.rl, 0)}</div>${Math.abs(em.rl - emLen(em) * 1000) > 5 ? `<p class="note">In de tekening is deze radiator ${fmt(emLen(em))} m lang. Vul de breedte opnieuw in of sleep een uiteinde om ze gelijk te maken.</p>` : ''}
      <div class="det">${esc(em.rt)}: ${fmtW(col.w)} W per lid van ${fmtW(col.pitch)} mm bij 600 mm hoog${em.rh !== 600 ? `<br>× (${fmtW(em.rh)}/600)^0,9 = ${fmtW(wL)} W per lid` : ''}<br>× ${fmt(em.rl / col.pitch, 1)} leden (${fmtW(em.rl)} / ${fmtW(col.pitch)} mm)<br><b>= ${fmtW(em.p)} W bij 75/65/20 °C</b></div>
      <div class="fields">${numField('f-em-n', 'em.n', tt('Exponent n'), '–', em.n, 2)}</div>
      <p class="note">Een lid is één kolomstuk van de radiator; uit de breedte rekent de app hoeveel leden erin zitten. Het aantal kolommen zie je aan de diepte${col.depth ? ` (deze: ongeveer ${fmtW(col.depth)} mm)` : ''}. Indicatief, ongeveer ±10 %${em.rt.startsWith('G') ? '; bij oude gietijzeren radiatoren lopen de maten en vermogens meer uiteen' : ''}. Weet je merk en model, kies dan <i>Zelf invullen</i> en neem de waarde uit de tabel van de fabrikant. Een kolomradiator bevat meer water dan een paneelradiator met hetzelfde vermogen; dat telt mee in de inhoud van de installatie.</p>`;
    } else if (F) h += fcDetHtml(em, F);
    else if (byType)
      h += `<div class="fields">${numField('f-em-rh', 'em.rh', tt('Hoogte'), 'mm', em.rh, 0)}${numField('f-em-rl', 'em.rl', tt('Lengte'), 'mm', em.rl, 0)}</div>${Math.abs(em.rl - emLen(em) * 1000) > 5 ? `<p class="note">In de tekening is deze radiator ${fmt(emLen(em))} m lang. Vul de lengte opnieuw in of sleep een uiteinde om ze gelijk te maken.</p>` : ''}
      ${em.rh < 250 ? `<div class="warnbox">Een hoogte van ${fmtW(em.rh)} mm is ongebruikelijk laag voor een paneelradiator (meestal 300 tot 900 mm). Klopt de hoogte, of zijn hoogte en lengte verwisseld?</div>` : ''}
      ${em.rh > 1000 ? `<p class="note">Bij een hoge, smalle radiator wijkt het vermogen vaak meer af van deze vuistregel. Neem liever het vermogen uit de tabel van de fabrikant (kies <i>Zelf invullen</i>).</p>` : ''}
      ${radDetHtml(em)}
      ${RAD_H[em.rt] ? '' : `<div class="fields">${numField('f-em-n', 'em.n', tt('Exponent n'), '–', em.n, 2)}</div>`}
      <p class="note">${RAD_H[em.rt] ? 'Vermogen per meter en exponent n uit een tabel per bouwhoogte van een gangbare paneelradiator (EN 442); andere merken liggen meestal binnen enkele procenten.' : 'Indicatief voor stalen paneelradiatoren, ongeveer ±10 %.'} Weet je merk en model, kies dan <i>Zelf invullen</i> en neem de waarde uit de tabel van de fabrikant. Een andere lengte, ingevuld of door een uiteinde in de tekening te slepen, past het vermogen meteen aan.</p>`;
    else
      h += `<div class="fields">${numField('f-em-p', 'em.p', `Vermogen bij ${nom[0]}/${nom[1]}/${nom[2]} °C`, 'W', em.p, 0) + numField('f-em-n', 'em.n', tt('Exponent n'), '–', em.n, 2)}</div>
    <div class="fields">${numField('f-em-len', 'em.len', tt('Lengte'), 'mm', Math.round(emLen(em) * 1000), 0)}${
      em.kind === 'conv'
        ? `<label class="f" for="f-em-loops">${tt('Aantal lussen')}<select class="in" id="f-em-loops" data-f="em.loops">${[
            [1, '1 (enkel)'],
            [2, '2 (dubbel)'],
            [3, '3'],
            [4, '4']
          ]
            .map(([v, l]) => `<option value="${v}" ${(em.loops || 1) === v ? 'selected' : ''}>${l}</option>`)
            .join('')}</select></label>`
        : ''
    }${em.kind === 'fan' && P.settings.coolOn ? pCoolField(em) : ''}</div>
    <p class="note">${em.kind === 'conv' ? tt('Bij convectoren hangt het vermogen sterk af van de bouwhoogte, de lamellen en de inbouw (vloerput, omkasting). Neem de waarde uit de catalogus van de fabrikant bij 75/65/20 °C. ') : em.kind === 'rad' ? tt('Vul het vermogen van de typeplaat of uit de documentatie in (EN 442, 75/65/20 °C), of laat het afleiden uit type, hoogte en lengte. ') : tt('Vul het vermogen uit de documentatie in (fancoils worden meestal bij 35 °C opgegeven). ')}De app rekent het om naar ${nv(S.twSup, 1)}/${fmt(tRet(), 1)} °C met exponent n (radiator 1,3, convector 1,4, fancoil 1,0). De lengte verander je hier of door een uiteinde in de tekening te slepen; het vermogen blijft dan wat je hebt ingevuld.</p>`;
    h += `${
      em.kind === 'rad' || em.kind === 'conv'
        ? `<div class="card"><label class="chk"><input type="checkbox" id="f-em-boost" data-f="em.boost" ${em.boost ? 'checked' : ''}> ${tt('Voorzien van ventilatoren (boosters)')}</label>
      ${em.boost ? withEmNow(() => boostHtml(em, room, outNow)) : ''}</div>${plan ? '' : upHtml(em, room, out, outNow)}`
        : ''
    }`;
  } else
    h += `<label class="f" for="f-em-sp">${tt('Hart-op-hart')}<select class="in" id="f-em-sp" data-f="em.spacing">${[10, 15, 20].map(v => `<option value="${v}" ${+em.spacing === v ? 'selected' : ''}>${v} cm</option>`).join('')}</select></label>
    <label class="f" for="f-em-cov">${tt('Vloerafwerking')}<select class="in" id="f-em-cov" data-f="em.cover">${Object.entries(
      VV_COVER
    )
      .map(([k, [l, R]]) => `<option value="${k}" ${em.cover === k ? 'selected' : ''}>${l} (R ${nv(R, 2)})</option>`)
      .join('')}</select></label></div>
    <p class="note">Oppervlak ${fmt(emArea(em), 1)} m² · ${fmtW(emArea(em) > 0 ? out / emArea(em) : 0)} W/m² · leiding ca. ${fmtW(vvLoop(em))} m${vvLoop(em) > 100 ? ' <b style="color:var(--warn)">⚠ meer dan 100 m: verdeel over twee groepen</b>' : ''}. Indicatieve afgifte volgens EN 1264 (dekvloer ca. 45 mm), begrensd op een vloertemperatuur van 29 °C.</p>
    <p class="note">Vorm aanpassen: sleep een hoekpunt, klik op een + halverwege een zijde om een hoekpunt toe te voegen, en dubbelklik op een hoekpunt om het weg te halen.</p>`;
  h += `<div class="sec"><h3>${tt('Aansluitleiding')}</h3>${
    pc.pp
      ? `<button class="linkrow" data-act="selpipe" data-p="${pc.pp.id}"><span>${esc(pc.pp.name)} <span class="note">· ${esc((PIPES[pc.pp.mat] || PIPES.koper).label)} ${esc(dnLabel(pc.pp.mat, pc.pp.dn))}</span></span><span>›</span></button>
    <div class="row">${pipeChip(pc)}</div>
    <p class="note">De aansluitleiding is de getekende leiding waar dit element aan hangt. Waterdebiet ${fmtW(pc.lh)} l/h bij ΔT ${fmt(sysDT(), 1)} K. Deze leiding transporteert bij ${nv(vLimit(pc.pp), 1)} m/s ongeveer ${fmt(pc.pmax / 1000, 2)} kW. In een zichtbare leiding hoor je boven ${nv(V_OK, 1)} m/s stromingsgeluid; boven ${nv(V_MAX, 1)} m/s is een leiding te klein, ook als hij is weggewerkt, omdat het drukverlies snel oploopt. Een andere maat, of <i>Weggewerkt</i>, kies je bij de leiding zelf.</p>`
      : `<p class="note">Nog geen leiding aangesloten. Teken met <b>Leiding</b> (L) een leiding die eindigt bij dit element (binnen ${nv(ATTACH * 100, 0)} cm). Daarna kiest de app de aansluitleiding zelf en rekent hij debiet, snelheid en drukverlies uit. Waterdebiet nu: ${fmtW(pc.lh)} l/h.</p>`
  }</div>
  ${twFieldsHtml()}
  <div class="row"><button class="btn danger" data-act="delem">${tt('Verwijderen')}</button></div>`;
  return h;
}
function emitOverviewHtml(c) {
  const S = P.settings,
    N = (P.pipes || []).length ? network() : null;
  let maxNs = 0,
    any = false,
    pipes = 0;
  const ups = emUps().length > 0;
  const rows = zoneList()
    .map(z => {
      const need = zoneNeed(z),
        lab = z.multi
          ? zoneLinks(z)
          : `<button class="crumb" data-act="selroom" data-r="${z.lead.id}">${esc(z.lead.name)}</button>`;
      if (!z.ems.length)
        return `<tr><td>${lab}</td><td>${fmt(need / 1000, 2)}</td>${ups ? '<td></td>' : ''}<td>–</td><td colspan="2" style="font-family:var(--font-body);color:var(--muted)">${tt('geen afgifte')}</td></tr>`;
      any = true;
      const e = zoneEmit(z),
        ns = zoneNeededSupply(z, need),
        upz = ups && z.ems.some(x => emChanged(x.em)),
        eNow = upz ? withEmNow(() => zoneEmit(z)) : e;
      if (ns === Infinity) maxNs = Infinity;
      else if (ns != null) maxNs = Math.max(maxNs, ns);
      z.ems.forEach(x => {
        if (pipeBad(pipeCheck(x.em, emOutput(x.em, x.room), N))) pipes++;
      });
      const ok = e >= need - 1;
      return {
        ns,
        html: top =>
          `<tr class="${ok ? '' : 'miss'}"><td>${lab}${z.multi ? '<small>open verbonden: één zone</small>' : ''}${top ? '<small>maatgevend</small>' : ''}</td><td>${fmt(need / 1000, 2)}</td>${ups ? `<td>${upz ? (eNow >= need - 1 ? fmt(eNow / 1000, 2) : `<span style="color:var(--warn)">${fmt(eNow / 1000, 2)}</span>`) : ''}</td>` : ''}<td>${fmt(e / 1000, 2)}${upz ? `<small>${tt('na aanpassing')}</small>` : ''}</td><td>${ok ? '✓' : '⚠ ' + fmt((need - e) / 1000, 2)}</td><td>${ns == null ? '–' : ns === Infinity ? '> 90' : top ? `<b>${fmt(ns, 0)}</b>` : fmt(ns, 0)}</td></tr>`
      };
    })
    .map(x => (typeof x === 'string' ? x : x.html(x.ns != null && x.ns === maxNs && maxNs > 0)))
    .join('');
  return `<div class="sec"><h3>${tt('Afgifte')}</h3>${designNote()}${emUpNote()}${twFieldsHtml()}
    ${
      any
        ? `<div class="kcard"><div class="kh"><span>${tt('Minimaal nodige aanvoertemperatuur')}</span><b>${maxNs === Infinity ? '> 90' : fmt(maxNs, 0)} °C</b></div>
      <span class="note">Alle radiatoren, convectoren en vloerverwarming krijgen hetzelfde water van de warmtepomp (${nv(S.twSup, 1)} °C). De kolom <i>Nodig °C</i> laat per ruimte zien hoe warm dat water minimaal moet zijn om die ruimte warm te krijgen. De ruimte met de hoogste waarde (<i>maatgevend</i>) bepaalt de aanvoertemperatuur van de hele installatie; staat er bij een ruimte een lager getal, dan heeft die afgifte over en knijpt de thermostaatkraan daar wat dicht. Ruimtes die open met elkaar verbonden zijn (geen wand ertussen), rekenen samen als één zone. Ruimtes zonder afgifte, ook niet in hun zone, tellen niet mee.${pipes ? ` <b style="color:var(--warn)">⚠ ${pipes} aansluitleiding${pipes > 1 ? 'en zijn' : ' is'} krap of te klein.</b>` : ''}</span></div>`
        : ''
    }
    <div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Ruimte')}</th><th>${tt('Verlies kW')}</th>${ups ? `<th title="${tt('Afgifte van wat er nu hangt')}">${tt('Nu kW')}</th>` : ''}<th>${tt('Afgifte kW')}</th><th>${tt('Status')}</th><th title="${tt('Minimaal nodige aanvoertemperatuur voor deze ruimte')}">${tt('Nodig °C')}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
