// Speed Points (migration 036): everyone races on the same code each round; points by finishing
// order (10/7/5/3, then 1) plus 2 for solving in 3 guesses or fewer; first to 60 points wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, game, rejects } from './db.mjs';

const SECRET = [0, 1, 2, 3];
const WRONG = [5, 5, 5, 5];

async function setup(count = 3, startData = {}) {
  const db = await freshDb();
  const g = game(db);
  const room = await g.room('speed', count);
  const roomId = (await db.query('select id from public.pin_and_spin_rooms where code=$1', [room.code])).rows[0].id;
  let view = await g.api('start', room.code, room.players[0].token, startData);
  const setCode = (secret = SECRET) => db.query(
    'update public.pin_and_spin_speed_rounds set secret=$1 where room_id=$2 and ended_at is null', [secret, roomId]);
  await setCode();
  const state = (i = 0) => g.api('state', room.code, room.players[i].token);
  const guess = async (i, colors, attempt) => {
    const now = await state(i);
    return g.api('guess', room.code, room.players[i].token,
      { colors, puzzle: now.puzzle, round: now.round, attempt: attempt ?? now.guesses.length + 1 });
  };
  // Skip the 8-second review between rounds.
  const nextRound = async () => {
    await db.query(`update public.pin_and_spin_speed_rounds set ended_at=ended_at-interval '9 seconds'
      where room_id=$1 and ended_at is not null`, [roomId]);
    const v = await state();
    await setCode();
    return v;
  };
  const expire = () => db.query(`update public.pin_and_spin_speed_rounds set deadline=now()-interval '1 second'
    where room_id=$1 and ended_at is null`, [roomId]);
  return { db, g, room, roomId, view, state, guess, nextRound, setCode, expire };
}
const pts = (view) => Object.fromEntries(view.players.map((p) => [p.name, p.speed.points]));

test('a round: 6 guesses, a 3-minute clock, the same code for everyone, answer hidden while racing', async () => {
  const { db, view, state, guess } = await setup(3);
  try {
    assert.equal(view.mode, 'speed');
    assert.deepEqual([view.round, view.slots, view.target, view.runState], [1, 4, 60, 'racing']);
    const left = Date.parse(view.deadline) - Date.parse(view.serverTime);
    assert.ok(left > 179000 && left <= 180000, `about 3 minutes, got ${left}`);
    assert.equal(view.answer, null);
    const mine = await guess(1, WRONG);
    assert.equal(mine.guesses.length, 1);
    assert.deepEqual([mine.guesses[0].pins, mine.guesses[0].spins], [0, 0]);
    const other = await state(2);
    assert.equal(other.guesses.length, 0, 'other players never see your colors');
    assert.equal(other.players.find((p) => p.name === 'P2').speed.used, 1, 'only how many guesses you used');
    for (let a = 2; a <= 6; a++) await guess(1, WRONG);
    const out = await state(1);
    assert.equal(out.runState, 'out');
    const seventh = await guess(1, SECRET, 7);
    assert.equal(seventh.guesses.length, 6, 'no 7th guess');
  } finally { await db.close(); }
});

test('points go by finishing order, with +2 for 3 guesses or fewer', async () => {
  const { db, guess, state } = await setup(5);
  try {
    await guess(2, SECRET);                                   // 1st, 1 guess: 10 + 2
    await guess(0, WRONG); await guess(0, WRONG); await guess(0, WRONG); await guess(0, SECRET); // 2nd, 4 guesses: 7
    await guess(4, WRONG); await guess(4, SECRET);            // 3rd, 2 guesses: 5 + 2
    await guess(1, WRONG); await guess(1, WRONG); await guess(1, WRONG); await guess(1, WRONG); await guess(1, SECRET); // 4th: 3
    const v = await state(3);
    assert.deepEqual(pts(v), { P1: 7, P2: 3, P3: 12, P4: 0, P5: 7 });
    assert.deepEqual(v.players.map((p) => p.speed.place), [2, 4, 1, null, 3]);
    assert.equal(v.runState, 'racing', 'P4 is still playing, so the round goes on');
    assert.equal(v.answer, null);
  } finally { await db.close(); }
});

test('5th place and later still get 1 point (plus the bonus)', async () => {
  const { db, guess, state } = await setup(7);
  try {
    for (const i of [0, 1, 2, 3]) await guess(i, SECRET);
    for (let a = 0; a < 4; a++) await guess(4, WRONG);
    await guess(4, SECRET);                                   // 5th, 5 guesses: 1
    await guess(5, SECRET);                                   // 6th, 1 guess: 1 + 2
    assert.deepEqual(pts(await state(6)), { P1: 12, P2: 9, P3: 7, P4: 5, P5: 1, P6: 3, P7: 0 });
  } finally { await db.close(); }
});

