// The parchment chart in the side panel. It starts blank and fills in as
// the cartographer walks: explored corridors are inked, hedges drawn as
// dark strokes, the exit marked once seen (or once a compass pulse has
// pointed at it), the brass key once spotted, and her own position as a
// red dot with a lantern halo.

import { WALL_N, WALL_W, cellIndex, hasWall } from './maze-gen.js';

export function drawMinimap(canvas, state, time) {
  const ctx = canvas.getContext('2d');
  const { maze } = state;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // parchment wash with a darker worn edge
  const wash = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.72);
  wash.addColorStop(0, '#efdfae');
  wash.addColorStop(0.8, '#e3cd94');
  wash.addColorStop(1, '#cdb075');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  const pad = 12;
  const cell = Math.min((W - pad * 2) / maze.cols, (H - pad * 2) / maze.rows);
  const ox = (W - cell * maze.cols) / 2;
  const oy = (H - cell * maze.rows) / 2;

  // explored corridors, inked in
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (state.explored[cellIndex(maze, x, y)] !== 1) continue;
      ctx.fillStyle = 'rgba(255, 248, 220, 0.85)';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }

  // hedge strokes around explored cells
  ctx.strokeStyle = '#33513a';
  ctx.lineWidth = Math.max(1.6, cell * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (state.explored[cellIndex(maze, x, y)] !== 1) continue;
      const sx = ox + x * cell;
      const sy = oy + y * cell;
      if (hasWall(maze, x, y, WALL_N)) { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
      if (hasWall(maze, x, y, WALL_W)) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
      if (y === maze.rows - 1) { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
      if (x === maze.cols - 1) { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
    }
  }
  ctx.stroke();

  const mark = (cellPos, draw) => {
    draw(ox + (cellPos.x + 0.5) * cell, oy + (cellPos.y + 0.5) * cell);
  };

  // start flag
  mark(maze.start, (sx, sy) => {
    ctx.fillStyle = '#1f7a72';
    ctx.beginPath();
    ctx.moveTo(sx - 1, sy + 5); ctx.lineTo(sx - 1, sy - 6); ctx.lineTo(sx + 6, sy - 3.4); ctx.lineTo(sx - 1, sy - 0.8);
    ctx.closePath(); ctx.fill();
  });

  // brass key, once spotted and not yet pocketed
  if (maze.key && !state.keyTaken && state.explored[cellIndex(maze, maze.key.x, maze.key.y)] === 1) {
    mark(maze.key, (sx, sy) => {
      ctx.strokeStyle = '#a87c2a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx - 2.5, sy, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx + 0.5, sy); ctx.lineTo(sx + 6, sy); ctx.stroke();
    });
  }

  // barred gate, once seen
  if (maze.door && state.explored[cellIndex(maze, maze.door.x, maze.door.y)] === 1) {
    mark(maze.door, (sx, sy) => {
      ctx.fillStyle = state.doorOpenT > 0.5 ? 'rgba(93, 106, 122, 0.5)' : '#5d6a7a';
      ctx.fillRect(sx - cell * 0.32, sy - cell * 0.32, cell * 0.64, cell * 0.64);
      ctx.strokeStyle = '#2c3542';
      ctx.lineWidth = 1.4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + i * cell * 0.2, sy - cell * 0.32);
        ctx.lineTo(sx + i * cell * 0.2, sy + cell * 0.32);
        ctx.stroke();
      }
    });
  }

  // the exit: a gold star, shown once charted or compass-revealed
  const exitSeen = state.explored[cellIndex(maze, maze.exit.x, maze.exit.y)] === 1 || state.exitRevealed;
  if (exitSeen) {
    mark(maze.exit, (sx, sy) => {
      const pulse = 1 + Math.sin(time * 3) * 0.14;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e89b2e';
      ctx.strokeStyle = '#8a5a1e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? cell * 0.52 : cell * 0.24;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  // the cartographer herself: lantern halo and a red dot
  const px = ox + state.player.x * cell;
  const py = oy + state.player.y * cell;
  const halo = ctx.createRadialGradient(px, py, 1, px, py, cell * 2.4);
  halo.addColorStop(0, 'rgba(255, 200, 90, 0.55)');
  halo.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px, py, cell * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c2452d';
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, cell * 0.3), 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // compass rose in the corner, for the look of a real chart
  ctx.save();
  ctx.translate(W - 26, 26);
  ctx.strokeStyle = 'rgba(107, 74, 34, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8a5a1e';
  ctx.beginPath();
  ctx.moveTo(0, -12); ctx.lineTo(3, 0); ctx.lineTo(0, 12); ctx.lineTo(-3, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d3d12';
  ctx.font = '700 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -16);
  ctx.restore();
}
