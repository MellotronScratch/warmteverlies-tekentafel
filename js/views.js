// Resultaten, installatie, ventilatie en project, het paneel tekenen, invoer verwerken en knoppen.
'use strict';
// warnings for input that makes the results meaningless
function sanityHtml(c) {
  const S = P.settings,
    w = [];
  if (S.tRet < 5 || S.tRet > 35)
    w.push(
      `De temperatuur van de afvoer- en overstroomlucht staat op ${nv(S.tRet, 1)} °C. Dat is vrijwel zeker een tikfout (bedoeld is meestal 20 à 22 °C). Pas het aan onder <button class="crumb" data-act="gotab" data-tab="vent">${tt('Ventilatie')}</button>.`
    );
  if (!(+S.flow > 0) && S.twSup <= S.twRet)
    w.push(tt('De aanvoertemperatuur is niet hoger dan de retourtemperatuur. Controleer het afgiftesysteem.'));
  // a little negative is fine: heat from a warmer room next door (a bathroom at 22 °C beside a landing at 20 °C)
  const neg = c.per.filter(x => x.c.total < -50);
  if (neg.length)
    w.push(
      `Negatief warmteverlies in ${neg.map(x => `<button class="crumb" data-act="selroom" data-r="${x.room.id}">${esc(x.room.name)}</button>`).join(', ')}. Dat wijst op een invoerfout, bijvoorbeeld een te hoge temperatuur van een buurruimte of van de ventilatielucht.`
    );
  const io = innerOutside();
  return w.length || io.length
    ? `<div class="sec">${w.map(t => `<div class="warnbox">${t}</div>`).join('')}${innerOutsideHtml(io, 'all')}</div>`
    : '';
}
// woonoppervlak: total and per floor, with the rooms that do not count
function livingHtml() {
  const rs = P.rooms.filter(r => !P.floors[floorIdx(r.floorId)] || !P.floors[floorIdx(r.floorId)].below || inLiving(r)),
    tot = rs.reduce((a, r) => a + livingArea(r), 0);
  if (!rs.length) return '';
  const perF = P.floors
      .map(f => ({ f, A: rs.filter(r => r.floorId === f.id).reduce((a, r) => a + livingArea(r), 0) }))
      .filter(x => x.A > 0.05),
    out = rs.filter(r => !inLiving(r)),
    low = rs.filter(r => inLiving(r) && livingArea(r) < Math.abs(polyArea(r.pts)) - 0.05);
  const list = a =>
    a.map(r => `<button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>`).join(', ');
  return `<div class="sec"><div class="kcard"><div class="kh"><span>${tt('Woonoppervlak')}</span><b>${fmt(tot, 1)} m²</b></div>${perF.length > 1 ? `<div class="det">${perF.map(x => `${esc(x.f.name)} ${fmt(x.A, 1)} m²`).join(' · ')}</div>` : ''}</div>
    <p class="note">De vloeroppervlakte van de ruimtes waar je woont, ongeveer zoals de gebruiksoppervlakte uit NEN 2580. Onder een schuin dak telt alleen het deel waar het minstens 1,5 m hoog is${low.length ? ` (${list(low)})` : ''}. ${out.length ? `Niet meegeteld: ${list(out)}.` : ''} Per ruimte zet je dit aan of uit met <b>Telt mee voor woonoppervlak</b>. Gemeten wordt binnen de getekende wanden; dakkapellen tellen niet extra mee.</p></div>`;
}
// a row of short links to the parts of a long tab; each part starts with an empty anchor <span id="j-…">
const jumpsHtml = list =>
  `<div class="row jumps">${list.map(([id, lab]) => `<button class="crumb" data-act="jump" data-to="j-${id}">${lab}</button>`).join(' · ')}</div>`;
const anchor = id => `<span class="anchor" id="j-${id}"></span>`;
// the cooling switch: under Verwarmen (the Koelen tab only shows when it is on), under Koelen and under Project
const coolSwitchHtml = id =>
  `<label class="chk"><input type="checkbox" id="${id}" data-f="set.coolOn" ${P.settings.coolOn ? 'checked' : ''}> ${tt('Ik wil ook koelen')}</label>`;
// Verwarmen: everything for the heating system, in the order of designing it
function viewHeat() {
  const c = calcAll(),
    save = adviceSaving(c);
  return `<div class="sec"><h2>${tt('Verwarmen')}</h2><p class="note">Hoe de warmte in de ruimtes komt en welke warmtepomp past, bij ${fmt(c.total / 1000, 2)} kW warmteverlies${save > 0 ? ` (na de aangevinkte verbeteradviezen ${fmt((c.total - save) / 1000, 2)} kW)` : ''}. Wat hij per jaar verbruikt en kost, staat onder <button class="crumb" data-act="gotab" data-tab="kost">${tt('Verbruik')}</button>.</p>
  ${jumpsHtml([
    ['afgifte', tt('Afgifte')],
    ['stooklijn', tt('Stooklijn')],
    ['wp', tt('Warmtepomp')],
    ['leidingen', tt('Leidingen')],
    ['inhoud', tt('Inhoud')],
    ['tapwater', tt('Tapwater')]
  ])}
  ${coolSwitchHtml('f-s-cool')}<p class="note">${P.settings.coolOn ? `De koellast, de warmtepomp bij koelen en de inhoud bij koelen staan onder <button class="crumb" data-act="gotab" data-tab="cool">${tt('Koelen')}</button>.` : 'Wil je met de warmtepomp ook koelen, vink dit dan aan. Dan verschijnt het tabblad Koelen, met de koellast per ruimte, of de warmtepomp past en de systeeminhoud bij koelen.'}</p></div>
  ${fitHtml(c)}
  ${anchor('afgifte')}${emitOverviewHtml(c)}
  ${shortageSummaryHtml(c)}
  ${anchor('stooklijn')}${curveHtml()}
  ${anchor('wp')}${hpSectionHtml(c)}
  ${anchor('leidingen')}${networkHtml()}
  ${anchor('inhoud')}${volumeHtml()}
  ${anchor('tapwater')}${dhwHtml()}`;
}
// Koelen: only with the switch on; the summer day, the cooling load, the heat pump when cooling and the volume
function viewCool() {
  const S = P.settings;
  return `<div class="sec"><h2>${tt('Koelen')}</h2>${coolSwitchHtml('f-s-cool3')}<p class="note">Hoeveel koude het huis op een warme dag vraagt, of de gekozen warmtepomp daarbij past zonder steeds aan en uit te gaan, en hoeveel water het systeem daarvoor nodig heeft. Fancoils en vloerverwarming teken je net als bij verwarmen, het leidingnet ook.</p>
  ${jumpsHtml([
    ['zomer', tt('Zomerdag')],
    ['koellast', tt('Koellast')],
    ['koelwp', tt('Warmtepomp')],
    ['koelinhoud', tt('Inhoud')]
  ])}</div>
  ${anchor('zomer')}<div class="sec"><h3>${tt('Zomerdag')}</h3><div class="fields">${numField('f-s-tsum', 'set.tSummer', tt('Buiten op een warme dag'), '°C om 15 uur', S.tSummer, 1)}${numField('f-s-tcool', 'set.tCool', tt('Binnen bij koelen'), '°C', S.tCool, 1)}${numField('f-s-qint', 'set.qInt', tt('Interne warmte'), 'W per m² vloer', S.qInt, 1)}</div><p class="note">Interne warmte is wat mensen, apparaten en verlichting afgeven. Twee mensen in een slaapkamer van 12 m² geven samen ongeveer 140 W af, dat is 12 W per m². De standaard van 6 W per m² is een gemiddelde over de dag; in een kamer waar veel mensen zitten of een computer draait, mag het hoger. De g-waarde van het glas vul je in bij de constructie van het raam, de zonwering bij het raam zelf. Waar het noorden ligt, stel je in onder <button class="crumb" data-act="gotab" data-tab="set">${tt('Project')}</button> of met de noordpijl linksonder in de tekening.</p></div>
  ${anchor('koellast')}${coolResHtml()}
  ${anchor('koelwp')}${coolHpHtml()}
  ${anchor('koelinhoud')}${coolVolumeHtml()}`;
}
// Verbruik: jaarverbruik, kosten, prijzen en de vergelijking met gas
function viewCost() {
  const c = calcAll();
  return `<div class="sec"><h2>${tt('Verbruik en kosten')}</h2><p class="note">Wat het huis per jaar verbruikt aan warmte, stroom en gas, en wat dat kost met de warmtepomp en ter vergelijking met een cv-ketel.</p></div>
  ${annualHtml(c)}
  ${costHtml(c)}`;
}
// the heat loss per room as one compact table, per floor: under each name a thin bar as long as the room's share of the
// largest room, split into fabric, windows and doors, and air. With fl: only that floor (the overview under Selectie).
function roomTableHtml(c, fl) {
  const all = fl ? c.per.filter(x => x.room.floorId === fl.id) : c.per,
    max = Math.max(1, ...all.map(x => (x.c.unheated ? 0 : x.c.total)));
  if (!all.length) return '';
  let h = `<div class="sec"><h3>${fl ? tt('Ruimtes op ') + esc(fl.name) : tt('Per ruimte')}</h3><div class="tablewrap"><table class="calc rtab"><thead><tr><th>${tt('Ruimte')}</th><th>θi</th><th>m²</th><th>W</th><th>W/m²</th></tr></thead><tbody>`;
  (fl ? [fl] : P.floors).forEach(f => {
    const per = all.filter(x => x.room.floorId === f.id);
    if (!per.length) return;
    if (!fl && P.floors.length > 1)
      h += `<tr class="fl"><td colspan="3">${esc(f.name)}</td><td>${per.some(x => !x.c.unheated) ? fmtW(per.reduce((a, x) => a + (x.c.unheated ? 0 : x.c.total), 0)) : ''}</td><td></td></tr>`;
    per.forEach(x => {
      const un = x.c.unheated;
      h += `<tr class="${x.c.missing ? 'miss' : ''}"><td><button class="crumb" data-act="selroom" data-r="${x.room.id}">${esc(x.room.name)}</button>${x.c.missing ? '<small>constructie ontbreekt</small>' : ''}${un || x.c.total <= 0 ? '' : `<div class="rbar" style="width:${fmt((x.c.total / max) * 100, 1).replace(',', '.')}%">${segHtml(x.c, false)}</div>`}</td><td>${nv(x.room.temp, 1)}</td><td>${fmt(x.c.Af, 1)}</td><td>${un ? '<span class="note">onverwarmd</span>' : fmtW(x.c.total)}</td><td>${!un && x.c.Af ? fmtW(x.c.total / x.c.Af) : ''}</td></tr>`;
    });
  });
  const heated = all.filter(x => !x.c.unheated),
    Af = heated.reduce((a, x) => a + x.c.Af, 0),
    tot = heated.reduce((a, x) => a + x.c.total, 0);
  return (
    h +
    (heated.length
      ? `<tr class="sum"><td>${fl ? tt('Totaal ') + esc(fl.name) : tt('Totaal')}</td><td></td><td>${fmt(Af, 1)}</td><td>${fmtW(tot)}</td><td>${Af ? fmtW(tot / Af) : ''}</td></tr>`
      : '') +
    `</tbody></table></div><p class="note">Klik op een ruimte voor de berekening per wand, raam en vloer. Het balkje toont het aandeel van schil, ramen en deuren, en lucht, naar verhouding van de grootste ruimte.</p></div>`
  );
}
// the total at the top: the heat loss now and, with ticked improvement measures, the loss after them
function totalHtml(c) {
  const save = c.total > 0 ? adviceSaving(c) : 0;
  return `${tt('Warmteverlies')} <b>${fmt(c.total / 1000, 2)} kW</b>${
    save > 0.5
      ? `<span class="tafter" title="${tt('Na de aangevinkte verbeteradviezen onder Resultaten')}">${tt('na isoleren')} <b>${fmt((c.total - save) / 1000, 2)} kW</b> (−${fmt((save / c.total) * 100, 0)}%)</span>`
      : ''
  }`;
}
function viewRes() {
  const c = calcAll();
  const tb = {
    lines: c.per.flatMap(x => x.c.lines),
    vent: c.per.reduce((a, x) => a + x.c.vent, 0),
    inf: c.per.reduce((a, x) => a + x.c.inf, 0)
  };
  let h = `<div class="sec"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">${tt('Resultaten')}</h2><button class="btn small" data-act="report">${tt('Rapport (PDF)')}</button></div><div class="kcard"><div class="kh"><span>${tt('Som van alle ruimtes')}</span><b>${fmt(c.total / 1000, 2)} kW</b></div>${segHtml(tb, true)}</div></div>
  ${sanityHtml(c)}
  ${checksHtml(c)}
  ${roomTableHtml(c)}
  ${coolSumHtml()}
  ${livingHtml()}
  ${adviceHtml(c)}
  <div class="sec"><p class="note">Het totaal per ruimte is wat de afgifte daar moet leveren; de som is een bovengrens voor de warmtepomp. Hoe de app rekent, staat in de <a href="handleiding/rekenmethode/" target="_blank" rel="noopener">handleiding</a>. Exporteren (ook als CSV) doe je onder <button class="crumb" data-act="gotab" data-tab="set">${tt('Project')}</button>.</p></div>`;
  return h;
}
function ventBalance() {
  const H = P.rooms.filter(r => r.heated !== false),
    sup = H.reduce((a, r) => a + r.sup, 0),
    ext = H.reduce((a, r) => a + r.ext, 0),
    auto = H.reduce((a, r) => a + autoSup(r), 0);
  return { sup, ext, auto, off: Math.max(sup, ext) > 0 ? Math.abs(sup - ext) / Math.max(sup, ext) : 0 };
}
function balanceHtml() {
  const S = P.settings,
    b = ventBalance();
  let h = `<div class="det">Toevoer ${fmtW(b.sup)} m³/h${b.auto > 0 ? ` + ${fmtW(b.auto)} m³/h ${autoVia() === 'rooster' ? 'via roosters' : 'automatisch'}` : ''} · afvoer ${fmtW(b.ext)} m³/h${S.ventSys === 'D' ? ` · toevoertemperatuur na WTW ${fmt(supplyTemp(), 1)} °C` : ''}</div>`;
  if (S.ventSys === 'D' && b.off > 0.1)
    h += `<div class="warnbox">Balansventilatie is niet in balans: toevoer en afvoer verschillen ${fmtW(b.off * 100)}%. Het verschil gaat in werkelijkheid via kieren naar binnen of buiten.</div>`;
  if (b.auto > 0)
    h += `<p class="note">Je hebt ${fmtW(b.auto)} m³/h minder toevoer ingevuld dan er wordt afgezogen. Bij natuurlijke toevoer komt alle afgezogen lucht van buiten, door welk rooster of welke kier ook. De app rekent dat verschil daarom als buitenlucht, ${autoVia() === 'rooster' ? 'verdeeld over de ramen met een ventilatierooster, naar de breedte van het raam' : 'verdeeld naar vloeroppervlak over de verwarmde ruimtes zonder afzuiging'}. Het totale warmteverlies klopt zo altijd. ${autoVia() === 'rooster' ? tt('Vul je bij een ruimte zelf de toevoer in, dan krijgt die ruimte niets extra.') : tt('Vink bij de ramen aan waar een ventilatierooster zit (klik in de tekening op de wand), of vul de toevoer per ruimte in; dat maakt de verdeling over de ruimtes nauwkeuriger.')}</p>`;
  return h;
}
// how much of the infiltration is left on top of the extract fans
function infOverlapHtml() {
  const o = infOverlap();
  if (!(o.un > 0.5) || !(o.inf > 0.5) || o.f > 0.999) return '';
  return `<div class="det">Met ${fmtW(o.un)} m³/h ${P.settings.ventSys === 'D' ? 'onbalans in de ventilatie' : 'afzuiging'}: √(${fmtW(o.un)}² + ${fmtW(o.inf)}²) − ${fmtW(o.un)} = ${fmtW(o.extra)} m³/h infiltratie erbovenop (${fmt(o.f * 100, 0)}%)</div>
    <p class="note">Een afzuigventilator zuigt een deel van zijn lucht door dezelfde kieren naar binnen als de infiltratie. Afzuiging en infiltratie tellen daarom niet zomaar op: de app combineert ze met de superpositieregel uit ASHRAE Fundamentals en rekent alleen het deel van de infiltratie dat er nog bovenop komt. Bij balansventilatie (D) tellen ze wel gewoon op.</p>`;
}
function ventSettingsHtml() {
  const S = P.settings,
    it = infTotal();
  return `<div class="sec"><h3>${tt('Systeem')}</h3>
    <label class="f" for="f-s-vs">${tt('Ventilatiesysteem')}<select class="in" id="f-s-vs" data-f="set.ventSys">${Object.entries(
      VENT_SYS
    )
      .map(([k, v]) => `<option value="${k}" ${S.ventSys === k ? 'selected' : ''}>${v}</option>`)
      .join('')}</select></label>
    <div class="fields">${S.ventSys === 'D' ? numField('f-s-eta', 'set.eta', tt('WTW-rendement η'), '0–1', S.eta, 3) : ''}${numField('f-s-tr', 'set.tRet', tt('Afvoer- en overstroomlucht'), '°C', S.tRet, 1)}</div>
    ${balanceHtml()}
    <p class="note">Per ruimte vul je inblaas (of toevoer via roosters) en afzuiging in m³/h in. Een ruimte met inblaas verliest warmte omdat de lucht kouder binnenkomt: bij WTW op ${fmt(supplyTemp(), 1)} °C, anders op de buitentemperatuur. Een ruimte met alleen afzuiging krijgt lucht uit de rest van het huis, op de temperatuur van de afvoerlucht; een warme badkamer verliest daardoor nog iets. Gebruik voor η het rendement uit de productspecificatie; in de praktijk ligt het vaak lager dan het opgegeven maximum.</p></div>
  <div class="sec"><h3>${tt('Infiltratie')}</h3>
    <label class="f" for="f-s-im">${tt('Methode')}<select class="in" id="f-s-im" data-f="set.infMode"><option value="qv10" ${S.infMode === 'qv10' ? 'selected' : ''}>Uit de luchtdoorlatendheid qv10</option><option value="n" ${S.infMode === 'n' ? 'selected' : ''}>Vast luchtwisselingsgetal n</option></select></label>
    ${
      S.infMode === 'qv10'
        ? `<div class="fields">${numField('f-s-qv10', 'set.qv10', 'qv10 (specifiek)', 'dm³/s·m²', S.qv10, 2)}${numField('f-s-finf', 'set.fInf', tt('Correctiefactor'), '–', S.fInf, 2)}</div>
    <div class="det">qi = 0,46 × ${nv(S.qv10, 2)} × ${fmt(it.Ag, 1)} m² × ${nv(S.fInf, 2)} = ${fmt(it.q / 3.6, 1)} dm³/s (${fmtW(it.q)} m³/h)</div>
    <p class="note">qv10 is de lekkage bij 10 Pa drukverschil, per m² vloeroppervlak. Bij gewone omstandigheden is het drukverschil kleiner; daarom rekent de norm met 0,46 × qv10 en correctiefactoren voor wind, gebouwtype en ventilatiesysteem. Die factoren staan in ISSO 51 en zijn niet openbaar; met 1 zit je aan de veilige kant. De infiltratie wordt over de ruimtes verdeeld naar hun oppervlak aan de buitenschil. Richtwaarden qv10: nieuwbouw na 2010 ca. 0,4–1,0, woning 1990–2010 ca. 1,0–1,5, ouder dan 1970 ca. 2–4. Wil je het zeker weten, laat dan een blowerdoortest doen: die meet de echte qv10 van je huis.</p>`
        : `<div class="fields">${numField('f-s-n', 'set.nInf', tt('Infiltratie n'), '1/h', S.nInf, 2)}</div>`
    }${infOverlapHtml()}</div>`;
}
// <option>s of all rooms (per floor) as a destination for air from room
// rooms that take part in the ventilation: the heated ones, plus an unheated room (crawl space, basement, storage)
// only when air is set to go in or out of it, so that it can still be seen and corrected
const ventRoom = r =>
  r.heated !== false ||
  r.sup > 0 ||
  r.ext > 0 ||
  !!r.flowTo ||
  P.rooms.some(x => x.flowTo === r.id) ||
  (P.transfers || []).some(t => t.from === r.id || t.to === r.id);
