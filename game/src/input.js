// Keyboard and mouse: WASD / arrows steer the fox directly, clicking a
// corridor plans a route and auto-walks it, Shift dashes, E or Space fires
// the lantern pulse. Hovering previews the route as a dotted line.
import { BOARD, VIEW } from './config.js';

const KEY_DIRECTIONS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function isMovementKey(code) {
  return Object.prototype.hasOwnProperty.call(KEY_DIRECTIONS, code);
}

export function boardGeometry(level) {
  const cell = Math.min(BOARD.width / level.maze.cols, BOARD.height / level.maze.rows);
  return {
    cell,
    originX: BOARD.x + (BOARD.width - cell * level.maze.cols) / 2,
    originY: BOARD.y + (BOARD.height - cell * level.maze.rows) / 2,
  };
}

export function cellToPixel(geometry, cellX, cellY) {
  return {
    x: geometry.originX + (cellX + 0.5) * geometry.cell,
    y: geometry.originY + (cellY + 0.5) * geometry.cell,
  };
}

export function pixelToCell(geometry, level, pixelX, pixelY) {
  const x = Math.floor((pixelX - geometry.originX) / geometry.cell);
  const y = Math.floor((pixelY - geometry.originY) / geometry.cell);
  if (x < 0 || y < 0 || x >= level.maze.cols || y >= level.maze.rows) return null;
  return { x, y };
}

export function createInput(canvas, handlers) {
  const held = new Set();
  const input = {
    hoverCell: null,
    intent() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = KEY_DIRECTIONS[code];
        if (dir) { x += dir[0]; y += dir[1]; }
      }
      return { x, y };
    },
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRECTIONS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') handlers.onDash();
    else if (event.code === 'KeyE' || event.code === 'Space') handlers.onPulse();
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    input.hoverCell = handlers.cellAtPoint(point.x, point.y);
    handlers.onHover(point.x, point.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    if (event.button === 2) { handlers.onPulse(); return; }
    handlers.onClick(point.x, point.y);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}