test('the round ends when everyone is done or time runs out; the answer shows, then the next round starts', async () => {
  const { db, guess, state, nextRound, expire } = await setup(3);
  try {
    await guess(0, SECRET);
    await guess(1, SECRET);
    for (let a = 1; a <= 6; a++) await guess(2, WRONG);      // everyone done
    let v = await state();
    assert.equal(v.runState, 'review');
    assert.deepEqual(v.answer, SECRET);
    assert.ok(v.nextRoundAt && !v.deadline);
    assert.equal(v.speedRounds.length, 1);
    assert.deepEqual(v.speedRounds[0].solves.map((s) => s.points), [12, 9]);
    const late = await guess(2, SECRET, 7);
    assert.equal(late.round, 1, 'no guesses during the review');
    v = await nextRound();
    assert.deepEqual([v.round, v.runState, v.answer, v.guesses.length], [2, 'racing', null, 0]);
    await guess(0, WRONG);
    await expire();                                           // round 2: time runs out
    v = await state(1);
    assert.equal(v.runState, 'review');
    assert.equal(v.speedRounds.length, 2);
    assert.deepEqual(pts(v), { P1: 12, P2: 9, P3: 0 }, 'nobody solved round 2: no points');
  } finally { await db.close(); }
});

test('first to 60 points wins (checked when the round ends); points carry over between rounds', async () => {
  const { db, guess, state, nextRound } = await setup(2);
  try {
    let v;
    for (let round = 1; round <= 5; round++) {               // P1 12 a round, P2 9 a round
      await guess(0, SECRET);
      await guess(1, SECRET);
      v = await state();
      if (round < 5) { assert.equal(v.status, 'playing'); v = await nextRound(); }
    }
    assert.deepEqual(pts(v), { P1: 60, P2: 45 });
    assert.equal(v.status, 'finished');
    assert.deepEqual(v.winners, [v.players[0].id]);
    assert.ok(v.players[0].wins >= 1, 'counts as a round won in the room');
  } finally { await db.close(); }
});

test('if both pass 60 in the same round, most points wins; equal points: less total solving time', async () => {
  const { db, roomId, state, room } = await setup(2);
  try {
    const ids = room.players.map((p) => p.id);
    const add = (pid, round, points, ms) => db.query(`insert into public.pin_and_spin_speed_solves
      values($1,1,$2,$3,1,1,$4,$5)`, [roomId, round, pid, ms, points]);
    for (let r = 1; r <= 5; r++) { await add(ids[0], r, 12, 9000); await add(ids[1], r, 12, 8000); }
    await db.query(`update public.pin_and_spin_speed_rounds set deadline=now()-interval '1 second' where room_id=$1`, [roomId]);
    const v = await state();
    assert.equal(v.status, 'finished');
    assert.deepEqual(v.winners, [ids[1]], '60 each: the faster total wins');
  } finally { await db.close(); }
});

test('guesses for an old round, the wrong attempt, wrong length or colors are refused or ignored', async () => {
  const { db, g, room, state, guess } = await setup(3);
  try {
    const v = await state(1);
    const stale = await g.api('guess', room.code, room.players[1].token, { colors: SECRET, puzzle: v.puzzle, round: 99, attempt: 1 });
    assert.equal(stale.guesses.length, 0);
    const skip = await g.api('guess', room.code, room.players[1].token, { colors: SECRET, puzzle: v.puzzle, round: 1, attempt: 3 });
    assert.equal(skip.guesses.length, 0);
    await rejects(guess(1, [0, 1, 2]), /Choose 4 colors/);
    await rejects(guess(1, [0, 1, 2, 6]), /Invalid color/, '3 players: 6 colors');
    const solved = await guess(1, SECRET);
    assert.equal(solved.runState, 'solved');
    const again = await guess(1, SECRET, 2);
    assert.equal(again.guesses.length, 1, 'nothing more once solved');
  } finally { await db.close(); }
});

test('4+ players get 8 colors; a player who leaves no longer holds up the round', async () => {
  const { db, g, room, view, guess, state } = await setup(4, { maxColors: 8, maxSlots: 6 });
  try {
    assert.deepEqual([view.colors, view.slots], [8, 4], 'Speed Points codes stay 4 balls');
    for (const i of [0, 1, 2]) await guess(i, SECRET);
    await g.api('leave', room.code, room.players[3].token);
    const v = await state();
    assert.equal(v.runState, 'review', 'only the player who left had not finished');
  } finally { await db.close(); }
});

test('the TV sees points and the answer after each round, never anyone’s colors', async () => {
  const { db, g, room, guess } = await setup(2);
  try {
    await guess(0, WRONG);
    let tv = await g.api('display', room.code, room.display);
    assert.deepEqual([tv.guesses.length, tv.answer], [0, null]);
    assert.equal(tv.players[0].speed.used, 1);
    await guess(0, SECRET); await guess(1, SECRET);
    tv = await g.api('display', room.code, room.display);
    assert.deepEqual(tv.answer, SECRET);
    assert.deepEqual(tv.players.map((p) => p.speed.points), [12, 9], '2nd guess: 10 + 2 bonus');
  } finally { await db.close(); }
});

