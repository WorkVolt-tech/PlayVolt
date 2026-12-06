import test from 'node:test';
import assert from 'node:assert/strict';
import {stampRoom,snapshotElapsed,remainingTurnMs,expectedMoveVersion,isExpiredGuestSession} from '../src/roomTiming.js';
import {speedRoundState} from '../src/speedRound.js';

test('clock estimates use monotonic time and half request latency',()=>{
 const raw={serverNow:'2026-01-01T00:00:00Z',turnDeadline:'2026-01-01T00:01:00Z'};
 const game=stampRoom(raw,100,300);
 assert.equal(snapshotElapsed(game,1300),1100);
 assert.equal(remainingTurnMs(game,1300),58900);
 assert.equal(remainingTurnMs(game,60300),0);
 assert.equal(raw.clockReceivedAt,undefined);
 assert.equal(remainingTurnMs({}),null);
});
test('new snapshot corrects drift, including after reconnect',()=>{
 const game=stampRoom({serverNow:'2026-01-01T00:00:20Z',turnDeadline:'2026-01-01T00:01:00Z'},900,1100);
 assert.equal(remainingTurnMs(game,1100),39900);
});
test('every move carries the match, round, sequence, seat and deadline',()=>{
 assert.deepEqual(expectedMoveVersion({matchNumber:3,roundNumber:4,moveCount:8,turnSeat:2,turnDeadline:'deadline'}),
  {expectedMatch:3,expectedRound:4,expectedMove:8,expectedTurn:2,expectedDeadline:'deadline'});
});
test('expired guest errors are separate from transient network errors',()=>{
 assert.equal(isExpiredGuestSession(new Error('Guest session expired; start a new guest session')),true);
 assert.equal(isExpiredGuestSession(new Error('Your play session has expired')),true);
 assert.equal(isExpiredGuestSession(new Error('Failed to fetch')),false);
 assert.equal(isExpiredGuestSession(new Error('This room does not exist or has expired')),false);
});
test('speed round does not wait for departed seats, but retains historical order',()=>{
 const game={mode:'speed',status:'playing',players:[{seat:1},{seat:2,left:true},{seat:3}],
  speedPlayedSeats:[1,2],speedOrder:[{seat:1,place:1},{seat:2,place:2}]};
 const active=speedRoundState(game,3);
 assert.equal(active.playerCount,2);assert.equal(active.playedCount,1);assert.equal(active.canSubmit,true);
 assert.equal(active.currentOrder.length,2);
 assert.equal(speedRoundState(game,2).canSubmit,false);
});
