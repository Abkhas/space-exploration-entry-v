// THE HOLLOW SUN — playable loop + deterministic shot mode.
// ?shot=1..4 renders one fixed frame (same seed, same frame, every run).
// Without ?shot, the game plays: WASD thrust with drift, 1-5 select a
// world, I/O pick the lane, ENTER fly, SPACE scan at CORVO, D dive the
// disk from SEREN, R restart after arrival.
// The live win path, flown by keys (1-5 select the world by its index:
// 1 ORIEL, 2 CORVO, 3 SEREN, 4 TALIS, 5 IBIS): 2 ENTER (L1 outer 12)
// -> SPACE (scan at CORVO finds the eel-road: all outer legs -4, inner
// TIDE +12) -> ENTER (back to the map) -> 3 ENTER (L2 outer 10) -> D
// (dive the disk: HULL -10, TIDE +18, 1 DAY) -> ENTER (back to the map)
// -> 5 ENTER (L4 outer 14) -> IBIS, WON at FUEL 10/60, RELAYS 4/5, DAYS 2.
// The staged shots are the same path, played forward with the same
// arithmetic.
import { START, stateFor, flyLeg, scan, diveDisk } from './state.js';
import { WORLDS, LEGS, worldById, legFrom, arcPoints, arcPoint, arcTangent } from './worlds.js';
import { drawShot, drawShip, W, H } from './render.js';

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = W; canvas.height = H;

// Staged ship positions: the ship is mid-transit on the inner arc in
// shot 1, at CORVO in shot 2, at IBIS in shot 4 (shot 3 is the ring
// view — the ship is drawn inside the band, not on the map).
function stagedShip(shotNo, st) {
  if (shotNo === 1) {
    const p = arcPoints(LEGS[0], 'inner');
    // t=0.6: clear of the inner label (t=0.35) and the outer label (t=0.65)
    const pos = arcPoint(p, 0.6);
    return { x: pos.x, y: pos.y, angle: arcTangent(p, 0.6) };
  }
  if (shotNo === 2) {
    const c = worldById('CORVO');
    return { x: c.x, y: c.y, angle: Math.atan2(490 - 205, 590 - 415) };
  }
  if (shotNo === 4) {
    const p = arcPoints(LEGS[3], 'outer');
    const pos = arcPoint(p, 1);
    return { x: pos.x, y: pos.y, angle: arcTangent(p, 1) };
  }
  return null;
}

if (shot >= 1 && shot <= 4) {
  const st = stateFor(shot);
  st.ship = stagedShip(shot, st);
  drawShot(ctx, shot, st);
  status.textContent =
    `THE HOLLOW SUN — shot ${shot}: DAY ${st.day}, FUEL ${st.fuel}, RELAYS ${st.relays}/${st.relaysMax}, TIDE ${st.tide}%.`;
} else {
  play();
}

function play() {
  const oriel = worldById('ORIEL');
  const st = {
    ...START, log: [...START.log], mode: 'map', at: 'ORIEL',
    x: oriel.x, y: oriel.y, vx: 0, vy: 0,
    sel: 0, lane: 'outer', // sel indexes WORLDS; lane 'outer' | 'inner'
  };
  // test hook: the live playtest reads the reconciled state through this
  // (mode, at, day, fuel, days, hull, tide, relays, worlds, log). It
  // changes no gameplay — the same object the frame renderer reads.
  window.__hollowState = st;
  const keys = {};
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    // a transient view (scan / ring) ends on any action key; the key
    // does nothing else that press, except a number also selects.
    if (st.mode === 'scan' || st.mode === 'ring') {
      if (['enter', ' ', '1', '2', '3', '4', '5', 'i', 'o', 'd'].includes(k)) {
        st.mode = 'map';
        if (/^[1-5]$/.test(k)) st.sel = Number(k) - 1;
        if (k === 'i') st.lane = 'inner';
        if (k === 'o') st.lane = 'outer';
        return;
      }
    }
    if (k === 'enter') flySelected(st);
    if (k === ' ') { e.preventDefault(); doScan(st); }
    if (k === 'd') doDive(st);
    if (k === 'i') st.lane = 'inner';
    if (k === 'o') st.lane = 'outer';
    if (k === 'r') restart(st);
    if (/^[1-5]$/.test(k)) st.sel = Number(k) - 1;
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const acc = 260;
    if (keys['w'] || keys['arrowup']) st.vy -= acc * dt;
    if (keys['s'] || keys['arrowdown']) st.vy += acc * dt;
    if (keys['a'] || keys['arrowleft']) st.vx -= acc * dt;
    if (keys['d'] || keys['arrowright']) st.vx += acc * dt;
    st.vx *= 0.985; st.vy *= 0.985; // drift: thrust fades, motion lingers
    st.x = Math.max(40, Math.min(W - 40, st.x + st.vx * dt));
    st.y = Math.max(60, Math.min(660, st.y + st.vy * dt));
    // the frame follows the mode: map, scan, ring, or arrival.
    const shotNo = st.mode === 'scan' ? 2 : st.mode === 'ring' ? 3 : st.mode === 'arrival' ? 4 : 1;
    const view = { ...st, ship: { x: st.x, y: st.y, angle: Math.atan2(st.vy, st.vx) || -0.35 } };
    drawShot(ctx, shotNo, view);
    // the ship itself, free-flown on the map (the ring view draws its own).
    if (shotNo !== 3) drawShip(ctx, st.x, st.y, Math.atan2(st.vy, st.vx) || -0.35, 1.15);
    status.textContent = `DAY ${st.day}, FUEL ${st.fuel}, DAYS ${st.days}, TIDE ${st.tide}%, RELAYS ${st.relays}/${st.relaysMax}.`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function flySelected(st) {
  if (st.mode !== 'map') return;
  const dest = WORLDS[st.sel];
  if (!dest) return;
  if (dest.id === 'EEL RUN') {
    st.log.push('THE EEL RUN IS A DETOUR — THE CONVOY NEEDS THE CHAIN.');
    return;
  }
  const leg = legFrom(st.at);
  if (!leg || leg.to !== dest.id) {
    st.log.push(`FLY THE CHAIN — NEXT IS ${leg ? leg.to : 'IBIS'}.`);
    return;
  }
  const r = flyLeg(st, leg, st.lane);
  Object.assign(st, r.state);
  if (r.ok) {
    const w = worldById(st.at);
    st.x = w.x; st.y = w.y; st.vx = 0; st.vy = 0;
    st.sel = Math.min(st.sel + 1, WORLDS.length - 1);
  }
}

function doScan(st) {
  if (st.mode !== 'map') return;
  const r = scan(st);
  Object.assign(st, r.state);
}

function doDive(st) {
  if (st.mode !== 'map') return;
  const r = diveDisk(st);
  Object.assign(st, r.state);
  if (r.ok) {
    const w = worldById(st.at);
    st.x = w.x; st.y = w.y; st.vx = 0; st.vy = 0;
  }
}

function restart(st) {
  const oriel = worldById('ORIEL');
  Object.assign(st, { ...START, log: [...START.log] }, {
    mode: 'map', at: 'ORIEL', x: oriel.x, y: oriel.y, vx: 0, vy: 0, sel: 0, lane: 'outer',
  });
}
