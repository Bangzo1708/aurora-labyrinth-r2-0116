// Run state and simulation: the prism fox, its keys and gems, the patrolling
// sentinels, twin portals, dash and lantern pulse. Pure logic, no drawing —
// render.js reads this state, input.js feeds it intentions.
import { PLAYER, SCORE, realmForLevel } from './config.js';
import {
  cellKey, deadEnds, distanceMap, farthestCell, findPath,
  generateMaze, wallSegments,
} from './maze.js';
import { makeRng } from './random.js';

export function createRun(seed) {
  return {
    seed, phase: 'title', levelIndex: 0,
    score: 0, hearts: PLAYER.startHearts,
    totalSeconds: 0, totalSteps: 0, gemsBanked: 0,
    message: '', messageUntil: 0, flashUntil: 0, shake: 0,
    level: null, events: [],
  };
}

export function startLevel(run, levelIndex) {
  const realm = realmForLevel(levelIndex);
  const rng = makeRng(`aurora-${run.seed}-realm-${levelIndex}`);
  const maze = generateMaze(realm.cols, realm.rows, rng);
  const start = { x: 0, y: realm.rows - 1 };
  const dist = distanceMap(maze, start.x, start.y);
  const exitPick = farthestCell(maze, dist);
  const exit = { x: exitPick.cell.x, y: exitPick.cell.y };
  const reserved = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const ends = rng.shuffle(deadEnds(maze))
    .filter((cell) => !reserved.has(cellKey(cell.x, cell.y)))
    .sort((a, b) => (dist.get(cellKey(b.x, b.y)) ?? 0) - (dist.get(cellKey(a.x, a.y)) ?? 0));

  const takeSpread = (pool, count, minGap) => {
    const chosen = [];
    for (const cell of pool) {
      if (chosen.length >= count) break;
      if (reserved.has(cellKey(cell.x, cell.y))) continue;
      if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < minGap)) continue;
      chosen.push(cell);
      reserved.add(cellKey(cell.x, cell.y));
    }
    return chosen;
  };

  const keys = takeSpread(ends, realm.keys, 5)
    .map((cell, i) => ({ x: cell.x, y: cell.y, taken: false, hue: i }));
  // Twin portals live in dead-end alcoves: removing a dead end can never
  // disconnect the maze, so every key and the exit stay reachable on foot
  // and the auto-walk route (which avoids portal cells) always exists.
  let portalCells = takeSpread(ends, 2, Math.floor(realm.cols * 0.55));
  if (portalCells.length < 2) {
    portalCells = takeSpread(rng.shuffle(maze.cells), 2, Math.floor(realm.cols * 0.4));
  }
  const portals = portalCells.map((cell, i) => ({ x: cell.x, y: cell.y, pair: 1 - i }));
  const heartCell = takeSpread(ends, 1, 4)[0];
  const gemPool = rng.shuffle(maze.cells)
    .filter((cell) => (dist.get(cellKey(cell.x, cell.y)) ?? 0) > 3);
  const gems = takeSpread(gemPool, realm.gems, 2)
    .map((cell) => ({ x: cell.x, y: cell.y, taken: false }));
  const sentinelSpawns = takeSpread(
    rng.shuffle(maze.cells).filter((cell) =>
      (dist.get(cellKey(cell.x, cell.y)) ?? 0) > realm.cols * 0.45),
    realm.sentinels, 6,
  );
  const sentinels = sentinelSpawns.map((cell, i) => ({
    x: cell.x + 0.5, y: cell.y + 0.5, homeX: cell.x, homeY: cell.y,
    path: [], pathIndex: 0, repathIn: i * 0.23, stunnedUntil: 0,
    speed: realm.sentinelSpeed * (0.92 + i * 0.07), phase: rng.range(0, 6.28),
  }));

  run.levelIndex = levelIndex;
  run.level = {
    realm, maze, rng, start, exit, keys, gems, portals, sentinels,
    heart: heartCell ? { x: heartCell.x, y: heartCell.y, taken: false } : null,
    walls: wallSegments(maze),
    solution: findPath(maze, start.x, start.y, exit.x, exit.y),
    player: {
      x: start.x + 0.5, y: start.y + 0.5, cellX: start.x, cellY: start.y,
      facing: 1, moving: false, trail: [],
      dashUntil: 0, dashReadyAt: 0, pulseReadyAt: 0, invulnerableUntil: 0,
      portalCooldownUntil: 0,
    },
    explored: new Set(), visitedTrail: [],
    seconds: 0, steps: 0, keysHeld: 0, gemsHeld: 0,
    autoPath: [], autoIndex: 0, autoTarget: null, pulseFx: null, bursts: [], floaters: [],
    finished: false,
  };
  markExplored(run.level);
  run.phase = 'playing';
  say(run, `${realm.name} — find ${realm.keys} prism keys, then reach the EXIT portal`);
  return run.level;
}

