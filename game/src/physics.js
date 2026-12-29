// Frostline Curling — stone physics.
// One clear job: how a stone slides, curls, hits other stones and stops.
// Pure functions over plain stone objects, no DOM, so the same code runs
// in the browser and in the headless tests.
//
// A stone: { x, y, vx, vy, team, curlDir (+1 / -1), moving, out, swept }
// Positions are canvas pixels; the sheet runs top (house) to bottom (hack).

import {
  BACK_LINE_Y, CURL, FRICTION, NEAR_HOG_Y, RESTITUTION, SHEET, STOP_SPEED,
  STONE_R,
} from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    curlDir: 1, moving: false, out: false, sweeping: false,
    trail: [], // brush-trail marks left while sweeping, {x, y, age}
  };
}

// Launch a stone from the hack: aimAngleDeg is measured from straight up
// the sheet (negative aims left), powerPct is 0..100.
export function launchStone(stone, aimAngleDeg, powerPct, curlDir, power) {
  const speed = power.minSpeed + (powerPct / 100) * (power.maxSpeed - power.minSpeed);
  const a = (aimAngleDeg * Math.PI) / 180;
  stone.vx = Math.sin(a) * speed;
  stone.vy = -Math.cos(a) * speed;
  stone.curlDir = curlDir;
  stone.moving = true;
}

// One physics step of dt seconds. `sweeping` is true while a sweeper is
// working the ice in front of the stone. Returns events for sound/render:
// [{type:'hit', strength}] when stones collide.
export function stepStones(stones, dt, sweeping) {
  const events = [];
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= STOP_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false; s.sweeping = false;
      continue;
    }
    // Friction: sweeping melts the pebble, so the stone runs farther.
    const decel = sweeping ? FRICTION.sweeping : FRICTION.base;
    const drop = decel * dt;
    if (drop >= speed) { s.vx = 0; s.vy = 0; }
    else { s.vx *= (speed - drop) / speed; s.vy *= (speed - drop) / speed; }
    // Curl: a sideways push that grows as the stone slows, in the
    // direction the thrower chose. Sweeping straightens the line.
    const nx = -s.vy / speed;
    const ny = s.vx / speed;
    const curlAccel = CURL.accel * (1 - speed / 820) * (sweeping ? CURL.sweepFactor : 1);
    s.vx += nx * s.curlDir * curlAccel * dt;
    s.vy += ny * s.curlDir * curlAccel * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.sweeping = sweeping;
    if (sweeping) s.trail.push({ x: s.x, y: s.y - 26, age: 0 });
    // Off the sheet sideways or far past the back line: gone for good.
    if (Math.abs(s.x - 640) > 320 || s.y < 12 || s.y > 720) {
      s.out = true; s.moving = false;
    }
  }
  // Stone-on-stone collisions: equal mass, elastic along the line of
  // centres, with a small loss (restitution). Stones at rest can be
  // knocked into motion by a hit.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (dist >= min || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Push the overlap apart so stones never sit inside each other.
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      // Exchange the velocity along the impact line.
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue; // already separating
      const impulse = -(1 + RESTITUTION) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const strength = Math.min(1, Math.abs(along) / 500);
      events.push({ type: 'hit', strength });
      if (Math.hypot(a.vx, a.vy) > STOP_SPEED) a.moving = true;
      if (Math.hypot(b.vx, b.vy) > STOP_SPEED) b.moving = true;
    }
  }
  // Age brush-trail marks; they fade over a few seconds.
  for (const s of stones) {
    for (const t of s.trail) t.age += dt;
    s.trail = s.trail.filter((t) => t.age < 4);
    if (s.trail.length > 90) s.trail.splice(0, s.trail.length - 90);
  }
  return events;
}

// A stone that has come to rest is out of play when it never crossed the
// near hog line, when it ran past the back line, or when it touched a side
// line. Returns true when the stone was removed.
export function settleStone(stone) {
  if (stone.out || stone.moving) return false;
  const pastBack = stone.y < BACK_LINE_Y;
  const shortOfHog = stone.y > NEAR_HOG_Y;
  const touchingSide = Math.abs(stone.x - SHEET.centerX) > (SHEET.right - SHEET.left) / 2 - 2;
  if (pastBack || shortOfHog || touchingSide) {
    stone.out = true;
    return true;
  }
  return false;
}

// Distance from a stone's centre to the button (the house centre).
export function distanceToButton(stone, tee) {
  return Math.hypot(stone.x - tee.x, stone.y - tee.y);
}

// Simulate a throw with no other stones: where would it stop? Used for the
// aim guideline and for the AI's sweep decisions. Returns {x, y}.
export function predictStop(startX, startY, aimAngleDeg, powerPct, curlDir, power, sweeping) {
  const probe = makeStone('red', startX, startY);
  launchStone(probe, aimAngleDeg, powerPct, curlDir, power);
  const dt = 1 / 120;
  for (let n = 0; n < 60 * 12; n++) {
    stepStones([probe], dt, sweeping);
    if (!probe.moving) break;
  }
  return { x: probe.x, y: probe.y, out: probe.out };
}

// Sample the predicted path for the dotted aim guideline.
export function predictPath(startX, startY, aimAngleDeg, powerPct, curlDir, power) {
  const probe = makeStone('red', startX, startY);
  launchStone(probe, aimAngleDeg, powerPct, curlDir, power);
  const points = [];
  const dt = 1 / 60;
  for (let n = 0; n < 60 * 8; n++) {
    stepStones([probe], dt, false);
    if (n % 4 === 0) points.push({ x: probe.x, y: probe.y });
    if (!probe.moving) break;
  }
  return points;
}
