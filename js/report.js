// Rapport: één printbare pagina met uitgangspunten, plattegronden, warmteverlies, constructies, afgifte,
// leidingnet en warmtepompkeuze. Afdrukken of bewaren als PDF via de printfunctie van de browser.
'use strict';

// floor plan of one storey as a plain SVG (same scale for all floors)
function reportPlanSvg(fl, box, N) {
  // the plans stand side by side: each as wide as its drawing (same scale for all floors), at most 680 wide and 420 high
  const pad = 14,
    sc = Math.min((680 - 2 * pad) / Math.max(1, box.w), 420 / Math.max(1, box.h)),
    W = Math.max(220, box.w * sc + 2 * pad),
    H = box.h * sc + 2 * pad + 18;
  const X = p => (pad + (p.x - box.x0) * sc).toFixed(1),
    Y = p => (pad + (p.y - box.y0) * sc).toFixed(1),
    pts = a => a.map(p => X(p) + ',' + Y(p)).join(' ');
  const rooms = P.rooms.filter(r => r.floorId === fl.id),
    fi = floorIdx(fl.id),
    through = P.rooms.filter(r => r.floorId !== fl.id && presentOn(r, fl.id)), // stairwells and voids from below
    el = floorElev();
  // stair treads with the walking line and an arrow pointing up; on the top storey the flight that arrives there
  const stair = r => {
    if (r.kind !== 'trap' || !spans(r)) return '';
    const l = levelsOf(r),
      i = Math.min(fi, l[1] - 1),
      sg = stairTreads(r, el[P.floors[i + 1].id] - el[P.floors[i].id]);
    if (!sg) return '';
    let o = sg.treads
      .map(q => `<polygon points="${pts(q.poly)}" fill="none" stroke="var(--field)" stroke-width=".8"/>`)
      .join('');
    const mids = sg.treads.map(q => centroid(q.poly)).map(p => ({ x: +X(p), y: +Y(p) })),
      a = mids[mids.length - 2] || mids[0],
      b = mids[mids.length - 1],
      ang = Math.atan2(b.y - a.y, b.x - a.x),
      hd = 6;
    o += `<polyline points="${mids.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')}" fill="none" stroke="var(--muted)" stroke-width="1"/>`;
    o += `<path d="M${b.x} ${b.y}L${(b.x - hd * Math.cos(ang - 0.45)).toFixed(1)} ${(b.y - hd * Math.sin(ang - 0.45)).toFixed(1)}M${b.x} ${b.y}L${(b.x - hd * Math.cos(ang + 0.45)).toFixed(1)} ${(b.y - hd * Math.sin(ang + 0.45)).toFixed(1)}" stroke="var(--muted)" stroke-width="1"/><circle cx="${mids[0].x}" cy="${mids[0].y}" r="2" fill="var(--muted)"/>`;
    return o;
  };
  let s =
    '<defs><pattern id="rephatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--field)" stroke-width="1"/></pattern></defs>';
  through.forEach(r => {
    s += `<polygon points="${pts(r.pts)}" fill="${r.kind === 'trap' ? 'var(--surface)' : 'url(#rephatch)'}" stroke="var(--wall)" stroke-width="1.6"/>`;
    s += stair(r);
  });
  rooms.forEach(r => {
    const un = r.heated === false;
    s += `<polygon points="${pts(r.pts)}" fill="${un ? 'var(--surface-2)' : 'var(--surface)'}" stroke="var(--wall)" stroke-width="1.6" ${un ? 'stroke-dasharray="5 3"' : ''}/>`;
    s += stair(r);
  });
  rooms.forEach(r =>
    (r.emitters || []).forEach(em => {
      if (em.kind === 'vv')
        s += `<polygon points="${pts(em.pts)}" fill="var(--c-hp)" fill-opacity=".1" stroke="var(--c-hp)" stroke-width="1" stroke-dasharray="4 3"/>`;
      else if (em.a && em.b)
        s += `<line x1="${X(em.a)}" y1="${Y(em.a)}" x2="${X(em.b)}" y2="${Y(em.b)}" stroke="var(--c-hp)" stroke-width="4" stroke-linecap="round"/>`;
    })
  );
  (P.pipes || [])
    .filter(pp => pp.floorId === fl.id)
    .forEach(pp => {
      const idx = N && N.edges.some(e => e.pp === pp && N.indexEdges.has(e));
      s += `<polyline points="${pts(pp.pts)}" fill="none" stroke="${idx ? 'var(--c-index)' : 'var(--c-supply)'}" stroke-width="2" stroke-linejoin="round"/>`;
    });
  (P.risers || [])
    .filter(rs => floorIdx(fl.id) >= floorIdx(rs.from) && floorIdx(fl.id) <= floorIdx(rs.to))
    .forEach(
      rs =>
        (s += `<circle cx="${X(rs)}" cy="${Y(rs)}" r="5" fill="var(--surface)" stroke="var(--c-supply)" stroke-width="1.6"/>`)
    );
  if (P.hpPos && P.hpPos.floorId === fl.id)
    s += `<rect x="${+X(P.hpPos) - 13}" y="${+Y(P.hpPos) - 9}" width="26" height="18" rx="3" fill="var(--surface)" stroke="var(--c-supply)" stroke-width="1.6"/><text x="${X(P.hpPos)}" y="${+Y(P.hpPos) + 3.5}" font-size="9" font-weight="700" text-anchor="middle" fill="var(--c-supply)">WP</text>`;
  through.forEach(r => {
    const c = centroid(r.pts),
      xs = r.pts.map(p => p.x),
      wPx = (Math.max(...xs) - Math.min(...xs)) * sc,
      kw = r.kind === 'trap' ? tt('Trap') : tt('Vide'),
      lab = r.name.toLowerCase().startsWith(kw.toLowerCase()) ? r.name : `${kw} · ${r.name}`;
    if (wPx < lab.length * 5.5) return; // too narrow for a label, e.g. a duct
    s += `<text x="${X(c)}" y="${+Y(c) - 2}" font-size="10.5" font-weight="600" text-anchor="middle" fill="var(--ink)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(lab)}</text><text x="${X(c)}" y="${+Y(c) + 11}" font-size="9" text-anchor="middle" fill="var(--muted)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">vanaf ${esc(P.floors[floorIdx(r.floorId)].name)}</text>`;
  });
  rooms.forEach(r => {
    const c = centroid(r.pts),
      k = calcRoom(r);
    s += `<text x="${X(c)}" y="${+Y(c) - 2}" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(r.name)}</text><text x="${X(c)}" y="${+Y(c) + 11}" font-size="9.5" text-anchor="middle" fill="var(--muted)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${k.unheated ? 'onverwarmd' : fmtW(k.total) + ' W · ' + fmt(k.Af, 1) + ' m²'}</text>`;
  });
  // scale bar
  const m = box.w > 12 ? 5 : 1,
    y = H - 10;
  s += `<line x1="${pad}" y1="${y}" x2="${pad + m * sc}" y2="${y}" stroke="var(--ink)" stroke-width="2"/><text x="${pad + m * sc + 6}" y="${y + 3.5}" font-size="9" fill="var(--muted)">${m} m</text>`;
  return `<svg class="repplan" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" width="${W.toFixed(0)}" role="img" aria-label="Plattegrond ${esc(fl.name)}">${s}</svg>`;
}

