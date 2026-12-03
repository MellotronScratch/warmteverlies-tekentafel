// Berekening: laagopbouw (NEN-EN-ISO 6946), daken, transmissie, ventilatie en infiltratie per ruimte.
'use strict';
/* ---------- layer build-up (NEN-EN-ISO 6946, simplified) ---------- */
function airR(d, kind) {
  const t = AIR[kind === 'dak' ? 'up' : kind === 'vloer' ? 'down' : 'h'];
  d = Math.max(0, Math.min(300, d || 0));
  for (let i = 1; i < t.length; i++) {
    if (d <= t[i][0]) {
      const [d0, r0] = t[i - 1],
        [d1, r1] = t[i];
      return r0 + ((r1 - r0) * (d - d0)) / (d1 - d0);
    }
  }
  return t[t.length - 1][1];
}
// a layer counts now unless it is switched off or only added by the measure; after the measure unless it is
// switched off or removed by the measure (for instance the air cavity that is filled)
const layerIn = (l, after) => !l.off && l.meas !== (after ? 'gone' : 'new');
const hasMeas = c => c.mode === 'lagen' && (c.layers || []).some(l => !l.off && l.meas);
function calcLayers(c, p, after) {
  p = p || P;
  const mat = id => p.materials.find(m => m.id === id);
  const rs = RS[c.kind] || RS.wand;
  const rsi = rs[0];
  let rse = c.inner ? rsi : rs[1];
  // layers that do not count in this situation are left out entirely, as if they were not there
  const L = (c.layers || []).filter(l => layerIn(l, after));
  const vi = L.findIndex(l => {
    const m = mat(l.mid);
    return m && m.type === 'spouw' && l.vent !== 'niet';
  });
  const mode = vi >= 0 ? L[vi].vent : '';
  let cut = L.length;
  if (mode === 'sterk') {
    cut = vi;
    rse = rsi;
  }
  const Rm = (m, l) => {
    if (!m) return 0;
    if (m.type === 'lambda') return m.lambda > 0 ? l.d / 1000 / m.lambda : 0;
    if (m.type === 'R') return m.R || 0;
    return airR(l.d, c.kind);
  };
  const rows = L.map((l, i) => {
    const m = mat(l.mid);
    let rp = Rm(m, l);
    if (mode === 'zwak' && i === vi) rp /= 2;
    let rm = null,
      f = 0;
    if (l.mix && m && m.type === 'lambda') {
      const mm = mat(l.mix.mid);
      if (mm && mm.type === 'lambda') {
        rm = Rm(mm, l);
        f = Math.max(0, Math.min(100, l.mix.pct)) / 100;
      }
    }
    const req = rm == null || f === 0 ? rp : 1 / ((1 - f) / (rp || 1e-9) + f / (rm || 1e-9));
    return { rp, rm, f, req, active: i < cut };
  });
  if (mode === 'zwak') {
    const outer = rows.filter((r, i) => i > vi);
    const s = outer.reduce((a, r) => a + r.req, 0);
    if (s > 0.15) {
      const k = 0.15 / s;
      outer.forEach(r => {
        r.rp *= k;
        r.req *= k;
        if (r.rm != null) r.rm *= k;
      });
    }
  }
  const act = rows.filter(r => r.active);
  const Rlo = rsi + rse + act.reduce((a, r) => a + r.req, 0);
  const M = act.filter(r => r.rm != null && r.f > 0).slice(0, 6);
  let Rup = Rlo;
  if (M.length) {
    const base = rsi + rse + act.filter(r => !M.includes(r)).reduce((a, r) => a + r.rp, 0);
    let inv = 0;
    for (let b = 0; b < 1 << M.length; b++) {
      let fr = 1,
        R = base;
      M.forEach((r, k) => {
        if (b & (1 << k)) {
          fr *= r.f;
          R += r.rm;
        } else {
          fr *= 1 - r.f;
          R += r.rp;
        }
      });
      inv += fr / R;
    }
    Rup = 1 / inv;
  }
  const RT = M.length ? (Rup + Rlo) / 2 : Rlo;
  return {
    rsi,
    rse,
    RT,
    Rc: RT - rsi - rse,
    U: RT > 0 ? 1 / RT : NaN,
    Rup,
    Rlo,
    mixed: M.length > 0,
    mode,
    cut,
    layers: (c.layers || []).map(l => {
      if (!layerIn(l, after)) return { r: 0, active: false, out: true, off: !!l.off };
      const r = rows[L.indexOf(l)];
      return { r: r.req, active: r.active };
    })
  };
}
function syncU(c, p) {
  if (c.mode === 'lagen' && c.layers.length) {
    const r = calcLayers(c, p);
    if (Number.isFinite(r.U) && r.U > 0) c.U = Math.round(r.U * 10000) / 10000;
  }
}
// U-value after the user's own measure: from the layers marked as measure, or the U entered for after the measure
function measU(c, p) {
  if (hasMeas(c)) {
    const r = calcLayers(c, p, true);
    return Number.isFinite(r.U) && r.U > 0 ? Math.round(r.U * 10000) / 10000 : null;
  }
  return c.mode === 'U' && c.Una > 0 ? c.Una : null;
}
const matById = id => P.materials.find(m => m.id === id);

/* ---------- calculation ---------- */
function adjTemp(type, custom) {
  const S = P.settings;
  switch (type) {
    case 'buiten':
      return S.te;
    case 'grond':
      return S.tGround;
    case 'onverwarmd':
      return S.tUnheated;
    case 'buurwoning':
      return S.tNeighbour;
    case 'temp':
      return custom;
    default:
      return S.te;
  }
}
/* ---------- 2.5D: roof shape per room ----------
   z(p) = height of the ceiling/roof underside above the floor at plan point p.
   Ridge runs parallel to a chosen wall; s = coordinate perpendicular to the ridge.
   zadel: z = nok − k·|s − s_ridge|, eaves at the outer s of the room at knee height
   lessenaar: z rises from knee height at the low side
   room.height acts as a flat ceiling (hanenbalk) that caps z. */
