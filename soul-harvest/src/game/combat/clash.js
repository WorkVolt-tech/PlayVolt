import {drawClashVisual} from './clashVisuals.js';
// Blade lock: when swings meet, mash Attack to win the push.
import {CLASH_PUSH,bladesMeet,swingsMeetRules,startClashRules,endClashRules,tapClashRules,stepClashRules} from './clashRules.js';
export {CLASH_PUSH};
import { primaryLabel } from '../controls.js';
import { S, VH, VW, cam, ctx, floatTexts, particles, shake } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';

// ── blade lock (sword clash) ──────────────────────
// When the knight's swing meets an enemy's sword swing, time freezes into a clash: mash Attack to push.
// First to drive the lock all the way to the other end wins: Win → the enemy is BROKEN (stunned ~1.8 s, takes +50% damage);
// Lose → knocked back, dazed and hurt. If neither side breaks through in time, both are thrown apart. Dash to disengage.
export function dizzy(x, y, t) {
  ctx.save(); ctx.fillStyle = '#ffdd55'; ctx.font = '9px serif'; ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) { const a = t * .12 + i * 2.1; ctx.fillText('✦', x + Math.cos(a) * 10, y + Math.sin(a) * 3); }
  ctx.restore();
}
export function tryClash(e){return !S.clash&&bladesMeet(player,e)&&startClash(e);}
export function swingsMeet(e){return !S.clash&&swingsMeetRules(player,e);}
export function startClash(e){S.clash=startClashRules(player,e);flash('#ffffff',.5,6);S.hitStop=0;return true;}
export function clashTap(){if(!tapClashRules(S.clash,S.ATK.trait.clashPow,endClash))return;for(let i=0;i<3;i++)addPart(S.clash.cx,S.clash.y,Math.random()<.5?'#ffd27a':'#ffffff',1,3);}
export function updateClash(dt){
 const c=S.clash;if(!c)return;
 if(!stepClashRules(player,c,dt,endClash))S.clash=null;
 if(!c.result&&Math.random()<.25)addPart(c.cx+(Math.random()-.5)*6,c.y,Math.random()<.5?'#ffaa33':'#ffeeaa',1,2.5);
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life--;if(p.life<=0)particles.splice(i,1);else{p.wx+=p.vx;p.y+=p.vy;p.vy+=.08;}}
 for(let i=floatTexts.length-1;i>=0;i--){floatTexts[i].y+=floatTexts[i].vy;floatTexts[i].life--;if(floatTexts[i].life<=0)floatTexts.splice(i,1);}
 if(S.flashAlpha>0)S.flashAlpha-=.03;
}
export function clashDodge(){if(S.clash&&!S.clash.result)endClash('escape');}
export function endClash(result){
 const c=S.clash;if(!c||!endClashRules(player,c,result,(d,x)=>player.takeDmg(d,x)))return;const e=c.e;
 if(result==='escape'){floatTxt(player.x,player.y-44,'DISENGAGE','#9fd4ff');addPart(c.cx,c.y,'#9fd4ff',8,4);return;}
 shake.t=Math.max(shake.t,10);S.hitStop=90;for(let i=0;i<4;i++)addPart(c.cx,c.y,'#ffffff',6,9);
 if(result==='draw')floatTxt(c.cx,c.y-26,'STALEMATE','#d8d0c0');
 else if(result==='win'){floatTxt(e.wx,e.y-e.h/2-20,'BROKEN!','#ffdd55');flash('#ffffff',.35);}
 else floatTxt(player.x,player.y-50,'OVERPOWERED','#ff5566');
}
export function drawClash(){const coarse=window.matchMedia&&matchMedia('(pointer:coarse)').matches;drawClashVisual(S.clash,{ctx,worldToScreen,cam,VW,VH,key:coarse?'B':primaryLabel(S.binds,'attack'),dk:coarse?'X':primaryLabel(S.binds,'dash')});}
