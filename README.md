# ARENA ZERO — The Last Duel

A two-player fighting game for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

[![make.fun competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Budi-ren/arena-zero/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Budi-ren/arena-zero/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

Two elite cybernetic warriors meet in **The Shattered Ring**, a neon underground
arena. **KAEL**, the crimson blade duelist, faces **VEXA**, the azure gauntlet
brawler. Best of three rounds, 60 seconds a round — the last one standing
takes the ring.

## Controls

| | Move | Jump | Block | Light | Heavy | Special | Dash |
|---|---|---|---|---|---|---|---|
| **Player 1** | A / D | W | S | F | G | H | Shift (or double-tap A/D) |
| **Player 2** | ← / → | ↑ | ↓ | J | K | L | Shift (or double-tap ←/→) |

- **Block** holds a guard that chips 20% through; a dash escapes it.
- **Special** costs a full meter — build meter by landing and taking hits.
- **P** pauses, **R** starts a rematch from the victory screen.

## How to play

Serve the game locally and open it in a desktop browser:

```
node serve.ts
# game/ is on http://localhost:8080
```

No build step, no network: every file the game loads sits under `game/`,
the art is drawn procedurally on canvas and the sound is synthesized with
WebAudio. `main.ts` hands the game in (copies `game/` and `screenshots/` to
`/output` and writes `dossier.json`):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page, a full-screen canvas.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — a seeded generator, so a seed replays the same fight.
- `game/src/input.js` — keyboard input for two players on one keyboard.
- `game/src/fighter.js` — one fighter: its state machine and its attacks.
- `game/src/world.js` — the fight: timer, rounds, hits, knockback, slow-mo KO.
- `game/src/render.js` — Canvas 2D art: arena, fighters, HUD, particles.
- `game/src/audio.js` — synthesized sound effects, no audio files.
- `game/src/shots.js` — the screenshot scenes (autopilot fights).
- `game/src/main.js` — boot, the fixed-step loop, screens, `?shot=` scenes.
- `vendor/makefun-game.ts` — the make.fun dossier library (vendored, unchanged).
