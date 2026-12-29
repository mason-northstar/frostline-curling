// Frostline Curling — boot and game loop.
// One clear job: wire the match, the renderer, the input and the sound
// together, run the frame loop, and expose a small hook (window.__curling)
// so headless tests and the screenshot renderer can drive the game.
//
// Shot mode: `?shot=start|play|sweep|end&seed=1` builds a fixed scene and
// sets window.__shotReady after its first frame, instead of starting the
// title screen. The game itself never reads the network.

import { CANVAS_H, CANVAS_W, POWER, STORAGE_BEST_KEY } from './config.js';
import { predictPath } from './physics.js';
import { attachInput, createView } from './input.js';
import { draw } from './render.js';
import { setupShot } from './shots.js';
import {
  aiWantsSweep, createMatch, nextEnd, startMatch, throwStone, updateMatch,
} from './world.js';
import {
  createAudio, playClick, playHit, playOut, playScore, playThrow, playWin,
  setMuted, setSlideLevel, startSlide, stopSlide,
} from './audio.js';

export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const match = createMatch(Math.random);
  const view = createView();
  const audio = createAudio();
  let shotMode = null;

  try {
    const params = new URLSearchParams(
      typeof window !== 'undefined' && window.location ? window.location.search : '');
    shotMode = params.get('shot');
    const seed = Number(params.get('seed') || '1');
    if (shotMode) setupShot(match, shotMode, seed);
  } catch {
    shotMode = null;
  }

  // Best match from storage (best player score), shown on the title screen.
  try {
    const stored = typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_BEST_KEY) : null;
    match.best = stored ? Number(stored) || 0 : 0;
  } catch {
    match.best = 0;
  }

  const actions = {
    primary() {
      if (view.paused) return;
      if (match.phase === 'title') {
        playClick(audio);
        startMatch(match);
      } else if (match.phase === 'aim' && match.turn === 'red') {
        if (throwStone(match)) {
          playThrow(audio);
          startSlide(audio);
        }
      } else if (match.phase === 'endSummary') {
        playClick(audio);
        nextEnd(match);
      } else if (match.phase === 'matchEnd') {
        playClick(audio);
        startMatch(match);
      }
    },
    restart() {
      playClick(audio);
      startMatch(match);
    },
    toggleMute() {
      view.muted = !view.muted;
      setMuted(audio, view.muted);
    },
  };

  attachInput(canvas, match, view, actions);

  function handleEvents(events) {
    for (const e of events) {
      if (e.type === 'hit') playHit(audio, e.strength);
      else if (e.type === 'out') playOut(audio);
      else if (e.type === 'endScored') {
        stopSlide(audio);
        playScore(audio);
        if (match.phase === 'matchEnd' && match.winner === 'red') playWin(audio);
        if (match.phase === 'matchEnd' && match.winner === 'red'
          && match.scores.red > match.best) {
          match.best = match.scores.red;
          try {
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem(STORAGE_BEST_KEY, String(match.best));
            }
          } catch { /* storage unavailable */ }
        }
      } else if (e.type === 'throw') {
        playThrow(audio);
        startSlide(audio);
      }
    }
  }

  // One frame. dt is seconds. Exposed for headless driving.
  function step(dt) {
    if (view.paused) return;
    if (shotMode) {
      // Shot scenes are frozen tableaus: no match updates, only a render.
      return;
    }
    const sweepHeld = view.sweepHeld
      || view.mouseDown && match.phase === 'sliding'
      || aiWantsSweep(match);
    const events = updateMatch(match, dt, sweepHeld);
    handleEvents(events);
    if (match.phase === 'sliding' && match.activeStone) {
      const s = match.activeStone;
      setSlideLevel(audio, Math.hypot(s.vx, s.vy) / 700);
    } else if (match.phase !== 'sliding') {
      stopSlide(audio);
    }
    // Keep the aim guideline fresh while the player aims.
    if (match.phase === 'aim' && match.turn === 'red') {
      view.aimPath = predictPath(640, 648, match.aimAngleDeg,
        match.powerPct, match.curlDir, POWER);
    } else {
      view.aimPath = null;
    }
    // The sweep scene's aim path is not needed; the play scene needs one.
    if (shotMode === 'play') {
      view.aimPath = predictPath(640, 648, match.aimAngleDeg,
        match.powerPct, match.curlDir, POWER);
    }
  }

  function render() {
    // The play shot needs its guideline even in frozen shot mode.
    if (shotMode === 'play' && !view.aimPath) {
      view.aimPath = predictPath(640, 648, match.aimAngleDeg,
        match.powerPct, match.curlDir, POWER);
    }
    draw(ctx, match, view);
  }

  let last = 0;
  let frames = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    step(dt);
    render();
    frames++;
    if (shotMode && frames === 2 && typeof window !== 'undefined') {
      window.__shotReady = true;
    }
    if (typeof requestAnimationFrame === 'function' && !shotMode) {
      requestAnimationFrame(frame);
    }
  }

  if (typeof window !== 'undefined') {
    window.__curling = { match, view, audio, step, render, canvas };
  }

  if (shotMode) {
    // Frozen scene: render twice (the second pass settles the trail and
    // the guideline), then report ready.
    step(1 / 60);
    render();
    step(1 / 60);
    render();
    if (typeof window !== 'undefined') window.__shotReady = true;
  } else if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(frame);
  } else {
    // No rAF (headless): run a few frames so the first paint exists.
    for (let i = 0; i < 3; i++) { step(1 / 60); render(); }
  }
  return { match, view, audio, step, render };
}

// Browser boot: find the canvas and start.
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  const start = () => {
    const canvas = document.getElementById('game');
    if (canvas) boot(canvas);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
}
