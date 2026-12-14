// Koellast per ruimte: een vereenvoudigde uurberekening op een heldere, warme zomerdag in Nederland.
'use strict';
/* De app rekent per uur (8 tot 21 uur zomertijd) en neemt per ruimte het uur met de hoogste last; voor het hele huis
   het uur waarop de som het hoogst is (oost- en westgevels pieken op verschillende uren). Delen:
   - zon door ramen en dakramen: straling op het vlak × glasdeel × g-waarde × zonwering;
   - transmissie naar buiten: U × A × (buiten − binnen); daken met de zon-luchttemperatuur;
   - ventilatie en infiltratie: buitenlucht die binnenkomt (in de zomer zonder warmteterugwinning: bypass);
   - interne warmte: een vaste waarde per m² vloer (mensen, apparaten, verlichting).
   Niet meegenomen: de warmte die de constructie opslaat en later afgeeft (de app rekent dus aan de veilige kant),
   en het vocht (latente last): vergelijk met het voelbare koelvermogen. */
const COOL = {
  lat: 52.1, // ° noorderbreedte (midden van Nederland)
  doy: 202, // 21 juli
  noon: 13 + 40 / 60, // zonnemiddag in zomertijd op ongeveer 5° oosterlengte
  A: 1085, // W/m², heldere hemel in juli (ASHRAE)
  B: 0.207,
  C: 0.136,
  albedo: 0.2, // weerkaatsing van de grond
  glass: 0.75, // deel glas van een raam (de rest is kozijn)
  swing: 10, // K tussen de hoogste (15 uur) en laagste (3 uur) buitentemperatuur
  alpha: 0.6, // absorptie van een dak voor zonlicht
  he: 25, // W/m²K, warmteoverdracht buiten
  hours: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]
};
// zonwering (factor op de zon door het glas), indicatief
const SHADES = {
  '': [1, tt('geen')],
  binnen: [0.65, tt('binnen (lamellen, rolgordijn)')],
  buiten: [0.25, tt('buiten (screen, rolluik, uitvalscherm)')]
};
const rad = d => (d * Math.PI) / 180;
const deg = r => (r * 180) / Math.PI;
// the sun at a clock hour (summer time): altitude and compass azimuth in degrees, direct normal irradiance
function sunAt(h) {
  const dec = rad(23.45 * Math.sin(rad((360 * (284 + COOL.doy)) / 365))),
    lat = rad(COOL.lat),
    H = rad(15 * (h - COOL.noon));
  const sa = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H),
    alt = Math.asin(sa);
  if (sa <= 0.01) return { alt: deg(alt), az: 0, dni: 0, sa: 0 };
  const ca = (Math.sin(dec) - sa * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat));
  let az = deg(Math.acos(Math.max(-1, Math.min(1, ca))));
  if (H > 0) az = 360 - az;
  return { alt: deg(alt), az, sa, dni: COOL.A * Math.exp(-COOL.B / sa) };
}
// W/m² on a surface with tilt (0 = flat, 90 = upright) and compass azimuth (0 = north, 90 = east)
function irrOn(sun, tilt, az) {
  if (!(sun.dni > 0)) return 0;
  const b = rad(tilt),
    ct = sun.sa * Math.cos(b) + Math.cos(rad(sun.alt)) * Math.sin(b) * Math.cos(rad(sun.az - az));
  return (
    sun.dni * Math.max(0, ct) +
    COOL.C * sun.dni * ((1 + Math.cos(b)) / 2) +
    COOL.albedo * sun.dni * (sun.sa + COOL.C) * ((1 - Math.cos(b)) / 2)
  );
}
const tOutAt = h => P.settings.tSummer - (COOL.swing * (1 - Math.cos((2 * Math.PI * (h - 15)) / 24))) / 2;
// compass direction of a direction in the drawing (y points down on screen), with the north setting
const compass = (dx, dy) => (((deg(Math.atan2(dx, -dy)) - (P.settings.north || 0)) % 360) + 360) % 360;
const WIND = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'];
const windOf = az => WIND[Math.round(az / 45) % 8];
// g-value of a window construction: entered, or estimated from the U-value (a door without glass: 0)
function gOf(c) {
  if (!c) return 0;
  if (Number.isFinite(c.g)) return c.g;
  return gGuess(c);
}
function gGuess(c) {
  if (/deur/i.test(c.name || '') && !/glas/i.test(c.name || '')) return 0;
  const U = +c.U || 0;
  return U >= 4 ? 0.85 : U >= 2 ? 0.75 : U >= 1 ? 0.6 : 0.5;
}
// the compass azimuth each slope of a sloped roof faces (index as in roofParts / roof items)
function slopeAz(room) {
  const R = roofOf(room);
  if (!R) return [];
  const down = s => compass(s * R.v.x, s * R.v.y);
  return R.type === 'zadel' ? [down(-1), down(1)] : [down(R.lowMin ? -1 : 1)];
}
// the glass surfaces of a room that see the sun: {A (glass m²), g, f (shading), tilt, az, name}
function glassOf(room, lines) {
  const out = [];
  lines.forEach(l => {
    if (l.group !== 'open' || l.type !== 'buiten' || !l.oid || l.ri) return;
    const sg = room.walls[l.w] && room.walls[l.w].segs[l.s],
      o = sg && sg.openings.find(x => x.id === l.oid);
    if (!o) return;
    const e = edge(room, l.w),
      g = gOf(conById(o.cid));
    if (g > 0)
      out.push({
        A: l.A * COOL.glass,
        g,
        f: SHADES[o.shade || ''][0],
        tilt: 90,
        az: compass(e.nx, e.ny),
        name: o.name
      });
  });
  const rf = room.roof;
  if (rf && rf.adj === 'buiten' && roofOf(room)) {
    const az = slopeAz(room),
      pitch = Math.max(1, Math.min(80, +rf.pitch || 45));
    (rf.items || []).forEach(it => {
      const a = az[Math.min(az.length - 1, it.slope | 0)];
      if (a == null) return;
      if (it.kind === 'raam') {
        const g = gOf(conById(it.cid));
        if (g > 0)
          out.push({
            A: Math.max(0, it.w * it.h) * COOL.glass,
            g,
            f: SHADES[it.shade || ''][0],
            tilt: pitch,
            az: a,
            name: it.name || 'Dakraam'
          });
      } else {
        const g = gOf(conById(it.wincid)),
          A = Math.max(0, Math.min(it.winw * it.winh, it.w * it.hf));
        if (g > 0 && A > 0)
          out.push({
            A: A * COOL.glass,
            g,
            f: SHADES[it.shade || ''][0],
            tilt: 90,
            az: a,
            name: (it.name || 'Dakkapel') + ' · raam'
          });
      }
    });
  }
  return out;
}
// hourly cooling load of one room (W): per hour {h, sun, trans, air, int, total}; peak = the highest hour
function coolRoom(room) {
  if (room.heated === false) return null;
  const S = P.settings,
    c = calcRoom(room),
    ti = S.tCool,
    glass = glassOf(room, c.lines),
    out = c.lines.filter(l => l.type === 'buiten' && l.A > 0 && Number.isFinite(l.Ueff)),
    q = supOf(room) + (c.qi || 0),
    int = (S.qInt || 0) * c.Af;
  const hours = COOL.hours.map(h => {
    const sun = sunAt(h),
      to = tOutAt(h),
      ih = irrOn(sun, 0, 0);
    let sunW = 0,
      trans = 0;
    glass.forEach(x => (sunW += x.A * x.g * x.f * irrOn(sun, x.tilt, x.az)));
    out.forEach(l => {
      const roof = (l.group === 'roof' || l.group === 'ceil') && !(l.group === 'open');
      const te = roof ? to + (COOL.alpha * ih) / COOL.he : to;
      trans += l.Ueff * l.A * (te - ti);
    });
    const air = RHOC * q * (to - ti);
    return { h, sun: sunW, trans, air, int, total: sunW + trans + air + int };
  });
  const peak = hours.reduce((a, x) => (x.total > a.total ? x : a), hours[0]);
  return { hours, peak, glass, Af: c.Af };
}
// all rooms, and the hour at which the whole house needs most
function coolAll() {
  const per = P.rooms.map(r => ({ room: r, k: coolRoom(r) })).filter(x => x.k);
  const sums = COOL.hours.map((h, i) => ({ h, total: per.reduce((a, x) => a + Math.max(0, x.k.hours[i].total), 0) }));
  const peak = sums.reduce((a, x) => (x.total > a.total ? x : a), sums[0] || { h: 0, total: 0 });
  return { per, peak };
}
// sensible cooling (kW) at a speed; when the maker only gives it at the highest speed, scaled with the total at that speed
function fcSens(K, st) {
  const v = K.voelbaar || {},
    t = K.totaal || {};
  if (v[st] != null) return +v[st];
  if (v.max != null && t[st] != null && t.max > 0) return (v.max * t[st]) / t.max;
  return +v.max || 0;
}
// sensible cooling capacity (W) of the fancoils in a room: from the list at the chosen speed, or entered by hand
function fanCool(room) {
  let W = 0,
    unknown = 0;
  (room.emitters || []).forEach(em => {
    if (em.kind !== 'fan' || emAbsent(em)) return;
    const F = fcOf(em),
      K = F && F.koelen;
    if (K && K.voelbaar) W += fcSens(K, fcStand(em, F)) * 1000;
    else if (+em.pCool > 0) W += +em.pCool;
    else unknown++;
  });
  return { W, unknown };
}
const hh = h => `${h}:00`;
// the card in the room view
function coolRoomHtml(room) {
  if (!P.settings.coolOn || room.heated === false) return '';
  const k = coolRoom(room);
  if (!k) return '';
  const p = k.peak,
    fc = fanCool(room),
    part = (lab, x) => `<span style="--c:transparent">${lab} ${fmtW(x)} W</span>`;
  let h = `<div class="sec"><div class="kcard"><div class="kh"><span>${tt('Koellast')} · ${hh(p.h)}</span><b>${fmt(Math.max(0, p.total) / 1000, 2)} kW</b></div>
    <div class="seglegend">${part(tt('zon'), p.sun)}${part(tt('wanden en dak'), p.trans)}${part(tt('lucht'), p.air)}${part(tt('intern'), p.int)}</div>`;
  if (fc.W > 0)
    h += `<div class="row">${fc.W >= p.total ? `<span class="chip ok">✓ fancoils ${fmtW(fc.W)} W voelbaar</span>` : `<span class="chip bad">⚠ fancoils ${fmtW(fc.W)} W voelbaar: ${fmtW(p.total - fc.W)} W te weinig</span>`}</div>`;
  h += `</div>`;
  if (k.glass.length)
    h += `<div class="det">${k.glass
      .map(
        x =>
          `${esc(x.name)}: ${windOf(x.az)} (${fmtW(x.az)}°)${x.tilt < 90 ? `, helling ${fmtW(x.tilt)}°` : ''} · ${fmt(x.A, 2)} m² glas × g ${nv(x.g, 2)}${x.f < 1 ? ` × zonwering ${nv(x.f, 2)}` : ''}`
      )
      .join('<br>')}</div>`;
  if (fc.unknown)
    h += `<p class="note">Van ${fc.unknown === 1 ? 'een fancoil' : fc.unknown + ' fancoils'} in deze ruimte is het koelvermogen niet bekend. Kies hem uit de lijst, of vul het voelbare koelvermogen in.</p>`;
  h += `<p class="note">Het warmste uur van een heldere zomerdag (${nv(P.settings.tSummer, 0)} °C buiten om 15 uur, binnen ${nv(P.settings.tCool, 0)} °C). Vergelijk met het <b>voelbare</b> koelvermogen van de afgifte: de rest van het totale koelvermogen gaat op aan het drogen van de lucht. De app rekent niet met de warmte die muren en vloeren opslaan, dus de werkelijke piek is meestal wat lager.</p></div>`;
  return h;
}
// the table under Resultaten
function coolResHtml() {
  if (!P.settings.coolOn) return '';
  const A = coolAll();
  const rows = A.per
    .map(x => {
      const p = x.k.peak,
        fc = fanCool(x.room);
      return `<tr><td>${esc(x.room.name)}</td><td>${fmtW(Math.max(0, p.total))} W</td><td>${hh(p.h)}</td><td>${fmtW(p.sun)} W</td><td>${x.k.Af > 0 ? fmtW(Math.max(0, p.total) / x.k.Af) : '–'}</td><td>${fc.W > 0 ? fmtW(fc.W) + ' W' : '–'}</td></tr>`;
    })
    .join('');
  return `<div class="sec"><h3>${tt('Koellast')}</h3>
    <div class="kcard"><div class="kh"><span>${tt('Hele huis')} · ${hh(A.peak.h)}</span><b>${fmt(A.peak.total / 1000, 2)} kW</b></div></div>
    <div class="tablewrap"><table class="calc"><thead><tr><th>${tt('Ruimte')}</th><th>${tt('Koellast')}</th><th>${tt('Uur')}</th><th>${tt('Zon')}</th><th>W/m²</th><th>${tt('Fancoils')}</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">Per ruimte het warmste uur; voor het hele huis het uur waarop alle ruimtes samen het meest vragen. Dat is meestal minder dan de som, omdat oost- en westgevels op verschillende uren de meeste zon krijgen. Ruimtes die je niet koelt, tellen hier wel mee.</p></div>`;
}

