// Keyboard + pointer steering. Pointer position steers toward that point on screen;
// holding the pointer (or Shift / Space) boosts. Touch drag steers the same way.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const input = {
    steerX: 0, steerY: 0, boost: false, brake: false,
    pointer: null, // {nx, ny, down} normalised -1..1 from screen centre
    poll() {
      let x = 0, y = 0;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1;
      if (keys.has('arrowright') || keys.has('d')) x += 1;
      if (keys.has('arrowup') || keys.has('w')) y += 1;
      if (keys.has('arrowdown') || keys.has('s')) y -= 1;
      if (x === 0 && y === 0 && this.pointer) {
        x = Math.max(-1, Math.min(1, this.pointer.nx * 1.6));
        y = Math.max(-1, Math.min(1, -this.pointer.ny * 1.6));
        if (Math.abs(x) < 0.08) x = 0;
        if (Math.abs(y) < 0.08) y = 0;
      }
      this.steerX = x; this.steerY = y;
      this.boost = keys.has('shift') || keys.has(' ') || !!(this.pointer && this.pointer.down);
      this.brake = keys.has('control') || keys.has('c') || keys.has('b');
      return this;
    },
  };

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) onAction(k);
    keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); input.pointer = null; });

  const setPointer = (e, down) => {
    const r = canvas.getBoundingClientRect();
    input.pointer = {
      nx: ((e.clientX - r.left) / r.width) * 2 - 1,
      ny: ((e.clientY - r.top) / r.height) * 2 - 1,
      down,
    };
  };
  canvas.addEventListener('pointermove', (e) => setPointer(e, !!(input.pointer && input.pointer.down)));
  canvas.addEventListener('pointerdown', (e) => { setPointer(e, true); onAction('pointerdown'); });
  addEventListener('pointerup', () => { if (input.pointer) input.pointer.down = false; });
  canvas.addEventListener('pointerleave', () => { input.pointer = null; });
  return input;
}
