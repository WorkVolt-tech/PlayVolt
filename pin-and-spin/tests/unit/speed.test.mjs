// Speed Points (migrations 036 + 038): Timed Reveal with points. Each code: one sealed guess at a
// time on a 3-minute clock (up to 4); everyone's guesses reveal together; whoever cracks it in a
// reveal scores by who sent the winning guess first (10/7/5/3, then 1). First to 60 points wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, game, rejects } from './db.mjs';

const SECRET = [0, 1, 2, 3];
const WRONG = [5, 5, 5, 5];
const NEAR = [0, 1, 5, 5];

async function setup(count = 3, startData = {}) {
  const db = await freshDb();
  const g = game(db);
  const room = await g.room('speed', count);
  const roomId = (await db.query('select id from public.pin_and_spin_rooms where code=$1', [room.code])).rows[0].id;
  const view = await g.api('start', room.code, room.players[0].token, startData);
  const setCode = (secret = SECRET) => db.query(
    'update public.pin_and_spin_speed_rounds set secret=$1 where room_id=$2 and ended_at is null', [secret, roomId]);
  await setCode();
  const state = (i = 0) => g.api('state', room.code, room.players[i].token);
  const guess = async (i, colors, attempt) => {
    const now = await state(i);
    return g.api('guess', room.code, room.players[i].token,
      { colors, puzzle: now.puzzle, round: now.codeNo, attempt: attempt ?? now.round });
  };
  // Makes a sent guess look older, so the order of who sent first is certain.
  const sentAgo = (i, seconds) => db.query(`update public.pin_and_spin_speed_guesses set submitted_at=submitted_at-($1||' seconds')::interval
    where room_id=$2 and player_id=$3 and colors is not null`, [seconds, roomId, room.players[i].id]);
  // Skip the 8-second review between codes.
  const nextCode = async () => {
    await db.query(`update public.pin_and_spin_speed_rounds set ended_at=ended_at-interval '9 seconds'
      where room_id=$1 and ended_at is not null`, [roomId]);
    const v = await state();
    await setCode();
    return v;
  };
  const expire = () => db.query(`update public.pin_and_spin_speed_rounds set deadline=now()-interval '1 second'
    where room_id=$1 and ended_at is null`, [roomId]);
  // Everyone cracks the current code (players in this order: earliest first).
  const crack = async (order) => {
    for (const [k, i] of order.entries()) { await guess(i, SECRET); await sentAgo(i, 100 - k); }
    for (let i = 0; i < room.players.length; i++) if (!order.includes(i)) await guess(i, WRONG);
    return state();
  };
  return { db, g, room, roomId, view, state, guess, sentAgo, nextCode, setCode, expire, crack };
}
const pts = (view) => Object.fromEntries(view.players.map((p) => [p.name, p.speed.points]));

test('a guess step: sealed until everyone submits, then everyone sees all guesses and clues', async () => {
  const { db, view, state, guess } = await setup(3);
  try {
    assert.deepEqual([view.mode, view.codeNo, view.round, view.slots, view.runState], ['speed', 1, 1, 4, 'racing']);
    const left = Date.parse(view.deadline) - Date.parse(view.serverTime);
    assert.ok(left > 170000 && left <= 180000, '3 minutes per guess');
    assert.equal(view.answer, null);
    const { rows } = await db.query('select count(distinct secret) n from public.pin_and_spin_speed_rounds');
    assert.equal(rows[0].n, 1, 'one code for everyone');
    let v = await guess(0, NEAR);
    assert.equal(v.runState, 'submitted');
    assert.deepEqual(v.guesses.map((g) => [g.colors, g.pins, g.revealed]), [[NEAR, null, false]], 'own guess sealed, no clues yet');
    const other = await state(1);
    assert.equal(other.guesses.length, 0, 'others cannot see a sealed guess');
    assert.deepEqual(other.players.map((p) => p.submitted), [true, false, false], 'only who is locked in');
    await guess(1, WRONG); await guess(2, WRONG);
    v = await state(2);
    assert.deepEqual([v.round, v.runState], [2, 'racing'], 'all submitted: reveal, guess 2 starts');
    assert.equal(v.guesses.length, 3, 'everyone sees all revealed guesses');
    assert.deepEqual(v.guesses.find((g) => g.playerId === v.players[0].id).pins, 2);
    assert.ok(Date.parse(v.deadline) - Date.parse(v.serverTime) > 170000, 'a fresh 3-minute clock');
  } finally { await db.close(); }
});

