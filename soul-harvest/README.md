# Soul Harvest — The Crimson Keep

React + Vite shell, Phaser runs the game loop and canvas. The game is the Crimson Keep (castle stage, waves, soul skills, boss every 5th wave) with the reworked combat: 3-hit combo, air spin, plunge, dash, hit-stop and knockback.

- `src/game/keep.js` — the game (world, enemies, waves, souls, player physics and combat)
- `src/game/hero.js` — draws the hooded knight from his look and equipment
- `src/game/gear.js` — appearance options and the equipment catalog (stats + visuals); edit here to add items
- `src/game/phaserHost.js` — Phaser scene that drives the game and scales the canvas
- `src/ui/Armory.jsx` — Armory panel (press I): skin, hair, eyes, and gear slots with live preview; saved in the browser
- `public/legacy/index.html` — the original single-file Crimson Keep
- `archive/arena/` — the earlier Phaser combat arena (not part of the build)

Cloudflare Pages: root `soul-harvest`, build `npm run build`, output `dist`.
