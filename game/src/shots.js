// Frostline Curling — screenshot scenes.
// One clear job: build the four deterministic scenes the screenshots show,
// from `?shot=start|play|sweep|end&seed=1`. Each scene sets the match state
// directly (no random play), renders once, and the boot code then sets
// window.__shotReady so a headless renderer knows the frame is done.
//
// Scenes:
//   start — the title screen over an empty sheet.
//   play  — mid-match: end 3, stones in and around the house, the player
//           aiming a draw with the dotted guideline and the power meter.
//   sweep — a stone sliding with both sweepers working and a brush trail
//           behind it, mid-sheet.
//   end   — the final result: Reds win 7–4 after six ends.

import { HACK, TEE } from './config.js';
import { makeStone } from './physics.js';
import { mulberry32 } from './random.js';

function place(match, team, x, y, curlDir) {
  const s = makeStone(team, x, y);
  s.curlDir = curlDir || 1;
  match.stones.push(s);
  return s;
}

export function setupShot(match, name, seed) {
  const rnd = mulberry32(seed || 1);
  match.best = 5;
  if (name === 'start') {
    match.phase = 'title';
    match.message = 'Six ends. Eight stones a side per end. One button.';
    return;
  }
  if (name === 'play') {
    match.phase = 'aim';
    match.end = 3;
    match.scores = { red: 2, blue: 1 };
    match.thrownThisEnd = { red: 2, blue: 2 };
    match.turn = 'red';
    match.hammer = 'red';
    match.aimAngleDeg = -2.5;
    match.powerPct = 68;
    match.curlDir = 1;
    // Stones from the ends already played, in and around the house.
    place(match, 'red', TEE.x - 12, TEE.y + 18, 1);
    place(match, 'red', TEE.x + 58, TEE.y - 34, -1);
    place(match, 'blue', TEE.x + 30, TEE.y + 52, 1);
    place(match, 'blue', TEE.x - 74, TEE.y - 62, -1);
    place(match, 'red', TEE.x + 96, TEE.y + 88, 1);
    match.log = [
      { team: 'red', text: 'End 2: Reds +2' },
      { team: 'blue', text: 'Blues play a draw to the button' },
      { team: 'red', text: 'End 1: blank — no score' },
    ];
    match.message = 'Your throw — drag to aim, set the weight, SPACE to throw.';
    return;
  }
  if (name === 'sweep') {
    match.phase = 'sliding';
    match.end = 2;
    match.scores = { red: 1, blue: 0 };
    match.thrownThisEnd = { red: 1, blue: 1 };
    match.turn = 'red';
    match.hammer = 'blue';
    place(match, 'blue', TEE.x + 44, TEE.y + 30, 1);
    place(match, 'red', TEE.x - 58, TEE.y - 40, -1);
    // The sliding stone, halfway up the sheet, with a brush trail already
    // laid behind it from the hack.
    const s = makeStone('red', HACK.x - 26, 402);
    s.vx = -14;
    s.vy = -330;
    s.curlDir = 1;
    s.moving = true;
    s.sweeping = true;
    for (let i = 0; i < 26; i++) {
      s.trail.push({ x: HACK.x - 26 + rnd() * 8 - 4, y: 402 + i * 9, age: rnd() * 1.2 });
    }
    match.stones.push(s);
    match.activeStone = s;
    match.sweeping = true;
    match.slideTime = 0.6;
    match.log = [
      { team: 'red', text: 'Reds play a firm draw' },
      { team: 'blue', text: 'End 1: Reds +1' },
    ];
    match.message = 'HOLD SPACE — sweeping! The stone runs farther and straighter.';
    return;
  }
  if (name === 'end') {
    match.phase = 'matchEnd';
    match.end = 6;
    match.scores = { red: 7, blue: 4 };
    match.winner = 'red';
    match.thrownThisEnd = { red: 4, blue: 4 };
    match.hammer = 'red';
    place(match, 'red', TEE.x - 10, TEE.y + 8, 1);
    place(match, 'red', TEE.x + 34, TEE.y - 26, -1);
    place(match, 'blue', TEE.x + 66, TEE.y + 44, 1);
    place(match, 'red', TEE.x - 52, TEE.y + 58, -1);
    place(match, 'blue', TEE.x - 88, TEE.y - 70, 1);
    match.log = [
      { team: 'red', text: 'End 6: Reds +2' },
      { team: 'red', text: 'End 5: Reds +1' },
      { team: 'blue', text: 'End 4: Blues +2' },
    ];
    match.message = 'You win the match!';
    return;
  }
  // Unknown shot name: fall back to the title.
  match.phase = 'title';
}