export function say(run, text, seconds = 3.4) {
  run.message = text;
  run.messageUntil = run.totalSeconds + seconds;
}

export function markExplored(level) {
  const { player, maze } = level;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= 5.2) level.explored.add(cellKey(x, y));
    }
  }
}

export function exitUnlocked(level) {
  return level.keysHeld >= level.realm.keys;
}

export function exploredPercent(level) {
  return Math.round((level.explored.size / (level.maze.cols * level.maze.rows)) * 100);
}

function pushOutOfWalls(level, body, radius) {
  for (const wall of level.walls) {
    const minX = Math.min(wall.x1, wall.x2) - radius;
    const maxX = Math.max(wall.x1, wall.x2) + radius;
    const minY = Math.min(wall.y1, wall.y2) - radius;
    const maxY = Math.max(wall.y1, wall.y2) + radius;
    if (body.x < minX || body.x > maxX || body.y < minY || body.y > maxY) continue;
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const lengthSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1,
      ((body.x - wall.x1) * dx + (body.y - wall.y1) * dy) / lengthSq));
    const nearX = wall.x1 + t * dx;
    const nearY = wall.y1 + t * dy;
    let pushX = body.x - nearX;
    let pushY = body.y - nearY;
    const dist = Math.hypot(pushX, pushY);
    if (dist >= radius) continue;
    if (dist < 0.0001) { pushX = -dy; pushY = dx; }
    const scale = (radius - Math.max(dist, 0.0001)) / Math.max(dist, 0.0001);
    body.x += pushX * scale;
    body.y += pushY * scale;
  }
  body.x = Math.max(radius, Math.min(level.maze.cols - radius, body.x));
  body.y = Math.max(radius, Math.min(level.maze.rows - radius, body.y));
}

function burst(level, x, y, colour, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + level.rng.range(-0.2, 0.2);
    const speed = level.rng.range(1.2, 3.4);
    level.bursts.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      born: level.seconds, life: level.rng.range(0.35, 0.75), colour,
    });
  }
}

function floater(level, x, y, text, colour) {
  level.floaters.push({ x, y, text, colour, born: level.seconds });
}

export function tryDash(run) {
  const level = run.level;
  if (!level || run.phase !== 'playing') return false;
  if (run.totalSeconds < level.player.dashReadyAt) return false;
  level.player.dashUntil = run.totalSeconds + PLAYER.dashSeconds;
  level.player.dashReadyAt = run.totalSeconds + PLAYER.dashCooldown;
  run.events.push('dash');
  return true;
}

export function tryPulse(run) {
  const level = run.level;
  if (!level || run.phase !== 'playing') return false;
  if (run.totalSeconds < level.player.pulseReadyAt) return false;
  const { player } = level;
  player.pulseReadyAt = run.totalSeconds + PLAYER.pulseCooldown;
  level.pulseFx = { x: player.x, y: player.y, born: level.seconds };
  let stunned = 0;
  for (const sentinel of level.sentinels) {
    if (Math.hypot(sentinel.x - player.x, sentinel.y - player.y) <= PLAYER.pulseRadius) {
      sentinel.stunnedUntil = run.totalSeconds + PLAYER.pulseStunSeconds;
      stunned++;
    }
  }
  for (let y = Math.floor(player.y) - 4; y <= Math.floor(player.y) + 4; y++) {
    for (let x = Math.floor(player.x) - 4; x <= Math.floor(player.x) + 4; x++) {
      if (x >= 0 && y >= 0 && x < level.maze.cols && y < level.maze.rows) {
        level.explored.add(cellKey(x, y));
      }
    }
  }
  say(run, stunned > 0
    ? `Lantern pulse! ${stunned} sentinel${stunned > 1 ? 's' : ''} stunned — run!`
    : 'Lantern pulse reveals the map around you');
  run.events.push('pulse');
  return true;
}

export function planRoute(run, targetX, targetY) {
  const level = run.level;
  if (!level) return [];
  const blocked = new Set(level.portals.map((portal) => cellKey(portal.x, portal.y)));
  const fromX = Math.floor(level.player.x);
  const fromY = Math.floor(level.player.y);
  const avoiding = findPath(level.maze, fromX, fromY, targetX, targetY, blocked);
  // Portals sit in dead ends, so avoiding them should always work; fall
  // back to the raw route rather than ever leaving a click unanswered.
  return avoiding.length > 0
    ? avoiding
    : findPath(level.maze, fromX, fromY, targetX, targetY);
}

