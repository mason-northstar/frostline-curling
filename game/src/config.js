// Frostline Curling — configuration.
// One clear job: every number that tunes the sheet, the stones, the match
// and the physics lives here, so the rest of the game reads like rules.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The sheet is a vertical strip down the middle of the canvas, seen from
// above. The house sits near the top; the hack (where stones are thrown
// from) sits near the bottom.
export const SHEET = {
  left: 400,
  right: 880,
  top: 10,
  bottom: 710,
  centerX: 640,
};
export const TEE = { x: 640, y: 132 }; // centre of the house (the button)
export const HOUSE_R = { twelve: 112, eight: 76, four: 42, button: 14 };
export const BACK_LINE_Y = 62; // stones resting past this line are out
export const TEE_LINE_Y = 132;
export const FAR_HOG_Y = 224; // far hog line (between tee line and hack)
export const NEAR_HOG_Y = 548; // near hog line: a stone must cross it
export const HACK = { x: 640, y: 648 };
export const STONE_R = 16;

export const TEAMS = {
  red: {
    name: 'Ember Reds',
    short: 'RED',
    stone: '#d92626',
    stoneDark: '#8f1414',
    handle: '#f4f4f4',
  },
  blue: {
    name: 'Glacier Blues',
    short: 'BLU',
    stone: '#2563d8',
    stoneDark: '#123a8a',
    handle: '#ffe9a8',
  },
};

// A match is 6 ends, 4 stones per team per end. The hammer (last stone)
// belongs to the player in odd ends and to the AI in even ends.
export const ENDS = 6;
export const STONES_PER_TEAM_PER_END = 4;

// Throwing: power is a percentage. It maps to a launch speed; the sheet's
// friction then decides where the stone stops. Tuned so a 62% draw stops
// on the button (516 px of travel), a soft guard stops in front of the
// house, and full weight runs out the back — as in real curling.
export const POWER = { minSpeed: 200, maxSpeed: 610 };
export const AIM_MAX_DEG = 16; // how far off straight a throw can aim
export const CURL = {
  // Lateral acceleration while sliding, scaled by (1 - speed/maxSpeed):
  // a stone curls hardest as it slows, like real granite on pebbled ice.
  accel: 34,
  sweepFactor: 0.35, // sweeping straightens the line
};
export const FRICTION = {
  base: 200, // px/s^2 of deceleration on clean ice
  sweeping: 130, // sweeping melts the pebble: the stone runs ~50% farther
};
export const RESTITUTION = 0.9; // bounciness of stone-on-stone hits
export const STOP_SPEED = 6; // below this speed a stone is at rest

// How far a human's aim can wobble the AI's throws (degrees / power %).
export const AI_ERROR = { angleDeg: 2.2, powerPct: 6 };

export const STORAGE_BEST_KEY = 'frostline-curling-best';
