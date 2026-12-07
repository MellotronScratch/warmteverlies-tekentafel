// Stooklijn (aanvoertemperatuur tegen buitentemperatuur) en radiatoradvies bij een tekort.
'use strict';
/* ---------- heating curve ----------
   Per buitentemperatuur: het warmteverlies van elke ruimte neemt evenredig af met (θi − θe). De app zoekt per ruimte de laagste
   aanvoertemperatuur waarbij de afgifte dat verlies nog dekt (neededSupply, bij de ingestelde ΔT tussen aanvoer en retour).
   De hoogste daarvan is de stooklijn; de ruimte die dat bepaalt, is de maatgevende ruimte. */
const CURVE_TOP = 15; // °C buiten: het voetpunt van de stooklijn
function heatingCurve(to) {
  const S = P.settings,
    fixed = +S.flow > 0,
    dT = sysDT(),
    tMax = Math.max(30, +S.tMax || 55), // a heat pump cannot go higher than this
    // per heating zone (rooms joined by open connections): the heat loss of its rooms, which falls with (θi − θe)
    zones = zoneList()
      .map(z => ({ z, rs: z.rooms.map(r => ({ r, W: roomNeed(r, to) })).filter(x => x.W > 0 && x.r.temp > S.te) }))
      .filter(x => x.rs.length),
    needAt = (x, t) => x.rs.reduce((a, o) => a + (o.W * Math.max(0, o.r.temp - t)) / (o.r.temp - S.te), 0),
    loadAt = t => zones.reduce((a, x) => a + (x.z.ems.length ? needAt(x, t) : 0), 0),
    // what the curve shows for a zone: its leading room, with the names of all its rooms
    who = z => (z.multi ? { id: z.lead.id, name: z.name } : z.lead);
  const pts = [];
  let missing = zones.filter(x => !x.z.ems.length).flatMap(x => x.rs.map(o => o.r));
  // the needed supply at one outside temperature (also below the design temperature: the loss keeps rising in a straight line)
  const at = t => {
    let best = null,
      lim = null;
    const short = [],
      // with a fixed flow the difference shrinks with the load: ΔT(t) = ΔT(design) × load(t) / load(design)
      dTt = fixed ? Math.max(0.5, (dT * loadAt(t)) / Math.max(1, loadAt(S.te))) : dT;
    zones.forEach(x => {
      if (!x.z.ems.length) return;
      const need = needAt(x, t);
      if (need <= 0) return;
      const ns = zoneNeededSupply(x.z, need, dTt);
      if (ns == null) return;
      // above the maximum of the heat pump: this zone stays too cold, by this much
      if (ns === Infinity || ns > tMax + 1e-6) {
        short.push({ room: who(x.z), W: need - zoneEmit(x.z, tMax, tMax - dTt) });
        return;
      }
      if (best == null || ns > best) {
        best = ns;
        lim = who(x.z);
      }
    });
    return { t, ts: short.length ? tMax : best, room: short.length ? null : lim, short };
  };
  for (let t = Math.floor(S.te); t <= CURVE_TOP; t++) pts.push(at(t));
  const design = pts[0],
    foot = pts[pts.length - 1];
  return { pts, design, foot, missing, dT, tMax, at };
}

