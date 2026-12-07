// "Forgot password?" in the sign-in form opens the shared PlayVolt reset page on the hub
// (one account for every game, so one reset page).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the sign-in form links to the shared PlayVolt password reset page', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /PASSWORD_RESET_URL='https:\/\/playvolt-hub\.pages\.dev\/reset-password'/);
  assert.match(app, /authTab==='sign-in'&&<a className="forgot-link" href=\{PASSWORD_RESET_URL\}/);
});
