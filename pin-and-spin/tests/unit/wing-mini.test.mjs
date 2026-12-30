// Wing pieces draw their color in ::after. The mini boards hide ball overlays, which made
// wing balls invisible on the little "everyone's guesses" cards (every mode). Keep them visible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('wing balls stay visible on the mini boards', () => {
  const css = readFileSync(new URL('../../src/polish.css', import.meta.url), 'utf8');
  const hide = css.indexOf('.mini-row .tiny-peg.patterned-peg:after{display:none!important}');
  const keep = css.indexOf('.mini-row .tiny-peg.patterned-peg.piece-shape-wing::after{display:block!important}');
  assert.ok(hide >= 0 && keep >= 0, 'both rules present');
  assert.ok(keep > hide, 'the wing rule comes after (and is more specific than) the hide rule');
});
