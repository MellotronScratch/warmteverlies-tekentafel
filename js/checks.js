// Om na te kijken: controles op de invoer en de uitkomst die wijzen op mogelijke foutjes. Geen fouten die de berekening
// onmogelijk maken (die staan in sanityHtml), maar dingen die vaak per ongeluk gebeuren of opvallend zijn.
'use strict';
const CHECK_INFIL = 0.4; // share of the total above which infiltration is worth a second look
const CHECK_ROOM = 1 / 3; // share of the total of one room
const CHECK_WM2 = [15, 130]; // W/m² heated floor area at the design temperature: outside this range, look again

// names that say something about the U-value: [pattern, test on U, what is usual]
const NAME_U = [
  [/triple|hr\+\+\+/i, U => U > 1.3, 'triple glas is ongeveer U 0,7 tot 1,0'],
  [/hr\+\+(?!\+)/i, U => U > 2.2, tt('HR++ glas is ongeveer U 1,1 tot 1,8, met kozijn')],
  [/(^|[^r])hr\+(?!\+)/i, U => U > 2.6 || U < 1.6, tt('HR+ glas is ongeveer U 2,0 tot 2,4, met kozijn')],
  [/enkel\s*glas/i, U => U < 4, 'enkel glas is ongeveer U 5 tot 6'],
  [
    { test: s => /ge[iï]soleerd/i.test(s) && !/(on|niet\s*)ge[iï]soleerd/i.test(s) },
    U => U > 2,
    'een geïsoleerde deur of wand heeft een lage U-waarde'
  ],
  [/(on|niet\s+)ge[iï]soleerd/i, U => U < 0.8, 'zonder isolatie is de U-waarde meestal hoog']
];
const isInsul = m => m && m.type === 'lambda' && m.lambda > 0 && m.lambda <= 0.05;
const isVapourClosed = m => m && /dampremm|dampscherm|dampdicht/i.test(m.name);
const isVapourOpen = m => m && /dampopen|waterkerend/i.test(m.name);

