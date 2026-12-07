// "Forgot password?" on the sign-in page opens the shared PlayVolt reset page on the hub
// (one account for every game, so one reset page).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('the sign-in page links to the shared PlayVolt password reset page', async () => {
  const page = await readFile(new URL('../src/pages/Auth.jsx', import.meta.url), 'utf8')
  assert.match(page, /PASSWORD_RESET_URL = 'https:\/\/playvolt-hub\.pages\.dev\/reset-password'/)
  assert.match(page, /href=\{PASSWORD_RESET_URL\}/)
  assert.match(page, /Forgot password\?/)
})
