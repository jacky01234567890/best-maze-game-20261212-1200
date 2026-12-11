// Keyboard and mouse. Held keys give a walk direction; a click on the board
// asks the game to stroll there along the corridors (the pathfinding lives
// in main.js). One-shot keys — compass, thread, restart, mute — are handed
// to callbacks so this file knows nothing about game rules.

const KEY_DIRECTIONS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas, handlers) {
  const held = new Set();

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRECTIONS[event.code]) {
      held.add(event.code);
      handlers.onWalkKey();
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space') { handlers.onCompass(); event.preventDefault(); }
    else if (event.code === 'KeyT') handlers.onThreadToggle();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMuteToggle();
    else if (event.code === 'Enter') handlers.onConfirm();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onBoardClick(px, py);
  });

  return {
    // Current walk direction from held keys, normalised; [0, 0] when idle.
    direction() {
      let dx = 0;
      let dy = 0;
      for (const code of held) {
        const [kx, ky] = KEY_DIRECTIONS[code];
        dx += kx;
        dy += ky;
      }
      const len = Math.hypot(dx, dy);
      return len === 0 ? [0, 0] : [dx / len, dy / len];
    },
    anyHeld() {
      return held.size > 0;
    },
  };
}
