// ARENA ZERO — keyboard input for two players on one keyboard.
// The world reads held movement and block every step, and edge presses
// (jump, attacks, dash) once per frame; main.js clears the edge presses
// after each frame so a tap never fires twice.
//
// Dash has two triggers: the Shift key, or double-tapping a direction.
// A Shift tap with no direction held dashes toward the fighter's facing;
// the world resolves that, because only it knows which way a fighter faces.

import { GAME_KEYS, KEYS } from './config.js';

const DOUBLE_TAP_MS = 260;

export function createInput() {
  const down = new Set();
  const pressed = new Set();
  const lastTap = {
    p1: { left: 0, right: 0 },
    p2: { left: 0, right: 0 },
  };
  const dashQueued = { p1: 0, p2: 0 };

  function onKeyDown(event) {
    if (!GAME_KEYS.includes(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    // A second tap of the same direction within the window queues a dash that way.
    for (const player of ['p1', 'p2']) {
      const map = KEYS[player];
      for (const direction of ['left', 'right']) {
        if (event.code === map[direction]) {
          const now = performance.now();
          if (now - lastTap[player][direction] < DOUBLE_TAP_MS) {
            dashQueued[player] = direction === 'left' ? -1 : 1;
          }
          lastTap[player][direction] = now;
        }
      }
    }
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  // In a browser, listen for real keys. Anywhere else (tests) the input stays
  // empty and the world is driven with synthetic input objects instead.
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function held(code) {
    return down.has(code);
  }

  function wasPressed(code) {
    return pressed.has(code);
  }

  // This frame's input for one player: held movement/block, edge-triggered
  // jump and attacks, and the dash request (a direction, or the Shift key).
  function playerInput(player) {
    const map = KEYS[player];
    const move = (held(map.right) ? 1 : 0) - (held(map.left) ? 1 : 0);
    let dash = dashQueued[player];
    dashQueued[player] = 0;
    return {
      move,
      jump: wasPressed(map.jump),
      block: held(map.block),
      light: wasPressed(map.light),
      heavy: wasPressed(map.heavy),
      special: wasPressed(map.special),
      dash,
      dashKey: wasPressed(map.dash),
    };
  }

  // Edge presses are consumed once per frame, after the world has read them.
  function clearPressed() {
    pressed.clear();
  }

  function anyConfirm() {
    return wasPressed('Enter') || wasPressed('Space');
  }

  function pausePressed() {
    return wasPressed('KeyP') || wasPressed('Escape');
  }

  function restartPressed() {
    return wasPressed('KeyR');
  }

  return { playerInput, clearPressed, anyConfirm, pausePressed, restartPressed, held, wasPressed };
}
