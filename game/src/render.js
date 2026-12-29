// Frostline Curling — rendering.
// One clear job: draw everything on the canvas from the match state.
// All art is drawn in code (ice, rings, stones, sweepers); no images,
// no network. The HUD, the overlays and the aim guideline are drawn here
// too, so a screenshot always shows the whole game.

import {
  BACK_LINE_Y, CANVAS_H, CANVAS_W, ENDS, FAR_HOG_Y, HACK, HOUSE_R,
  NEAR_HOG_Y, SHEET, STONE_R, TEE, TEE_LINE_Y, TEAMS,
} from './config.js';
import { distanceToButton } from './physics.js';
import { mulberry32 } from './random.js';
import { shotRock, stonesLeft } from './world.js';

// Pebble dots on the ice: seeded once, so every frame looks the same.
const pebbleRandom = mulberry32(20261230);
const PEBBLES = [];
for (let i = 0; i < 420; i++) {
  PEBBLES.push({
    x: SHEET.left + 8 + pebbleRandom() * (SHEET.right - SHEET.left - 16),
    y: SHEET.top + 8 + pebbleRandom() * (SHEET.bottom - SHEET.top - 16),
    r: 0.7 + pebbleRandom() * 1.1,
    a: 0.05 + pebbleRandom() * 0.10,
  });
}

export function draw(ctx, match, view) {
  drawSurround(ctx);
  drawSheet(ctx);
  drawBrushTrails(ctx, match);
  if (match.phase === 'aim' && match.turn === 'red') drawAimGuide(ctx, match, view);
  drawStones(ctx, match);
  if (match.phase === 'sliding' && match.sweeping) drawSweepers(ctx, match);
  drawPanels(ctx, match, view);
  if (match.phase === 'title') drawTitle(ctx, match);
  else if (match.phase === 'endSummary') drawEndSummary(ctx, match);
  else if (match.phase === 'matchEnd') drawMatchEnd(ctx, match);
  if (view.paused && match.phase !== 'title') drawPaused(ctx);
}

function drawSurround(ctx) {
  // The rink surround: deep boards blue with a lighter ice apron.
  ctx.fillStyle = '#0d2137';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#123252';
  ctx.fillRect(SHEET.left - 26, 0, SHEET.right - SHEET.left + 52, CANVAS_H);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('F R O S T L I N E   R I N K', SHEET.centerX, CANVAS_H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px sans-serif';
  ctx.fillText('EST. 2026 — SHEET 3', SHEET.centerX, 24);
}

function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Ice.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.5, '#eef7fd');
  ice.addColorStop(1, '#d5e9f7');
  ctx.fillStyle = ice;
  ctx.fillRect(left, top, right - left, bottom - top);
  // Pebble.
  ctx.fillStyle = '#ffffff';
  for (const p of PEBBLES) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sheet border.
  ctx.strokeStyle = '#1c4e7a';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Centre line (hack to tee) and tee line.
  ctx.strokeStyle = 'rgba(200,30,30,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.centerX, HACK.y);
  ctx.lineTo(SHEET.centerX, TEE.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(left, TEE_LINE_Y);
  ctx.lineTo(right, TEE_LINE_Y);
  ctx.stroke();
  // Hog lines and back line.
  ctx.strokeStyle = 'rgba(200,30,30,0.85)';
  ctx.lineWidth = 3;
  for (const y of [FAR_HOG_Y, NEAR_HOG_Y, BACK_LINE_Y]) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200,30,30,0.85)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG', left + 6, FAR_HOG_Y - 5);
  ctx.fillText('HOG', left + 6, NEAR_HOG_Y - 5);
  ctx.fillText('BACK', left + 6, BACK_LINE_Y - 5);
  // The house: concentric rings around the button.
  ring(ctx, TEE.x, TEE.y, HOUSE_R.twelve, '#2f6fb2');
  ring(ctx, TEE.x, TEE.y, HOUSE_R.eight, '#f4f8fb');
  ring(ctx, TEE.x, TEE.y, HOUSE_R.four, '#d92626');
  ring(ctx, TEE.x, TEE.y, HOUSE_R.button, '#f4f8fb');
  // Hack: two footholds at the bottom.
  ctx.fillStyle = '#123252';
  ctx.fillRect(HACK.x - 34, HACK.y - 8, 26, 12);
  ctx.fillRect(HACK.x + 8, HACK.y - 8, 26, 12);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', HACK.x, HACK.y + 26);
}