const ROOF_TYPES = { plat: 'Plat plafond', zadel: 'Zadeldak', lessenaar: 'Lessenaarsdak' };
function roofOf(room) {
  const r = room.roof;
  if (!r || r.type === 'plat' || room.pts.length < 3) return null;
  const n = room.pts.length,
    ei = Math.max(0, Math.min(n - 1, r.edge | 0)),
    e = edge(room, ei);
  if (e.L < 1e-6) return null;
  const v = { x: -e.uy, y: e.ux },
    sOf = p => p.x * v.x + p.y * v.y,
    ss = room.pts.map(sOf),
    smin = Math.min(...ss),
    smax = Math.max(...ss);
  const k = Math.tan((Math.max(1, Math.min(80, +r.pitch || 45)) * Math.PI) / 180),
    knee = Math.max(0, +r.knee || 0),
    cap = r.flat ? room.height : Infinity; // flat ceiling (collar beam) or open to the ridge
  const base = { v, sOf, smin, smax, k, knee, cap, cosA: 1 / Math.sqrt(1 + k * k), u: { x: e.ux, y: e.uy } };
  if (r.type === 'zadel') {
    const sr = (smin + smax) / 2,
      nok = knee + k * (sr - smin);
    const wc = nok > cap ? (nok - cap) / k : 0;
    return {
      ...base,
      type: 'zadel',
      sr,
      nok,
      wc,
      crit: [sr, sr - wc, sr + wc, sr - nok / k, sr + nok / k],
      z: s => Math.max(0, Math.min(cap, nok - k * Math.abs(s - sr)))
    };
  }
  const lowMin = r.low !== 'max',
    nok = knee + k * (smax - smin);
  const sc = lowMin ? smin + (cap - knee) / k : smax - (cap - knee) / k;
  return {
    ...base,
    type: 'lessenaar',
    lowMin,
    nok,
    sc,
    crit: [sc, lowMin ? smin - knee / k : smax + knee / k],
    z: s => Math.max(0, Math.min(cap, lowMin ? knee + k * (s - smin) : knee + k * (smax - s)))
  };
}
// A vide or stairwell that runs up under a sloped roof (see videTop): the walls follow the roof of the room it takes
// that roof from, measured from the vide's own floor. Same shape as roofOf, only shifted in height; null otherwise.
function videRoof(room) {
  const vt = videTop(room);
  if (!vt || !vt.R) return null;
  const el = floorElev(),
    R = vt.R,
    dz = (el[vt.src.floorId] || 0) - (el[room.floorId] || 0);
  return { ...R, vide: true, nok: R.nok + dz, cap: R.cap + dz, z: s => dz + R.z(s) };
}
// the roof the walls of a room run up to: its own sloped roof, or that of a vide; null = flat at room.height
const wallRoof = room => roofOf(room) || videRoof(room);
// cut a polygon into strips at the kinks of a roof, so the height is linear within each strip
function roofStrips(pts, R) {
  const out = [];
  let cur = pts;
  [...R.crit]
    .sort((a, b) => a - b)
    .forEach(c => {
      if (!cur.length) return;
      const lo = clipS(cur, R.sOf, c, true);
      if (lo.length) out.push(lo);
      cur = clipS(cur, R.sOf, c, false);
    });
  if (cur.length) out.push(cur);
  return out;
}
/* ---------- woonoppervlak (gebruiksoppervlakte wonen, simplified after NEN 2580) ----------
   Only rooms that count as living space (not a meter cupboard, technical room or crawl space; room.go overrides the
   guess), and under a sloped roof only the part where the room is at least 1.5 m high. */
const GO_HMIN = 1.5;
const GO_SKIP = /meter\s*kast|techni|install|cv[- ]?(ruimte|kast|hok|kamer)|stookhok|ketel|koof|schacht|kruip/i;
const goGuess = room => room.heated !== false && !GO_SKIP.test(room.name || '');
const inLiving = room => (typeof room.go === 'boolean' ? room.go : goGuess(room));
// plan area where the height under the roof R is at least h (R's height is linear within each strip)
function areaAbove(pts, R, h) {
  return roofStrips(pts, R).reduce((a, q) => {
    const ss = q.map(R.sOf),
      s0 = Math.min(...ss),
      s1 = Math.max(...ss),
      z0 = R.z(s0),
      z1 = R.z(s1);
    if (Math.max(z0, z1) < h - 1e-9) return a;
    let poly = q;
    if (Math.min(z0, z1) < h && Math.abs(z1 - z0) > 1e-9)
      poly = clipS(q, R.sOf, s0 + ((h - z0) * (s1 - s0)) / (z1 - z0), z1 < z0);
    return a + (poly.length ? Math.abs(polyArea(poly)) : 0);
  }, 0);
}
function livingArea(room) {
  if (!inLiving(room)) return 0;
  const R = wallRoof(room);
  if (R) return areaAbove(room.pts, R, GO_HMIN);
  return room.height >= GO_HMIN ? Math.abs(polyArea(room.pts)) : 0;
}
// wall area between t0 and t1 along edge e: exact for piecewise-linear heights
function wallArea(room, e, t0, t1, R) {
  if (t1 <= t0) return 0;
  if (R === undefined) R = wallRoof(room);
  if (!R) return (t1 - t0) * room.height;
  const sa = R.sOf(e.a),
    ds = e.ux * R.v.x + e.uy * R.v.y,
    zt = t => R.z(sa + ds * t);
  if (Math.abs(ds) < 1e-9) return (t1 - t0) * zt(t0);
  const ts = [t0, t1, ...R.crit.map(c => (c - sa) / ds).filter(t => t > t0 && t < t1)].sort((a, b) => a - b);
  let A = 0;
  for (let i = 1; i < ts.length; i++) A += ((zt(ts[i - 1]) + zt(ts[i])) / 2) * (ts[i] - ts[i - 1]);
  return A;
}
// keep the part of a polygon on one side of the line s = c (Sutherland–Hodgman; area stays correct for concave shapes)
function clipS(pts, sOf, c, keepBelow) {
  const out = [],
    inn = p => (keepBelow ? sOf(p) <= c + 1e-9 : sOf(p) >= c - 1e-9);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length],
      ia = inn(a),
      ib = inn(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const sa = sOf(a),
        sb = sOf(b),
        t = (c - sa) / (sb - sa);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out.length >= 3 ? out : [];
}
// horizontal regions of the top: sloped roof planes and the flat ceiling, each with projected area and mean height
function roofParts(room) {
  const R = roofOf(room);
  if (!R) return null;
  const pts = room.pts,
    sOf = R.sOf;
  const reg = (poly, kind) => {
    const A = Math.abs(polyArea(poly));
    if (A < 1e-6) return null;
    const c = centroid(poly);
    return { kind, A, z: R.z(sOf(c)), poly };
  };
  const out = [];
  if (R.type === 'zadel') {
    const lo = R.sr - R.wc,
      hi = R.sr + R.wc;
    out.push(reg(clipS(pts, sOf, lo, true), 'slope'), reg(clipS(pts, sOf, hi, false), 'slope'));
    if (R.wc > 0) out.push(reg(clipS(clipS(pts, sOf, lo, false), sOf, hi, true), 'cap'));
  } else {
    const inside = R.sc > R.smin && R.sc < R.smax;
    if (!inside && ((R.lowMin && R.sc >= R.smax) || (!R.lowMin && R.sc <= R.smin))) out.push(reg(pts, 'slope'));
    else if (!inside) out.push(reg(pts, 'cap'));
    else {
      out.push(reg(clipS(pts, sOf, R.sc, R.lowMin), 'slope'), reg(clipS(pts, sOf, R.sc, !R.lowMin), 'cap'));
    }
  }
  return { R, parts: out.filter(Boolean) };
}
/* ---------- knee walls (knieschotten) under a sloped roof ----------
   room.roof.kneeOn / kneeH: a low partition under the slope at height kneeH (often with a hatch, storage behind it).
   Only for the drawing: a dashed line in the plan, a panel in 2.5D, and a place to start and end walls. The space behind
   lies inside the insulated envelope, so the calculation does not change. */