function inputChecks(c, rep) {
  const S = P.settings,
    out = [],
    con = k =>
      rep ? `<b>${esc(k.name)}</b>` : `<button class="crumb" data-act="gocon" data-c="${k.id}">${esc(k.name)}</button>`,
    room = r =>
      rep
        ? `<b>${esc(r.name)}</b>`
        : `<button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>`,
    tabBtn = (t, lab) => (rep ? lab : `<button class="crumb" data-act="gotab" data-tab="${t}">${lab}</button>`),
    uses = conUses(),
    used = P.constructions.filter(k => uses[k.id]),
    lines = c.per.flatMap(x => (x.c.lines || []).map(l => ({ ...l, room: x.room })));

  // constructions: name and value
  used.forEach(k => {
    const after = measU(k);
    NAME_U.forEach(([re, bad, why]) => {
      if (re.test(k.name) && bad(k.U))
        out.push(`${con(k)} heeft U ${nv(k.U, 2)}, maar ${why}. Klopt de naam, of de U-waarde?`);
    });
    const m = k.name.match(/\brc\s*=?\s*(\d+(?:[,.]\d+)?)/i);
    if (m) {
      const named = +m[1].replace(',', '.'),
        rc = U => (U > 0 ? 1 / U - RS[k.kind][0] - rseOf(k) : NaN),
        now = rc(k.U),
        aft = after != null ? rc(after) : NaN,
        off = v => !Number.isFinite(v) || Math.abs(v - named) > Math.max(0.3, named * 0.15);
      if (off(now) && off(aft))
        out.push(
          `${con(k)} heeft Rc ${nv(named, 2)} in de naam, maar de opbouw geeft Rc ${fmt(now, 2)}${Number.isFinite(aft) ? ` (na de maatregel ${fmt(aft, 2)})` : ''}.`
        );
    }
    if (after != null && !(after < k.U - 1e-4))
      out.push(`Bij ${con(k)} is de U-waarde na de maatregel (${nv(after, 3)}) niet lager dan nu (${nv(k.U, 3)}).`);
  });

  // constructions: the build-up in layers
  used
    .filter(k => k.mode === 'lagen' && k.layers.length)
    .forEach(k => {
      const L = k.layers.filter(l => layerIn(l, hasMeas(k))),
        mats = L.map(l => matById(l.mid)),
        ins = mats.map((m, i) => (isInsul(m) ? i : -1)).filter(i => i >= 0);
      if (ins.length && !k.inner) {
        const first = ins[0],
          last = ins[ins.length - 1];
        if (mats.some((m, i) => isVapourClosed(m) && i > last))
          out.push(
            `In ${con(k)} staat de dampremmende folie aan de buitenkant van de isolatie. Die hoort aan de warme binnenkant; de lagen gaan van binnen naar buiten.`
          );
        if (mats.some((m, i) => isVapourOpen(m) && i < first))
          out.push(
            `In ${con(k)} staat de dampopen folie aan de binnenkant van de isolatie. Die hoort aan de buitenkant.`
          );
      }
      const nw = k.layers.filter(l => !l.off && l.meas === 'new'),
        twice = nw.filter((l, i) => nw.findIndex(x => x.mid === l.mid && x.d === l.d) !== i);
      if (twice.length)
        out.push(
          `In ${con(k)} staat ${esc((matById(twice[0].mid) || {}).name || 'een laag')} van ${nv(twice[0].d, 0)} mm twee keer als nieuwe laag. Was dat de bedoeling?`
        );
      const gone = k.layers.filter(l => !l.off && l.meas === 'gone' && (matById(l.mid) || {}).type === 'spouw');
      if (gone.length === 1 && nw.length === 1 && isInsul(matById(nw[0].mid)) && Math.abs(nw[0].d - gone[0].d) > 5)
        out.push(
          `In ${con(k)} is de nieuwe isolatie ${nv(nw[0].d, 0)} mm, maar de spouw die vervalt ${nv(gone[0].d, 0)} mm. Bij spouwvulling zijn die even dik.`
        );
      // a strongly ventilated cavity in a floor above a drawn crawl space: the crawl space then counts twice
      if (
        k.kind === 'vloer' &&
        k.layers.some(l => !l.off && (matById(l.mid) || {}).type === 'spouw' && l.vent === 'sterk') &&
        lines.some(l => l.cid === k.id && l.type === 'ruimte' && l.nb && (getRoom(l.nb) || {}).heated === false)
      )
        out.push(
          `${con(k)} heeft een sterk geventileerde luchtspouw, maar ligt boven een getekende onverwarmde ruimte (de kruipruimte). Die telt zo dubbel: haal de spouwlaag weg, de ruimte eronder rekent al met zijn eigen temperatuur.`
        );
    });

  // rooms
  P.rooms.forEach(r => {
    if (r.heated === false) {
      // an unheated room keeps the temperature you give it; at room temperature the rooms next to it lose nothing to it
      if (r.temp >= 18)
        out.push(
          `${room(r)} is onverwarmd, maar staat op ${nv(r.temp, 0)} °C. De ruimtes ernaast rekenen met die temperatuur en verliezen er dan bijna niets naartoe. Een onverwarmde meterkast of berging is eerder 12 à 16 °C, een kruipruimte 8 à 12 °C.`
        );
      return;
    }
    if (/meterkast|\bkast\b|berging|schuur|garage|kruipruimte|kelder|technische|stookhok/i.test(r.name))
      out.push(
        `${room(r)} staat als verwarmde ruimte op ${nv(r.temp, 0)} °C. Is die echt verwarmd? Zo niet, haal dan het vinkje <i>Verwarmde ruimte</i> weg.`
      );
    else if (/bad(kamer)?\b|douche/i.test(r.name) && r.temp < 22)
      out.push(
        `${room(r)} staat op ${nv(r.temp, 0)} °C. Voor een badkamer is 22 °C de gebruikelijke ontwerptemperatuur.`
      );
    r.walls.forEach(w =>
      w.segs.forEach(sg =>
        sg.openings.forEach(o => {
          const k = conById(o.cid);
          if (!k) return;
          const dOp = /deur/i.test(o.name),
            dCon = /deur/i.test(k.name);
          if ((/raam/i.test(o.name) && dCon) || (dOp && !dCon && !k.inner))
            out.push(
              `${room(r)}: ${esc(o.name)} heeft de constructie ${con(k)}. Hoort daar een ${dOp ? 'deur' : 'raam'}constructie bij, of klopt de naam niet?`
            );
        })
      )
    );
  });

  // settings and ventilation
  if (S.tNeighbour > 17 && lines.some(l => l.type === 'buurwoning'))
    out.push(
      `De buurwoning staat op ${nv(S.tNeighbour, 0)} °C. Voor het ontwerp is 15 °C gebruikelijk: zo is de warmtepomp ook groot genoeg als de buren weg zijn of zuinig stoken. Het jaarverbruik rekent het verlies naar de buren toch al niet mee. Aan te passen onder ${tabBtn('set', tt('Project'))}.`
    );
  const H = P.rooms.filter(r => r.heated !== false),
    ext = H.reduce((a, r) => a + r.ext, 0),
    sup = H.reduce((a, r) => a + r.sup, 0);
  if ((S.ventSys === 'C' || S.ventSys === 'D') && ext <= 0)
    out.push(
      `Ventilatiesysteem ${S.ventSys}, maar er is nergens afzuiging ingevuld. Vul de afzuiging per ruimte in onder ${tabBtn('vent', tt('Ventilatie'))}.`
    );
  if (S.ventSys === 'D' && sup <= 0 && ext > 0)
    out.push(
      `Ventilatiesysteem D, maar er is nergens inblaas ingevuld. Vul die in onder ${tabBtn('vent', tt('Ventilatie'))}.`
    );

  // the outcome
  const tot = c.total,
    heated = c.per.filter(x => !x.c.unheated),
    Af = heated.reduce((a, x) => a + (x.c.Af || 0), 0),
    inf = heated.reduce((a, x) => a + x.c.inf, 0);
  if (tot > 0) {
    if (inf / tot > CHECK_INFIL)
      out.push(
        `De infiltratie is ${fmt((inf / tot) * 100, 0)}% van het warmteverlies (${fmt(inf / 1000, 2)} kW). Kijk de luchtdichtheid na onder ${tabBtn('vent', tt('Ventilatie'))}${S.infMode === 'qv10' ? ` (nu qv10 = ${nv(S.qv10, 2)})` : ''}: een blowerdoortest geeft de echte waarde.`
      );
    if (heated.length >= 4) {
      const big = heated.filter(x => x.c.total / tot > CHECK_ROOM);
      big.forEach(x =>
        out.push(
          `${room(x.room)} heeft ${fmt((x.c.total / tot) * 100, 0)}% van het warmteverlies (${fmt(x.c.total / 1000, 2)} kW). Kijk de temperatuur (${nv(x.room.temp, 0)} °C) en de constructies van deze ruimte na.`
        )
      );
    }
    if (Af > 10) {
      const wm2 = tot / Af;
      if (wm2 > CHECK_WM2[1] || wm2 < CHECK_WM2[0])
        out.push(
          `Het warmteverlies is ${fmtW(wm2)} W per m² verwarmd oppervlak. Dat is ${wm2 > CHECK_WM2[1] ? 'veel, ook voor een oud huis' : 'weinig, ook voor nieuwbouw'}; kijk de constructies en de ventilatie na.`
        );
    }
  }

  // the system: the warnings under Verwarmen and Koelen, together here
  const hp = curHp();
  if (hp) {
    const v = systemVolume(),
      { req } = heatVolReq(hp);
    if (v.total < req)
      out.push(
        `De systeeminhoud is ${fmt(v.total, 0)} l; de ${esc(hp.merk)} ${esc(hp.model)} heeft bij verwarmen ${fmt(req, 0)} l nodig. Zie de systeeminhoud onder ${tabBtn('heat', tt('Verwarmen'))}.`
      );
    if (S.coolOn) {
      const k = coolHpCheck(),
        cool = coolVolume(hp),
        { dry, cond } = coolVols(v);
      if (k && k.short)
        out.push(
          `De ${esc(hp.merk)} ${esc(hp.model)} koelt tot ${fmt(k.max, 1)} kW; de koellast is ${fmt(k.load, 2)} kW. Zie ${tabBtn('cool', tt('Koelen'))}.`
        );
      if (k && k.cycles)
        out.push(
          `Het kleinste koelvermogen van de ${esc(hp.merk)} ${esc(hp.model)} (${fmt(k.min, 1)} kW) is groter dan de koellast op de warmste dag (${fmt(k.load, 2)} kW): hij gaat steeds aan en uit. Zie ${tabBtn('cool', tt('Koelen'))}.`
        );
      if (cool && !S.coolFromVol) {
        const short = [
          [tt('droog'), v.vv > 0 ? dry : Infinity],
          [tt('condenserend'), v.fan > 0 ? cond : Infinity]
        ].filter(([, have]) => have < cool.req);
        if (short.length)
          out.push(
            `Bij koelen (${short.map(([w]) => w).join(' en ')}) is ${fmt(cool.req, 0)} l systeeminhoud nodig; er is ${short.map(([, have]) => fmt(have, 0) + ' l').join(' en ')}. Zie ${tabBtn('cool', tt('Koelen'))}.`
          );
      }
    }
  }
  return out;
}
function checksHtml(c, rep) {
  const L = inputChecks(c, rep);
  if (!L.length) return '';
  return `<div class="sec"><h3>${tt('Om na te kijken')}</h3><p class="note">Dingen die vaak per ongeluk gebeuren of opvallen. Klopt het, dan kun je ze negeren.</p><ul class="checks">${L.map(t => `<li>${t}</li>`).join('')}</ul></div>`;
}
