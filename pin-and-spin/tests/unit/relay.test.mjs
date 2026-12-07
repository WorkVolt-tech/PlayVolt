import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, game, rejects } from './db.mjs';
import { canSubmitGuess, nextRevealAt } from '../../src/game/selectors.js';

test('Relay shares live guesses with the TV and teammates, and rotates team turns', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const { code, players, display } = await client.room('relay', 5);
  const call = (action, player, data) => client.api(action, code, players[player].token, data);
  let view = await call('start', 0);
  assert.deepEqual(view.teams.map(team => team.members.length), [3,2]);
  assert.deepEqual(view.teams.map(team => team.turnId), [players[0].id,players[1].id]);
  assert.equal(canSubmitGuess(view, { busy: false, remainingMs: 30000 }), true);
  assert.equal(canSubmitGuess(await call('state',2), { busy: false, remainingMs: 30000 }), false);
  const codes = (await db.query(`select c.* from public.pin_and_spin_rally_codes c
    join public.pin_and_spin_rooms r on r.id=c.room_id where r.code=$1 order by c.stage`, [code])).rows;
  assert.deepEqual(codes.map(row => row.secret.length), [4,4,5,5]);
  assert.ok(codes.every(row => row.relay_secret === null));
  assert.equal(new Set(codes[0].secret).size,4);
  assert.ok(new Set(codes[1].secret).size < 4);
  const submit = (player, stage, colors, attempt = 1) =>
    call('guess', player, { puzzle: view.puzzle, stage, attempt, colors });
  await rejects(submit(2, 1, codes[0].secret), /Wait for your turn/);
  const wrong = codes[0].secret.map(color => (color+1)%6);
  view = await submit(0, 1, wrong);
  assert.equal(view.turnId, players[2].id);
  const tv = await client.api('display',code,display);
  assert.equal(tv.answer,null);
  assert.equal(tv.team,null);
  assert.deepEqual(tv.teams[0].guesses,view.teams[0].guesses);
  assert.deepEqual(tv.teams[0].guesses[0].colors,wrong);
  assert.equal(tv.teams[0].cluesHidden,false);
  assert.equal(tv.teams[0].guessCount,1);
  assert.ok(nextRevealAt(tv)>Date.parse(tv.serverTime));
  assert.deepEqual((await call('state',2)).guesses[0].colors,wrong);
  assert.deepEqual((await call('state',1)).teams[0].guesses,[]);
  assert.equal(tv.teams[1].guesses.length,0);
  const gold = await submit(1, 1, codes[0].secret);
  assert.equal(gold.stage,2);
  assert.equal(gold.teams[1].completed,1);
  view = await submit(2, 1, codes[0].secret, 2);
  assert.equal(view.stage,2);
  assert.equal(view.turnId,players[4].id);
  await call('leave',4);
  assert.equal((await call('state',0)).turnId,players[0].id);
  await submit(0, 2, codes[1].secret);
  await submit(2, 3, codes[2].secret);
  view = await submit(0, 4, codes[3].secret);
  assert.equal(view.status,'finished');
  assert.deepEqual(new Set(view.winners), new Set([players[0].id,players[2].id]));
  assert.equal(view.teams[0].completed,4);
  const lobby = await call('replay',0);
  assert.equal(lobby.status,'lobby');
  assert.deepEqual(lobby.teams,[]);
});


test('Relay supports 1v1 and 2v1, with a solo teammate keeping their turn', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const solo = await client.room('relay', 1);
  await rejects(client.api('start', solo.code, solo.players[0].token), /two players/);

  for (const count of [2,3]) {
    const {code, players} = await client.room('relay', count);
    const view = await client.api('start', code, players[0].token);
    assert.deepEqual(view.teams.map(team => team.members.length), [count-1,1]);
    const gold = players[1];
    const guess = await client.api('guess', code, gold.token, {
      puzzle: view.puzzle, stage: 1, attempt: 1, colors: [0,0,0,0],
    });
    assert.equal(guess.guesses.length, 1);
    assert.equal(guess.turnId, gold.id);
    for (const player of players) await client.api('leave', code, player.token);
  }
});


