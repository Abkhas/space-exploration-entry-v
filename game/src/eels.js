// THE HOLLOW SUN — the tide-eels: silver locals riding the accretion
// stream. The ship FOLLOWS their glow; it never escorts them. One job:
// the eel-road corridor, the eels themselves, and the scan discovery.
import { WORLDS, KAIROS } from './worlds.js';

// The eel-road runs the chain, offset just off the flown lanes: a smooth
// curve through ORIEL -> CORVO -> SEREN -> TALIS -> IBIS.
const ROAD = (() => {
  const pts = WORLDS.map((w) => ({ x: w.x, y: w.y }));
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    for (let t = 0; t < 1; t += 0.05) {
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI * 2 + i * 1.7) * 14;
      out.push({ x, y });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
})();

// One eel: a small bright dash with a slight bend — a silver stream of
// them, never one big body, never a whale.
export function drawEel(ctx, x, y, angle, len = 9) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.strokeStyle = '#f8f7ff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.shadowColor = '#c7d2fe'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(len / 2, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(199,210,254,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(len / 2, 0); ctx.quadraticCurveTo(len / 2 + 4, -3, len / 2 + 7, -1); ctx.stroke();
  ctx.restore();
}

// The eel-road: a dotted silver stream along the corridor, with eels
// swimming it. Drawn only once the scan has found it.
export function drawEelRoad(ctx, st) {
  if (!st.eelRoad) return;
  ctx.save();
  ctx.setLineDash([2, 10]);
  ctx.strokeStyle = 'rgba(226,232,255,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  ROAD.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  // eels spaced along the road, angled with the corridor.
  for (let i = 0; i < ROAD.length; i += 7) {
    const p = ROAD[i];
    const q = ROAD[Math.min(i + 2, ROAD.length - 1)];
    drawEel(ctx, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x));
  }
  ctx.restore();
}

// A small swarm where the ship is: the eels that show the way out.
export function drawEelSwarm(ctx, x, y, n = 8) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const r = 26 + (i % 3) * 12;
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r * 0.7;
    drawEel(ctx, ex, ey, a + Math.PI / 2, 7 + (i % 2) * 3);
  }
  ctx.restore();
}
