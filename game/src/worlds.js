// THE HOLLOW SUN — the KAIROS system: five worlds in decaying orbits
// around a black hole, one lost world, and the four legs of the chain.
// Positions are fixed (the map is a chart, not a simulation) so every
// shot, the live game, and the tests all draw the same sky.
export const KAIROS = { x: 905, y: 350, r: 78 };

export const WORLDS = [
  { id: 'ORIEL', name: 'ORIEL', x: 215, y: 480, r: 16, color: '#d9a441', note: 'DEPOT' },
  { id: 'CORVO', name: 'CORVO', x: 415, y: 205, r: 15, color: '#9d7bff', note: '' },
  { id: 'SEREN', name: 'SEREN', x: 590, y: 490, r: 17, color: '#e0789a', note: '' },
  { id: 'TALIS', name: 'TALIS', x: 740, y: 190, r: 14, color: '#c9b458', note: '' },
  { id: 'IBIS',  name: 'IBIS',  x: 1145, y: 420, r: 18, color: '#dfe6ff', note: 'THE CONVOY' },
];

// PYRE was eaten before the run began: a dark husk inside the band,
// 145 from the hole's centre — the proof the Surge is real.
export const PYRE = { x: 905, y: 205, r: 11 };

export function worldById(id) {
  return WORLDS.find((w) => w.id === id) || null;
}

// The chain: ORIEL -> CORVO -> SEREN -> TALIS -> IBIS. L5 is a detour
// (CORVO -> the eel run) that the played route never flies.
export const LEGS = [
  { id: 'L1', from: 'ORIEL', to: 'CORVO', outer: 12, innerDays: 1 },
  { id: 'L2', from: 'CORVO', to: 'SEREN', outer: 14, innerDays: 1 },
  { id: 'L3', from: 'SEREN', to: 'TALIS', outer: 11, innerDays: 1 },
  { id: 'L4', from: 'TALIS', to: 'IBIS',  outer: 18, innerDays: 2 },
  { id: 'L5', from: 'CORVO', to: 'EEL RUN', outer: 8, innerDays: 1, detour: true },
];
export const CHAIN = LEGS.filter((l) => !l.detour);

export function legById(id) { return LEGS.find((l) => l.id === id) || null; }
export function legFrom(worldId) { return CHAIN.find((l) => l.from === worldId) || null; }
export function legTo(worldId) { return CHAIN.find((l) => l.to === worldId) || null; }

// The eel-road discovery re-prices every outer leg -4 FUEL (never below 1).
export function legOuter(leg, eelRoad) {
  return Math.max(1, leg.outer - (eelRoad ? 4 : 0));
}
// The inner lane's grip: +20 TIDE before the road is charted, +12 after.
export function innerTide(eelRoad) { return eelRoad ? 12 : 20; }
// All-outer chain cost, the pinch's first number: 12+14+11+18 = 55.
export function chainOuterTotal(eelRoad) {
  return CHAIN.reduce((s, l) => s + legOuter(l, eelRoad), 0);
}
// All-inner extra days: 1+1+1+2 = 5 (plus 4 travel days = 9 > 6).
export function chainInnerExtraDays() {
  return CHAIN.reduce((s, l) => s + l.innerDays, 0);
}

// ---- the two lanes, drawn ON the map ----
// The inner lane hugs the hole: its control point is pulled toward KAIROS.
// The outer lane flies wide: its control point is pushed away from KAIROS.
export function arcPoints(leg, lane) {
  const a = worldById(leg.from);
  const b = worldById(leg.to);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const f = lane === 'inner' ? 0.55 : -0.45;
  return {
    ax: a.x, ay: a.y,
    cx: mx + (KAIROS.x - mx) * f, cy: my + (KAIROS.y - my) * f,
    bx: b.x, by: b.y,
  };
}
export function arcPoint(p, t) {
  const u = 1 - t;
  return {
    x: u * u * p.ax + 2 * u * t * p.cx + t * t * p.bx,
    y: u * u * p.ay + 2 * u * t * p.cy + t * t * p.by,
  };
}
export function arcTangent(p, t) {
  return Math.atan2(
    2 * (1 - t) * (p.cy - p.ay) + 2 * t * (p.by - p.cy),
    2 * (1 - t) * (p.cx - p.ax) + 2 * t * (p.bx - p.cx),
  );
}
export function distToKairos(x, y) {
  return Math.hypot(x - KAIROS.x, y - KAIROS.y);
}
