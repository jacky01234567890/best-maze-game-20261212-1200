// The six gardens of the labyrinth, in order. Each is bigger, more braided
// (more loops to get turned around in) and meaner with oil than the last;
// keys and barred gates arrive in the third garden, thorn patches thicken
// after that. Par times are for the third star.

export const LEVELS = [
  {
    name: 'First Hedge',
    cols: 15, rows: 11, braid: 0.06,
    hasKeyDoor: false, oilFlasks: 2, compassCharges: 1, thornPatches: 0,
    oilSeconds: 95, parSeconds: 45,
    intro: 'Follow the golden glow. Your chart fills as you walk.',
  },
  {
    name: 'The Braided Walk',
    cols: 19, rows: 13, braid: 0.14,
    hasKeyDoor: false, oilFlasks: 3, compassCharges: 1, thornPatches: 2,
    oilSeconds: 105, parSeconds: 60,
    intro: 'Loops now — the thread remembers where you have been.',
  },
  {
    name: 'The Brass Gate',
    cols: 21, rows: 15, braid: 0.16,
    hasKeyDoor: true, oilFlasks: 3, compassCharges: 2, thornPatches: 3,
    oilSeconds: 125, parSeconds: 85,
    intro: 'A barred gate blocks the way out. The brass key is near-side.',
  },
  {
    name: 'Thorn Hollow',
    cols: 25, rows: 17, braid: 0.2,
    hasKeyDoor: true, oilFlasks: 4, compassCharges: 2, thornPatches: 7,
    oilSeconds: 135, parSeconds: 105,
    intro: 'Thorns drink lantern oil. Mind the dark red patches.',
  },
  {
    name: 'The Cartographer\u2019s Regret',
    cols: 29, rows: 19, braid: 0.24,
    hasKeyDoor: true, oilFlasks: 5, compassCharges: 3, thornPatches: 9,
    oilSeconds: 150, parSeconds: 130,
    intro: 'Big, loopy, and stingy. Spend compass pulses wisely.',
  },
  {
    name: 'Heart of the Labyrinth',
    cols: 33, rows: 21, braid: 0.28,
    hasKeyDoor: true, oilFlasks: 6, compassCharges: 3, thornPatches: 12,
    oilSeconds: 165, parSeconds: 155,
    intro: 'The last garden. Chart it, and the dawn is yours.',
  },
];

export function levelSeed(levelIndex, runSeed) {
  return (runSeed * 2654435761 + (levelIndex + 1) * 40503) >>> 0;
}
