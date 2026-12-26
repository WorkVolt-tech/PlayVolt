import {describe,expect,it} from 'vitest';
import {describeField,type AthleteSpec} from '../fieldScene';
import {samplePresentationFrame} from '../playback';
import {simulatePlay} from '../../shared/specialTeams';
import {openingDown} from '../../shared/realism';
import {sheetFor,spriteFrame,spritePose,type SpriteManifest,type SpriteSheet} from './spriteSheetPack';

const sheet=(key:string):SpriteSheet=>({key,url:key+'.png',frameWidth:64,frameHeight:64,yards:2.4,poses:{stand:[0],run:[1,2,3,4],carry:[5],prone:[6],dive:[7],throw:[8],block:[9],catch:[10],jump:[11]}});
const athletes=()=>{const m=openingDown(),out:AthleteSpec[]=[];
 for(const [call,def] of [['inside-run','zone'],['short-pass','man'],['play-action','blitz']] as const){
  const r=simulatePlay(m,call,def,3,{alignmentSeed:3});
  for(let t=0;t<=r.frames.at(-1)!.tick;t+=1)out.push(...describeField(samplePresentationFrame(r.frames,t,r.events),m,false).athletes);}
 return out;};

describe('sprite-sheet art pack (Step 95)',()=>{
 it('picks a pose for every athlete description of real plays',()=>{
  const seen=new Set(athletes().map(spritePose));
  for(const pose of ['stand','run','carry','prone','throw'])expect(seen.has(pose as never)).toBe(true);
 });
 it('cycles run frames with the stride and stays on the sheet',()=>{
  const s=sheet('all'),runs=athletes().filter(a=>spritePose(a)==='run');
  const frames=new Set(runs.map(a=>spriteFrame(s,a)));
  expect(frames.size).toBeGreaterThan(1);for(const f of frames)expect(s.poses.run).toContain(f);
 });
 it('falls back to the stand frame when a sheet has no frames for the pose',()=>{
  const s:SpriteSheet={...sheet('min'),poses:{stand:[3]}};
  for(const a of athletes().slice(0,200))expect(spriteFrame(s,a)).toBe(3);
 });
 it('uses the role sheet before the team sheet before the shared one',()=>{
  const m:SpriteManifest={id:'t',all:sheet('all'),team:{away:sheet('away')},role:{QB:sheet('qb')}};
  const a=athletes()[0];
  expect(sheetFor(m,{...a,role:'QB',team:'away'})!.key).toBe('qb');
  expect(sheetFor(m,{...a,role:'WR',team:'away'})!.key).toBe('away');
  expect(sheetFor(m,{...a,role:'WR',team:'home'})!.key).toBe('all');
 });
});