function reportHpHtml(c) {
  if (!hpList || !hpList.length || c.total <= 0) return { main: '', alt: '' };
  const save = adviceSaving(c),
    L = lossLine(c, save),
    L0 = save > 0 ? lossLine(c) : null,
    rows = hpList.map(h => ({ h, j: hpJudge(h, L) })).sort((a, b) => a.j.score - b.j.score),
    cur = rows.find(r => r.h.id === hpSel) || rows[0],
    te = L.te;
  const good = rows.filter(r => r.j.covers && r.j.mod),
    fits = rows.filter(r => r.j.covers);
  // the suitable ones; when there are few, also the next best that cover the loss but cycle in mild weather
  const list = good.slice(0, 8);
  fits.forEach(r => {
    if (list.length < 4 && !list.includes(r)) list.push(r);
  });
  if (cur && !list.includes(cur)) list.unshift(cur);
  let h = `<section class="rsec page"><h2>${tt('Warmtepomp')}</h2>
    <p>${save > 0 ? `Beoordeeld op het warmteverlies na de gekozen maatregelen. ` : ''}Warmteverlies bij ${nv(te, 0)} °C: <b>${fmt(L.at(te), 2)} kW</b>; bij +10 °C: <b>${fmt(L.at(10), 2)} kW</b>. Een geschikte warmtepomp levert bij ${nv(te, 0)} °C minstens het warmteverlies, en kan bij +10 °C terugregelen tot onder het warmteverlies, zodat de kans op pendelen klein is. ${good.length ? tt('Andere warmtepompen die passen') : tt('Warmtepompen die het verlies dekken')} staan in de bijlage <i>Alternatieve warmtepompen</i>.</p>`;
  h += `<h3>${tt('Geschikt voor een warmtepomp?')}</h3>${fitHtml(c, true)}`;
  if (cur)
    h += `<h3>Gekozen: ${esc(cur.h.merk)} ${esc(cur.h.model)}</h3>${hpChartHtml(cur.h, cur.j, L, L0)}${cur.h.bron ? `<p class="note">Bron: ${esc(cur.h.bron)}</p>` : ''}`;
  const alt = `<div class="repblock"><h3>${good.length ? tt('Geschikte warmtepompen en alternatieven') : tt('Warmtepompen die het verlies dekken')}</h3>
    ${good.length ? '' : '<p>Geen enkele warmtepomp in de lijst dekt het verlies en regelt bij +10 °C ver genoeg terug. Hieronder de warmtepompen die het verlies wel dekken.</p>'}
    <table class="calc"><thead><tr><th>${tt('Warmtepomp')}</th><th>Max bij ${nv(te, 0)} °C</th><th>${tt('Min bij +10 °C')}</th><th>${tt('Kans op pendelen vanaf')}</th><th>${tt('Oordeel')}</th></tr></thead><tbody>
    ${list
      .map(
        ({ h: hp, j }) =>
          `<tr${hp === cur.h ? ' class="sum"' : ''}><td>${esc(hp.merk)} ${esc(hp.model)}${hp === cur.h ? ' <small>gekozen</small>' : ''}</td><td>${fmt(j.max, 1)} kW${j.covers ? ` (+${fmtW(j.over * 100)}%)` : ' ⚠'}</td><td>${fmt(j.min10, 1)} kW${j.ex10 ? '*' : ''}</td><td>${j.cyc != null ? fmtT(j.cyc) : '–'}</td><td class="txt">${!j.covers ? `tekort ${fmt(j.need - j.max, 1)} kW` : j.mod ? 'geschikt' : 'kans op pendelen bij zacht weer'}</td></tr>`
      )
      .join('')}
    </tbody></table></div>
    <p class="note">Gesorteerd op hoe goed de warmtepomp past: hoeveel te groot bij de ontwerptemperatuur, en hoeveel het minimum bij +10 °C boven het verlies ligt. <i>Kans op pendelen vanaf</i>: vanaf die buitentemperatuur is het minimale vermogen groter dan het warmteverlies en gaat de warmtepomp af en toe uit. Met genoeg waterinhoud in het systeem zijn die periodes lang en valt het mee. * doorgerekend buiten de opgegeven meetpunten.</p>`;
  h += `</section>`;
  return { main: h, alt: `<section class="rsec appx"><h2>${tt('Alternatieve warmtepompen')}</h2>${alt}</section>` };
}