test('solvers in the same reveal score by who sent the winning guess first: 10, 7, 5', async () => {
  const { db, state, crack } = await setup(4);
  try {
    const v = await crack([2, 0, 3]);
    assert.equal(v.runState, 'review', 'a crack ends the code');
    assert.deepEqual(pts(v), { P1: 7, P2: 0, P3: 10, P4: 5 });
    assert.deepEqual(v.answer, SECRET);
    assert.deepEqual(v.speedRounds[0].solves.map((s) => [s.place, s.points, s.guesses]), [[1, 10, 1], [2, 7, 1], [3, 5, 1]]);
    void state;
  } finally { await db.close(); }
});

test('4th place gets 3; 5th and later get 1', async () => {
  const { db, crack } = await setup(6);
  try {
    const v = await crack([0, 1, 2, 3, 4, 5]);
    assert.deepEqual(Object.values(pts(v)), [10, 7, 5, 3, 1, 1]);
  } finally { await db.close(); }
});

test('a missed clock uses that guess; after 4 reveals with no crack the code ends with no points', async () => {
  const { db, guess, expire, state } = await setup(2);
  try {
    await guess(0, WRONG); await expire();
    let v = await state(1);
    assert.equal(v.round, 2, 'time up: reveal anyway');
    assert.deepEqual(v.guesses.filter((g) => g.playerId === v.players[1].id).map((g) => [g.attempt, g.colors]), [[1, null]], 'an empty row for the missed guess');
    for (let step = 2; step <= 4; step++) { await guess(0, WRONG); await guess(1, WRONG); }
    v = await state();
    assert.deepEqual([v.runState, v.answer], ['review', SECRET]);
    assert.deepEqual(pts(v), { P1: 0, P2: 0 });
    assert.deepEqual(v.speedRounds[0].solves, []);
  } finally { await db.close(); }
});

test('cracking on a later guess counts the same; next code starts after the review', async () => {
  const { db, guess, nextCode, state } = await setup(2);
  try {
    await guess(0, WRONG); await guess(1, WRONG);
    await guess(0, SECRET); await guess(1, WRONG);
    let v = await state();
    assert.deepEqual(pts(v), { P1: 10, P2: 0 });
    assert.equal(v.speedRounds[0].solves[0].guesses, 2);
    assert.ok(v.nextRoundAt);
    v = await nextCode();
    assert.deepEqual([v.codeNo, v.round, v.runState, v.guesses.length, v.answer], [2, 1, 'racing', 0, null]);
  } finally { await db.close(); }
});

test('first to 60 points wins (checked when a code ends); points carry over', async () => {
  const { db, crack, nextCode, state } = await setup(2);
  try {
    let v;
    for (let code = 1; code <= 6; code++) {
      v = await crack([0]);
      if (code < 6) { assert.equal(v.status, 'playing'); await nextCode(); }
    }
    v = await state();
    assert.equal(v.status, 'finished');
    assert.deepEqual(pts(v), { P1: 60, P2: 0 });
    assert.deepEqual(v.winners, [v.players[0].id]);
  } finally { await db.close(); }
});

test('both pass 60 on the same code: most points wins; equal points: less total time', async () => {
  const { db, crack, nextCode, state } = await setup(2);
  try {
    for (let code = 1; code <= 7; code++) { await crack(code % 2 ? [0, 1] : [1, 0]); if (code < 7) await nextCode(); }
    let v = await state();
    // P1: 4×10 + 3×7 = 61; P2: 3×10 + 4×7 = 58.
    assert.deepEqual([v.status, pts(v)], ['finished', { P1: 61, P2: 58 }]);
    assert.deepEqual(v.winners, [v.players[0].id]);
  } finally { await db.close(); }
});

