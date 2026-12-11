// Maze generation and route-finding. A maze is a grid of cells; each cell
// carries a wall bitmask (N=1, E=2, S=4, W=8). Generation carves a perfect
// maze with a recursive backtracker, then braids it — knocking extra walls
// through so loops exist and a wrong turn is a detour, not a dead stop.
// Features (exit, key, door, oil, thorns) are placed by graph distance so
// every level is solvable and the key always lies on the near side of its door.

import { makeRng, rngInt, shuffle } from './rng.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'west' },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function hasWall(maze, x, y, wallBit) {
  return (maze.walls[cellIndex(maze, x, y)] & wallBit) !== 0;
}

// Neighbours reachable from (x, y) without crossing a wall or a locked door.
// `blocked` is an optional Set of cell indexes treated as impassable.
export function openNeighbours(maze, x, y, blocked = null) {
  const out = [];
  for (const dir of DIRS) {
    if (hasWall(maze, x, y, dir.wall)) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellIndex(maze, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances from a start cell; -1 where unreachable.
export function distanceField(maze, start, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist[cellIndex(maze, cur.x, cur.y)];
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] === -1) {
        dist[i] = d + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

// Shortest cell path from start to goal (inclusive), or null.
export function findPath(maze, start, goal, blocked = null) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [start];
  prev[cellIndex(maze, start.x, start.y)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const i = cellIndex(maze, next.x, next.y);
      if (prev[i] === -2) {
        prev[i] = cellIndex(maze, cur.x, cur.y);
        queue.push(next);
      }
    }
  }
  const goalIndex = cellIndex(maze, goal.x, goal.y);
  if (prev[goalIndex] === -2) return null;
  const path = [];
  for (let i = goalIndex; i !== -1; i = prev[i]) {
    path.push({ x: i % maze.cols, y: Math.floor(i / maze.cols) });
  }
  return path.reverse();
}

function carvePerfectMaze(rng, cols, rows) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[rngInt(rng, options.length)];
    const nx = cur.x + dir.dx;
    const ny = cur.y + dir.dy;
    walls[cur.y * cols + cur.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

// Knock through a share of the remaining interior walls, preferring walls
// beside dead ends so the braid opens loops where they help most.
function braidMaze(rng, maze, braidShare) {
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      for (const dir of [DIRS[1], DIRS[2]]) { // east and south: each wall once
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!inBounds(maze, nx, ny)) continue;
        if (!hasWall(maze, x, y, dir.wall)) continue;
        const degree = (cell) => 4 - [1, 2, 4, 8].filter((b) => maze.walls[cell] & b).length;
        const touchesDeadEnd =
          degree(cellIndex(maze, x, y)) === 1 || degree(cellIndex(maze, nx, ny)) === 1;
        candidates.push({ x, y, nx, ny, dir, weight: touchesDeadEnd ? 3 : 1 });
      }
    }
  }
  shuffle(rng, candidates);
  candidates.sort((a, b) => b.weight - a.weight);
  const toOpen = Math.floor(candidates.length * braidShare);
  for (let i = 0; i < toOpen; i++) {
    const c = candidates[i];
    maze.walls[cellIndex(maze, c.x, c.y)] &= ~c.dir.wall;
    maze.walls[cellIndex(maze, c.nx, c.ny)] &= ~c.dir.opposite;
  }
}

function farthestCell(maze, dist, taken) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      if (taken.has(i) || dist[i] <= bestDist) continue;
      bestDist = dist[i];
      best = { x, y };
    }
  }
  return best;
}

// Scatter pickups and hazards on cells away from the start, off the
// solution path where possible so detours are rewarded and shortcuts bite.
function scatterFeatures(rng, maze, config, solutionSet, taken) {
  const dist = distanceField(maze, maze.start);
  const pool = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = cellIndex(maze, x, y);
      if (taken.has(i) || dist[i] < 4) continue;
      pool.push({ x, y, onSolution: solutionSet.has(i) });
    }
  }
  shuffle(rng, pool);
  const take = (count, preferOffPath) => {
    const sorted = [...pool].sort((a, b) =>
      preferOffPath ? Number(a.onSolution) - Number(b.onSolution) : 0);
    const got = [];
    for (const cell of sorted) {
      if (got.length >= count) break;
      const i = cellIndex(maze, cell.x, cell.y);
      if (taken.has(i)) continue;
      taken.add(i);
      got.push({ x: cell.x, y: cell.y });
    }
    return got;
  };
  maze.oilFlasks = take(config.oilFlasks, true);
  maze.compassCharges = take(config.compassCharges, true);
  maze.thornPatches = take(config.thornPatches, false);
}

// Build one level's maze with all its features placed and guaranteed solvable.
export function generateMaze(config, seed) {
  const rng = makeRng(seed);
  const maze = {
    cols: config.cols,
    rows: config.rows,
    walls: carvePerfectMaze(rng, config.cols, config.rows),
    start: { x: 0, y: config.rows - 1 },
    exit: null,
    door: null,       // { x, y } cell the barred gate stands in, or null
    key: null,        // { x, y } brass key, or null
    oilFlasks: [],
    compassCharges: [],
    thornPatches: [],
  };
  braidMaze(rng, maze, config.braid);

  const taken = new Set([cellIndex(maze, maze.start.x, maze.start.y)]);
  const distFromStart = distanceField(maze, maze.start);
  maze.exit = farthestCell(maze, distFromStart, taken);
  taken.add(cellIndex(maze, maze.exit.x, maze.exit.y));

  const solution = findPath(maze, maze.start, maze.exit);
  const solutionSet = new Set(solution.map((c) => cellIndex(maze, c.x, c.y)));
  maze.solutionLength = solution.length - 1;

  if (config.hasKeyDoor) {
    // The gate stands on the solution route, past the halfway mark; the key
    // hides in the region reachable without passing the gate.
    const doorAt = solution[Math.floor(solution.length * 0.62)];
    maze.door = { x: doorAt.x, y: doorAt.y };
    taken.add(cellIndex(maze, maze.door.x, maze.door.y));
    const blocked = new Set([cellIndex(maze, maze.door.x, maze.door.y)]);
    const nearDist = distanceField(maze, maze.start, blocked);
    // Prefer a key far from the start but not on the solution path itself.
    let bestKey = null;
    let bestScore = -1;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const i = cellIndex(maze, x, y);
        if (taken.has(i) || nearDist[i] < 5) continue;
        const score = nearDist[i] + (solutionSet.has(i) ? 0 : 6) + rng() * 4;
        if (score > bestScore) {
          bestScore = score;
          bestKey = { x, y };
        }
      }
    }
    maze.key = bestKey;
    if (bestKey) taken.add(cellIndex(maze, bestKey.x, bestKey.y));
  }

  scatterFeatures(rng, maze, config, solutionSet, taken);
  return maze;
}

// Wall segments in cell coordinates, for collision: one segment per wall,
// along the cell edge it guards.
export function wallSegments(maze) {
  const segments = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (hasWall(maze, x, y, WALL_N)) segments.push({ x1: x, y1: y, x2: x + 1, y2: y });
      if (hasWall(maze, x, y, WALL_W)) segments.push({ x1: x, y1: y, x2: x, y2: y + 1 });
      if (y === maze.rows - 1 && hasWall(maze, x, y, WALL_S)) {
        segments.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1 });
      }
      if (x === maze.cols - 1 && hasWall(maze, x, y, WALL_E)) {
        segments.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1 });
      }
    }
  }
  return segments;
}