function kneeLines(room) {
  const r = room.roof,
    R = roofOf(room);
  if (!R || !r.kneeOn || !(r.kneeH > R.knee + 0.01) || r.kneeH >= Math.min(R.cap, R.nok) - 0.05) return { R, cs: [] };
  const d = (r.kneeH - R.knee) / R.k; // horizontal distance from the outer wall
  const cs =
    R.type === 'zadel'
      ? [
          { c: R.smin + d, keepBelow: false },
          { c: R.smax - d, keepBelow: true }
        ]
      : [R.lowMin ? { c: R.smin + d, keepBelow: false } : { c: R.smax - d, keepBelow: true }];
  return { R, d, cs: cs.filter(x => x.c > R.smin + 1e-3 && x.c < R.smax - 1e-3) };
}
// the plan segments of the knee walls (for drawing and snapping)
const kneeSegs = room => {
  const K = kneeLines(room);
  return K.cs.map(k => lineAcross(room, K.R, k.c)).filter(Boolean);
};
// horizontal depth of a dormer: from its front to where its flat roof meets the slope
const dormerDepth = (room, it) => {
  const R = roofOf(room);
  return R ? Math.max(0, it.hf) / R.k : 0;
};
// where roof windows and dormers sit, in the plan and in height (z above the floor of the room).
// it.u = centre along the ridge (m from the start of the roof), it.d = distance from the eave:
// along the slope to the bottom of a roof window, horizontally to the front of a dormer. Both optional (automatic).
function slopeFrame(R, n) {
  if (R.type === 'zadel') {
    const wc = R.wc || 0;
    return n === 0 ? { se: R.smin, dir: 1, st: R.sr - wc } : { se: R.smax, dir: -1, st: R.sr + wc };
  }
  const inside = R.sc > R.smin && R.sc < R.smax;
  return R.lowMin
    ? { se: R.smin, dir: 1, st: inside ? R.sc : R.smax }
    : { se: R.smax, dir: -1, st: inside ? R.sc : R.smin };
}
function roofItemGeom(room) {
  const R = roofOf(room),
    items = (room.roof && room.roof.items) || [];
  if (!R || !items.length) return [];
  const us = room.pts.map(p => p.x * R.u.x + p.y * R.u.y),
    umin = Math.min(...us),
    umax = Math.max(...us),
    nS = R.type === 'zadel' ? 2 : 1;
  const W = (s, u) => ({ x: R.v.x * s + R.u.x * u, y: R.v.y * s + R.u.y * u });
  const out = [];
  for (let n = 0; n < nS; n++) {
    const F = slopeFrame(R, n),
      span = Math.abs(F.st - F.se),
      mine = items.filter(it => Math.min(nS - 1, it.slope | 0) === n);
    mine.forEach((it, k) => {
      const uc = Number.isFinite(it.u) ? umin + it.u : umin + ((k + 0.5) * (umax - umin)) / mine.length,
        u0 = uc - it.w / 2,
        u1 = uc + it.w / 2,
        g = { it, uc: uc - umin, polys: [], plan: [] };
      if (it.kind === 'raam') {
        const len = span / R.cosA,
          d = Number.isFinite(it.d) ? it.d : Math.max(0, (len - it.h) / 2),
          sa = F.se + F.dir * d * R.cosA,
          sb = F.se + F.dir * (d + it.h) * R.cosA;
        g.d = d;
        const q = [W(sa, u0), W(sa, u1), W(sb, u1), W(sb, u0)];
        g.polys.push({ kind: 'glass', pts: q.map((p, i) => ({ ...p, z: R.z(i < 2 ? sa : sb) })) });
        g.plan = q;
      } else {
        const D = Math.max(0, it.hf) / R.k,
          f = Number.isFinite(it.d) ? it.d : Math.max(0.1, (span - D) * 0.35),
          sf = F.se + F.dir * f,
          sb = sf + F.dir * D,
          zb = R.z(sf),
          zt = zb + it.hf;
        g.d = f;
        const P0 = W(sf, u0),
          P1 = W(sf, u1),
          B0 = W(sb, u0),
          B1 = W(sb, u1);
        g.polys.push({
          kind: 'wall',
          pts: [
            { ...P0, z: zb },
            { ...P1, z: zb },
            { ...P1, z: zt },
            { ...P0, z: zt }
          ]
        });
        const ww = Math.min(it.winw, it.w - 0.1),
          wh = Math.min(it.winh, it.hf - 0.1);
        if (ww > 0 && wh > 0) {
          const a = uc - ww / 2,
            b = uc + ww / 2,
            z0 = zb + (it.hf - wh) / 2;
          g.polys.push({
            kind: 'glass',
            pts: [
              { ...W(sf, a), z: z0 },
              { ...W(sf, b), z: z0 },
              { ...W(sf, b), z: z0 + wh },
              { ...W(sf, a), z: z0 + wh }
            ]
          });
        }
        g.polys.push({
          kind: 'wall',
          pts: [
            { ...P0, z: zb },
            { ...P0, z: zt },
            { ...B0, z: zt }
          ]
        });
        g.polys.push({
          kind: 'wall',
          pts: [
            { ...P1, z: zb },
            { ...P1, z: zt },
            { ...B1, z: zt }
          ]
        });
        g.polys.push({
          kind: 'roof',
          pts: [
            { ...P0, z: zt },
            { ...P1, z: zt },
            { ...B1, z: zt },
            { ...B0, z: zt }
          ]
        });
        g.plan = [P0, P1, B1, B0];
      }
      out.push(g);
    });
  }
  return out;
}
function roomVolume(room) {
  const rp = roofParts(room);
  const Af = Math.abs(polyArea(room.pts));
  if (!rp) {
    const V = videRoof(room);
    // a vide under a sloped roof: the height is linear within each strip, so area × height at its centre is exact
    return V
      ? roofStrips(room.pts, V).reduce((a, q) => a + Math.abs(polyArea(q)) * V.z(V.sOf(centroid(q))), 0)
      : Af * room.height;
  }
  // dormers add a wedge of ½ · w · D · hf
  const extra = (room.roof.items || [])
    .filter(it => it.kind === 'kapel')
    .reduce((a, it) => a + 0.5 * it.w * dormerDepth(room, it) * it.hf, 0);
  return rp.parts.reduce((a, p) => a + p.A * p.z, 0) + extra;
}
// wall pieces of one segment: per neighbouring room (auto) and the rest, each with length and real area
function wallParts(room, i, s0, s1, nb, R) {
  if (spans(room)) return wallPartsSpan(room, i, s0, s1, nb, R);
  const e = edge(room, i),
    parts = [],
    all = [];
  nb.forEach(n => {
    const iv = n.ivs.map(v => [Math.max(s0, v[0]), Math.min(s1, v[1])]).filter(v => v[1] - v[0] > 1e-6);
    const len = iv.reduce((a, v) => a + v[1] - v[0], 0);
    if (len > 0.005) {
      parts.push({ room: n.room, len, A: iv.reduce((a, v) => a + wallArea(room, e, v[0], v[1], R), 0) });
      all.push(...iv);
    }
  });
  let cur = s0,
    rl = 0,
    ra = 0;
  mergeIv(all).forEach(v => {
    if (v[0] > cur) {
      rl += v[0] - cur;
      ra += wallArea(room, e, cur, v[0], R);
    }
    cur = Math.max(cur, v[1]);
  });
  if (s1 > cur) {
    rl += s1 - cur;
    ra += wallArea(room, e, cur, s1, R);
  }
  if (rl > 0.005) parts.push({ room: null, len: rl, A: ra });
  return parts;
}
function wallPartsSpan(room, i, s0, s1, nb, R) {
  const e = edge(room, i),
    gross = wallArea(room, e, s0, s1, R),
    parts = [],
    el = R && R.vide ? floorElev() : null;
  let sum = 0;
  nb.forEach(n => {
    const iv = n.ivs.map(v => [Math.max(s0, v[0]), Math.min(s1, v[1])]).filter(v => v[1] - v[0] > 1e-6);
    const len = iv.reduce((a, v) => a + v[1] - v[0], 0);
    if (len > 0.005) {
      // a vide up to the roof, next to a room under a sloped roof (an attic): that room runs up to the roof as well,
      // so the whole wall above its floor borders it, not just its height at the eaves
      const dz = el && roofOf(n.room) ? (el[n.room.floorId] || 0) - (el[room.floorId] || 0) : null,
        A =
          dz !== null
            ? iv.reduce((a, v) => a + Math.max(0, wallArea(room, e, v[0], v[1], R) - (v[1] - v[0]) * dz), 0)
            : len * Math.min(n.room.height, room.height);
      parts.push({ room: n.room, len, A });
      sum += A;
    }
  });
  if (sum > gross && sum > 0) {
    const k = gross / sum;
    parts.forEach(p => (p.A *= k));
    sum = gross;
  }
  if (gross - sum > 0.005) parts.push({ room: null, len: s1 - s0, A: gross - sum });
  return parts;
}
function transLines(room) {
  const S = P.settings,
    ti = room.temp,
    lines = [],
    R = wallRoof(room);
  let missing = 0;
  const push = o => {
    const c = o.con;
    const U = c ? c.U : NaN;
    const Ueff = Number.isFinite(U) ? U + (DU_TYPES.has(o.type) ? S.dU : 0) : NaN;
    const dT = ti - o.t;
    const phi = o.A * Ueff * dT;
    if (!c && o.A > 0.0001) missing++;
    lines.push({
      label: o.label,
      sub: o.sub,
      A: o.A,
      U,
      Ueff,
      dT,
      phi: Number.isFinite(phi) ? phi : 0,
      miss: !c,
      type: o.type,
      w: o.w,
      s: o.s,
      group: o.group,
      cid: c ? c.id : '',
      nb: o.nb || null,
      t: o.t,
      ri: o.ri || false,
      ...(o.oid ? { oid: o.oid, vr: !!o.vr } : {})
    });
  };
  room.pts.forEach((_, i) => {
    const w = room.walls[i];
    const b = bounds(room, i);
    const nb = neighbourIntervals(room, i);
    w.segs.forEach((sg, j) => {
      const s0 = b[j],
        s1 = b[j + 1],
        len = s1 - s0;
      const vide = spans(room),
        adj = vide && sg.adj === 'open' ? 'auto' : sg.adj; // a vide decides open or closed per floor, see below
      if (len <= 1e-4 || (sg.adj === 'open' && !vide)) return; // open connection: no wall, no loss
      const con = conById(sg.cid);
      const nm = 'Wand ' + (i + 1) + (w.segs.length > 1 ? LET[j] || j : '');
      // a window or door loses heat to whatever lies behind it at its own place: outside, or the room next door (an inner door)
      const lay = adj === 'auto' && sg.adj !== 'open' ? opLayout(room, i, j) : [];
      const target = o => {
        if (adj !== 'auto') return { t: adjTemp(adj, sg.adjT), type: adj, key: 'adj', lab: ADJ[adj].toLowerCase() };
        const it = lay.find(x => x.o === o),
          tc = it ? (it.t0 + it.t1) / 2 : (s0 + s1) / 2,
          n = nb.find(n => n.ivs.some(v => tc >= v[0] - 1e-6 && tc <= v[1] + 1e-6));
        return n
          ? { t: n.room.temp, type: 'ruimte', key: n.room.id, lab: n.room.name }
          : { t: S.te, type: 'buiten', key: 'buiten', lab: 'buiten' };
      };
      const opA = {};
      (sg.adj === 'open' ? [] : sg.openings).forEach(o => {
        const A = Math.max(0, o.w * o.h),
          tg = target(o);
        opA[tg.key] = (opA[tg.key] || 0) + A;
        push({
          label: nm + ' · ' + (o.name || 'Opening'),
          sub: ((conById(o.cid) || {}).name || 'geen constructie') + ' → ' + tg.lab,
          A,
          con: conById(o.cid),
          t: tg.t,
          type: tg.type,
          w: i,
          s: j,
          group: 'open',
          oid: o.id,
          vr: !!o.vr
        });
      });
      let parts = [];
      if (adj === 'auto')
        parts = wallParts(room, i, s0, s1, nb, R).map(p =>
          p.room
            ? { len: p.len, A: p.A, t: p.room.temp, type: 'ruimte', lab: p.room.name, key: p.room.id }
            : { len: p.len, A: p.A, t: S.te, type: 'buiten', lab: 'buiten', key: 'buiten' }
        );
      else
        parts.push({
          len,
          A: wallArea(room, edge(room, i), s0, s1, R),
          t: adjTemp(adj, sg.adjT),
          type: adj,
          lab: ADJ[adj].toLowerCase(),
          key: 'adj'
        });
      // a vide: the pieces next to a room that is open towards the vide on its floor are no wall
      if (vide && adj === 'auto')
        parts = parts
          .map(p => {
            const o = p.type === 'ruimte' && getRoom(p.key),
              f = o ? videOpenShare(room, i, s0, s1, o) : 0;
            return f > 0 ? { ...p, A: p.A * (1 - f), len: p.len * (1 - f) } : p;
          })
          .filter(p => p.A > 1e-4);
      // the opening comes off the wall part it sits in; whatever does not fit there comes off the rest of the wall
      let rem = 0;
      Object.entries(opA).forEach(([k, A]) => {
        const p = parts.find(x => x.key === k);
        const d = p ? Math.min(p.A, A) : 0;
        if (p) p.A -= d;
        rem += A - d;
      });
      for (const p of parts) {
        const d = Math.min(p.A, rem);
        p.A -= d;
        rem -= d;
      }
      parts.forEach(p =>
        push({
          label: nm,
          sub: (con ? con.name : 'geen constructie') + ' → ' + p.lab,
          A: p.A,
          con,
          t: p.t,
          type: p.type,
          w: i,
          s: j,
          group: 'wall'
        })
      );
    });
  });
  const Af = Math.abs(polyArea(room.pts));
  const topLine = (k, lab, A, extra, poly) => {
    const s = room[k];
    if (!s || A < 1e-4) return;
    const con = conById(s.cid),
      cn = (con || {}).name || 'geen constructie';
    if (s.adj === 'auto' && k !== 'roof') {
      // what lies below / above follows from the drawing of the storey below / above
      const nb = surfNeighbours(room, k, poly || room.pts);
      // with nothing drawn: ground under the lowest storey, the unheated space under the ridge above a flat ceiling under a sloped roof, otherwise outside
      // under the lowest storey, or above a crawl space / basement where nothing is drawn: the ground
      const belowF = P.floors[levelsOf(room)[0] - 1],
        rest = k === 'floor' ? (nb && !(belowF && belowF.below) ? 'buiten' : 'grond') : poly ? 'onverwarmd' : 'buiten',
        restLab =
          ADJ[rest].toLowerCase() +
          (nb && k === 'floor' ? ' (niets eronder)' : nb && rest === 'buiten' ? ' (niets erboven)' : '');
      const list = nb || [],
        sum = list.reduce((a, n) => a + n.A, 0),
        f = sum > A ? A / sum : 1;
      list.forEach(n =>
        push({
          label: lab,
          sub: cn + ' → ' + n.room.name + (extra || ''),
          A: n.A * f,
          con,
          t: n.room.temp,
          type: 'ruimte',
          group: k,
          nb: n.room.id
        })
      );
      // the part with nothing above / below (a flat roof, an overhang) may have its own construction
      const conOut = rest !== 'grond' && s.cidOut ? conById(s.cidOut) || con : con,
        cnOut = (conOut || {}).name || 'geen constructie';
      if (A - sum * f > 0.01)
        push({
          label: lab,
          sub: cnOut + ' → ' + restLab + (extra || ''),
          A: A - sum * f,
          con: conOut,
          t: adjTemp(rest),
          type: rest,
          group: k
        });
      return;
    }
    push({
      label: lab,
      sub: cn + ' → ' + ADJ[s.adj].toLowerCase() + (extra || ''),
      A,
      con,
      t: adjTemp(s.adj, s.t),
      type: s.adj,
      group: k
    });
  };
  topLine('floor', 'Vloer', Af);
  const rp = roofParts(room);
  const vt = !rp ? videTop(room) : null;
  if (vt && vt.src) {
    // a vide up to the roof: the same roof as the sloped room next to it, so the surface is the floor area / cos(pitch)
    const sr = vt.src.roof,
      con = conById(sr.cid);
    push({
      label: 'Dak (zoals ' + vt.src.name + ')',
      sub:
        ((con || {}).name || 'geen constructie') +
        ' → ' +
        ADJ[sr.adj].toLowerCase() +
        ` · ${fmt(Af, 1)} m² horizontaal, helling ${nv(sr.pitch, 0)}°`,
      A: Af / vt.R.cosA,
      con,
      t: adjTemp(sr.adj, sr.t),
      type: sr.adj,
      group: 'roof'
    });
  } else if (vt) {
    // a vide up to a flat roof
    const con = conById(room.ceil.cid);
    push({
      label: 'Dak',
      sub: ((con || {}).name || 'geen constructie') + ' → buiten (plat dak)',
      A: Af,
      con,
      t: S.te,
      type: 'buiten',
      group: 'ceil'
    });
  } else if (!rp) topLine('ceil', 'Plafond / dak', Af);
  else {
    const slopes = rp.parts.filter(p => p.kind === 'slope'),
      cap = rp.parts.filter(p => p.kind === 'cap').reduce((a, p) => a + p.A, 0);
    // roof windows and dormers take their area out of the slope they sit in
    const rf = room.roof,
      tR = adjTemp(rf.adj, rf.t),
      items = rf.items || [];
    slopes.forEach((p, n) => {
      const lab = slopes.length > 1 ? `Dakvlak ${n + 1}` : 'Dakvlak',
        mine = items.filter(it => Math.min(slopes.length - 1, it.slope | 0) === n);
      let off = 0;
      mine.forEach(it => {
        if (it.kind === 'raam') {
          const A = Math.max(0, it.w * it.h),
            con = conById(it.cid);
          off += A;
          push({
            label: lab + ' · ' + (it.name || 'Dakraam'),
            sub: ((con || {}).name || 'geen constructie') + ' → ' + ADJ[rf.adj].toLowerCase(),
            A,
            con,
            t: tR,
            type: rf.adj,
            group: 'open',
            ri: true
          });
        } else {
          // dormer: front wall w × hf with a window, two triangular cheeks, a flat roof w × D; D follows from the pitch
          const D = dormerDepth(room, it),
            win = Math.max(0, Math.min(it.winw * it.winh, it.w * it.hf)),
            cw = conById(it.cidW),
            cr = conById(it.cidR),
            cg = conById(it.wincid),
            nm = (it.name || 'Dakkapel') + ' · ';
          off += (it.w * D) / rp.R.cosA;
          const ln = (part, A, con, group) =>
            A > 1e-4 &&
            push({
              label: lab + ' · ' + nm + part,
              sub: ((con || {}).name || 'geen constructie') + ' → ' + ADJ[rf.adj].toLowerCase(),
              A,
              con,
              t: tR,
              type: rf.adj,
              group,
              ri: true
            });
          ln('voorkant', it.w * it.hf - win, cw, 'roof');
          ln('raam', win, cg, 'open');
          ln('zijwangen', D * it.hf, cw, 'roof');
          ln('plat dak', it.w * D, cr, 'roof');
        }
      });
      topLine(
        'roof',
        lab,
        Math.max(0, p.A / rp.R.cosA - off),
        ` · ${fmt(p.A, 1)} m² horizontaal, helling ${nv(rf.pitch, 0)}°${off > 0 ? `, min ${fmt(off, 1)} m² voor dakramen en dakkapellen` : ''}`
      );
    });
    const capPolys = rp.parts.filter(p => p.kind === 'cap');
    capPolys.forEach(p => topLine('ceil', 'Vlak plafond', p.A, '', p.poly));
  }
  return { lines, missing, Af };
}
const envOf = t => t.lines.filter(l => l.type === 'buiten').reduce((a, l) => a + l.A, 0);
function supplyTemp() {
  const S = P.settings;
  return S.ventSys === 'D' ? S.te + S.eta * (S.tRet - S.te) : S.te;
}
function infTotal() {
  const S = P.settings;
  const Ag = P.rooms.filter(r => r.heated !== false).reduce((a, r) => a + Math.abs(polyArea(r.pts)), 0);
  return { Ag, q: 0.46 * S.qv10 * Ag * S.fInf * 3.6 };
} // m³/h
// infiltration and an unbalanced fan overlap: an extract fan draws part of its air through the same leaks. Combined
// with the superposition rule from ASHRAE Fundamentals, Q = Qbalanced + √(Qunbalanced² + Qinfiltration²); the
// infiltration of each room is scaled by the share that is left on top of the fans. With balanced ventilation (D)
// the factor is 1.
let _infKey = '',
  _inf = null;
