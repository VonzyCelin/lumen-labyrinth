// Lumen Labyrinth: descend seeded floors — key, gate, exit; timed and counted.
import { newRun, startFloor, revealAround, completeFloor } from "./state.js";
import { findPath, keyOf, DIRS } from "./maze-generator.js";
import { updateSentries, sentryTouchesPlayer, burst, updateParticles } from "./entities.js";
import { drawGame, pixelToCell } from "./renderer.js";
import { attachInput } from "./input.js";
import { ensureAudio, sfx, toggleSound } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
let run = newRun(params.get("seed") || "lumen-7", params.get("difficulty") || "normal");
startFloor(run, Math.max(1, parseInt(params.get("floor") || "1", 10) || 1));
window.__lumen = { get run() { return run; } };

function blockedCells(forPlayer = true) {
  const s = run.state, blocked = new Set();
  // With the brass key in hand the gate will open as you arrive, so the
  // player's pathfinder may route through it; sentries never may.
  if (!s.gateOpen && !(forPlayer && s.hasKey))
    blocked.add(keyOf(s.maze.gate.x, s.maze.gate.y));
  return blocked;
}
function say(text, seconds = 4) {
  run.message = text; run.messageUntil = performance.now() / 1000 + seconds;
}
function cellAt(x, y) {
  const maze = run.state.maze;
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}
// Circle-vs-walls movement: try each axis, stop at standing walls and the gate.
function tryMove(dx, dy) {
  const s = run.state, p = s.player, r = 0.3;
  const gateBlocked = (cx, cy) =>
    !s.gateOpen && cx === s.maze.gate.x && cy === s.maze.gate.y;
  const collide = (nx, ny) => {
    const cx = Math.floor(nx), cy = Math.floor(ny);
    const cell = cellAt(cx, cy);
    if (!cell || gateBlocked(cx, cy)) return true;
    const fx = nx - cx, fy = ny - cy;
    if (cell.walls.w && fx < r) return true;
    if (cell.walls.e && fx > 1 - r) return true;
    if (cell.walls.n && fy < r) return true;
    if (cell.walls.s && fy > 1 - r) return true;
    // Neighbouring cells' walls matter near corners.
    const near = [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]];
    for (const [ax, ay] of near) if (gateBlocked(ax, ay)) {
      if (Math.abs(nx - (ax + 0.5)) < 0.5 + r && Math.abs(ny - (ay + 0.5)) < 0.5 + r &&
          Math.abs(nx - (ax + 0.5)) < 0.72 && Math.abs(ny - (ay + 0.5)) < 0.72) return true;
    }
    return false;
  };
  if (!collide(p.x + dx, p.y)) p.x += dx;
  if (!collide(p.x, p.y + dy)) p.y += dy;
  if (dx) p.facing = dx > 0 ? 1 : -1;
}

function onEnterCell(cx, cy) {
  const s = run.state, maze = s.maze, now = performance.now() / 1000;
  s.steps++; revealAround(run, 4); // lantern light paints the map as you go
  const k = keyOf(cx, cy);
  if (s.shards.has(k)) {
    s.shards.delete(k); s.shardsFound++; sfx.shard();
    burst(run, cx + 0.5, cy + 0.5, "#ffe45e", 14);
    say("Shard ◆ " + s.shardsFound + " — +90 at the exit.");
  }
  if (cx === maze.keyCell.x && cy === maze.keyCell.y && !s.keyTaken) {
    s.keyTaken = true; s.hasKey = true; sfx.key();
    burst(run, cx + 0.5, cy + 0.5, "#ffd166", 22);
    say("Brass key taken! Now open the GATE, then reach the EXIT.");
  }
  const nearGate = Math.abs(cx - maze.gate.x) + Math.abs(cy - maze.gate.y) === 1;
  if (nearGate && s.hasKey && !s.gateOpen) {
    s.gateOpen = true; s.hasKey = false; sfx.gate(); run.shake = 0.5;
    burst(run, maze.gate.x + 0.5, maze.gate.y + 0.5, "#ffb020", 26);
    say("Gate open! The EXIT portal is yours — go!");
  } else if (nearGate && !s.gateOpen) {
    say("Locked gate. The brass KEY is hidden off the main route.");
  }
  if (s.traps.has(k) && now >= s.player.hurtUntil) hurt("Spike trap! Wrong turns cost hearts.");
  if (cx === maze.exit.x && cy === maze.exit.y) {
    if (s.gateOpen) {
      sfx.win(); burst(run, cx + 0.5, cy + 0.5, "#2ee66b", 40);
      completeFloor(run);
    } else say("The exit is sealed until the gate opens.");
  }
}

