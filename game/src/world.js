// ARENA ZERO — the fight itself: two fighters, a timer, best-of-three rounds,
// and the events the rest of the game reacts to (sound, shake, announcements).
//
// Phases: intro ("ROUND 1") → fight → roundEnd (KO or time) → victory.
// The world steps in fixed 1/60 s steps and returns an events bitmask each step.
// A KO slows the simulation to 0.35x for a beat; the phase clock runs in real time.

import {
  ARENA, ATTACKS, COLORS, FIGHTERS, KO_SLOWMO_TIME, MAX_HEALTH,
  ROUND_END_TIME, ROUND_INTRO_TIME, ROUNDS_TO_WIN, TIMER_SECONDS,
} from './config.js';
import {
  applyHit, attackBox, bodyBox, boxesOverlap, canAct, createFighter,
  FIGHTER_STATES, updateFighter,
} from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_SPECIAL = 32;

// An input with nothing pressed, for the settle-down steps after a round ends.
const EMPTY_INPUT = {
  move: 0, jump: false, block: false, light: false, heavy: false,
  special: false, dash: 0, dashKey: false,
};

export function createWorld(random) {
  const state = {
    random,
    p1: createFighter(FIGHTERS.kael, 'p1', ARENA.left + 320),
    p2: createFighter(FIGHTERS.vexa, 'p2', ARENA.right - 320),
    round: 1,
    timer: TIMER_SECONDS,
    phase: 'intro', // intro | fight | roundEnd | victory
    phaseTime: 0,
    roundWinner: null,
    matchWinner: null,
    slowmo: 0,
    shake: 0,
    lastHitKind: null, // 'light' | 'heavy' | 'special' — what the last landed hit was
    particles: [],
    announce: null, // { text, sub }
    announceTime: 0,
    time: 0,
  };

  function setAnnounce(text, sub, duration) {
    state.announce = { text, sub };
    state.announceTime = duration;
  }

  function spawnSparks(x, y, color, count, speed = 420) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(80, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: random.range(0.25, 0.6),
        maxLife: 0.6,
        size: random.range(2, 5),
        color,
        gravity: 900,
      });
    }
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(150, 700);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 120,
        life: random.range(0.4, 1.1),
        maxLife: 1.1,
        size: random.range(3, 7),
        color,
        gravity: 700,
      });
    }
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0 && p.y < ARENA.floorY + 40);
    if (state.particles.length > 300) state.particles.length = 300;
  }

  // Both fighters turn to face each other whenever they are free to act.
  function faceEachOther() {
    const a = state.p1;
    const b = state.p2;
    if (canAct(a)) a.facing = b.x >= a.x ? 1 : -1;
    if (canAct(b)) b.facing = a.x >= b.x ? 1 : -1;
  }

  // Check each attack in its active window against the other fighter's body.
  function resolveAttacks() {
    let events = 0;
    for (const [attacker, defender] of [[state.p1, state.p2], [state.p2, state.p1]]) {
      if (!attacker.attack || attacker.attack.hitDone) continue;
      const box = attackBox(attacker);
      if (!box) continue;
      if (!boxesOverlap(box, bodyBox(defender))) continue;
      attacker.attack.hitDone = true;
      const kind = attacker.attack.kind;
      const result = applyHit(defender, attacker.attack, attacker);
      const impactX = defender.x;
      const impactY = defender.y - defender.height * 0.55;
      const glow = attacker.id === 'kael' ? COLORS.kaelGlow : COLORS.vexaGlow;
      if (result === 'blocked') {
        events |= EVENT_BLOCK;
        state.shake = Math.max(state.shake, 0.25);
        spawnSparks(impactX, impactY, '#9fb4d8', 8, 260);
      } else {
        events |= EVENT_HIT;
        state.lastHitKind = kind;
        if (kind === 'special') events |= EVENT_SPECIAL;
        const strength = kind === 'light' ? 0.3 : kind === 'heavy' ? 0.55 : 0.8;
        state.shake = Math.max(state.shake, strength);
        spawnSparks(impactX, impactY, glow, kind === 'special' ? 22 : 12);
      }
    }
    return events;
  }

  // The two bodies cannot overlap — unless one is dashing, in which case it
  // passes through — and a jump that rises clear passes over the other.
  // The push only applies while the bodies overlap by a good margin; once
  // the jumper is mostly above the other's head, it crosses freely.
  // A fighter pinned against the wall cannot move, so the other takes the
  // whole push and the two never overlap.
  function resolveCollision() {
    const a = state.p1;
    const b = state.p2;
    if (a.state === FIGHTER_STATES.DASH || b.state === FIGHTER_STATES.DASH) return;
    const boxA = bodyBox(a);
    const boxB = bodyBox(b);
    const overlapY = Math.min(boxA.y + boxA.h, boxB.y + boxB.h) - Math.max(boxA.y, boxB.y);
    if (overlapY < 80) return;
    const overlap = (boxA.w / 2 + boxB.w / 2) - Math.abs(a.x - b.x);
    if (overlap <= 0) return;
    const dir = a.x < b.x ? -1 : 1;
    const aBlocked = (dir < 0 && a.x <= ARENA.left + a.width / 2) || (dir > 0 && a.x >= ARENA.right - a.width / 2);
    const bBlocked = (dir > 0 && b.x <= ARENA.left + b.width / 2) || (dir < 0 && b.x >= ARENA.right - b.width / 2);
    let pushA = overlap / 2;
    let pushB = overlap / 2;
    if (aBlocked && !bBlocked) { pushA = 0; pushB = overlap; }
    else if (bBlocked && !aBlocked) { pushA = overlap; pushB = 0; }
    a.x = Math.max(ARENA.left + a.width / 2, Math.min(ARENA.right - a.width / 2, a.x + dir * pushA));
    b.x = Math.max(ARENA.left + b.width / 2, Math.min(ARENA.right - b.width / 2, b.x - dir * pushB));
  }

  function endRoundByKO(loser) {
    const winner = loser === state.p1 ? state.p2 : state.p1;
    winner.roundsWon += 1;
    winner.state = FIGHTER_STATES.WIN;
    winner.stateTime = 0;
    winner.attack = null;
    winner.vx = 0;
    state.roundWinner = winner;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    state.slowmo = KO_SLOWMO_TIME;
    state.shake = 1;
    spawnBurst(loser.x, loser.y - 70, winner.id === 'kael' ? COLORS.kaelGlow : COLORS.vexaGlow, 28);
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
      setAnnounce('K.O.!', `${winner.name} wins the match`, ROUND_END_TIME);
    } else {
      setAnnounce('K.O.!', `${winner.name} takes round ${state.round}`, ROUND_END_TIME);
    }
    return EVENT_KO;
  }

  function endRoundByTime() {
    const a = state.p1;
    const b = state.p2;
    if (a.hp === b.hp) {
      // A draw: nobody scores, the same round is replayed.
      state.roundWinner = null;
      state.phase = 'roundEnd';
      state.phaseTime = 0;
      setAnnounce('DRAW', 'Round replayed', ROUND_END_TIME);
      return EVENT_ROUND;
    }
    const winner = a.hp > b.hp ? a : b;
    const loser = winner === a ? b : a;
    winner.roundsWon += 1;
    winner.state = FIGHTER_STATES.WIN;
    winner.stateTime = 0;
    winner.attack = null;
    winner.vx = 0;
    loser.state = FIGHTER_STATES.IDLE;
    loser.stateTime = 0;
    loser.vx = 0;
    state.roundWinner = winner;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
      setAnnounce('TIME!', `${winner.name} wins the match`, ROUND_END_TIME);
    } else {
      setAnnounce('TIME!', `${winner.name} takes round ${state.round}`, ROUND_END_TIME);
    }
    return EVENT_ROUND;
  }

  function resetRound() {
    for (const [f, x, facing] of [
      [state.p1, ARENA.left + 320, 1],
      [state.p2, ARENA.right - 320, -1],
    ]) {
      f.x = x;
      f.y = ARENA.floorY;
      f.vx = 0;
      f.vy = 0;
      f.facing = facing;
      f.hp = MAX_HEALTH;
      f.meter = 0;
      f.state = FIGHTER_STATES.IDLE;
      f.stateTime = 0;
      f.stunDuration = 0;
      f.attack = null;
      f.onGround = true;
      f.dashCooldown = 0;
      f.dashTime = 0;
      f.combo = 0;
      f.comboTime = 0;
    }
    state.timer = TIMER_SECONDS;
    state.slowmo = 0;
    state.shake = 0;
    state.roundWinner = null;
  }

  function reset() {
    state.p1.roundsWon = 0;
    state.p2.roundsWon = 0;
    state.round = 1;
    state.matchWinner = null;
    resetRound();
    state.phase = 'intro';
    state.phaseTime = 0;
    setAnnounce(`ROUND ${state.round}`, 'KAEL vs VEXA', ROUND_INTRO_TIME);
  }

  function step(dt, inputP1, inputP2) {
    let events = 0;
    state.time += dt;
    // Slow motion scales the simulation; the phase clock runs in real time.
    let simDt = dt;
    if (state.slowmo > 0) {
      simDt = dt * 0.35;
      state.slowmo = Math.max(0, state.slowmo - dt);
    }
    if (state.announceTime > 0) state.announceTime = Math.max(0, state.announceTime - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.5);
    updateParticles(simDt);

    if (state.phase === 'intro') {
      state.phaseTime += dt;
      if (state.phaseTime >= ROUND_INTRO_TIME) {
        state.phase = 'fight';
        state.phaseTime = 0;
        setAnnounce('FIGHT!', '', 0.7);
        events |= EVENT_ROUND;
      }
      return events;
    }

    if (state.phase === 'fight') {
      state.timer = Math.max(0, state.timer - simDt);
      faceEachOther();
      updateFighter(state.p1, inputP1, simDt);
      updateFighter(state.p2, inputP2, simDt);
      events |= resolveAttacks();
      resolveCollision();
      const loser = state.p1.hp <= 0 ? state.p1 : state.p2.hp <= 0 ? state.p2 : null;
      if (loser) {
        events |= endRoundByKO(loser);
        return events;
      }
      if (state.timer <= 0) {
        events |= endRoundByTime();
        return events;
      }
      return events;
    }

    if (state.phase === 'roundEnd') {
      state.phaseTime += dt;
      // The fighters settle (gravity, slide) while the round-end banner shows.
      updateFighter(state.p1, EMPTY_INPUT, simDt);
      updateFighter(state.p2, EMPTY_INPUT, simDt);
      if (state.phaseTime >= ROUND_END_TIME) {
        if (state.matchWinner) {
          state.phase = 'victory';
          state.phaseTime = 0;
          setAnnounce(`${state.matchWinner.name} WINS`, 'Press R for a rematch', 0);
          events |= EVENT_MATCH;
        } else {
          // A draw replays the same round number; a win advances it.
          if (state.roundWinner) state.round += 1;
          resetRound();
          state.phase = 'intro';
          state.phaseTime = 0;
          setAnnounce(`ROUND ${state.round}`, '', ROUND_INTRO_TIME);
          events |= EVENT_ROUND;
        }
      }
      return events;
    }

    // victory: nothing simulates; main.js waits for the restart key.
    return events;
  }

  reset();
  return { state, step, reset };
}
