// THE HOLLOW SUN — canvas renderer. One 1280x720 frame per shot, drawn
// from the reconciled state in state.js, so the four screenshots agree.
// Black void, violet-white accretion, amber inner-lane gold: a black hole
// eating a solar system, five worlds falling around it, a ship flying the
// two lanes between them. NO right-hand panel anywhere — the choice lives
// ON the map as two labeled arcs, the log is a ticker above the HUD strip.
import { WORLDS, PYRE, KAIROS, LEGS, CHAIN, worldById, legById, legFrom, legOuter, innerTide, arcPoints, arcPoint, arcTangent } from './worlds.js';
import { pinch } from './state.js';
import { drawKairos, drawSurge, drawEaten, surgeRadius } from './kairos.js';
import { drawEelRoad, drawEelSwarm, drawEel } from './eels.js';

export const W = 1280, H = 720;
const FONT = '"ui-monospace", Menlo, Consolas, monospace';
const GOLD = '#f5b942';
const VIOLET = '#a78bfa';
const PALE = '#cfc4ff';
const INK = '#e9e4ff';

// Deterministic stars: the same sky every run, no Math.random in a shot.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const stars = (() => {
  const rnd = mulberry32(20261207);
  const out = [];
  for (let i = 0; i < 240; i++) out.push({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.4 + 0.3, a: 0.25 + rnd() * 0.6 });
  return out;
})();
// Debris for the photon ring: the same rocks every run.
const debris = (() => {
  const rnd = mulberry32(7713);
  const out = [];
  for (let i = 0; i < 60; i++) out.push({ x: 40 + rnd() * 1200, y: 90 + rnd() * 520, r: 1 + rnd() * 4, a: 0.3 + rnd() * 0.5 });
  return out;
})();

