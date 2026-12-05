import test from 'node:test';
import assert from 'node:assert/strict';
import {powerHintVisible,lobbyStartBlocker,playerStatus,localPlayerCounts} from '../src/playView.js';
import {MODE_COPY,modeName,modeSummary} from '../src/modeCopy.js';

test('power hint visibility is always a boolean (regression: stray "0" under the turn bar)', () => {
  const v = powerHintVisible({compact:true,myTurn:true,powerChoice:'drop',doublePending:0});
  assert.equal(v,false);
  assert.equal(typeof v,'boolean');
  assert.equal(powerHintVisible({compact:true,myTurn:true,powerChoice:'drop',doublePending:2}),true);
  assert.equal(powerHintVisible({compact:true,myTurn:true,powerChoice:'bomb',doublePending:0}),true);
  assert.equal(powerHintVisible({compact:true,myTurn:false,powerChoice:'bomb',doublePending:0}),false);
  assert.equal(powerHintVisible({compact:false,myTurn:false,powerChoice:'drop',doublePending:0}),true);
});

const p = (seat,extra={}) => ({seat,name:'P'+seat,ready:true,online:true,...extra});

test('lobby start blocker explains why Start is disabled', () => {
  assert.match(lobbyStartBlocker({mode:'classic',players:[p(1)]}),/one more player/);
  assert.match(lobbyStartBlocker({mode:'team',players:[p(1),p(2),p(3)]}),/4, 6 or 8/);
  assert.equal(lobbyStartBlocker({mode:'classic',players:[p(1),p(2,{online:false})]}),'P2 is away');
  assert.equal(lobbyStartBlocker({mode:'classic',players:[p(1),p(2,{ready:false})]}),'Waiting for P2 to ready up');
  assert.equal(lobbyStartBlocker({mode:'classic',players:[p(1),p(2,{ready:false}),p(3,{ready:false}),p(4,{ready:false})]}),
    'Waiting for P2, P3 and 1 more to ready up');
  assert.equal(lobbyStartBlocker({mode:'team',players:[p(1),p(2),p(3),p(4)]}),'');
});

test('lobby start blocker matches the previous Start button rule', () => {
  const rooms=[
    {mode:'classic',players:[p(1),p(2)]},
    {mode:'classic',players:[p(1),p(2,{ready:false})]},
    {mode:'classic',players:[p(1),p(2,{online:false})]},
    {mode:'team',players:[p(1),p(2),p(3),p(4),p(5)]},
    {mode:'team',players:[p(1),p(2),p(3),p(4),p(5),p(6)]},
  ];
  for(const room of rooms){
    const old=room.players.length<2||(room.mode==='team'&&![4,6,8].includes(room.players.length))||room.players.some(x=>!x.ready||x.online===false);
    assert.equal(Boolean(lobbyStartBlocker(room)),old);
  }
});

test('player status in the Info tab', () => {
  const game={status:'playing',mode:'classic',turnSeat:2};
  assert.equal(playerStatus(game,p(2)),'▶ Playing now');
  assert.equal(playerStatus(game,p(1)),'Online');
  assert.equal(playerStatus(game,p(1,{eliminated:true})),'Out');
  assert.equal(playerStatus({...game,status:'lobby'},p(1,{ready:false})),'Not ready');
  assert.equal(playerStatus(game,{seat:3,name:'Local'}),'');
});

test('every mode has one name, summary and detailed rule', () => {
  for(const mode of ['classic','speed','territory','elimination','collapse','chaos','power','gravity','team']){
    assert.ok(MODE_COPY[mode].name&&MODE_COPY[mode].summary&&MODE_COPY[mode].details,mode);
  }
  assert.equal(modeName('unknown'),'Classic');
  assert.equal(modeSummary('collapse'),MODE_COPY.collapse.summary);
});

test('local games offer 2–8 players, and equal teams for Team Battle', () => {
  assert.deepEqual(localPlayerCounts('classic'),[2,3,4,5,6,7,8]);
  assert.deepEqual(localPlayerCounts('team'),[4,6,8]);
  assert.deepEqual(localPlayerCounts('speed'),[]);
});
