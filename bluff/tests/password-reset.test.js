// "Forgot password?" in the sign-in form opens the shared PlayVolt reset page on the hub
// (one account for every game, so one reset page). Also translated for French players.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { t } from '../src/i18n.js';

test('the sign-in form links to the shared PlayVolt password reset page', async () => {
  const panel = await readFile(new URL('../src/AccountPanel.jsx', import.meta.url), 'utf8');
  assert.match(panel, /PASSWORD_RESET_URL='https:\/\/playvolt-hub\.pages\.dev\/reset-password'/);
  assert.match(panel, /tab==='signin'&&<a className="forgot-link" href=\{PASSWORD_RESET_URL\}/);
});

test('the link is translated in French', () => {
  assert.equal(t('Forgot password?', 'fr'), 'Mot de passe oublié ?');
  assert.equal(t('Forgot password?', 'en'), 'Forgot password?');
});
