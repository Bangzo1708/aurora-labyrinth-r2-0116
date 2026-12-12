// Aurora Labyrinth — The Prism Vault. Boot, game loop and wiring between
// input intentions, the simulation in state.js and the canvas in render.js.
import { VIEW } from './config.js';
import { createAudio } from './audio.js';
import { boardGeometry, createInput, pixelToCell } from './input.js';
import { buttonRects, drawGame } from './render.js';
import { seedFromLocation } from './random.js';
import { stageScreenshot } from './shots.js';
import {
  createRun, nextLevel, planRoute, restartRun, setAutoPath, startLevel,
  tryDash, tryPulse, updateRun,
} from './state.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const run = createRun(seedFromLocation(7));
const audio = createAudio();
let hoverPoint = null;
let hoverPath = [];

if (shot) {
  hoverPath = stageScreenshot(run, shot) ?? [];
  if (!run.level) startLevel(run, 0);
} else {
  startLevel(run, 0);
  run.phase = 'title';
}

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function confirm() {
  audio.unlock();
  document.title = 'Aurora Labyrinth — The Prism Vault';
  if (run.phase === 'title') {
    startLevel(run, 0);
    audio.startMusic();
    announce('Realm 1, Aurora Ice. Find 2 prism keys, then reach the exit.');
  } else if (run.phase === 'levelclear') {
    nextLevel(run);
    announce(`Realm ${run.levelIndex + 1}, ${run.level.realm.name}.`);
  } else if (run.phase === 'victory' || run.phase === 'gameover') {
    restartRun(run);
    announce('A new run begins in Aurora Ice.');
  } else if (run.phase === 'paused') {
    run.phase = 'playing';
  }
}

function togglePause() {
  if (run.phase === 'playing') run.phase = 'paused';
  else if (run.phase === 'paused') run.phase = 'playing';
}

const input = createInput(canvas, {
  onDash() { audio.unlock(); tryDash(run); },
  onPulse() { audio.unlock(); tryPulse(run); },
  onPause() { togglePause(); },
  onRestart() { restartRun(run); announce('Run restarted.'); },
  onMute() { announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.'); },
  onConfirm() { confirm(); },
  cellAtPoint(x, y) {
    if (!run.level) return null;
    return pixelToCell(boardGeometry(run.level), run.level, x, y);
  },
  onHover(x, y) {
    hoverPoint = { x, y };
    if (shot || run.phase !== 'playing') return;
    const cell = pixelToCell(boardGeometry(run.level), run.level, x, y);
    hoverPath = cell ? planRoute(run, cell.x, cell.y) : [];
  },
  onClick(x, y) {
    audio.unlock();
    for (const button of buttonRects(run)) {
      if (x < button.x || x > button.x + button.w
          || y < button.y || y > button.y + button.h) continue;
      if (button.id === 'pause') togglePause();
      else if (button.id === 'restart') restartRun(run);
      else if (button.id === 'mute') audio.toggleMute();
      else confirm();
      return;
    }
    if (run.phase === 'title') { confirm(); return; }
    if (run.phase !== 'playing') return;
    const cell = pixelToCell(boardGeometry(run.level), run.level, x, y);
    if (cell) {
      const path = setAutoPath(run, cell.x, cell.y);
      hoverPath = path;
      if (path.length > 1) announce(`Route planned: ${path.length - 1} steps.`);
    }
  },
});

let lastTimestamp = performance.now();
let announcedPhase = run.phase;
function frame(timestamp) {
  const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;
  if (!shot) {
    updateRun(run, dt, input.intent());
    for (const event of run.events.splice(0)) audio.play(event);
    if (run.phase !== announcedPhase) {
      announcedPhase = run.phase;
      if (run.phase === 'levelclear') announce('Realm cleared! Press Enter for the next realm.');
      if (run.phase === 'victory') announce('Prism Crown won! All five realms escaped.');
      if (run.phase === 'gameover') announce('Caught by the sentinels. Press Enter to play again.');
    }
  }
  drawGame(ctx, run, {
    now: shot ? 12.34 : timestamp / 1000,
    hoverPoint,
    hoverPath,
    muted: audio.muted,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for smoke tests and curious players in the console.
window.__auroraLabyrinth = { run, startLevel, restartRun, confirm };