test('old codes, the wrong guess number, wrong length or colors are refused or ignored', async () => {
  const { db, g, room, state, guess } = await setup(3);
  try {
    const v = await state(1);
    const stale = await g.api('guess', room.code, room.players[1].token, { colors: SECRET, puzzle: v.puzzle, round: 99, attempt: 1 });
    assert.equal(stale.guesses.length, 0);
    const skip = await g.api('guess', room.code, room.players[1].token, { colors: SECRET, puzzle: v.puzzle, round: 1, attempt: 2 });
    assert.equal(skip.guesses.length, 0);
    await rejects(guess(1, [0, 1, 2]), /Choose 4 colors/);
    await rejects(guess(1, [0, 1, 2, 6]), /Invalid color/, '3 players: 6 colors');
    await guess(1, WRONG);
    const again = await guess(1, SECRET, 1);
    assert.deepEqual(again.guesses.map((x) => x.colors), [WRONG], 'one guess per step; a repeat changes nothing');
  } finally { await db.close(); }
});

test('4+ players get 8 colors; a player who leaves no longer holds up the reveal', async () => {
  const { db, g, room, view, guess, state } = await setup(4, { maxColors: 8, maxSlots: 6 });
  try {
    assert.deepEqual([view.colors, view.slots], [8, 4], 'Speed Points codes stay 4 balls');
    for (const i of [0, 1, 2]) await guess(i, WRONG);
    await g.api('leave', room.code, room.players[3].token);
    assert.equal((await state()).round, 2, 'only the player who left had not submitted');
  } finally { await db.close(); }
});

test('the TV sees revealed guesses, points and the answer, never a sealed guess', async () => {
  const { db, g, room, guess } = await setup(2);
  try {
    await guess(0, WRONG);
    let tv = await g.api('display', room.code, room.display);
    assert.deepEqual([tv.guesses.length, tv.answer, tv.players[0].submitted], [0, null, true]);
    await guess(1, NEAR);
    tv = await g.api('display', room.code, room.display);
    assert.deepEqual(tv.guesses.map((x) => x.pins), [0, 2]);
    await guess(0, SECRET); await guess(1, WRONG);
    tv = await g.api('display', room.code, room.display);
    assert.deepEqual([tv.answer, tv.players.map((p) => p.speed.points)], [SECRET, [10, 0]]);
  } finally { await db.close(); }
});

test('a rematch starts again from 0 points', async () => {
  const { db, g, room, crack, state } = await setup(2);
  try {
    await crack([0]);
    await db.query(`update public.pin_and_spin_rooms set status='finished' where code=$1`, [room.code]);
    await g.api('replay', room.code, room.players[0].token);
    await g.api('ready', room.code, room.players[1].token, { ready: true });
    const v = await g.api('start', room.code, room.players[0].token);
    assert.deepEqual([v.codeNo, v.round, v.runState], [1, 1, 'racing']);
    assert.deepEqual(v.players.map((p) => p.speed.points), [0, 0]);
    assert.equal((await state()).speedRounds.length, 0);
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

test('admin view: an admin sees the code being played; nobody else does (migrations 037, 039)', async () => {
  const ADMIN = '11111111-1111-4111-8111-111111111111';
  const { db, room, crack, state } = await setup(2);
  try {
    await db.query('insert into public.admins(user_id) values ($1)', [ADMIN]);
    // Exactly what the Edge Function passes on (backend/index.ts): code, id, puzzle, stage.
    const edge = (d) => ({ code: d.code ?? '', id: d.id ?? '', puzzle: Number.isInteger(d.puzzle) ? d.puzzle : null, stage: Number.isInteger(d.stage) ? d.stage : null });
    const peek = async (account, data) => (await db.query('select public.pin_and_spin_admin_peek($1,$2::jsonb) r', [account, JSON.stringify(edge(data))])).rows[0].r;
    const v = await state();
    // What SpeedMatch asks for: { code, puzzle, stage: codeNo }.
    assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, stage: v.codeNo }), { secret: SECRET, puzzle: v.puzzle, round: 1 });
    assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, stage: 2 }), { secret: null }, 'only the code being played');
    await rejects(peek('22222222-2222-4222-8222-222222222222', { code: room.code, puzzle: v.puzzle, stage: 1 }), /Not available/);
    await rejects(peek(null, { code: room.code, puzzle: v.puzzle, stage: 1 }), /Not available/);
    await crack([0]);
    assert.deepEqual(await peek(ADMIN, { code: room.code, puzzle: v.puzzle, stage: 1 }), { secret: null }, 'not after the code ends');
    const src = (await import('node:fs')).readFileSync(new URL('../../src/speed/SpeedMatch.jsx', import.meta.url), 'utf8');
    assert.match(src, /usePeek\([^)]*\{ code: game\.code, puzzle: game\.puzzle, stage: game\.codeNo \}/, 'the screen asks with stage');
  } finally { await db.close(); }
});

