// Lantern Cartographer — game flow. You are the cartographer: walk six
// hedge gardens by lantern light, ink the chart as you go, and reach the
// golden gate before the oil runs out. Wrong turns cost light; oil flasks,
// a brass key, compass pulses and your golden thread change the route.
//
// Controls: WASD / arrows walk, click a corridor to stroll there, Space
// spends a compass pulse, T toggles the thread, R restarts the garden,
// M mutes. Screenshots are staged with ?shot=cover|title|deep|complete.

import { generateMaze, findPath, wallSegments, cellIndex } from './maze-gen.js';
import { LEVELS, levelSeed } from './levels.js';
import { drawScene, CELL } from './render.js';
import { drawMinimap } from './minimap.js';
import {
  updateHud, showMessage, hideScreen, showTitleScreen,
  showLevelComplete, showLanternDied, starsForTime,
} from './hud.js';
import { createInput } from './input.js';
import * as sound from './audio.js';

const VIEW = { w: 940, h: 720 };
const PLAYER_RADIUS = 0.3;
const WALK_SPEED = 3.6; // cells per second
const OIL_PER_FLASK = 28;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const runSeed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);

const state = {
  mode: 'title', // title | playing | complete | died
  levelIndex: 0,
  levelCount: LEVELS.length,
  level: LEVELS[0],
  maze: null,
  segments: [],
  player: { x: 0.5, y: 0.5, vx: 0, vy: 0, facingX: 1, bobPhase: 0, moving: false },
  camera: { x: 0, y: 0 },
  explored: new Uint8Array(0),
  thread: [],
  threadOn: true,
  taken: new Set(),
  spentThorns: new Set(),
  keyTaken: false,
  keys: 0,
  doorOpenT: 0,
  compassCharges: 0,
  pulse: null,
  compassArrowUntil: -1,
  exitRevealed: false,
  oil: 0,
  oilMax: 1,
  elapsed: 0,
  steps: 0,
  chartedShare: 0,
  particles: [],
  shake: 0,
  walkPath: null,
  lowOilWarned: false,
  lockedRattleAt: -9,
  stepDistance: 0,
  lastCell: null,
};

let clock = 0; // seconds since load; frozen in shot mode
let lastFrame = performance.now();

function startLevel(index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.maze = generateMaze(state.level, levelSeed(index, runSeed));
  state.segments = wallSegments(state.maze);
  state.explored = new Uint8Array(state.maze.cols * state.maze.rows);
  state.thread = [];
  state.taken = new Set();
  state.spentThorns = new Set();
  state.keyTaken = false;
  state.keys = 0;
  state.doorOpenT = 0;
  state.compassCharges = 1;
  state.pulse = null;
  state.compassArrowUntil = -1;
  state.exitRevealed = false;
  state.oilMax = state.level.oilSeconds;
  state.oil = state.level.oilSeconds;
  state.elapsed = 0;
  state.steps = 0;
  state.particles = [];
  state.shake = 0;
  state.walkPath = null;
  state.lowOilWarned = false;
  const start = state.maze.start;
  state.player.x = start.x + 0.5;
  state.player.y = start.y + 0.5;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facingX = 1;
  state.lastCell = { x: start.x, y: start.y };
  markExplored();
  snapCamera();
  updateChartedShare();
  updateHud(state);
}

function updateChartedShare() {
  let count = 0;
  for (const v of state.explored) count += v;
  state.chartedShare = Math.round((count / state.explored.length) * 100);
}

// The lantern inks every cell its light reaches.
function markExplored() {
  const { maze, player } = state;
  const radius = 2.7;
  const x0 = Math.max(0, Math.floor(player.x - radius));
  const x1 = Math.min(maze.cols - 1, Math.ceil(player.x + radius));
  const y0 = Math.max(0, Math.floor(player.y - radius));
  const y1 = Math.min(maze.rows - 1, Math.ceil(player.y + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) <= radius) {
        state.explored[cellIndex(maze, x, y)] = 1;
      }
    }
  }
}

function cameraTarget() {
  const viewCellsX = VIEW.w / CELL;
  const viewCellsY = VIEW.h / CELL;
  const clampAxis = (centre, viewCells, mazeCells) => {
    if (mazeCells <= viewCells) return (mazeCells - viewCells) / 2;
    return Math.max(-0.4, Math.min(mazeCells - viewCells + 0.4, centre - viewCells / 2));
  };
  return {
    x: clampAxis(state.player.x, viewCellsX, state.maze.cols),
    y: clampAxis(state.player.y, viewCellsY, state.maze.rows),
  };
}

