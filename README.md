# Mudline Rally

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Rifat7600/racing-game-20261202-2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Rifat7600/racing-game-20261202-2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original off-road rally game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

**Mudline Rally** — 3 laps around a dirt circuit against three rival drivers. Brake early for the hairpin, drift the S-bend, hold your line through the mud patches, and catch air off the jump ramps. Grass slows you down, mud slows you more, and the field rubber-bands to stay close for the whole race.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network needed.

- **WASD / Arrow keys** — drive (up = throttle, down = brake/reverse, left/right = steer)
- **SPACE** — handbrake drift
- **P** — pause
- **M** — mute the engine sound
- **R** — race again after the finish

The HUD shows your lap, position, race time, best lap, speed, and a live minimap. First across the line after 3 laps wins.

## What is in here

- `game/index.html` — the page and canvas
- `game/src/track.js` — the circuit: spline centreline, mud patches, jumps, checkpoints
- `game/src/car.js` — car physics: throttle, steering, drift, surfaces, jumps
- `game/src/rivals.js` — the three AI rivals and their rubber-band pacing
- `game/src/audio.js` — synthesized WebAudio engine, skid and landing sounds
- `game/src/input.js` — keyboard state
- `game/src/render.js` — all drawing: terrain, track, cars, dust, HUD, minimap
- `game/src/main.js` — game states, race loop, camera, deterministic screenshot scenes
- `main.ts` — copies the game and screenshots to `/output` and writes the dossier

Screenshot scenes (`?scene=cover`, `?scene=race`, `?scene=crash`, `?scene=menu`) render one fixed frame for deterministic screenshots.