test('other phones and the TV are told at once: a locked-in guess, a reveal, a new code (migration 039)', async () => {
  const { db, room, guess, state, nextCode } = await setup(2);
  try {
    const pings = async () => { const n = (await db.query(`select count(*)::int n from realtime.sent where topic=$1`, ['pin-and-spin:' + room.code])).rows[0].n; await db.query('delete from realtime.sent'); return n; };
    await pings();
    await guess(0, WRONG);
    assert.ok(await pings() > 0, 'locked in');
    await guess(1, WRONG);
    assert.equal((await state()).round, 2);
    assert.ok(await pings() > 0, 'reveal');
    await guess(0, SECRET); await guess(1, WRONG); await pings();
    await nextCode();
    assert.ok(await pings() > 0, 'new code');
  } finally { await db.close(); }
});

test('screen helpers: standings, status words, Timed Reveal behavior, events', async () => {
  const { speedStandings, speedRoundStatus, nextRevealAt, canSubmitGuess, guessLimit, nextAttempt, matchEvents, isSimultaneous } = await import('../../src/game/selectors.js');
  const { MODES, SPEED } = await import('../../src/game/constants.js');
  assert.equal(MODES.speed.label, 'Speed Points');
  assert.deepEqual([SPEED.target, SPEED.points, SPEED.others, SPEED.guesses], [60, [10, 7, 5, 3], 1, 4]);
  const players = [
    { id: 'a', name: 'A', speed: { points: 20, totalMs: 9000 } },
    { id: 'b', name: 'B', speed: { points: 31, totalMs: 9000 } },
    { id: 'c', name: 'C', speed: { points: 20, totalMs: 4000 } },
  ];
  assert.deepEqual(speedStandings(players).map((p) => p.id), ['b', 'c', 'a']);
  assert.equal(speedRoundStatus({ speed: { place: 2, roundPoints: 7 } }), 'Cracked it 2nd · +7');
  assert.equal(speedRoundStatus({ submitted: true, speed: {} }), 'Locked in ✓');
  assert.deepEqual([speedRoundStatus({ speed: { place: 1, roundPoints: 10 } }, true), speedRoundStatus({ submitted: true }, true), speedRoundStatus({}, true)], ['1st +10', 'Locked in', 'Thinking'], 'TV short form');
  assert.equal(guessLimit('speed'), 4);
  assert.equal(isSimultaneous('speed'), true);
  const racing = { mode: 'speed', status: 'playing', runState: 'racing', me: 'a', round: 3, codeNo: 2, guesses: [] };
  assert.equal(nextAttempt(racing), 3, 'the guess step, even after a missed clock');
  assert.equal(canSubmitGuess(racing, { busy: false, remainingMs: 1000 }), true);
  assert.equal(canSubmitGuess({ ...racing, runState: 'submitted' }, { busy: false, remainingMs: 1000 }), false);
  assert.equal(canSubmitGuess({ ...racing, runState: 'review' }, { busy: false, remainingMs: null }), false);
  assert.equal(nextRevealAt({ mode: 'speed', status: 'playing', nextRoundAt: '2030-01-01T00:00:08Z' }), Date.parse('2030-01-01T00:00:08Z'));
  assert.equal(nextRevealAt({ mode: 'speed', status: 'playing', deadline: '2030-01-01T00:03:00Z' }), Date.parse('2030-01-01T00:03:00Z'));
  const base = { code: 'X', mode: 'speed', status: 'playing', puzzle: 1, me: 'a', guesses: [] };
  assert.deepEqual(matchEvents({ ...base, codeNo: 1, round: 1 }, { ...base, codeNo: 1, round: 2 }).map((e) => e.type), ['round']);
  assert.deepEqual(matchEvents({ ...base, codeNo: 1, round: 2 }, { ...base, codeNo: 2, round: 1 }).map((e) => e.type), ['speed-code']);
});
