# Kampung Cup: Super Shot Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/wessmari97/kampung-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/wessmari97/kampung-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Arcade street soccer 3v3 for the [Best Soccer Game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) on make.fun — a complete match on a marked pitch: two goals, two kits, a scoreboard, a 2:00 clock that ends the match, and a crowd that rises to its feet.

## The twist: 3 passes = Super Shot

String three completed passes together without losing the ball and the
**PASS CHAIN** fills 1/3 → 2/3 → 3/3. Your next shot becomes a **SUPER
SHOT**: a golden ball that bends past the diving keeper while the crowd
erupts. Lose the ball and the chain breaks — build it again.

## How to play

- **WASD / arrow keys** — move the player with the gold ring (KAMU)
- **Space** — pass to a teammate, or shoot when close to goal / Super Shot armed
- **Shift** — sprint (drains the stamina bar under your player; tired legs run slow and shoot weak)
- **Click** — pass toward the click, or shoot when you click near the goal
- **R** — play again after full time

Win by leading when the clock hits 0:00. Goals bring confetti, a GOAL!
banner, and a standing crowd.

## Play it

Open `game/index.html` in a desktop browser — plain static files, no build
step, no network requests, all art drawn in canvas code, all sound
synthesized with WebAudio.

Screenshot states: `game/index.html?shot=1` (kick-off) through `?shot=4`
(full time), and `?selftest=1` runs the scripted match chain (passes ×3 →
Super Shot → goal → clock to zero → play again).

## Layout

- `game/src/config.js` — layout, palette, on-screen text
- `game/src/state.js` — match state, pass chain, stamina, AI
- `game/src/physics.js` — ball and player movement, bounces, goals
- `game/src/art.js` — pitch, goals, crowd, players, ball
- `game/src/render.js` — HUD, rules bar, banners
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized whistle, kick, cheer
- `game/src/shots.js` — screenshot states and self-test
- `game/src/main.js` — boot and game loop
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
