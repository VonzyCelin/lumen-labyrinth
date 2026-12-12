// Run state: one descent, many floors; every floor is timed and counted.
import { floorRecipe } from "./levels.js";
import { generateMaze, keyOf } from "./maze-generator.js";
import { makeSentry } from "./entities.js";

export function newRun(seed, difficulty) {
  return {
    seed, difficulty, floor: 1, score: 0, totalTime: 0, totalSteps: 0,
    hearts: 3, mode: "playing", message: "Find the brass key, then the glowing exit.",
    messageUntil: 0, shake: 0, flash: 0, particles: [], summary: null,
    state: null,
  };
}

export function startFloor(run, floor) {
  const recipe = floorRecipe(floor, run.difficulty);
  const maze = generateMaze(recipe, run.seed);
  run.floor = floor;
  run.mode = "playing";
  run.summary = null;
  run.state = {
    recipe, maze,
    player: { x: maze.start.x + 0.5, y: maze.start.y + 0.5, cellX: maze.start.x,
              cellY: maze.start.y, facing: 1, moving: false, hurtUntil: 0 },
    explored: new Set(), chalk: new Set(),
    hasKey: false, gateOpen: false, keyTaken: false,
    shards: new Set(maze.shards.map(p => keyOf(p.x, p.y))),
    traps: new Set(maze.traps.map(p => keyOf(p.x, p.y))),
    cracked: [...maze.cracked],
    sentries: maze.sentrySpawns.map((p, i) => makeSentry(p, i)),
    sonar: recipe.sonarCharges, sonarUntil: 0, sonarPingAt: -9,
    hammers: recipe.hammerCharges,
    time: 0, steps: 0, shardsFound: 0, startedAt: performance.now(),
    path: [], stamina: 1,
  };
  revealAround(run, 3);
  run.message = "Floor " + floor + " — " + recipe.biome.name +
    ". Key first, gate second, exit last.";
  return run.state;
}

export function revealAround(run, radius) {
  const s = run.state, p = s.player;
  for (let y = p.cellY - radius; y <= p.cellY + radius; y++)
    for (let x = p.cellX - radius; x <= p.cellX + radius; x++) {
      if (x < 0 || y < 0 || x >= s.maze.cols || y >= s.maze.rows) continue;
      if (Math.hypot(x - p.cellX, y - p.cellY) <= radius + 0.4)
        s.explored.add(keyOf(x, y));
    }
}

export function exploredPercent(run) {
  const s = run.state;
  return Math.round(100 * s.explored.size / (s.maze.cols * s.maze.rows));
}

export function floorScore(run) {
  const s = run.state;
  const timeBonus = Math.max(0, Math.round((s.recipe.parSeconds - s.time) * 12));
  const stepBonus = Math.max(0, (s.maze.solutionLength * 2 - s.steps) * 4);
  return 500 + run.floor * 150 + s.shardsFound * 90 + timeBonus + stepBonus +
    exploredPercent(run) * 2;
}

export function completeFloor(run) {
  const s = run.state;
  const gained = floorScore(run);
  run.score += gained;
  run.totalTime += s.time;
  run.totalSteps += s.steps;
  run.summary = {
    floor: run.floor, biome: s.recipe.biome.name, time: s.time, steps: s.steps,
    shards: s.shardsFound, explored: exploredPercent(run), gained,
    score: run.score, par: s.recipe.parSeconds,
    verdict: s.time <= s.recipe.parSeconds ? "Under par — swift lantern work."
      : "Over par — the maze kept its toll.",
  };
  run.mode = "summary";
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ":" + String(s).padStart(2, "0");
}
