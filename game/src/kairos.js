// THE HOLLOW SUN — KAIROS itself: the black hole, its disk, its jets,
// and THE SURGE, the flare front eating the system one world at a time.
// One job: everything about the hole lives here, named for what it does.
import { KAIROS, PYRE, worldById, distToKairos } from './worlds.js';

// Deterministic wobble: the same turbulent band every run, no Math.random.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The band is built once, from a fixed seed: 48 short arc dashes at
// wobbling radii with gaps between them, so it reads as churning plasma —
// never a clean ellipse ring like a ringed planet's.
const BAND = (() => {
  const rnd = mulberry32(20261207);
  const segs = [];
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * Math.PI * 2 + rnd() * 0.05;
    const a1 = a0 + 0.07 + rnd() * 0.06;
    segs.push({
      a0, a1,
      r: 96 + rnd() * 52,
      w: 5 + rnd() * 11,
      a: 0.35 + rnd() * 0.6,
      c: rnd() < 0.45 ? '#f4f0ff' : rnd() < 0.75 ? '#a78bfa' : '#6d28d9',
    });
  }
  const knots = [];
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 100 + rnd() * 44;
    knots.push({ x: KAIROS.x + Math.cos(a) * r, y: KAIROS.y + Math.sin(a) * r * 0.92, r: 4 + rnd() * 7 });
  }
  const jets = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1; // up jet, down jet
    jets.push({
      x: KAIROS.x + (rnd() - 0.5) * 44,
      y0: KAIROS.y + side * (KAIROS.r - 6),
      len: 60 + rnd() * 130,
      side,
      a: 0.15 + rnd() * 0.5,
      w: 1 + rnd() * 3,
    });
  }
  return { segs, knots, jets };
})();

// THE SURGE: a flare front expanding from the disk. It starts just past
// PYRE (145) at 165 on DAY 1 and advances 30 a day, stopping at TALIS
// (230) — it takes TALIS at dusk, as the ship leaves with the convoy.
export function surgeRadius(st) {
  return Math.min(165 + 30 * (6 - st.days), 230);
}
export function talisEaten(st) { return st.days <= 2; }

export function drawKairos(ctx, st) {
  const { x, y, r } = KAIROS;
  // the void the disk cuts: a black circle, darker than the sky.
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // twin jets first, behind the band: vertical columns of fading light.
  for (const j of BAND.jets) {
    const g = ctx.createLinearGradient(0, j.y0, 0, j.y0 + j.side * j.len);
    g.addColorStop(0, `rgba(233,228,255,${j.a})`);
    g.addColorStop(1, 'rgba(233,228,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = j.w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(j.x, j.y0); ctx.lineTo(j.x, j.y0 + j.side * j.len); ctx.stroke();
  }
  // the accretion band: turbulent plasma dashes, never a clean ring.
  ctx.lineCap = 'round';
  for (const s of BAND.segs) {
    ctx.strokeStyle = s.c; ctx.globalAlpha = s.a; ctx.lineWidth = s.w;
    ctx.beginPath(); ctx.arc(x, y, s.r, s.a0, s.a1); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // bright knots riding the band.
  for (const k of BAND.knots) {
    const g = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.r * 2.4);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(196,181,253,0.55)');
    g.addColorStop(1, 'rgba(109,40,217,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(k.x, k.y, k.r * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // the disk again on top: the band passes behind it, never across it.
  ctx.fillStyle = '#000000';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // rim light: violet on the band side, faint amber where the disk bends light.
  ctx.strokeStyle = 'rgba(167,139,250,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, -0.6, 1.4); ctx.stroke();
  ctx.strokeStyle = 'rgba(245,185,66,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI - 0.5, Math.PI + 0.9); ctx.stroke();
  ctx.restore();
}

// THE SURGE: a bright flare arc centred on the hole, spanning the angles
// the worlds live at — it owns a position on the map and moves between shots.
export function drawSurge(ctx, st) {
  const r = surgeRadius(st);
  const { x, y } = KAIROS;
  ctx.save();
  // wide faint glow behind the edge, then the hard bright front.
  ctx.strokeStyle = 'rgba(196,181,253,0.18)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r, 2.44, 4.89); ctx.stroke();
  ctx.strokeStyle = '#ede9fe'; ctx.lineWidth = 3.5;
  ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(x, y, r, 2.44, 4.89); ctx.stroke();
  ctx.shadowBlur = 0;
  // the label rides the arc at its lower end, clear of every world.
  const la = 2.70; // ~155 degrees
  const lx = x + Math.cos(la) * (r + 20);
  const ly = y + Math.sin(la) * (r + 20);
  ctx.font = '700 13px "ui-monospace", Menlo, Consolas, monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText('THE SURGE').width + 12;
  ctx.fillStyle = 'rgba(5,2,10,0.78)'; ctx.fillRect(lx - w / 2, ly - 14, w, 18);
  ctx.fillStyle = '#ede9fe'; ctx.fillText('THE SURGE', lx, ly);
  ctx.restore();
}

// PYRE: the husk the Surge already ate. TALIS, once the Surge reaches it,
// goes the same way — grey, crossed, its relay lost.
export function drawEaten(ctx, st) {
  const drawHusk = (wx, wy, wr, name, lx, ly, align) => {
    ctx.save();
    ctx.fillStyle = '#2a2a2e';
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,160,170,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - wr * 0.55, wy - wr * 0.55); ctx.lineTo(wx + wr * 0.55, wy + wr * 0.55);
    ctx.moveTo(wx + wr * 0.55, wy - wr * 0.55); ctx.lineTo(wx - wr * 0.55, wy + wr * 0.55);
    ctx.stroke();
    // the name rides beside the husk on a dark plate: the band and the
    // jets cross this ground, and bare text would drown in them.
    ctx.font = '700 13px "ui-monospace", Menlo, Consolas, monospace';
    ctx.textAlign = align;
    const w = Math.max(ctx.measureText(name).width, ctx.measureText('EATEN').width) + 12;
    const bx = align === 'left' ? lx - 6 : lx - w / 2;
    ctx.fillStyle = 'rgba(5,2,10,0.8)'; ctx.fillRect(bx, ly - 14, w, 32);
    ctx.fillStyle = '#8a8a92'; ctx.fillText(name, lx, ly);
    ctx.font = '11px "ui-monospace", Menlo, Consolas, monospace';
    ctx.fillStyle = '#6a6a72'; ctx.fillText('EATEN', lx, ly + 15);
    ctx.restore();
  };
  // PYRE's name sits right of its husk: above it are the jets, below it
  // the disk — neither side takes text.
  drawHusk(PYRE.x, PYRE.y, PYRE.r, 'PYRE', PYRE.x + 26, PYRE.y - 2, 'left');
  if (talisEaten(st)) {
    const t = worldById('TALIS');
    drawHusk(t.x, t.y, t.r, 'TALIS', t.x, t.y + t.r + 16, 'center');
  }
}

export { distToKairos };
