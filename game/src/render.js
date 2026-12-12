// Rendering: neon prism walls with a soft glow, a golden EXIT portal that
// reads at a glance, the prism fox, patrolling sentinels, and a sidebar
// whose map visibly fills in as the run explores. Everything is drawn with
// canvas paths — no image assets, no fonts to download.
import { BOARD, PANEL, PLAYER, VIEW, formatClock, formatScore } from './config.js';
import { cellKey } from './maze.js';
import { exploredPercent } from './state.js';
import { boardGeometry, cellToPixel } from './input.js';

const FONT = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';

export function buttonRects(run) {
  const buttons = [
    { id: 'pause', label: run.phase === 'paused' ? 'RESUME' : 'PAUSE', x: PANEL.x + 18, y: 648, w: 112, h: 34 },
    { id: 'restart', label: 'RESTART', x: PANEL.x + 142, y: 648, w: 112, h: 34 },
    { id: 'mute', label: 'SOUND', x: PANEL.x + 266, y: 648, w: 118, h: 34 },
  ];
  if (run.phase === 'title') {
    buttons.push({ id: 'play', label: '▶  ENTER THE LABYRINTH', x: 440, y: 512, w: 400, h: 58, hero: true });
  }
  if (run.phase === 'levelclear' || run.phase === 'victory' || run.phase === 'gameover') {
    buttons.push({
      id: 'confirm',
      label: run.phase === 'levelclear' ? '▶  NEXT REALM' : '▶  PLAY AGAIN',
      x: 470, y: 528, w: 340, h: 56, hero: true,
    });
  }
  return buttons;
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill, stroke) {
  rounded(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, colour, size = 13, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function drawSky(ctx, realm, now) {
  const gradient = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
  gradient.addColorStop(0, realm.sky[0]);
  gradient.addColorStop(0.55, realm.sky[1]);
  gradient.addColorStop(1, realm.sky[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons drifting over the vault.
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 46 + ribbon * 44
        + Math.sin(x * 0.006 + now * 0.35 + ribbon * 1.7) * 26
        + Math.sin(x * 0.017 - now * 0.2) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = [realm.wall, realm.accent, realm.trail][ribbon];
    ctx.globalAlpha = 0.13;
    ctx.lineWidth = 30 - ribbon * 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Deterministic starfield so screenshots are stable.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 130; i++) {
    const sx = ((i * 373.7) % VIEW.width);
    const sy = ((i * 211.3) % VIEW.height);
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(now * 1.4 + i * 1.31));
    ctx.globalAlpha = twinkle * 0.7;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 9 === 0 ? 2 : 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, run) {
  const { realm } = run.level;
  label(ctx, '✦ AURORA LABYRINTH', 28, 34, '#ffffff', 34, 'left', 900);
  label(ctx, `THE PRISM VAULT  ·  REALM ${run.levelIndex + 1}/5 — ${realm.name.toUpperCase()}`,
    30, 66, realm.accent, 15, 'left', 800);
  const chips = [
    { title: 'TIME', value: formatClock(run.level.seconds), colour: '#ffffff' },
    { title: 'STEPS', value: String(run.level.steps), colour: '#ffffff' },
    { title: 'SCORE', value: formatScore(run.score), colour: '#ffd23c' },
  ];
  chips.forEach((chip, i) => {
    const x = 760 + i * 164;
    panelBox(ctx, x, 14, 150, 62, 'rgba(4,16,30,0.72)', realm.wall);
    label(ctx, chip.title, x + 75, 30, realm.accent, 12, 'center', 800);
    label(ctx, chip.value, x + 75, 56, chip.colour, 27, 'center', 900);
  });
}

function drawFloorAndTrail(ctx, run, geo) {
  const level = run.level;
  const { realm, maze } = level;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = geo.originX + x * geo.cell;
      const py = geo.originY + y * geo.cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? realm.floorA : realm.floorB;
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      if (level.explored.has(cellKey(x, y))) {
        ctx.fillStyle = 'rgba(255,255,255,0.055)';
        ctx.fillRect(px, py, geo.cell, geo.cell);
      }
    }
  }
  // The route already walked glows behind the fox.
  if (level.visitedTrail.length > 1) {
    ctx.beginPath();
    level.visitedTrail.forEach((cell, i) => {
      const p = cellToPixel(geo, cell.x, cell.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    const p = cellToPixel(geo, Math.floor(level.player.x), Math.floor(level.player.y));
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = realm.trail;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = geo.cell * 0.34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Entrance marker.
  const start = cellToPixel(geo, level.start.x, level.start.y);
  ctx.strokeStyle = realm.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(start.x, start.y, geo.cell * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'START', start.x, start.y + geo.cell * 0.62, realm.accent, 10, 'center', 800);
}

function drawWalls(ctx, run, geo) {
  const level = run.level;
  const { realm } = level;
  const passes = [
    { width: geo.cell * 0.30, colour: 'rgba(0,0,0,0.45)', dy: 4, alpha: 1 },
    { width: geo.cell * 0.26, colour: realm.wall, dy: 0, alpha: 0.32 },
    { width: geo.cell * 0.155, colour: realm.wall, dy: 0, alpha: 1 },
    { width: geo.cell * 0.055, colour: realm.wallCore, dy: -1.5, alpha: 0.95 },
  ];
  ctx.lineCap = 'round';
  for (const pass of passes) {
    ctx.strokeStyle = pass.colour;
    ctx.globalAlpha = pass.alpha;
    ctx.lineWidth = Math.max(2, pass.width);
    ctx.beginPath();
    for (const wall of level.walls) {
      ctx.moveTo(geo.originX + wall.x1 * geo.cell, geo.originY + wall.y1 * geo.cell + pass.dy);
      ctx.lineTo(geo.originX + wall.x2 * geo.cell, geo.originY + wall.y2 * geo.cell + pass.dy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Crystal studs where walls meet.
  ctx.fillStyle = realm.wallCore;
  for (let y = 0; y <= level.maze.rows; y += 2) {
    for (let x = 0; x <= level.maze.cols; x += 2) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(geo.originX + x * geo.cell, geo.originY + y * geo.cell, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawGem(ctx, x, y, size, colour, now, phase) {
  const bob = Math.sin(now * 3 + phase) * size * 0.12;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 14;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.72, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.72, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, x, y, size, now, phase) {
  const bob = Math.sin(now * 2.6 + phase * 2) * size * 0.14;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.5 + Math.sin(now * 2 + phase) * 0.12);
  ctx.shadowColor = '#ffd23c';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = size * 0.30;
  ctx.beginPath();
  ctx.arc(-size * 0.45, 0, size * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size * 0.02, 0);
  ctx.lineTo(size * 1.25, 0);
  ctx.moveTo(size * 0.88, 0);
  ctx.lineTo(size * 0.88, size * 0.52);
  ctx.moveTo(size * 1.22, 0);
  ctx.lineTo(size * 1.22, size * 0.68);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(-size * 0.45, 0, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Halo ring so a key reads from across the board.
  ctx.strokeStyle = 'rgba(255,210,60,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, size * (1.55 + Math.sin(now * 3 + phase) * 0.14), 0, Math.PI * 2);
  ctx.stroke();
}

function drawHeart(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(-size * 1.25, -size * 0.05, -size * 0.62, -size * 1.05, 0, -size * 0.38);
  ctx.bezierCurveTo(size * 0.62, -size * 1.05, size * 1.25, -size * 0.05, 0, size * 0.85);
  ctx.fill();
  ctx.restore();
}

function drawPortalPair(ctx, run, geo, now) {
  const level = run.level;
  level.portals.forEach((portal, i) => {
    const p = cellToPixel(geo, portal.x, portal.y);
    const colour = i === 0 ? '#c95cff' : '#4df3ff';
    ctx.save();
    ctx.translate(p.x, p.y);
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = colour;
      ctx.globalAlpha = 0.85 - ring * 0.22;
      ctx.lineWidth = 3.2 - ring * 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, geo.cell * (0.40 - ring * 0.09), geo.cell * (0.30 - ring * 0.06),
        now * (1.6 + ring * 0.5) * (i === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawExitPortal(ctx, run, geo, now) {
  const level = run.level;
  const p = cellToPixel(geo, level.exit.x, level.exit.y);
  const open = level.keysHeld >= level.realm.keys;
  const pulse = 1 + Math.sin(now * 3.2) * 0.07;
  // Beacon of light so the way out is never lost in the maze.
  const beam = ctx.createLinearGradient(p.x, p.y - geo.cell * 3.4, p.x, p.y);
  beam.addColorStop(0, 'rgba(255,210,60,0)');
  beam.addColorStop(1, open ? 'rgba(255,225,120,0.55)' : 'rgba(255,210,60,0.30)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(p.x - geo.cell * 0.16, p.y);
  ctx.lineTo(p.x, p.y - geo.cell * 3.4);
  ctx.lineTo(p.x + geo.cell * 0.16, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = '#ffd23c';
  ctx.shadowBlur = open ? 34 : 20;
  const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, geo.cell * 0.52);
  swirl.addColorStop(0, '#ffffff');
  swirl.addColorStop(0.45, open ? '#ffe98a' : '#ffd23c');
  swirl.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = swirl;
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.cell * 0.40, geo.cell * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff6d9';
  ctx.lineWidth = 3;
  for (let arc = 0; arc < 3; arc++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, geo.cell * (0.30 - arc * 0.08), geo.cell * (0.42 - arc * 0.10),
      now * 2.2 + arc * 2.1, 0, Math.PI * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  // Sign above the portal.
  const signY = p.y - geo.cell * 0.86;
  panelBox(ctx, p.x - 52, signY - 17, 104, 34, open ? '#ffd23c' : 'rgba(20,14,4,0.88)', '#ffd23c');
  label(ctx, open ? '★ EXIT OPEN' : `🔒 EXIT ${level.keysHeld}/${level.realm.keys}`,
    p.x, signY + 1, open ? '#3a2403' : '#ffd23c', 16, 'center', 900);
}

function drawSentinel(ctx, run, geo, sentinel, now) {
  const level = run.level;
  const x = geo.originX + sentinel.x * geo.cell;
  const y = geo.originY + sentinel.y * geo.cell;
  const size = geo.cell * 0.40;
  const stunned = run.totalSeconds < sentinel.stunnedUntil;
  const bob = Math.sin(now * 4 + sentinel.phase) * 2.4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = level.realm.sentinel;
  ctx.shadowBlur = sentinel.chasing && !stunned ? 24 : 13;
  // Spiky crown body.
  ctx.fillStyle = '#2b0a1e';
  ctx.strokeStyle = level.realm.sentinel;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let spike = 0; spike < 10; spike++) {
    const angle = (spike / 10) * Math.PI * 2 + now * 0.7;
    const radius = spike % 2 === 0 ? size : size * 0.72;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (spike === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // One hungry eye tracking the fox.
  const lookX = Math.max(-1, Math.min(1, level.player.x - sentinel.x)) * size * 0.16;
  const lookY = Math.max(-1, Math.min(1, level.player.y - sentinel.y)) * size * 0.14;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lookX, lookY - size * 0.08, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stunned ? '#8a8aa3' : '#ff2244';
  ctx.beginPath();
  ctx.arc(lookX * 1.5, lookY - size * 0.08, size * (stunned ? 0.12 : 0.18), 0, Math.PI * 2);
  ctx.fill();
  // Jagged grin.
  ctx.strokeStyle = '#ffb3c2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let tooth = 0; tooth < 5; tooth++) {
    const tx = -size * 0.4 + tooth * size * 0.2;
    ctx.lineTo(tx, size * 0.34 + (tooth % 2) * size * 0.16);
  }
  ctx.stroke();
  ctx.restore();
  if (stunned) label(ctx, '✦ ✦ ✦', x, y - size - 12, '#ffe98a', 15, 'center', 900);
  else if (sentinel.chasing) label(ctx, '!', x, y - size - 13, '#ff4d7e', 24, 'center', 900);
}

function drawFox(ctx, run, geo, now) {
  const level = run.level;
  const { player, realm } = level;
  const x = geo.originX + player.x * geo.cell;
  const y = geo.originY + player.y * geo.cell;
  const size = geo.cell * 0.42;
  // Motion trail.
  for (const point of player.trail) {
    const age = level.seconds - point.born;
    ctx.globalAlpha = Math.max(0, 0.34 - age * 0.55);
    ctx.fillStyle = point.dashing ? '#ffd23c' : realm.trail;
    ctx.beginPath();
    ctx.arc(geo.originX + point.x * geo.cell, geo.originY + point.y * geo.cell,
      size * (0.62 - age * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const invulnerable = run.totalSeconds < player.invulnerableUntil;
  if (invulnerable && Math.floor(now * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  const runBob = player.moving ? Math.abs(Math.sin(now * 13)) * size * 0.14 : Math.sin(now * 2.4) * 1.6;
  ctx.save();
  ctx.translate(x, y - runBob);
  ctx.scale(player.facing, 1);
  ctx.shadowColor = realm.accent;
  ctx.shadowBlur = 20;
  // Flame tail.
  const tail = ctx.createLinearGradient(-size * 1.5, 0, -size * 0.3, 0);
  tail.addColorStop(0, realm.wall);
  tail.addColorStop(0.6, realm.accent);
  tail.addColorStop(1, '#ffffff');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, size * 0.28);
  ctx.quadraticCurveTo(-size * 1.65, size * 0.55, -size * 1.45, -size * 0.38);
  ctx.quadraticCurveTo(-size * 0.95, -size * 0.05, -size * 0.5, -size * 0.34);
  ctx.closePath();
  ctx.fill();
  // Body and head.
  ctx.fillStyle = '#fff7ea';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.22, size * 0.78, size * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 0.42, -size * 0.34, size * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Ears with prism tips.
  for (const earX of [size * 0.08, size * 0.66]) {
    ctx.fillStyle = '#fff7ea';
    ctx.beginPath();
    ctx.moveTo(earX - size * 0.24, -size * 0.72);
    ctx.lineTo(earX + size * 0.04, -size * 1.42);
    ctx.lineTo(earX + size * 0.32, -size * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = realm.wall;
    ctx.beginPath();
    ctx.moveTo(earX - size * 0.08, -size * 1.02);
    ctx.lineTo(earX + size * 0.04, -size * 1.42);
    ctx.lineTo(earX + size * 0.18, -size * 0.98);
    ctx.closePath();
    ctx.fill();
  }
  // Muzzle, nose, eye, cheek blaze.
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.ellipse(size * 0.82, -size * 0.18, size * 0.34, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26324a';
  ctx.beginPath();
  ctx.arc(size * 1.08, -size * 0.26, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 0.52, -size * 0.46, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size * 0.56, -size * 0.51, size * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = realm.accent;
  ctx.beginPath();
  ctx.moveTo(size * 0.18, -size * 0.10);
  ctx.lineTo(size * 0.52, size * 0.10);
  ctx.lineTo(size * 0.14, size * 0.24);
  ctx.closePath();
  ctx.fill();
  // Scarf in the realm colour.
  ctx.fillStyle = realm.sentinel;
  rounded(ctx, -size * 0.02, size * 0.02, size * 0.72, size * 0.30, size * 0.14);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.08, size * 0.28);
  ctx.lineTo(-size * 0.34, size * 0.78);
  ctx.lineTo(size * 0.30, size * 0.72);
  ctx.closePath();
  ctx.fill();
  // Legs mid-stride.
  ctx.strokeStyle = '#fff7ea';
  ctx.lineWidth = size * 0.24;
  ctx.lineCap = 'round';
  const stride = player.moving ? Math.sin(now * 13) * size * 0.3 : 0;
  ctx.beginPath();
  ctx.moveTo(-size * 0.38, size * 0.62);
  ctx.lineTo(-size * 0.38 + stride, size * 1.02);
  ctx.moveTo(size * 0.42, size * 0.62);
  ctx.lineTo(size * 0.42 - stride, size * 1.02);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  // Lantern light around the fox.
  const lantern = ctx.createRadialGradient(x, y, 4, x, y, geo.cell * 2.6);
  lantern.addColorStop(0, 'rgba(255,240,190,0.20)');
  lantern.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = lantern;
  ctx.beginPath();
  ctx.arc(x, y, geo.cell * 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawEffects(ctx, run, geo, now) {
  const level = run.level;
  if (level.pulseFx) {
    const age = level.seconds - level.pulseFx.born;
    if (age < 0.85) {
      const x = geo.originX + level.pulseFx.x * geo.cell;
      const y = geo.originY + level.pulseFx.y * geo.cell;
      ctx.strokeStyle = '#ffe98a';
      ctx.globalAlpha = (1 - age / 0.85) * 0.55;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, geo.cell * PLAYER.pulseRadius * (age / 0.85), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for (const particle of level.bursts) {
    const age = level.seconds - particle.born;
    ctx.globalAlpha = Math.max(0, 1 - age / particle.life);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(geo.originX + particle.x * geo.cell, geo.originY + particle.y * geo.cell,
      3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const floater of level.floaters) {
    const age = level.seconds - floater.born;
    const x = geo.originX + floater.x * geo.cell;
    const y = geo.originY + floater.y * geo.cell - age * 44;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.25);
    label(ctx, floater.text, x, y, floater.colour, 19, 'center', 900);
  }
  ctx.globalAlpha = 1;
  void now;
}

function drawHoverRoute(ctx, run, geo, hoverPath) {
  if (!hoverPath || hoverPath.length < 2 || run.phase !== 'playing') return;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 9]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  hoverPath.forEach((cell, i) => {
    const p = cellToPixel(geo, cell.x, cell.y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const target = cellToPixel(geo, hoverPath[hoverPath.length - 1].x, hoverPath[hoverPath.length - 1].y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(target.x, target.y, geo.cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMinimap(ctx, run, x, y, w, h) {
  const level = run.level;
  const { realm, maze } = level;
  panelBox(ctx, x - 8, y - 8, w + 16, h + 16, 'rgba(2,10,20,0.85)', realm.wall);
  const cellW = w / maze.cols;
  const cellH = h / maze.rows;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const explored = level.explored.has(cellKey(cx, cy));
      ctx.fillStyle = explored ? realm.floorA : 'rgba(10,22,40,0.55)';
      ctx.fillRect(x + cx * cellW, y + cy * cellH, cellW + 0.4, cellH + 0.4);
      if (!explored) {
        ctx.fillStyle = 'rgba(140,180,230,0.20)';
        ctx.beginPath();
        ctx.arc(x + (cx + 0.5) * cellW, y + (cy + 0.5) * cellH, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = realm.wall;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (const wall of level.walls) {
    const midX = Math.floor((wall.x1 + wall.x2) / 2);
    const midY = Math.floor((wall.y1 + wall.y2) / 2);
    if (!level.explored.has(cellKey(Math.min(midX, maze.cols - 1), Math.min(midY, maze.rows - 1)))) continue;
    ctx.moveTo(x + wall.x1 * cellW, y + wall.y1 * cellH);
    ctx.lineTo(x + wall.x2 * cellW, y + wall.y2 * cellH);
  }
  ctx.stroke();
  // Walked route on the map.
  ctx.strokeStyle = realm.trail;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  level.visitedTrail.forEach((cell, i) => {
    const px = x + (cell.x + 0.5) * cellW;
    const py = y + (cell.y + 0.5) * cellH;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  for (const key of level.keys) {
    if (key.taken || !level.explored.has(cellKey(key.x, key.y))) continue;
    drawKey(ctx, x + (key.x + 0.5) * cellW, y + (key.y + 0.5) * cellH, 6, 0, key.hue);
  }
  for (const portal of level.portals) {
    if (!level.explored.has(cellKey(portal.x, portal.y))) continue;
    ctx.fillStyle = '#c95cff';
    ctx.beginPath();
    ctx.arc(x + (portal.x + 0.5) * cellW, y + (portal.y + 0.5) * cellH, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Exit always marked gold; player a white ringed dot.
  const exitX = x + (level.exit.x + 0.5) * cellW;
  const exitY = y + (level.exit.y + 0.5) * cellH;
  ctx.fillStyle = '#ffd23c';
  ctx.shadowColor = '#ffd23c';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(exitX, exitY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  label(ctx, 'EXIT', exitX, exitY - 15, '#ffd23c', 11, 'center', 900);
  const playerX = x + level.player.x * cellW;
  const playerY = y + level.player.y * cellH;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = realm.accent;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(playerX, playerY, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function cooldownBar(ctx, x, y, w, fraction, colour, text) {
  rounded(ctx, x, y, w, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fill();
  if (fraction > 0) {
    rounded(ctx, x, y, Math.max(13, w * fraction), 13, 6);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  label(ctx, text, x + w / 2, y + 7, fraction >= 1 ? '#10203a' : '#dbeafe', 10.5, 'center', 900);
}

function drawSidebar(ctx, run, now) {
  const level = run.level;
  const { realm } = level;
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 'rgba(4,16,30,0.78)', realm.wall);
  const innerX = PANEL.x + 20;
  const innerW = PANEL.width - 40;

  label(ctx, '🎯 OBJECTIVE', innerX, PANEL.y + 28, '#ffffff', 19, 'left', 900);
  const open = level.keysHeld >= realm.keys;
  label(ctx, open ? 'EXIT portal is OPEN — run for the gold!' : `Find ${realm.keys} prism keys to unlock the EXIT`,
    innerX, PANEL.y + 56, open ? '#ffd23c' : '#dbeafe', 15.5, 'left', 700);
  for (let i = 0; i < realm.keys; i++) {
    const kx = innerX + 26 + i * 58;
    ctx.globalAlpha = i < level.keysHeld ? 1 : 0.28;
    drawKey(ctx, kx, PANEL.y + 92, 15, now, i);
    ctx.globalAlpha = 1;
    label(ctx, i < level.keysHeld ? 'FOUND' : 'HIDDEN', kx, PANEL.y + 122,
      i < level.keysHeld ? '#ffd23c' : '#8fb4d8', 10, 'center', 800);
  }
  label(ctx, `◆ Gems ${level.gemsHeld}/${realm.gems}`, innerX + 248, PANEL.y + 88, realm.gem, 17, 'left', 900);
  label(ctx, `+50 each`, innerX + 248, PANEL.y + 112, '#8fb4d8', 12, 'left', 700);

  label(ctx, '✦ MAP — FILLS AS YOU EXPLORE', innerX, PANEL.y + 152, '#ffffff', 16.5, 'left', 900);
  label(ctx, `${exploredPercent(level)}%`, PANEL.x + PANEL.width - 20, PANEL.y + 152, realm.accent, 19, 'right', 900);
  drawMinimap(ctx, run, innerX + 8, PANEL.y + 172, innerW - 16, 196);

  const runY = PANEL.y + 396;
  label(ctx, '♥ HEARTS', innerX, runY, '#ffffff', 15, 'left', 900);
  for (let i = 0; i < PLAYER.maxHearts; i++) {
    ctx.globalAlpha = i < run.hearts ? 1 : 0.22;
    drawHeart(ctx, innerX + 118 + i * 34, runY, 12, '#ff5e7e');
    ctx.globalAlpha = 1;
  }
  const parLeft = realm.parSeconds - level.seconds;
  label(ctx, `⏱ ${formatClock(level.seconds)} / par ${formatClock(realm.parSeconds)}`,
    innerX, runY + 34, parLeft >= 0 ? '#dbeafe' : '#ffb03c', 16, 'left', 800);
  label(ctx, parLeft >= 0 ? `bonus +${Math.round(parLeft * 8)}` : 'par bonus gone',
    PANEL.x + PANEL.width - 20, runY + 34, parLeft >= 0 ? '#7dffcb' : '#8fb4d8', 14, 'right', 800);
  label(ctx, `${level.steps} steps counted   ·   ${level.sentinels.length} sentinels on patrol`,
    innerX, runY + 62, '#dbeafe', 15.5, 'left', 700);

  const dashFraction = Math.max(0, Math.min(1,
    1 - (level.player.dashReadyAt - run.totalSeconds) / PLAYER.dashCooldown));
  const pulseFraction = Math.max(0, Math.min(1,
    1 - (level.player.pulseReadyAt - run.totalSeconds) / PLAYER.pulseCooldown));
  cooldownBar(ctx, innerX, runY + 82, 172, dashFraction, '#ffd23c',
    dashFraction >= 1 ? 'SHIFT · DASH READY' : 'DASH…');
  cooldownBar(ctx, innerX + 190, runY + 82, 172, pulseFraction, '#7dffcb',
    pulseFraction >= 1 ? 'E · PULSE READY' : 'PULSE…');

  label(ctx, 'WASD / arrows move · click a corridor to auto-walk', innerX, runY + 122, '#a9c8e8', 13.5, 'left', 600);
  label(ctx, 'Shift dash · E lantern pulse (stuns sentinels)', innerX, runY + 144, '#a9c8e8', 13.5, 'left', 600);
  void now;
}

function drawMessage(ctx, run) {
  if (!run.message || run.totalSeconds > run.messageUntil) return;
  if (run.phase !== 'playing' && run.phase !== 'paused') return;
  ctx.font = `800 17px ${FONT}`;
  const width = Math.min(760, ctx.measureText(run.message).width + 44);
  const x = BOARD.x + (BOARD.width - width) / 2;
  const y = BOARD.y + BOARD.height - 52;
  panelBox(ctx, x, y, width, 40, 'rgba(3,12,24,0.88)', run.level.realm.accent);
  label(ctx, run.message, BOARD.x + BOARD.width / 2, y + 21, '#ffffff', 17, 'center', 800);
}

function drawOverlay(ctx, run, now) {
  const level = run.level;
  const { realm } = level;
  if (run.phase === 'playing') return;
  ctx.fillStyle = run.phase === 'title' ? 'rgba(3,10,22,0.58)' : 'rgba(3,10,22,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const boxX = 300;
  const boxY = run.phase === 'title' ? 128 : 150;
  const boxW = 680;
  const boxH = run.phase === 'title' ? 462 : 438;
  panelBox(ctx, boxX, boxY, boxW, boxH, 'rgba(5,18,34,0.94)', realm.wall);
  const centre = boxX + boxW / 2;

  if (run.phase === 'title') {
    label(ctx, '✦ AURORA LABYRINTH ✦', centre, boxY + 62, '#ffffff', 46, 'center', 900);
    label(ctx, 'THE PRISM VAULT', centre, boxY + 104, realm.accent, 22, 'center', 900);
    label(ctx, 'Five neon realms. Hidden prism keys. Sentinels on patrol.', centre, boxY + 146, '#dbeafe', 18, 'center', 600);
    label(ctx, 'Unlock the golden EXIT portal before the par clock runs dry.', centre, boxY + 174, '#dbeafe', 18, 'center', 600);
    const rows = [
      ['⚿', 'Find every prism key — the EXIT stays chained without them'],
      ['✦', 'Your map fills in as you explore; the gold dot is the way out'],
      ['◎', 'Sentinels hunt nearby — dash past, or stun them with a pulse'],
      ['◉', 'Twin portals fold the vault: violet in, cyan out'],
      ['◆', 'Gems +50 · keys +250 · beat par for a time bonus'],
    ];
    rows.forEach((row, i) => {
      label(ctx, row[0], boxX + 74, boxY + 222 + i * 36, '#ffd23c', 21, 'center', 900);
      label(ctx, row[1], boxX + 104, boxY + 222 + i * 36, '#e8f3ff', 16.5, 'left', 600);
    });
    label(ctx, 'WASD / arrows · click to auto-walk · Shift dash · E pulse · P pause',
      centre, boxY + 414, '#8fb4d8', 14.5, 'center', 700);
  } else if (run.phase === 'paused') {
    label(ctx, '⏸ PAUSED', centre, boxY + 120, '#ffffff', 48, 'center', 900);
    label(ctx, `${realm.name} · ${formatClock(level.seconds)} · ${level.steps} steps · score ${formatScore(run.score)}`,
      centre, boxY + 176, '#dbeafe', 19, 'center', 700);
    label(ctx, 'Press P or RESUME to keep running', centre, boxY + 224, realm.accent, 17, 'center', 700);
  } else {
    const won = run.phase !== 'gameover';
    label(ctx, run.phase === 'victory' ? '👑 PRISM CROWN WON!' : won ? '★ REALM CLEARED!' : '💔 CAUGHT BY THE SENTINELS',
      centre, boxY + 70, won ? '#ffd23c' : '#ff7d9c', 40, 'center', 900);
    label(ctx, run.phase === 'victory'
      ? 'All five realms escaped — the vault is yours, little fox.'
      : won ? `${realm.name} escaped in ${formatClock(level.seconds)}`
        : `The vault keeps its keys… this time. Realm ${run.levelIndex + 1} reached.`,
      centre, boxY + 112, '#dbeafe', 18, 'center', 600);
    const stats = [
      ['SCORE', formatScore(run.score)],
      ['TOTAL TIME', formatClock(run.totalSeconds)],
      ['TOTAL STEPS', String(run.totalSteps)],
      ['GEMS BANKED', String(run.gemsBanked)],
      ['MAP EXPLORED', `${exploredPercent(level)}%`],
      ['HEARTS LEFT', String(Math.max(0, run.hearts))],
    ];
    stats.forEach((stat, i) => {
      const sx = boxX + 90 + (i % 3) * 190;
      const sy = boxY + 178 + Math.floor(i / 3) * 92;
      panelBox(ctx, sx - 78, sy - 36, 156, 76, 'rgba(10,32,56,0.9)', realm.wall);
      label(ctx, stat[0], sx, sy - 14, realm.accent, 12, 'center', 800);
      label(ctx, stat[1], sx, sy + 16, '#ffffff', 27, 'center', 900);
    });
    if (won && level.clearBonus) {
      label(ctx, `Clear bonus +${formatScore(level.clearBonus)} (par bonus +${formatScore(level.parBonus ?? 0)})`,
        centre, boxY + 342, '#7dffcb', 17, 'center', 800);
    }
  }
  void now;
}

function drawButtons(ctx, run, hoverPoint, muted) {
  const { realm } = run.level;
  for (const button of buttonRects(run)) {
    const hovered = hoverPoint
      && hoverPoint.x >= button.x && hoverPoint.x <= button.x + button.w
      && hoverPoint.y >= button.y && hoverPoint.y <= button.y + button.h;
    const fill = button.hero
      ? (hovered ? '#ffe98a' : '#ffd23c')
      : (hovered ? 'rgba(30,70,110,0.95)' : 'rgba(10,32,56,0.9)');
    panelBox(ctx, button.x, button.y, button.w, button.h, fill,
      button.hero ? '#fff6d9' : realm.wall);
    const text = button.id === 'mute' ? (muted ? 'SOUND OFF' : 'SOUND ON') : button.label;
    label(ctx, text, button.x + button.w / 2, button.y + button.h / 2 + 1,
      button.hero ? '#3a2403' : '#e8f3ff', button.hero ? 21 : 14.5, 'center', 900);
  }
}

export function drawGame(ctx, run, view) {
  const level = run.level;
  const { realm } = level;
  const now = view.now;
  drawSky(ctx, realm, now);
  drawHeader(ctx, run);

  ctx.save();
  if (run.shake > 0) {
    ctx.translate(Math.sin(now * 71) * run.shake, Math.cos(now * 83) * run.shake * 0.7);
  }
  panelBox(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12,
    'rgba(3,12,24,0.82)', realm.wall);
  const geo = boardGeometry(level);
  ctx.save();
  rounded(ctx, geo.originX - 4, geo.originY - 4,
    geo.cell * level.maze.cols + 8, geo.cell * level.maze.rows + 8, 12);
  ctx.clip();
  drawFloorAndTrail(ctx, run, geo);
  drawWalls(ctx, run, geo);
  drawPortalPair(ctx, run, geo, now);
  for (const gem of level.gems) {
    if (gem.taken) continue;
    const p = cellToPixel(geo, gem.x, gem.y);
    drawGem(ctx, p.x, p.y, geo.cell * 0.21, realm.gem, now, gem.x * 1.7 + gem.y);
  }
  if (level.heart && !level.heart.taken) {
    const p = cellToPixel(geo, level.heart.x, level.heart.y);
    drawHeart(ctx, p.x, p.y + Math.sin(now * 3) * 2, geo.cell * 0.30, '#ff5e7e');
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    const p = cellToPixel(geo, key.x, key.y);
    drawKey(ctx, p.x, p.y, geo.cell * 0.30, now, key.hue);
  }
  drawExitPortal(ctx, run, geo, now);
  drawHoverRoute(ctx, run, geo, view.hoverPath);
  for (const sentinel of level.sentinels) drawSentinel(ctx, run, geo, sentinel, now);
  drawFox(ctx, run, geo, now);
  drawEffects(ctx, run, geo, now);
  ctx.restore();
  ctx.restore();

  drawSidebar(ctx, run, now);
  drawMessage(ctx, run);
  if (run.totalSeconds < run.flashUntil) {
    ctx.fillStyle = 'rgba(255,40,80,0.20)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawOverlay(ctx, run, now);
  drawButtons(ctx, run, view.hoverPoint, view.muted);
}
