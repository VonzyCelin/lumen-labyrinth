// Canvas renderer: readable walls, glowing exit, lantern light, HUD panels.
import { keyOf } from "./maze-generator.js";
import { formatTime, exploredPercent } from "./state.js";
import { drawMinimap, roundRect } from "./minimap.js";

export const VIEW = { mazeX: 14, mazeY: 62, mazeW: 876, mazeH: 404, panelX: 902, panelW: 364 };
export function cellSize(maze) {
  return Math.min(VIEW.mazeW / maze.cols, VIEW.mazeH / maze.rows);
}
export function mazeOrigin(maze) {
  const cs = cellSize(maze);
  return { x: VIEW.mazeX + (VIEW.mazeW - cs * maze.cols) / 2,
           y: VIEW.mazeY + (VIEW.mazeH - cs * maze.rows) / 2, cs };
}
export function pixelToCell(maze, px, py) {
  const o = mazeOrigin(maze);
  const cx = Math.floor((px - o.x) / o.cs), cy = Math.floor((py - o.y) / o.cs);
  return (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) ? null : { x: cx, y: cy };
}

export function drawGame(ctx, run, now) {
  const s = run.state, maze = s.maze, biome = s.recipe.biome;
  const W = 1280, H = 480;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0d1330"); grad.addColorStop(1, "#070b1c");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (run.shake > 0) ctx.translate((Math.random() - 0.5) * run.shake * 14,
                                    (Math.random() - 0.5) * run.shake * 10);
  drawTopBar(ctx, run);
  drawMaze(ctx, run, now);
  drawSidePanel(ctx, run, now);
  ctx.restore();
  if (run.flash > 0) { ctx.fillStyle = "rgba(255,60,80," + run.flash * 0.35 + ")";
    ctx.fillRect(0, 0, W, H); }
  if (run.mode === "summary") drawSummary(ctx, run);
  if (run.mode === "paused") drawOverlay(ctx, "PAUSED", "Press P or Pause to keep descending.");
  if (run.mode === "gameover") drawOverlay(ctx, "THE LANTERN GOES OUT",
    "Score " + run.score + " · reached floor " + run.floor + ". Press R for a new descent.");
}

function drawTopBar(ctx, run) {
  const s = run.state;
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 30px Trebuchet MS, sans-serif";
  ctx.fillText("✦ LUMEN LABYRINTH", 16, 38);
  ctx.font = "bold 15px Trebuchet MS, sans-serif"; ctx.fillStyle = s.recipe.biome.accent;
  ctx.fillText("Floor " + run.floor + " · " + s.recipe.biome.name, 368, 37);
  const stats = [
    ["TIME", formatTime(s.time)], ["STEPS", String(s.steps)],
    ["SCORE", String(run.score)], ["MAP", exploredPercent(run) + "%"],
  ];
  stats.forEach(([label, value], i) => {
    const x = 640 + i * 158;
    ctx.fillStyle = "rgba(20,28,66,0.95)"; roundRect(ctx, x, 8, 148, 42, 10); ctx.fill();
    ctx.strokeStyle = "#46539c"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#93a2e8"; ctx.font = "bold 12px Trebuchet MS, sans-serif";
    ctx.fillText(label, x + 12, 26);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 22px Trebuchet MS, sans-serif";
    ctx.fillText(value, x + 62, 38);
  });
}

