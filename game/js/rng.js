// Seeded randomness: every maze, speckle and firefly derives from a seed,
// so a level is the same garden every time it is dealt.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngInt(rng, n) {
  return Math.floor(rng() * n);
}

export function rngPick(rng, list) {
  return list[rngInt(rng, list.length)];
}

export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Stable 0..1 hash of a cell coordinate: leaf speckles and floor wear
// stay put between frames without storing them anywhere.
export function cellHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