function flowOptions(room, selected) {
  return (
    `<option value="">${tt('— nergens heen —')}</option>` +
    P.floors
      .map(f => {
        const rs = P.rooms.filter(r => r.floorId === f.id && r !== room && (ventRoom(r) || r.id === selected));
        return rs.length
          ? `<optgroup label="${esc(f.name)}">${rs.map(r => `<option value="${r.id}" ${r.id === selected ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`
          : '';
      })
      .join('')
  );
}
function roomAirHtml(room) {
  const a = airBalance(room);
  const au = autoSup(room);
  const ins = [
    tt('toevoer {q}', { q: nv(room.sup, 0) }),
    ...(au > 0
      ? [
          autoVia() === 'rooster'
            ? tt('buitenlucht via roosters {q}', { q: nv(au, 0) })
            : tt('buitenlucht automatisch {q}', { q: nv(au, 0) })
        ]
      : []),
    ...a.tin.map(t => tt('uit {r} {q}', { r: esc(t.room.name), q: nv(t.q, 0) }))
  ];
  if (a.rest > 0) ins.push(tt('aanvulling {q}', { q: nv(a.rest, 0) }));
  const outs = [
    tt('afzuiging {q}', { q: nv(room.ext, 0) }),
    ...a.tout.map(t => tt('naar {r} {q}', { r: esc(t.room.name), q: nv(t.q, 0) }))
  ];
  return `<label class="f" for="f-room-flow">${tt('Lucht stroomt over naar')}<select class="in" id="f-room-flow" data-f="room.flowTo">${flowOptions(room, room.flowTo)}</select></label>
  <div class="det">${tt('Lucht in')}: ${ins.join(' + ')} = ${nv(a.inn + a.rest, 0)} m³/h<br>${tt('Lucht uit')}: ${outs.join(' + ')} = ${nv(a.out, 0)} m³/h</div>
  ${
    a.surplus - au > 1
      ? `<div class="warnbox">Er komt ${nv(a.surplus, 0)} m³/h meer binnen dan er weggaat (in: ${ins.join(' + ')}; uit: ${outs.join(' + ')}). ${
          room.flowTo
            ? tt('Controleer de handmatige overstroom onder Ventilatie.')
            : `Kies hierboven bij <i>Lucht stroomt over naar</i> waar de rest heen gaat${a.tout.length ? '. Dat werkt samen met de handmatige overstroom: die ruimte krijgt automatisch wat er overblijft' : ''}.`
        }</div>`
      : ''
  }
  ${a.rest > 1 && (a.tin.length || room.sup > 0) ? `<div class="warnbox">Er gaat ${nv(a.rest, 0)} m³/h meer weg dan er binnenkomt. De app rekent het verschil als lucht uit de woning op ${nv(P.settings.tRet, 1)} °C.</div>` : ''}`;
}
function transferRow(t) {
  const opts = sel =>
    P.floors
      .map(f => {
        const rs = P.rooms.filter(r => r.floorId === f.id && (ventRoom(r) || r.id === sel));
        return rs.length
          ? `<optgroup label="${esc(f.name)}">${rs.map(r => `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`
          : '';
      })
      .join('');
  return `<div class="matrow" style="flex-wrap:nowrap"><select class="in" style="flex:1 1 0;min-width:0" id="f-tr-${t.id}-f" data-f="tr.${t.id}.from" aria-label="${tt('Van ruimte')}">${opts(t.from)}</select><span class="note">→</span>
    <select class="in" style="flex:1 1 0;min-width:0" id="f-tr-${t.id}-t" data-f="tr.${t.id}.to" aria-label="${tt('Naar ruimte')}">${opts(t.to)}</select>
    <span class="mmwrap"><input class="in num" style="width:52px" id="f-tr-${t.id}-q" data-f="tr.${t.id}.q" inputmode="decimal" value="${nv(t.q, 0)}" aria-label="${tt('Debiet in m³/h')}">m³/h</span>
    <button class="xbtn" data-act="deltr" data-t="${t.id}" aria-label="${tt('Overstroom verwijderen')}">✕</button></div>`;
}
function viewVent() {
  const S = P.settings;
  let h = `<div class="sec"><h2>${tt('Ventilatie')}</h2><p class="note">Kies het ventilatiesysteem en vul per ruimte de luchthoeveelheden in. Dat kan hieronder in één overzicht, of per ruimte onder Selectie.</p></div>
  ${ventSettingsHtml()}
  <div class="sec"><h3>${tt('Debieten per ruimte')}</h3><div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Ruimte')}</th><th>θi</th><th>${S.ventSys === 'D' ? tt('Inblaas') : tt('Toevoer')} m³/h</th><th>${tt('Afzuig m³/h')}</th><th>${tt('Stroomt naar')}</th><th>${tt('Over&shy;stroom in/uit')}</th><th>Φ W</th></tr></thead><tbody>`;
  P.floors.forEach(f => {
    const rs = P.rooms.filter(r => r.floorId === f.id && ventRoom(r));
    if (!rs.length) return;
    if (P.floors.length > 1)
      h += `<tr><td colspan="7" style="font-family:var(--font-body);font-weight:600;padding-top:10px">${esc(f.name)}</td></tr>`;
    rs.forEach(r => {
      const c = calcRoom(r),
        a = c.air;
      const st =
        a.surplus - autoSup(r) > 1
          ? `<small style="color:var(--warn)">${nv(a.surplus, 0)} m³/h blijft over (in ${nv(supOf(r) + a.qin, 0)}, uit ${nv(r.ext + a.qout, 0)}): kies <i>Stroomt naar</i></small>`
          : a.rest > 1
            ? `<small>${nv(a.rest, 0)} m³/h aanvulling uit woning</small>`
            : '';
      h += `<tr><td><button class="crumb" data-act="selroom" data-r="${r.id}">${esc(r.name)}</button>${st}</td><td>${nv(r.temp, 1)}</td>
      <td><input class="in num" style="width:56px" id="f-vr-${r.id}-s" data-f="vr.${r.id}.sup" inputmode="decimal" value="${nv(r.sup, 0)}" aria-label="${S.ventSys === 'D' ? tt('Inblaas') : tt('Toevoer')} ${esc(r.name)}">${autoSup(r) > 0 ? `<small>+ ${nv(autoSup(r), 0)} ${autoVia() === 'rooster' ? 'via roosters' : 'automatisch'}</small>` : ''}</td>
      <td><input class="in num" style="width:56px" id="f-vr-${r.id}-e" data-f="vr.${r.id}.ext" inputmode="decimal" value="${nv(r.ext, 0)}" aria-label="Afzuiging ${esc(r.name)}"></td><td><select class="in" style="min-width:90px" id="f-vr-${r.id}-to" data-f="vr.${r.id}.flowTo" aria-label="Lucht van ${esc(r.name)} stroomt naar">${flowOptions(r, r.flowTo)}</select></td><td style="white-space:nowrap">${nv(a.qin, 0)}/${nv(a.qout, 0)}</td><td id="vphi-${r.id}">${fmtW(c.vent)}</td></tr>`;
    });
  });
  h += `</tbody></table></div></div>
  <div class="sec"><p class="note">Bij <i>Stroomt naar</i> kies je per ruimte waar de lucht heen gaat, via een spleet onder de deur, een overstroomrooster of een open verbinding (bijvoorbeeld slaapkamer → overloop → badkamer). Hoeveel het is, rekent de app zelf uit: wat er na de afzuiging in die ruimte overblijft, plus wat er uit andere ruimtes binnenkomt. De ontvangende ruimte rekent met de temperatuur van de ruimte waar de lucht vandaan komt. De pijlen in de tekening laten de luchtstromen zien.</p></div>
  <div class="sec"><h3>${tt('Handmatige overstroom (geavanceerd)')}</h3><p class="note">Voor een vaste aftakking, bijvoorbeeld als lucht uit de hal naar twee ruimtes gaat: vul hier de vaste hoeveelheid in (hal → toilet 20 m³/h) en kies bij <i>Stroomt naar</i> de ruimte die de rest krijgt (hal → woonkamer). Die krijgt dan automatisch wat er overblijft. Gaat er uit een ruimte meer lucht weg dan er binnenkomt, dan rekent de app het verschil als lucht uit de woning op ${nv(S.tRet, 1)} °C.</p>
  ${(P.transfers || []).map(transferRow).join('') || '<p class="note">Geen handmatige overstroom.</p>'}
  <div class="row"><button class="btn small" data-act="addtr" ${P.rooms.length < 2 ? 'disabled' : ''}>+ Handmatige overstroom</button></div></div>`;
  return h;
}
function viewSet() {
  const S = P.settings;
  const list = Object.values(all).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return `<div class="sec"><h2>${tt('Project')}</h2><label class="f" for="f-proj-name">${tt('Projectnaam')}<input class="in" id="f-proj-name" data-f="proj.name" value="${esc(P.name)}"></label></div>
  <div class="sec"><h3>${tt('Verdiepingen')}</h3><p class="note">Van onder naar boven. Boven de tekening kies je welke verdieping lichtgrijs als ondergrond staat; standaard is dat de verdieping eronder.</p>
    ${P.floors
      .map((f, i) => {
        const n = P.rooms.filter(r => r.floorId === f.id).length;
        return `<div class="row"><div class="lmove"><button data-act="floormove" data-f="${f.id}" data-dir="1" aria-label="${tt('Hoger')}" ${i === P.floors.length - 1 ? 'disabled' : ''}>▲</button><button data-act="floormove" data-f="${f.id}" data-dir="-1" aria-label="${tt('Lager')}" ${i === 0 ? 'disabled' : ''}>▼</button></div>
      <input class="in grow" id="f-fl-${f.id}" data-f="fl.${f.id}.name" value="${esc(f.name)}" aria-label="${tt('Naam verdieping')}"><span class="note">${n} ruimte${n === 1 ? '' : 's'}</span>
      <button class="xbtn" data-act="delfloor" data-f="${f.id}" ${P.floors.length < 2 ? 'disabled title="Er moet minstens één verdieping blijven"' : `title="${esc(f.name)} verwijderen${n ? ' met ' + n + (n === 1 ? ' ruimte' : ' ruimtes') : ''} (ongedaan maken kan)"`} aria-label="Verwijder ${esc(f.name)}">✕</button></div>`;
      })
      .reverse()
      .join('')}
    <div class="row"><button class="btn small" data-act="addfloor">${tt('+ Verdieping')}</button>${P.floors[0] && P.floors[0].below ? '' : '<button class="btn small" data-act="addbelow" data-k="kruip">+ Kruipruimte</button><button class="btn small" data-act="addbelow" data-k="kelder">+ Kelder</button>'}</div>
    <p class="note">Een kruipruimte of kelder komt onder de laagste verdieping. Ruimtes daar zijn onverwarmd: ze tellen niet mee in het warmteverlies, maar de vloer erboven rekent met hun temperatuur. Je kunt er ook leidingen, de warmtepomp of een boilervat tekenen.</p></div>
  ${bgPanelHtml()}
  <div class="sec"><h3>${tt('Rekenwaarden')}</h3><div class="fields">
    ${numField('f-s-te', 'set.te', tt('Buitentemperatuur θe'), '°C', S.te, 1)}${numField('f-s-tg', 'set.tGround', tt('Grond / kruipruimte'), '°C', S.tGround, 1)}
    ${numField('f-s-tu', 'set.tUnheated', tt('Onverwarmde ruimte'), '°C', S.tUnheated, 1)}${numField('f-s-tn', 'set.tNeighbour', tt('Buurwoning'), '°C', S.tNeighbour, 1)}
    ${numField('f-s-du', 'set.dU', tt('Koudebrugtoeslag ΔU'), 'W/m²K', S.dU, 3)}${numField('f-s-h', 'set.height', tt('Standaard hoogte'), 'm', S.height, 2)}</div>
    <p class="note">ΔU geldt voor delen die aan buiten, grond of een onverwarmde ruimte grenzen. Ventilatiesysteem, WTW en infiltratie stel je in onder <button class="crumb" data-act="gotab" data-tab="vent">${tt('Ventilatie')}</button>.</p></div>
  <div class="sec"><h3>${tt('Ligging en koelen')}</h3><div class="fields">${numField('f-s-north', 'set.north', tt('Noorden'), '° met de klok mee vanaf boven', S.north, 0)}</div>
    <p class="note">De noordpijl staat linksonder in de tekening. Staat het noorden niet recht naar boven, vul dan in hoeveel graden het met de klok mee gedraaid is (bijvoorbeeld van een kaart of het kadaster). De app gebruikt dit voor de zon op de ramen bij de koellast.</p>
    ${coolSwitchHtml('f-s-cool2')}${S.coolOn ? `<p class="note">De zomerdag, de koellast en de warmtepomp bij koelen staan onder <button class="crumb" data-act="gotab" data-tab="cool">${tt('Koelen')}</button>.</p>` : ''}</div>
  <div class="sec"><h3>${tt('Vloeren en plafonds')}</h3><p class="note">Met <i>Automatisch</i> leidt de app uit de tekening af welke ruimtes onder een vloer en boven een plafond liggen.</p>
    <div class="row"><button class="btn small" data-act="autoall">${tt('Alle vloeren en plafonds op automatisch')}</button></div></div>
  <div class="sec"><h3>${tt('Tekenen')}</h3><div class="fields">${numField('f-s-snap', 'set.snap', tt('Snapraster'), 'm', S.snap, 3)}${numField('f-s-mw', 'set.maxWall', tt('Max. wanddikte aangrenzing'), 'm', S.maxWall, 2)}</div>
    <p class="note">Teken ruimtes hart-op-hart (wanden vallen samen) of op binnenmaat. Twee evenwijdige wanden binnen de maximale wanddikte gelden als gedeelde wand.</p></div>
  <div class="sec"><h3>${tt('Projecten')}</h3>${list.map(p => `<button class="linkrow" data-act="openproj" data-p="${p.id}"><span>${esc(p.name)}${p.id === P.id ? ' <span class="note">· geopend</span>' : ''}</span><span class="note">${p.rooms.length} ruimte${p.rooms.length === 1 ? '' : 's'}</span></button>`).join('')}
    <div class="row"><button class="btn small" data-act="newproj">${tt('+ Leeg project')}</button><button class="btn small" data-act="dupproj">${tt('Kopie maken')}</button><button class="btn small" data-act="import">${tt('Importeren (.json)')}</button><button class="btn small" data-act="export">${tt('Exporteren (.json)')}</button></div>
    <div class="row"><button class="btn small" data-act="csv">${tt('Warmteverlies als CSV')}</button><button class="btn small" data-act="export-hljs">${tt('Exporteren naar heatlossjs')}</button></div>
    <p class="note">Het heatlossjs-bestand open je in <a href="https://github.com/trystanLea/heatlossjs" target="_blank" rel="noopener">heatlossjs</a> met Open. Daar kun je radiatoren, vloerverwarming en de warmtepomp doorrekenen. De tekening zit in het bestand: importeer je het hier weer, dan komt alles terug en worden in heatlossjs gewijzigde temperaturen en U-waarden overgenomen. Een heatlossjs-bestand zonder tekening levert alleen de constructietypen op.</p>
    <div class="row">${confirmDel ? `<span class="note">“${esc(P.name)}” definitief verwijderen?</span><button class="btn small danger" data-act="delproj-yes">${tt('Ja, verwijderen')}</button><button class="btn small" data-act="delproj-no">${tt('Annuleren')}</button>` : `<button class="btn small danger" data-act="delproj" ${list.length < 2 ? 'disabled title="Er moet minstens één project blijven"' : ''}>Project verwijderen</button>`}</div>
    <p class="note" id="store-note">${storeNote()}</p></div>
  ${shareHtml()}
  ${
    GOATCOUNTER_CODE
      ? `<div class="sec"><h3>${tt('Statistiek')}</h3><label class="chk"><input type="checkbox" id="f-stats" data-f="stats.on" ${statsOptOut() ? '' : 'checked'}> ${tt('Anoniem meetellen in de bezoekersstatistiek')}</label>
    <p class="note">De app telt anoniem hoe vaak hij wordt bezocht en welke functies (zoals het rapport of exporteren) worden gebruikt, met <a href="https://www.goatcounter.com" target="_blank" rel="noopener">GoatCounter</a>: zonder cookies en zonder persoonsgegevens. Je projecten en tekeningen blijven altijd in je eigen browser en worden nooit verstuurd. Met "Do Not Track" in je browser wordt er ook niets geteld.</p></div>`
      : ''
  }`;
}
// a ⚠ on the tab Resultaten when there are warnings or points to check, which are only shown there
function resBadge() {
  const b = document.querySelector('[data-tab="res"]');
  if (!b) return;
  let n = 0;
  try {
    const c = calcAll();
    n = (sanityHtml(c) ? 1 : 0) + inputChecks(c).length;
  } catch (_) {
    n = 0;
  }
  b.classList.toggle('warn', n > 0);
  b.title = n ? tt('Er staan aandachtspunten onder Resultaten') : '';
}
// long explanations in the panel: the first sentence stays, the rest goes behind "Meer uitleg" (the report and the
// manual keep the whole text). Warnings and the explanation boxes behind an (i) are left alone.
const FOLD_NOTE = 300;
function foldNotes(root) {
  root.querySelectorAll('p.note').forEach(p => {
    if (p.textContent.length < FOLD_NOTE || p.style.color || p.closest('details, .itxt, .warnbox')) return;
    // the first ". " in a text node directly in the paragraph ends the first sentence
    let cut = null;
    for (const n of p.childNodes) {
      if (n.nodeType !== 3) continue;
      const i = n.textContent.search(/[.:] (?=[A-Z0-9À-Ý(])/);
      if (i >= 0 && p.textContent.indexOf(n.textContent) < 220) {
        cut = { n, i: i + 1 };
        break;
      }
    }
    if (!cut) return;
    const rest = cut.n.splitText(cut.i),
      id = 'n:' + p.textContent.slice(0, 40),
      d = document.createElement('details'),
      body = document.createElement('p');
    d.className = 'fold inl';
    d.dataset.fold = id;
    if (OPEN_FOLDS.has(id)) d.open = true;
    d.innerHTML = `<summary>${tt('Meer uitleg')}</summary>`;
    body.className = 'note';
    let x = rest;
    while (x) {
      const nx = x.nextSibling;
      body.appendChild(x);
      x = nx;
    }
    d.appendChild(body);
    p.after(d);
  });
}
let conFocus = null;
let panelKey = '';
function renderPanel() {
  // older links and buttons: Installatie and Warmtepomp are now Verwarmen; Koelen only exists with the switch on
  if (tab === 'inst' || tab === 'wp' || (tab === 'cool' && !P.settings.coolOn)) tab = 'heat';
  const ct = document.querySelector('[data-tab="cool"]');
  if (ct) ct.hidden = !P.settings.coolOn;
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  resBadge();
  // keep the scroll position while editing the same thing; start at the top when something else is shown
  const key = tab + '|' + (tab === 'sel' && sel ? [sel.t, sel.r, sel.w, sel.s, sel.e, sel.i].join(':') : '');
  const st = key === panelKey ? pbody.scrollTop : 0,
    hl = pbody.querySelector('.hplist'),
    hst = key === panelKey && hl ? hl.scrollTop : null; // the heat pump list scrolls on its own
  panelKey = key;
  let h = '';
  if (tab === 'sel' && sel && sel.t === 'pipe' && (validateSel(), sel)) {
    h = viewPipe(P.pipes.find(x => x.id === sel.p));
  } else if (tab === 'sel' && sel && sel.t === 'riser' && (validateSel(), sel)) {
    h = viewRiser(P.risers.find(x => x.id === sel.q));
  } else if (tab === 'sel' && sel && sel.t === 'hp' && (validateSel(), sel)) {
    h = viewHp();
  } else if (tab === 'sel') {
    validateSel();
    const room = sel && getRoom(sel.r);
    if (!room) h = viewNone();
    else if (sel.t === 'seg') h = viewSeg(room, sel.w, sel.s);
    else if (sel.t === 'em' && selEm()) h = viewEm(room, selEm());
    else h = viewRoom(room);
  } else if (tab === 'con') h = viewCon(conFocus);
  else if (tab === 'vent') h = viewVent();
  else if (tab === 'heat') h = viewHeat();
  else if (tab === 'cool') h = viewCool();
  else if (tab === 'kost') h = viewCost();
  else if (tab === 'res') h = viewRes();
  else h = viewSet();
  pbody.innerHTML = h;
  foldNotes(pbody);
  pbody.scrollTop = st;
  const hl2 = pbody.querySelector('.hplist');
  if (hl2) {
    const cur = hl2.querySelector('.hprow.cur');
    if (hst != null) hl2.scrollTop = hst;
    else if (cur) hl2.scrollTop = Math.max(0, cur.offsetTop - 6);
  }
  bindHpChart();
  if (tab === 'con' && conFocus) {
    const el = $('card-' + conFocus);
    if (el) el.scrollIntoView({ block: 'nearest' });
    conFocus = null;
  }
}
function renderHeader() {
  const c = calcAll();
  $('total').innerHTML = totalHtml(c);
  const sel_ = $('proj-sel');
  const list = Object.values(all).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  sel_.innerHTML = list
    .map(p => `<option value="${p.id}" ${p.id === P.id ? 'selected' : ''}>${esc(p.name)}</option>`)
    .join('')
    .concat(
      `<option disabled>──────────</option><option value="act:newproj">${tt('+ Leeg project')}</option><option value="act:import">${tt('Importeren (.json)…')}</option>`
    );
  updateUndoBtns();
}
function renderAll() {
  renderCanvas();
  renderFloorbar();
  renderPanel();
  renderHeader();
}
let panelTimer = null;
function schedulePanel() {
  clearTimeout(panelTimer);
  panelTimer = setTimeout(() => {
    const a = document.activeElement;
    const id = a && pbody.contains(a) ? a.id : null;
    renderPanel();
    renderHeader();
    if (id) {
      const el = $(id);
      if (el) {
        el.focus({ preventScroll: true });
      }
    }
  }, 0);
}
function liveUpdate() {
  if (tab === 'vent')
    P.rooms.forEach(r => {
      const el = $('vphi-' + r.id);
      if (el) el.textContent = fmtW(calcRoom(r).vent);
    });
  if (tab === 'con' && conOpen) {
    const c = conById(conOpen);
    if (c && c.mode === 'lagen') {
      const { r, rA, rows } = layerView(c);
      const el = $('lsum-' + c.id);
      if (el) el.innerHTML = layerSummary(c, r, rA);
      c.layers.forEach((l, i) => {
        const s = $('rd-' + l.id);
        if (s) s.textContent = layerRd(rows[i]);
      });
      const v = document.querySelector(`#card-${c.id} .consum .val`);
      if (v) v.textContent = `Rc ${fmt(r.Rc, 2)} · U ${nv(c.U, 3)}${rA ? ' → ' + nv(measU(c), 2) : ''}`;
    }
  }
  const out = $('calc-out');
  if (out && tab === 'sel' && sel) {
    const room = getRoom(sel.r);
    if (room && sel.t !== 'seg') out.innerHTML = roomCalcHtml(room);
  }
  const c = calcAll();
  $('total').innerHTML = totalHtml(c);
}

function selRoom() {
  return sel && getRoom(sel.r);
}
function selSeg() {
  const r = selRoom();
  return r && sel.t === 'seg' && r.walls[sel.w] ? r.walls[sel.w].segs[sel.s] : null;
}
// Fields in the panel (data-f="room.name", "em.p", …): one function per first part of the name. It changes the project
// and returns true when something changed (then applyField saves and redraws); false leaves everything as it was.
const FIELDS = {
  crawl({ parts, v, el, room }) {
    if (!room) return false;
    const k = parts[1],
      c = crawlOf(room);
    if (k === 'auto') c.auto = el.checked;
    else if (k === 'soil' && CRAWL_SOIL[v]) c.soil = v;
    else if (k === 'cover' && CRAWL_COVER[v]) c.cover = v;
    else if (k === 'vent' && CRAWL_VENT[v]) c.vent = v;
    else if (k === 'coverD') {
      const n = num(v);
      if (n == null || n < 0 || n > 1000) return false;
      c.coverD = n;
    } else return false;
    room.crawl = c;
    return true;
  },
  room({ f, parts, v, el, room }) {
    let changed = false;
    if (!room) return false;
    const k = parts[1];
    if (k === 'kind') {
      room.kind = ['trap', 'vide'].includes(v) ? v : 'normaal';
      if (room.kind !== 'normaal' && !spans(room)) {
        const nf = P.floors[floorIdx(room.floorId) + 1];
        if (nf) {
          room.spanTo = nf.id;
          room.height = r3(room.height * 2);
        }
      }
      if (clipAbove(room)) {
        toast(tt('De vide is uitgeknipt uit de ruimtes op de verdieping(en) erboven.'));
        renderAll();
      }
      return true;
    }
    if (k === 'spanTo') {
      const was = spans(room);
      room.spanTo = v || null;
      if (!spans(room)) room.spanTo = null;
      else if (!was) {
        const l = levelsOf(room);
        room.height = r3(room.height * (l[1] - l[0] + 1));
      }
      if (clipAbove(room)) {
        toast(tt('De vide is uitgeknipt uit de ruimtes op de verdieping(en) erboven.'));
        renderAll();
      }
      return true;
    }
    if (k === 'stair') {
      const st = (room.stair = stairOf(room)),
        f2 = parts[2];
      if (f2 === 'shape') {
        if (!STAIR_SHAPES[v]) return false;
        st.shape = v;
      } else if (f2 === 'side') st.side = v === 'b' ? 'b' : 'a';
      else if (f2 === 'edge') st.edge = Math.max(0, Math.min(room.pts.length - 1, parseInt(v, 10) || 0));
      else if (f2 === 'w') {
        const n = num(v);
        if (n == null || n < 0.5 || n > 3) return false;
        st.w = n;
      }
      return true;
    }
    if (k === 'name') {
      room.name = v;
      changed = true;
    } else if (k === 'floorId') {
      if (!P.floors.some(f => f.id === v) || v === room.floorId) return false;
      room.floorId = v;
      if (room.spanTo && floorIdx(room.spanTo) <= floorIdx(v)) room.spanTo = null;
      setFloor(v, true);
      markDirty();
      renderAll();
      toast(`${room.name} staat nu op ${P.floors[floorIdx(v)].name}.`, true);
      return false;
    } else if (k === 'heated') {
      room.heated = el.checked;
      changed = true;
    } else if (k === 'go') {
      room.go = el.checked;
      changed = true;
    } else if (k === 'roofFrom') {
      room.roofFrom = v && getRoom(v) && v !== room.id ? v : '';
      changed = true;
    } else if (k === 'flowTo') {
      room.flowTo = v && getRoom(v) && v !== room.id ? v : '';
      changed = true;
    } else {
      const n = num(v);
      if (n == null) return false;
      if (k === 'height' && n <= 0) return false;
      if ((k === 'sup' || k === 'ext') && n < 0) return false;
      room[k] = n;
      changed = true;
    }
    return changed;

    return changed;
  },
  ri({ parts, v, room }) {
    const it = room && (room.roof.items || []).find(x => x.id === parts[1]);
    if (!it) return false;
    const k = parts[2];
    if (k === 'name' || k === 'cid' || k === 'cidW' || k === 'cidR' || k === 'wincid') it[k] = v;
    else if (k === 'slope') it.slope = parseInt(v, 10) || 0;
    else if (k === 'shade') {
      if (v && !SHADES[v]) return false;
      if (v) it.shade = v;
      else delete it.shade;
    } else {
      const n = num(v);
      if (n == null || n < 0 || n > 100) return false;
      if ((k === 'w' || k === 'h' || k === 'hf') && (n <= 0 || n > 30)) return false;
      it[k] = n;
    }
    return true;

    return false;
  },
  hp({ f, parts, v }) {
    if (!P.hpPos || parts[1] !== 'floorId' || !P.floors.some(f => f.id === v)) return false;
    P.hpPos = { ...P.hpPos, floorId: v };
    setFloor(v, true);
    markDirty();
    renderAll();
    toast(`De warmtepomp staat nu op ${P.floors[floorIdx(v)].name}.`, true);
    return false;

    return false;
  },
  pipe({ f, parts, v, el }) {
    const pp = sel && sel.t === 'pipe' && P.pipes.find(x => x.id === sel.p);
    if (!pp) return false;
    const k = parts[1];
    if (k === 'floorId') {
      // to another floor: the drawing follows, so the pipe stays selected
      if (!P.floors.some(f => f.id === v) || v === pp.floorId) return false;
      pp.floorId = v;
      setFloor(v, true);
      markDirty();
      renderAll();
      toast(`${pp.name} staat nu op ${P.floors[floorIdx(v)].name}.`, true);
      return false;
    }
    if (k === 'name') pp.name = v;
    else if (k === 'hidden') {
      if (el.checked) pp.hidden = true;
      else delete pp.hidden;
    } else if (k === 'mat') {
      if (!PIPES[v]) return false;
      pp.mat = v;
      if (!PIPES[v].d[pp.dn]) pp.dn = v === 'pex' ? '26' : '22';
    } else if (k === 'dn') {
      if (!PIPES[pp.mat].d[v]) return false;
      pp.dn = v;
    } else if (k === 'extra') {
      const n = num(v);
      if (n == null || n < 0) return false;
      pp.extra = n;
    } else if (k === 'at') {
      delete pp.at;
      delete pp.z;
      if (v === 'plafond' || v === 'invloer' || v === 'inplafond') pp.at = v;
      if (v === 'invloer' || v === 'inplafond')
        pp.hidden = true; // cast in: flow noise not audible
      else if (v === 'hoogte') {
        pp.at = 'hoogte';
        pp.z = r3(pipeZ({ ...pp, at: 'plafond' }) / 2);
      }
      markDirty();
      renderAll();
      return false;
    } else if (k === 'z') {
      const n = num(v);
      if (n == null || n < 0 || n > 20) return false;
      pp.z = n;
    }
    lastPipeSpec = { mat: pp.mat, dn: pp.dn };
    return true;

    return false;
  },
  riser({ parts, v, el }) {
    const rs = sel && sel.t === 'riser' && (P.risers || []).find(x => x.id === sel.q);
    if (!rs) return false;
    const k = parts[1];
    if (k === 'from' || k === 'to') {
      // the other end stays; a riser always spans at least two floors
      const i = floorIdx(v),
        o = floorIdx(k === 'from' ? rs.to : rs.from);
      if (i < 0 || i === o) {
        toast(tt('Een stijgleiding loopt over minstens twee verdiepingen.'));
        renderPanel();
        return false;
      }
      const ids = [P.floors[Math.min(i, o)].id, P.floors[Math.max(i, o)].id];
      rs.from = ids[0];
      rs.to = ids[1];
      if (floorIdx(curFloor) < Math.min(i, o) || floorIdx(curFloor) > Math.max(i, o)) setFloor(v, true);
      markDirty();
      renderAll();
      return false;
    }
    if (k === 'name') rs.name = v;
    else if (k === 'hidden') {
      if (el.checked) rs.hidden = true;
      else delete rs.hidden;
    } else if (k === 'mat') {
      if (!PIPES[v]) return false;
      rs.mat = v;
      if (!PIPES[v].d[rs.dn]) rs.dn = v === 'pex' ? '26' : '22';
    } else if (k === 'dn') {
      if (!PIPES[rs.mat].d[v]) return false;
      rs.dn = v;
    }
    return true;

    return false;
  },
  seg({ parts, v, final, room }) {
    const sg = selSeg();
    if (!sg) return false;
    const wasOpen = sg.adj === 'open';
    if (parts[1] === 'adjT') {
      const n = num(v);
      if (n == null) return false;
      sg.adjT = n;
    } else sg[parts[1]] = v;
    if (parts[1] === 'adj' && (v === 'open' || wasOpen)) {
      // an open connection is the same on both sides
      sg.adj = 'open';
      const ps = isolatePartners(room, sel.w, sel.s);
      sg.adj = v;
      // only on the same floor: a vide running through several floors is open or closed per floor, decided by the room
      // next to it there (the landing upstairs can be open while the hall below has a wall)
      ps.filter(p => p.o.floorId === room.floorId).forEach(p => {
        const x = p.o.walls[p.k].segs[p.jj];
        if (v === 'open') x.adj = 'open';
        else if (x.adj === 'open') x.adj = 'auto';
      });
    }
    if (parts[1] === 'cid' && final)
      isolatePartners(room, sel.w, sel.s).forEach(p => (p.o.walls[p.k].segs[p.jj].cid = v));
    return true;

    return false;
  },
  cut({ parts, v, final, room }) {
    if (!final) return false;
    const r = room;
    const w = r.walls[sel.w];
    const ci = +parts[1];
    let n = num(v);
    if (n == null) return false;
    const L = edge(r, sel.w).L;
    const lo = (ci > 0 ? w.cuts[ci - 1] : 0) + 0.02,
      hi = (ci < w.cuts.length - 1 ? w.cuts[ci + 1] : L) - 0.02;
    n = Math.max(lo, Math.min(hi, n));
    w.cuts[ci] = r3(n);
    return true;

    return false;
  },
  op({ parts, v, el, final, room }) {
    const sg = selSeg();
    const o = sg && sg.openings.find(o => o.id === parts[1]);
    if (!o) return false;
    const k = parts[2];
    if (k === 'name' || k === 'cid') o[k] = v;
    else if (k === 'shade') {
      if (v && !SHADES[v]) return false;
      if (v) o.shade = v;
      else delete o.shade;
      return true;
    } else if (k === 'vr') {
      if (el.checked) o.vr = true;
      else delete o.vr;
      return true;
    } else {
      const n = num(v);
      if (n == null || n < 0) return false;
      o[k] = n;
    }
    if (k === 'at') {
      if (!final) return false;
      const b = bounds(room, sel.w);
      freezeOpenings(room, sel.w, sel.s);
      o.at = r3(Math.max(b[sel.s], Math.min(b[sel.s + 1] - Math.min(o.w, b[sel.s + 1] - b[sel.s]), o.at)));
      syncLinkedAt(o, room, sel.w);
      return true;
    }
    linkedOpenings(o.lk, x => {
      x[k] = o[k];
    });
    if (k === 'w') syncLinkedAt(o, room, sel.w);
    return true;

    return false;
  },
  roof({ f, parts, v, el, final, room }) {
    let changed = false;
    if (!room) return false;
    const r = room.roof,
      k = parts[1];
    if (k === 'pitch' || k === 'knee' || k === 'kneeH') {
      const n = num(v);
      if (n == null || n < 0) return false;
      if (k === 'pitch' && (n < 1 || n > 80)) return false;
      if (k === 'kneeH' && (n < 0.2 || n > 3)) return false;
      r[k] = n;
      return true;
    }
    if (k === 'edge') {
      r.edge = Math.max(0, Math.min(room.pts.length - 1, parseInt(v, 10) || 0));
      return true;
    }
    if (k === 'type') {
      if (r.type === 'plat' && v !== 'plat') r.flat = false;
      r.type = v;
      return true;
    } // a new sloped roof starts open to the ridge
    if (k === 'low') {
      r[k] = v;
      return true;
    }
    if (k === 'flat') {
      r.flat = el.checked;
      return true;
    }
    if (k === 'kneeOn') {
      r.kneeOn = el.checked;
      return true;
    }

    // the rest works the same as floor
    return FIELDS['floor']({ f, parts, v, el, final, room });
  },
  floor({ parts, v, room }) {
    if (!room) return false;
    const s = room[parts[0]];
    if (parts[1] === 't') {
      const n = num(v);
      if (n == null) return false;
      s.t = n;
    } else s[parts[1]] = v;
    return true;

    return false;
  },
  con({ parts, v, el }) {
    const c = conById(parts[1]);
    if (!c) return false;
    const k = parts[2];
    if (k === 'name' || k === 'kind' || k === 'color') c[k] = v;
    else if (k === 'inner') c.inner = el.checked;
    else if (k === 'mode') c.mode = v === 'lagen' ? 'lagen' : 'U';
    else if (k === 'U') {
      if (c.mode === 'lagen') return false;
      const n = num(v);
      if (n == null || n <= 0) return false;
      c.U = n;
    } else if (k === 'preset') {
      const [g, i] = String(v).split('.'),
        x = (OPENING_U[g] || [])[+i];
      if (!x || c.mode !== 'U') return false;
      c.U = +x.U;
      // a new construction, or one still named after a typical value, takes the name of the choice
      if (/^Nieuwe /.test(c.name) || [...OPENING_U.deuren, ...OPENING_U.ramen].some(y => y.naam === c.name))
        c.name = x.naam;
    } else if (k === 'g') {
      const n = num(v);
      if (n == null) delete c.g;
      else if (n >= 0 && n <= 1) c.g = n;
      else return false;
      return true;
    } else if (k === 'Una') {
      const n = num(v);
      if (n == null) delete c.Una;
      else if (n > 0) {
        if (!c.Una) P.advSel[c.id] = true;
        c.Una = n;
      } else return false;
    } else if (k === 'Rc') {
      if (c.mode === 'lagen') return false;
      const n = num(v);
      if (n == null || n < 0) return false;
      c.U = Math.round(10000 / (RS[c.kind][0] + n + rseOf(c))) / 10000;
    }
    syncU(c);
    return true;

    return false;
  },
  lay({ parts, v, el }) {
    const c = conById(parts[1]);
    const l = c && c.layers.find(x => x.id === parts[2]);
    if (!l) return false;
    const k = parts[3];
    if (k === 'on') {
      if (el.checked) delete l.off;
      else l.off = true;
    } else if (k === 'meas') {
      if (v === 'new' || v === 'gone') {
        l.meas = v;
        P.advSel[c.id] = true; // a measure you enter yourself is meant to be counted
      } else delete l.meas;
    } else if (k === 'mid' || k === 'vent') l[k] = v;
    else if (k === 'mixmid') {
      if (l.mix) l.mix.mid = v;
    } else {
      const n = num(v);
      if (n == null || n < 0) return false;
      if (k === 'd') l.d = n;
      else if (k === 'mixpct') {
        if (n > 100 || !l.mix) return false;
        l.mix.pct = n;
      }
    }
    syncU(c);
    return true;

    return false;
  },
  mat({ parts, v }) {
    const m = matById(parts[1]);
    if (!m) return false;
    const k = parts[2];
    if (k === 'name' || k === 'color') m[k] = v;
    else if (k === 'type') m.type = ['lambda', 'R', 'spouw'].includes(v) ? v : 'lambda';
    else {
      const n = num(v);
      if (n == null || n < 0) return false;
      if (k === 'lambda' && n === 0) return false;
      m[k] = n;
    }
    P.constructions.forEach(c => syncU(c));
    return true;

    return false;
  },
  set({ parts, v, el }) {
    const k = parts[1];
    if (k === 'trv') {
      if (!TRV.kranen[v]) return false;
      P.settings.trv = v;
      return true;
    }
    if (k === 'coolOn') {
      P.settings.coolOn = el.checked;
      return true;
    }
    if (k === 'coolFromVol') {
      P.settings.coolFromVol = el.checked;
      return true;
    }
    if (k === 'dhwOn') {
      P.settings.dhwOn = el.checked;
      return true;
    }
    if (k === 'postcode') {
      P.settings.postcode = String(v).replace(/\s/g, '').toUpperCase().slice(0, 6);
      return true;
    }
    if (k === 'station') {
      P.settings.station = CLIMATE.stations[v] ? v : '';
      return true;
    }
    if (k === 'gasNet') {
      P.settings.gasNet = GRID.gas[v] ? v : '';
      if (GRID.gas[v]) P.settings.gasFix = +GRID.gas[v].perJaar || 0;
      return true;
    }
    if (k === 'curveN') {
      // how many points: a new one starts 5 degrees above the one before it
      const n = Math.round(num(v));
      if (!(n >= 2 && n <= 10)) return false;
      const cp = (P.settings.curvePts || []).slice(0, n);
      while (cp.length < n) {
        const last = [...cp].reverse().find(t => t != null);
        cp.push(last == null ? P.settings.te : Math.min(25, last + 5));
      }
      P.settings.curvePts = cp;
      return true;
    }
    if (k === 'curvePt') {
      // one of the points of the user's own heating curve; empty leaves it out
      const i = +parts[2],
        cp = (P.settings.curvePts || []).slice();
      if (!(i >= 0 && i < cp.length)) return false;
      const n = String(v).trim() === '' ? null : num(v);
      if ((n == null && String(v).trim() !== '') || (n != null && (n < -30 || n > 25))) return false;
      cp[i] = n;
      P.settings.curvePts = cp;
      return true;
    }
    if ((k === 'pEl' || k === 'pGas' || k === 'dhwHours') && String(v).trim() === '') {
      P.settings[k] = null; // empty: back to the calculated or average value
      return true;
    }
    if (k === 'ventSys' || k === 'infMode') {
      P.settings[k] = v;
      return true;
    }
    const n = num(v);
    if (n == null) return false;
    if ((k === 'eta' && (n < 0 || n > 1)) || ((k === 'qv10' || k === 'fInf') && n < 0)) return false;
    if ((k === 'snap' || k === 'height') && n <= 0) return false;
    if (k === 'maxWall' && n < 0) return false;
    // temperatures that only make sense in a small range (a typo like 225 instead of 22,5 turns every result upside down)
    const RANGE = {
      tRet: [5, 35],
      te: [-30, 15],
      tGround: [-10, 25],
      tUnheated: [-20, 30],
      tNeighbour: [0, 30],
      twSup: [20, 90],
      twRet: [15, 85],
      tMax: [30, 80],
      flow: [0, 5000],
      coolRun: [1, 30],
      north: [-360, 360],
      tSummer: [20, 40],
      tCool: [18, 30],
      qInt: [0, 50],
      coolSwing: [0.5, 10],
      stook: [5, 22],
      pEl: [0, 5],
      pGas: [0, 10],
      gasFix: [0, 2000],
      etaGas: [0.5, 1.1],
      dhwPers: [0, 20],
      dhwKwh: [0, 3000],
      dhwHours: [0, 8],
      dhwVol: [0, 2000],
      dhwTemp: [40, 70],
      dhwLossW: [0, 300],
      etaTap: [0.3, 1.1]
    };
    if (RANGE[k] && (n < RANGE[k][0] || n > RANGE[k][1])) {
      toast(
        `Die waarde valt buiten ${RANGE[k][0]} tot ${RANGE[k][1]} ${{ flow: 'l/h', coolRun: 'min', coolSwing: 'K', north: '°', qInt: 'W/m²', pEl: '€/kWh', pGas: '€/m³', gasFix: '€', etaGas: '', dhwPers: 'personen', dhwKwh: 'kWh', dhwHours: 'uur', dhwVol: 'liter', dhwLossW: 'W', etaTap: '' }[k] ?? '°C'} en is niet overgenomen.`
      );
      return false;
    }
    P.settings[k] = k === 'north' ? ((n % 360) + 360) % 360 : n;
    // an own amount: the network operator choice no longer applies
    if (k === 'gasFix' && GRID.gas[P.settings.gasNet] && Math.abs(n - GRID.gas[P.settings.gasNet].perJaar) > 0.005)
      P.settings.gasNet = '';
    return true;

    return false;
  },
  fit({ parts, v }) {
    const f = (P.fittings || []).find(x => x.id === parts[1]);
    if (!f) return false;
    const k = parts[2];
    if (k === 'type') {
      if (!FITTINGS[v]) return false;
      f.type = v;
      f.kv = FITTINGS[v].kv; // a new type starts from its typical kv
    } else {
      const n = num(v);
      if (n == null || !(n > 0)) return false;
      if (k === 'n') f.n = Math.max(1, Math.round(n));
      else if (k === 'kv') f.kv = n;
      else return false;
    }
    return true;

    return false;
  },
  proj({ v }) {
    P.name = v;
    return true;

    return false;
  },
  tr({ parts, v }) {
    const t = (P.transfers || []).find(x => x.id === parts[1]);
    if (!t) return false;
    const k = parts[2];
    if (k === 'from' || k === 'to') {
      if (!getRoom(v)) return false;
      t[k] = v;
    } else {
      const n = num(v);
      if (n == null || n < 0) return false;
      t.q = n;
    }
    return true;

    return false;
  },
  advsel({ parts, el }) {
    if (el.checked) P.advSel[parts[1]] = true;
    else delete P.advSel[parts[1]];
    return true;

    return false;
  },
  adv({ parts, v }) {
    const r = P.settings.advice[parts[1]];
    if (!r) return false;
    const n = num(v);
    if (n == null || n <= 0) return false;
    r[parts[2]] = n;
    return true;

    return false;
  },
  em({ f, parts, v, el, final }) {
    const em = selEm();
    if (!em) return false;
    const k = parts[1];
    if (k === 'name') em.name = v;
    else if (k === 'boost') em.boost = el.checked;
    else if (k === 'boostMode') {
      if (!['pct', 'fans', 'fab'].includes(v)) return false;
      em.boostMode = v;
      // built-in fans: the maker's exponent is much lower than for a passive convector
      if (v === 'fab' && em.n === EM_N[em.kind]) em.n = 1.1;
      else if (v !== 'fab' && em.n === 1.1) em.n = EM_N[em.kind];
    } else if (k === 'fan') {
      const f = em.fan;
      if (parts[2] === 'model') {
        if (!FANS.modellen[v]) return false;
        f.model = v;
      } else {
        const n = num(v);
        if (n == null || n < 0) return false;
        if (parts[2] === 'count') {
          if (n > 200) return false;
          f.count = Math.round(n);
        } else if (parts[2] === 'pct') {
          if (n > 100) return false;
          f.pct = n;
        } else if (parts[2] === 'm3h') {
          if (n <= 0 || n > 2000) return false;
          f.m3h = n;
        } else return false;
      }
    } else if (k === 'plan') {
      if (v && v !== 'new' && v !== 'gone') return false;
      if (v) em.plan = v;
      else delete em.plan;
      if (v) delete em.up; // a new or removed emitter is not replaced as well
    } else if (k === 'trv') {
      if (v && !TRV.kranen[v]) return false;
      em.trv = v;
    } else if (k === 'kind') {
      if (!EM_KINDS[v] || v === 'vv') return false;
      // a name that is still the default of the old kind follows the new kind ("Radiator keuken" → "Fancoil keuken")
      const old = EM_KINDS[em.kind];
      if (old && em.name.startsWith(old)) em.name = EM_KINDS[v] + em.name.slice(old.length);
      em.kind = v;
      em.n = EM_N[v];
      if (em.up) {
        if (!canUp(em)) delete em.up;
        else {
          em.up.n = EM_N[v];
          if (v !== 'rad') em.up.rt = '';
        }
      }
      syncRad(em);
    } else if (k === 'rt') {
      if (v && !RAD_TYPES[v]) return false;
      em.rt = v;
      if (v) em.rl = Math.max(100, Math.round(emLen(em) * 1000));
      syncRad(em);
    } else if (k === 'fc') {
      if (v && !FANCOILS[v]) return false;
      em.fc = v;
      syncRad(em);
    } else if (k === 'fcStand') {
      if (!FC_STANDS[v]) return false;
      em.fcStand = v;
      syncRad(em);
    } else if (k === 'loops') {
      const n = parseInt(v, 10);
      if (![1, 2, 3, 4].includes(n)) return false;
      em.loops = n;
    } else if (k === 'len') {
      if (!final) return false;
      const n = num(v);
      if (n == null || n < 200 || n > 6000) return false;
      setEmLen(em, n);
      if (RAD_TYPES[em.rt]) em.rl = n;
      syncRad(em);
    } else if (k === 'rh' || k === 'rl') {
      const n = num(v);
      const max = k === 'rh' ? 3000 : 6000; // tall vertical radiators go up to 2 m and more
      if (n == null || n < 100 || n > max) {
        if (final && n != null)
          toast(`${k === 'rh' ? tt('Hoogte') : tt('Lengte')} moet tussen 100 en ${fmtW(max)} mm liggen.`);
        return false;
      }
      em[k] = n;
      if (k === 'rl' && final && n >= 200) setEmLen(em, n);
      syncRad(em);
    } else if (k === 'cover') {
      if (!VV_COVER[v]) return false;
      em.cover = v;
    } else if (k === 'spacing') em.spacing = [10, 15, 20].includes(+v) ? +v : 15;
    else if (k === 'pipe') {
      if (parts[2] === 'mat') {
        if (!PIPES[v]) return false;
        em.pipe.mat = v;
        if (!PIPES[v].d[em.pipe.dn]) em.pipe.dn = v === 'pex' ? '16' : '15';
      } else {
        if (!PIPES[em.pipe.mat].d[v]) return false;
        em.pipe.dn = v;
      }
    } else {
      const n = num(v);
      if (n == null || n < 0) return false;
      if (k === 'n' && (n < 0.8 || n > 2)) return false;
      if (k === 'boostPct' && n > 300) return false;
      em[k] = n;
    }
    return true;

    return false;
  },
  // the replacement of a radiator or convector (em.up)
  emup({ parts, v, el, final }) {
    const em = selEm();
    if (!em || !em.up) return false;
    const u = em.up,
      k = parts[1];
    if (k === 'boost') u.boost = el.checked;
    else if (k === 'rt') {
      if (v && !RAD_TYPES[v]) return false;
      u.rt = v;
    } else if (k === 'rh' || k === 'rl') {
      const n = num(v),
        max = k === 'rh' ? 3000 : 6000;
      if (n == null || n < 100 || n > max) {
        if (final && n != null)
          toast(`${k === 'rh' ? tt('Hoogte') : tt('Lengte')} moet tussen 100 en ${fmtW(max)} mm liggen.`);
        return false;
      }
      u[k] = n;
    } else if (k === 'p' || k === 'n') {
      const n = num(v);
      if (n == null || n < 0 || (k === 'n' && (n < 0.8 || n > 2))) return false;
      u[k] = n;
    } else return false;
    syncRad(em);
    return true;
  },
  vr({ parts, v }) {
    const r = getRoom(parts[1]);
    if (!r) return false;
    if (parts[2] === 'flowTo') {
      r.flowTo = v && getRoom(v) && v !== r.id ? v : '';
      return true;
    }
    const n = num(v);
    if (n == null || n < 0) return false;
    r[parts[2]] = n;
    return true;

    return false;
  },
  bg({ parts, v }) {
    const bg = curBg(),
      n = num(v);
    if (!bg || n == null) return false;
    if (parts[1] === 'rot') {
      if (Math.abs(n) > 180) return false;
      bg.rot = Math.round(n * 100) / 100; // around the centre of the image
      if (!bg.rot) delete bg.rot;
      return true;
    }
    bg.op = Math.min(1, Math.max(0.1, n / 100));
    return true;

    return false;
  },
  fl({ parts, v }) {
    const f = P.floors.find(x => x.id === parts[1]);
    if (!f) return false;
    f.name = v;
    renderFloorbar();
    return true;

    return false;
  }
};
FIELDS['ceil'] = FIELDS['floor'];
function applyField(el, final) {
  const f = el.dataset.f;
  if (!f) return;
  if (f === 'stats.on') {
    setStatsOptOut(!el.checked);
    toast(
      el.checked
        ? tt('Bedankt! Bezoeken worden weer anoniem geteld.')
        : tt('Je bezoeken worden niet meer geteld (in deze browser).')
    );
    return;
  }
  const parts = f.split('.');
  const v = el.value;
  const room = selRoom();
  let changed = false;
  if (undoArmed) {
    pushUndo();
    undoArmed = false;
  }
  if (Object.hasOwn(FIELDS, parts[0])) changed = FIELDS[parts[0]]({ f, parts, v, el, final, room });
  if (!changed) return;
  markDirty();
  renderCanvas();
  if (final) schedulePanel();
  else liveUpdate();
}
pbody.addEventListener('focusin', e => {
  undoArmed = true;
  if (e.target.id === 'f-share') e.target.select(); // the share link: select all, ready to copy
});
pbody.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-act="selseg"]');
  const h = t ? { r: t.dataset.r, w: +t.dataset.w, s: +t.dataset.s } : null;
  if (JSON.stringify(h) !== JSON.stringify(hoverSeg)) {
    hoverSeg = h;
    renderCanvas();
  }
});
pbody.addEventListener('mouseleave', () => {
  if (hoverSeg) {
    hoverSeg = null;
    renderCanvas();
  }
});
pbody.addEventListener('input', e => {
  if (e.target.tagName === 'SELECT' || e.target.type === 'color') return;
  applyField(e.target, false);
});
pbody.addEventListener('change', e => {
  applyField(e.target, true);
});
pbody.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    if (e.target.id === 'f-newcut') {
      act('addcut', e.target);
      return;
    }
    e.target.blur();
  }
});
/* side panel width: drag the handle on its left edge; remembered in this browser */
(() => {
  const handle = $('panel-resize'),
    main = document.querySelector('.main'),
    KEY = 'wvt.panelw',
    DEF = 420;
  if (!handle || !main) return;
  const clampW = w => Math.round(Math.max(320, Math.min(w, Math.min(1000, main.clientWidth - 84 - 320))));
  const setW = (w, save) => {
    const v = clampW(w);
    main.style.setProperty('--panel-w', v + 'px');
    handle.setAttribute('aria-valuenow', String(v));
    if (save)
      try {
        localStorage.setItem(KEY, String(v));
      } catch (_) {}
  };
  try {
    const saved = +localStorage.getItem(KEY);
    if (saved > 0) setW(saved, false);
  } catch (_) {}
  let drag = null;
  handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    drag = { x: e.clientX, w: handle.parentElement.getBoundingClientRect().width };
    handle.classList.add('dragging');
    try {
      handle.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  handle.addEventListener('pointermove', e => {
    if (drag) setW(drag.w + (drag.x - e.clientX), false);
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    handle.classList.remove('dragging');
    setW(handle.parentElement.getBoundingClientRect().width, true);
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('dblclick', () => setW(DEF, true));
  handle.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setW(handle.parentElement.getBoundingClientRect().width + (e.key === 'ArrowLeft' ? 20 : -20), true);
  });
  window.addEventListener('resize', () => {
    const cur = parseFloat(getComputedStyle(main).getPropertyValue('--panel-w'));
    if (cur > 0) setW(cur, false);
  });
})();
$('tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  confirmDel = false;
  renderPanel();
  renderCanvas(); // the air flow arrows depend on the tab
});
pbody.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  act(b.dataset.act, b);
});
// Buttons in the panel (data-act): one function per action, called by act() with the button and the selected room.
const ACTIONS = {
  desel() {
    sel = null;
    renderAll();
  },
  selem(b) {
    const r = getRoom(b.dataset.r);
    if (!r) return;
    if (r.floorId !== curFloor) {
      curFloor = r.floorId;
    }
    sel = { t: 'em', r: r.id, e: b.dataset.e };
    tab = 'sel';
    closeSchema();
    renderAll();
  },
  delem() {
    deleteSelection();
  },
  // a replacement for the selected radiator or convector: starts as a copy of what hangs there now
  emup() {
    const em = selEm();
    if (!em || !canUp(em)) return;
    pushUndo();
    const L = em.rl > 0 ? em.rl : Math.max(100, Math.round(emLen(em) * 1000));
    em.up = {
      rt: em.kind === 'rad' ? (RAD_TYPES[em.rt] ? em.rt : RAD_TYPES.T22 ? 'T22' : '') : '',
      rh: em.rh || 600,
      rl: L,
      p: em.p,
      n: em.n,
      boost: !!em.boost
    };
    syncRad(em);
    markDirty();
    renderAll();
    track('vervanging');
  },
  emupdel() {
    const em = selEm();
    if (!em || !em.up) return;
    pushUndo();
    delete em.up;
    markDirty();
    renderAll();
  },
  addtr() {
    if (P.rooms.length < 2) return;
    pushUndo();
    // sensible default: from a room with air to spare to a room that is short of air
    const bal = P.rooms.map(r => ({ r, a: airBalance(r) }));
    const from = (bal.find(x => x.a.surplus > 0) || bal.find(x => x.r.sup > 0) || bal[0]).r;
    const to = (
      bal.find(x => x.r !== from && x.a.rest > 0) ||
      bal.find(x => x.r !== from && x.r.ext > 0) ||
      bal.find(x => x.r !== from)
    ).r;
    const q = Math.max(5, Math.round(Math.min(airBalance(from).surplus || 25, airBalance(to).rest || 25)));
    P.transfers.push({ id: rid(), from: from.id, to: to.id, q });
    markDirty();
    renderAll();
  },
  deltr(b) {
    pushUndo();
    P.transfers = P.transfers.filter(t => t.id !== b.dataset.t);
    markDirty();
    renderAll();
  },
  zone3d() {
    // show the whole open-connected space: from the highest storey it reaches, with its rooms lit up
    const r = sel && sel.r && getRoom(sel.r),
      z = r && zoneOf(r);
    if (!z) return;
    const hi = P.floors[Math.max(...z.rooms.map(o => levelsOf(o)[1]))].id;
    // the selection has to be on the storey on view: the room itself if it reaches up there, otherwise one of the others
    if (!presentOn(r, hi)) sel = { t: 'room', r: z.rooms.find(o => presentOn(o, hi)).id };
    setFloor(hi, true);
    if (!view3d) set3d(true);
    renderAll();
  },
  jump(b) {
    const t = document.getElementById(b.dataset.to);
    if (t) t.scrollIntoView({ block: 'start' });
  },
  gotab(b) {
    tab = b.dataset.tab;
    confirmDel = false;
    renderPanel();
    renderCanvas();
    pbody.scrollTop = 0;
  },
  selroom(b, _room, a) {
    const r = getRoom(b.dataset.r);
    if (!r) return;
    // a room that runs through the current floor can be shown here; for one of its walls go to its own floor
    if (r.floorId !== curFloor && !(a === 'selroom' && presentOn(r, curFloor))) {
      curFloor = r.floorId;
      try {
        localStorage.setItem('wvt.floor.' + P.id, curFloor);
      } catch (_) {}
    }
    sel = a === 'selroom' ? { t: 'room', r: r.id } : { t: 'seg', r: r.id, w: +b.dataset.w, s: +b.dataset.s };
    tab = 'sel';
    renderAll();
  },
  fixinner(b) {
    const r = b.dataset.r && getRoom(b.dataset.r);
    let list = innerOutside(r || null);
    if (b.dataset.w != null) list = list.filter(x => x.w === +b.dataset.w && x.s === +b.dataset.s);
    pushUndo();
    const n = innerToNeighbour(list);
    validateSel();
    markDirty();
    renderAll();
    toast(
      n ? `${n} ${n > 1 ? 'wanddelen staan' : 'wanddeel staat'} nu op Buurwoning.` : tt('Er is niets veranderd.'),
      !!n
    );
  },
  addri(b, room) {
    if (!room) return;
    pushUndo();
    const raam = b.dataset.k === 'raam',
      wall = (P.constructions.find(c => c.kind === 'wand' && !c.inner) || {}).id || defaultCid('wand');
    room.roof.items = room.roof.items || [];
    const n = room.roof.items.filter(x => x.kind === (raam ? 'raam' : 'kapel')).length + 1;
    room.roof.items.push(
      raam
        ? { id: rid(), kind: 'raam', name: tt('Dakraam ') + n, slope: 0, w: 0.78, h: 1.4, cid: defaultCid('raam') }
        : {
            id: rid(),
            kind: 'kapel',
            name: tt('Dakkapel ') + n,
            slope: 0,
            w: 2.4,
            hf: 1.5,
            cidW: wall,
            cidR: room.roof.cid || defaultCid('dak'),
            winw: 1.8,
            winh: 1.0,
            wincid: defaultCid('raam')
          }
    );
    markDirty();
    renderAll();
  },
  delri(b, room) {
    if (!room) return;
    pushUndo();
    room.roof.items = (room.roof.items || []).filter(x => x.id !== b.dataset.i);
    markDirty();
    renderAll();
  },
  delhp() {
    deleteSelection();
  },
  selpipe(b) {
    const pp = (P.pipes || []).find(x => x.id === b.dataset.p);
    if (!pp) return;
    curFloor = pp.floorId;
    sel = { t: 'pipe', p: pp.id };
    tab = 'sel';
    closeSchema();
    renderAll();
  },
  schema() {
    track('schema');
    openSchema();
  },
  itip(b) {
    const id = b.dataset.tip,
      box = $('itx-' + id),
      open = !OPEN_TIPS.has(id);
    if (open) OPEN_TIPS.add(id);
    else OPEN_TIPS.delete(id);
    b.setAttribute('aria-expanded', open);
    if (box) box.hidden = !open;
  },
  pricesavg() {
    pushUndo();
    P.settings.pEl = null;
    P.settings.pGas = null;
    markDirty();
    renderAll();
  },
  bgpick() {
    $('bg-in').value = '';
    $('bg-in').click();
  },
  bgscale() {
    setBgMode(bgMode === 'scale' ? null : 'scale');
  },
  bgmove() {
    setBgMode(bgMode === 'move' ? null : 'move');
  },
  bgdel() {
    removeBg();
  },
  bgflip(b) {
    // mirror as seen on screen: left-right turns the angle around, top-bottom is left-right plus a half turn
    const bg = curBg();
    if (!bg) return;
    pushUndo();
    const r0 = bg.rot || 0,
      r1 = b.dataset.v === 'v' ? 180 - r0 : -r0,
      rot = Math.round((((((r1 + 180) % 360) + 360) % 360) - 180) * 100) / 100;
    if (Math.abs(rot) >= 0.005) bg.rot = rot === -180 ? 180 : rot;
    else delete bg.rot;
    if (bg.flip) delete bg.flip;
    else bg.flip = true;
    markDirty();
    renderAll();
  },
  bgturn(b) {
    // turn around the centre of the image, keeping the angle between -180 and 180
    const bg = curBg();
    if (!bg) return;
    pushUndo();
    const rot = Math.round((((((bg.rot || 0) + +b.dataset.v + 180) % 360) + 360) % 360) * 100) / 100 - 180;
    if (Math.abs(rot) >= 0.005) bg.rot = rot === -180 ? 180 : rot;
    else delete bg.rot;
    markDirty();
    renderAll();
  },
  report() {
    track('rapport');
    openReport();
  },
  inregel() {
    track('inregelstaat');
    openReport('inregel');
  },
  addfloor() {
    addFloor();
  },
  addbelow(b) {
    addBelow(b.dataset.k);
  },
  vvfill(b) {
    const r = getRoom(b.dataset.r);
    if (!r) return;
    const pts = insetPoly(r.pts, 0.1) || r.pts.map(p => ({ x: p.x, y: p.y }));
    pushUndo();
    r.emitters = r.emitters || [];
    const n = r.emitters.filter(x => x.kind === 'vv').length + 1;
    const em = {
      id: rid(),
      kind: 'vv',
      name: tt('Vloerverwarming') + (n > 1 ? ' ' + n : ''),
      pts,
      spacing: 15,
      cover: 'tegels',
      p: 0,
      n: 1,
      pipe: { mat: 'pex', dn: '16' }
    };
    r.emitters.push(em);
    sel = { t: 'em', r: r.id, e: em.id };
    tab = 'sel';
    markDirty();
    renderAll();
    toast(
      `Vloerverwarming over de hele ${r.name} (10 cm van de wanden). Sleep de hoekpunten om de vorm aan te passen.`
    );
  },
  selriser(b) {
    sel = { t: 'riser', q: b.dataset.q };
    tab = 'sel';
    renderAll();
  },
  addriser(b) {
    const pp = sel && sel.t === 'pipe' && P.pipes.find(x => x.id === sel.p);
    if (!pp) return;
    const q = b.dataset.end === 'begin' ? pp.pts[0] : pp.pts[pp.pts.length - 1],
      fi = floorIdx(pp.floorId),
      oi = P.floors[fi + 1] ? fi + 1 : fi - 1;
    if (!P.floors[oi]) return;
    pushUndo();
    const rs = {
      id: rid(),
      x: q.x,
      y: q.y,
      from: P.floors[Math.min(fi, oi)].id,
      to: P.floors[Math.max(fi, oi)].id,
      mat: pp.mat,
      dn: pp.dn,
      name: tt('Stijgleiding ') + (P.risers.length + 1),
      ...(pp.hidden ? { hidden: true } : {})
    };
    P.risers.push(rs);
    sel = { t: 'riser', q: rs.id };
    markDirty();
    renderAll();
    toast(
      `${rs.name} naar ${P.floors[oi].name}. Ga naar die verdieping en teken daar een leiding vanaf het ↕-teken.`,
      true
    );
  },
  delriser() {
    deleteSelection();
  },
  delpipe() {
    pushUndo();
    P.pipes = P.pipes.filter(x => x.id !== sel.p);
    sel = null;
    markDirty();
    renderAll();
    toast(tt('Leiding verwijderd.'), true);
  },
  autoall() {
    pushUndo();
    let n = 0;
    P.rooms.forEach(r =>
      ['floor', 'ceil'].forEach(k => {
        if (r[k] && r[k].adj !== 'auto') {
          r[k].adj = 'auto';
          n++;
        }
      })
    );
    markDirty();
    renderAll();
    toast(
      n
        ? `${n} vloeren en plafonds staan nu op automatisch.`
        : tt('Alle vloeren en plafonds stonden al op automatisch.'),
      !!n
    );
  },
  floormove(b) {
    const i = floorIdx(b.dataset.f),
      j = i + +b.dataset.dir;
    if (i < 0 || j < 0 || j >= P.floors.length) return;
    pushUndo();
    [P.floors[i], P.floors[j]] = [P.floors[j], P.floors[i]];
    markDirty();
    renderAll();
  },
  delfloor(b) {
    // remove a floor with everything on it: rooms, pipes, the heat pump; can be undone
    const fid = b.dataset.f,
      i = floorIdx(fid);
    if (i < 0 || P.floors.length < 2) return;
    const fl = P.floors[i],
      gone = new Set(P.rooms.filter(r => r.floorId === fid).map(r => r.id)),
      np = (P.pipes || []).filter(x => x.floorId === fid).length;
    pushUndo();
    P.rooms = P.rooms.filter(r => !gone.has(r.id));
    P.pipes = (P.pipes || []).filter(x => x.floorId !== fid);
    // a riser that started or ended on this floor now starts or ends on the floor next to it inside its range
    P.risers = (P.risers || []).filter(rs => {
      const ids = P.floors
        .slice(floorIdx(rs.from), floorIdx(rs.to) + 1)
        .map(f => f.id)
        .filter(id => id !== fid);
      rs.from = ids[0];
      rs.to = ids[ids.length - 1];
      return ids.length >= 2;
    });
    if (P.hpPos && P.hpPos.floorId === fid) P.hpPos = null;
    P.transfers = (P.transfers || []).filter(t => !gone.has(t.from) && !gone.has(t.to));
    P.floors.splice(i, 1);
    P.rooms.forEach(r => {
      if (gone.has(r.flowTo)) r.flowTo = '';
      if (gone.has(r.roofFrom)) r.roofFrom = '';
      // a stairwell or vide that ran up to this floor now stops one floor lower
      if (r.spanTo === fid) {
        const below = P.floors[i - 1];
        r.spanTo = below && below.id !== r.floorId ? below.id : null;
      }
    });
    if (curFloor === fid) curFloor = P.floors[Math.max(0, i - 1)].id;
    if (sel && !getRoom(sel.r) && sel.t !== 'hp' && sel.t !== 'pipe' && sel.t !== 'riser') sel = null;
    validateSel();
    markDirty();
    renderAll();
    toast(
      `${fl.name} verwijderd${gone.size || np ? ` met ${[gone.size ? gone.size + (gone.size === 1 ? ' ruimte' : ' ruimtes') : '', np ? np + (np === 1 ? ' leiding' : ' leidingen') : ''].filter(Boolean).join(' en ')}` : ''}.`,
      true
    );
  },
  delroom() {
    deleteSelection();
  },
  gocon(b) {
    tab = 'con';
    conFocus = b.dataset.c || null;
    renderPanel();
  },
  addcut(_b, room) {
    const inp = $('f-newcut');
    const n = num(inp && inp.value !== '' ? inp.value : inp && inp.placeholder);
    if (n == null || !room) return;
    addCut(room, sel.w, n);
  },
  splitmid(_b, room) {
    if (!room) return;
    const bb = bounds(room, sel.w);
    addCut(room, sel.w, r3((bb[sel.s] + bb[sel.s + 1]) / 2));
  },
  delcut(b, room) {
    if (room) removeCut(room, sel.w, +b.dataset.c);
  },
  addop(_b, room) {
    const sg = selSeg();
    if (!sg) return;
    pushUndo();
    const o = opening(tt('Raam ') + (sg.openings.length + 1), 1.2, 1.4, defaultCid('raam'));
    sg.openings.push(o);
    const m = mirrorPartner(room, sel.w, sel.s);
    if (m) {
      o.name = tt('Binnendeur ') + sg.openings.length;
      o.w = 0.9;
      o.h = 2.1;
      o.lk = rid();
      o.cid = (P.constructions.find(c => c.kind === 'raam' && c.inner) || {}).id || o.cid;
      m.o.walls[m.k].segs[m.jj].openings.push({ ...o, id: rid() });
    }
    markDirty();
    renderAll();
  },
  delop(b) {
    const sg = selSeg();
    if (!sg) return;
    pushUndo();
    const o = sg.openings.find(x => x.id === b.dataset.o);
    sg.openings = sg.openings.filter(x => x.id !== b.dataset.o);
    if (o && o.lk)
      P.rooms.forEach(r =>
        r.walls.forEach(w =>
          w.segs.forEach(s2 => {
            s2.openings = s2.openings.filter(x => x.lk !== o.lk);
          })
        )
      );
    markDirty();
    renderAll();
  },
  syncseg(_b, room) {
    const sg = selSeg();
    if (!sg) return;
    pushUndo();
    isolatePartners(room, sel.w, sel.s).forEach(p => (p.o.walls[p.k].segs[p.jj].cid = sg.cid));
    markDirty();
    renderAll();
    toast(tt('Constructie overgenomen in de aangrenzende ruimte.'));
  },
  alignseg(_b, room) {
    const sg = selSeg();
    if (!sg) return;
    pushUndo();
    const ps = partnersOf(room, sel.w, sel.s);
    const t0 = ps.length ? ps[0].t0 : 0,
      t1 = ps.length ? ps[0].t1 : 0;
    ps.forEach(p => {
      cutAt(room, sel.w, p.t0);
      cutAt(room, sel.w, p.t1);
    });
    const bb = bounds(room, sel.w),
      mid = (t0 + t1) / 2;
    let jj = 0;
    while (jj < bb.length - 2 && mid > bb[jj + 1]) jj++;
    sel.s = jj;
    isolatePartners(room, sel.w, sel.s).forEach(
      p => (p.o.walls[p.k].segs[p.jj].cid = room.walls[sel.w].segs[sel.s].cid)
    );
    markDirty();
    renderAll();
    toast(tt('Wand gesplitst op de grens met de aangrenzende ruimte.'));
  },
  addcon(b) {
    pushUndo();
    const k = b.dataset.kind;
    const c = {
      id: rid(),
      name: 'Nieuwe ' + KINDS[k].toLowerCase(),
      kind: k,
      U: k === 'raam' ? 1.8 : 0.25,
      color: PALETTE[P.constructions.length % PALETTE.length],
      mode: k === 'raam' ? 'U' : 'lagen',
      inner: false,
      layers: []
    };
    P.constructions.push(c);
    conFocus = c.id;
    markDirty();
    renderAll();
    setTimeout(() => {
      const el = $('f-con-' + c.id + '-n');
      if (el) {
        el.focus();
        el.select();
      }
    }, 0);
  },
  dupcon(b) {
    const src = conById(b.dataset.c);
    if (!src) return;
    pushUndo();
    const c = clone(src);
    c.id = rid();
    c.name = src.name + ' (kopie)';
    c.color = PALETTE[P.constructions.length % PALETTE.length];
    c.layers.forEach(l => (l.id = rid()));
    // directly below the original, so it is easy to find
    P.constructions.splice(P.constructions.indexOf(src) + 1, 0, c);
    conFocus = c.id;
    markDirty();
    renderAll();
  },
  togglecon(b) {
    conOpen = conOpen === b.dataset.c ? null : b.dataset.c;
    renderPanel();
  },
  addlayer(b) {
    const c = conById(b.dataset.c);
    if (!c) return;
    pushUndo();
    const def =
      P.materials.find(m => m.id === 'm-glaswol') || P.materials.find(m => m.type === 'lambda') || P.materials[0];
    c.layers.push({ id: rid(), mid: def ? def.id : '', d: 100, vent: 'niet', mix: null });
    syncU(c);
    markDirty();
    renderAll();
  },
  laydel(b, _room, a) {
    const c = conById(b.dataset.c);
    const i = c ? c.layers.findIndex(l => l.id === b.dataset.l) : -1;
    if (i < 0) return;
    pushUndo();
    const l = c.layers[i];
    if (a === 'laydel') c.layers.splice(i, 1);
    else if (a === 'laymove') {
      const j = i + +b.dataset.dir;
      if (j < 0 || j >= c.layers.length) return;
      [c.layers[i], c.layers[j]] = [c.layers[j], c.layers[i]];
    } else if (a === 'addmix') {
      const mm = P.materials.find(m => m.id === 'm-hout') || P.materials.find(m => m.type === 'lambda');
      l.mix = { mid: mm ? mm.id : '', pct: 12 };
    } else l.mix = null;
    syncU(c);
    markDirty();
    renderAll();
  },
  addmat() {
    pushUndo();
    const m = { id: rid(), name: tt('Nieuw materiaal'), type: 'lambda', lambda: 0.04, R: 0, color: '#BBBBBB' };
    P.materials.push(m);
    OPEN_FOLDS.add('mats');
    markDirty();
    renderAll();
    setTimeout(() => {
      const el = $('f-mat-' + m.id + '-n');
      if (el) {
        el.focus();
        el.select();
      }
    }, 0);
  },
  delmat(b) {
    pushUndo();
    P.materials = P.materials.filter(m => m.id !== b.dataset.m);
    markDirty();
    renderAll();
  },
  delcon(b) {
    pushUndo();
    P.constructions = P.constructions.filter(c => c.id !== b.dataset.c);
    markDirty();
    renderAll();
  },
  csv() {
    track('csv');
    exportCsv();
  },
  newproj() {
    const p = emptyProject(tt('Nieuw project'));
    all[p.id] = p;
    openProject(p.id);
    tab = 'set';
    renderAll();
    toast(tt('Leeg project aangemaakt. De constructies van het voorbeeld zijn meegekopieerd.'));
    markDirty();
  },
  dupproj() {
    const p = clone(P);
    p.id = 'p' + rid();
    p.name = P.name + ' (kopie)';
    p.example = false;
    all[p.id] = p;
    openProject(p.id);
    markDirty();
    renderAll();
    toast(tt('Kopie gemaakt.'));
  },
  openproj(b) {
    openProject(b.dataset.p);
    renderAll();
  },
  delproj() {
    confirmDel = true;
    renderPanel();
  },
  'delproj-no'() {
    confirmDel = false;
    renderPanel();
  },
  'delproj-yes'(b, _room, a) {
    confirmDel = false;
    const id = P.id;
    delete all[id];
    removeRemote(id);
    const next = Object.values(all).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    openProject(next.id);
    saveLocal();
    renderAll();
    toast(tt('Project verwijderd.'));
  },
  import() {
    $('file-in').click();
  },
  export() {
    track('export-json');
    exportJson();
  },
  share() {
    track('deellink');
    makeShareLink();
  },
  'share-long'() {
    track('deellink-lang');
    makeShareLink(true);
  },
  'export-hljs'() {
    track('export-heatlossjs');
    exportHeatlossjs();
  },
  advrules() {
    advRulesOpen = !advRulesOpen;
    renderPanel();
  },
  addfit() {
    pushUndo();
    const t = FITTINGS.vuilfilter ? 'vuilfilter' : Object.keys(FITTINGS)[0] || 'anders';
    P.fittings = P.fittings || [];
    P.fittings.push({ id: rid(), type: t, n: 1, kv: (FITTINGS[t] || {}).kv || 10 });
    markDirty();
    renderPanel();
  },
  fanpct(b) {
    const em = selEm(),
      v = +b.dataset.v;
    if (!em || !(v >= 0 && v <= 100)) return;
    pushUndo();
    em.fan.pct = v;
    markDirty();
    renderCanvas();
    renderPanel();
  },
  delfit(b) {
    pushUndo();
    P.fittings = (P.fittings || []).filter(x => x.id !== b.dataset.f);
    markDirty();
    renderPanel();
  },
  hpsel(b) {
    hpSel = b.dataset.h;
    renderPanel();
  },
  hpexport() {
    saveFile(
      'warmtepompen.json',
      JSON.stringify(
        {
          versie: 1,
          toelichting:
            "Per warmtepomp: minimaal en maximaal verwarmingsvermogen (kW) bij een buitentemperatuur (°C), bij de aanvoertemperatuur in 'aanvoer'. Minimaal twee punten, bij voorkeur -10 en +7 of +10 °C. Kopieer een blok om er een toe te voegen.",
          warmtepompen: hpList || []
        },
        null,
        2
      )
    );
  },
  hpimport() {
    $('file-in').click();
  },
  hpreset() {
    try {
      localStorage.removeItem(HP_LS);
    } catch (_) {}
    if (storeMode === 'db') {
      db.collection('data/users/' + uid)
        .doc('hplist')
        .delete()
        .catch(() => {});
    }
    hpList = null;
    hpErr = '';
    loadHpList();
    toast(tt('Standaardlijst met warmtepompen teruggezet.'));
  }
};
ACTIONS['selseg'] = ACTIONS['selroom'];
ACTIONS['laymove'] = ACTIONS['laydel'];
ACTIONS['addmix'] = ACTIONS['laydel'];
ACTIONS['delmix'] = ACTIONS['laydel'];
function act(a, b) {
  if (Object.hasOwn(ACTIONS, a)) ACTIONS[a](b, selRoom(), a);
}
$('proj-sel').onchange = e => {
  const v = e.target.value;
  if (v.startsWith('act:')) {
    e.target.value = P.id; // the list keeps showing the open project; the action decides what comes next
    act(v.slice(4));
    return;
  }
  openProject(v);
  renderAll();
};
function openProject(id) {
  if (!all[id]) return;
  P = normalizeProject(all[id]);
  all[id] = P;
  sel = null;
  curFloor = null;
  undoStack = [];
  redoStack = [];
  drawPts = [];
  try {
    localStorage.setItem(LS_LAST, id);
  } catch (_) {}
  requestAnimationFrame(fit);
}
