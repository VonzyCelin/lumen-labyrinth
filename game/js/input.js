// Keyboard + mouse input: WASD/arrows, click-to-pathfind, tool hotkeys.
export function attachInput(canvas, handlers) {
  const keys = new Set();
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!keys.has(k)) handlers.onKey(k, e);
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * canvas.width / rect.width;
    const y = (e.clientY - rect.top) * canvas.height / rect.height;
    handlers.onPointer(x, y, e.button);
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  return {
    axis() {
      let dx = 0, dy = 0;
      if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
      if (keys.has("d") || keys.has("arrowright")) dx += 1;
      if (keys.has("w") || keys.has("arrowup")) dy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) dy += 1;
      const len = Math.hypot(dx, dy) || 1;
      return { dx: dx / len, dy: dy / len, active: dx !== 0 || dy !== 0,
               sprint: keys.has("shift") };
    },
  };
}