function snapCamera() {
  const target = cameraTarget();
  state.camera.x = target.x;
  state.camera.y = target.y;
}

function easeCamera(dt) {
  const target = cameraTarget();
  const k = 1 - Math.exp(-dt * 5.2);
  state.camera.x += (target.x - state.camera.x) * k;
  state.camera.y += (target.y - state.camera.y) * k;
}

// Circle-versus-segment push-out: hedges are fat, so the cartographer
// slides along them instead of sticking.
function resolveCollisions() {
  const p = state.player;
  for (let pass = 0; pass < 2; pass++) {
    for (const seg of state.segments) {
      if (Math.abs(seg.x1 - p.x) > 1.6 && Math.abs(seg.x2 - p.x) > 1.6) continue;
      if (Math.abs(seg.y1 - p.y) > 1.6 && Math.abs(seg.y2 - p.y) > 1.6) continue;
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq === 0 ? 0 : ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const nearX = seg.x1 + dx * t;
      const nearY = seg.y1 + dy * t;
      const pushX = p.x - nearX;
      const pushY = p.y - nearY;
      const dist = Math.hypot(pushX, pushY);
      const minDist = PLAYER_RADIUS + 0.17; // half the hedge's thickness
      if (dist > 0.0001 && dist < minDist) {
        p.x = nearX + (pushX / dist) * minDist;
        p.y = nearY + (pushY / dist) * minDist;
        const intoWall = (p.vx * pushX + p.vy * pushY) / dist;
        if (intoWall < -1.4 && state.mode === 'playing') sound.playBump();
        if (intoWall < 0) {
          p.vx -= (intoWall * pushX) / dist;
          p.vy -= (intoWall * pushY) / dist;
        }
      }
    }
    // a shut barred gate fills its cell
    const door = state.maze.door;
    if (door && state.doorOpenT < 0.6) {
      const nx = Math.max(door.x + 0.06, Math.min(door.x + 0.94, p.x));
      const ny = Math.max(door.y + 0.06, Math.min(door.y + 0.94, p.y));
      const pushX = p.x - nx;
      const pushY = p.y - ny;
      const dist = Math.hypot(pushX, pushY);
      if (dist > 0.0001 && dist < PLAYER_RADIUS) {
        p.x = nx + (pushX / dist) * PLAYER_RADIUS;
        p.y = ny + (pushY / dist) * PLAYER_RADIUS;
      } else if (dist <= 0.0001) {
        p.y = door.y + 0.94 + PLAYER_RADIUS;
      }
    }
  }
}

function spawnBurst(x, y, colour, count = 14, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.7,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.3,
      size: 2 + Math.random() * 2.6,
      colour,
      glow: true,
    });
  }
}

