// ARENA ZERO — one fighter: its body, its state machine and its attacks.
// The world drives two of these. This file knows nothing about rounds or
// the other fighter except which way to face, which the world sets.
//
// Coordinates: x is the fighter's centre, y is the feet (canvas pixels,
// down is positive, so the floor is the largest y). The body box rises
// from the feet: { x - width/2, y - height, width, height }.

import {
  ARENA, ATTACKS, BLOCK_CHIP, BLOCK_STUN, DASH_COOLDOWN, DASH_SPEED, DASH_TIME,
  FIGHTER_HEIGHT, FIGHTER_WIDTH, GRAVITY, JUMP_SPEED, MAX_HEALTH, MAX_METER,
  METER_ON_DEAL, METER_ON_TAKE, SPECIAL_METER_COST, WALK_SPEED,
} from './config.js';

export const FIGHTER_STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  DASH: 'dash',
  KO: 'ko',
  WIN: 'win',
};

// A fresh fighter standing on the floor at x, facing the given direction.
export function createFighter(def, side, x) {
  return {
    id: def.id,
    name: def.name,
    title: def.title,
    blade: def.blade,
    side,
    x,
    y: ARENA.floorY,
    vx: 0,
    vy: 0,
    facing: side === 'p1' ? 1 : -1,
    width: FIGHTER_WIDTH,
    height: FIGHTER_HEIGHT,
    hp: MAX_HEALTH,
    meter: 0,
    state: FIGHTER_STATES.IDLE,
    stateTime: 0,
    stunDuration: 0,
    attack: null, // { kind, t, hitDone } while attacking
    roundsWon: 0,
    onGround: true,
    dashCooldown: 0,
    dashTime: 0,
    combo: 0,
    comboTime: 0,
    walkCycle: 0, // animation clock for the walk cycle
  };
}

// The fighter's body box, in canvas pixels.
export function bodyBox(f) {
  return { x: f.x - f.width / 2, y: f.y - f.height, w: f.width, h: f.height };
}

