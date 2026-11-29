// ARENA ZERO — tuning constants. Every number the game plays by lives here,
// so balance is tuned in one place and the rules in world.js read it,
// never a magic number buried in logic.

// Fixed simulation step: the world advances in 1/60 s steps.
export const STEP = 1 / 60;

// Canvas and arena. Fighters stand on the floor line and may not leave the walls.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const ARENA = { left: 70, right: 1210, floorY: 612 };

// Match structure: best of three rounds, 60 seconds a round, first to 2 wins.
export const TIMER_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

// Fighter body and movement. The fighters are big on purpose: at 1280x720 a
// 200 px tall warrior reads at a glance, even when the screenshot is shrunk.
export const FIGHTER_WIDTH = 84;
export const FIGHTER_HEIGHT = 200;
export const WALK_SPEED = 340;
export const DASH_SPEED = 980;
export const DASH_TIME = 0.16;
export const DASH_COOLDOWN = 0.55;
export const JUMP_SPEED = 1000; // high enough to clear the other fighter (max rise ~217 px > 200 px body)
export const GRAVITY = 2300;

// Health and meter.
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_METER_COST = 50;
export const METER_ON_DEAL = 9; // meter gained by landing a hit
export const METER_ON_TAKE = 5; // meter gained by taking a hit

// Attacks. Each has a windup (startup), a hit window (active) and a recovery.
// range is the reach in pixels from the attacker's front edge.
export const ATTACKS = {
  light: {
    damage: 6, range: 110, startup: 0.06, active: 0.1, recover: 0.12,
    stun: 0.28, knockback: 130,
  },
  heavy: {
    damage: 12, range: 135, startup: 0.14, active: 0.12, recover: 0.28,
    stun: 0.48, knockback: 280,
  },
  special: {
    damage: 20, range: 190, startup: 0.18, active: 0.16, recover: 0.38,
    stun: 0.65, knockback: 430,
  },
};

// Blocking: a blocked hit still chips 20% through, and the blocker is stuck briefly.
export const BLOCK_CHIP = 0.2;
export const BLOCK_STUN = 0.16;

// Round flow timings.
export const KO_SLOWMO_TIME = 0.9; // slow-motion seconds on a KO
export const ROUND_INTRO_TIME = 1.6; // "ROUND 1 — FIGHT!" banner
export const ROUND_END_TIME = 2.0; // pause after a KO before the next round

// Palette: KAEL crimson blade, VEXA azure gauntlet, neon arena.
export const COLORS = {
  kael: '#ff2d55',
  kaelDark: '#8f0f2a',
  kaelGlow: '#ff5c7a',
  vexa: '#00b4ff',
  vexaDark: '#0a4d8f',
  vexaGlow: '#5cd6ff',
  arena: '#0a0e1a',
  floor: '#141a2e',
  neon: '#7b2ff7',
  gold: '#ffd166',
};

// Keyboard map. P1 on the left hand, P2 on the right; dash is Shift, or double-tap
// a direction. P pauses, R restarts from the victory screen, Enter/Space confirms.
export const KEYS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH', dash: 'ShiftLeft',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    light: 'KeyJ', heavy: 'KeyK', special: 'KeyL', dash: 'ShiftRight',
  },
};
export const GAME_KEYS = [
  ...Object.values(KEYS.p1), ...Object.values(KEYS.p2),
  'KeyP', 'Escape', 'Enter', 'Space', 'KeyR',
];

// Screens the game moves between.
export const SCREENS = {
  TITLE: 'title',
  FIGHT: 'fight',
  PAUSED: 'paused',
  ROUND_END: 'roundEnd',
  VICTORY: 'victory',
};

// The two fighters.
export const FIGHTERS = {
  kael: { id: 'kael', name: 'KAEL', title: 'Crimson Blade', blade: true },
  vexa: { id: 'vexa', name: 'VEXA', title: 'Azure Gauntlet', blade: false },
};
