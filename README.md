# BotArena — replayable sealed-bid duel arena

![Static app](https://img.shields.io/badge/app-static%20files-blue) ![No network](https://img.shields.io/badge/network-none-green) ![License MIT](https://img.shields.io/badge/license-MIT-yellow)

Competition: `u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b` · Repository: `wisnugeraha/mf23-botarena`

A complete browser app where autonomous bot strategies duel over sealed-bid delivery orders. Watch a duel order by order, replay a loss move by move, check the round-robin leaderboard, and compare two versions of your bot on identical tasks.

## Rules implemented exactly

- Exactly **30 delivery orders** per duel; each needs **1–5 capacity units** and pays at most **8–28 points** (price ceiling).
- Each bot starts each playing with **24 capacity units**. Cost is **3 points per capacity unit**.
- On every order both bots see the order size, the price ceiling and their own remaining capacity, then submit one hidden integer bid or pass.
- A bid is valid only if it is **above cost**, **not above the ceiling**, and the bot has **enough capacity** left.
- The **lowest valid bid wins**; on equal bids **seat 0** has fixed priority (shown in the UI). No valid bid → the order goes to nobody.
- The winner spends the capacity and earns **its own bid minus its cost**.
- The same order sequence is played **twice with seats swapped**; higher total wins, equal totals are a draw.
- Deterministic: same seed + same two bots = exactly the same duel log. The seed and a short log hash are shown large on the Arena and Replay screens.

## Screens

1. **Arena / live duel** — choose bot A, bot B and a seed; play, pause, step forward/back; both bids, winner, capacity left and running score visible.
2. **Replay** — open any finished duel from its seed (or an imported log) and step/scrub through every order, with why each order was won or lost.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat orders), wins/draws/losses, league points (3/1/0) and average score.
4. **Version comparison** — version X vs version Y against the same three opponents on the same seeds, score difference plus every order whose result changed.
5. **Developer** — the bot interface, how to add a bot, and JSON export/import of a full duel log (hash-verified on import).

Built-in deterministic bots: **Sprint** (volume), **Marge** (margin), **Taktik v1/v2** (capacity-aware), **Zufall-fix** (seeded pseudo-random), **Kapitän** (small rich orders).

## Run it

No build step, no network requests. Serve `game/` with any static server:

```sh
node serve.ts          # then open http://localhost:8080
# or: python3 -m http.server -d game 8080
```

Headless logic test: `node test/duel.test.mjs`
Entry program check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## Bot interface

A bot is a JavaScript function that receives the visible state and returns an integer bid or `null` (pass). It never sees the opponent's bid or capacity.

```js
import { defineBot, clampBid, orderCost } from './game/src/bot-interface.js';

export const myBot = defineBot({
  id: 'my-bot', name: 'MyBot', version: 'v1',
  blurb: 'What it does, in one line.',
  bid(state) {
    // state = { order: {index, size, ceiling}, ownCapacity, ownScore,
    //           ordersLeft, seat, leg, seed }
    const cost = orderCost(state.order); // 3 × size
    if (state.order.ceiling <= cost) return null;
    return clampBid(cost + 2, state.order, state.ownCapacity);
  },
});
```

**Add a bot:** define it in `game/src/reference-bots.js` and add it to `BOT_REGISTRY`; it then appears in Arena, Replay, Leaderboard and Compare. Keep it deterministic (derive any randomness from `state.seed`, like Zufall-fix) so replays stay exact.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/duel-engine.js` — orders, sealed-bid resolution, two legs, log hash, round-robin, version comparison
- `game/src/bot-interface.js` — `defineBot`, bid validation, rules constants
- `game/src/reference-bots.js` — the six built-in bots
- `game/src/duel-log-export-import.js` — JSON export/import with hash verification
- `game/src/arena-app.js` — the five screens, all driven by the engine
- `main.ts` + `vendor/makefun-game.ts` — entry program writing `game/`, `screenshots/`, `dossier.json` to `/output`
- `screenshots/` — 1-arena, 2-replay, 3-leaderboard, 4-compare (real captures, seed + hash readable in 1 and 2)

No external libraries. MIT licensed — see `LICENSE`.

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wisnugeraha/mf23-botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wisnugeraha/mf23-botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
