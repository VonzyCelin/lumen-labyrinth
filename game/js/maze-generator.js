// Seeded maze generation: recursive backtracker, braided loops, placed features.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function makeRng(seedText) {
  let a = hashSeed(seedText) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const DIRS = [
  { dx: 0, dy: -1, wall: "n", opposite: "s" },
  { dx: 1, dy: 0, wall: "e", opposite: "w" },
  { dx: 0, dy: 1, wall: "s", opposite: "n" },
  { dx: -1, dy: 0, wall: "w", opposite: "e" },
];
export const keyOf = (x, y) => x + "," + y;

export function generateMaze(recipe, seedText) {
  const rng = makeRng(seedText + ":floor:" + recipe.floor);
  const { cols, rows } = recipe;
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)]; at(0, 0).visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.map(d => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(o => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false; next.walls[d.opposite] = false;
    next.visited = true; stack.push(next);
  }
  // Braid in loops so a wrong turn can be recovered, at a time cost.
  for (let i = 0; i < recipe.loops; i++) {
    const c = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * 4)];
    const n = at(c.x + d.dx, c.y + d.dy);
    if (n) { c.walls[d.wall] = false; n.walls[d.opposite] = false; }
  }
  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const solution = findPath(cells, cols, rows, start, exit, new Set());
  // Gate sits on the solution route; the key hides off that route.
  const gate = solution[Math.floor(solution.length * 0.68)];
  const onSolution = new Set(solution.map(p => keyOf(p.x, p.y)));
  // The key must be reachable without passing the gate, or the floor softlocks.
  const reachable = new Set([keyOf(start.x, start.y)]);
  const frontier = [start];
  while (frontier.length) {
    const cur = frontier.pop();
    for (const n of neighbours(cells, cols, rows, cur, new Set([keyOf(gate.x, gate.y)])))
      if (!reachable.has(keyOf(n.x, n.y))) { reachable.add(keyOf(n.x, n.y)); frontier.push(n); }
  }
  const deadEnds = cells.filter(c =>
    Object.values(c.walls).filter(Boolean).length === 3 &&
    !onSolution.has(keyOf(c.x, c.y)) && reachable.has(keyOf(c.x, c.y)));
  const shuffled = [...cells].sort(() => rng() - 0.5);
  const keyCell = (deadEnds.sort(() => rng() - 0.5)[0]) ||
    shuffled.find(c => !onSolution.has(keyOf(c.x, c.y)) && reachable.has(keyOf(c.x, c.y))) ||
    shuffled.find(c => reachable.has(keyOf(c.x, c.y)));
  const used = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y),
    keyOf(gate.x, gate.y), keyOf(keyCell.x, keyCell.y)]);
  const take = (n, filter) => {
    const out = [];
    for (const c of shuffled) {
      if (out.length >= n) break;
      if (used.has(keyOf(c.x, c.y)) || (filter && !filter(c))) continue;
      used.add(keyOf(c.x, c.y)); out.push({ x: c.x, y: c.y });
    }
    return out;
  };
  const shards = take(recipe.shards);
  const traps = take(recipe.traps, c => Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 5);
  const sentrySpawns = take(recipe.sentries,
    c => Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 8);
  // Cracked walls: removable shortcuts through a standing wall.
  const cracked = [];
  for (const c of shuffled) {
    if (cracked.length >= recipe.crackedWalls) break;
    for (const d of DIRS) {
      const n = at(c.x + d.dx, c.y + d.dy);
      if (n && c.walls[d.wall] && c.x > 0 && c.y > 0) {
        cracked.push({ x: c.x, y: c.y, wall: d.wall, nx: n.x, ny: n.y, opposite: d.opposite });
        break;
      }
    }
  }
  return { cols, rows, cells, start, exit, gate, keyCell: { x: keyCell.x, y: keyCell.y },
           shards, traps, sentrySpawns, cracked, solutionLength: solution.length };
}

export function neighbours(cells, cols, rows, p, blocked) {
  const cell = cells[p.y * cols + p.x];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = p.x + d.dx, ny = p.y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (blocked.has(keyOf(nx, ny))) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

export function findPath(cells, cols, rows, from, to, blocked) {
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const n of neighbours(cells, cols, rows, cur, blocked)) {
      if (!prev.has(keyOf(n.x, n.y))) { prev.set(keyOf(n.x, n.y), cur); queue.push(n); }
    }
  }
  if (!prev.has(keyOf(to.x, to.y))) return [];
  const path = [];
  let cur = to;
  while (cur) { path.unshift(cur); cur = prev.get(keyOf(cur.x, cur.y)); }
  return path;
}
