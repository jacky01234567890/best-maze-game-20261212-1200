// Rendering the garden: warm stone floors, fat rounded hedges with leaf
// speckle, a glowing exit arch, the little cartographer and her lantern,
// and a soft darkness layer that lifts where she has walked. Everything is
// drawn with canvas paths — no image assets anywhere in the game.

import { WALL_N, WALL_E, WALL_S, WALL_W, cellIndex, hasWall } from './maze-gen.js';
import { cellHash } from './rng.js';

export const CELL = 46;

const COLOURS = {
  floorA: '#dec79c',
  floorB: '#d2b98c',
  floorGrout: 'rgba(122, 94, 52, 0.35)',
  moss: 'rgba(90, 130, 74, 0.35)',
  hedgeDark: '#173d27',
  hedgeMid: '#1f5636',
  hedgeLight: '#2e7d4a',
  hedgeTip: '#57a866',
  gold: '#ffd76a',
  goldDeep: '#e89b2e',
  iron: '#2c3542',
  stone: '#8d99a8',
  stoneDark: '#5d6a7a',
};

function worldToScreen(state, wx, wy) {
  return [(wx - state.camera.x) * CELL, (wy - state.camera.y) * CELL];
}

function visibleRange(state, view) {
  const x0 = Math.max(0, Math.floor(state.camera.x) - 1);
  const y0 = Math.max(0, Math.floor(state.camera.y) - 1);
  const x1 = Math.min(state.maze.cols - 1, Math.ceil(state.camera.x + view.w / CELL) + 1);
  const y1 = Math.min(state.maze.rows - 1, Math.ceil(state.camera.y + view.h / CELL) + 1);
  return { x0, y0, x1, y1 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(ctx, state, view) {
  const { maze } = state;
  const range = visibleRange(state, view);
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const [sx, sy] = worldToScreen(state, x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? COLOURS.floorA : COLOURS.floorB;
      ctx.fillRect(sx, sy, CELL + 1, CELL + 1);
      // worn speckles and the odd mossy corner, fixed per cell
      const h = cellHash(x, y, 3);
      ctx.fillStyle = 'rgba(122, 94, 52, 0.28)';
      for (let i = 0; i < 3; i++) {
        const px = sx + 6 + cellHash(x, y, 10 + i) * (CELL - 12);
        const py = sy + 6 + cellHash(x, y, 20 + i) * (CELL - 12);
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.78) {
        ctx.fillStyle = COLOURS.moss;
        ctx.beginPath();
        ctx.ellipse(sx + CELL * 0.78, sy + CELL * 0.8, 11, 7, 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = COLOURS.floorGrout;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, CELL, CELL);
    }
  }
  void maze;
}

function drawThornPatch(ctx, state, cell, time) {
  const [sx, sy] = worldToScreen(state, cell.x + 0.5, cell.y + 0.5);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(74, 26, 32, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 4, CELL * 0.4, CELL * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const a = cellHash(cell.x, cell.y, 40 + i) * Math.PI * 2;
    const r = 4 + cellHash(cell.x, cell.y, 50 + i) * CELL * 0.3;
    const bx = Math.cos(a) * r;
    const by = Math.sin(a) * r * 0.72 + 3;
    const lean = Math.sin(time * 1.7 + i) * 1.2;
    ctx.strokeStyle = i % 3 === 0 ? '#7a2434' : '#4a2c33';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean, by - 9, bx + lean * 2 + (cellHash(cell.x, cell.y, 60 + i) - 0.5) * 8, by - 15);
    ctx.stroke();
    ctx.fillStyle = '#c2452d';
    ctx.beginPath();
    ctx.arc(bx + lean * 2, by - 15, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawThread(ctx, state) {
  if (!state.threadOn || state.thread.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([1, 7]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  state.thread.forEach((point, i) => {
    const [sx, sy] = worldToScreen(state, point.x, point.y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
  ctx.restore();
}

function drawOilFlask(ctx, state, cell, time) {
  const [sx, sy] = worldToScreen(state, cell.x + 0.5, cell.y + 0.5);
  const bob = Math.sin(time * 2.4 + cell.x * 1.7 + cell.y) * 2;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.fillStyle = 'rgba(255, 190, 80, 0.28)';
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a1e';
  roundRect(ctx, -6, -11, 12, 20, 5); ctx.fill();
  ctx.fillStyle = COLOURS.goldDeep;
  roundRect(ctx, -4.5, -4, 9, 11, 3.5); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(-1.5, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3d12';
  ctx.fillRect(-3, -15, 6, 5);
  ctx.restore();
}

function drawCompassToken(ctx, state, cell, time) {
  const [sx, sy] = worldToScreen(state, cell.x + 0.5, cell.y + 0.5);
  const bob = Math.sin(time * 2.1 + cell.y * 2.3) * 2;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.fillStyle = 'rgba(120, 220, 200, 0.25)';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#123a3a';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9fd8c9';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.rotate(0.7 + Math.sin(time * 1.3) * 0.25);
  ctx.fillStyle = '#e86a2e';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(3, 0); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d8f2ea';
  ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(3, 0); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawBrassKey(ctx, state, cell, time) {
  const [sx, sy] = worldToScreen(state, cell.x + 0.5, cell.y + 0.5);
  const bob = Math.sin(time * 2.8) * 2.5;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(-0.5);
  ctx.fillStyle = 'rgba(255, 215, 106, 0.35)';
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(-8, 0, 6.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(15, 0); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(10, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(15, 9); ctx.stroke();
  ctx.restore();
}

function drawExitArch(ctx, state, time) {
  const { maze } = state;
  const [sx, sy] = worldToScreen(state, maze.exit.x + 0.5, maze.exit.y + 0.5);
  ctx.save();
  ctx.translate(sx, sy);
  // light spilling from the doorway
  const spill = ctx.createRadialGradient(0, 2, 4, 0, 2, CELL * 1.15);
  spill.addColorStop(0, 'rgba(255, 226, 140, 0.85)');
  spill.addColorStop(0.55, 'rgba(255, 190, 80, 0.35)');
  spill.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = spill;
  ctx.beginPath(); ctx.arc(0, 2, CELL * 1.15, 0, Math.PI * 2); ctx.fill();
  // stone arch
  ctx.fillStyle = COLOURS.stoneDark;
  roundRect(ctx, -19, -20, 9, 40, 3); ctx.fill();
  roundRect(ctx, 10, -20, 9, 40, 3); ctx.fill();
  ctx.fillStyle = COLOURS.stone;
  roundRect(ctx, -21, -27, 42, 11, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, -21, -27, 42, 4, 2); ctx.fill();
  // golden doorway
  const doorGrad = ctx.createLinearGradient(0, -18, 0, 20);
  doorGrad.addColorStop(0, '#fff3c4');
  doorGrad.addColorStop(0.6, '#ffd76a');
  doorGrad.addColorStop(1, '#e89b2e');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 20);
  ctx.lineTo(-10, -8);
  ctx.quadraticCurveTo(0, -19, 10, -8);
  ctx.lineTo(10, 20);
  ctx.closePath();
  ctx.fill();
  // rising sparkles in the doorway
  for (let i = 0; i < 6; i++) {
    const phase = (time * 0.35 + cellHash(i, 7, 5)) % 1;
    const px = (cellHash(i, 3, 9) - 0.5) * 15;
    const py = 17 - phase * 32;
    ctx.fillStyle = `rgba(255, 255, 240, ${0.9 * (1 - phase)})`;
    ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // EXIT sign carved on the lintel
  ctx.fillStyle = '#33404f';
  ctx.font = '700 9.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', 0, -18.5);
  ctx.restore();
}

function drawBarredGate(ctx, state, time) {
  const { maze } = state;
  if (!maze.door) return;
  const [sx, sy] = worldToScreen(state, maze.door.x + 0.5, maze.door.y + 0.5);
  const openT = state.doorOpenT; // 0 shut, 1 swung open
  ctx.save();
  ctx.translate(sx, sy);
  // stone frame
  ctx.fillStyle = COLOURS.stoneDark;
  roundRect(ctx, -21, -22, 8, 44, 3); ctx.fill();
  roundRect(ctx, 13, -22, 8, 44, 3); ctx.fill();
  ctx.fillStyle = COLOURS.stone;
  roundRect(ctx, -23, -27, 46, 9, 4); ctx.fill();
  // bars, swinging away as the gate opens
  ctx.save();
  ctx.translate(-13, 0);
  ctx.scale(1 - openT * 0.92, 1);
  ctx.globalAlpha = 1 - openT * 0.55;
  ctx.fillStyle = COLOURS.iron;
  for (let i = 0; i < 5; i++) {
    roundRect(ctx, 2 + i * 6.2, -19, 3.6, 40, 1.8);
    ctx.fill();
  }
  ctx.fillRect(0, -13, 29, 4.5);
  ctx.fillRect(0, 9, 29, 4.5);
  // brass lock plate with a keyhole that glints
  ctx.fillStyle = '#a87c2a';
  roundRect(ctx, 10, -6, 11, 13, 2.5); ctx.fill();
  ctx.fillStyle = '#2a1c08';
  ctx.beginPath(); ctx.arc(15.5, -1, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(14.2, -1, 2.6, 5);
  const glint = 0.5 + 0.5 * Math.sin(time * 3.2);
  ctx.fillStyle = `rgba(255, 243, 196, ${0.35 + glint * 0.5})`;
  ctx.beginPath(); ctx.arc(12.5, -4, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function hedgeSegment(ctx, x1, y1, x2, y2, seedX, seedY) {
  ctx.lineCap = 'round';
  // shadowed base, body, then a lit crest slightly toward the lantern side
  ctx.strokeStyle = COLOURS.hedgeDark;
  ctx.lineWidth = CELL * 0.4;
  ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
  ctx.strokeStyle = COLOURS.hedgeMid;
  ctx.lineWidth = CELL * 0.36;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = COLOURS.hedgeLight;
  ctx.lineWidth = CELL * 0.22;
  ctx.beginPath(); ctx.moveTo(x1, y1 - 3); ctx.lineTo(x2, y2 - 3); ctx.stroke();
  // leaf speckle along the crest
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t + (cellHash(seedX, seedY, 70 + i) - 0.5) * 9;
    const py = y1 + (y2 - y1) * t - 4 + (cellHash(seedX, seedY, 80 + i) - 0.5) * 7;
    ctx.fillStyle = i % 2 ? COLOURS.hedgeTip : 'rgba(87, 168, 102, 0.75)';
    ctx.beginPath();
    ctx.arc(px, py, 2.6 + cellHash(seedX, seedY, 90 + i) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHedges(ctx, state, view) {
  const { maze } = state;
  const range = visibleRange(state, view);
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const [sx, sy] = worldToScreen(state, x, y);
      if (hasWall(maze, x, y, WALL_N)) hedgeSegment(ctx, sx, sy, sx + CELL, sy, x, y * 2);
      if (hasWall(maze, x, y, WALL_W)) hedgeSegment(ctx, sx, sy, sx, sy + CELL, x * 2, y);
      if (y === maze.rows - 1 && hasWall(maze, x, y, WALL_S)) {
        hedgeSegment(ctx, sx, sy + CELL, sx + CELL, sy + CELL, x, y * 2 + 1);
      }
      if (x === maze.cols - 1 && hasWall(maze, x, y, WALL_E)) {
        hedgeSegment(ctx, sx + CELL, sy, sx + CELL, sy + CELL, x * 2 + 1, y);
      }
    }
  }
  // round hedge posts where walls meet, so corners read as one plant
  for (let gy = range.y0; gy <= range.y1 + 1; gy++) {
    for (let gx = range.x0; gx <= range.x1 + 1; gx++) {
      const touches =
        (gx < maze.cols && gy < maze.rows && (hasWall(maze, gx, gy, WALL_N) || hasWall(maze, gx, gy, WALL_W))) ||
        (gx > 0 && gy < maze.rows && hasWall(maze, gx - 1, gy, WALL_N)) ||
        (gx < maze.cols && gy > 0 && hasWall(maze, gx, gy - 1, WALL_W));
      if (!touches) continue;
      const [sx, sy] = worldToScreen(state, gx, gy);
      ctx.fillStyle = COLOURS.hedgeMid;
      ctx.beginPath(); ctx.arc(sx, sy, CELL * 0.19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLOURS.hedgeLight;
      ctx.beginPath(); ctx.arc(sx - 2, sy - 3, CELL * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLOURS.hedgeTip;
      ctx.beginPath(); ctx.arc(sx - 3, sy - 5, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCartographer(ctx, state, time) {
  const p = state.player;
  const [sx, sy] = worldToScreen(state, p.x, p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.bobPhase)) * 3.2 : Math.sin(time * 2) * 0.8;
  const flip = p.facingX < -0.15 ? -1 : 1;
  ctx.save();
  ctx.translate(sx, sy);
  // ground shadow
  ctx.fillStyle = 'rgba(40, 28, 10, 0.35)';
  ctx.beginPath(); ctx.ellipse(0, 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -bob);
  ctx.scale(flip, 1);
  // cloak
  const sway = p.moving ? Math.sin(p.bobPhase) * 2.4 : 0;
  ctx.fillStyle = '#b03a26';
  ctx.beginPath();
  ctx.moveTo(-11 + sway * 0.4, 15);
  ctx.quadraticCurveTo(-14, -2, -6, -12);
  ctx.quadraticCurveTo(0, -16, 7, -12);
  ctx.quadraticCurveTo(14, -2, 11 - sway * 0.4, 15);
  ctx.quadraticCurveTo(0, 19, -11 + sway * 0.4, 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 190, 120, 0.35)';
  ctx.beginPath();
  ctx.moveTo(2, -13);
  ctx.quadraticCurveTo(12, -4, 10, 14);
  ctx.quadraticCurveTo(5, 16, 3, 14);
  ctx.quadraticCurveTo(6, -2, 2, -13);
  ctx.fill();
  // satchel with a rolled chart
  ctx.fillStyle = '#6b4a22';
  roundRect(ctx, -13, 2, 9, 10, 2.5); ctx.fill();
  ctx.fillStyle = '#f2e3c2';
  ctx.save();
  ctx.rotate(-0.5);
  roundRect(ctx, -12, -6, 4.5, 11, 2); ctx.fill();
  ctx.restore();
  // hood and face
  ctx.fillStyle = '#8c2b1a';
  ctx.beginPath(); ctx.arc(0, -13, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4c99b';
  ctx.beginPath(); ctx.arc(1.5, -11.5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2415';
  ctx.beginPath(); ctx.arc(4, -12, 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58, 36, 21, 0.8)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(3.4, -8.6, 2.4, 0.25, 1.7); ctx.stroke();
  // teal scarf
  ctx.fillStyle = '#1f7a72';
  ctx.beginPath();
  ctx.moveTo(-7, -5); ctx.lineTo(8, -5); ctx.lineTo(6, 0); ctx.lineTo(-5, 0);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.quadraticCurveTo(-13 - sway, 3, -11 - sway, 10);
  ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  // arm reaching to the lantern
  ctx.strokeStyle = '#8c2b1a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(15, 3); ctx.stroke();
  ctx.restore();

  // the lantern itself, swung gently as she walks
  const swing = p.moving ? Math.sin(p.bobPhase * 0.5) * 3 : Math.sin(time * 1.6) * 1.2;
  const lx = sx + flip * 17 + swing * 0.4;
  const ly = sy + 5 - bob + Math.abs(swing) * 0.3;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -8, 4.5, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#2a1c10';
  roundRect(ctx, -6, -8, 12, 16, 3); ctx.fill();
  const flame = ctx.createRadialGradient(0, 1, 1, 0, 1, 8);
  flame.addColorStop(0, '#fff6d8');
  flame.addColorStop(0.5, '#ffd76a');
  flame.addColorStop(1, 'rgba(232, 155, 46, 0.15)');
  ctx.fillStyle = flame;
  roundRect(ctx, -4, -5.5, 8, 11, 2.5); ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 4, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
  ctx.restore();
  return { lanternX: lx, lanternY: ly };
}

let darknessCanvas = null;

function drawDarkness(ctx, state, view, time) {
  const { maze, player } = state;
  if (!darknessCanvas) darknessCanvas = document.createElement('canvas');
  if (darknessCanvas.width !== maze.cols || darknessCanvas.height !== maze.rows) {
    darknessCanvas.width = maze.cols;
    darknessCanvas.height = maze.rows;
  }
  const dctx = darknessCanvas.getContext('2d');
  const img = dctx.createImageData(maze.cols, maze.rows);
  const oilShare = state.oil / state.oilMax;
  const flicker = Math.sin(time * 7.3) * 0.05 + Math.sin(time * 13.7) * 0.03;
  const lightR = (2.3 + 1.5 * Math.min(1, oilShare * 1.6)) + flicker;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - player.y;
      const dist = Math.hypot(dx, dy);
      const explored = state.explored[cellIndex(maze, x, y)] === 1;
      const farAlpha = explored ? 0.42 : 0.94;
      let alpha;
      if (dist <= lightR * 0.52) alpha = 0.03;
      else if (dist >= lightR + 1.7) alpha = farAlpha;
      else {
        const t = (dist - lightR * 0.52) / (lightR * 0.48 + 1.7);
        alpha = 0.03 + (farAlpha - 0.03) * (t * t * (3 - 2 * t));
      }
      const i = (y * maze.cols + x) * 4;
      img.data[i] = 5;
      img.data[i + 1] = 11;
      img.data[i + 2] = 24;
      img.data[i + 3] = Math.round(alpha * 255);
    }
  }
  dctx.putImageData(img, 0, 0);
  const [ox, oy] = worldToScreen(state, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(darknessCanvas, ox - CELL / 2, oy - CELL / 2,
    (maze.cols + 1) * CELL, (maze.rows + 1) * CELL);
  ctx.restore();
  // warm lantern bloom over the darkness
  const [px, py] = worldToScreen(state, player.x, player.y);
  const bloom = ctx.createRadialGradient(px, py, 10, px, py, CELL * lightR * 1.05);
  bloom.addColorStop(0, 'rgba(255, 214, 120, 0.30)');
  bloom.addColorStop(0.6, 'rgba(255, 190, 80, 0.12)');
  bloom.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.restore();
}

function drawExitBeacon(ctx, state, time) {
  // The way out glows through the dark: a pulsing golden beacon, so the
  // exit is always worth walking toward even before it is charted.
  const { maze } = state;
  const [sx, sy] = worldToScreen(state, maze.exit.x + 0.5, maze.exit.y + 0.5);
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.6);
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, CELL * 1.5 * pulse);
  glow.addColorStop(0, 'rgba(255, 230, 150, 0.75)');
  glow.addColorStop(0.4, 'rgba(255, 200, 90, 0.32)');
  glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, CELL * 1.5 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCompassPulse(ctx, state, time) {
  if (!state.pulse) return;
  const age = time - state.pulse.startedAt;
  if (age < 0 || age > 1.6) return;
  const [px, py] = worldToScreen(state, state.player.x, state.player.y);
  ctx.save();
  for (let ring = 0; ring < 2; ring++) {
    const t = Math.max(0, age - ring * 0.22) / 1.3;
    if (t > 1) continue;
    ctx.strokeStyle = `rgba(159, 216, 201, ${(1 - t) * 0.75})`;
    ctx.lineWidth = 3.5 - t * 2;
    ctx.beginPath();
    ctx.arc(px, py, 14 + t * CELL * 5.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCompassArrow(ctx, state, time) {
  if (time > state.compassArrowUntil) return;
  const { maze, player } = state;
  const [px, py] = worldToScreen(state, player.x, player.y);
  const angle = Math.atan2(maze.exit.y + 0.5 - player.y, maze.exit.x + 0.5 - player.x);
  const bob = Math.sin(time * 5) * 3;
  ctx.save();
  ctx.translate(px + Math.cos(angle) * (44 + bob), py - 44 + Math.sin(angle) * 10);
  ctx.rotate(angle);
  ctx.fillStyle = '#9fd8c9';
  ctx.shadowColor = 'rgba(120, 220, 200, 0.9)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const [sx, sy] = worldToScreen(state, particle.x, particle.y);
    const lifeShare = particle.life / particle.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.min(1, lifeShare * 1.6);
    ctx.fillStyle = particle.colour;
    if (particle.glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = particle.colour;
      ctx.shadowBlur = 9;
    }
    ctx.beginPath();
    ctx.arc(sx, sy, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawVignette(ctx, view) {
  const grad = ctx.createRadialGradient(
    view.w / 2, view.h / 2, view.h * 0.42,
    view.w / 2, view.h / 2, view.h * 0.95);
  grad.addColorStop(0, 'rgba(4, 9, 16, 0)');
  grad.addColorStop(1, 'rgba(4, 9, 16, 0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
}

// One frame of the garden. `time` is seconds since the run began (or a
// frozen phase for screenshots); state carries everything else.
export function drawScene(ctx, state, view, time) {
  ctx.save();
  if (state.shake > 0.01) {
    ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 10);
  }
  ctx.fillStyle = '#0a1a14';
  ctx.fillRect(-16, -16, view.w + 32, view.h + 32);
  drawFloor(ctx, state, view);
  for (const cell of state.maze.thornPatches) {
    if (!state.spentThorns.has(cellIndex(state.maze, cell.x, cell.y))) {
      drawThornPatch(ctx, state, cell, time);
    }
  }
  drawThread(ctx, state);
  drawExitArch(ctx, state, time);
  drawBarredGate(ctx, state, time);
  state.maze.oilFlasks.forEach((cell, i) => {
    if (!state.taken.has(`oil:${i}`)) drawOilFlask(ctx, state, cell, time);
  });
  state.maze.compassCharges.forEach((cell, i) => {
    if (!state.taken.has(`compass:${i}`)) drawCompassToken(ctx, state, cell, time);
  });
  if (state.maze.key && !state.keyTaken) drawBrassKey(ctx, state, state.maze.key, time);
  drawHedges(ctx, state, view);
  drawCartographer(ctx, state, time);
  drawDarkness(ctx, state, view, time);
  drawExitBeacon(ctx, state, time);
  drawCompassPulse(ctx, state, time);
  drawCompassArrow(ctx, state, time);
  drawParticles(ctx, state);
  ctx.restore();
  drawVignette(ctx, view);
}
