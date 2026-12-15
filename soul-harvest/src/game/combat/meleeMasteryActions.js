// Original eight melee mastery techniques and eight ultimates.
// Timed effects carry target references supplied by the environment; the
// server uses generation keys, while the browser uses original objects.
import {formFoesNear} from './offensiveEffectRules.js';
export const MELEE_MASTERY_TYPES=Object.freeze(['sword','greatsword','axe','scythe','daggers','spear','gauntlets','whip']);
export function createMeleeMasteryActions({player,moves,targets,platforms,wave,hitEnemy,schedule,targetRef,resolveTarget,bolt,ghost=()=>{},addPart=()=>{},impact=()=>{},flash=()=>{},text=()=>{},onVisualStrike=()=>{}}){
 const finisherDmg=()=>{const c=moves().combo;return c[c.length-1].dmg;};
 const foesNear=(r,n=99)=>formFoesNear(targets(),player.x,player.y,r,n);
 function hurt(e,d,col){if(e.dead)return;d=Math.max(1,Math.round(d));e.lastWeapon=moves().type;hitEnemy(e,d);text(e.wx,e.y-34,'-'+d,col);e.hitFlash=Math.max(e.hitFlash||0,90);}
 function move(o) {
  const d = { id: 'tech', oy:0, dur: 420, a0: 120, a1: 260, dmg: finisherDmg(), lunge: 3, from: -1.5, to: 1.2, kb: 6, stop: 70, shake: 5, blade: moves().combo[0].blade, heavy: true, ...o };
  player.atk = { def: d, t: 0, hit: new Set(), lunged: false, prev: {} }; player.atkBox = null; player.buffer = 0; player.queued=0;
  player.iframes = Math.max(player.iframes, 250);                       // a technique starts with a moment of safety
}

 function dash(dist, dmgv, col) {
  const x0 = player.x; let x = x0; const dir = player.dir;
  for (let s = 0; s < dist; s += 6) { const nx = x + dir * 6; if (platforms().some(q => q.kind === 'solid' && !q.off && !q.spirit && nx > q.wx && nx < q.wx + q.w && player.y > q.y && player.y - 10 < q.y + q.h)) break; x = nx; }
  const lo = Math.min(x0, x), hi = Math.max(x0, x);
  for (const e of targets()) if (!e.dead && e.wx > lo - 12 && e.wx < hi + 12 && Math.abs(e.y - player.y) < 50) hurt(e, dmgv, col);
  for (let i = 0; i < 5; i++) ghost({ x: x0 + (x - x0) * i / 5, y: player.y, dir, life: 12 });
  player.x = x; player.iframes = Math.max(player.iframes, 350);
}

 const TECH = {
  sword() { move({ from: 1.3, to: -2.8, dmg: finisherDmg() * 1.6, launch: true }); player.vy = Math.min(player.vy, -6); },
  greatsword() { move({ dur: 620, a0: 260, a1: 360, from: -2.9, to: 1.6, dmg: finisherDmg() * 1.5, onCut: () => { wave(1, 220, finisherDmg() * .9, '#e8d8b0'); wave(-1, 220, finisherDmg() * .9, '#e8d8b0'); impact(10); } }); },
  axe() { move({ dur: 760, a0: 80, a1: 700, from: -1.57, to: 10.99, dmg: finisherDmg() * .9, rehit: 230, lunge: 0 }); },
  scythe() { for (const e of foesNear(160)) if (!e.isBoss) e.vx += Math.sign(player.x - e.wx) * 7; move({ dur: 520, a0: 140, a1: 360, from: 2.9, to: -1.2, blade: moves().combo[0].blade * 1.3, dmg: finisherDmg() * 1.3 }); },
  daggers() { dash(190, finisherDmg() * 1.4, '#cc88ff'); move({ dur: 260, a0: 40, a1: 140, from: -1.8, to: 1.3, both: true, dmg: finisherDmg() * .8, lunge: 0 }); },
  spear() { dash(170, finisherDmg() * 1.5, '#e8e0c8'); move({ dur: 360, a0: 60, a1: 200, from: .05, to: 0, thrust: 30, dmg: finisherDmg() * 1.3, lunge: 0 }); },
  gauntlets() { move({ dur: 420, a0: 120, a1: 220, from: 1.3, to: -1.7, thrust: 8, dmg: finisherDmg() * 1.8, launch: true }); for (const e of foesNear(85)) { hurt(e, finisherDmg() * 1.5, '#ffd27a'); if (!e.isBoss && !e.type.armor) e.vy = -8; } player.vy = Math.min(player.vy, -5); },
  whip() { move({ dur: 1420, a0: 110, a1: 1310, from: -Math.PI/2, to: -Math.PI/2+Math.PI*10, whipStyle:'spin', blade: 105, dmg: finisherDmg() * .85, rehit: 400, stun: 1300, kb: 1, stop: 22, shake: 4, lunge: 0 }); },
};
 const ULT = {
  sword() { move({ dur: 1000, a0: 60, a1: 900, from: -1.57, to: 11, dmg: finisherDmg() * 1.1, rehit: 140, lunge: 0, onCut: () => { wave(player.dir, 320, finisherDmg() * 2, '#ff6a7a', 30); } }); flash('#330000', .3); },
  greatsword() { move({ dur: 900, a0: 520, a1: 640, from: -3, to: 1.65, dmg: finisherDmg() * 3, onCut: () => { wave(1, 520, finisherDmg() * 2, '#ffd27a', 30); wave(-1, 520, finisherDmg() * 2, '#ffd27a', 30); impact(16); flash('#332200', .35); } }); },
  axe() { move({ dur: 760, a0: 300, a1: 420, from: -2.9, to: 1.7, blade: moves().combo[0].blade * 1.7, dmg: finisherDmg() * 4, exec: true }); },
  scythe() { move({ dur: 1100, a0: 100, a1: 1000, from: -1.57, to: 11, blade: moves().combo[0].blade * 1.9, dmg: finisherDmg() * 1.6, rehit: 300, lunge: 0 }); },
  daggers() { const ts=foesNear(320,6);ts.forEach((e,i)=>schedule(i*110,{kind:'daggerStrike',target:targetRef(e)})); },
  spear() { const ts=foesNear(420,8);for(let i=0;i<8;i++){const e=ts[i%Math.max(1,ts.length)];schedule(i*80,{kind:'spearRain',index:i,target:e?targetRef(e):null});} },
  gauntlets() { move({ dur: 1300, a0: 60, a1: 1150, from: .2, to: .0, thrust: 12, dmg: finisherDmg() * .55, rehit: 75, lunge: 0, both: true, onCut: () => { for (const e of foesNear(90)) { if (!e.isBoss) e.vy = -10; hurt(e, finisherDmg() * 3, '#ffd27a'); } } }); },
  whip() { for (const e of foesNear(280, 6)) { if (!e.isBoss) e.vx += Math.sign(player.x - e.wx) * 9; e.stun = Math.max(e.stun || 0, 2200); onVisualStrike(e.wx,e.y);hurt(e, finisherDmg() * 2.2, '#c89aff'); addPart(e.wx, e.y, '#c89aff', 8, 4); } impact(6); },
};
 function run(kind,type){if(!MELEE_MASTERY_TYPES.includes(type)||moves().type!==type)throw Error('invalid melee mastery action');(kind==='technique'?TECH:ULT)[type]();if(player.atk?.def.id==='tech')player.atk.def.masteryAction=kind+':'+type;}
 function execute(event){
  if(event.kind==='daggerStrike'){
   const e=resolveTarget(event.target);if(!e||e.dead)return;
   ghost({x:player.x,y:player.y,dir:player.dir,life:12});player.x=e.wx-player.dir*20;player.iframes=Math.max(player.iframes,300);
   onVisualStrike(e.wx,e.y);hurt(e,finisherDmg()*2.5,'#cc88ff');addPart(e.wx,e.y,'#cc88ff',8,5);
  }else if(event.kind==='spearRain'){
   if(!Number.isInteger(event.index)||event.index<0||event.index>7)throw Error('invalid spear rain index');
   const e=event.target===null?null:resolveTarget(event.target);
   const x=e?e.wx:player.x+player.dir*(60+event.index*40);
   if(typeof bolt!=='function')throw Error('spear rain projectile adapter required');
   bolt(x,player.y-300,0,16,finisherDmg()*2);
  }else throw Error('unknown melee mastery event');
 }
 return {technique:type=>run('technique',type),ultimate:type=>run('ultimate',type),execute};
}