export function setAutoPath(run, targetX, targetY) {
  const level = run.level;
  if (!level) return [];
  const path = planRoute(run, targetX, targetY);
  level.autoPath = path;
  level.autoIndex = path.length > 1 ? 1 : 0;
  level.autoTarget = path.length > 1 ? { x: targetX, y: targetY } : null;
  return path;
}

function collectAt(run, cellX, cellY) {
  const level = run.level;
  for (const gem of level.gems) {
    if (!gem.taken && gem.x === cellX && gem.y === cellY) {
      gem.taken = true;
      level.gemsHeld++;
      run.gemsBanked++;
      run.score += SCORE.gem;
      burst(level, cellX + 0.5, cellY + 0.5, level.realm.gem, 12);
      floater(level, cellX + 0.5, cellY + 0.2, `+${SCORE.gem}`, level.realm.gem);
      run.events.push('gem');
    }
  }
  for (const key of level.keys) {
    if (!key.taken && key.x === cellX && key.y === cellY) {
      key.taken = true;
      level.keysHeld++;
      run.score += SCORE.key;
      burst(level, cellX + 0.5, cellY + 0.5, '#ffd23c', 24);
      floater(level, cellX + 0.5, cellY + 0.15, 'PRISM KEY!', '#ffd23c');
      say(run, level.keysHeld >= level.realm.keys
        ? 'All keys found — the EXIT portal is OPEN!'
        : `Prism key ${level.keysHeld}/${level.realm.keys} — keep searching`);
      run.events.push('key');
    }
  }
  if (level.heart && !level.heart.taken
      && level.heart.x === cellX && level.heart.y === cellY) {
    level.heart.taken = true;
    run.hearts = Math.min(PLAYER.maxHearts, run.hearts + 1);
    run.score += SCORE.heart;
    floater(level, cellX + 0.5, cellY + 0.15, '+1 HEART', '#ff7d9c');
    run.events.push('heart');
  }
}

function usePortal(run, cellX, cellY) {
  const level = run.level;
  const { player } = level;
  if (run.totalSeconds < player.portalCooldownUntil) return;
  const portal = level.portals.find((p) => p.x === cellX && p.y === cellY);
  if (!portal) return;
  const twin = level.portals[portal.pair];
  if (!twin) return;
  burst(level, player.x, player.y, '#c95cff', 20);
  player.x = twin.x + 0.5;
  player.y = twin.y + 0.5;
  player.cellX = twin.x;
  player.cellY = twin.y;
  player.portalCooldownUntil = run.totalSeconds + 1.4;
  // The fold breaks any planned route (re-planning would ping-pong between
  // the twins); the player picks a fresh destination from the new side.
  level.autoPath = [];
  level.autoTarget = null;
  run.score += SCORE.portal;
  burst(level, player.x, player.y, '#4df3ff', 20);
  say(run, 'Twin portal! The vault folds — check your map');
  run.events.push('portal');
  markExplored(level);
}

function sentinelHit(run, sentinel) {
  const level = run.level;
  const { player } = level;
  run.hearts--;
  run.score = Math.max(0, run.score - SCORE.sentinelHitPenalty);
  run.flashUntil = run.totalSeconds + 0.45;
  run.shake = 9;
  burst(level, player.x, player.y, '#ff4d7e', 26);
  run.events.push('hit');
  if (run.hearts <= 0) {
    run.phase = 'gameover';
    say(run, 'The sentinels caught the prism fox', 99);
    return;
  }
  player.x = level.start.x + 0.5;
  player.y = level.start.y + 0.5;
  player.cellX = level.start.x;
  player.cellY = level.start.y;
  player.invulnerableUntil = run.totalSeconds + PLAYER.invulnerableSeconds;
  level.autoPath = [];
  sentinel.stunnedUntil = run.totalSeconds + 1.2;
  say(run, `Caught! -${SCORE.sentinelHitPenalty} pts, back to the entrance — ${run.hearts} hearts left`);
  markExplored(level);
}

function reachExit(run) {
  const level = run.level;
  if (level.keysHeld < level.realm.keys) {
    if (run.totalSeconds > (level.lockedHintAt ?? 0)) {
      level.lockedHintAt = run.totalSeconds + 2.5;
      say(run, `EXIT locked — ${level.realm.keys - level.keysHeld} prism key(s) still hidden`);
      run.events.push('locked');
    }
    return;
  }
  const parBonus = Math.max(0,
    Math.round((level.realm.parSeconds - level.seconds) * SCORE.parBonusPerSecond));
  run.score += SCORE.levelClear + parBonus;
  level.clearBonus = SCORE.levelClear + parBonus;
  level.parBonus = parBonus;
  level.finished = true;
  burst(level, level.exit.x + 0.5, level.exit.y + 0.5, '#ffd23c', 60);
  run.phase = run.levelIndex >= 4 ? 'victory' : 'levelclear';
  run.events.push('clear');
}

