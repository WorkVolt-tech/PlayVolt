import test from 'node:test';import assert from 'node:assert/strict';
import {createLabel,personalResult,resultDetail,imposterNames,practiceResults} from '../src/roundView.js';
import {ROLE_LABELS} from '../src/roundLabels.js';

test('create button names the selected mode in both languages',()=>{
 assert.equal(createLabel('Chaos',{lang:'en'}),'Create Chaos room');
 assert.equal(createLabel('Classic',{practice:true,lang:'en'}),'Create Classic practice room');
 assert.equal(createLabel('Classic',{lang:'fr'}),'Créer une salle Classique');
});

test('personal result line for each role',()=>{
 assert.equal(personalResult({role:'crewmate',base:1,bonus:0}),'✓ You found an imposter!');
 assert.equal(personalResult({role:'crewmate',base:1,bonus:2}),'★ Sole correct accuser!');
 assert.equal(personalResult({role:'crewmate',base:0,bonus:0}),'No correct accusation');
 assert.equal(personalResult({role:'imposter',base:2,bonus:1}),'2 fooled + word bonus');
 assert.equal(personalResult({role:'accomplice',base:1,bonus:2}),'Accomplice protection score');
});

test('score detail matches the server row fields',()=>{
 assert.equal(resultDetail({role:'imposter',votes:3,base:2,bonus:0,mission:1},ROLE_LABELS),'Imposter · 3 votes · 2 fooled · +1 mission');
 assert.equal(resultDetail({role:'crewmate',votes:0,base:1,bonus:2},ROLE_LABELS),'Crewmate · 0 votes · Correct accusation + sole accuser bonus');
});

test('imposter names come from results, including two-imposter games',()=>{
 const players=[{id:'a',name:'Ann'},{id:'b',name:'Bo'},{id:'c',name:'Cy'}];
 assert.deepEqual(imposterNames(players,[{id:'a',role:'crewmate'},{id:'b',role:'imposter'},{id:'c',role:'imposter'}]),['Bo','Cy']);
});

test('practice results use the online row shape',()=>{
 const match={roles:{me:{role:'crewmate'},b:{role:'imposter',objective:null}},allies:{}};
 const rows=practiceResults(match,{me:{total:1,base:1,bonus:0,mission:0},b:{total:0,base:0,bonus:0}},{b:1});
 assert.deepEqual(rows.map(r=>[r.id,r.role,r.votes,r.points]),[['me','crewmate',0,1],['b','imposter',1,0]]);
});