function curveHtml() {
  const S = P.settings,
    K = heatingCurve(),
    D = K.design;
  let h = `<div class="sec"><h3>${tt('Stooklijn')}</h3>${designNote(true)}${emUpNote()}`;
  if (!D || D.ts == null)
    return (
      h +
      `<p class="note">Teken eerst radiatoren of vloerverwarming in de ruimtes. Daarna rekent de app uit welke aanvoertemperatuur bij elke buitentemperatuur nodig is.</p></div>`
    );
  const pts = K.pts.filter(p => p.ts != null),
    F = pts[pts.length - 1] || D,
    slope = (D.ts - F.ts) / Math.max(1, F.t - D.t);
  // chart
  const W = 380,
    H = 220,
    ml = 40,
    mr = 14,
    mt = 14,
    mb = 32,
    x0 = D.t,
    x1 = CURVE_TOP;
  const yMax = Math.ceil(Math.max(D.ts, S.twSup) / 5) * 5 + 5,
    yMin = Math.floor(Math.min(20, F.ts) / 5) * 5;
  const xs = t => ml + ((t - x0) / (x1 - x0)) * (W - ml - mr),
    ys = v => H - mb - ((v - yMin) / (yMax - yMin)) * (H - mt - mb);
  let o = '';
  const yStep = yMax - yMin > 40 ? 10 : 5;
  for (let v = yMin; v <= yMax + 1e-9; v += yStep)
    o += `<line x1="${ml}" x2="${W - mr}" y1="${ys(v)}" y2="${ys(v)}" stroke="var(--line)" stroke-width="1"/><text x="${ml - 6}" y="${ys(v) + 3.5}" text-anchor="end">${v}</text>`;
  for (let t = Math.ceil(x0 / 5) * 5; t <= x1; t += 5)
    o += `<text x="${xs(t)}" y="${H - mb + 15}" text-anchor="middle">${t > 0 ? '+' : ''}${t}</text>`;
  o += `<text x="${(ml + W - mr) / 2}" y="${H - 4}" text-anchor="middle">buitentemperatuur °C</text><text x="${ml - 6}" y="${mt - 4}" text-anchor="end">°C</text>`;
  // the setting in the project (supply temperature) as a reference
  o += `<line x1="${ml}" x2="${W - mr}" y1="${ys(S.twSup)}" y2="${ys(S.twSup)}" stroke="var(--muted)" stroke-dasharray="4 4" stroke-width="1.2"/><text x="${W - mr}" y="${ys(S.twSup) - 5}" text-anchor="end" style="fill:var(--muted)">ingesteld ${nv(S.twSup, 0)} °C</text>`;
  // straight line through both ends (what you set on the heat pump) and the calculated curve
  o += `<line x1="${xs(D.t)}" y1="${ys(D.ts)}" x2="${xs(F.t)}" y2="${ys(F.ts)}" stroke="var(--c-hp)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  o += `<polyline points="${pts.map(p => xs(p.t).toFixed(1) + ',' + ys(p.ts).toFixed(1)).join(' ')}" fill="none" stroke="var(--c-loss)" stroke-width="2.5"/>`;
  [D, F].forEach(
    p =>
      (o += `<circle cx="${xs(p.t)}" cy="${ys(p.ts)}" r="4" fill="var(--surface)" stroke="var(--c-hp)" stroke-width="2"/><text x="${xs(p.t) + (p === D ? 8 : -8)}" y="${ys(p.ts) - 8}" text-anchor="${p === D ? 'start' : 'end'}">${fmt(p.ts, 1)} °C</text>`)
  );
  const limits = [...new Set(pts.map(p => p.room && p.room.name))].filter(Boolean);
  const diff = S.twSup - D.ts;
  h += `<div class="chartleg"><span><i style="background:var(--c-loss)"></i>nodig</span><span><i style="background:repeating-linear-gradient(90deg,var(--c-hp) 0 6px,transparent 6px 9px)"></i>stooklijn om in te stellen</span></div>
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${tt('Stooklijn: aanvoertemperatuur tegen buitentemperatuur')}">${o}</svg></div>
    <div class="det">Eindpunt: bij ${nv(D.t, 0)} °C buiten ${fmt(D.ts, 1)} °C aanvoer<br>Voetpunt: bij +${CURVE_TOP} °C buiten ${fmt(F.ts, 1)} °C aanvoer<br>Helling: ${fmt(slope, 2)} K aanvoer per K buiten (ΔT aanvoer/retour ${nv(K.dT, 1)} K)</div>
    ${limits.length ? `<p class="note">Maatgevend: ${limits.map(esc).join(', ')}. Die ruimte heeft bij die buitentemperatuur de hoogste aanvoertemperatuur nodig. Vergroot je daar de afgifte, dan kan de hele stooklijn omlaag.</p>` : ''}
    ${
      D.short.length
        ? `<div class="warnbox">Ook bij de maximale aanvoer van ${nv(K.tMax, 0)} °C blijft het bij ${nv(D.t, 0)} °C buiten te koud in: ${D.short
            .slice()
            .sort((a, b) => b.W - a.W)
            .map(
              x =>
                `<button class="crumb" data-act="selroom" data-r="${x.room.id}">${esc(x.room.name)}</button> (tekort ${fmtW(x.W)} W)`
            )
            .join(
              ', '
            )}. Daar is meer afgifte nodig; bij de ruimte staat welke radiator erbij of in de plaats kan. De stooklijn hierboven gaat niet hoger dan ${nv(K.tMax, 0)} °C.</div>`
        : ''
    }
    ${
      !D.short.length && diff > 1
        ? `<p class="note">De aanvoertemperatuur in het project staat op ${nv(S.twSup, 0)} °C, maar ${fmt(D.ts, 1)} °C is bij ${nv(D.t, 0)} °C genoeg. Een warmtepomp werkt grofweg 2 à 3 % zuiniger per graad lagere aanvoer.</p>`
        : !D.short.length && diff < -1 && D.room
          ? `<p class="note" style="color:var(--warn)">⚠ Bij de ingestelde ${nv(S.twSup, 0)} °C aanvoer is de afgifte in ${esc(D.room.name)} niet genoeg: daar is ${fmt(D.ts, 1)} °C nodig.</p>`
          : ''
    }
    <div class="fields">${numField('f-s-tmax', 'set.tMax', tt('Maximale aanvoer warmtepomp'), '°C', K.tMax, 0)}</div>
    ${K.missing.length ? `<p class="note" style="color:var(--warn)">⚠ Zonder afgifte, dus niet meegenomen: ${K.missing.map(r => esc(r.name)).join(', ')}.</p>` : ''}
    <p class="note">Stel op de warmtepomp de rechte lijn in: het eindpunt bij de laagste buitentemperatuur en het voetpunt bij +${CURVE_TOP} °C. Fabrikanten noemen dat ook wel stooklijn, weerafhankelijke regeling of heating curve. Daarna regel je de lijn in de praktijk bij: is het overal net warm genoeg, zet hem dan stapjes lager. De berekening gaat uit van één aanvoertemperatuur voor het hele huis. Vloerverwarming met een eigen mengregeling heeft een eigen, lagere lijn.</p></div>${curvePtsHtml(K)}`;
  return h;
}

// the points of the user's own control: per outside temperature the needed supply, to copy into the heat pump or controller
function curvePtsHtml(K) {
  const S = P.settings,
    cp = S.curvePts || [],
    fields = cp
      .map((_, i) => i)
      .map(
        i =>
          `<input class="in" type="text" inputmode="decimal" id="f-cp-${i}" data-f="set.curvePt.${i}" value="${cp[i] == null ? '' : nv(cp[i], 1)}" aria-label="Buitentemperatuur punt ${i + 1}" style="width:4.2em;text-align:right">`
      )
      .join(' '),
    ts = [...new Set(cp.filter(t => t != null))].sort((a, b) => a - b),
    rows = ts
      .map(t => {
        const p = K.at(t),
          v =
            p.ts == null
              ? '–'
              : p.short.length
                ? `> ${nv(K.tMax, 0)} <small>te weinig afgifte</small>`
                : `<b>${fmt(Math.ceil(p.ts * 2) / 2, 1)}</b>`;
        return `<tr><td>${t > 0 ? '+' : ''}${nv(t, 1)}</td><td>${v}</td><td class="txt">${p.room ? esc(p.room.name) : ''}${t < S.te ? ' <small>onder de ontwerptemperatuur, doorgetrokken</small>' : ''}</td></tr>`;
      })
      .join('');
  return `<div class="sec">${fold(
    'curvepts',
    tt('Stooklijn in punten, om in te stellen op de warmtepomp'),
    `
    <p class="note">Kan je warmtepomp of regeling de stooklijn met losse punten instellen? Kies hoeveel punten, en vul de buitentemperatuur van elk punt in. Een leeg vakje telt niet mee.</p>
    <div class="fields">${numField('f-cp-n', 'set.curveN', tt('Aantal punten'), '2 tot 10', cp.length, 0)}</div>
    <div class="row">${fields}</div>
    ${rows ? `<div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Buiten °C')}</th><th>${tt('Aanvoer °C')}</th><th>${tt('Maatgevend')}</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note">De aanvoer is per punt uitgerekend en naar boven afgerond op een halve graad. Tussen de punten trekt de regeling meestal een rechte lijn; dat ligt dicht bij wat nodig is.</p>` : ''}`
  )}</div>`;
}

/* ---------- radiator advice ----------
   Bij een tekort in een ruimte: welk nominaal vermogen (75/65/20) erbij moet om het verlies te dekken bij de ingestelde
   aanvoer- en retourtemperatuur, en welke paneelradiatoren uit data/radiatoren.json dat leveren. */
const ADV_HEIGHTS = [400, 500, 600, 900]; // mm
const ADV_TYPES = ['T21', 'T22', 'T33'];
// the length (mm, in steps of 100) of a panel radiator of this type and height that gives W at the design flow and
// return temperature in a room at ti, with the output and exponent n of the table for that height
const radLenFor = (type, h, W, ti) => {
  const lm = lmtd(P.settings.twSup, tRet(), ti);
  if (!RAD_TYPES[type] || !(lm > 0)) return null;
  const a = radAt(type, h),
    per = a.w * Math.pow(lm / lmtd(75, 65, 20), a.n);
  if (!(per > 0)) return null;
  const mm = Math.max(400, Math.ceil(((W / per) * 1000) / 100) * 100);
  return mm <= 3000 ? mm : null;
};
// other = output of the emitters elsewhere in the room's heating zone (they stay as they are)
function radAdvice(room, need, other) {
  other = other || 0;
  const S = P.settings,
    have = roomEmit(room) + other,
    short = need - have;
  if (!(short > 1)) return null;
  const lm = lmtd(S.twSup, tRet(), room.temp);
  if (lm <= 0) return { short, impossible: true };
  const f = Math.pow(lm / lmtd(75, 65, 20), 1.3),
    nomExtra = short / f;
  // replacing: everything except underfloor heating and fancoils is replaced by one panel radiator
  const keep = (room.emitters || [])
      .filter(e => e.kind === 'vv' || e.kind === 'fan')
      .reduce((a, e) => a + emOutput(e, room), 0),
    nomAll = Math.max(0, need - keep - other) / f;
  const table = nom =>
    ADV_TYPES.filter(t => RAD_TYPES[t]).map(t => ({
      t,
      lens: ADV_HEIGHTS.map(h => radLenFor(t, h, nom * f, room.temp))
    }));
  // boosters on the radiators and convectors that do not have them yet
  const boostable = (room.emitters || []).filter(e => (e.kind === 'rad' || e.kind === 'conv') && !e.boost),
    boostGain = boostable.reduce(
      (a, e) => a + emOutput({ ...e, boost: true, boostPct: 40 }, room) - emOutput(e, room),
      0
    );
  return {
    short,
    f,
    nomExtra,
    nomAll,
    add: table(nomExtra),
    replace: table(nomAll),
    boostGain,
    nRad: boostable.length
  };
}
function radAdviceHtml(room, need, other) {
  const A = radAdvice(room, need, other),
    S = P.settings;
  if (!A) return '';
  if (A.impossible)
    return `<div class="card"><b>Advies</b><p class="note">Met een aanvoertemperatuur van ${nv(S.twSup, 0)} °C kan geen radiator deze ruimte van ${nv(room.temp, 1)} °C verwarmen. Verhoog de aanvoertemperatuur.</p></div>`;
  const tbl = rows =>
    `<div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Type')}</th>${ADV_HEIGHTS.map(h => `<th>${h} hoog</th>`).join('')}</tr></thead><tbody>${rows
      .map(r => `<tr><td>${esc(r.t)}</td>${r.lens.map(l => `<td>${l ? fmtW(l) : '–'}</td>`).join('')}</tr>`)
      .join('')}</tbody></table></div>`;
  const hasRad = (room.emitters || []).some(e => e.kind === 'rad' || e.kind === 'conv');
  return `<div class="card"><b>Advies: ${fmtW(A.short)} W tekort bij ${nv(S.twSup, 0)}/${fmt(tRet(), 0)} °C</b>
    <p class="note">Daarvoor is ${fmtW(A.nomExtra)} W extra nodig, gerekend bij 75/65/20 °C zoals in de catalogus. Bij ${nv(S.twSup, 0)} °C geeft een radiator maar ${fmtW(A.f * 100)} % van dat vermogen.</p>
    <p class="note"><b>Bijplaatsen</b>: minimale lengte in mm van een extra paneelradiator:</p>${tbl(A.add)}
    ${
      hasRad
        ? `<p class="note"><b>Vervangen</b> door één radiator voor de hele ruimte (vloerverwarming en fancoils blijven${other > 0 ? ', net als de afgifte in de rest van de zone' : ''}), minimaal ${fmtW(A.nomAll)} W bij 75/65/20 °C:</p>${tbl(A.replace)}`
        : ''
    }
    ${
      A.nRad
        ? `<p class="note"><b>Boosters</b> (ventilatoren onder de radiator) op ${A.nRad > 1 ? 'de ' + A.nRad + ' radiatoren' : 'de radiator'} geven bij 40 % meerafgifte ongeveer ${fmtW(A.boostGain)} W extra: ${A.boostGain >= A.short ? '<b>genoeg</b> om het tekort te dekken.' : 'niet genoeg voor het hele tekort.'}</p>`
        : ''
    }
    <p class="note">Lengtes zijn afgerond op 100 mm en komen uit een vuistregel per paneeltype (±10 %). Kies uiteindelijk in de tabel van de fabrikant. Een lagere aanvoertemperatuur vraagt meer radiator; zie de stooklijn onder Warmtepomp.</p></div>`;
}
// concrete proposals per zone with too little output: what to change on the emitters that are there, each with the
// output it adds at the current supply and return temperatures. Panel radiators: thicker at the same size, longer,
// higher; boosters; a bigger convector. Shown under Installatie.
const PANEL_ORDER = ['T10', 'T11', 'T20', 'T21', 'T22', 'T33'];
const FIX_MAX_LEN = 2000; // mm: a longer radiator rarely fits under a window or on a wall; then an extra one is the advice
function emitFixes(z, need) {
  // with a replacement: the proposals start from what comes in its place
  z = { ...z, ems: z.ems.filter(x => !emAbsent(x.em)).map(x => ({ ...x, em: emEff(x.em) })) };
  const short = need - zoneEmit(z);
  // the radiator proposals leave boosters out: they must work without fans, also where there are fans now.
  // sh is the shortage without any boosters; boosters are a separate alternative below.
  const S = P.settings,
    fixes = [],
    noB = x => ({ ...x.em, boost: false }),
    out = x => emOutput(noB(x), x.room),
    sh = need - z.ems.reduce((a, x) => a + out(x), 0),
    as = (x, ch) => {
      const em = { ...noB(x), ...ch };
      if (em.kind === 'rad' && RAD_TYPES[em.rt]) {
        em.p = radP(em.rt, em.rh, em.rl);
        em.n = radN(em.rt, em.rh) || em.n;
      }
      return emOutput(em, x.room) - out(x);
    },
    name = x => `<b>${esc(x.em.name)}</b>${z.multi ? ` (${esc(x.room.name)})` : ''}`,
    rads = z.ems.filter(x => x.em.kind === 'rad' && RAD_TYPES[x.em.rt] && x.em.rh > 0 && x.em.rl > 0),
    panels = rads.filter(x => PANEL_ORDER.includes(x.em.rt)),
    thicker = x => PANEL_ORDER.slice(PANEL_ORDER.indexOf(x.em.rt) + 1).filter(t => RAD_TYPES[t]);
  if (!(sh > 1)) return null;
  if (lmtd(S.twSup, tRet(), Math.min(...z.rooms.map(r => r.temp))) <= 0) return { short, sh, fixes, impossible: true };
  // 1. the same size, a thicker type: the thinnest type that is enough, per radiator
  panels.forEach(x => {
    const t = thicker(x).find(t => as(x, { rt: t }) >= sh);
    if (t)
      fixes.push({
        gain: as(x, { rt: t }),
        html: `Vervang ${name(x)} (${radText(x.em)}) door een <b>${t}</b> van dezelfde maat, ${fmtW(x.em.rh)}×${fmtW(x.em.rl)} mm. Past op dezelfde plek, alleen dikker`
      });
  });
  // ... or all of them together, if one alone is not enough
  if (!fixes.length && panels.length > 1)
    for (const t of ['T21', 'T22', 'T33'].filter(t => RAD_TYPES[t])) {
      const up = panels.filter(x => PANEL_ORDER.indexOf(x.em.rt) < PANEL_ORDER.indexOf(t)),
        g = up.reduce((a, x) => a + as(x, { rt: t }), 0);
      if (up.length && g >= sh) {
        fixes.push({
          gain: g,
          html: `Vervang ${up.map(name).join(' en ')} door een <b>${t}</b> van dezelfde maat`
        });
        break;
      }
    }
  // 2. longer or higher: the radiator that gives most now, the same type
  const big = rads.slice().sort((a, b) => out(b) - out(a))[0];
  if (big) {
    const perMm = out(big) / big.em.rl,
      L = perMm > 0 ? Math.ceil((big.em.rl + sh / perMm) / 100) * 100 : 0;
    if (L > big.em.rl && L <= FIX_MAX_LEN)
      fixes.push({
        gain: as(big, { rl: L }),
        html: `Vervang ${name(big)} door een langere ${big.em.rt} van ${fmtW(big.em.rh)}×<b>${fmtW(L)}</b> mm (nu ${fmtW(big.em.rl)} mm lang). Kijk of er ruimte voor is`
      });
    const H = [600, 900].find(h => h > big.em.rh && as(big, { rh: h }) >= sh);
    if (H)
      fixes.push({
        gain: as(big, { rh: H }),
        html: `Vervang ${name(big)} door een hogere ${big.em.rt} van <b>${fmtW(H)}</b>×${fmtW(big.em.rl)} mm (nu ${fmtW(big.em.rh)} mm hoog). Past onder een raam alleen als de borstwering hoog genoeg is`
      });
    // a thicker and longer one, when the same length is not enough even as T33
    if (
      RAD_TYPES.T22 &&
      PANEL_ORDER.includes(big.em.rt) &&
      PANEL_ORDER.indexOf(big.em.rt) < PANEL_ORDER.indexOf('T22')
    ) {
      const per22 = (as(big, { rt: 'T22' }) + out(big)) / big.em.rl,
        L22 = per22 > 0 ? Math.max(big.em.rl, Math.ceil((out(big) + sh) / per22 / 100) * 100) : 0;
      if (L22 > big.em.rl && L22 <= FIX_MAX_LEN && L22 < L)
        fixes.push({
          gain: as(big, { rt: 'T22', rl: L22 }),
          html: `Vervang ${name(big)} door een <b>T22</b> van ${fmtW(big.em.rh)}×<b>${fmtW(L22)}</b> mm: dikker en iets langer`
        });
    }
  }
  // 3. a bigger convector, or radiator without a type (stated as its nominal output at 75/65/20)
  z.ems
    .filter(x => (x.em.kind === 'conv' || (x.em.kind === 'rad' && !RAD_TYPES[x.em.rt])) && x.em.p > 0)
    .forEach(x => {
      // more than twice as big is no longer a replacement on the same spot: then an extra radiator is the advice
      const f = out(x) > 0 ? (out(x) + sh) / out(x) : 0;
      if (f > 0 && f <= 2)
        fixes.push({
          gain: sh,
          html: `Vervang ${name(x)} (${fmtW(x.em.p)} W bij 75/65/20 °C) door een ${x.em.kind === 'conv' ? 'convector' : 'radiator'} van minstens <b>${fmtW(Math.ceil((x.em.p * f) / 50) * 50)} W</b> bij 75/65/20 °C`
        });
    });
  // 4. boosters on the radiators and convectors that have none
  const nb = z.ems.filter(x => (x.em.kind === 'rad' || x.em.kind === 'conv') && !x.em.boost),
    bg = nb.reduce((a, x) => a + emOutput({ ...x.em, boost: true, boostPct: 40 }, x.room) - emOutput(x.em, x.room), 0);
  if (short > 1 && nb.length && bg > 1)
    fixes.push({
      boost: true,
      gain: bg,
      html: `Zet <b>boosters</b> (ventilatoren) onder ${nb.map(name).join(' en ')}: ongeveer 40% meer afgifte${bg >= short ? '' : ', niet genoeg voor het hele tekort'}`
    });
  // nothing that is enough on its own: the most the same places can give, and an extra radiator of a concrete size
  if (!fixes.some(f => !f.boost && f.gain >= sh - 1)) {
    const same = panels
      .map(x => ({ x, t: thicker(x).pop() }))
      .filter(o => o.t)
      .map(o => ({ ...o, g: as(o.x, { rt: o.t }) }))
      .filter(o => o.g > 1);
    if (same.length)
      fixes.unshift({
        gain: same.reduce((a, o) => a + o.g, 0),
        html: `Vervang ${same.map(o => `${name(o.x)} door een <b>${o.t}</b> van dezelfde maat`).join(' en ')}`
      });
    const rest = Math.max(0, sh - (same.length ? same.reduce((a, o) => a + o.g, 0) : 0)),
      // the first common size that gives W at the design temperatures within 2 m length
      pick = W => {
        for (const [t, h] of [
          ['T22', 600],
          ['T33', 600],
          ['T22', 500],
          ['T33', 500],
          ['T22', 900],
          ['T33', 900]
        ]) {
          const L = RAD_TYPES[t] ? radLenFor(t, h, W, z.lead.temp) : null;
          if (L && L <= 2000) return `${t} van ${fmtW(h)}×${fmtW(L)} mm`;
        }
        return null;
      },
      all = pick(sh),
      part = same.length && rest > 1 ? pick(rest) : null;
    let n = 2,
      several = null;
    if (!all) for (; n <= 4 && !several; n++) several = pick(sh / n);
    fixes.push({
      gain: sh,
      html: all
        ? `Plaats er een radiator bij, bijvoorbeeld een <b>${all}</b>${part ? ` (samen met de dikkere radiator hierboven is een ${part} genoeg)` : ''}`
        : several
          ? `Plaats er <b>${n - 1} radiatoren</b> bij, bijvoorbeeld elk een <b>${several}</b>`
          : `Het tekort is te groot om met radiatoren bij ${nv(S.twSup, 0)} °C op te lossen. Verhoog de aanvoertemperatuur, of isoleer eerst (zie de verbeteradviezen)`
    });
  }
  return { short, sh, fixes };
}
function shortageSummaryHtml(c) {
  const S = P.settings,
    after = designAfter(),
    zones = zoneList().filter(z => z.ems.length),
    // short now (without measures) but enough after them
    solved = after ? zones.filter(z => zoneEmit(z) < zoneNeedNow(z) - 1 && zoneEmit(z) >= zoneNeed(z) - 1) : [],
    list = zones.map(z => ({ z, F: emitFixes(z, zoneNeed(z)) })).filter(x => x.F);
  if (!list.length && !solved.length) return '';
  const items = list
    .map(({ z, F }) => {
      const opts = F.impossible
        ? [
            `Bij ${nv(S.twSup, 0)} °C aanvoer kan geen afgifte deze ruimte op temperatuur krijgen. Verhoog de aanvoertemperatuur.`
          ]
        : F.fixes.map(
            f =>
              `${f.html}: <b>+${fmtW(f.gain)} W</b>${f.gain >= (f.boost ? F.short : F.sh) - 1 ? '' : ' (te weinig)'}.`
          );
      const extra = z.ems.some(x => x.em.kind === 'vv')
        ? tt('Vloerverwarming kun je achteraf moeilijk vergroten; een extra radiator of convector erbij kan wel.')
        : '';
      const head =
        F.short > 1
          ? `<b>${fmtW(F.short)} W tekort</b>${F.sh > F.short + 1 ? ` (zonder de boosters die er nu onder zitten ${fmtW(F.sh)} W)` : ''}`
          : `genoeg met de boosters die er nu onder zitten; <b>zonder boosters ${fmtW(F.sh)} W tekort</b>`;
      return `<li>${zoneLinks(z)}: ${head}${opts.length ? `<ul>${opts.map(o => `<li>${o}</li>`).join('')}</ul>` : ''}${extra ? `<span class="note">${extra}</span>` : ''}</li>`;
    })
    .join('');
  return `<div class="sec"><h3>${tt('Te weinig afgifte: wat kun je doen')}</h3><p class="note">Bij ${nv(S.twSup, 0)}/${fmt(tRet(), 0)} °C geeft de afgifte in deze ruimtes te weinig warmte${after ? ', na het isoleren (zie de melding hierboven). Wie eerst isoleert, heeft kleinere radiatoren nodig' : ''}. Per ruimte een paar mogelijkheden, met wat ze opleveren; één ervan is genoeg, tenzij er <i>te weinig</i> staat. De voorstellen voor de radiatoren zelf zijn zonder boosters; boosters staan er apart bij. Een hogere aanvoertemperatuur helpt ook, maar kost rendement (zie de kolom <i>Nodig °C</i> hierboven). Bij de ruimte zelf, onder <i>Selectie</i>, staat een tabel met maten voor een extra radiator.</p>${solved.length ? `<p class="note">Na de aangevinkte maatregelen is de afgifte <b>genoeg</b> in ${solved.map(zoneLinks).join(', ')}: daar hoeft geen radiator te worden vervangen.</p>` : ''}${items ? `<ul class="checks fixes">${items}</ul>` : ''}</div>`;
}

/* ---------- geschikt voor een warmtepomp? ----------
   Per situatie (nu, na de aangevinkte maatregelen, na alle verbeteradviezen): krijgt de afgifte elke ruimte op temperatuur
   binnen de maximale aanvoer van de warmtepomp, bij welke aanvoer, en is er een warmtepomp in de lijst die het vermogen
   levert. De warmtepomplijst beoordeelt alleen het vermogen; dit oordeel kijkt ook naar de afgifte. */
const FIT_LT = 40; // °C aanvoer bij de ontwerptemperatuur: daarboven werkt een warmtepomp merkbaar minder zuinig
const FIT_SMALL = 0.1; // tekort in hoogstens twee ruimtes, samen tot dit deel van het warmteverlies: bijna geschikt
function fitCase(c, sel, list) {
  const K = heatingCurve(designTo(sel)),
    D = K.design,
    save = list.filter(a => sel[a.con.id]).reduce((s, a) => s + a.dW, 0),
    L = lossLine(c, save),
    hp = hpList && hpList.length ? hpList.filter(h => hpJudge(h, L).covers).length : null,
    ems = !!(D && D.ts != null);
  return {
    ems,
    short: ems ? D.short : [],
    ts: ems && !D.short.length ? D.ts : null,
    kw: L.at(L.te),
    hp,
    missing: K.missing,
    ok: ems && !D.short.length && hp !== 0
  };
}
// what changes at the emitters, for the verdict: only replacements, or also new and removed emitters
function upLabel() {
  const U = emUps();
  if (U.some(x => x.em.plan)) return 'de aanpassing van de afgifte';
  return U.length === 1 ? 'de vervanging van de radiator' : 'de vervanging van de radiatoren';
}
function hpFit(c) {
  c = c || calcAll();
  if (c.total <= 0) return null;
  const list = computeAdvice(c),
    ticked = list.filter(a => P.advSel[a.con.id]),
    all = Object.fromEntries(list.map(a => [a.con.id, true])),
    ups = emUps().length,
    // now: the emitters that hang there now and no measures
    now = withEmNow(() => fitCase(c, {}, list)),
    tick = ticked.length || ups ? fitCase(c, P.advSel, list) : null,
    full = list.length > ticked.length ? fitCase(c, all, list) : null,
    and = a => a.filter(Boolean).join(' en ');
  if (tick) tick.label = and([ticked.length && 'de aangevinkte verbeteradviezen', ups && upLabel()]);
  if (full) full.label = and(['alle verbeteradviezen', ups && upLabel()]);
  // the situation the installation is designed for: after the ticked measures and replacements, otherwise now
  return { now, tick, full, design: tick || now };
}
function fitHtml(c, rep) {
  const F = hpFit(c);
  if (!F) return '';
  const S = P.settings,
    tMax = Math.max(30, +S.tMax || 55),
    room = r =>
      rep ? esc(r.name) : `<button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>`,
    tab = (t, lab) =>
      rep ? `<i>${lab}</i>` : `<button class="crumb" data-act="gotab" data-tab="${t}">${lab}</button>`,
    shortList = x =>
      x.short
        .slice()
        .sort((a, b) => b.W - a.W)
        .map(s => `${room(s.room)} (${fmtW(s.W)} W tekort)`)
        .join(', '),
    N = F.now,
    head = rep ? '' : '<h3>Geschikt voor een warmtepomp?</h3>';
  const parts = [];
  let ok;
  if (!N.ems) {
    // without emitters only the power can be judged
    ok = N.hp !== 0 ? null : false;
    parts.push(
      `<b>Nog niet te beoordelen.</b> Teken eerst de radiatoren of vloerverwarming onder ${tab('inst', tt('Installatie'))}: of een huis geschikt is voor een warmtepomp, hangt vooral af van de afgifte. Pas dan rekent de app uit welke aanvoertemperatuur nodig is.`
    );
    if (N.hp === 0)
      parts.push(
        `Geen enkele warmtepomp in de lijst levert bij ${nv(S.te, 0)} °C de ${fmt(N.kw, 1)} kW die nodig is. Isoleer eerst (zie de verbeteradviezen onder ${tab('res', tt('Resultaten'))}).`
      );
  } else if (N.ok) {
    ok = true;
    parts.push(
      `<b>Geschikt voor een warmtepomp${N.ts > FIT_LT ? ', maar niet zuinig' : ''}</b>, met de afgifte en de isolatie van nu: bij ${nv(S.te, 0)} °C buiten is ${fmt(N.ts, 0)} °C aanvoer genoeg${N.hp != null ? `, en ${N.hp === 1 ? 'één warmtepomp' : N.hp + ' warmtepompen'} in de lijst ${N.hp === 1 ? 'levert' : 'leveren'} het vermogen` : ''}.`
    );
    if (N.ts > FIT_LT)
      parts.push(
        `Die aanvoer is wel hoog. Een warmtepomp werkt het zuinigst als hij ook op de koudste dagen niet boven ${FIT_LT} °C hoeft; elke graad hoger kost grofweg 2 à 3% rendement, dus bij ${fmt(N.ts, 0)} °C op de koudste dagen ongeveer ${fmtW(Math.round((N.ts - FIT_LT) * 2.5))}% meer stroom. Grotere radiatoren in de maatgevende ruimte of isoleren verlagen de aanvoer.`
      );
    if (F.tick && F.tick.ts != null && F.tick.ts < N.ts - 0.5)
      parts.push(`Na ${F.tick.label} is ${fmt(F.tick.ts, 0)} °C genoeg.`);
  } else if (N.hp !== 0 && N.short.length <= 2 && N.short.reduce((a, x) => a + x.W, 0) <= FIT_SMALL * N.kw * 1000) {
    // only one or two rooms a little short: the house is fine, those rooms need more emitter
    ok = false;
    parts.push(
      `<b>Bijna geschikt voor een warmtepomp.</b> Alleen in ${shortList(N)} is meer afgifte nodig: ook bij de maximale aanvoer van ${nv(tMax, 0)} °C wordt het daar bij ${nv(S.te, 0)} °C buiten niet warm genoeg. Een grotere of extra radiator in die ${N.short.length === 1 ? 'ruimte' : 'ruimtes'} lost dat op; onder ${tab('inst', tt('Installatie'))} staat welke.`
    );
    if (F.tick && F.tick.ok)
      parts.push(`Na ${F.tick.label} is de afgifte wel genoeg (${fmt(F.tick.ts, 0)} °C aanvoer).`);
  } else {
    ok = false;
    const why = [];
    if (N.short.length)
      why.push(
        `ook bij de maximale aanvoer van ${nv(tMax, 0)} °C blijft het bij ${nv(S.te, 0)} °C buiten te koud in ${shortList(N)}`
      );
    if (N.hp === 0)
      why.push(`geen enkele warmtepomp in de lijst levert bij ${nv(S.te, 0)} °C de ${fmt(N.kw, 1)} kW die nodig is`);
    parts.push(`<b>Zo nog niet geschikt voor een warmtepomp:</b> ${why.join(', en ')}.`);
    // what would make it suitable
    const T = F.tick,
      A = F.full;
    if (T && T.ok)
      parts.push(
        `<b>Na ${T.label} wel</b>${T.ts > FIT_LT ? ', maar niet zuinig' : ''} (${fmt(T.ts, 0)} °C aanvoer). Dat moet dan eerst klaar zijn, of tegelijk met de warmtepomp.`
      );
    else if (A && A.ok)
      parts.push(
        `<b>Na ${A.label} wel</b>${A.ts > FIT_LT ? ', maar niet zuinig' : ''} (${fmt(A.ts, 0)} °C aanvoer). Vink ze aan onder ${tab('res', tt('Resultaten'))} om te zien wat ze opleveren.`
      );
    const B = (T && T.ok) || (A && A.ok) ? null : A || T || N;
    if (B && B.short.length)
      parts.push(
        `${B === N ? 'Er is' : 'Ook na ' + B.label + ' is er'} meer afgifte nodig in ${shortList(B)}. Onder ${tab('inst', tt('Installatie'))} staat per ruimte welke radiator erbij of in de plaats kan.`
      );
    if (B && B.hp === 0 && B !== N)
      parts.push(`Ook na ${B.label} levert geen enkele warmtepomp in de lijst het vermogen.`);
    parts.push(
      tt(
        'Wil je toch nu al beginnen, dan kan een hybride warmtepomp: de cv-ketel springt bij op de koudste dagen. Na het isoleren en aanpassen van de afgifte kan de ketel er alsnog uit.'
      )
    );
  }
  if (N.ems && N.missing.length) parts.push(`Niet beoordeeld, want zonder afgifte: ${N.missing.map(room).join(', ')}.`);
  const body = parts.map(p => `<p>${p}</p>`).join('');
  return `${rep ? '' : '<div class="sec">'}${head}<div class="${ok ? 'okbox' : ok === null ? 'det' : 'warnbox'} fit">${body}</div>${rep ? '' : '</div>'}`;
}