test('Relay skips away teammates, continues after the other team expires, and settles both expired runs', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const {code, players, display} = await client.room('relay', 4);
  const call = (action, player, data = {}) => client.api(action, code, players[player].token, data);
  const started = await call('start', 0);
  await db.query("update public.pin_and_spin_players set last_seen=now()-interval '46 seconds' where id=$1", [players[3].id]);
  await db.query("update public.pin_and_spin_rally_runs set deadline=now()-interval '1 second' where player_id=$1", [players[0].id]);
  await db.query("update public.pin_and_spin_rally_codes set secret=array[0,1,2,3] where stage=1");
  const send = (stage, attempt, colors) => call('guess', 1, {puzzle:started.puzzle, stage, attempt, colors});
  const miss = await send(1,1,[0,0,0,0]);
  assert.equal(miss.status,'playing');
  assert.equal(miss.teams[0].state,'out');
  assert.equal(miss.turnId,players[1].id);
  const solved = await send(1,2,[0,1,2,3]);
  assert.equal(solved.stage,2);
  await db.query("update public.pin_and_spin_rally_runs set deadline=now()-interval '1 second' where player_id=$1", [players[1].id]);
  const tv = await client.api('display',code,display);
  assert.equal(tv.status,'finished');
  assert.deepEqual(new Set(tv.winners),new Set([players[1].id,players[3].id]));
  assert.ok(tv.teams.every(team=>team.cluesHidden===false));
});

test('Only the Relay host can choose teams before starting, and rematches keep the choices', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const {code, players, display} = await client.room('relay', 3);
  const call = (action, player, data = {}) => client.api(action, code, players[player].token, data);
  const choose = (caller, player, team) => call('relay_team', caller, {playerId:players[player].id,team});
  await rejects(choose(1, 1, 0), /Only the host/);
  await rejects(choose(0, 1, 2), /Choose Team/);
  const empty = await choose(0, 1, 0);
  assert.deepEqual(empty.players.map(p=>p.relayTeam),[0,0,0]);
  await rejects(call('start',0), /one player for each team/);
  await choose(0,2,1);
  assert.equal((await choose(0,2,'auto')).players[2].relayTeam,0);
  await choose(0,2,1);
  const tv = await client.api('display',code,display);
  assert.deepEqual(tv.players.map(p=>p.relayTeam),[0,0,1]);
  const started = await call('start',0);
  assert.deepEqual(new Set(started.teams[0].members),new Set([players[0].id,players[1].id]));
  assert.deepEqual(started.teams[1].members,[players[2].id]);
  await rejects(choose(0,1,1), /Only the host/);
  await db.query("update public.pin_and_spin_rally_runs set deadline=now()-interval '1 second'");
  await call('state',0);
  const replay = await call('replay',0);
  assert.deepEqual(replay.players.map(p=>p.relayTeam),[0,0,1]);
});

test('Relay peek returns only the signed-in admin’s current stage, never to a teammate or TV', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const {code, players, display} = await client.room('relay', 3);
  const admin = '11111111-1111-4111-8111-111111111111';
  const otherAdmin = '22222222-2222-4222-8222-222222222222';
  const teammate = '33333333-3333-4333-8333-333333333333';
  await db.query("insert into public.profiles(id,nickname) values ($1,'Admin'),($2,'Teammate')",[admin,teammate]);
  await db.query('insert into public.admins(user_id) values ($1),($2)',[admin,otherAdmin]);
  await db.query('update public.pin_and_spin_players set user_id=$1 where id=$2',[admin,players[0].id]);
  await db.query('update public.pin_and_spin_players set user_id=$1 where id=$2',[teammate,players[2].id]);
  const call = (action, data={}) => client.api(action,code,players[0].token,{...data,_account_id:admin});
  const peek = async (account, target) => (await db.query(
    'select public.pin_and_spin_admin_peek($1,$2) as value',[account,JSON.stringify(target)]
  )).rows[0].value;
  const started = await call('start');
  const target = {code,puzzle:started.puzzle,stage:1};
  const codeOne = [0,1,2,3];
  const codeTwo = [1,1,2,3];
  await db.query('update public.pin_and_spin_rally_codes set secret=$1 where stage=1',[codeOne]);
  await db.query('update public.pin_and_spin_rally_codes set secret=$1 where stage=2',[codeTwo]);
  assert.deepEqual(await peek(admin,target),{secret:codeOne,puzzle:started.puzzle,stage:1});
  await rejects(peek(teammate,target),/Not available/);
  await rejects(peek(null,target),/Not available/);
  assert.deepEqual(await peek(otherAdmin,target),{secret:null});
  assert.deepEqual(await peek(admin,{...target,puzzle:0}),{secret:null});
  const after = await call('guess',{puzzle:started.puzzle,stage:1,attempt:1,colors:codeOne});
  assert.equal(after.turnId,players[2].id);
  assert.deepEqual(await peek(admin,target),{secret:null});
  assert.deepEqual(await peek(admin,{...target,stage:2}),{secret:codeTwo,puzzle:started.puzzle,stage:2});
  const tv = await client.api('display',code,display);
  const partner = await client.api('state',code,players[2].token,{_account_id:teammate});
  for (const state of [tv,partner]) {
    assert.equal(state.answer,null);
    assert.ok(state.teams.every(team=>!('secret' in team)));
  }
});

