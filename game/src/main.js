// ARENA ZERO — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four screens:
// title, fight, paused and victory.
//
// ?seed=N fixes the random pattern. ?shot=start|play|special|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_SPECIAL } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

// The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped.
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastPhase = world.state.phase;

  // Audio needs a user gesture; any key wakes it.
  window.addEventListener('keydown', () => audio.resume());

  // Screen readers (and anyone watching the page's text) hear the changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    lastPhase = world.state.phase;
    screen = SCREEN_PLAY;
    audio.roundStart();
    announce('Round 1. KAEL versus VEXA. Fight!');
  }

  function handleEvents(events) {
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_HIT) audio.hit(world.state.lastHitKind || 'light');
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_MATCH) audio.victory();
  }

  function handleActions() {
    if (screen === SCREEN_TITLE && input.anyConfirm()) {
      audio.ui();
      startMatch();
    } else if (screen === SCREEN_PLAY && input.pausePressed()) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (input.pausePressed() || input.anyConfirm())) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (screen === SCREEN_OVER && (input.restartPressed() || input.anyConfirm())) {
      audio.ui();
      startMatch();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();

    if (screen === SCREEN_TITLE) {
      // The arena lives behind the title (the pulse, the drifting city).
      world.state.time += frameDt;
      input.clearPressed();
    } else if (screen === SCREEN_PLAY) {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        const events = world.step(STEP, input.playerInput('p1'), input.playerInput('p2'));
        handleEvents(events);
        accumulator -= STEP;
        // The world announces its own phase changes; mirror the big ones aloud.
        const phase = world.state.phase;
        if (phase !== lastPhase) {
          if (phase === 'fight' && world.state.round === 1 && world.state.time < 3) {
            // The first "FIGHT!" is already announced by startMatch.
          } else if (phase === 'roundEnd' && world.state.roundWinner) {
            announce(`${world.state.roundWinner.name} takes round ${world.state.round}.`);
          } else if (phase === 'victory' && world.state.matchWinner) {
            screen = SCREEN_OVER;
            announce(`${world.state.matchWinner.name} wins the match.`);
          }
          lastPhase = phase;
        }
        if (screen !== SCREEN_PLAY) break;
      }
      input.clearPressed();
    } else {
      accumulator = 0;
      input.clearPressed();
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Arena Zero. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