// The hitbox of the attack in progress, reaching out in front of the fighter.
// Null when the attack is not in its active window.
export function attackBox(f) {
  if (!f.attack) return null;
  const spec = ATTACKS[f.attack.kind];
  const t = f.attack.t;
  if (t < spec.startup || t > spec.startup + spec.active) return null;
  const front = f.x + (f.facing > 0 ? f.width / 2 : -f.width / 2);
  return {
    x: f.facing > 0 ? front : front - spec.range,
    y: f.y - f.height,
    w: spec.range,
    h: f.height,
  };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Can this fighter start something new right now?
export function canAct(f) {
  return f.state === FIGHTER_STATES.IDLE
    || f.state === FIGHTER_STATES.WALK
    || f.state === FIGHTER_STATES.JUMP;
}

// Begin an attack. Returns true when it started. A special needs a full meter.
export function startAttack(f, kind) {
  if (!canAct(f)) return false;
  if (kind === 'special' && f.meter < SPECIAL_METER_COST) return false;
  if (kind === 'special') f.meter -= SPECIAL_METER_COST;
  f.attack = { kind, t: 0, hitDone: false };
  f.state = FIGHTER_STATES.ATTACK;
  f.stateTime = 0;
  f.vx = 0;
  return true;
}

// A hit landing on this fighter. Returns 'hit' or 'blocked'.
// A blocker on the ground chips through; anyone else takes the full hit.
export function applyHit(defender, attack, attacker) {
  const spec = ATTACKS[attack.kind];
  const blocking = defender.state === FIGHTER_STATES.BLOCK && defender.onGround;
  defender.meter = Math.min(MAX_METER, defender.meter + METER_ON_TAKE);
  attacker.meter = Math.min(MAX_METER, attacker.meter + METER_ON_DEAL);
  if (blocking) {
    const chip = Math.max(1, Math.round(spec.damage * BLOCK_CHIP));
    defender.hp = Math.max(0, defender.hp - chip);
    defender.state = FIGHTER_STATES.BLOCKSTUN;
    defender.stateTime = 0;
    defender.vx = 0;
    return 'blocked';
  }
  defender.hp = Math.max(0, defender.hp - spec.damage);
  defender.stunDuration = spec.stun;
  defender.state = defender.hp <= 0 ? FIGHTER_STATES.KO : FIGHTER_STATES.HIT;
  defender.stateTime = 0;
  defender.attack = null;
  defender.vx = attacker.facing * spec.knockback;
  attacker.combo += 1;
  attacker.comboTime = 2;
  return 'hit';
}

// Advance one fighter by dt, reading this frame's input. The world calls this
// for both fighters, then resolves hits and the push-apart collision itself.
export function updateFighter(f, input, dt) {
  f.stateTime += dt;
  if (f.dashCooldown > 0) f.dashCooldown -= dt;
  if (f.comboTime > 0) {
    f.comboTime -= dt;
    if (f.comboTime <= 0) f.combo = 0;
  }

  switch (f.state) {
    case FIGHTER_STATES.KO:
    case FIGHTER_STATES.WIN:
      // No input. Slide to a stop and hold the pose.
      f.vx *= Math.max(0, 1 - 6 * dt);
      break;
    case FIGHTER_STATES.HIT:
      // Slide with the knockback, then recover.
      f.vx *= Math.max(0, 1 - 8 * dt);
      if (f.stateTime >= f.stunDuration) {
        f.state = FIGHTER_STATES.IDLE;
        f.stateTime = 0;
        f.vx = 0;
      }
      break;
    case FIGHTER_STATES.BLOCKSTUN:
      f.vx = 0;
      if (f.stateTime >= BLOCK_STUN) {
        f.state = input.block && f.onGround ? FIGHTER_STATES.BLOCK : FIGHTER_STATES.IDLE;
        f.stateTime = 0;
      }
      break;
    case FIGHTER_STATES.ATTACK: {
      const spec = ATTACKS[f.attack.kind];
      f.attack.t += dt;
      f.vx = 0;
      if (f.attack.t >= spec.startup + spec.active + spec.recover) {
        f.attack = null;
        f.state = f.onGround ? FIGHTER_STATES.IDLE : FIGHTER_STATES.JUMP;
        f.stateTime = 0;
      }
      break;
    }
    case FIGHTER_STATES.DASH:
      f.dashTime -= dt;
      if (f.dashTime <= 0) {
        f.state = FIGHTER_STATES.IDLE;
        f.stateTime = 0;
        f.vx = 0;
      }
      break;
    default: {
      // IDLE, WALK, JUMP, BLOCK — the fighter can act. Priority: hold block
      // (a dash escapes it), then jump, then attacks, then dash, then walk.
      const dashWanted = input.dash !== 0 || input.dashKey;
      if (input.block && f.onGround) {
        if (dashWanted && f.dashCooldown <= 0) {
          const dir = input.dash !== 0 ? input.dash : (input.move !== 0 ? input.move : f.facing);
          f.state = FIGHTER_STATES.DASH;
          f.stateTime = 0;
          f.dashTime = DASH_TIME;
          f.dashCooldown = DASH_COOLDOWN;
          f.vx = dir * DASH_SPEED;
        } else {
          f.state = FIGHTER_STATES.BLOCK;
          f.vx = 0;
        }
      } else if (input.jump && f.onGround) {
        f.vy = -JUMP_SPEED;
        f.onGround = false;
        f.state = FIGHTER_STATES.JUMP;
        f.stateTime = 0;
      } else if (input.light) {
        startAttack(f, 'light');
      } else if (input.heavy) {
        startAttack(f, 'heavy');
      } else if (input.special && f.meter >= SPECIAL_METER_COST) {
        startAttack(f, 'special');
      } else if (dashWanted && f.dashCooldown <= 0 && f.onGround) {
        const dir = input.dash !== 0 ? input.dash : (input.move !== 0 ? input.move : f.facing);
        f.state = FIGHTER_STATES.DASH;
        f.stateTime = 0;
        f.dashTime = DASH_TIME;
        f.dashCooldown = DASH_COOLDOWN;
        f.vx = dir * DASH_SPEED;
      } else if (f.onGround) {
        f.vx = input.move * WALK_SPEED;
        f.state = input.move !== 0 ? FIGHTER_STATES.WALK : FIGHTER_STATES.IDLE;
        if (input.move !== 0) f.walkCycle += dt * 10;
      } else {
        // Air drift while jumping.
        f.vx = input.move * WALK_SPEED * 0.8;
        f.state = FIGHTER_STATES.JUMP;
      }
      break;
    }
  }

  // Gravity and the floor.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= ARENA.floorY) {
    f.y = ARENA.floorY;
    f.vy = 0;
    if (!f.onGround) {
      f.onGround = true;
      if (f.state === FIGHTER_STATES.JUMP) {
        f.state = FIGHTER_STATES.IDLE;
        f.stateTime = 0;
      }
    }
  }
  // The arena walls.
  const half = f.width / 2;
  f.x = Math.max(ARENA.left + half, Math.min(ARENA.right - half, f.x));
}