function hurt(reason) {
  const now = performance.now() / 1000;
  if (now < run.state.player.hurtUntil) return;
  run.hearts--; run.flash = 1; run.shake = 1;
  run.state.player.hurtUntil = now + 2.6;
  // The sentry that hit you recoils home, so one mistake costs one heart.
  for (const e of run.state.sentries) {
    if (Math.hypot(e.x - run.state.player.x, e.y - run.state.player.y) < 1.2) {
      e.x = e.home.x + 0.5; e.y = e.home.y + 0.5;
      e.cellX = e.home.x; e.cellY = e.home.y; e.path = []; e.wait = 2.5; e.alert = 0;
    }
  }
  sfx.hurt(); burst(run, run.state.player.x, run.state.player.y, "#ff4757", 18);
  say(reason + " Hearts left: " + Math.max(0, run.hearts) + ".");
  if (run.hearts <= 0) { run.mode = "gameover"; sfx.lose(); }
}

function useSonar() {
  const s = run.state, now = performance.now() / 1000;
  if (run.mode !== "playing") return;
  if (s.sonar <= 0) { say("No sonar charges left this floor."); return; }
  s.sonar--; s.sonarUntil = now + 2.6; s.sonarPingAt = now; sfx.sonar();
  // Sonar paints a ring of map around you and points at the exit.
  const keep = { ...s.player };
  for (let y = 0; y < s.maze.rows; y++) for (let x = 0; x < s.maze.cols; x++)
    if (Math.hypot(x - keep.cellX, y - keep.cellY) <= 6) s.explored.add(keyOf(x, y));
  say("Sonar ping — exit bearing shown, map ring revealed. Charges: " + s.sonar + ".");
}
function useChalk() {
  const s = run.state, k = keyOf(s.player.cellX, s.player.cellY);
  if (s.chalk.has(k)) s.chalk.delete(k); else s.chalk.add(k);
  sfx.chalk(); say("Chalk " + (s.chalk.has(k) ? "marked — dead end noted." : "wiped."));
}
function useHammer() {
  const s = run.state, p = s.player;
  if (s.hammers <= 0) { say("No hammer charges left."); return; }
  const idx = s.cracked.findIndex(c =>
    (c.x === p.cellX && c.y === p.cellY) || (c.nx === p.cellX && c.ny === p.cellY));
  if (idx < 0) { say("No cracked wall beside you — look for pale cracks."); return; }
  const c = s.cracked.splice(idx, 1)[0];
  const a = cellAt(c.x, c.y), b = cellAt(c.nx, c.ny);
  a.walls[c.wall] = false; b.walls[c.opposite] = false;
  s.hammers--; sfx.breakWall(); run.shake = 0.7;
  burst(run, (c.x + c.nx) / 2 + 0.5, (c.y + c.ny) / 2 + 0.5, "#f5f0e1", 24);
  say("Cracked wall smashed — a shortcut! Hammers left: " + s.hammers + ".");
}
function pathTo(cell) {
  const s = run.state;
  const blocked = blockedCells();
  for (const t of s.traps) blocked.add(t);
  let path = findPath(s.maze.cells, s.maze.cols, s.maze.rows,
    { x: s.player.cellX, y: s.player.cellY }, cell, blocked);
  if (path.length <= 1) // every safe route is trapped: risk it rather than strand the player
    path = findPath(s.maze.cells, s.maze.cols, s.maze.rows,
      { x: s.player.cellX, y: s.player.cellY }, cell, blockedCells());
  if (path.length > 1) {
    s.path = path.slice(1);
    say("Pathfinding — " + s.path.length + " steps. Any key takes back control.");
  } else if (!s.gateOpen && cell.x === s.maze.exit.x && cell.y === s.maze.exit.y) {
    say("No route yet: the GATE blocks the exit. Key first.");
  } else say("No safe path there from here.");
}
function nextFloor() {
  if (run.mode !== "summary") return;
  run.hearts = Math.min(3, run.hearts + 1);
  startFloor(run, run.floor + 1);
  say("Floor " + run.floor + " — bigger maze, more sentries. Key, gate, exit.");
}
function restartFloor() {
  const keepScore = run.score;
  startFloor(run, run.floor); run.score = keepScore;
  say("Floor restarted. Timer and steps reset; score kept.");
}
function newDescent() {
  const seed = document.getElementById("seed").value.trim() || "lumen-7";
  const difficulty = document.getElementById("difficulty").value;
  run = newRun(seed, difficulty); startFloor(run, 1);
  say("New descent, seed “" + seed + "”. Find the KEY.");
}

