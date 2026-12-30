// Internal trusted mastery execution. The shared factory owns moves and damage;
// only the server selects enemy generations and advances the delayed queue.
import {createMeleeMasteryActions} from '../game/combat/meleeMasteryActions.js';
export function createStoryMeleeMastery({fighter, moves,targets,terrain,hitEnemy,wave,bolt,visual=null}){
 if(typeof hitEnemy!=='function'||typeof targets!=='function'||typeof wave!=='function')throw Error('trusted mastery context required');
 let seq=0,queue=[];
 const rules=createMeleeMasteryActions({player:fighter,moves:()=>moves,targets,platforms:()=>terrain.platforms,wave,hitEnemy,bolt,ghost:visual?.ghost,onVisualStrike:(x,y)=>visual?.mastery(moves.type,'strike',x,y,fighter.dir),addPart:visual?.particle,text:visual?.text,
  targetRef:e=>{if(typeof e.key!=='string')throw Error('missing enemy generation');return e.key;},
  resolveTarget:key=>targets().find(e=>e.key===key)||null,
  schedule:(ms,event)=>queue.push({remaining:ms,seq:seq++,event})});
 function advance(dt){
  if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid mastery step');
  if(fighter.dead||fighter.connected===false){queue=[];return;}
  // Browser game.later processes due timers in reverse insertion order.
  for(let i=queue.length-1;i>=0;i--){const q=queue[i];if((q.remaining-=dt)<=0){queue.splice(i,1);rules.execute(q.event);}}
 }
 return {...rules,advance,cancel:()=>{queue=[];},snapshot:()=>JSON.parse(JSON.stringify({seq,queue}))};
}