function infOverlap() {
  const S = P.settings,
    H = P.rooms.filter(r => r.heated !== false);
  const key = JSON.stringify([
    S.ventSys,
    S.infMode,
    S.qv10,
    S.fInf,
    S.nInf,
    H.map(r => [r.sup, r.ext, r.pts, r.height, r.spanTo])
  ]);
  if (key === _infKey) return _inf;
  const sup = H.reduce((a, r) => a + r.sup, 0),
    ext = H.reduce((a, r) => a + r.ext, 0),
    // with natural supply (A, C) all extract air is unbalanced; with D the difference between supply and extract
    un = S.ventSys === 'D' ? Math.abs(sup - ext) : ext,
    inf = S.infMode === 'qv10' ? infTotal().q : H.reduce((a, r) => a + (S.nInf || 0) * roomVolume(r), 0),
    extra = un > 0 && inf > 0 ? Math.sqrt(un * un + inf * inf) - un : inf;
  _infKey = key;
  _inf = { un, inf, extra, f: inf > 0 ? extra / inf : 1 };
  return _inf;
}
function calcRoom(room) {
  const S = P.settings,
    ti = room.temp;
  if (room.heated === false) {
    // unheated (crawl space, basement): not part of the heat demand; neighbours use its temperature
    const Af = Math.abs(polyArea(room.pts));
    return {
      lines: [],
      trans: 0,
      vent: 0,
      inf: 0,
      total: 0,
      Af,
      V: roomVolume(room),
      missing: 0,
      env: 0,
      qi: 0,
      ts: supplyTemp(),
      qo: 0,
      phiS: 0,
      phiO: 0,
      tin: [],
      air: airBalance(room),
      unheated: true
    };
  }
  const t = transLines(room);
  const { lines, missing, Af } = t;
  const V = roomVolume(room);
  const trans = lines.reduce((a, l) => a + l.phi, 0);
  // ventilation: supply air at supply temperature; transfer air from other rooms at their temperature;
  // whatever is still missing to cover extract + outgoing transfer comes from "the rest of the house" at tRet
  const ts = supplyTemp(),
    air = airBalance(room);
  const phiS = RHOC * supOf(room) * (ti - ts);
  const tin = air.tin.map(t => ({ ...t, phi: RHOC * t.q * (ti - t.room.temp) }));
  const qo = air.rest,
    phiO = RHOC * qo * (ti - S.tRet) + tin.reduce((a, t) => a + t.phi, 0);
  // infiltration: qv10 → qi = 0,46 · qv10 · Ag · f, spread over rooms by area of envelope to outside
  const env = envOf(t);
  let qi;
  if (S.infMode === 'qv10') {
    const tot = infTotal();
    const envAll = P.rooms.reduce((a, r) => a + (r === room ? env : r.heated === false ? 0 : envOf(transLines(r))), 0);
    qi = envAll > 0 ? (tot.q * env) / envAll : tot.Ag > 0 ? (tot.q * Af) / tot.Ag : 0;
  } else qi = (S.nInf || 0) * V;
  qi *= infOverlap().f;
  const inf = RHOC * qi * (ti - S.te),
    vent = phiS + phiO;
  return { lines, trans, vent, inf, total: trans + vent + inf, Af, V, missing, env, qi, ts, qo, phiS, phiO, tin, air };
}
// breakdown for the bars: opaque fabric, glazing/doors, air (ventilation + infiltration)
function brk(c) {
  let fab = 0,
    gla = 0;
  c.lines.forEach(l => {
    if (l.group === 'open') gla += Math.max(0, l.phi);
    else fab += Math.max(0, l.phi);
  });
  return { fab, gla, air: Math.max(0, c.vent) + Math.max(0, c.inf) };
}
function segHtml(c, legend) {
  const b = brk(c),
    t = b.fab + b.gla + b.air;
  if (t <= 0) return '';
  const parts = [
    ['fab', '--seg-fabric', 'Schil'],
    ['gla', '--seg-glass', 'Ramen en deuren'],
    ['air', '--seg-air', 'Lucht']
  ];
  return (
    `<div class="segbar" role="img" aria-label="Schil ${fmt(b.fab / 1000, 2)} kW, ramen ${fmt(b.gla / 1000, 2)} kW, lucht ${fmt(b.air / 1000, 2)} kW">${parts.map(([k, col]) => (b[k] > 0 ? `<i style="flex:${b[k] / t} 0 0;background:var(${col})"></i>` : '')).join('')}</div>` +
    (legend
      ? `<div class="seglegend">${parts.map(([k, col, lab]) => `<span style="--c:var(${col})">${lab} ${fmt(b[k] / 1000, 2)}</span>`).join('')}</div>`
      : '')
  );
}
/* ---------- air flows between rooms ----------
   Per room: room.flowTo = the room the air flows over to (via a door gap, grille or open connection). The amount follows
   by itself: what is left after the room's own extraction, including what flows in from other rooms. Manual transfers
   (P.transfers, advanced) are counted as well. */
