import {describe,it,expect} from 'vitest';
import {openRoom,choosePlay,expireRoom,projectRoom,nextRound} from './matchRoom';
const start=()=>openRoom({offense:'a',defense:'b'},1000,2000);
const choose=(room:ReturnType<typeof start>,who:string,play:string,requestId='one',now=1500,round=1)=>choosePlay(room,who,{round,requestId,play},now);
describe('authoritative play selection',()=>{
 it('rejects duplicate seats and nonmembers',()=>{
   expect(()=>openRoom({offense:'a',defense:'a'},0)).toThrow('INVALID_SEATS');
   expect(()=>choose(start(),'stranger','inside-run')).toThrow('NOT_SEATED');
 });
 it('keeps opponent and spectator choices private until both lock',()=>{
   const first=choose(start(),'a','short-pass');
   expect(projectRoom(first,'a').ownPlay).toBe('short-pass');
   expect(projectRoom(first,'b').ownPlay).toBeNull();
   expect(projectRoom(first).revealed).toBeNull();
   expect(JSON.stringify(projectRoom(first,'b'))).not.toContain('short-pass');
   const locked=choose(first,'b','man');
   expect(locked.phase).toBe('locked');
   expect(projectRoom(locked).revealed).toEqual({offense:'short-pass',defense:'man'});
   expect(locked.version).toBe(2);
 });
 it('rejects wrong play, stale round and changed duplicate request',()=>{
   expect(()=>choose(start(),'a','zone')).toThrow('INVALID_PLAY');
   expect(()=>choose(start(),'a','short-pass','one',1500,2)).toThrow('STALE_ROUND');
   const first=choose(start(),'a','short-pass');
   expect(choose(first,'a','short-pass')).toBe(first);
   expect(()=>choose(first,'a','inside-run')).toThrow('REQUEST_CONFLICT');
   expect(()=>choose(first,'a','inside-run','two')).toThrow('ALREADY_LOCKED');
 });
 it('locks exactly at the deadline with deterministic fallback and preserves existing pick',()=>{
   const first=choose(start(),'a','short-pass');
   expect(expireRoom(first,2999)).toBe(first);
   expect(()=>choose(first,'b','man','one',3000)).toThrow('SELECTION_CLOSED');
   const locked=expireRoom(first,3000);
   expect(locked.picks).toEqual({offense:'short-pass',defense:'zone'});
   expect(expireRoom(locked,5000)).toBe(locked);
   expect(choose(locked,'a','short-pass','one',5000)).toBe(locked);
 });
 it('handles no selections and prevents premature round advance',()=>{
   expect(()=>nextRound(start(),3000)).toThrow('ROUND_NOT_LOCKED');
   const locked=expireRoom(start(),3000);
   expect(locked.picks).toEqual({offense:'inside-run',defense:'zone'});
   const next=nextRound(locked,3100);
   expect(next.round).toBe(2);
   expect(next.version).toBe(2);
   expect(next.picks).toEqual({});
   expect(()=>choose(next,'a','short-pass','one',3200)).toThrow('STALE_ROUND');
 });
});
