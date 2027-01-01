# Cartoon-style sample

A look comparison for the owner, not part of the game. Nothing in `src/` imports it.

- `style.patch`: what a light (1) and a full (2) cartoon style change in the drawing code; 0 is today's look, unchanged.
- `toon.ts`: the style switch and the head, leg, arm, hand and foot sizes. `toon-beast.ts`: the Sproutcap redrawn.
- `frames.ts`, `pack.py`, `build.py`: draw every picture, pack them, and fill in `page.html`.

To repeat it: copy `src` to a scratch folder, apply the patch there with `patch -p0`, put the two `toon` files in `src/client/art/`,
run `frames.ts` and `pack.py` for 0, 1 and 2, then `build.py` (it holds the paths of the scratch folder, and needs a picture of the meadow as `bg1.png`).

Drawing one picture on the build machine, at 3 pixels to a unit: hero 18, 18 and 21 ms (now, light, full); Sproutcap 0.7 ms now
at 1 pixel to a unit, 4 to 6 ms in the cartoon styles at 3. Each picture is drawn once and kept, so the style does not change the frame rate by itself.