function ring(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,100,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBrushTrails(ctx, match) {
  // Swept ice shines: a wet-looking blue sheen where the brooms passed.
  for (const s of match.stones) {
    for (const t of s.trail) {
      const alpha = Math.max(0, 0.5 * (1 - t.age / 4));
      ctx.fillStyle = `rgba(70,130,190,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStones(ctx, match) {
  const rock = shotRock(match);
  for (const s of match.stones) {
    if (s.out) continue;
    const team = TEAMS[s.team];
    // Shadow.
    ctx.fillStyle = 'rgba(10,40,70,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x + 3, s.y + 4, STONE_R, STONE_R * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    // Granite body.
    const g = ctx.createRadialGradient(s.x - 5, s.y - 6, 2, s.x, s.y, STONE_R);
    g.addColorStop(0, '#8d97a3');
    g.addColorStop(0.55, '#5d6a78');
    g.addColorStop(1, '#3c4753');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
    ctx.fill();
    // Team band.
    ctx.fillStyle = team.stone;
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE_R - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.stoneDark;
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE_R - 7, 0, Math.PI * 2);
    ctx.fill();
    // Handle: points up-sheet, tilted by the curl direction.
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.curlDir * 0.5);
    ctx.fillStyle = team.handle;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, -3, -STONE_R - 2, 6, 16, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Shot rock: a gold ring on the stone closest to the button.
    if (rock && rock.team === s.team && Math.abs(distanceToButton(s, TEE) - rock.dist) < 0.01) {
      ctx.strokeStyle = '#f5b301';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, STONE_R + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawSweepers(ctx, match) {
  const s = match.activeStone;
  if (!s) return;
  // Two sweepers beside the sliding stone, brooms scrubbing the ice just
  // ahead of it — the classic curling picture.
  for (const side of [-1, 1]) {
    const fx = s.x + side * 48; // the sweeper's feet, beside the stone
    const fy = s.y - 28;
    const hx = s.x + side * 16; // the broom head, on the ice ahead
    const hy = s.y - 30;
    // Broom head scrubbing the ice.
    ctx.fillStyle = '#e8d27a';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 13, 5, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,30,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Broom shaft from the head up to the sweeper's hands.
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(fx, fy - 22);
    ctx.stroke();
    // Body leaning forward over the broom.
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - side * 10, fy - 24);
    ctx.stroke();
    // Head, with a team-coloured cap.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(fx - side * 12, fy - 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = side < 0 ? '#d92626' : '#2563d8';
    ctx.beginPath();
    ctx.arc(fx - side * 12, fy - 32, 7, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#123252';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEPING!', SHEET.centerX, s.y - 80);
}

function drawAimGuide(ctx, match, view) {
  const points = view.aimPath || [];
  if (points.length < 2) return;
  ctx.strokeStyle = 'rgba(18,50,82,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 7]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(HACK.x, HACK.y);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const last = points[points.length - 1];
  ctx.strokeStyle = 'rgba(18,50,82,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(last.x, last.y, 12, 0, Math.PI * 2);
  ctx.stroke();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawPanels(ctx, match, view) {
  // ---- Left panel: scoreboard, end, hammer, stones, power, curl ----
  const LX = 24;
  panel(ctx, LX, 20, 340, 250);
  ctx.fillStyle = '#e8f2f8';
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('FROSTLINE CURLING', LX + 14, 52);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9db8cc';
  ctx.fillText('Ember Reds (you)  vs  Glacier Blues', LX + 14, 74);
  // Score.
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = TEAMS.red.stone;
  ctx.fillText(String(match.scores.red), LX + 14, 128);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('—', LX + 78, 126);
  ctx.fillStyle = TEAMS.blue.stone;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(match.scores.blue), LX + 118, 128);
  // End + hammer.
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`END ${Math.min(match.end, ENDS)} / ${ENDS}`, LX + 14, 164);
  const hammerTeam = TEAMS[match.hammer];
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, LX + 14, 190);
  // Stones left this end.
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '15px sans-serif';
  ctx.fillText('Stones left:', LX + 14, 220);
  drawStoneIcons(ctx, LX + 118, 214, 'red', stonesLeft(match, 'red'));
  drawStoneIcons(ctx, LX + 118, 238, 'blue', stonesLeft(match, 'blue'));
  ctx.fillStyle = '#9db8cc';
  ctx.font = '13px sans-serif';
  ctx.fillText(`RED ${stonesLeft(match, 'red')}    BLU ${stonesLeft(match, 'blue')}`, LX + 218, 226);

  // Power meter + curl selector (aim phase, your throw).
  panel(ctx, LX, 286, 340, 190);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('YOUR THROW', LX + 14, 314);
  const aiming = match.phase === 'aim' && match.turn === 'red';
  ctx.font = '15px sans-serif';
  ctx.fillStyle = aiming ? '#e8f2f8' : '#7d94a8';
  ctx.fillText(`Weight: ${match.powerPct}%  ${powerWord(match.powerPct)}`, LX + 14, 340);
  // Meter bar.
  ctx.fillStyle = '#0a1a2c';
  ctx.fillRect(LX + 14, 352, 312, 18);
  const grad = ctx.createLinearGradient(LX + 14, 0, LX + 326, 0);
  grad.addColorStop(0, '#3fae5a');
  grad.addColorStop(0.6, '#ffd76a');
  grad.addColorStop(1, '#d92626');
  ctx.fillStyle = grad;
  ctx.fillRect(LX + 14, 352, 312 * (match.powerPct / 100), 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(LX + 14, 352, 312, 18);
  ctx.fillStyle = '#9db8cc';
  ctx.font = '13px sans-serif';
  ctx.fillText('↑ / ↓ or wheel: weight   •   drag mouse: aim', LX + 14, 392);
  ctx.fillText(`Curl: ${match.curlDir === 1 ? 'out-turn' : 'in-turn'}   (C to switch)`, LX + 14, 412);
  ctx.fillText(`Aim: ${match.aimAngleDeg >= 0 ? '+' : ''}${match.aimAngleDeg.toFixed(1)}°`, LX + 14, 432);
  ctx.fillStyle = aiming ? '#ffd76a' : '#7d94a8';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(aiming ? 'SPACE / click: throw' : match.phase === 'sliding' ? 'HOLD SPACE: sweep!' : '', LX + 14, 458);

  // Bottom-left: status message.
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, match.message || ' ', LX + 14, 520, 320, 22);

  // ---- Right panel: shot log, shot rock, help ----
  const RX = 916;
  panel(ctx, RX, 20, 340, 250);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('SHOT LOG', RX + 14, 52);
  ctx.font = '15px sans-serif';
  if (match.log.length === 0) {
    ctx.fillStyle = '#7d94a8';
    ctx.fillText('No shots yet — throw the first stone.', RX + 14, 80);
  } else {
    match.log.slice(0, 5).forEach((entry, i) => {
      ctx.fillStyle = entry.team ? TEAMS[entry.team].stone : '#e8f2f8';
      ctx.fillText(entry.text, RX + 14, 80 + i * 24);
    });
  }
  const rock = shotRock(match);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('SHOT ROCK', RX + 14, 216);
  ctx.font = '15px sans-serif';
  if (rock) {
    ctx.fillStyle = TEAMS[rock.team].stone;
    ctx.fillText(`${TEAMS[rock.team].name} — ${Math.round(rock.dist)} px from the button`, RX + 14, 242);
  } else {
    ctx.fillStyle = '#7d94a8';
    ctx.fillText('No stone in the house yet.', RX + 14, 242);
  }

  panel(ctx, RX, 286, 340, 190);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('HOW TO PLAY', RX + 14, 314);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#c6d8e6';
  const help = [
    '• Move the mouse to aim up the sheet.',
    '• ↑ / ↓ sets the weight (power).',
    '• C switches the curl: in-turn / out-turn.',
    '• SPACE or click throws the stone.',
    '• While it slides, HOLD SPACE to sweep:',
    '  the stone runs farther and straighter.',
    '• Closest stone to the button scores the end.',
    '• P pause   •   M mute   •   R restart',
  ];
  help.forEach((line, i) => ctx.fillText(line, RX + 14, 338 + i * 18));

  ctx.fillStyle = '#7d94a8';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(view.muted ? 'Sound: off (M to unmute)' : 'Sound: on (M to mute)', RX + 14, 520);
  ctx.fillText('Best match: ' + (match.best > 0 ? `you ${match.best}` : '—'), RX + 14, 542);
}

function drawStoneIcons(ctx, x, y, team, count) {
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < count ? TEAMS[team].stone : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.arc(x + i * 20, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function powerWord(powerPct) {
  if (powerPct < 38) return 'a soft guard';
  if (powerPct < 56) return 'a draw';
  if (powerPct < 68) return 'a firm draw';
  if (powerPct < 84) return 'a take-out';
  return 'a peel — full weight';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(6,18,32,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function overlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = '#0e2438';
  ctx.strokeStyle = '#3f6d94';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, match) {
  dim(ctx);
  overlayPanel(ctx, 300, 130, 680, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('FROSTLINE', 640, 210);
  ctx.fillStyle = '#e8f2f8';
  ctx.fillText('CURLING', 640, 272);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#9db8cc';
  ctx.fillText('Six ends. Eight stones a side per end. One button.', 640, 312);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '17px sans-serif';
  ctx.fillText('You are the Ember Reds. Beat the Glacier Blues.', 640, 346);
  ctx.fillText('Aim with the mouse, set the weight, throw with SPACE.', 640, 374);
  ctx.fillText('Hold SPACE while the stone slides to sweep.', 640, 402);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', 640, 470);
  if (match.best > 0) {
    ctx.fillStyle = '#9db8cc';
    ctx.font = '15px sans-serif';
    ctx.fillText(`Your best match so far: ${match.best} points`, 640, 510);
  }
  ctx.fillStyle = '#7d94a8';
  ctx.font = '13px sans-serif';
  ctx.fillText('An original game — drawn and sounded in code, no copied art.', 640, 544);
}

function drawEndSummary(ctx, match) {
  dim(ctx);
  overlayPanel(ctx, 380, 200, 520, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`END ${match.end} COMPLETE`, 640, 260);
  const r = match.endResult || { red: 0, blue: 0 };
  ctx.font = '22px sans-serif';
  if (r.red === 0 && r.blue === 0) ctx.fillText('Blank end — nobody scores.', 640, 310);
  else if (r.red > 0) ctx.fillText(`Ember Reds take ${r.red} point${r.red > 1 ? 's' : ''}!`, 640, 310);
  else ctx.fillText(`Glacier Blues take ${r.blue} point${r.blue > 1 ? 's' : ''}.`, 640, 310);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = TEAMS.red.stone;
  ctx.fillText(String(match.scores.red), 580, 380);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('—', 640, 378);
  ctx.fillStyle = TEAMS.blue.stone;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(String(match.scores.blue), 700, 380);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CLICK FOR THE NEXT END', 640, 452);
}

function drawMatchEnd(ctx, match) {
  dim(ctx);
  overlayPanel(ctx, 330, 150, 620, 400);
  ctx.textAlign = 'center';
  const won = match.winner === 'red';
  const tied = match.winner === 'tie';
  ctx.fillStyle = won ? '#ffd76a' : '#e8f2f8';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(tied ? 'A TIED MATCH' : won ? 'YOU WIN!' : 'BLUES WIN', 640, 230);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '20px sans-serif';
  ctx.fillText(tied
    ? 'Honours even after six ends.'
    : won ? 'The Ember Reds take the Frostline rink!' : 'The Glacier Blues take the Frostline rink.', 640, 276);
  ctx.font = 'bold 52px sans-serif';
  ctx.fillStyle = TEAMS.red.stone;
  ctx.fillText(String(match.scores.red), 580, 360);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('—', 640, 358);
  ctx.fillStyle = TEAMS.blue.stone;
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(String(match.scores.blue), 700, 360);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', 640, 440);
  ctx.fillStyle = '#9db8cc';
  ctx.font = '15px sans-serif';
  ctx.fillText(`Final: Reds ${match.scores.red} — ${match.scores.blue} Blues, after ${ENDS} ends.`, 640, 500);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,18,32,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 360);
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P to resume', 640, 396);
}