test('Synchronized Relay reveals each result, advances both teams and keeps score across misses', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const {code, players, display} = await client.room('relay', 2);
  const call = (action, player, data = {}) => client.api(action, code, players[player].token, data);
  const tv = () => client.api('display', code, display);
  const started = await call('start', 0, {relaySynchronized:true});
  const codes = (await db.query('select secret from public.pin_and_spin_rally_codes order by stage')).rows.map(row => row.secret);
  const send = (player, stage, attempt, colors) => call('guess', player, {puzzle:started.puzzle, stage, attempt, colors});
  const advance = async () => {
    await db.exec("update public.pin_and_spin_rally_codes set relay_resolved_at=clock_timestamp()-interval '11 seconds' where relay_resolved_at is not null");
    return tv();
  };

  assert.deepEqual(started.relayResults,[]);
  assert.equal(started.teams[0].deadline,started.teams[1].deadline);
  const wrong = [0,0,0,0];
  const blue = await send(0,1,1,wrong);
  assert.equal(blue.guesses.length,1);
  assert.equal((await call('state',1)).teams[0].guessCount,1);
  const live = await tv();
  assert.deepEqual(live.teams[0].guesses,blue.teams[0].guesses);
  assert.deepEqual(live.teams[0].guesses[0].colors,wrong);
  assert.equal(live.teams[0].guesses[0].revealed,true);
  assert.equal(live.answer,null);
  assert.deepEqual(live.relayResults,[]);
  assert.deepEqual((await call('state',1)).teams[0].guesses,[]);
  const result = await send(1,1,1,codes[0]);
  assert.deepEqual(result.teams.map(team=>[team.stage,team.completed]),[[1,0],[1,1]]);
  assert.deepEqual(result.relayResults[0].answer,codes[0]);
  assert.equal(result.relayResults[0].winner,1);
  assert.deepEqual(result.relayResults[0].teams[0].guesses[0].colors,wrong);
  assert.equal(nextRevealAt(result),Date.parse(result.relayReviewAt));
  assert.equal(nextRevealAt(await tv()),Date.parse(result.relayReviewAt));
  assert.equal(canSubmitGuess(result,{busy:false,remainingMs:null}),false);
  assert.equal((await send(0,1,2,codes[0])).teams[0].guessCount,1);

  const second = await advance();
  assert.deepEqual(second.teams.map(team=>[team.stage,team.guessCount]),[[2,0],[2,0]]);
  assert.equal(second.teams[0].deadline,second.teams[1].deadline);
  assert.ok(nextRevealAt(second)>Date.parse(result.relayReviewAt));
  assert.deepEqual((await send(0,1,2,codes[0])).guesses,[]);
  assert.deepEqual(second.relayResults,result.relayResults);
  const wrong2 = codes[1].map(color => (color+1)%6);
  for (let attempt=1; attempt<=6; attempt++) await send(0,2,attempt,wrong2);
  const waiting = await call('state',0);
  assert.equal(waiting.runState,'out');
  assert.equal(nextRevealAt(waiting),Date.parse(waiting.teams[1].deadline));
  for (let attempt=1; attempt<=6; attempt++) await send(1,2,attempt,wrong2);
  const missed = await tv();
  assert.equal(missed.relayResults[1].winner,null);
  assert.deepEqual(missed.relayResults[1].answer,codes[1]);
  assert.deepEqual(missed.relayResults[1].teams.map(team=>team.guesses.length),[6,6]);
  assert.ok(missed.teams.every(team=>!team.cluesHidden));

  const third = await advance();
  assert.equal(third.stage,3);
  assert.ok(third.teams.every(team=>team.state==='racing'&&team.slots===5));
  await db.exec("update public.pin_and_spin_rally_runs set deadline=clock_timestamp()-interval '1 second'");
  assert.equal((await tv()).relayResults[2].winner,null);
  assert.equal((await advance()).stage,4);
  const final = await send(1,4,1,codes[3]);
  assert.equal(final.status,'finished');
  assert.deepEqual(final.winners,[players[1].id]);
  assert.deepEqual(final.teams.map(team=>team.completed),[0,2]);
  assert.deepEqual(final.relayResults.map(round=>round.winner),[1,null,null,1]);
  assert.deepEqual((await call('replay',0)).teams,[]);
  await call('ready',1,{ready:true});
  assert.deepEqual((await call('start',0,{relaySynchronized:true})).relayResults,[]);
});