let _flowKey = '',
  _flows = [];
// with natural supply (A, C) everything that is extracted comes in from outside, whichever grille it passes. Supply
// not entered per room is spread as outside air: over the window grilles to outside, by window width (rooms with their
// own supply entered first left out), and without grilles over the heated rooms without extraction, by floor area
// width of the window grilles to outside in a room (m)
const grilleW = r =>
  transLines(r)
    .lines.filter(l => l.vr && l.type === 'buiten')
    .reduce((a, l) => {
      const o = r.walls.flatMap(w => w.segs.flatMap(s => s.openings)).find(x => x.id === l.oid);
      return a + (o ? o.w : 0);
    }, 0);
let _autoKey = '',
  _auto = {},
  _autoVia = '';
function autoSupply() {
  const S = P.settings,
    H = P.rooms.filter(r => r.heated !== false);
  const key = JSON.stringify([
    S.ventSys,
    H.map(r => [r.id, r.sup, r.ext, r.kind, r.pts]),
    P.rooms.map(r => [
      r.floorId,
      r.spanTo,
      r.pts,
      r.walls.map(w => [w.cuts, w.segs.map(s => [s.adj, s.openings.filter(o => o.vr).map(o => [o.w, o.at])])])
    ])
  ]);
  if (key === _autoKey) return _auto;
  _autoKey = key;
  _auto = {};
  _autoVia = '';
  const short = S.ventSys === 'D' ? 0 : H.reduce((a, r) => a + r.ext - r.sup, 0);
  if (short <= 0.5) return _auto;
  const G = H.map(r => ({ r, g: grilleW(r) })).filter(x => x.g > 0);
  if (G.length) {
    const own = G.filter(x => !(x.r.sup > 0)),
      use = own.length ? own : G,
      gw = use.reduce((a, x) => a + x.g, 0);
    use.forEach(x => (_auto[x.r.id] = Math.round(((short * x.g) / gw) * 10) / 10));
    _autoVia = 'rooster';
    return _auto;
  }
  _autoVia = 'opp';
  let to = H.filter(r => !(r.ext > 0) && r.kind === 'normaal');
  if (!to.length) to = H.filter(r => !(r.ext > 0));
  if (!to.length) to = H;
  const area = r => Math.abs(polyArea(r.pts)),
    A = to.reduce((a, r) => a + area(r), 0);
  to.forEach(r => (_auto[r.id] = Math.round((A > 0 ? (short * area(r)) / A : short / to.length) * 10) / 10));
  return _auto;
}
const autoSup = r => autoSupply()[r.id] || 0;
const autoVia = () => (autoSupply(), _autoVia); // 'rooster': over the window grilles, 'opp': by floor area
const supOf = r => r.sup + autoSup(r);
function airFlows() {
  const key = JSON.stringify([P.rooms.map(r => [r.id, r.sup, r.ext, r.flowTo]), P.transfers, autoSupply()]);
  if (key === _flowKey) return _flows;
  const manual = (P.transfers || []).filter(t => t.from !== t.to && t.q > 0 && getRoom(t.from) && getRoom(t.to));
  const auto = P.rooms
    .filter(r => r.flowTo && r.flowTo !== r.id && getRoom(r.flowTo))
    .map(r => ({ id: 'auto-' + r.id, from: r.id, to: r.flowTo, q: 0, auto: true }));
  // repeat so a chain (bedroom → landing → bathroom) settles; a loop stops after a fixed number of rounds
  for (let k = 0; k < P.rooms.length + 2; k++) {
    let changed = false;
    auto.forEach(t => {
      const r = getRoom(t.from),
        inn =
          supOf(r) +
          manual.filter(x => x.to === r.id).reduce((a, x) => a + x.q, 0) +
          auto.filter(x => x.to === r.id).reduce((a, x) => a + x.q, 0),
        out = r.ext + manual.filter(x => x.from === r.id).reduce((a, x) => a + x.q, 0),
        q = Math.max(0, Math.round((inn - out) * 10) / 10);
      if (q !== t.q) {
        t.q = q;
        changed = true;
      }
    });
    if (!changed) break;
  }
  _flowKey = key;
  _flows = manual.concat(auto.filter(t => t.q > 0));
  return _flows;
}
function airBalance(room) {
  const tr = airFlows();
  const tin = tr
    .filter(t => t.to === room.id)
    .map(t => ({ id: t.id, q: t.q, room: getRoom(t.from) }))
    .filter(t => t.room);
  const tout = tr
    .filter(t => t.from === room.id)
    .map(t => ({ id: t.id, q: t.q, room: getRoom(t.to) }))
    .filter(t => t.room);
  const qin = tin.reduce((a, t) => a + t.q, 0),
    qout = tout.reduce((a, t) => a + t.q, 0);
  const inn = supOf(room) + qin,
    out = room.ext + qout;
  return { tin, tout, qin, qout, inn, out, rest: Math.max(0, out - inn), surplus: Math.max(0, inn - out) };
}
/* ---------- crawl space ----------
   The temperature of a ventilated crawl space follows from its heat balance (NEN-EN-ISO 13370): heat comes in through the
   floor of the rooms above, and goes to the soil, through the foundation walls and with the ventilation air to outside.
     θ = (Σ A·U·θi above + A·Ug·θground + A·Ux·θe) / (Σ A·U above + A·Ug + A·Ux)
   Ug: the soil under the crawl space, with its cover; Ux: foundation walls above ground and ventilation. */
