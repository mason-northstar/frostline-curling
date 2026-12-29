// Frostline Curling — match state.
// One clear job: the match itself. Ends, throws, the hammer, scoring,
// the AI opponent and the shot log. It owns no drawing and no input; the
// renderer reads this state and the input layer calls its methods.
//
// Teams: 'red' is the player (Ember Reds), 'blue' is the AI (Glacier Blues).
// Phases: 'title' -> 'aim' -> 'sliding' -> 'endSummary' -> ... -> 'matchEnd'

import {
  AI_ERROR, ENDS, HACK, POWER, STONES_PER_TEAM_PER_END, TEE,
} from './config.js';
import {
  distanceToButton, launchStone, makeStone, predictStop, settleStone,
  stepStones,
} from './physics.js';
import { range } from './random.js';

export function createMatch(random) {
  return {
    random: random || Math.random,
    phase: 'title',
    end: 1,
    scores: { red: 0, blue: 0 },
    stones: [], // stones resting (or sliding) on the sheet this end
    thrownThisEnd: { red: 0, blue: 0 },
    turn: 'red', // who throws next
    hammer: 'red', // who throws the last stone of this end
    aimAngleDeg: 0,
    powerPct: 62,
    curlDir: 1, // +1 out-turn, -1 in-turn (mirrored for the AI)
    sweeping: false,
    slideTime: 0,
    activeStone: null,
    endResult: null, // {red, blue} scored in the end just played
    log: [], // last shots, newest first: {team, text}
    winner: null,
    aiPause: 0, // seconds the AI "thinks" before its throw
    best: 0, // best player score, loaded from storage by main.js
    message: '',
  };
}

export function hammerForEnd(end) {
  return end % 2 === 1 ? 'red' : 'blue';
}

export function startMatch(match) {
  match.phase = 'aim';
  match.end = 1;
  match.scores = { red: 0, blue: 0 };
  match.stones = [];
  match.thrownThisEnd = { red: 0, blue: 0 };
  match.hammer = hammerForEnd(1);
  match.turn = match.hammer === 'red' ? 'blue' : 'red';
  match.aimAngleDeg = 0;
  match.powerPct = 62;
  match.curlDir = 1;
  match.sweeping = false;
  match.activeStone = null;
  match.endResult = null;
  match.log = [];
  match.winner = null;
  match.aiPause = 0;
  match.message = 'End 1 — Glacier Blues throw first. You hold the hammer.';
}

// Throw the current team's stone with the match's aim/power/curl.
export function throwStone(match) {
  if (match.phase !== 'aim') return false;
  const team = match.turn;
  const stone = makeStone(team, HACK.x, HACK.y);
  launchStone(stone, match.aimAngleDeg, match.powerPct, match.curlDir, POWER);
  match.stones.push(stone);
  match.activeStone = stone;
  match.thrownThisEnd[team]++;
  match.phase = 'sliding';
  match.slideTime = 0;
  match.sweeping = false;
  return true;
}

// One frame of match time. dt is seconds. `sweepHeld` is true while the
// player holds the sweep control. Returns sound events for the audio layer.
export function updateMatch(match, dt, sweepHeld) {
  const events = [];
  if (match.phase === 'sliding') {
    match.slideTime += dt;
    const sweeping = sweepHeld && match.activeStone && match.activeStone.moving;
    match.sweeping = !!sweeping;
    const hits = stepStones(match.stones, dt, match.sweeping);
    events.push(...hits.map((h) => ({ type: 'hit', strength: h.strength })));
    const anyMoving = match.stones.some((s) => s.moving);
    if (!anyMoving) {
      // Everything has stopped: remove stones that finished out of play.
      let removed = 0;
      for (const s of match.stones) if (settleStone(s)) removed++;
      if (removed > 0) events.push({ type: 'out', count: removed });
      match.activeStone = null;
      match.sweeping = false;
      finishThrow(match, events);
    }
    return events;
  }
  if (match.phase === 'aim' && match.turn === 'blue') {
    // The AI lines up its shot, then throws.
    match.aiPause -= dt;
    if (match.aiPause <= 0) {
      chooseAiShot(match);
      throwStone(match);
      events.push({ type: 'throw' });
    }
  }
  return events;
}

