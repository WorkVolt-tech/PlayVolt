// Rot Bomb story balance is explicit; its arc and terminal cloud preserve the prior duel refinement.
// Coordinates here use the story world's down-positive Y axis.
import {enemyContact,wallContact} from '../loot/soulCombatChecks.js';
export const ROT_BOMB_STORY=Object.freeze({speed:6,launchVy:-6,gravity:.35,life:1600,radius:9,cloudRadius:90,duration:3000,period:500});
export function rotBombContact(m,ax,ay,bx,by,{targets,platforms,ground,width,eligible=e=>!e.dead&&!e.hidden}){
 let fraction=wallContact(platforms,ax,ay,bx,by),target=null;
 const floor=ground-2;
 if(by>=floor&&by>ay)fraction=Math.min(fraction,Math.max(0,(floor-ay)/(by-ay)));
 // Descending contact with actual one-way platforms, in addition to solid walls.
 if(by>ay)for(const p of platforms){if(p.off||p.kind!=='plat')continue;const f=(p.y-2-ay)/(by-ay),x=ax+(bx-ax)*f;if(f>=0&&f<=1&&x>=p.wx&&x<=p.wx+p.w)fraction=Math.min(fraction,f);}
 if(bx<0&&bx<ax)fraction=Math.min(fraction,(0-ax)/(bx-ax));
 if(bx>width&&bx>ax)fraction=Math.min(fraction,(width-ax)/(bx-ax));
 for(const e of targets){if(!eligible(e)||m.hit.has(e))continue;const f=enemyContact(e,ax,ay,bx,by,m.r,m.r);if(f<fraction){fraction=f;target=e;}}
 return Number.isFinite(fraction)&&fraction>=0&&fraction<=1?{fraction,target}:null;
}
export function createRotBombCloud(x,y,damage){return {x,y,damage,elapsed:0,next:ROT_BOMB_STORY.period};}
export function stepRotBombCloud(c,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden,poison,hit}){
 if(!active()||c.elapsed>=ROT_BOMB_STORY.duration)return false;
 c.elapsed=Math.min(ROT_BOMB_STORY.duration,c.elapsed+dt);
 if(c.elapsed+1e-7>=c.next){c.next+=ROT_BOMB_STORY.period;for(const e of targets){if(!active())return false;if(eligible(e)&&Math.hypot(e.wx-c.x,e.y-c.y)<ROT_BOMB_STORY.cloudRadius){poison(e,c.damage*.25);hit(e,Math.round(c.damage*.2));}}}
 return c.elapsed+1e-7<ROT_BOMB_STORY.duration;
}
