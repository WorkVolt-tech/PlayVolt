// The arcade cabinet look (src/cabinet.css) is paint only: it must never hide, add or
// re-lay-out game content, and its decorative layers must never block taps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/cabinet.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../../src/main.jsx', import.meta.url), 'utf8');

test('cabinet look is loaded last, after the other styles', () => {
  const imports = [...main.matchAll(/^import '([^']+\.css)';/gm)].map((m) => m[1]);
  assert.equal(imports.at(-1), './cabinet.css');
});

test('cabinet look never hides or re-lays-out content', () => {
  for (const banned of [/(?<![-\w])display\s*:/, /(?<![-\w])visibility\s*:/, /\bopacity\s*:\s*0\b/, /\bgrid-template/, /(?<![-\w])order\s*:/])
    assert.doesNotMatch(css, banned);
});

test('every decorative pseudo-layer lets taps through', () => {
  const layers = [...css.matchAll(/::(?:before|after)\s*\{([^}]*)\}/g)].map((m) => m[1]);
  assert.ok(layers.length >= 2);
  for (const body of layers) assert.match(body, /pointer-events:\s*none/);
});

test('the pixel font ships with its licence', () => {
  readFileSync(new URL('../../src/fonts/LICENSE-PressStart2P.txt', import.meta.url), 'utf8');
  assert.match(css, /fonts\/press-start-2p-latin-400\.woff2/);
});
