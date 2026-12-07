// THE HOLLOW SUN — state: FUEL and DAYS are the same decision.
// Pure functions: the four staged shots, the live game, and the Node
// tests all read this one arithmetic, so a number on a frame cannot
// drift from the sim. Every shot's state is a fixed save played forward.
import { WORLDS, LEGS, CHAIN, legById, legFrom, legOuter, innerTide, chainOuterTotal, chainInnerExtraDays } from './worlds.js';
import { surgeRadius, talisEaten } from './kairos.js';

export const START = {
  fuel: 46, fuelMax: 60, hull: 92, crew: 9,
  days: 6, day: 1, tide: 12, relays: 0, relaysMax: 5, worlds: 0, worldsMax: 5,
  at: 'ORIEL', eelRoad: false, scanned: false, dove: false,
  mode: 'map', won: false, caught: false, lost: false,
  surge: 165, talisEaten: false,
  log: [
    'DAY 1 — PYRE is gone. THE SURGE took it at dawn.',
    'Five relays to light. IBIS or nothing.',
  ],
};

// Derived fields, kept on every state the sim returns so the live game
// and the staged shots read the same numbers: the Surge's radius and
// whether it has reached TALIS. (Round-3 catch: flyLeg/scan/diveDisk
// never set them, so live play left talisEaten undefined and drew TALIS
// lit under its own EATEN husk — the staged shots were right, the live
// frames were not.)
function derive(s) {
  return { ...s, surge: surgeRadius(s), talisEaten: talisEaten(s) };
}

// The pinch, printed on the map under the next destination — one line,
// computed from the live state, never typed by hand:
// "55 FUEL TO FLY WIDE, 5 DAYS TO FLY CLOSE — YOU HAVE 46 AND 6."
// Wide = all remaining outer legs; close = the inner lanes' EXTRA days
// (the same "+1 DAY" the arc labels carry — on top of the travel day
// each leg already costs, so all-inner is really 5 extra + 4 travel = 9
// days against 6; the full arithmetic is in the gate-prep, not the line).
export function pinch(st) {
  const remaining = CHAIN.filter((l) => !relayedTo(st, l.to));
  const wide = remaining.reduce((s, l) => s + legOuter(l, st.eelRoad), 0);
  const close = remaining.reduce((s, l) => s + l.innerDays, 0);
  return `${wide} FUEL TO FLY WIDE, ${close} DAYS TO FLY CLOSE — YOU HAVE ${st.fuel} AND ${st.days}.`;
}

// Has the world at the end of this leg already had its relay lit?
function relayedTo(st, worldId) {
  const order = ['ORIEL', 'CORVO', 'SEREN', 'TALIS', 'IBIS'];
  const atIdx = order.indexOf(st.at);
  const toIdx = order.indexOf(worldId);
  return toIdx <= atIdx;
}

export function nextLeg(st) { return legFrom(st.at); }