const input = attachInput(canvas, {
  onKey(k) {
    ensureAudio();
    if (k === "q") useSonar();
    else if (k === "c") useChalk();
    else if (k === "e") useHammer();
    else if (k === "p" || k === " ") {
      if (run.mode === "playing") run.mode = "paused";
      else if (run.mode === "paused") run.mode = "playing";
    }
    else if (k === "enter") nextFloor();
    else if (k === "r") { if (run.mode === "gameover") newDescent(); else restartFloor(); }
    else if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))
      run.state.path = [];
  },
  onPointer(x, y, button) {
    ensureAudio();
    if (run.mode === "summary") { nextFloor(); return; }
    if (run.mode !== "playing") return;
    const cell = pixelToCell(run.state.maze, x, y);
    if (!cell) return;
    if (button === 2) {
      const k = keyOf(cell.x, cell.y);
      if (run.state.chalk.has(k)) run.state.chalk.delete(k);
      else run.state.chalk.add(k);
      sfx.chalk(); return;
    }
    pathTo(cell);
  },
});
const bind = (id, fn) => document.getElementById(id).addEventListener("click", () => { ensureAudio(); fn(); });
bind("btn-sonar", useSonar); bind("btn-chalk", useChalk); bind("btn-break", useHammer);
bind("btn-restart", restartFloor); bind("btn-new", newDescent);
bind("btn-pause", () => {
  if (run.mode === "playing") run.mode = "paused";
  else if (run.mode === "paused") run.mode = "playing";
});
bind("btn-sound", (e) => {
  document.getElementById("btn-sound").textContent = toggleSound() ? "Sound on" : "Sound off";
});

let last = performance.now(), stepSoundAt = 0;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
  const now = nowMs / 1000, s = run.state;
  if (run.mode === "playing") {
    s.time += dt;
    const axis = input.axis();
    const sprinting = axis.sprint && s.stamina > 0.05;
    s.stamina = Math.max(0, Math.min(1, s.stamina + (sprinting && axis.active ? -dt * 0.45 : dt * 0.3)));
    const speed = sprinting ? 6.4 : 4.3;
    s.player.moving = false;
    if (axis.active) {
      tryMove(axis.dx * speed * dt, axis.dy * speed * dt);
      s.player.moving = true;
    } else if (s.path.length) {
      const target = s.path[0];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - s.player.x, dy = ty - s.player.y, dist = Math.hypot(dx, dy);
      if (dist < 0.07) s.path.shift();
      else {
        tryMove(dx / dist * speed * dt, dy / dist * speed * dt);
        s.player.moving = true;
      }
    }
    const cx = Math.floor(s.player.x), cy = Math.floor(s.player.y);
    if (cx !== s.player.cellX || cy !== s.player.cellY) {
      s.player.cellX = cx; s.player.cellY = cy;
      onEnterCell(cx, cy);
      if (now - stepSoundAt > 0.22) { sfx.step(); stepSoundAt = now; }
    }
    updateSentries(run, dt, blockedCells(false));
    if (sentryTouchesPlayer(run, now)) hurt("A sentry caught you!");
  }
  updateParticles(run, dt);
  run.shake = Math.max(0, run.shake - dt * 2.4);
  run.flash = Math.max(0, run.flash - dt * 2.2);
  drawGame(ctx, run, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
say("Click a corridor to pathfind, or move with WASD. Find the brass KEY first.", 7);
