# when-the-mountain-calls-b406

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yuniasandria/when-the-mountain-calls-b406/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yuniasandria/when-the-mountain-calls-b406/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls: an original ASCII roguelike. One adventurer, shown as @, crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover the Sunken Bell, break the Curse of the White Wind, or drive out the Cave Bear. A true clue points the way, the gear you find gates the danger (a torch for the dark, a rope for the Wind Gap chasm, crampons for the ice, a pick for the rockfall), and the pass changes when you turn back through it. Death ends the run, and the run reports its outcome.

Every ordinary encounter is a real tactical choice: bump a foe and choose Strike, Feint, Shove or Withdraw — each with its cost printed beside it. A shove into water or a drop ends the fight for good; a feint buys a free next strike; a withdrawal saves your skin and steadies the foe.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network request is made; the game is plain static files under game/.

Move with the arrow keys, WASD or hjkl. Bump a foe to open the tactics menu. Press e to eat a ration, . to wait, R for a new mountain after a run ends. A seed can be fixed with ?seed=, and ?shot=start|encounter|return|end stages a deterministic moment of a run (see shots.json).

## Layout

- `main.ts` — the entry program: copies game/ and screenshots/ to the output directory and writes dossier.json with the make.fun game library.
- `game/index.html`, `game/src/` — the game itself, split by job: config (constants), random (seeded RNG), world (the nine regions, the quest, the changed pass), encounter (the tactical choice and foe turns), render (the canvas, panels, menus, end screens), input (keys), shots (deterministic staging for screenshots), main (bootstrap).
- `vendor/makefun-game.ts` — the make.fun game library, unchanged.
- `screenshots/` — four genuine renders of the game in a browser: the start, an ordinary encounter with its choice, the changed pass on the way back, and the run's end.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