// cooling power (kW) of a heat pump at an outdoor temperature: straight between the points of the list, the nearest
// point outside them. key 'min' or 'max'; null when the list has no such value.
function coolAt(hp, t, key) {
  const kp = (hp && hp.koelen && Array.isArray(hp.koelen.punten) ? hp.koelen.punten : [])
    .filter(p => +p[key] > 0 && Number.isFinite(+p.buiten))
    .sort((a, b) => a.buiten - b.buiten);
  if (!kp.length) return null;
  if (t <= kp[0].buiten) return +kp[0][key];
  const last = kp[kp.length - 1];
  if (t >= last.buiten) return +last[key];
  const i = kp.findIndex(p => p.buiten >= t),
    a = kp[i - 1],
    b = kp[i];
  return +a[key] + ((+b[key] - +a[key]) * (t - a.buiten)) / (b.buiten - a.buiten);
}
// the heat pump when cooling, at the outdoor temperature of the summer day: enough cooling power for the peak, and does it
// have to switch on and off (cooling load below its smallest cooling power)?
function coolHpCheck() {
  const hp = curHp();
  if (!hp || !P.settings.coolOn) return null;
  const t = P.settings.tSummer,
    max = coolAt(hp, t, 'max'),
    min = coolAt(hp, t, 'min'),
    load = coolAll().peak.total / 1000;
  return { hp, t, max, min, load, short: max != null && max < load, cycles: min != null && load < min };
}
function coolHpHtml() {
  let h = `<div class="sec"><h3>${tt('Warmtepomp bij koelen')}</h3>`;
  const k = coolHpCheck();
  if (!k)
    return (
      h +
      `<p class="note">Kies onder <button class="crumb" data-act="gotab" data-tab="heat">${tt('Verwarmen')}</button> een warmtepomp.</p></div>`
    );
  const name = `${esc(k.hp.merk)} ${esc(k.hp.model)}`;
  if (k.max == null) return h + `<p class="note">Voor de ${name} staan geen koelgegevens in de lijst.</p></div>`;
  const aanv = nv(+k.hp.koelen.aanvoer || 18, 0);
  h += `<div class="kcard"><div class="kh"><span>${name} · ${nv(k.t, 0)} °C buiten, ${aanv} °C aanvoer</span><b>${k.min != null ? `${fmt(k.min, 1)} – ` : ''}${fmt(k.max, 1)} kW</b></div><div class="row">`;
  h += k.short
    ? `<span class="chip bad">⚠ koelt tot ${fmt(k.max, 1)} kW: ${fmt(k.load - k.max, 1)} kW te weinig</span>`
    : `<span class="chip ok">✓ koelt tot ${fmt(k.max, 1)} kW, genoeg voor ${fmt(k.load, 2)} kW</span>`;
  if (k.min != null)
    h += k.cycles
      ? `<span class="chip bad">⚠ kleinste vermogen ${fmt(k.min, 1)} kW: meer dan de koellast, hij gaat steeds aan en uit</span>`
      : `<span class="chip ok">✓ kan terug tot ${fmt(k.min, 1)} kW</span>`;
  h += `</div></div>`;
  h +=
    k.min == null
      ? `<p class="note">De fabrikant geeft geen kleinste koelvermogen op, dus de app kan niet zeggen bij welke koelvraag de warmtepomp aan en uit gaat.</p>`
      : `<p class="note">Een warmtepomp gaat aan en uit (pendelt) als het huis minder koude vraagt dan zijn kleinste koelvermogen. ${
          k.cycles
            ? 'Dat gebeurt hier zelfs op de warmste dag. Een kleinere warmtepomp past beter bij het koelen; anders moet de systeeminhoud de cycli lang genoeg maken.'
            : `Op de warmste dag is de koelvraag ${fmt(k.load, 2)} kW; op een gewone zomerdag is die veel kleiner. Zakt hij onder ${fmt(k.min, 1)} kW, dan gaat de warmtepomp aan en uit.`
        } Hoe lang hij dan minstens draait en hoe vaak hij start, hangt af van de <button class="crumb" data-act="jump" data-to="j-koelinhoud">${tt('systeeminhoud bij koelen')}</button>.</p>`;
  return h + '</div>';
}
// one line under Resultaten: the whole house and a link to Koelen
function coolSumHtml() {
  if (!P.settings.coolOn) return '';
  const A = coolAll();
  return `<div class="sec"><div class="kcard"><div class="kh"><span>${tt('Koellast')} · ${hh(A.peak.h)}</span><b>${fmt(A.peak.total / 1000, 2)} kW</b></div></div><p class="note">Per ruimte, met de warmtepomp en de inhoud bij koelen, onder <button class="crumb" data-act="gotab" data-tab="cool">${tt('Koelen')}</button>.</p></div>`;
}