function finishThrow(match, events) {
  const totalThrown = match.thrownThisEnd.red + match.thrownThisEnd.blue;
  const total = STONES_PER_TEAM_PER_END * 2;
  if (totalThrown >= total) {
    scoreEnd(match);
    events.push({ type: 'endScored' });
    return;
  }
  // Throws alternate; the hammer team throws last.
  match.turn = match.turn === 'red' ? 'blue' : 'red';
  match.phase = 'aim';
  match.aimAngleDeg = 0;
  match.powerPct = 62;
  if (match.turn === 'blue') {
    match.aiPause = 0.9 + match.random() * 0.8;
    match.message = 'Glacier Blues are lining up…';
  } else {
    match.message = 'Your throw — drag to aim, set the weight, SPACE to throw.';
  }
}

// Score the end: the team whose stone sits closest to the button scores
// one for every stone closer than the opponent's closest stone.
export function scoreEnd(match) {
  const inHouse = match.stones.filter((s) => !s.out
    && distanceToButton(s, TEE) < 112 + 16);
  const reds = inHouse.filter((s) => s.team === 'red')
    .map((s) => distanceToButton(s, TEE)).sort((a, b) => a - b);
  const blues = inHouse.filter((s) => s.team === 'blue')
    .map((s) => distanceToButton(s, TEE)).sort((a, b) => a - b);
  let scored = { red: 0, blue: 0 };
  if (reds.length > 0 && (blues.length === 0 || reds[0] < blues[0])) {
    const bestBlue = blues.length === 0 ? Infinity : blues[0];
    scored.red = reds.filter((d) => d < bestBlue).length;
  } else if (blues.length > 0 && (reds.length === 0 || blues[0] < reds[0])) {
    const bestRed = reds.length === 0 ? Infinity : reds[0];
    scored.blue = blues.filter((d) => d < bestRed).length;
  }
  match.scores.red += scored.red;
  match.scores.blue += scored.blue;
  match.endResult = scored;
  match.log.unshift({
    team: scored.red > scored.blue ? 'red' : scored.blue > scored.red ? 'blue' : null,
    text: scored.red === 0 && scored.blue === 0
      ? `End ${match.end}: blank — no score`
      : `End ${match.end}: ${scored.red > 0 ? `Reds +${scored.red}` : `Blues +${scored.blue}`}`,
  });
  match.log = match.log.slice(0, 5);
  if (match.end >= ENDS) {
    match.phase = 'matchEnd';
    match.winner = match.scores.red > match.scores.blue ? 'red'
      : match.scores.blue > match.scores.red ? 'blue' : 'tie';
    match.message = match.winner === 'red' ? 'You win the match!'
      : match.winner === 'blue' ? 'Glacier Blues take the match.'
      : 'A tied match — honours even.';
  } else {
    match.phase = 'endSummary';
    match.message = scored.red === 0 && scored.blue === 0
      ? 'Blank end — no score.'
      : scored.red > 0 ? `You take ${scored.red} in end ${match.end}!`
      : `Glacier Blues take ${scored.blue} in end ${match.end}.`;
  }
}

export function nextEnd(match) {
  if (match.phase !== 'endSummary') return;
  match.end++;
  match.stones = [];
  match.thrownThisEnd = { red: 0, blue: 0 };
  match.hammer = hammerForEnd(match.end);
  match.turn = match.hammer === 'red' ? 'blue' : 'red';
  match.phase = 'aim';
  match.aimAngleDeg = 0;
  match.powerPct = 62;
  match.endResult = null;
  match.aiPause = match.turn === 'blue' ? 1.0 : 0;
  match.message = match.turn === 'blue'
    ? `End ${match.end} — Glacier Blues throw first.`
    : `End ${match.end} — you throw first.`;
}

// ---- The AI opponent ----------------------------------------------------
// A plain heuristic, no search: take out the opponent's best stone when it
// is winning, otherwise draw to the button. Noise keeps it human.