function reportHtml() {
  const S = P.settings,
    c = calcAll(),
    heated = c.per.filter(x => !x.c.unheated),
    Af = heated.reduce((a, x) => a + x.c.Af, 0),
    N = (P.pipes || []).length || P.hpPos ? network() : null,
    date = new Date().toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
  // common bounding box of all rooms
  const all = P.rooms.flatMap(r => r.pts);
  const box = all.length
    ? (() => {
        const xs = all.map(p => p.x),
          ys = all.map(p => p.y),
          x0 = Math.min(...xs),
          y0 = Math.min(...ys);
        return { x0, y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
      })()
    : null;
  let h = `<header class="rephead"><div class="repqr" id="rep-qr"></div><h1>${esc(P.name)}</h1><p>Warmteverliesberekening · ${esc(date)}</p>
    <div class="repkpi"><div><span>${tt('Warmteverlies')}</span><b>${fmt(c.total / 1000, 2)} kW</b></div><div><span>${tt('Verwarmd oppervlak')}</span><b>${fmt(Af, 1)} m²</b></div><div><span>${tt('Woonoppervlak')}</span><b>${fmt(
      P.rooms.reduce((a, r) => a + livingArea(r), 0),
      1
    )} m²</b></div><div><span>${tt('Per m²')}</span><b>${Af > 0 ? fmtW(c.total / Af) : '–'} W/m²</b></div><div><span>${tt('Ontwerp')}</span><b>${nv(S.te, 0)} °C buiten</b></div></div></header>`;
  const warn = sanityHtml(c) + checksHtml(c, true);
  if (warn) h += `<section class="rsec"><h2>${tt('Aandachtspunten')}</h2>${warn}</section>`;
  // uitgangspunten
  const it = infTotal();
  h += `<section class="rsec"><h2>${tt('Uitgangspunten')}</h2><table class="calc kv"><tbody>
    <tr><td>${tt('Ontwerp-buitentemperatuur')}</td><td>${nv(S.te, 1)} °C</td></tr>
    <tr><td>${tt('Grond / onverwarmde ruimte / buurwoning')}</td><td>${nv(S.tGround, 1)} / ${nv(S.tUnheated, 1)} / ${nv(S.tNeighbour, 1)} °C</td></tr>
    <tr><td>${tt('Toeslag koudebruggen ΔU')}</td><td>${nv(S.dU, 2)} W/m²K</td></tr>
    <tr><td>${tt('Ventilatie')}</td><td>${esc(VENT_SYS[S.ventSys] || S.ventSys)}${S.ventSys === 'D' ? `, WTW-rendement ${nv(S.eta, 2)} (toevoer ${fmt(supplyTemp(), 1)} °C)` : ''}</td></tr>
    <tr><td>${tt('Infiltratie')}</td><td>${S.infMode === 'qv10' ? `qv10 = ${nv(S.qv10, 2)} dm³/s·m², correctiefactor ${nv(S.fInf, 2)} → ${fmtW(it.q)} m³/h` : `n = ${nv(S.nInf, 2)} /h`}</td></tr>
    <tr><td>${tt('Aanvoer / retour (ontwerp)')}</td><td>${nv(S.twSup, 1)} / ${fmt(tRet(), 1)} °C${+S.flow > 0 ? ` (debiet ${fmtW(S.flow)} l/h)` : ` (debiet ${fmtW(sysFlow())} l/h)`}, maximaal ${nv(S.tMax, 0)} °C</td></tr>
    </tbody></table>${balanceHtml()}</section>`;
  // plattegronden
  if (box)
    h += `<section class="rsec page"><h2>${tt('Plattegronden')}</h2><div class="repplans">${P.floors
      .filter(f => P.rooms.some(r => r.floorId === f.id))
      .map(f => {
        // side by side when two fit next to each other on the page (about 370 wide each), otherwise the full width
        const svg = reportPlanSvg(f, box, N),
          w = +(svg.match(/width="(\d+)"/) || [0, 0])[1];
        return `<figure class="repfig${w > 370 ? ' wide' : ''}"><figcaption>${esc(f.name)}</figcaption>${svg}</figure>`;
      })
      .join(
        ''
      )}</div><p class="note">Blauw: radiatoren, convectoren en vloerverwarming. Rood: leidingen${N && N.index ? ', oranje het indexcircuit' : ''}. Gestippeld: onverwarmde ruimte.</p></section>`;
  // overzicht
  h += `<section class="rsec page"><h2>${tt('Warmteverlies per ruimte')}</h2><table class="calc"><thead><tr><th>${tt('Ruimte')}</th><th>θi °C</th><th>A m²</th><th>${tt('Transmissie W')}</th><th>${tt('Lucht W')}</th><th>${tt('Totaal W')}</th><th>W/m²</th></tr></thead><tbody>`;
  P.floors.forEach(f => {
    const per = c.per.filter(x => x.room.floorId === f.id);
    if (!per.length) return;
    if (P.floors.length > 1)
      h += `<tr class="grp"><td colspan="7">${esc(f.name)} · ${fmtW(per.reduce((a, x) => a + x.c.total, 0))} W</td></tr>`;
    per.forEach(
      x =>
        (h += `<tr><td>${esc(x.room.name)}${x.c.missing ? '<small>constructie ontbreekt</small>' : ''}</td><td>${nv(x.room.temp, 1)}</td><td>${fmt(x.c.Af, 1)}</td><td>${x.c.unheated ? '–' : fmtW(x.c.trans)}</td><td>${x.c.unheated ? '–' : fmtW(x.c.vent + x.c.inf)}</td><td>${x.c.unheated ? 'onverwarmd' : fmtW(x.c.total)}</td><td>${!x.c.unheated && x.c.Af ? fmtW(x.c.total / x.c.Af) : '–'}</td></tr>`)
    );
  });
  h += `<tr class="sum"><td>${tt('Totaal')}</td><td></td><td>${fmt(Af, 1)}</td><td>${fmtW(c.per.reduce((a, x) => a + x.c.trans, 0))}</td><td>${fmtW(c.per.reduce((a, x) => a + x.c.vent + x.c.inf, 0))}</td><td>${fmtW(c.total)}</td><td>${Af > 0 ? fmtW(c.total / Af) : ''}</td></tr></tbody></table>
    <p class="note">Vereenvoudigde methode naar NEN-EN 12831 / ISSO 51: transmissie A × (U + ΔU) × Δθ, ventilatie 0,335 × q × (θi − θtoevoer), infiltratie 0,335 × qi × (θi − θe). Zonder opwarmtoeslag. De som is een bovengrens voor de opwekker. De berekening per ruimte en de opbouw van de constructies staan in de bijlagen achterin.</p></section>`;
  // verbeteradviezen
  const adv = computeAdvice(c),
    chosen = adv.filter(a => P.advSel[a.con.id]);
  if (adv.length)
    h += `<section class="rsec"><h2>${tt('Verbeteradviezen')}</h2><table class="calc"><thead><tr><th>${tt('Maatregel')}</th><th>${tt('U nu → na')}</th><th>A m²</th><th>${tt('Besparing W')}</th></tr></thead><tbody>${adv
      .map(
        a =>
          `<tr${P.advSel[a.con.id] ? ' class="sum"' : ''}><td>${esc(a.label)}${P.advSel[a.con.id] ? ' <small>meegenomen</small>' : ''}<small>${esc(a.con.name)} · ${[...a.rooms].map(esc).join(', ')}</small></td><td>${nv(a.con.U, 3)} → ${nv(a.to, 3)}${a.own ? '<small>eigen maatregel</small>' : ''}</td><td>${fmt(a.A, 1)}</td><td>${fmtW(a.dW)}</td></tr>`
      )
      .join(
        ''
      )}</tbody></table>${chosen.length ? `<p>Met de meegenomen maatregelen: ${fmt((c.total - adviceSaving(c, adv)) / 1000, 2)} kW in plaats van ${fmt(c.total / 1000, 2)} kW.</p>${savingHtml(c, adviceSaving(c, adv), true)}` : ''}</section>`;
  // appendices: the details nobody reads first (calculation per room, constructions, other heat pumps)
  const mainH = h;
  h = '';
  // per ruimte
  h += `<section class="rsec appx"><h2>${tt('Berekening per ruimte')}</h2><p class="note">Alleen onderdelen met warmteverlies of -winst. Wanden en vloeren naar ruimtes met dezelfde temperatuur zijn weggelaten.</p>`;
  P.floors.forEach(f =>
    c.per
      .filter(x => x.room.floorId === f.id && !x.c.unheated)
      .forEach(
        x =>
          (h += `<div class="repblock"><h3>${esc(x.room.name)} <small>${esc(f.name)} · ${nv(x.room.temp, 1)} °C · ${fmt(x.c.Af, 1)} m² · ${fmt(x.c.V, 1)} m³</small><b>${fmtW(x.c.total)} W</b></h3>${calcTable(
            x.c.lines.filter(l => Math.abs(l.phi) >= 0.5 || (l.miss && l.A > 0.0001)),
            airRows(x.room, x.c).filter(r => Math.abs(r[2]) >= 0.5)
          )}</div>`)
      )
  );
  h += `</section>`;
  // constructies
  const uses = conUses(),
    used = P.constructions.filter(k => uses[k.id]);
  if (used.length) {
    h += `<section class="rsec appx"><h2>${tt('Constructies')}</h2>`;
    used.forEach(k => {
      const lv = k.mode === 'lagen' && k.layers.length ? layerView(k) : null,
        r = lv && lv.r;
      const Rc = r ? r.Rc : k.U > 0 ? 1 / k.U - RS[k.kind][0] - rseOf(k) : NaN;
      h += `<div class="repblock"><h3><span class="sw" style="background:${esc(k.color)}"></span>${esc(k.name)} <small>${esc(KINDS[k.kind] || k.kind)} · ${uses[k.id].length} plek${uses[k.id].length > 1 ? 'ken' : ''}</small><b>${Number.isFinite(Rc) && Rc > 0 ? 'Rc ' + fmt(Rc, 2) + ' · ' : ''}U ${nv(k.U, 3)}${measU(k) != null ? ` → na maatregel ${nv(measU(k), 3)}` : ''}</b></h3>`;
      if (r) {
        h += `<table class="calc"><thead><tr><th>${tt('Laag')}</th><th>${tt('d mm')}</th><th>${tt('λ W/mK')}</th><th>R m²K/W</th></tr></thead><tbody><tr><td>${tt('Rsi')}</td><td></td><td></td><td>${fmt(r.rsi, 2)}</td></tr>`;
        k.layers.forEach((l, i) => {
          const m = P.materials.find(x => x.id === l.mid),
            mm = l.mix ? P.materials.find(x => x.id === l.mix.mid) : null,
            row = lv.rows[i];
          h += `<tr${row && !row.active ? ' class="off"' : ''}><td>${esc(m ? m.name : '?')}${mm && l.mix.pct > 0 ? `<small>met ${nv(l.mix.pct, 0)}% ${esc(mm.name)}</small>` : ''}${row && row.off ? '<small>uitgezet, telt niet mee</small>' : l.meas === 'new' ? '<small>nieuw bij maatregel, R na de maatregel</small>' : l.meas === 'gone' ? '<small>vervalt bij maatregel</small>' : row && !row.active ? '<small>telt niet mee (buiten geventileerde spouw)</small>' : ''}</td><td>${nv(l.d, 0)}</td><td>${m && m.type === 'lambda' ? nv(m.lambda, 3) : '–'}</td><td>${row ? fmt(row.r, 2) : '–'}</td></tr>`;
        });
        h += `<tr><td>${tt('Rse')}</td><td></td><td></td><td>${fmt(r.rse, 2)}</td></tr></tbody></table>`;
      }
      h += `</div>`;
    });
    h += `</section>`;
  }
  const appx = [h];
  h = mainH;
  // afgifte
  const ems = P.rooms.flatMap(r => (r.emitters || []).map(em => ({ r, em })));
  if (ems.length) {
    h += `<section class="rsec page"><h2>${tt('Afgifte')}</h2><table class="calc"><thead><tr><th>${tt('Ruimte / element')}</th><th>${tt('Soort')}</th><th>${tt('Nominaal')}</th><th>Bij ${nv(S.twSup, 0)}/${fmt(tRet(), 0)} °C</th><th>${tt('Aansluitleiding')}</th></tr></thead><tbody>`;
    ems.forEach(({ r, em }) => {
      const o = emOutput(em, r),
        pc = pipeCheck(em, o, N);
      h += `<tr><td>${esc(r.name)}<small>${esc(em.name)}</small></td><td class="txt">${EM_KINDS[em.kind]}${em.kind === 'rad' && RAD_TYPES[em.rt] ? ` ${esc(radText(em))}` : ''}${em.boost ? ' + boosters' : ''}${em.up && canUp(em) ? `<small>wordt ${esc(emText(emEff(em)))}</small>` : ''}${em.plan ? `<small>${esc(PLAN_LABEL()[em.plan].toLowerCase())}</small>` : ''}</td><td>${em.kind === 'vv' ? fmt(emArea(em), 1) + ' m², h.o.h. ' + nv(em.spacing, 0) + ' cm' : fmtW(em.p) + ' W'}${em.up && canUp(em) ? `<small>wordt ${fmtW(em.up.p)} W</small>` : ''}</td><td>${fmtW(o)} W</td><td class="txt">${pc.pp ? `${esc(pc.pp.name)} · ${esc(dnLabel(pc.pp.mat, pc.pp.dn))}<small>${fmtW(pc.lh)} l/h · ${fmt(pc.v, 2)} m/s${pipeBad(pc) ? ' ⚠ ' + pc.state : ''}</small>` : (P.pipes || []).length ? 'niet aangesloten' : '–'}</td></tr>`;
    });
    h += `</tbody></table>${emitOverviewHtml(c)
      .replace(twFieldsHtml(), '')
      .replace('<h3>Afgifte</h3>', '')}${shortageSummaryHtml(c)}${curveHtml()}</section>`;
  }
  // leidingnet
  if (N && N.root)
    h += `<section class="rsec page"><h2>${tt('Leidingnet')}</h2><div class="repschema">${schemaSvg(N)}</div>${networkHtml(true)}${volumeHtml()}</section>`;
  const hp = reportHpHtml(c);
  h += hp.main;
  // koelen: the cooling load per room, the heat pump when cooling and the volume; without inputs, ticks and links
  if (S.coolOn)
    h += `<section class="rsec page"><h2>${tt('Koelen')}</h2><p class="note">Zomerdag: ${nv(S.tSummer, 0)} °C buiten om 15 uur, binnen ${nv(S.tCool, 0)} °C, interne warmte ${nv(S.qInt, 0)} W per m².</p>${(
      coolResHtml() +
      coolHpHtml() +
      coolVolumeHtml()
    )
      .replace(/<div class="fields">[\s\S]*?<\/div>/g, '')
      .replace(/<label class="chk">[\s\S]*?<\/label>/g, '')
      .replace(/<button class="crumb"[^>]*>([\s\S]*?)<\/button>/g, '$1')}</section>`;
  if (hp.alt) appx.push(hp.alt);
  const yr = annualHtml(c, true);
  if (yr)
    h += `<section class="rsec page"><h2>${tt('Jaarverbruik en kosten')}</h2>${yr.replace('<h3>Jaarverbruik</h3>', '').replace(' Wat dit verbruik kost, staat hieronder.', '')}<h3>${tt('Kosten per jaar')}</h3>${costTableHtml(c, true)}<p class="note">Gerekend met stroom € ${fmt(priceEl(), 3)} per kWh, gas € ${fmt(priceGas(), 3)} per m³${S.pEl == null || S.pGas == null ? ` (${S.pEl == null && S.pGas == null ? '' : 'deels '}gemiddelde van het CBS${PRICES.maandNaam ? ' over ' + esc(PRICES.maandNaam) : ''})` : ''}${S.gasFix > 0 ? `, vaste kosten gas € ${fmt(S.gasFix, 0)} per jaar` : ''}, een cv-ketel met ${fmt(S.etaGas * 100, 0)}% rendement en een stookgrens van ${nv(S.stook, 1)} °C.</p></section>`;
  // the appendices, numbered A, B, C
  let n = 0;
  const bij = appx
    .join('')
    .replace(/<section class="rsec appx"><h2>/g, () => `<section class="rsec appx"><h2>Bijlage ${'ABCDEFG'[n++]} · `);
  if (bij) h += `<div class="appxstart"><h2>${tt('Bijlagen')}</h2></div>${bij}`;
  h += `<footer class="repfoot">Gemaakt met Warmtepomp Tekentafel · ${esc(date)}. Indicatieve berekening; controleer de uitkomst voordat je erop dimensioneert.</footer>`;
  return h;
}

/* ---------- inregelstaat: per element de voorinstelling en het debiet, om mee langs de radiatoren te lopen ---------- */
function balanceSheetHtml() {
  const S = P.settings,
    N = network(),
    date = new Date().toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }),
    kraan = (TRV.kranen[S.trv] || TRV.kranen.onbekend || {}).naam || '';
  let h = `<header class="rephead"><h1>Inregelstaat · ${esc(P.name)}</h1><p>Waterzijdig inregelen · ${esc(date)}</p></header>`;
  if (!N || !N.root || !N.index)
    return (
      h +
      `<p>Er is nog geen leidingnet met een aangesloten warmtepomp en afgifte. Teken de leidingen en plaats de warmtepomp; dan rekent de app de voorinstellingen uit.</p>`
    );
  const reached = N.ems.filter(o => o.reach && o.lh > 0);
  const hp = hpList && hpList.find(x => x.id === hpSel),
    hand = (TRV.kranen[S.trv] || {}).soort === 'hand';
  h += `<div class="repkpi"><div><span>${tt('Aanvoer / retour')}</span><b>${nv(S.twSup, 0)} / ${fmt(tRet(), 1)} °C</b></div><div><span>${tt('Totaal debiet')}</span><b>${fmtW(N.total)} l/h</b></div><div><span>${tt('Pomp moet leveren')}</span><b>${fmt(N.dpPump, 1)} kPa</b></div><div><span>${tt('Elementen')}</span><b>${reached.length}</b></div></div>
  <section class="rsec"><h2>${tt('Zo werk je')}</h2><ol class="steps">
    <li>Zet de warmtepomp op ${nv(S.twSup, 0)} °C aanvoer${+S.flow > 0 ? ` en een debiet van ${fmtW(+S.flow)} l/h` : ''}${hp ? ` (${esc(hp.merk)} ${esc(hp.model)})` : ''}. De pomp moet bij ${fmtW(N.total)} l/h nog ${fmt(N.dpPump, 1)} kPa overhouden.</li>
    ${
      hand
        ? `<li>Zet alle handkranen en voetventielen helemaal open.</li>
    <li>Knijp per radiator het voetventiel dicht tot de kv-waarde uit de tabel. Hoeveel slagen dat is, staat in de datasheet van het voetventiel. ${esc(N.index.em.name)} in ${esc(N.index.room.name)} is het indexcircuit: dat voetventiel blijft open.</li>
    <li>Laat de handkranen open; de stooklijn regelt de temperatuur.</li>
    <li>Controleer na een paar dagen stoken de retourleidingen met een thermometer: bij ${nv(S.twSup, 0)} °C aanvoer hoort de retour ongeveer ${fmt(tRet(), 0)} °C te zijn. Is hij warmer, dan krijgt die radiator te veel water: voetventiel iets verder dicht. Is hij kouder, iets verder open.</li>`
        : `<li>Haal de thermostaatkoppen van de kranen en zet alle kranen open.</li>
    <li>${
      (TRV.kranen[S.trv] || {}).soort === 'debiet'
        ? tt('Stel per element het debiet uit de tabel in. De kranen houden dat debiet zelf vast.')
        : `Stel per element de voorinstelling uit de tabel in. ${esc(N.index.em.name)} in ${esc(N.index.room.name)} is het indexcircuit: die kraan blijft helemaal open.`
    }</li>
    <li>Zet de thermostaatkoppen terug; de voorinstelling blijft staan.</li>
    <li>Controleer na een paar dagen stoken de retourleidingen met een thermometer: bij ${nv(S.twSup, 0)} °C aanvoer hoort de retour ongeveer ${fmt(tRet(), 0)} °C te zijn. Is hij warmer, dan krijgt dat element te veel water: kraan een stand lager. Is hij kouder, een stand hoger.</li>`
    }
  </ol><p class="note">Kranen: ${esc(kraan)}. Vloerverwarming stel je in op de verdeler, met het debiet per groep.</p></section>`;
  P.floors.forEach(f => {
    const rows = reached.filter(o => o.room.floorId === f.id);
    if (!rows.length) return;
    h += `<section class="rsec"><h2>${esc(f.name)}</h2><table class="calc"><thead><tr><th class="txt">${tt('Ruimte · element')}</th><th class="txt">${tt('Kraan')}</th><th class="txt">${tt('Instellen')}</th><th>${tt('Debiet')}</th><th>${tt('Vermogen')}</th><th>${tt('Gedaan')}</th></tr></thead><tbody>${rows
      .slice()
      .sort((a, b) => a.room.name.localeCompare(b.room.name, 'nl'))
      .map(o => {
        const vv = o.em.kind === 'vv';
        const loops = vv ? Math.max(1, +o.em.loops || 1) : 1;
        const isIndex = N.index === o;
        const set = vv
          ? `${fmtW(o.lh / loops)} l/h per groep${loops > 1 ? ` (${loops} groepen)` : ''}`
          : isIndex && !(o.preset && (o.preset.kind === 'debiet' || o.preset.kind === 'voet'))
            ? `helemaal open${o.preset && o.preset.kind === 'kv' ? ` (stand ${esc(String(o.preset.s))})` : ''}`
            : presetText(o, N);
        const valve = vv ? 'verdeler' : o.trv ? o.trv.naam : kraan;
        const pr = o.preset;
        const warn =
          pr && pr.kind === 'debiet' && pr.over
            ? `<small class="warn">vraagt ${fmtW(o.lh)} l/h: meer dan deze kraan doorlaat</small>`
            : pr && pr.kind === 'debiet' && pr.under
              ? '<small>minimum van deze kraan</small>'
              : pr && pr.kind === 'kv' && pr.low
                ? '<small>kleinste stand is nog te ruim</small>'
                : '';
        return `<tr><td class="txt">${esc(o.room.name)} · ${esc(o.em.name)}${isIndex ? '<small>indexcircuit</small>' : ''}</td><td class="txt">${esc(valve || '')}</td><td class="txt"><b>${set}</b>${warn}</td><td class="nw">${fmtW(o.lh)} l/h</td><td class="nw">${fmtW(o.W)} W</td><td>☐</td></tr>`;
      })
      .join('')}</tbody></table></section>`;
  });
  h += `<footer class="repfoot">Gemaakt met Warmtepomp Tekentafel · ${esc(date)}. De voorinstellingen volgen uit de berekende leidingen en kv-waarden; regel in de praktijk bij op de retourtemperatuur.</footer>`;
  return h;
}

