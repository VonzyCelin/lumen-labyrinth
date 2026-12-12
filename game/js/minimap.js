// The map that fills as you go: explored corridors light up cell by cell.
import { keyOf } from "./maze-generator.js";
import { exploredPercent } from "./state.js";

export function drawMinimap(ctx, run, x, y, w, h) {
  const s = run.state, maze = s.maze, biome = s.recipe.biome;
  ctx.save();
  ctx.fillStyle = "rgba(8,12,32,0.92)";
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = biome.accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 17px Trebuchet MS, sans-serif";
  ctx.fillText("MAP — fills as you explore", x + 14, y + 24);
  ctx.fillStyle = biome.accent; ctx.font = "bold 20px Trebuchet MS, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(exploredPercent(run) + "%", x + w - 14, y + 24);
  ctx.textAlign = "left";
  const cw = (w - 24) / maze.cols, ch = (h - 58) / maze.rows;
  const ox = x + 12, oy = y + 36;
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const seen = s.explored.has(keyOf(cx, cy));
    ctx.fillStyle = seen ? biome.wallTop : "rgba(70,84,160,0.20)";
    ctx.fillRect(ox + cx * cw + 0.5, oy + cy * ch + 0.5, cw - 1, ch - 1);
    if (seen && s.chalk.has(keyOf(cx, cy))) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ox + cx * cw + cw / 2 - 1.5, oy + cy * ch + ch / 2 - 1.5, 3, 3);
    }
  }
  const dot = (px, py, color, r) => {
    ctx.beginPath(); ctx.fillStyle = color;
    ctx.arc(ox + (px + 0.5) * cw, oy + (py + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4; ctx.stroke();
  };
  if (!s.keyTaken && s.explored.has(keyOf(maze.keyCell.x, maze.keyCell.y)))
    dot(maze.keyCell.x, maze.keyCell.y, "#ffd166", 4.5);
  dot(maze.exit.x, maze.exit.y, "#2ee66b", 5.5);
  for (const e of s.sentries)
    if (s.explored.has(keyOf(e.cellX, e.cellY))) dot(e.cellX, e.cellY, "#ff4757", 3.6);
  dot(s.player.cellX, s.player.cellY, "#ffffff", 5);
  ctx.fillStyle = "#c7cff5"; ctx.font = "13px Trebuchet MS, sans-serif";
  ctx.fillText("white you · green EXIT · gold key · red sentry", x + 14, y + h - 8);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