test('a rematch starts again from 0 points', async () => {
  const { db, g, room, guess, state } = await setup(2);
  try {
    await db.query(`update public.pin_and_spin_rooms set status='finished' where code=$1`, [room.code]);
    await g.api('replay', room.code, room.players[0].token);
    await g.api('ready', room.code, room.players[1].token, { ready: true });
    const v = await g.api('start', room.code, room.players[0].token);
    assert.deepEqual([v.round, v.runState], [1, 'racing']);
    assert.deepEqual(v.players.map((p) => p.speed.points), [0, 0]);
    assert.equal((await state()).speedRounds.length, 0);
    void guess;
  } finally { await db.close(); }
});

test('Speed Points data is private and server-only', async () => {
  const { db } = await setup(2);
  try {
    const { rows: [r] } = await db.query(`select
      has_table_privilege('anon','public.pin_and_spin_speed_rounds','select') a,
      has_table_privilege('authenticated','public.pin_and_spin_speed_guesses','select') b,
      has_function_privilege('anon','public.pin_and_spin_speed_guess(uuid,uuid,jsonb)','execute') c`);
    assert.deepEqual(r, { a: false, b: false, c: false });
  } finally { await db.close(); }
});

test('screen helpers: standings by points then time; round status in a few words; refresh at the next round', async () => {
  const { speedStandings, speedRoundStatus, nextRevealAt, canSubmitGuess, guessLimit } = await import('../../src/game/selectors.js');
  const { MODES, SPEED } = await import('../../src/game/constants.js');
  assert.equal(MODES.speed.label, 'Speed Points');
  assert.deepEqual([SPEED.target, SPEED.points, SPEED.others, SPEED.bonus, SPEED.guesses], [60, [10, 7, 5, 3], 1, 2, 6]);
  const players = [
    { id: 'a', name: 'A', speed: { points: 20, totalMs: 9000 } },
    { id: 'b', name: 'B', speed: { points: 31, totalMs: 9000 } },
    { id: 'c', name: 'C', speed: { points: 20, totalMs: 4000 } },
  ];
  assert.deepEqual(speedStandings(players).map((p) => p.id), ['b', 'c', 'a']);
  assert.equal(speedRoundStatus({ speed: { place: 2, roundPoints: 9 } }), '2nd · +9');
  assert.equal(speedRoundStatus({ speed: { used: 6 } }), 'Out of guesses');
  assert.equal(speedRoundStatus({ speed: { used: 2 } }), '2/6 guesses');
  assert.deepEqual([speedRoundStatus({ speed: { place: 1, roundPoints: 12 } }, true), speedRoundStatus({ speed: { used: 6 } }, true), speedRoundStatus({ speed: { used: 2 } }, true)], ['1st +12', 'Out', '2/6'], 'TV short form');
  assert.equal(guessLimit('speed'), 6);
  const racing = { mode: 'speed', status: 'playing', runState: 'racing', me: 'a', guesses: [] };
  assert.equal(canSubmitGuess(racing, { busy: false, remainingMs: 1000 }), true);
  assert.equal(canSubmitGuess({ ...racing, runState: 'review' }, { busy: false, remainingMs: null }), false);
  assert.equal(nextRevealAt({ mode: 'speed', status: 'playing', nextRoundAt: '2030-01-01T00:00:08Z' }), Date.parse('2030-01-01T00:00:08Z'));
  assert.equal(nextRevealAt({ mode: 'speed', status: 'playing', deadline: '2030-01-01T00:03:00Z' }), Date.parse('2030-01-01T00:03:00Z'));
});

test('admin view: an admin sees the current round code while it is played; nobody else does (migration 037)', async () => {
  const ADMIN = '11111111-1111-4111-8111-111111111111';
  const { db, room, guess, expire, state } = await setup(2);
  await db.query('insert into public.admins(user_id) values ($1)', [ADMIN]);
  const peek = async (account, data) => (await db.query('select public.pin_and_spin_admin_peek($1,$2::jsonb) r', [account, JSON.stringify(data)])).rows[0].r;
  const v = await state();
  assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, round: 1 }), { secret: SECRET, puzzle: v.puzzle, round: 1 });
  assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, round: 2 }), { secret: null }, 'only the round being played');
  await rejects(peek('22222222-2222-4222-8222-222222222222', { code: room.code, puzzle: v.puzzle, round: 1 }), /Not available/);
  await rejects(peek(null, { code: room.code, puzzle: v.puzzle, round: 1 }), /Not available/);
  await guess(0, WRONG); await expire(); await state();
  assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, round: 1 }), { secret: null }, 'not after the round ends');
});
