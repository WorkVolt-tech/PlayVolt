// "Forgot password?" on the sign-in screen opens the shared PlayVolt reset page on the hub
// (one account for every game, so one reset page).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PASSWORD_RESET_URL } from '../../src/game/constants.js';

test('the sign-in screen links to the shared PlayVolt password reset page', async () => {
  assert.equal(PASSWORD_RESET_URL, 'https://playvolt-hub.pages.dev/reset-password');
  const screen = await readFile(new URL('../../src/screens/AccountScreen.jsx', import.meta.url), 'utf8');
  assert.match(screen, /href=\{PASSWORD_RESET_URL\}/);
  assert.match(screen, /Forgot password\?/);
});