export function updateRun(run, dt, intent) {
  const level = run.level;
  if (!level || run.phase !== 'playing') return;
  run.totalSeconds += dt;
  level.seconds += dt;
  const { player } = level;

  let moveX = intent.x;
  let moveY = intent.y;
  if (moveX === 0 && moveY === 0 && level.autoPath.length > 0) {
    const target = level.autoPath[level.autoIndex];
    if (target) {
      const dx = target.x + 0.5 - player.x;
      const dy = target.y + 0.5 - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.09) {
        level.autoIndex++;
        if (level.autoIndex >= level.autoPath.length) {
          level.autoPath = [];
          level.autoTarget = null;
        }
      } else { moveX = dx / dist; moveY = dy / dist; }
    }
  } else if (moveX !== 0 || moveY !== 0) {
    level.autoPath = [];
    level.autoTarget = null;
  }
  const magnitude = Math.hypot(moveX, moveY);
  player.moving = magnitude > 0.01;
  if (player.moving) {
    const dashing = run.totalSeconds < player.dashUntil;
    const speed = PLAYER.speed * (dashing ? PLAYER.dashMultiplier : 1);
    player.x += (moveX / magnitude) * speed * dt;
    player.y += (moveY / magnitude) * speed * dt;
    if (Math.abs(moveX) > 0.1) player.facing = Math.sign(moveX);
    pushOutOfWalls(level, player, PLAYER.radius);
    player.trail.push({ x: player.x, y: player.y, born: level.seconds, dashing });
    if (player.trail.length > 42) player.trail.shift();
  }
  player.trail = player.trail.filter((point) => level.seconds - point.born < 0.55);

  const cellX = Math.floor(player.x);
  const cellY = Math.floor(player.y);
  if (cellX !== player.cellX || cellY !== player.cellY) {
    player.cellX = cellX;
    player.cellY = cellY;
    level.steps++;
    run.totalSteps++;
    level.visitedTrail.push({ x: cellX, y: cellY });
    markExplored(level);
    collectAt(run, cellX, cellY);
    usePortal(run, cellX, cellY);
    if (Math.floor(player.x) === level.exit.x && Math.floor(player.y) === level.exit.y) {
      reachExit(run);
      if (run.phase !== 'playing') return;
    }
  }

  for (const sentinel of level.sentinels) {
    if (run.totalSeconds < sentinel.stunnedUntil) continue;
    sentinel.repathIn -= dt;
    const playerCell = { x: Math.floor(player.x), y: Math.floor(player.y) };
    const sentinelCell = { x: Math.floor(sentinel.x), y: Math.floor(sentinel.y) };
    const chaseDist = Math.abs(playerCell.x - sentinelCell.x)
      + Math.abs(playerCell.y - sentinelCell.y);
    if (sentinel.repathIn <= 0 || sentinel.path.length === 0) {
      sentinel.repathIn = 0.85;
      const goal = chaseDist <= 7
        ? playerCell
        : { x: level.rng.int(0, level.maze.cols - 1), y: level.rng.int(0, level.maze.rows - 1) };
      sentinel.path = findPath(level.maze, sentinelCell.x, sentinelCell.y, goal.x, goal.y);
      sentinel.pathIndex = sentinel.path.length > 1 ? 1 : 0;
      sentinel.chasing = chaseDist <= 7;
    }
    const target = sentinel.path[sentinel.pathIndex];
    if (target) {
      const dx = target.x + 0.5 - sentinel.x;
      const dy = target.y + 0.5 - sentinel.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.08) sentinel.pathIndex++;
      else {
        sentinel.x += (dx / dist) * sentinel.speed * dt;
        sentinel.y += (dy / dist) * sentinel.speed * dt;
      }
    }
    if (run.totalSeconds >= player.invulnerableUntil
        && Math.hypot(sentinel.x - player.x, sentinel.y - player.y) < 0.58) {
      sentinelHit(run, sentinel);
      if (run.phase !== 'playing') return;
    }
  }

  level.bursts = level.bursts.filter((p) => level.seconds - p.born < p.life);
  for (const particle of level.bursts) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
  }
  level.floaters = level.floaters.filter((f) => level.seconds - f.born < 1.25);
  if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 26);
}

export function nextLevel(run) {
  startLevel(run, Math.min(run.levelIndex + 1, 4));
}

export function restartRun(run) {
  const fresh = createRun(run.seed);
  Object.assign(run, fresh);
  startLevel(run, 0);
}
