// ARENA ZERO — the renderer: Canvas 2D, procedural art only (no image files).
// It paints the arena, the two fighters, the HUD, the particles and the
// announcements, and the title / pause / victory screens over them.
// The canvas is a fixed 1280x720; CSS scales it to the window. Screenshots
// are taken at this size, so every shot is exactly what a player sees.
// The fighters are drawn big on purpose: they must read at a glance,
// even when a screenshot is shrunk to a thumbnail.

import {
  ARENA, CANVAS_HEIGHT, CANVAS_WIDTH, COLORS, MAX_HEALTH, MAX_METER,
  ROUNDS_TO_WIN, SCREENS,
} from './config.js';
import { FIGHTER_STATES } from './fighter.js';

export const SCREEN_TITLE = SCREENS.TITLE;
export const SCREEN_PLAY = SCREENS.FIGHT;
export const SCREEN_PAUSED = SCREENS.PAUSED;
export const SCREEN_ROUND_END = SCREENS.ROUND_END;
export const SCREEN_OVER = SCREENS.VICTORY;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  // Health and meter ease toward their real values, so bars move smoothly.
  const shown = {
    p1hp: MAX_HEALTH, p2hp: MAX_HEALTH, p1meter: 0, p2meter: 0,
  };

  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  // ---- arena ----
  function drawArena(time) {
    // Deep background: a vertical gradient with a slow neon pulse.
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.7);
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    bg.addColorStop(0, '#05070f');
    bg.addColorStop(0.62, COLORS.arena);
    bg.addColorStop(1, '#0d1226');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Distant city: dark slabs with lit windows, drifting slowly.
    ctx.save();
    for (let i = 0; i < 14; i += 1) {
      const bx = ((i * 173 + time * 6) % (CANVAS_WIDTH + 120)) - 60;
      const bh = 90 + ((i * 37) % 130);
      const by = ARENA.floorY - 190 - bh;
      ctx.fillStyle = '#0b1020';
      ctx.fillRect(bx, by, 86, bh + 190);
      for (let w = 0; w < 4; w += 1) {
        for (let h = 0; h < 6; h += 1) {
          if ((i * 7 + w * 3 + h) % 3 === 0) {
            ctx.fillStyle = (i + w + h) % 4 === 0 ? 'rgba(123,47,247,0.85)' : 'rgba(0,180,255,0.6)';
            ctx.fillRect(bx + 10 + w * 18, by + 14 + h * 16, 8, 10);
          }
        }
      }
    }
    // Two neon signs in the skyline, low and to the edges, clear of the HUD.
    ctx.save();
    ctx.globalAlpha = 0.8 + 0.2 * pulse;
    glow('#ff2d55', 18);
    ctx.fillStyle = '#ff2d55';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZERO', 120, 300);
    glow('#00b4ff', 18);
    ctx.fillStyle = '#00b4ff';
    ctx.fillText('RING', 1160, 280);
    ctx.restore();
    noGlow();
    ctx.restore();

    // The crowd: a dark silhouette bank behind the ring, heads bobbing,
    // with the odd camera flash.
    ctx.save();
    ctx.fillStyle = '#070a14';
    ctx.beginPath();
    ctx.moveTo(0, ARENA.floorY);
    for (let x = 0; x <= CANVAS_WIDTH; x += 14) {
      const bob = Math.sin(time * 2 + x * 0.05) * 4;
      ctx.lineTo(x, ARENA.floorY - 52 - bob - ((x * 7) % 13));
    }
    ctx.lineTo(CANVAS_WIDTH, ARENA.floorY);
    ctx.closePath();
    ctx.fill();
    // Camera flashes in the crowd.
    for (let i = 0; i < 5; i += 1) {
      const fx = ((i * 271 + Math.floor(time * 2) * 137) % CANVAS_WIDTH);
      const flash = (Math.sin(time * 3 + i * 2.4) > 0.92) ? 0.7 : 0;
      if (flash > 0) {
        ctx.save();
        ctx.globalAlpha = flash;
        glow('#ffffff', 20);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(fx, ARENA.floorY - 70, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    noGlow();
    ctx.restore();

    // Drifting embers above the ring.
    ctx.save();
    for (let i = 0; i < 22; i += 1) {
      const ex = ((i * 167 + time * 12) % CANVAS_WIDTH);
      const ey = ARENA.floorY - 40 - ((i * 53 + time * 22) % 320);
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? COLORS.kaelGlow : COLORS.vexaGlow;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // The Shattered Ring: a glowing ellipse on the floor.
    ctx.save();
    ctx.strokeStyle = COLORS.neon;
    ctx.globalAlpha = 0.5 + 0.2 * pulse;
    ctx.lineWidth = 3;
    glow(COLORS.neon, 18);
    ctx.beginPath();
    ctx.ellipse(CANVAS_WIDTH / 2, ARENA.floorY + 26, 520, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(CANVAS_WIDTH / 2, ARENA.floorY + 26, 380, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    noGlow();

    // Floor: dark panels with a neon seam.
    const floor = ctx.createLinearGradient(0, ARENA.floorY, 0, CANVAS_HEIGHT);
    floor.addColorStop(0, '#1a2138');
    floor.addColorStop(1, '#0a0e1a');
    ctx.fillStyle = floor;
    ctx.fillRect(0, ARENA.floorY, CANVAS_WIDTH, CANVAS_HEIGHT - ARENA.floorY);
    ctx.strokeStyle = 'rgba(123,47,247,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ARENA.floorY);
    ctx.lineTo(CANVAS_WIDTH, ARENA.floorY);
    ctx.stroke();
    // Panel seams.
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i += 1) {
      const x = (i * CANVAS_WIDTH) / 8;
      ctx.beginPath();
      ctx.moveTo(x, ARENA.floorY);
      ctx.lineTo(x + 40, CANVAS_HEIGHT);
      ctx.stroke();
    }
    // Arena name, etched on the floor.
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE SHATTERED RING', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 14);
    ctx.restore();
  }

  // ---- fighters ----
  // A fighter is drawn from the feet up, facing right; the caller flips the
  // context when the fighter faces left. The pose follows the state machine.
  // The silhouette is deliberately bold: wide shoulders, a crested helmet,
  // a big glowing weapon, so the two warriors read as distinct at a glance.
  function drawFighter(f, time) {
    const color = f.id === 'kael' ? COLORS.kael : COLORS.vexa;
    const dark = f.id === 'kael' ? COLORS.kaelDark : COLORS.vexaDark;
    const glowColor = f.id === 'kael' ? COLORS.kaelGlow : COLORS.vexaGlow;
    const W = f.width;
    const H = f.height;

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);

    // Ground shadow, so the fighter sits on the floor.
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(0, 4, W * 0.55, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // KO: lying on the floor, fading.
    if (f.state === FIGHTER_STATES.KO) {
      ctx.rotate(-Math.PI / 2 + 0.12);
      ctx.translate(0, -H * 0.3);
    }
    // Victory: a small bounce. Idle: a slow breathing bob.
    let bob = 0;
    if (f.state === FIGHTER_STATES.WIN) bob = -Math.abs(Math.sin(time * 4)) * 10;
    else if (f.state === FIGHTER_STATES.IDLE) bob = -Math.sin(time * 2 + f.x) * 2.5;
    ctx.translate(0, bob);

    // Hit flash: the whole body whites out briefly.
    const flashing = f.state === FIGHTER_STATES.HIT && (f.stateTime * 20) % 2 < 1;
    const body = flashing ? '#ffffff' : dark;
    const trim = flashing ? '#ffffff' : color;

    // Legs: two armored legs, stepping with the walk cycle; tucked when jumping.
    const stepping = f.state === FIGHTER_STATES.WALK ? Math.sin(f.walkCycle) * 12 : 0;
    const tucked = !f.onGround;
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    // Back leg.
    ctx.beginPath();
    ctx.moveTo(-6, -H * 0.5);
    ctx.lineTo(-16 - stepping * 0.4, tucked ? -H * 0.16 : 0);
    ctx.lineTo(-4 - stepping * 0.4, tucked ? -H * 0.16 : 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front leg.
    ctx.beginPath();
    ctx.moveTo(6, -H * 0.5);
    ctx.lineTo(16 + stepping * 0.4, tucked ? -H * 0.18 : 0);
    ctx.lineTo(4 + stepping * 0.4, tucked ? -H * 0.18 : 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Knee plates.
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(-10 - stepping * 0.3, -H * 0.26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(10 + stepping * 0.3, -H * 0.26, 5, 0, Math.PI * 2);
    ctx.fill();

    // Torso: a wide armored chest with a glowing core, leaning into a dash
    // or an attack.
    const lean = f.state === FIGHTER_STATES.DASH ? 0.2 : f.state === FIGHTER_STATES.ATTACK ? 0.12 : 0.03;
    ctx.save();
    ctx.rotate(lean);
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-W * 0.36, -H * 0.5);
    ctx.lineTo(W * 0.34, -H * 0.5);
    ctx.lineTo(W * 0.3, -H * 0.9);
    ctx.lineTo(-W * 0.3, -H * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Chest plate seam.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-W * 0.3, -H * 0.68);
    ctx.lineTo(W * 0.28, -H * 0.68);
    ctx.stroke();
    // Glowing core, pulsing.
    const corePulse = 8 + 2 * Math.sin(time * 3 + f.x);
    glow(glowColor, 18);
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(0, -H * 0.7, corePulse, 0, Math.PI * 2);
    ctx.fill();
    noGlow();

    // Shoulder pads.
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-W * 0.3, -H * 0.86, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.3, -H * 0.86, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head: a crested helmet with a glowing visor slit.
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.beginPath();
    ctx.arc(2, -H * 0.97, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crest: KAEL sweeps back like a blade, VEXA rises like a horn.
    ctx.fillStyle = trim;
    ctx.beginPath();
    if (f.blade) {
      ctx.moveTo(-8, -H * 0.97 - 10);
      ctx.lineTo(-26, -H * 0.97 - 22);
      ctx.lineTo(4, -H * 0.97 - 16);
    } else {
      ctx.moveTo(-4, -H * 0.97 - 12);
      ctx.lineTo(2, -H * 0.97 - 30);
      ctx.lineTo(10, -H * 0.97 - 12);
    }
    ctx.closePath();
    ctx.fill();
    // Visor.
    glow(glowColor, 12);
    ctx.fillStyle = trim;
    ctx.fillRect(2, -H * 0.97 - 3, 15, 5);
    noGlow();
    ctx.restore();

    // Arms. The weapon arm swings with the attack; the guard arm rises to block.
    const attack = f.attack;
    let armAngle = 0;
    if (attack) {
      if (attack.t < 0.18) armAngle = -0.9 * (attack.t / 0.18); // windup: pull back
      else if (attack.t < 0.34) armAngle = -0.9 + 2.2 * ((attack.t - 0.18) / 0.16); // swing through
      else armAngle = 1.3 - 1.3 * ((attack.t - 0.34) / 0.38); // recover
    }
    const guarding = f.state === FIGHTER_STATES.BLOCK || f.state === FIGHTER_STATES.BLOCKSTUN;
    // Weapon arm (front).
    ctx.save();
    ctx.translate(W * 0.24, -H * 0.84);
    ctx.rotate(guarding ? -0.5 : armAngle);
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(36, 5);
    ctx.lineTo(36, -7);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (f.blade) {
      // KAEL's crimson blade: long, tapered, with a bright cutting edge.
      glow(COLORS.kaelGlow, 20);
      ctx.fillStyle = COLORS.kael;
      ctx.beginPath();
      ctx.moveTo(34, -10);
      ctx.lineTo(104, -2);
      ctx.lineTo(34, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(38, -8);
      ctx.lineTo(100, -2);
      ctx.lineTo(38, -3);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      noGlow();
    } else {
      // VEXA's azure gauntlet: a heavy fist with knuckle studs and a core.
      glow(COLORS.vexaGlow, 20);
      ctx.fillStyle = COLORS.vexa;
      ctx.beginPath();
      ctx.arc(48, -2, 19, 0, Math.PI * 2);
      ctx.fill();
      noGlow();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(58, -12, 4, 0, Math.PI * 2);
      ctx.arc(62, -2, 4, 0, Math.PI * 2);
      ctx.arc(58, 8, 4, 0, Math.PI * 2);
      ctx.fill();
      glow(COLORS.vexaGlow, 12);
      ctx.fillStyle = COLORS.vexaGlow;
      ctx.beginPath();
      ctx.arc(48, -2, 6, 0, Math.PI * 2);
      ctx.fill();
      noGlow();
    }
    ctx.restore();
    // Guard arm (rear), raised across the chest when blocking.
    ctx.save();
    ctx.translate(-W * 0.24, -H * 0.84);
    ctx.rotate(guarding ? -1.1 : 0.25);
    ctx.fillStyle = body;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-26, 5);
    ctx.lineTo(-26, -7);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Block shield: a translucent arc in front.
    if (guarding) {
      ctx.save();
      ctx.globalAlpha = 0.4 + 0.12 * Math.sin(time * 6);
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 5;
      glow(glowColor, 16);
      ctx.beginPath();
      ctx.arc(W * 0.46, -H * 0.55, 54, -1.1, 1.1);
      ctx.stroke();
      ctx.restore();
      noGlow();
    }

    // Special: a shockwave crescent around the weapon arm.
    if (attack && attack.kind === 'special' && attack.t > 0.14 && attack.t < 0.4) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 7;
      glow(glowColor, 26);
      ctx.beginPath();
      ctx.arc(W * 0.24, -H * 0.84, 88, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
      noGlow();
    }

    ctx.restore();
  }

  // ---- particles ----
  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      glow(p.color, 10);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    noGlow();
  }

  // ---- HUD ----
  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHUD(state) {
    const { p1, p2 } = state;
    // Ease the shown bars toward the real values.
    shown.p1hp += (p1.hp - shown.p1hp) * 0.2;
    shown.p2hp += (p2.hp - shown.p2hp) * 0.2;
    shown.p1meter += (p1.meter - shown.p1meter) * 0.2;
    shown.p2meter += (p2.meter - shown.p2meter) * 0.2;

    const bw = 470;
    const bh = 22;
    const y = 26;
    ctx.textAlign = 'left';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p1.name, 40, y - 6);
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(p1.title, 110, y - 6);
    bar(40, y, bw, bh, shown.p1hp / MAX_HEALTH, COLORS.kael, '#2a0d16');
    bar(40, y + bh + 5, bw, 8, shown.p1meter / MAX_METER, COLORS.kaelGlow, '#16202e');
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('SPECIAL', 40, y + bh + 24);

    ctx.textAlign = 'right';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p2.name, CANVAS_WIDTH - 40, y - 6);
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(p2.title, CANVAS_WIDTH - 110, y - 6);
    bar(CANVAS_WIDTH - 40 - bw, y, bw, bh, shown.p2hp / MAX_HEALTH, COLORS.vexa, '#0d1c2a');
    bar(CANVAS_WIDTH - 40 - bw, y + bh + 5, bw, 8, shown.p2meter / MAX_METER, COLORS.vexaGlow, '#16202e');
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('SPECIAL', CANVAS_WIDTH - 40, y + bh + 24);

    // Round pips under each health bar.
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      ctx.beginPath();
      ctx.arc(52 + i * 26, y + bh + 44, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < p1.roundsWon ? COLORS.gold : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(CANVAS_WIDTH - 52 - i * 26, y + bh + 44, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < p2.roundsWon ? COLORS.gold : 'rgba(255,255,255,0.18)';
      ctx.fill();
    }

    // Timer in the middle.
    const t = Math.max(0, Math.ceil(state.timer));
    ctx.textAlign = 'center';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillStyle = t <= 10 ? '#ff5c7a' : '#ffffff';
    glow(t <= 10 ? '#ff2d55' : '#ffffff', t <= 10 ? 16 : 6);
    ctx.fillText(String(t), CANVAS_WIDTH / 2, y + 38);
    noGlow();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText(`ROUND ${state.round}`, CANVAS_WIDTH / 2, y + 58);

    // Combo counters, beside the fighter who is landing them.
    for (const f of [p1, p2]) {
      if (f.combo >= 2) {
        ctx.save();
        ctx.textAlign = f === p1 ? 'left' : 'right';
        const cx = f === p1 ? 40 : CANVAS_WIDTH - 40;
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillStyle = COLORS.gold;
        glow(COLORS.gold, 12);
        ctx.fillText(`${f.combo} HITS!`, cx, 170);
        ctx.restore();
        noGlow();
      }
    }
  }

  // ---- announcements ----
  function drawAnnouncement(state) {
    if (!state.announce || state.announceTime <= 0) return;
    const a = state.announce;
    const scale = a.text === 'FIGHT!' ? 1 + 0.25 * Math.max(0, state.announceTime) : 1;
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, 300);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    glow('#7b2ff7', 26);
    ctx.fillText(a.text, 0, 0);
    ctx.restore();
    noGlow();
    if (a.sub) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '600 24px system-ui, sans-serif';
      ctx.fillStyle = '#c8d4ea';
      ctx.fillText(a.sub, CANVAS_WIDTH / 2, 344);
      ctx.restore();
    }
  }

  // ---- screens ----
  function drawTitle(state, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,15,0.45)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    // Title at the top, clear of the fighters.
    ctx.font = '800 88px system-ui, sans-serif';
    glow('#7b2ff7', 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ARENA ZERO', CANVAS_WIDTH / 2, 150);
    ctx.restore();
    noGlow();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText('— THE LAST DUEL —', CANVAS_WIDTH / 2, 192);
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillStyle = '#c8d4ea';
    ctx.fillText('KAEL  ·  Crimson Blade  —  vs  —  VEXA  ·  Azure Gauntlet', CANVAS_WIDTH / 2, 232);
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('Best of three rounds · 60 seconds a round', CANVAS_WIDTH / 2, 260);
    // "Press Enter" in the empty middle of the arena, between the fighters.
    // The blink never drops below 0.8, so it stays readable in a screenshot.
    const blink = 0.8 + 0.2 * Math.sin(time * 3);
    ctx.globalAlpha = blink;
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    glow('#ffffff', 10);
    ctx.fillText('Press Enter to fight', CANVAS_WIDTH / 2, 360);
    ctx.restore();
    noGlow();
    // Controls along the floor, below the fighters' feet.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('P1:  A/D move · W jump · S block · F light · G heavy · H special · Shift dash', CANVAS_WIDTH / 2, 652);
    ctx.fillText('P2:  Arrows move/jump · Down block · J light · K heavy · L special · Shift dash', CANVAS_WIDTH / 2, 676);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,15,0.7)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 350);
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('Press P or Esc to resume', CANVAS_WIDTH / 2, 396);
    ctx.restore();
  }

  function drawVictory(state, time) {
    const w = state.matchWinner;
    if (!w) return;
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,15,0.55)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.font = '800 84px system-ui, sans-serif';
    glow(w.id === 'kael' ? COLORS.kael : COLORS.vexa, 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${w.name} WINS`, CANVAS_WIDTH / 2, 300);
    ctx.restore();
    noGlow();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(`${w.title} takes the Shattered Ring · ${state.p1.roundsWon} – ${state.p2.roundsWon}`, CANVAS_WIDTH / 2, 348);
    const blink = 0.8 + 0.2 * Math.sin(time * 3);
    ctx.globalAlpha = blink;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    // Below the fighters' feet, on the floor, so it never covers them.
    ctx.fillText('Press R for a rematch', CANVAS_WIDTH / 2, 660);
    ctx.restore();
  }

  // ---- main draw ----
  // A deterministic shake offset in [-1, 1], from the clock alone — never
  // Math.random(), so the same frame always paints the same pixels.
  function shakeOffset(time, seed) {
    const s = Math.sin(time * 127.1 + seed * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  }

  function draw(state, screen) {
    const time = state.time;
    ctx.save();
    // Screen shake: an offset scaled by the shake amount.
    if (state.shake > 0.01) {
      const mag = state.shake * 9;
      ctx.translate(shakeOffset(time, 0) * mag, shakeOffset(time, 1) * mag);
    }
    drawArena(time);
    // The fighters, then the sparks over them.
    drawFighter(state.p1, time);
    drawFighter(state.p2, time);
    drawParticles(state);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      drawHUD(state);
      drawTitle(state, time);
      return;
    }
    drawHUD(state);
    drawAnnouncement(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawVictory(state, time);
  }

  return { draw };
}
