// Frostline Curling — input.
// One clear job: turn mouse, touch and keyboard into game actions.
// The view object carries the live pointer state the renderer reads
// (aim position, sweep held); the match is changed only through the
// callbacks main.js wires up here.

import { AIM_MAX_DEG, HACK } from './config.js';

export function createView() {
  return {
    mouseX: HACK.x,
    mouseY: HACK.y - 200,
    mouseDown: false,
    sweepHeld: false,
    paused: false,
    muted: false,
    aimPath: null,
  };
}

// Aim angle from a pointer position: the angle of the line from the hack
// through the pointer, clamped to the sheet's aim range.
export function aimAngleFromPointer(px, py) {
  const dx = px - HACK.x;
  const dy = HACK.y - py; // up-sheet distance
  if (dy <= 10) return 0;
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return Math.max(-AIM_MAX_DEG, Math.min(AIM_MAX_DEG, deg));
}

export function attachInput(canvas, match, view, actions) {
  const rectOf = () => {
    if (typeof canvas.getBoundingClientRect === 'function') {
      return canvas.getBoundingClientRect();
    }
    return { left: 0, top: 0, width: canvas.width, height: canvas.height };
  };
  const toGame = (clientX, clientY) => {
    const r = rectOf();
    return {
      x: ((clientX - r.left) / r.width) * canvas.width,
      y: ((clientY - r.top) / r.height) * canvas.height,
    };
  };

  const onPointerMove = (clientX, clientY) => {
    const p = toGame(clientX, clientY);
    view.mouseX = p.x;
    view.mouseY = p.y;
    if (match.phase === 'aim' && match.turn === 'red') {
      match.aimAngleDeg = aimAngleFromPointer(p.x, p.y);
    }
  };
  const onPointerDown = (clientX, clientY) => {
    const p = toGame(clientX, clientY);
    view.mouseX = p.x;
    view.mouseY = p.y;
    view.mouseDown = true;
    if (match.phase === 'sliding') {
      view.sweepHeld = true;
      return;
    }
    actions.primary();
  };
  const onPointerUp = () => {
    view.mouseDown = false;
    view.sweepHeld = false;
  };

  if (canvas.addEventListener) {
    canvas.addEventListener('mousemove', (e) => onPointerMove(e.clientX, e.clientY));
    canvas.addEventListener('mousedown', (e) => onPointerDown(e.clientX, e.clientY));
    canvas.addEventListener('mouseup', onPointerUp);
    canvas.addEventListener('mouseleave', onPointerUp);
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0]) onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', onPointerUp);
    canvas.addEventListener('wheel', (e) => {
      if (match.phase === 'aim' && match.turn === 'red') {
        match.powerPct = Math.max(5, Math.min(100,
          match.powerPct + (e.deltaY < 0 ? 2 : -2)));
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  const keyHandler = (e) => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'm' || k === 'M') { actions.toggleMute(); return; }
    if (k === 'p' || k === 'P') { view.paused = !view.paused; return; }
    if (view.paused) return;
    if (match.phase === 'title' && (k === 'Enter' || k === ' ')) { actions.primary(); return; }
    if (match.phase === 'matchEnd' && (k === 'r' || k === 'R' || k === 'Enter' || k === ' ')) { actions.restart(); return; }
    if (match.phase === 'endSummary' && (k === 'Enter' || k === ' ')) { actions.primary(); return; }
    if (match.phase === 'aim' && match.turn === 'red') {
      if (k === 'ArrowLeft') match.aimAngleDeg = Math.max(-AIM_MAX_DEG, match.aimAngleDeg - 1);
      else if (k === 'ArrowRight') match.aimAngleDeg = Math.min(AIM_MAX_DEG, match.aimAngleDeg + 1);
      else if (k === 'ArrowUp') match.powerPct = Math.min(100, match.powerPct + 2);
      else if (k === 'ArrowDown') match.powerPct = Math.max(5, match.powerPct - 2);
      else if (k === 'c' || k === 'C') match.curlDir = -match.curlDir;
      else if (k === ' ') { actions.primary(); if (e.preventDefault) e.preventDefault(); }
    } else if (match.phase === 'sliding' && k === ' ') {
      view.sweepHeld = true;
      if (e.preventDefault) e.preventDefault();
    }
  };
  const keyUpHandler = (e) => {
    if (e.key === ' ') view.sweepHeld = false;
  };

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', keyHandler);
    window.addEventListener('keyup', keyUpHandler);
  }
  return { keyHandler, keyUpHandler };
}
