import test from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, game, rejects } from './db.mjs';

test('voice permissions are scoped to the current players and match and only the host can change them', async (t) => {
  const db = await freshDb();
  t.after(() => db.close());
  const match = game(db);
  const { code, players: [host, guest] } = await match.room('classic');
  const roster = [host.id, guest.id].sort().join(',');
  const voice = (player, puzzle, snapshot, target = null, muted = null) => db.query(
    'select * from public.pin_and_spin_voice_seat($1,$2,$3,$4,$5,$6)',
    [code, player.id, puzzle, snapshot, target?.id ?? null, muted],
  ).then(({ rows }) => rows[0]);

  const lobby = await match.api('state', code, host.token);
  assert.equal((await voice(guest, lobby.puzzle, roster)).voice_muted, false);
  assert.equal(await voice(guest, lobby.puzzle, roster, host, true), undefined);
  assert.equal(await voice(host, lobby.puzzle, roster, host, true), undefined);
  assert.equal((await voice(host, lobby.puzzle, roster, guest, true)).voice_muted, true);

  const started = await match.api('start', code, host.token);
  assert.equal(await voice(guest, lobby.puzzle, roster), undefined);
  assert.equal((await voice(guest, started.puzzle, roster)).voice_muted, true);
  assert.equal((await voice(host, started.puzzle, roster, guest, false)).voice_muted, false);
  await match.api('kick', code, host.token, { playerId: guest.id });
  assert.equal(await voice(host, started.puzzle, roster), undefined);
  assert.equal(await voice(guest, started.puzzle, host.id), undefined);
  assert.equal((await voice(host, started.puzzle, host.id)).voice_muted, false);

  await db.exec('set role anon');
  await rejects(voice(host, started.puzzle, host.id), /permission denied/);
  await db.exec('reset role');
});