function drawMaze(ctx, run, now) {
  const s = run.state, maze = s.maze, biome = s.recipe.biome;
  const o = mazeOrigin(maze), cs = o.cs;
  const px = (x) => o.x + x * cs, py = (y) => o.y + y * cs;
  ctx.fillStyle = "rgba(6,9,24,0.9)";
  roundRect(ctx, VIEW.mazeX - 4, VIEW.mazeY - 4, VIEW.mazeW + 8, VIEW.mazeH + 8, 14); ctx.fill();
  // Corridor floors: explored bright, unseen dim but the maze still reads.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const seen = s.explored.has(keyOf(x, y));
    ctx.fillStyle = (x + y) % 2 ? biome.floor : biome.floorAlt;
    ctx.fillRect(px(x), py(y), cs + 0.5, cs + 0.5);
    if (!seen) { ctx.fillStyle = biome.fog; ctx.fillRect(px(x), py(y), cs + 0.5, cs + 0.5); }
    if (s.chalk.has(keyOf(x, y))) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px(x) + cs * 0.3, py(y) + cs * 0.3); ctx.lineTo(px(x) + cs * 0.7, py(y) + cs * 0.7);
      ctx.moveTo(px(x) + cs * 0.7, py(y) + cs * 0.3); ctx.lineTo(px(x) + cs * 0.3, py(y) + cs * 0.7);
      ctx.stroke();
    }
  }
  drawFeatures(ctx, run, now, px, py, cs);
  // Walls on top: thick, bright-capped segments.
  ctx.lineCap = "round";
  for (const cell of maze.cells) {
    const seen = s.explored.has(keyOf(cell.x, cell.y));
    ctx.strokeStyle = seen ? biome.wallTop : biome.wall;
    ctx.lineWidth = Math.max(3, cs * 0.22);
    const x0 = px(cell.x), y0 = py(cell.y);
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
    if (cell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
    if (cell.y === maze.rows - 1 && cell.walls.s) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
    if (cell.x === maze.cols - 1 && cell.walls.e) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
    ctx.stroke();
  }
  drawCracked(ctx, run, px, py, cs);
  drawPath(ctx, run, px, py, cs);
  for (const e of s.sentries) drawSentry(ctx, e, px, py, cs, now);
  drawPlayer(ctx, run, px, py, cs, now);
  drawSonar(ctx, run, now, px, py, cs);
  for (const p of run.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFeatures(ctx, run, now, px, py, cs) {
  const s = run.state, maze = s.maze;
  const centre = (p) => [px(p.x + 0.5), py(p.y + 0.5)];
  // Start marker.
  let [sx, sy] = centre(maze.start);
  ctx.fillStyle = "#8ea2ff"; ctx.font = "bold " + Math.max(10, cs * 0.5) + "px Trebuchet MS";
  ctx.textAlign = "center"; ctx.fillText("START", sx + cs * 0.95, sy - cs * 0.55); ctx.textAlign = "left";
  // Shards and traps only where explored (traps glint when near).
  for (const k of s.shards) {
    const [x, y] = k.split(",").map(Number);
    if (!s.explored.has(k)) continue;
    const [cx, cy] = centre({ x, y });
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(now * 2 + x);
    ctx.fillStyle = "#ffe45e"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -cs * 0.34); ctx.lineTo(cs * 0.22, 0);
    ctx.lineTo(0, cs * 0.34); ctx.lineTo(-cs * 0.22, 0); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  for (const k of s.traps) {
    const [x, y] = k.split(",").map(Number);
    const near = Math.hypot(x - s.player.cellX, y - s.player.cellY) <= 2.2;
    if (!s.explored.has(k) && !near) continue;
    const [cx, cy] = centre({ x, y });
    ctx.fillStyle = "#ff4757";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * cs * 0.26 - cs * 0.11, cy + cs * 0.3);
      ctx.lineTo(cx + i * cs * 0.26, cy - cs * 0.3);
      ctx.lineTo(cx + i * cs * 0.26 + cs * 0.11, cy + cs * 0.3);
      ctx.closePath(); ctx.fill();
    }
  }
  // Brass key.
  if (!s.keyTaken) {
    const [cx, cy] = centre(maze.keyCell);
    const bob = Math.sin(now * 4) * cs * 0.08;
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = Math.max(3, cs * 0.14);
    ctx.beginPath(); ctx.arc(cx - cs * 0.14, cy + bob, cs * 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + cs * 0.02, cy + bob);
    ctx.lineTo(cx + cs * 0.38, cy + bob);
    ctx.moveTo(cx + cs * 0.26, cy + bob); ctx.lineTo(cx + cs * 0.26, cy + bob + cs * 0.2);
    ctx.stroke();
    label(ctx, "KEY", cx, cy - cs * 0.55, "#ffd166", cs);
  }
  // Gate bars the route until the key opens it.
  if (!s.gateOpen) {
    const gx = px(maze.gate.x), gy = py(maze.gate.y);
    ctx.fillStyle = "rgba(255,176,32,0.25)"; ctx.fillRect(gx + 2, gy + 2, cs - 4, cs - 4);
    ctx.strokeStyle = "#ffb020"; ctx.lineWidth = Math.max(2.5, cs * 0.12);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(gx + cs * i / 4, gy + 2);
      ctx.lineTo(gx + cs * i / 4, gy + cs - 2); ctx.stroke();
    }
    label(ctx, "GATE", gx + cs / 2, gy - 4, "#ffb020", cs);
  }
  // Exit portal: the brightest thing on screen, always findable.
  const [ex, ey] = centre(maze.exit);
  const pulse = 1 + Math.sin(now * 5) * 0.12;
  const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, cs * 1.5);
  glow.addColorStop(0, "rgba(46,230,107,0.85)"); glow.addColorStop(1, "rgba(46,230,107,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, cs * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#2ee66b"; ctx.lineWidth = Math.max(3, cs * 0.16);
  ctx.beginPath(); ctx.arc(ex, ey, cs * 0.42 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#d8ffe2"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, cs * 0.26 * pulse, now * 2, now * 2 + Math.PI * 1.5); ctx.stroke();
  label(ctx, "EXIT →", ex - cs * 1.15, ey + cs * 0.85, "#2ee66b", cs);
}

function label(ctx, text, x, y, color, cs) {
  ctx.font = "bold " + Math.max(11, Math.min(16, cs * 0.62)) + "px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(4,6,18,0.9)";
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function drawCracked(ctx, run, px, py, cs) {
  ctx.strokeStyle = "#f5f0e1"; ctx.lineWidth = 2;
  for (const c of run.state.cracked) {
    const x0 = px(c.x), y0 = py(c.y);
    ctx.beginPath();
    if (c.wall === "n") { ctx.moveTo(x0 + cs * 0.2, y0); ctx.lineTo(x0 + cs * 0.5, y0 + cs * 0.16); ctx.lineTo(x0 + cs * 0.8, y0); }
    if (c.wall === "s") { ctx.moveTo(x0 + cs * 0.2, y0 + cs); ctx.lineTo(x0 + cs * 0.5, y0 + cs * 0.84); ctx.lineTo(x0 + cs * 0.8, y0 + cs); }
    if (c.wall === "w") { ctx.moveTo(x0, y0 + cs * 0.2); ctx.lineTo(x0 + cs * 0.16, y0 + cs * 0.5); ctx.lineTo(x0, y0 + cs * 0.8); }
    if (c.wall === "e") { ctx.moveTo(x0 + cs, y0 + cs * 0.2); ctx.lineTo(x0 + cs * 0.84, y0 + cs * 0.5); ctx.lineTo(x0 + cs, y0 + cs * 0.8); }
    ctx.stroke();
  }
}

function drawPath(ctx, run, px, py, cs) {
  const path = run.state.path;
  if (!path.length) return;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const p of path) {
    ctx.beginPath();
    ctx.arc(px(p.x + 0.5), py(p.y + 0.5), Math.max(2.2, cs * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSentry(ctx, e, px, py, cs, now) {
  const x = px(e.x), y = py(e.y), r = cs * 0.36;
  ctx.fillStyle = "rgba(255,71,87,0.25)";
  ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c81e3a"; ctx.strokeStyle = "#ffb3ba"; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = now * 1.6 + e.phase + i * Math.PI / 4;
    const rr = i % 2 ? r * 0.72 : r;
    const vx = x + Math.cos(a) * rr, vy = y + Math.sin(a) * rr;
    i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1a0508";
  ctx.beginPath(); ctx.arc(x, y, r * 0.17, 0, Math.PI * 2); ctx.fill();
  if (e.alert > 0) label(ctx, "!", x, y - r - 4, "#ff4757", cs);
}

function drawPlayer(ctx, run, px, py, cs, now) {
  const s = run.state, p = s.player;
  const x = px(p.x), y = py(p.y);
  const glow = ctx.createRadialGradient(x, y, 4, x, y, cs * 3.4);
  glow.addColorStop(0, "rgba(255,209,102,0.34)"); glow.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, cs * 3.4, 0, Math.PI * 2); ctx.fill();
  const blink = now < p.hurtUntil && Math.floor(now * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;
  const bob = p.moving ? Math.abs(Math.sin(now * 13)) * cs * 0.07 : 0;
  ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y - bob, cs * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#23306e";
  ctx.beginPath(); ctx.arc(x + p.facing * cs * 0.13, y - bob - cs * 0.05, cs * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + p.facing * cs * 0.02, y - bob + cs * 0.13, cs * 0.06, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand.
  const lx = x + p.facing * cs * 0.42, ly = y - bob + cs * 0.18;
  ctx.fillStyle = "#fff3b0"; ctx.strokeStyle = "#ffb020"; ctx.lineWidth = 2;
  roundRect(ctx, lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.28, 3);
  ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 1;
  label(ctx, "YOU", x, y - cs * 0.62, "#ffffff", cs);
}

function drawSonar(ctx, run, now, px, py, cs) {
  const s = run.state;
  if (now > s.sonarUntil) return;
  const x = px(s.player.x), y = py(s.player.y);
  const age = now - s.sonarPingAt;
  ctx.strokeStyle = "rgba(94,234,212,0.8)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, cs * (1 + age * 7), 0, Math.PI * 2); ctx.stroke();
  const ex = px(s.maze.exit.x + 0.5), ey = py(s.maze.exit.y + 0.5);
  const angle = Math.atan2(ey - y, ex - x);
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = "#5eead4";
  ctx.beginPath(); ctx.moveTo(cs * 1.5, 0); ctx.lineTo(cs * 0.95, -cs * 0.3);
  ctx.lineTo(cs * 0.95, cs * 0.3); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "EXIT THAT WAY", x, y - cs * 1.15, "#5eead4", cs);
}

function drawSidePanel(ctx, run, now) {
  const s = run.state, x = VIEW.panelX, w = VIEW.panelW;
  drawMinimap(ctx, run, x, 62, w, 196);
  ctx.fillStyle = "rgba(10,15,40,0.95)";
  roundRect(ctx, x, 268, w, 198, 12); ctx.fill();
  ctx.strokeStyle = "#46539c"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = "bold 17px Trebuchet MS, sans-serif"; ctx.fillStyle = "#ffffff";
  ctx.fillText("RUN", x + 14, 292);
  ctx.font = "16px Trebuchet MS, sans-serif"; ctx.fillStyle = "#dbe2ff";
  const hearts = "♥".repeat(Math.max(0, run.hearts)) + "♡".repeat(Math.max(0, 3 - run.hearts));
  const rows = [
    "Hearts  " + hearts + "    Par " + formatTime(s.recipe.parSeconds),
    "Key  " + (s.hasKey ? "✓ brass key held" : s.keyTaken ? "✓ gate opened" : "✗ find the KEY"),
    "Gate  " + (s.gateOpen ? "✓ open" : "🔒 locked — key opens it"),
    "Shards  ◆ " + s.shardsFound + " / " + s.maze.shards.length + "   (+90 each)",
    "Sonar Q  ◉ ×" + s.sonar + "    Hammer E  ⚒ ×" + s.hammers,
    "Chalk C marks a dead end · click = pathfind",
  ];
  rows.forEach((row, i) => ctx.fillText(row, x + 14, 314 + i * 21));
  // Stamina bar.
  ctx.fillStyle = "rgba(70,84,160,0.5)"; roundRect(ctx, x + 14, 424, w - 28, 9, 5); ctx.fill();
  ctx.fillStyle = "#5eead4";
  roundRect(ctx, x + 14, 424, (w - 28) * Math.max(0, Math.min(1, s.stamina)), 9, 5); ctx.fill();
  if (now < run.messageUntil || run.mode === "playing") {
    ctx.fillStyle = "#ffe9a8"; ctx.font = "bold 13.5px Trebuchet MS, sans-serif";
    wrapText(ctx, run.message, x + 14, 450, w - 28, 15);
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" "); let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line, x, yy); line = ""; yy += lineH;
    }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawSummary(ctx, run) {
  const m = run.summary;
  ctx.fillStyle = "rgba(4,6,18,0.72)"; ctx.fillRect(0, 0, 1280, 480);
  ctx.fillStyle = "#101842"; roundRect(ctx, 340, 62, 600, 356, 18); ctx.fill();
  ctx.strokeStyle = "#2ee66b"; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#2ee66b"; ctx.font = "bold 38px Trebuchet MS, sans-serif";
  ctx.fillText("✦ FLOOR " + m.floor + " CLEARED ✦", 640, 118);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 19px Trebuchet MS, sans-serif";
  ctx.fillText(m.biome + " — " + m.verdict, 640, 150);
  ctx.font = "21px Trebuchet MS, sans-serif"; ctx.fillStyle = "#dbe2ff";
  const lines = [
    "Time  " + formatTime(m.time) + "   (par " + formatTime(m.par) + ")",
    "Steps  " + m.steps + "      Map explored  " + m.explored + "%",
    "Shards  ◆ " + m.shards + "      Floor score  +" + m.gained,
    "Total score  " + m.score + "      Hearts  " + "♥".repeat(run.hearts),
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 196 + i * 36));
  ctx.fillStyle = "#2ee66b"; roundRect(ctx, 490, 348, 300, 48, 24); ctx.fill();
  ctx.fillStyle = "#06280f"; ctx.font = "bold 21px Trebuchet MS, sans-serif";
  ctx.fillText("▼ NEXT FLOOR (Enter)", 640, 379);
  ctx.textAlign = "left";
}

function drawOverlay(ctx, title, sub) {
  ctx.fillStyle = "rgba(4,6,18,0.72)"; ctx.fillRect(0, 0, 1280, 480);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 44px Trebuchet MS, sans-serif";
  ctx.fillText(title, 640, 228);
  ctx.font = "20px Trebuchet MS, sans-serif"; ctx.fillStyle = "#c7cff5";
  ctx.fillText(sub, 640, 268);
  ctx.textAlign = "left";
}
