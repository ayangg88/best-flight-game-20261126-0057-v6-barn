// input.js — keyboard + mouse, nothing else. The game polls this object
// once a frame; keys are edge-triggered through the `pressed` set.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    mouseX: 0, mouseY: 0, mouseActive: false,
    get throttleUp() { return keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    get throttleDown() { return keys.has('KeyS') || keys.has('ControlLeft'); },
    get pitchUp() { return keys.has('ArrowUp'); },
    get pitchDown() { return keys.has('ArrowDown'); },
    get rollLeft() { return keys.has('ArrowLeft') || keys.has('KeyA'); },
    get rollRight() { return keys.has('ArrowRight') || keys.has('KeyD'); },
    get spray() { return keys.has('Space'); },
    pressed,
    clearPressed() { pressed.clear(); },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('mouseleave', () => { input.mouseActive = false; });
  return input;
}