// ---- one fly step: pure, returns a fresh state + what happened ----
export function flyLeg(st, leg, lane) {
  const s = { ...st, log: [...st.log] };
  if (s.mode !== 'map') return { state: derive(s), ok: false, why: 'NOT FLYING NOW.' };
  if (leg.detour) return { state: derive(s), ok: false, why: 'THE EEL RUN IS A DETOUR — THE CONVOY NEEDS THE CHAIN.' };
  if (leg.from !== s.at) return { state: derive(s), ok: false, why: `FLY THE CHAIN — NEXT IS ${nextLeg(s) ? nextLeg(s).to : 'IBIS'}.` };
  if (lane === 'outer') {
    const cost = legOuter(leg, s.eelRoad);
    if (s.fuel < cost) {
      s.log.push(`NOT ENOUGH FUEL for ${leg.to} (${cost}).`);
      return { state: derive(s), ok: false, why: 'NOT ENOUGH FUEL.' };
    }
    s.fuel -= cost;
    s.days -= 1;
    s.tide = Math.max(0, s.tide - 6);
  } else {
    if (s.days < 2) {
      s.log.push(`NOT ENOUGH DAYS to skim the hole.`);
      return { state: derive(s), ok: false, why: 'NOT ENOUGH DAYS.' };
    }
    s.days -= 2; // 1 travel day + 1 extra day in the deep well
    s.tide += innerTide(s.eelRoad);
  }
  s.at = leg.to;
  s.relays += 1;
  s.worlds += 1;
  s.day += 1; // a flown leg advances the calendar; the dive does not
  s.log.push(`LEG ${leg.from} → ${leg.to} — ${lane === 'outer' ? `OUTER ${legOuter(leg, s.eelRoad)} FUEL` : 'INNER, 0 FUEL'}. RELAY ${s.relays} LIT.`);
  if (s.tide >= 90) {
    s.caught = true; s.lost = true;
    s.log.push('THE TIDE TOOK US — CAUGHT AT 90.');
    return { state: derive(s), ok: true, why: 'CAUGHT.' };
  }
  if (leg.to === 'IBIS' && s.relays >= 4) {
    s.won = true; s.mode = 'arrival';
    s.log.push('4 RELAYS LIT — THE CONVOY HAS THE WAY OUT.');
    s.log.push('THE SURGE TAKES TALIS AT DUSK — WE ARE ALREADY GONE.');
    s.log.push('IBIS LIGHTS UP. SV APHELION IS HOME.');
    return { state: derive(s), ok: true, why: 'WON.' };
  }
  if (s.days <= 0) {
    s.lost = true;
    s.log.push('THE CONVOY IS GONE — THE DAYS RAN OUT.');
    return { state: derive(s), ok: true, why: 'OUT OF DAYS.' };
  }
  return { state: derive(s), ok: true, why: 'FLOWN.' };
}

// ---- the scan: only at CORVO, only once — it finds the eel-road ----
export function scan(st) {
  const s = { ...st, log: [...st.log] };
  if (s.mode !== 'map') return { state: derive(s), ok: false, why: 'NOT SCANNING NOW.' };
  if (s.scanned) {
    s.log.push('THE EEL-ROAD IS ALREADY CHARTED.');
    return { state: derive(s), ok: false, why: 'ALREADY CHARTED.' };
  }
  if (s.at !== 'CORVO') {
    s.log.push('NOTHING TO SCAN HERE — THE EEL-RUN IS AT CORVO.');
    return { state: derive(s), ok: false, why: 'NOTHING HERE.' };
  }
  s.scanned = true; s.eelRoad = true; s.mode = 'scan';
  s.log.push('DAY 2 — THE EELS SHOW THE CALM WATER. OUTER LEGS −4 FUEL.');
  s.log.push("THE SURGE CROSSES PYRE'S ORBIT.");
  return { state: derive(s), ok: true, why: 'EEL-ROAD FOUND.' };
}

// ---- DIVE THE DISK: SEREN -> TALIS through the band itself ----
export function diveDisk(st) {
  const s = { ...st, log: [...st.log] };
  if (s.mode !== 'map') return { state: derive(s), ok: false, why: 'NOT DIVING NOW.' };
  if (s.at !== 'SEREN' || s.dove) {
    s.log.push('THE DISK IS BEHIND US — THE DIVE RUNS SEREN TO TALIS.');
    return { state: derive(s), ok: false, why: 'NO DIVE HERE.' };
  }
  s.dove = true;
  const hullBefore = s.hull, tideBefore = s.tide;
  s.hull -= 10;
  s.tide += 18;
  s.days -= 1;
  s.at = 'TALIS';
  s.relays += 1;
  s.worlds += 1;
  s.mode = 'ring';
  s.log.push(`DIVE THE DISK — HULL ${hullBefore} → ${s.hull}, TIDE ${tideBefore} → ${s.tide}.`);
  if (s.tide >= 90) { s.caught = true; s.lost = true; s.log.push('THE TIDE TOOK US — CAUGHT AT 90.'); }
  if (s.days <= 0 && !s.won) { s.lost = true; s.log.push('THE CONVOY IS GONE — THE DAYS RAN OUT.'); }
  return { state: derive(s), ok: true, why: 'DIVED.' };
}