function bg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#07030d'); g.addColorStop(0.55, '#0d0616'); g.addColorStop(1, '#030208');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // faint violet nebula blobs, far from the text ground.
  for (const [x, y, r, c] of [[180, 130, 240, 'rgba(139,92,246,0.06)'], [1080, 560, 280, 'rgba(167,139,250,0.05)'], [620, 660, 260, 'rgba(245,185,66,0.04)']]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const s of stars) {
    ctx.globalAlpha = s.a; ctx.fillStyle = '#e9e4ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

function text(ctx, s, x, y, size = 13, color = INK, bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
// Text on a dark plate: labels that sit over the band, the jets, or an arc.
function plate(ctx, s, x, y, size = 13, color = INK, bold = false, align = 'center') {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
  const w = ctx.measureText(s).width + 14;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.fillStyle = 'rgba(5,2,10,0.78)'; ctx.fillRect(bx, y - size - 2, w, size + 7);
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function header(ctx, st) {
  ctx.fillStyle = 'rgba(7,3,13,0.9)'; ctx.fillRect(0, 0, W, 36);
  ctx.strokeStyle = 'rgba(167,139,250,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 36.5); ctx.lineTo(W, 36.5); ctx.stroke();
  text(ctx, 'THE HOLLOW SUN', 20, 24, 16, GOLD, true);
  text(ctx, 'SV APHELION · CAPT. DARA IVERS', 640, 24, 13, '#b9aee6', false, 'center');
  text(ctx, `DAY ${st.day} · FUEL ${st.fuel}/${st.fuelMax} · HULL ${st.hull}% · TIDE ${st.tide}%`, 1260, 24, 13, INK, true, 'right');
}

function controlsLine(ctx) {
  text(ctx, 'WASD thrust · 1-5 select · I inner lane · O outer lane · ENTER fly · SPACE scan · D dive the disk · R restart', 20, 54, 11, '#8f86b8');
}

function ticker(ctx, st) {
  const lines = st.log.slice(-2);
  lines.forEach((l, i) => text(ctx, l, 20, 652 + i * 18, 12, '#cfc4ff'));
}

function hud(ctx, st) {
  ctx.fillStyle = 'rgba(7,3,13,0.9)'; ctx.fillRect(0, 686, W, 34);
  ctx.strokeStyle = 'rgba(167,139,250,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 686.5); ctx.lineTo(W, 686.5); ctx.stroke();
  text(ctx, `FUEL ${st.fuel}/${st.fuelMax}  ·  HULL ${st.hull}%  ·  CREW ${st.crew}  ·  DAYS ${st.days}  ·  TIDE ${st.tide}%  ·  RELAYS ${st.relays}/${st.relaysMax}  ·  WORLDS ${st.worlds}/${st.worldsMax}`, 20, 709, 14, INK, true);
}

// The ship: a white dart with a bright thrust plume. Angle in radians.
export function drawShip(ctx, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  // thrust plume: amber-white, opposite the nose.
  const pg = ctx.createLinearGradient(-8, 0, -34, 0);
  pg.addColorStop(0, 'rgba(255,240,200,0.95)');
  pg.addColorStop(0.5, 'rgba(245,185,66,0.55)');
  pg.addColorStop(1, 'rgba(245,185,66,0)');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-34, 0); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill();
  // dart: white hull, violet spine.
  ctx.fillStyle = '#f8f7ff';
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -7); ctx.lineTo(-5, 0); ctx.lineTo(-10, 7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = VIOLET; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, 0); ctx.stroke();
  ctx.restore();
}

function drawWorld(ctx, w, st, opts = {}) {
  const lit = opts.lit || false;
  const dim = opts.dim || false;
  const g = ctx.createRadialGradient(w.x - w.r * 0.3, w.y - w.r * 0.3, w.r * 0.1, w.x, w.y, w.r);
  if (dim) {
    g.addColorStop(0, '#3a3a40'); g.addColorStop(1, '#0a0a0e');
  } else {
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, w.color); g.addColorStop(1, '#0b0616');
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lit ? 'rgba(233,228,255,0.95)' : 'rgba(233,228,255,0.4)';
  ctx.lineWidth = lit ? 2.5 : 1.5;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r + 4, 0, Math.PI * 2); ctx.stroke();
  if (lit) {
    ctx.shadowColor = '#c7d2fe'; ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(233,228,255,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  text(ctx, w.name, w.x, w.y - w.r - 8, 13, dim ? '#6a6a72' : INK, true, 'center');
  if (w.note) text(ctx, w.note, w.x, w.y + w.r + 16, 10, dim ? '#55555c' : '#9d94c8', false, 'center');
}

function drawOrbitRings(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(167,139,250,0.09)'; ctx.lineWidth = 1;
  for (const w of WORLDS) {
    const r = Math.hypot(w.x - KAIROS.x, w.y - KAIROS.y);
    ctx.beginPath(); ctx.arc(KAIROS.x, KAIROS.y, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// One leg's two lanes, drawn ON the map with their costs on the arcs.
function drawLanes(ctx, leg, st, opts = {}) {
  const outerCost = legOuter(leg, st.eelRoad);
  const tide = innerTide(st.eelRoad);
  const inner = arcPoints(leg, 'inner');
  const outer = arcPoints(leg, 'outer');
  // outer lane: pale, dashed, wide of the hole.
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = opts.flown ? GOLD : 'rgba(207,196,255,0.75)';
  ctx.lineWidth = opts.flown ? 3 : 2;
  ctx.beginPath(); ctx.moveTo(outer.ax, outer.ay);
  ctx.quadraticCurveTo(outer.cx, outer.cy, outer.bx, outer.by); ctx.stroke();
  ctx.setLineDash([]);
  // inner lane: solid gold, hugging the hole.
  ctx.strokeStyle = opts.flown ? GOLD : 'rgba(245,185,66,0.9)';
  ctx.lineWidth = opts.flown ? 3 : 2.5;
  ctx.beginPath(); ctx.moveTo(inner.ax, inner.ay);
  ctx.quadraticCurveTo(inner.cx, inner.cy, inner.bx, inner.by); ctx.stroke();
  ctx.restore();
  if (opts.labels === false) return;
  // labels ride the arcs at different stations — inner at t=0.35, outer
  // at t=0.65 — so the two long plates can never run into each other
  // (round-1 fix: on the CORVO->SEREN leg they collided mid-frame).
  const im = arcPoint(inner, 0.35);
  const om = arcPoint(outer, 0.65);
  plate(ctx, `INNER +${leg.innerDays} DAY · 0 FUEL · TIDE +${tide}`, im.x, im.y - 10, 12, GOLD, true);
  plate(ctx, `OUTER ${outerCost} FUEL · +0 DAYS · TIDE −6`, om.x, om.y - 10, 12, PALE, true);
}

// A remaining outer leg, faint, with its re-priced cost tagged on the arc
// near its start (round-1 fix: the midpoint tag for TALIS->IBIS sat on
// the band and read as a stray number). The tag names its leg.
function drawRemainingLeg(ctx, leg, st) {
  const outer = arcPoints(leg, 'outer');
  ctx.save();
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = 'rgba(207,196,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(outer.ax, outer.ay);
  ctx.quadraticCurveTo(outer.cx, outer.cy, outer.bx, outer.by); ctx.stroke();
  ctx.setLineDash([]);
  const m = arcPoint(outer, 0.15);
  plate(ctx, `${leg.id} · ${legOuter(leg, st.eelRoad)}`, m.x, m.y - 8, 11, '#9d94c8', true);
  ctx.restore();
}

// The map frame: shots 1, 2 and 4, and the live map/scan/arrival modes.
function drawMap(ctx, shot, st) {
  bg(ctx);
  drawOrbitRings(ctx);
  drawEelRoad(ctx, st);
  const next = legFrom(st.at);
  const order = ['ORIEL', 'CORVO', 'SEREN', 'TALIS', 'IBIS'];
  const flown = (leg) => order.indexOf(leg.to) <= order.indexOf(st.at);
  if (shot === 4) {
    // arrival: only the lane actually flown, solid gold — the dive dashed
    // gold. Drawing both lanes of every leg (round 1) tangled the frame
    // into spaghetti. The unflown detour stays grey and dotted.
    for (const leg of [legById('L1'), legById('L2'), legById('L4')]) {
      const o = arcPoints(leg, 'outer');
      ctx.save();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(o.ax, o.ay);
      ctx.quadraticCurveTo(o.cx, o.cy, o.bx, o.by); ctx.stroke();
      ctx.restore();
    }
    const l3i = arcPoints(legById('L3'), 'inner');
    ctx.save();
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(l3i.ax, l3i.ay);
    ctx.quadraticCurveTo(l3i.cx, l3i.cy, l3i.bx, l3i.by); ctx.stroke();
    ctx.setLineDash([]);
    const dm = arcPoint(l3i, 0.5);
    plate(ctx, 'DIVE', dm.x, dm.y - 10, 11, GOLD, true);
    ctx.restore();
  } else if (next) {
    // the next destination's two lanes, labeled; the rest of the chain
    // faint — shot 2 tags the re-priced outer costs on their arcs.
    for (const leg of CHAIN) {
      if (leg.id === next.id || flown(leg)) continue;
      if (shot === 2) drawRemainingLeg(ctx, leg, st);
      else {
        const o = arcPoints(leg, 'outer');
        ctx.save();
        ctx.setLineDash([3, 6]);
        ctx.strokeStyle = 'rgba(207,196,255,0.28)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(o.ax, o.ay);
        ctx.quadraticCurveTo(o.cx, o.cy, o.bx, o.by); ctx.stroke();
        ctx.restore();
      }
    }
    drawLanes(ctx, next, st);
  }
  drawSurge(ctx, st);
  drawKairos(ctx, st);
  drawEaten(ctx, st);
  // KAIROS, named on the frame beside its disk — never a clean ring,
  // and the name is what makes it a place at a glance. On plates: the
  // band's knots cross this ground (round-1 fix).
  plate(ctx, 'KAIROS', 985, 452, 15, INK, true, 'left');
  plate(ctx, 'THE HOLLOW SUN', 985, 469, 10, '#9d94c8', false, 'left');
  // worlds: TALIS is a husk once eaten (drawEaten drew it); IBIS lights
  // up on arrival, with the convoy glowing beside it.
  for (const w of WORLDS) {
    if (w.id === 'TALIS' && st.talisEaten) continue;
    const lit = w.id === 'IBIS' && st.won;
    const dim = w.id === 'IBIS' && !st.won;
    drawWorld(ctx, w, st, { lit, dim });
  }
  if (st.won) {
    // the convoy: three small ships going from dark to lit beside IBIS.
    const ibis = worldById('IBIS');
    drawEelSwarm(ctx, ibis.x, ibis.y, 6);
    for (const [dx, dy, a] of [[-38, -22, -2.4], [-30, 26, -2.8], [34, -30, -0.6]]) {
      drawShip(ctx, ibis.x + dx, ibis.y + dy, a, 0.7);
    }
  }
  // scan rings on CORVO, shot 2.
  if (shot === 2) {
    const c = worldById('CORVO');
    ctx.save();
    for (const [r, a] of [[30, 0.8], [55, 0.5], [82, 0.3]]) {
      ctx.strokeStyle = `rgba(233,228,255,${a})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    plate(ctx, 'SCAN 100% — THE EEL-ROAD FOUND', 640, 88, 14, '#ede9fe', true);
  }
  // the pinch, printed on the map under the next destination.
  if (shot === 1 || shot === 2) {
    const dest = worldById(next.to);
    plate(ctx, pinch(st), dest.x, dest.y + dest.r + 34, 13, GOLD, true);
  }
  if (shot === 4) {
    plate(ctx, '4 RELAYS LIT — THE CONVOY HAS THE WAY OUT', 640, 620, 14, GOLD, true);
  }
  // the ship: staged positions per shot; live, where the player flew it.
  if (st.ship) {
    drawShip(ctx, st.ship.x, st.ship.y, st.ship.angle, 1.15);
  }
  header(ctx, st);
  controlsLine(ctx);
  ticker(ctx, st);
  hud(ctx, st);
}

// THE PHOTON RING — the dive, shot 3: a close-up inside the accretion
// band. Churning plasma, debris, the ship's lamp-beam, the eel-run glowing
// the way out, and the big TIDE gauge. No map, no pinch — the dive is
// its own view with its own stakes.
function drawRing(ctx, st) {
  bg(ctx);
  // churning plasma: big seeded blobs across the frame.
  const rnd = mulberry32(7713);
  for (let i = 0; i < 18; i++) {
    const x = rnd() * W, y = 90 + rnd() * 520, r = 90 + rnd() * 190;
    const c = rnd() < 0.5 ? 'rgba(139,92,246,0.10)' : 'rgba(233,228,255,0.07)';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const d of debris) {
    ctx.globalAlpha = d.a; ctx.fillStyle = '#8f86b8';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // depth ruler, left edge.
  ctx.strokeStyle = 'rgba(233,228,255,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(60, 120); ctx.lineTo(60, 560); ctx.stroke();
  for (const [y, label] of [[120, '0m'], [340, '40m'], [560, '80m']]) {
    ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(68, y); ctx.stroke();
    text(ctx, label, 76, y + 4, 11, '#9d94c8');
  }
  // the eel-run glows the way out: a silver stream up through the murk.
  ctx.save();
  ctx.setLineDash([2, 9]);
  ctx.strokeStyle = 'rgba(226,232,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(560, 620);
  ctx.quadraticCurveTo(620, 480, 640, 340);
  ctx.quadraticCurveTo(655, 220, 700, 130); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = 560 + (700 - 560) * t + Math.sin(t * 9) * 12;
    const y = 620 - (620 - 130) * t;
    drawEel(ctx, x, y, -1.2 + Math.sin(t * 6) * 0.3);
  }
  ctx.restore();
  // the ship's lamp-beam: a cone of light up through the plasma.
  const sx = 640, sy = 400;
  const beam = ctx.createLinearGradient(0, sy - 30, 0, 120);
  beam.addColorStop(0, 'rgba(233,228,255,0.30)');
  beam.addColorStop(1, 'rgba(233,228,255,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(sx - 14, sy - 20); ctx.lineTo(sx - 70, 130); ctx.lineTo(sx + 70, 130); ctx.lineTo(sx + 14, sy - 20); ctx.closePath(); ctx.fill();
  drawShip(ctx, sx, sy, -Math.PI / 2, 1.3);
  drawEelSwarm(ctx, sx, sy, 8);
  // banner + the big TIDE gauge.
  plate(ctx, 'THE EEL-ROAD HOLDS — THE DISK LETS GO', 640, 88, 16, '#ede9fe', true);
  text(ctx, 'THE PHOTON RING — INSIDE THE ACCRETION BAND', 640, 108, 11, '#9d94c8', false, 'center');
  text(ctx, `TIDE ${st.tide}% — CAUGHT AT 90`, 640, 150, 15, st.tide >= 70 ? '#f87171' : GOLD, true, 'center');
  const gx = 440, gw = 400, gy = 162;
  ctx.fillStyle = 'rgba(233,228,255,0.15)'; ctx.fillRect(gx, gy, gw, 12);
  ctx.fillStyle = st.tide >= 70 ? '#f87171' : GOLD;
  ctx.fillRect(gx, gy, gw * (st.tide / 100), 12);
  ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(gx + gw * 0.9, gy - 4); ctx.lineTo(gx + gw * 0.9, gy + 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(233,228,255,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, 11);
  // the dive log, reconciled numbers on the frame — right side, clear
  // of the ticker (round-1 fix: stacked at bottom-left it read as five
  // dense lines with the log ticker).
  const lines = [
    'LEG CORVO → SEREN 14−4=10 — FUEL 34 → 24',
    'DIVE THE DISK — HULL 92 → 82 (−10) · TIDE 0 → 18 (+18)',
    'DAYS 4 → 3 · RELAYS 2 → 3 · THE EEL-ROAD HOLDS',
  ];
  lines.forEach((l, i) => text(ctx, l, 1260, 580 + i * 20, 13, '#cfc4ff', false, 'right'));
  header(ctx, st);
  controlsLine(ctx);
  ticker(ctx, st);
  hud(ctx, st);
}

export function drawShot(ctx, shot, st) {
  if (shot === 3) return drawRing(ctx, st);
  return drawMap(ctx, shot, st);
}