const CRAWL_W = 0.3, // m, thickness of the foundation walls
  CRAWL_H = 0.3, // m, height of the floor above the ground outside
  CRAWL_WIND = 4, // m/s, wind speed
  CRAWL_FW = 0.05, // wind shielding factor (average)
  CRAWL_UW = 2.0; // W/m²K, uninsulated foundation wall when no construction is given
const isCrawl = r => r.heated === false && (P.floors[floorIdx(r.floorId)] || {}).below === 'kruip';
const crawlOf = r => ({ ...CRAWL_DEF, ...(r.crawl || {}) });
function crawlBalance(r) {
  const S = P.settings,
    c = crawlOf(r),
    A = Math.abs(polyArea(r.pts));
  if (!(A > 0.01)) return null;
  // the floors of the rooms above that lie on this crawl space
  let UA = 0,
    UAT = 0;
  P.rooms.forEach(x => {
    if (x === r || x.heated === false) return;
    transLines(x)
      .lines.filter(l => l.group === 'floor' && l.nb === r.id && l.A > 0 && Number.isFinite(l.Ueff))
      .forEach(l => {
        UA += l.A * l.Ueff;
        UAT += l.A * l.Ueff * x.temp;
      });
  });
  if (!(UA > 0)) return null;
  // exposed perimeter and the U of the foundation walls: the walls of the crawl space towards outside
  const wl = transLines(r).lines.filter(l => l.group === 'wall' && l.type === 'buiten' && l.A > 0),
    hgt = Math.max(0.1, r.height || 0.6),
    Pe = Math.max(0.1, wl.reduce((a, l) => a + l.A, 0) / hgt),
    wA = wl.reduce((a, l) => a + l.A, 0),
    Uw = wA > 0 ? wl.reduce((a, l) => a + l.A * (Number.isFinite(l.U) ? l.U : CRAWL_UW), 0) / wA : CRAWL_UW,
    B = A / (0.5 * Pe),
    lam = CRAWL_SOIL[c.soil][1],
    lc = CRAWL_COVER[c.cover][1],
    Rg = lc > 0 ? c.coverD / 1000 / lc : 0,
    dg = CRAWL_W + lam * (0.17 + Rg + 0.04),
    Ug = dg < B ? ((2 * lam) / (Math.PI * B + dg)) * Math.log((Math.PI * B) / dg + 1) : lam / (0.457 * B + dg),
    eps = CRAWL_VENT[c.vent][1],
    Ux = (2 * CRAWL_H * Uw) / B + (1450 * eps * CRAWL_WIND * CRAWL_FW) / B,
    t = (UAT + A * Ug * S.tGround + A * Ux * S.te) / (UA + A * Ug + A * Ux);
  return { t, A, UA, Ug, Ux, B, Pe, Uw, lam, Rg, tg: S.tGround, te: S.te, ti: UAT / UA };
}
// crawl spaces with a calculated temperature get it as their room temperature, so everything that uses the
// temperature of the room below (floors, the drawing, the report) uses it
let _crawlKey = '';
function updateCrawlTemps() {
  if (!P || !P.rooms) return;
  const cs = P.rooms.filter(r => isCrawl(r) && crawlOf(r).auto);
  if (!cs.length) return;
  const key = JSON.stringify([
    P.settings.te,
    P.settings.tGround,
    P.settings.dU,
    P.rooms.map(r => [
      r.id,
      r.floorId,
      r.heated,
      r.heated === false ? 0 : r.temp,
      r.pts,
      r.floor,
      r.height,
      r.crawl,
      r.walls.map(w => [w.cuts, w.segs.map(s => [s.cid, s.adj])])
    ]),
    P.constructions.map(c => [c.id, c.U])
  ]);
  if (key === _crawlKey) return;
  _crawlKey = key;
  cs.forEach(r => {
    const b = crawlBalance(r);
    if (b && Number.isFinite(b.t)) r.temp = Math.round(b.t * 10) / 10;
  });
}
function calcAll() {
  updateCrawlTemps();
  const per = P.rooms.map(r => ({ room: r, c: calcRoom(r) }));
  return { per, total: per.reduce((a, x) => a + x.c.total, 0) };
}
