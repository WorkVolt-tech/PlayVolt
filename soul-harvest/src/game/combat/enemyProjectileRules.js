// Original enemy projectile travel and contact order, independent of browser state.
import {ptsNearPoint} from './blade.js';
import {attackBoxOverlap} from './enemyAttackRules.js';
export function createEnemyShot(e,ang,speed,opts){return { wx: e.wx + Math.cos(ang) * 14, y: e.y - 8 + Math.sin(ang) * 14, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, dmg: 12, col: '#bb55ff', life: 220, homing: 0, ...opts };}
export function advanceEnemyShot(o,target,{surfaceAt,ground,width,onLand=o=>o.onLand?.(o)}){
      if (o.homing && target) { const want = Math.atan2(target.y - 12 - o.y, target.x - o.wx), cur = Math.atan2(o.vy, o.vx), sp = Math.hypot(o.vx, o.vy);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const na = cur + Math.max(-o.homing, Math.min(o.homing, d)); o.vx = Math.cos(na) * sp; o.vy = Math.sin(na) * sp; }
      if (o.grav) o.vy += o.grav;                                     // lobbed shots arc; rollers run along the floor
      o.wx += o.vx; o.y += o.vy; o.life--; if (o.spin) o.rot = (o.rot || 0) + o.vx * .08;
      if (o.grav && o.vy > 0) {
        const fl = surfaceAt(o.wx, o.y - o.vy - o.r) - o.r;
        if (o.y >= fl) { o.y = fl; if (o.roll) { o.vy = 0; o.grav = 0; } else { o.life = 0; onLand(o); } }
      }
      if (o.y > ground + 4 || o.wx < 0 || o.wx > width) o.life = 0;

}
export function enemyShotCut(o,ab){
 return !!ab&&(ab.pts?ptsNearPoint(ab.pts,o.wx,o.y,o.r+4):
 attackBoxOverlap({x:ab.wx,y:ab.y,w:ab.w,h:ab.h},{x:o.wx,y:o.y,w:o.r*2,h:o.r*2}));
}
export function enemyShotHits(o,p){
 return attackBoxOverlap(p,{x:o.wx,y:o.y,w:o.r*1.6,h:o.r*1.6});
}
export function stepEnemyShots(shots,{target,contacts,surfaceAt,ground,width,onLand=o=>o.onLand?.(o),onCut=()=>{},onHit=()=>{}}){
 for(const o of shots){
  advanceEnemyShot(o,target(o),{surfaceAt,ground,width,onLand});
  // Original solo order allows a slash to cut a shot even on its final frame.
  const players=contacts(o);
  const cutter=players.find(p=>enemyShotCut(o,p.atkBox));
  if(cutter){o.life=0;onCut(o,cutter);continue;}
  if(o.life>0){
   const victim=players.find(p=>enemyShotHits(o,p.box));
   if(victim){o.life=0;onHit(o,victim);}
  }
 }
 for(let i=shots.length-1;i>=0;i--)if(shots[i].life<=0)shots.splice(i,1);
}
// Trusted server adapter. Preserve single-contact consumption of a projectile;
// nearest contact wins, stable seat ID resolves exact ties. No client damage.
export function storyShotContacts(o,map,party){
 const seen=new Set();
 return party.filter(p=>{
  if(!p||p.id==null||p.map!==map||p.connected===false||p.dead||!(p.hp>0)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||seen.has(String(p.id)))return false;
  seen.add(String(p.id));return true;
 }).sort((a,b)=>{
  const da=(a.x-o.wx)**2+(a.y-o.y)**2,db=(b.x-o.wx)**2+(b.y-o.y)**2;
  return da-db||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
 }).map(p=>({player:p,atkBox:p.atkBox,box:{x:p.x,y:p.y+(p.crouching?8:0),w:18,h:p.crouching?20:34}}));
}
