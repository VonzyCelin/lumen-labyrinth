# lumen-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/VonzyCelin/lumen-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/VonzyCelin/lumen-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lumen Labyrinth is a timed, mapped maze descent. Every seeded floor hides a brass key off the main route; the key opens a barred gate, and only then does the glowing exit portal let you through. Your map fills in as you explore, sentries patrol the corridors and hunt when close, spike traps punish careless shortcuts, and sonar, chalk marks and a wall-smashing hammer let you change your route. Floors grow larger, gain sentries and change biome, and every run is timed, step-counted and scored against par.

## Play

Open `game/index.html` in a desktop browser — no build step, no network. Or serve it:

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000
```

- Move: WASD / arrow keys, or click a corridor to pathfind there. Shift sprints (stamina).
- Q sonar: reveals a ring of map and points at the exit. C chalk: mark a dead end (or right-click a cell). E hammer: smash a pale cracked wall for a shortcut.
- P pause, R restart floor, Enter next floor after clearing one.
- Pick a difficulty and seed in the toolbar; `?seed=...&floor=...&difficulty=...` also works.

## Source layout

- `game/js/maze-generator.js` — seeded maze generation, pathfinding
- `game/js/levels.js` — floor recipes and biomes
- `game/js/state.js` — run/floor state, scoring, summaries
- `game/js/entities.js` — sentry patrols, particles
- `game/js/renderer.js` — canvas maze, HUD, overlays
- `game/js/minimap.js` — the map that fills as you explore
- `game/js/input.js` — keyboard and mouse
- `game/js/audio.js` — generated WebAudio music and effects
- `game/js/main.js` — game loop and rules
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
