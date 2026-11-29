// ARENA ZERO — the screenshot scenes behind ?shot=start|play|special|end.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (close the distance, strike in range, block sometimes,
// spend the meter on a special), so the frame is what a real fight looks
// like and the same seed always gives the same frame.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const EMPTY = {
  move: 0, jump: false, block: false, light: false, heavy: false,
  special: false, dash: 0, dashKey: false,
};

// Close the distance, strike when in range, block when the opponent winds up,
// and spend a full meter on a special. Aggression 0..1 tunes attack vs block.
function autopilot(state, me, opponent, aggression) {
  const r = state.random;
  const input = { ...EMPTY };
  const dist = Math.abs(me.x - opponent.x);
  const dir = opponent.x > me.x ? 1 : -1;
  const oppAttacking = opponent.attack !== null;
  if (oppAttacking && dist < 200 && r.next() < 0.35 * (1 - aggression * 0.5)) {
    input.block = true;
    return input;
  }
  if (dist > 170) {
    input.move = dir;
    if (r.next() < 0.03 && me.dashCooldown <= 0) input.dashKey = true;
    if (r.next() < 0.01) input.jump = true;
    return input;
  }
  const roll = r.next();
  if (me.meter >= 50 && roll < 0.16 * aggression + 0.05) {
    input.special = true;
  } else if (roll < 0.45 * aggression + 0.15) {
    input.light = true;
  } else if (roll < 0.7 * aggression + 0.2) {
    input.heavy = true;
  } else if (roll < 0.8) {
    input.move = dir;
  } else {
    input.block = true;
  }
  return input;
}

// Step the world forward with both fighters on autopilot (only while fighting).
function runAutopilot(world, steps, aggression) {
  const s = world.state;
  for (let i = 0; i < steps; i += 1) {
    if (s.phase === 'victory') break;
    const i1 = s.phase === 'fight' ? autopilot(s, s.p1, s.p2, aggression) : { ...EMPTY };
    const i2 = s.phase === 'fight' ? autopilot(s, s.p2, s.p1, aggression) : { ...EMPTY };
    world.step(1 / 60, i1, i2);
  }
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    // The title over the two fighters posed in the arena.
    world.reset();
    runAutopilot(world, 100, 0.5);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    // Fight until someone fires a special, and hold the frame in its
    // active window, shockwave and all.
    world.reset();
    for (let step = 0; step < 60 * 90; step += 1) {
      if (s.phase === 'victory') break;
      const i1 = s.phase === 'fight' ? autopilot(s, s.p1, s.p2, 0.8) : { ...EMPTY };
      const i2 = s.phase === 'fight' ? autopilot(s, s.p2, s.p1, 0.8) : { ...EMPTY };
      world.step(1 / 60, i1, i2);
      const firing = [s.p1, s.p2].find(
        (f) => f.attack && f.attack.kind === 'special' && f.attack.t >= 0.18 && f.attack.t <= 0.3,
      );
      if (firing) return { screen: SCREEN_PLAY };
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Fight until the match is won, so the victory screen is the shot.
    // The cap is generous: a match can run to a third round, and a draw
    // replays a round, so 600 s of simulation is allowed (it runs in a blink).
    world.reset();
    runAutopilot(world, 60 * 600, 0.9);
    return { screen: s.phase === 'victory' ? SCREEN_OVER : SCREEN_PLAY };
  }
  // play: a mid-fight frame with both fighters standing and someone attacking.
  // A long run risks a KO, which belongs to the end shot, so try shorter
  // runs first and take the first that ends mid-fight with both alive.
  for (const seconds of [10, 7, 5]) {
    world.reset();
    runAutopilot(world, 60 * seconds, 0.7);
    if (s.phase !== 'fight') continue;
    for (let step = 0; step < 60 * 3; step += 1) {
      // An attack in progress, with nobody flashing white from a hit:
      // the cleanest mid-fight frame.
      const attacking = [s.p1, s.p2].some((f) => f.attack !== null);
      const flashing = [s.p1, s.p2].some((f) => f.state === 'hit');
      if (attacking && !flashing) return { screen: SCREEN_PLAY };
      if (s.phase !== 'fight') break;
      const i1 = autopilot(s, s.p1, s.p2, 0.7);
      const i2 = autopilot(s, s.p2, s.p1, 0.7);
      world.step(1 / 60, i1, i2);
    }
    if (s.phase === 'fight') return { screen: SCREEN_PLAY };
  }
  world.reset();
  runAutopilot(world, 60 * 5, 0.7);
  return { screen: SCREEN_PLAY };
}