export function chooseAiShot(match) {
  const rnd = match.random;
  const inHouse = match.stones.filter((s) => !s.out
    && distanceToButton(s, TEE) < 112 + 16);
  const reds = inHouse.filter((s) => s.team === 'red')
    .sort((a, b) => distanceToButton(a, TEE) - distanceToButton(b, TEE));
  const blues = inHouse.filter((s) => s.team === 'blue')
    .sort((a, b) => distanceToButton(a, TEE) - distanceToButton(b, TEE));
  const redBest = reds.length > 0 ? distanceToButton(reds[0], TEE) : Infinity;
  const blueBest = blues.length > 0 ? distanceToButton(blues[0], TEE) : Infinity;
  const behind = redBest < blueBest;
  const lastStone = match.thrownThisEnd.blue === STONES_PER_TEAM_PER_END - 1;

  let aimX = TEE.x;
  let aimY = TEE.y;
  let power = 62;
  let shot = 'draw to the button';
  if (behind && reds.length > 0 && (rnd() < 0.62 || lastStone)) {
    // Take-out: aim at the red stone sitting closest, with weight.
    aimX = reds[0].x;
    aimY = reds[0].y;
    power = 84;
    shot = 'take-out on your best stone';
  } else if (blues.length === 0 && reds.length > 0) {
    // Nothing of ours in the house: draw in front of the button.
    aimX = TEE.x + range(rnd, -24, 24);
    aimY = TEE.y + range(rnd, 6, 30);
    power = 60;
    shot = 'draw to the button';
  } else {
    // Draw, slightly inside the button.
    aimX = TEE.x + range(rnd, -18, 18);
    aimY = TEE.y + range(rnd, -8, 18);
    power = 60 + range(rnd, -3, 3);
    shot = 'draw to the button';
  }
  // Convert the target point into an aim angle and a power, then add the
  // AI's error so its throws are beatable.
  const dx = aimX - HACK.x;
  const dy = aimY - HACK.y;
  let angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  angle += range(rnd, -AI_ERROR.angleDeg, AI_ERROR.angleDeg);
  // A longer target needs more weight: scale power by the target's range.
  const rangePx = Math.hypot(dx, dy);
  const fullRange = Math.hypot(TEE.x - HACK.x, TEE.y - HACK.y);
  power = Math.min(96, power * (0.55 + 0.45 * (rangePx / fullRange)));
  power += range(rnd, -AI_ERROR.powerPct, AI_ERROR.powerPct);
  match.aimAngleDeg = Math.max(-16, Math.min(16, angle));
  match.powerPct = Math.max(8, Math.min(100, power));
  match.curlDir = rnd() < 0.5 ? 1 : -1;
  // Correct for the curl and the friction with the real physics: simulate
  // the throw, measure where it stops against the target, and adjust.
  // A take-out only needs its line corrected — it is meant to run through
  // the target, not stop on it.
  const isTakeOut = shot.startsWith('take-out');
  for (let i = 0; i < 2; i++) {
    const stop = predictStop(HACK.x, HACK.y, match.aimAngleDeg,
      match.powerPct, match.curlDir, POWER, false);
    const reach = Math.hypot(aimX - HACK.x, aimY - HACK.y) || 1;
    match.aimAngleDeg += ((aimX - stop.x) / reach) * (180 / Math.PI) * 0.9;
    if (!isTakeOut) match.powerPct += (stop.y - aimY) * 0.06;
    match.aimAngleDeg = Math.max(-16, Math.min(16, match.aimAngleDeg));
    match.powerPct = Math.max(8, Math.min(100, match.powerPct));
  }
  // The AI's sweep: it sweeps its draws when the stone looks short.
  match.aiSweep = shot === 'draw to the button' && rnd() < 0.5;
  match.log.unshift({ team: 'blue', text: `Blues play a ${shot}` });
  match.log = match.log.slice(0, 5);
}

// Where the AI's stone would stop, used by the sweep decision while it
// slides. Kept simple: sweep while the stone is still moving and slow.
export function aiWantsSweep(match) {
  if (!match.activeStone || match.turn !== 'blue') return false;
  const s = match.activeStone;
  const speed = Math.hypot(s.vx, s.vy);
  return !!match.aiSweep && speed > 40 && speed < 260 && s.y > 300;
}

// Stones still to throw this end, per team (for the HUD's stone icons).
export function stonesLeft(match, team) {
  return STONES_PER_TEAM_PER_END - match.thrownThisEnd[team];
}

// The closest stone of each team to the button, for the HUD's "shot rock".
export function shotRock(match) {
  let best = null;
  let bestD = Infinity;
  for (const s of match.stones) {
    if (s.out) continue;
    const d = distanceToButton(s, TEE);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { team: best.team, dist: bestD } : null;
}

// Make a throw from a scripted scene (used by shots.js and by tests).
export function scriptedThrow(match, team, aimAngleDeg, powerPct, curlDir) {
  match.turn = team;
  match.aimAngleDeg = aimAngleDeg;
  match.powerPct = powerPct;
  match.curlDir = curlDir;
  match.phase = 'aim';
  return throwStone(match);
}
