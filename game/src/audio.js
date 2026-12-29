// Frostline Curling — sound.
// One clear job: every sound the game makes, synthesised with WebAudio.
// No audio files, no network. Silent when the browser has no AudioContext
// (or when the player mutes), so headless renders never break.

export function createAudio() {
  const audio = { ctx: null, muted: false, slideGain: null, slideSrc: null };
  try {
    const AC = typeof AudioContext !== 'undefined' ? AudioContext
      : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null;
    if (AC) audio.ctx = new AC();
  } catch {
    audio.ctx = null;
  }
  return audio;
}

function now(audio) {
  return audio.ctx ? audio.ctx.currentTime : 0;
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = now(audio);
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, filterFreq, vol, type) {
  if (!audio.ctx || audio.muted) return;
  const t = now(audio);
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = type || 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start(t);
}

export function playThrow(audio) {
  blip(audio, 180, 0.12, 'triangle', 0.12, 320);
}

export function playHit(audio, strength) {
  // Stone on stone: a woody knock, louder for harder hits.
  noiseBurst(audio, 0.09, 900 + strength * 600, 0.10 + strength * 0.25, 'bandpass');
  blip(audio, 220 + strength * 120, 0.07, 'square', 0.05 + strength * 0.08);
}

export function playOut(audio) {
  blip(audio, 320, 0.18, 'sine', 0.08, 140);
}

export function playScore(audio) {
  // A small rising chime at the end of an end.
  blip(audio, 523, 0.16, 'sine', 0.12);
  setTimeout(() => blip(audio, 659, 0.16, 'sine', 0.12), 130);
  setTimeout(() => blip(audio, 784, 0.28, 'sine', 0.14), 260);
}

export function playClick(audio) {
  blip(audio, 660, 0.05, 'sine', 0.06);
}

export function playWin(audio) {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => blip(audio, f, 0.3, 'triangle', 0.12), i * 150);
  });
}

// The slide sound: a looped filtered noise whose gain follows the stone's
// speed, started when a stone is thrown and stopped when it rests.
export function startSlide(audio) {
  if (!audio.ctx || audio.muted || audio.slideSrc) return;
  const len = audio.ctx.sampleRate;
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = audio.ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start();
  audio.slideSrc = src;
  audio.slideGain = gain;
}

export function setSlideLevel(audio, level) {
  if (audio.slideGain && !audio.muted) {
    audio.slideGain.gain.setTargetAtTime(Math.min(0.16, level * 0.16),
      now(audio), 0.05);
  }
}

export function stopSlide(audio) {
  if (audio.slideSrc) {
    try { audio.slideSrc.stop(); } catch { /* already stopped */ }
    audio.slideSrc = null;
    audio.slideGain = null;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (muted) stopSlide(audio);
}
