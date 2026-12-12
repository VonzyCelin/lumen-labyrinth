// Sentries patrol real corridors; a wrong turn into one costs a heart.
import { findPath, keyOf } from "./maze-generator.js";

export function makeSentry(spawn, index) {
  return { x: spawn.x + 0.5, y: spawn.y + 0.5, cellX: spawn.x, cellY: spawn.y,
           home: spawn, path: [], wait: index * 0.7, alert: 0, phase: index * 1.7 };
}

export function updateSentries(run, dt, blocked) {
  const s = run.state, maze = s.maze;
  for (const sentry of s.sentries) {
    sentry.alert = Math.max(0, sentry.alert - dt);
    const distToPlayer = Math.hypot(sentry.x - s.player.x, sentry.y - s.player.y);
    if (distToPlayer < 3.2) sentry.alert = 1.2;
    if (sentry.wait > 0) { sentry.wait -= dt; continue; }
    if (!sentry.path.length) {
      const hunting = sentry.alert > 0;
      const target = hunting
        ? { x: s.player.cellX, y: s.player.cellY }
        : { x: Math.floor(Math.random() * maze.cols), y: Math.floor(Math.random() * maze.rows) };
      const path = findPath(maze.cells, maze.cols, maze.rows,
        { x: sentry.cellX, y: sentry.cellY }, target, blocked);
      sentry.path = path.slice(1, hunting ? 7 : 14);
      if (!sentry.path.length) sentry.wait = 0.6;
    }
    const next = sentry.path[0];
    if (!next) continue;
    const tx = next.x + 0.5, ty = next.y + 0.5;
    const dx = tx - sentry.x, dy = ty - sentry.y;
    const dist = Math.hypot(dx, dy);
    const speed = (sentry.alert > 0 ? 2.35 : 1.55) + run.floor * 0.06;
    if (dist < 0.06) {
      sentry.cellX = next.x; sentry.cellY = next.y; sentry.path.shift();
      if (!sentry.path.length) sentry.wait = 0.35;
    } else {
      sentry.x += dx / dist * speed * dt;
      sentry.y += dy / dist * speed * dt;
      sentry.cellX = Math.floor(sentry.x); sentry.cellY = Math.floor(sentry.y);
    }
  }
}

export function sentryTouchesPlayer(run, now) {
  const s = run.state;
  if (now < s.player.hurtUntil) return false;
  return s.sentries.some(e => Math.hypot(e.x - s.player.x, e.y - s.player.y) < 0.52);
}

export function burst(run, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 0.6 + Math.random() * 2.2;
    run.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.7 + Math.random() * 0.5, color, size: 2 + Math.random() * 3 });
  }
}

export function updateParticles(run, dt) {
  for (const p of run.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 1.4 * dt; p.life -= dt;
  }
  run.particles = run.particles.filter(p => p.life > 0);
}
export { keyOf };
