// Maze generation and route-finding: a recursive-backtracker labyrinth with
// a few braided loops knocked through, so a wrong turn costs time and hearts
// but never traps the player in a single dead corridor.
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) { return `${x},${y}`; }
export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}
export function cellAt(maze, x, y) {
  return inBounds(maze, x, y) ? maze.cells[y * maze.cols + x] : null;
}

export function generateMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: cellAt(maze, current.x + dir.dx, current.y + dir.dy) }))
      .filter((option) => option.next && !option.next.seen);
    if (options.length === 0) { stack.pop(); continue; }
    const { dir, next } = rng.pick(options);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  braidLoops(maze, rng, Math.floor(cols * rows * 0.055));
  for (const cell of cells) delete cell.seen;
  return maze;
}

// Knock extra doorways through interior walls: loops give the dash, the
// pulse and the twin portals something to change about the route.
export function braidLoops(maze, rng, count) {
  let knocked = 0;
  let guard = count * 40;
  while (knocked < count && guard-- > 0) {
    const cell = rng.pick(maze.cells);
    const dir = rng.pick(DIRS);
    const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
    if (!next || !cell.walls[dir.wall]) continue;
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    knocked++;
  }
  return knocked;
}

export function isWallBetween(maze, x, y, dirName) {
  const cell = cellAt(maze, x, y);
  const dir = DIRS.find((candidate) => candidate.name === dirName);
  return !cell || !dir || cell.walls[dir.wall];
}

export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  if (!cell) return [];
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const next = cellAt(maze, x + dir.dx, y + dir.dy);
    if (next) result.push({ x: next.x, y: next.y, dir });
  }
  return result;
}

export function distanceMap(maze, startX, startY) {
  const dist = new Map([[cellKey(startX, startY), 0]]);
  const queue = [{ x: startX, y: startY }];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const here = dist.get(cellKey(current.x, current.y));
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellKey(next.x, next.y);
      if (dist.has(key)) continue;
      dist.set(key, here + 1);
      queue.push(next);
    }
  }
  return dist;
}

export function findPath(maze, fromX, fromY, toX, toY, blocked = null) {
  if (fromX === toX && fromY === toY) return [{ x: fromX, y: fromY }];
  const cameFrom = new Map([[cellKey(fromX, fromY), null]]);
  const queue = [{ x: fromX, y: fromY }];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      // Blocked cells (the twin portals, for the player's auto-walk) are
      // never routed through — stepping on one would fold the vault and
      // break the route. The target itself is always allowed.
      if (blocked && blocked.has(key) && !(next.x === toX && next.y === toY)) continue;
      cameFrom.set(key, current);
      if (next.x === toX && next.y === toY) {
        const path = [{ x: toX, y: toY }];
        let step = current;
        while (step) { path.push(step); step = cameFrom.get(cellKey(step.x, step.y)); }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

export function deadEnds(maze) {
  return maze.cells.filter((cell) => {
    const open = DIRS.filter((dir) => !cell.walls[dir.wall]).length;
    return open === 1;
  });
}

export function farthestCell(maze, dist) {
  let best = maze.cells[0];
  let bestDist = -1;
  for (const cell of maze.cells) {
    const d = dist.get(cellKey(cell.x, cell.y)) ?? 0;
    if (d > bestDist) { bestDist = d; best = cell; }
  }
  return { cell: best, distance: bestDist };
}

// Every wall as a line segment in cell coordinates, each shared edge once.
// The renderer strokes these for the neon walls; collision pushes the
// player's circle out of the same segments.
export function wallSegments(maze) {
  const segments = [];
  for (const cell of maze.cells) {
    if (cell.walls.n) segments.push({ x1: cell.x, y1: cell.y, x2: cell.x + 1, y2: cell.y });
    if (cell.walls.w) segments.push({ x1: cell.x, y1: cell.y, x2: cell.x, y2: cell.y + 1 });
    if (cell.x === maze.cols - 1 && cell.walls.e) {
      segments.push({ x1: cell.x + 1, y1: cell.y, x2: cell.x + 1, y2: cell.y + 1 });
    }
    if (cell.y === maze.rows - 1 && cell.walls.s) {
      segments.push({ x1: cell.x, y1: cell.y + 1, x2: cell.x + 1, y2: cell.y + 1 });
    }
  }
  return segments;
}