// ---- the four staged shots: one save, played forward, no reverts ----
// Shot 1 DAY 1: FUEL 46/60, DAYS 6, TIDE 12, RELAYS 0/5, WORLDS 0/5.
// Shot 2 DAY 2: L1 outer 12 -> FUEL 34, DAYS 5, TIDE 6, RELAYS 1/5;
//   scan finds the eel-road: outer legs -4, inner TIDE +12.
// Shot 3 DAY 3: L2 outer 14-4=10 -> FUEL 24, DAYS 4, TIDE 0, RELAYS 2/5;
//   DIVE -> HULL 82, TIDE 18, DAYS 3, RELAYS 3/5, WORLDS 3/5.
// Shot 4 DAY 4: L4 outer 18-4=14 -> FUEL 10, DAYS 2, TIDE 12,
//   RELAYS 4/5, WORLDS 4/5, HULL 82 — WON with 2 days to spare.
export function stateFor(shot) {
  if (shot === 1) {
    return { ...START, mode: 'map', surge: surgeRadius({ ...START }), talisEaten: talisEaten({ ...START }) };
  }
  if (shot === 2) {
    let s = { ...START };
    s = flyLeg(s, legById('L1'), 'outer').state;
    s = scan(s).state;
    return { ...s, mode: 'scan', surge: surgeRadius(s), talisEaten: talisEaten(s) };
  }
  if (shot === 3) {
    let s = { ...START };
    s = flyLeg(s, legById('L1'), 'outer').state;
    s = { ...scan(s).state, mode: 'map' }; // back out of the scan view, then fly on
    s = flyLeg(s, legById('L2'), 'outer').state;
    s = diveDisk(s).state;
    return { ...s, mode: 'ring', surge: surgeRadius(s), talisEaten: talisEaten(s) };
  }
  // shot 4
  let s = { ...START };
  s = flyLeg(s, legById('L1'), 'outer').state;
  s = { ...scan(s).state, mode: 'map' }; // back out of the scan view, then fly on
  s = flyLeg(s, legById('L2'), 'outer').state;
  s = { ...diveDisk(s).state, mode: 'map' }; // back out of the ring, then fly on
  s = flyLeg(s, legById('L4'), 'outer').state;
  return { ...s, mode: 'arrival', surge: surgeRadius(s), talisEaten: talisEaten(s) };
}

// The no-dive branch win, by keys: L1 12, L2 eel-road 10, L3 eel-road 7,
// L4 eel-road 14 -> FUEL 46-12-10-7-14 = 3, DAYS 2, RELAYS 5/5.
export function noDiveBranch() {
  let s = { ...START };
  s = flyLeg(s, legById('L1'), 'outer').state;
  s = { ...scan(s).state, mode: 'map' };
  s = flyLeg(s, legById('L2'), 'outer').state;
  s = flyLeg(s, legById('L3'), 'outer').state;
  s = flyLeg(s, legById('L4'), 'outer').state;
  return s;
}

// The no-scan refusal: L1 12 + L2 14 + L3 11 = 37 spent (FUEL 46 -> 9),
// then L4 outer 18 refuses.
export function noScanRefusal() {
  let s = { ...START };
  s = flyLeg(s, legById('L1'), 'outer').state;
  s = flyLeg(s, legById('L2'), 'outer').state;
  s = flyLeg(s, legById('L3'), 'outer').state;
  const r = flyLeg(s, legById('L4'), 'outer');
  return { before: s, attempt: r };
}

// All-inner branch: TIDE 12 -> 32 -> 52 -> 72 -> 92 — CAUGHT at 90.
export function allInnerBranch() {
  let s = { ...START };
  const tides = [s.tide];
  for (const leg of CHAIN) {
    const r = flyLeg(s, leg, 'inner');
    if (!r.ok) break; // refused (out of days) — the route is dead here
    s = r.state;
    tides.push(s.tide);
    if (s.caught || s.lost) break;
  }
  return { state: s, tides };
}

export { chainOuterTotal, chainInnerExtraDays };
