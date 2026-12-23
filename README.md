# Sunset Kart Grand Prix

![make.fun](https://img.shields.io/badge/make.fun-best--kart--racer--game--20261222--1600-ff9e5e)
![repo](https://img.shields.io/badge/github-wisnugeraha%2Fmf23--kart-26324d)
![licence](https://img.shields.io/badge/licence-MIT-06d6a0)
![no network](https://img.shields.io/badge/network-none%20needed-118ab2)

An original pseudo-3D kart racer in plain canvas — no library, no build step,
no network request. Eight karts on a sunset-coast grid, three laps, item boxes,
drift boosts, rival AI that fights back, and one pink shell shortcut worth
finding. Entry for make.fun competition `best-kart-racer-game-20261222-1600`
(repository `wisnugeraha/mf23-kart`).

![Start grid under the gantry](screenshots/1-grid.jpg)
![Drifting with orange charge](screenshots/2-drift.jpg)
![The shell shortcut](screenshots/3-shortcut.jpg)
![Crossing the line first](screenshots/4-finish.jpg)

## Play

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in desktop Chrome. Or serve `game/` with any
static HTTP server; `game/index.html` plays offline.

| Input | Action |
|---|---|
| ↑ / W, ↓ / S | drive, brake |
| ← → / A D, or mouse position | steer |
| Shift / X / right-mouse hold (while steering) | drift — release for a boost (orange = bigger) |
| Space / E / mouse click | use held item |
| P / Esc, R, M | pause, restart, mute |

Hold ↑ through the countdown for a launch boost. Grass slows you to a crawl;
the pink **shell shortcut** shoulder does not. Boost pads reward the racing
line, and trailing racers draw stronger items, so comebacks are always on.

## Items (from ? boxes)

- 🌶 **Turbo Pepper** — instant boost
- 🫧 **Bubble Shield** — blocks one hit
- 🍌 **Slick Peel** — dropped behind you; spins whoever touches it, once
- ⚙ **Seeker Sprocket** — homes in on the kart ahead and spins it
- ⭐ **Starfruit Surge** — fast and untouchable for five seconds

## How it is built

Static files under `game/`, one clear job per source file:

- `game/src/config.js` — tuning, racers, item weights
- `game/src/track.js` — the Sunset Coast circuit: curves, hills, scenery, boxes, pads, shortcut
- `game/src/race.js` — rules: grid, countdown, driving + drift, AI, items, laps, finish
- `game/src/render.js` — pseudo-3D road/scenery/kart renderer
- `game/src/kartSprite.js` — the kart, drawn from behind in canvas shapes
- `game/src/hud.js` — lap counter, position, minimap, standings, title/results screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized engine and effects (no audio files)
- `game/src/shots.js` — `?shot=grid|drift|shortcut|finish` scenes the screenshots were taken from
- `game/src/main.js` — boot and game loop

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`
(unchanged). Local check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Licence

MIT — see [LICENSE](LICENSE).

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/wisnugeraha/mf23-botarena/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/wisnugeraha/mf23-botarena/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