function spawnFireflies(dt) {
  if (Math.random() < dt * 2.2 && state.particles.length < 90) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.6 + Math.random() * 3.4;
    state.particles.push({
      x: state.player.x + Math.cos(angle) * r,
      y: state.player.y + Math.sin(angle) * r,
      vx: (Math.random() - 0.5) * 0.24,
      vy: (Math.random() - 0.5) * 0.24 - 0.05,
      life: 3.4,
      maxLife: 3.4,
      size: 1.7,
      colour: '#ffe9a8',
      glow: true,
      firefly: true,
    });
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (!particle.firefly) particle.vy += 2.1 * dt; // sparks settle
    else {
      particle.vx += (Math.random() - 0.5) * dt * 0.7;
      particle.vy += (Math.random() - 0.5) * dt * 0.7;
    }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function nearCell(cell, radius = 0.48) {
  return Math.hypot(state.player.x - (cell.x + 0.5), state.player.y - (cell.y + 0.5)) < radius;
}

function checkPickupsAndHazards() {
  const { maze } = state;
  maze.oilFlasks.forEach((cell, i) => {
    if (!state.taken.has(`oil:${i}`) && nearCell(cell)) {
      state.taken.add(`oil:${i}`);
      state.oil = Math.min(state.oilMax, state.oil + OIL_PER_FLASK);
      sound.playOilPickup();
      spawnBurst(cell.x + 0.5, cell.y + 0.5, '#ffd76a');
      showMessage(`Oil flask — lantern refilled +${OIL_PER_FLASK}s.`);
    }
  });
  maze.compassCharges.forEach((cell, i) => {
    if (!state.taken.has(`compass:${i}`) && nearCell(cell)) {
      state.taken.add(`compass:${i}`);
      state.compassCharges += 1;
      sound.playCompassPickup();
      spawnBurst(cell.x + 0.5, cell.y + 0.5, '#9fd8c9');
      showMessage('Compass charge pocketed. Space to pulse.');
    }
  });
  if (maze.key && !state.keyTaken && nearCell(maze.key)) {
    state.keyTaken = true;
    state.keys += 1;
    sound.playKeyPickup();
    spawnBurst(maze.key.x + 0.5, maze.key.y + 0.5, '#ffe29a', 18);
    showMessage('Brass key! The barred gate will open for you.');
  }
  for (const cell of maze.thornPatches) {
    const index = cellIndex(maze, cell.x, cell.y);
    if (!state.spentThorns.has(index) && nearCell(cell, 0.42)) {
      state.spentThorns.add(index);
      state.oil = Math.max(0, state.oil - 7);
      state.shake = 0.8;
      sound.playThornSting();
      spawnBurst(cell.x + 0.5, cell.y + 0.5, '#e86a5a', 12, 1.2);
      showMessage('Thorns! The lantern sputters — 7s of oil lost.');
    }
  }
  // the barred gate
  if (maze.door && state.doorOpenT < 1 && nearCell(maze.door, 1.18)) {
    if (state.keys > 0 && state.doorOpenT === 0) {
      state.keys -= 1;
      state.doorOpenT = 0.001; // begins to swing; eased in update
      sound.playGateOpen();
      showMessage('The brass key turns. The gate swings wide.');
    } else if (state.keys === 0 && state.doorOpenT === 0 && clock - state.lockedRattleAt > 2.4) {
      state.lockedRattleAt = clock;
      sound.playGateLocked();
      showMessage('Barred shut. A brass key sleeps somewhere near-side.');
    }
  }
  if (nearCell(maze.exit, 0.44)) completeLevel();
}

function completeLevel() {
  state.mode = 'complete';
  state.walkPath = null;
  sound.playLevelComplete();
  spawnBurst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#ffe29a', 42, 2.6);
  updateChartedShare();
  const stars = starsForTime(state.elapsed, state.level.parSeconds);
  showLevelComplete(state, stars, () => {
    sound.ensureAudio();
    sound.playUiClick();
    if (state.levelIndex + 1 >= state.levelCount) {
      startLevel(0);
    } else {
      startLevel(state.levelIndex + 1);
    }
    beginPlay();
  });
}

function lanternDied() {
  state.mode = 'died';
  state.walkPath = null;
  sound.playLanternDies();
  updateChartedShare();
  showLanternDied(state, () => {
    sound.ensureAudio();
    sound.playUiClick();
    startLevel(state.levelIndex);
    beginPlay();
  });
}

function beginPlay() {
  state.mode = 'playing';
  hideScreen();
  showMessage(state.level.intro);
  updateHud(state);
}

function fireCompassPulse() {
  if (state.mode !== 'playing') return;
  if (state.compassCharges <= 0) {
    showMessage('No compass charges left — find a teal token.');
    return;
  }
  state.compassCharges -= 1;
  state.pulse = { startedAt: clock };
  state.compassArrowUntil = clock + 3.6;
  state.exitRevealed = true;
  sound.playCompassPulse();
  showMessage('The compass needle swings toward the golden gate.');
  updateHud(state);
}

// Click-to-walk: chart a corridor route and stroll it, waypoint by waypoint.
function walkToCell(cellX, cellY) {
  if (state.mode !== 'playing') return;
  const { maze } = state;
  if (cellX < 0 || cellY < 0 || cellX >= maze.cols || cellY >= maze.rows) return;
  const blocked = new Set();
  if (maze.door && state.doorOpenT < 0.6) blocked.add(cellIndex(maze, maze.door.x, maze.door.y));
  const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  const path = findPath(maze, from, { x: cellX, y: cellY }, blocked);
  if (!path || path.length < 2) {
    if (maze.door && cellX === maze.door.x && cellY === maze.door.y) {
      showMessage('Barred shut. A brass key sleeps somewhere near-side.');
    }
    return;
  }
  state.walkPath = path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
}

function steerAlongPath(dt) {
  const p = state.player;
  while (state.walkPath && state.walkPath.length > 0) {
    const target = state.walkPath[0];
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    if (Math.hypot(dx, dy) < 0.14) {
      state.walkPath.shift();
      continue;
    }
    const len = Math.hypot(dx, dy);
    return [dx / len, dy / len];
  }
  state.walkPath = null;
  return null;
}

function updatePlayer(dt) {
  const p = state.player;
  let [dx, dy] = input.direction();
  if (dx === 0 && dy === 0 && state.walkPath) {
    const steer = steerAlongPath(dt);
    if (steer) [dx, dy] = steer;
  }
  const accel = 20;
  p.vx += (dx * WALK_SPEED - p.vx) * Math.min(1, dt * (dx !== 0 || dy !== 0 ? 9 : 12));
  p.vy += (dy * WALK_SPEED - p.vy) * Math.min(1, dt * (dx !== 0 || dy !== 0 ? 9 : 12));
  void accel;
  const beforeX = p.x;
  const beforeY = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  resolveCollisions();
  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  p.moving = moved > dt * 0.35;
  if (p.moving) {
    p.bobPhase += moved * 5.4;
    if (Math.abs(p.vx) > 0.4) p.facingX = Math.sign(p.vx);
    state.stepDistance += moved;
    if (state.stepDistance > 0.58) {
      state.stepDistance = 0;
      sound.playFootstep();
    }
    // golden thread: a dotted memory of the route
    const last = state.thread[state.thread.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.34) {
      state.thread.push({ x: p.x, y: p.y });
      if (state.thread.length > 1400) state.thread.shift();
    }
  }
  const cellNow = { x: Math.floor(p.x), y: Math.floor(p.y) };
  if (cellNow.x !== state.lastCell.x || cellNow.y !== state.lastCell.y) {
    state.steps += 1;
    state.lastCell = cellNow;
  }
  markExplored();
}

function update(dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
  if (state.maze.door && state.doorOpenT > 0 && state.doorOpenT < 1) {
    state.doorOpenT = Math.min(1, state.doorOpenT + dt * 1.5);
  }
  updateParticles(dt);
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  state.oil -= dt;
  if (state.oil <= 20 && !state.lowOilWarned) {
    state.lowOilWarned = true;
    sound.playLowOilWarning();
    showMessage('The lantern gutters — oil is running low!');
  }
  if (state.oil <= 0) {
    state.oil = 0;
    updateHud(state);
    lanternDied();
    return;
  }
  updatePlayer(dt);
  checkPickupsAndHazards();
  spawnFireflies(dt);
  easeCamera(dt);
  updateChartedShare();
  updateHud(state);
}

const input = createInput(canvas, {
  onWalkKey() {
    sound.ensureAudio();
    state.walkPath = null;
  },
  onCompass() {
    sound.ensureAudio();
    fireCompassPulse();
  },
  onThreadToggle() {
    state.threadOn = !state.threadOn;
    showMessage(state.threadOn ? 'Golden thread unspooled.' : 'Thread wound away.');
    updateHud(state);
  },
  onRestart() {
    if (state.mode === 'playing' || state.mode === 'died') {
      startLevel(state.levelIndex);
      beginPlay();
    }
  },
  onMuteToggle() {
    sound.ensureAudio();
    const muted = sound.setMuted(!sound.isMuted());
    document.getElementById('mute-btn').classList.toggle('off', muted);
    showMessage(muted ? 'Sound off.' : 'Sound on.');
  },
  onConfirm() {
    const button = document.querySelector('#screen .big-btn');
    if (button) button.click();
  },
  onBoardClick(px, py) {
    sound.ensureAudio();
    const cellX = Math.floor(state.camera.x + px / CELL);
    const cellY = Math.floor(state.camera.y + py / CELL);
    walkToCell(cellX, cellY);
  },
});

document.getElementById('mute-btn').addEventListener('click', () => {
  sound.ensureAudio();
  const muted = sound.setMuted(!sound.isMuted());
  document.getElementById('mute-btn').classList.toggle('off', muted);
});

// ---- screenshot staging -------------------------------------------------
// ?shot=cover|title|deep|complete&seed=N deals a fixed garden and walks a
// believable route through it, so screenshots are real renders of the game
// in a mid-run state: chart half-inked, thread down, clock running.

function simulateWalk(pathCells) {
  const points = pathCells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
  for (const point of points) {
    state.player.x = point.x;
    state.player.y = point.y;
    markExplored();
  }
  // thread along the walked route, densified like real play
  state.thread = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let t = 0; t < 1; t += 0.34) {
      state.thread.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  state.thread.push(points[points.length - 1]);
  const last = points[points.length - 1];
  const prev = points[points.length - 2] || last;
  state.player.x = last.x;
  state.player.y = last.y;
  state.player.facingX = Math.sign(last.x - prev.x) || 1;
  state.player.moving = true;
  state.player.bobPhase = 2.2;
  state.steps = pathCells.length + 9; // a couple of wrong turns, honestly counted
  state.lastCell = { x: Math.floor(last.x), y: Math.floor(last.y) };
  snapCamera();
  updateChartedShare();
}

function solutionPath() {
  const blocked = new Set();
  if (state.maze.door) blocked.add(cellIndex(state.maze, state.maze.door.x, state.maze.door.y));
  // route via the key when the gate bars the direct way
  if (state.maze.key && state.maze.door) {
    const toKey = findPath(state.maze, state.maze.start, state.maze.key, blocked);
    const keyToDoor = findPath(state.maze, state.maze.key,
      { x: state.maze.door.x, y: state.maze.door.y });
    const doorToExit = findPath(state.maze,
      { x: state.maze.door.x, y: state.maze.door.y }, state.maze.exit);
    if (toKey && keyToDoor && doorToExit) {
      return [...toKey, ...keyToDoor.slice(1), ...doorToExit.slice(1)];
    }
  }
  return findPath(state.maze, state.maze.start, state.maze.exit);
}

function stageShot(name) {
  clock = 12.34; // a frozen, flattering phase for lantern flicker
  if (name === 'title') {
    startLevel(0);
    const path = solutionPath();
    simulateWalk(path.slice(0, Math.floor(path.length * 0.55)));
    state.elapsed = 0;
    state.steps = 0;
    state.oil = state.oilMax;
    state.mode = 'title';
    showTitleScreen(() => {});
  } else if (name === 'deep') {
    startLevel(3);
    const path = solutionPath();
    const doorAt = path.findIndex((c) => c.x === state.maze.door.x && c.y === state.maze.door.y);
    simulateWalk(path.slice(0, Math.max(2, doorAt - 1)));
    state.keyTaken = true;
    state.keys = 1;
    state.elapsed = 107;
    state.oil = state.oilMax * 0.56;
    state.compassCharges = 1;
    state.pulse = { startedAt: clock - 0.5 };
    state.compassArrowUntil = clock + 3;
    state.exitRevealed = true;
    state.mode = 'playing';
    hideScreen();
    showMessage('Brass key in hand — the gate is just ahead.', true);
  } else if (name === 'complete') {
    startLevel(2);
    const path = solutionPath();
    simulateWalk(path);
    state.keyTaken = true;
    state.doorOpenT = 1;
    state.elapsed = 74;
    state.oil = state.oilMax * 0.44;
    state.mode = 'complete';
    updateChartedShare();
    showLevelComplete(state, starsForTime(state.elapsed, state.level.parSeconds), () => {});
  } else { // cover
    startLevel(1);
    const path = solutionPath();
    simulateWalk(path.slice(0, Math.floor(path.length * 0.88)));
    state.elapsed = 83;
    state.oil = state.oilMax * 0.68;
    state.compassCharges = 2;
    state.exitRevealed = true;
    state.mode = 'playing';
    hideScreen();
    showMessage('The golden gate glows ahead.', true);
  }
  // a few fireflies, frozen mid-drift
  for (let i = 0; i < 16; i++) {
    state.particles.push({
      x: state.player.x + (Math.sin(i * 2.7) * 3.2),
      y: state.player.y + (Math.cos(i * 1.9) * 2.6),
      vx: 0, vy: 0, life: 3, maxLife: 3.4, size: 1.8,
      colour: '#ffe9a8', glow: true, firefly: true,
    });
  }
  updateHud(state);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!shotMode) {
    clock += dt;
    update(dt);
  }
  drawScene(ctx, state, VIEW, clock);
  drawMinimap(minimap, state, clock);
  requestAnimationFrame(frame);
}

if (shotMode) {
  stageShot(shotMode);
} else {
  startLevel(0);
  state.mode = 'title';
  // a living garden behind the title card
  const path = solutionPath();
  simulateWalk(path.slice(0, Math.floor(path.length * 0.4)));
  state.elapsed = 0;
  state.steps = 0;
  state.oil = state.oilMax;
  showTitleScreen(() => {
    sound.ensureAudio();
    sound.playUiClick();
    startLevel(0);
    beginPlay();
  });
  updateHud(state);
}
requestAnimationFrame(frame);