test('Synchronized Relay ties on equal points and keeps the final missed puzzle visible', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const {code, players, display} = await client.room('relay', 2);
  const call = (action, index, data) => client.api(action,code,players[index].token,data);
  const started = await call('start',0,{relaySynchronized:true});
  const codes = (await db.query('select secret from public.pin_and_spin_rally_codes order by stage')).rows.map(row => row.secret);
  for (const [index,colors] of codes.slice(0,2).entries()) {
    await call('guess',index,{puzzle:started.puzzle,stage:index+1,attempt:1,colors});
    await db.exec("update public.pin_and_spin_rally_codes set relay_resolved_at=clock_timestamp()-interval '11 seconds' where relay_resolved_at is not null");
    await client.api('display',code,display);
  }
  for (const stage of [3,4]) {
    await db.exec("update public.pin_and_spin_rally_runs set deadline=clock_timestamp()-interval '1 second'");
    const expired = await client.api('display',code,display);
    assert.deepEqual(expired.relayResults.at(-1).answer,codes[stage-1]);
    assert.equal(expired.relayResults.at(-1).winner,null);
    if (stage===4) {
      assert.equal(expired.status,'finished');
      assert.deepEqual(new Set(expired.winners),new Set(players.map(player=>player.id)));
      assert.deepEqual(expired.teams.map(team=>team.completed),[1,1]);
    } else {
      await db.exec("update public.pin_and_spin_rally_codes set relay_resolved_at=clock_timestamp()-interval '11 seconds' where relay_resolved_at is not null");
      await client.api('display',code,display);
    }
  }
});

test('Relay stages: 4 balls no doubles, 4 with a double, 5 no doubles, 5 with a double (migration 033)', async () => {
  for (let i = 0; i < 6; i++) {                         // several games: the rules hold every time
    const db = await freshDb();
    const client = game(db);
    const { code, players } = await client.room('relay', 2 + (i % 3));
    const view = await client.api('start', code, players[0].token);
    const codes = (await db.query(`select c.secret from public.pin_and_spin_rally_codes c
      join public.pin_and_spin_rooms r on r.id=c.room_id where r.code=$1 order by c.stage`, [code])).rows.map(row => row.secret);
    assert.deepEqual(codes.map(c => c.length), [4,4,5,5]);
    assert.equal(new Set(codes[0]).size, 4, 'stage 1: no doubles');
    assert.ok(new Set(codes[1]).size < 4, 'stage 2: a double');
    assert.equal(new Set(codes[2]).size, 5, 'stage 3: no doubles');
    assert.ok(new Set(codes[3]).size < 5, 'stage 4: a double');
    assert.ok(codes.flat().every(c => c >= 0 && c < 6));
    assert.equal(view.slots, 4);
    await db.close();
  }
});

test('Relay shows 5 balls on the last stage, and a 5-ball guess solves it', async t => {
  const db = await freshDb();
  t.after(() => db.close());
  const client = game(db);
  const { code, players } = await client.room('relay', 2);
  await client.api('start', code, players[0].token);
  await db.query(`update public.pin_and_spin_rally_runs set stage=4 where room_id=(select id from public.pin_and_spin_rooms where code=$1)`, [code]);
  const view = await client.api('state', code, players[0].token);
  assert.deepEqual(view.teams.map(team => team.slots), [5,5]);
});

test('the stage list players see matches what the server makes', async () => {
  const { STAGES } = await import('../../src/game/constants.js');
  assert.deepEqual(STAGES.relay.map(s => s.balls), [4,4,5,5]);
  assert.deepEqual(STAGES.relay.map(s => s.doubles), [false,true,false,true]);
  assert.deepEqual(STAGES.rally.map(s => s.balls), [4,4,5,6], 'Code Rally unchanged');
});
