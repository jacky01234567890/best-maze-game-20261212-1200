# Lantern Cartographer

[![best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/jacky01234567890/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/jacky01234567890/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game about charting dark hedge gardens by lantern light, entered in
make.fun's best maze game bounty.

You are the cartographer. Six hedge labyrinths, one lantern, and a blank
parchment chart that inks itself as you walk. The golden gate glows through
the dark — reach it before the oil runs out, because every wrong turn burns
light. Oil flasks refill the lantern, thorn patches drink it, a brass key
opens the barred gate, compass pulses point the way, and your golden thread
remembers the route home. Every run is timed, every step counted, three
stars if you beat par.

**Controls:** WASD / arrows to walk, click a corridor to stroll there,
Space for a compass pulse, T for the thread, R to restart, M to mute.

**Tech:** plain static files under `game/` — canvas rendering, procedural
WebAudio sound, seeded maze generation with braided loops, fog-of-war
minimap. No libraries, no network requests, no image or audio assets.
`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to `/output` and writes `dossier.json` with the
vendored make.fun library.

Serve `game/` with any static HTTP server and open `index.html` to play.