function openReport(kind) {
  const el = $('report');
  el.innerHTML = `<div class="reptools"><button class="btn primary" id="rep-print">${tt('Afdrukken of bewaren als PDF')}</button><button class="btn" id="rep-close">${tt('Sluiten ✕')}</button></div><article class="repdoc">${kind === 'inregel' ? balanceSheetHtml() : reportHtml()}</article>`;
  // folded explanations are unfolded in the report
  el.querySelectorAll('details.fold').forEach(d => (d.open = true));
  el.hidden = false;
  document.body.classList.add('rep-open');
  el.scrollTop = 0;
  $('rep-close').focus();
  if (kind !== 'inregel') reportQr(false);
}
// a QR code with the short link to the project, top right in the report. Only with a current link, or after the
// button: making a link stores the (encrypted) project on the server, so the report does not do that by itself.
async function reportQr(create) {
  const box = $('rep-qr');
  if (!box) return;
  let L = null;
  try {
    L = await currentShortLink(create);
  } catch (_) {
    if (create) toast(tt('De link kon niet worden gemaakt: de server is niet bereikbaar. Probeer het later opnieuw.'));
  }
  if (!$('rep-qr')) return;
  if (L) {
    box.innerHTML = `${qrSvg(L.url, 112)}<span>${tt('Open dit project')}</span>`;
    track('rapport-qr');
  } else if (canShort())
    box.innerHTML = `<button class="btn small" id="rep-qrbtn" title="Maakt een korte deellink: het project wordt versleuteld op de server bewaard, zoals bij Project → Delen via een link">${tt('Link en QR-code toevoegen')}</button>`;
}
function closeReport() {
  const el = $('report');
  if (el.hidden) return;
  el.hidden = true;
  el.innerHTML = '';
  document.body.classList.remove('rep-open');
}
$('report').addEventListener('click', e => {
  if (e.target.closest('#rep-close')) return closeReport();
  if (e.target.closest('#rep-print')) return window.print();
  if (e.target.closest('#rep-qrbtn')) return reportQr(true);
});
document.addEventListener(
  'keydown',
  e => {
    if (e.key === 'Escape' && !$('report').hidden) {
      e.stopPropagation();
      e.preventDefault();
      closeReport();
    }
  },
  true
);
// print in the light theme, also when the screen is dark
let _theme = null;
window.addEventListener('beforeprint', () => {
  _theme = document.documentElement.getAttribute('data-theme');
  document.documentElement.setAttribute('data-theme', 'light');
});
window.addEventListener('afterprint', () => {
  if (_theme == null) document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', _theme);
});
