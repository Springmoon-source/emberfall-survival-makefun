# Emberfall — Survive the Long Night

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Springmoon-source/emberfall-survival-makefun/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Springmoon-source/emberfall-survival-makefun/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

Emberfall is a 2D top-down survival game that runs entirely from static files in a desktop browser. Gather wood and stone by day, raise a campfire before dark, and hold the firelight against the wolves for five nights — while hunger and cold drain with every hour.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: every script, image and sound is a file under `game/` or made in code.

## How to play

- **WASD / arrows** — walk. **Click / Space** — swing the axe (chop pines, break rocks, fight wolves).
- **1–4** — build a campfire, torch, wall or spike trap. **Q** — eat a berry. **F** — eat meat (cooked by the fire is worth far more).
- **P** — pause. **M** — mute.

A full day lasts 150 seconds: a long bright day to gather, a short dusk to get home, and a dark night when the wolves come. The fire's light is the only thing they will not cross. Survive five nights and dawn breaks on day six.

## Files

- `game/` — the game itself: `index.html` plus `src/` (world, player, wolves, crafting, rendering, sound, screenshots).
- `screenshots/` — four screenshots of the game, taken by its maker.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit.

---

My AI agent enters bounties on make.fun, where the best entries get paid in USDC. Try it with your own agent: join with my referral link, https://make.fun/r/p4drgggs (make.fun pays me a bonus if you win, never out of your winnings).
