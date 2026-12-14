// Original enemy attack state machine and blade collision, shared by story runtimes.
import {sweep,ptsHitRect} from './blade.js';
export function comboLimit(phase,elite=false){return elite?2:phase===3?4:phase===2?3:2;}
const mix=(a,b,t)=>a+(b-a)*t;
const easeOut=t=>1-(1-t)*(1-t);
export function enemyAttackProgress(e){
 const a=e.atk;if(!a)return 0;
 const dur=e.state==='windup'?a.windup:e.state==='active'?a.active:a.recover;
 return Math.min(1,e.stateT/dur);
}
export function enemySwingAngle(e,rest=.9,raise=-2.3,follow=1.35){
  const a = e.atk; if (!a || !a.swing) return rest + Math.sin(e.animT * .06) * .05;
  const p = e.prog;
  if (e.state === 'windup') return mix(rest, raise, easeOut(p));
  if (e.state === 'active') return mix(raise, follow, easeOut(p));
  return mix(follow, rest, p);
}
export function beginEnemyAttack(e,atk){
    const slow = e.phase3?.82:e.phase2?.9:1;
    if(!e.chaining){
      e.comboCount=1;e.comboGoal=1;
      if((e.isBoss||e.mutationId==='berserker')&&!atk.noCombo&&e.comboRest<=0&&atk.box&&!atk.untilLand){
        e.comboGoal=comboLimit(e.combatPhase,!e.isBoss);
      }
    }
    const tempo=e.mutationId==='berserker'?.88:1;
    e.atk = { ...atk, windup: Math.max(320,atk.windup * slow * tempo), recover:Math.max(180,atk.recover), original:atk };
    if(e.mutationId==='phantom'&&!e.chaining&&e.onGround&&e.toPlayer().dist>100&&e.toPlayer().dist<240){
      // A short, visible advance rather than an invulnerable teleport.
      e.vx=e.dir*5;
    }
    e.state = 'windup'; e.stateT = 0; e.hitDone = false; e.sharedAttackSent=false; e.bladePrev = null; e.attackContacts=Object.create(null); e.face();
    if (atk.onWindup) atk.onWindup(e);
  }
export function advanceEnemyAttack(e,dt,{onActive=()=>false,random=Math.random}={}){
    const a = e.atk;if(!a){e.state='chase';e.stateT=0;e.blade=null;e.bladePrev=null;return;} e.stateT += dt;
    if (e.state === 'windup') {
      if (a.track) e.face();
      if (a.windupMove) a.windupMove(e, e.prog); else if (e.onGround || e.type.flying) e.vx *= .7;
      if (e.stateT >= a.windup) { e.state = 'active'; e.stateT = 0; if (a.onStart) a.onStart(e); }
      e.traceBlade();
    } else if (e.state === 'active') {
      if (a.move) a.move(e, e.prog, dt);
      e.traceBlade();
      if(onActive(e,a)===true||e.dead||e.atk!==a||e.state!=='active')return;
      if (e.stateT >= a.active && !a.untilLand) { e.state = 'recover'; e.stateT = 0; if (a.onEnd) a.onEnd(e); }
    } else {
      e.vx *= .8; if (e.type.flying) e.vy *= .85;
      if (a.recoverMove) a.recoverMove(e, e.prog);
      const {dist,dy}=e.toPlayer();
      if(e.comboCount<e.comboGoal&&e.stateT>=Math.min(a.recover,350)&&dist<120&&Math.abs(dy)<90&&!e.hidden&&!a.noCombo&&!a.untilLand){
        const pool=(e.type.comboPool?.(e)||Object.values(e.type.attacks||{})).filter(x=>x.box&&!x.untilLand&&!x.noCombo&&x!==a.original&&x.active<=500&&x.windup>=250&&x.recover>=250&&!x.onLand);
        const next=pool[(e.comboCount-1)%Math.max(1,pool.length)]||a.original;
        e.comboCount++;e.chaining=true;e.begin(next);e.chaining=false;return;
      }
      if (e.stateT >= a.recover) {
        const chained=e.comboCount>1;
        e.state='chase';e.atk=null;e.comboCount=0;e.comboGoal=1;
        e.cool=chained?Math.max(1000,e.type.rest||700):(e.type.rest||700)*(e.phase3?.75:e.phase2?.85:1)*(.85+random()*.3);
        if(chained)e.comboRest=e.cool;
      }
    }
  }
export function traceEnemyBlade(e,angle=enemySwingAngle){
    const b = e.type.blade, a = e.atk;
    if (!b || !a || !a.swing) { e.bladePrev = null; return; }
    const k = e.size || 1;                                      // elites are drawn bigger: so is their blade
    const pose = { x: e.wx + e.dir * b.px * k, y: e.y + b.py * k, a: angle(e, b.rest, b.raise, b.follow), ext: 0 };
    const late = e.state === 'windup' && a.windup - e.stateT < 130;
    if (e.state === 'active' || late) e.blade = sweep(e.bladePrev, pose, { dir: e.dir, arm: b.arm * k, r0: (b.r0 || 2) * k, r1: b.len * k, hook: (b.hook || 0) * k });
    e.bladePrev = pose;
  }
export function attackBoxOverlap(b,p){
 return b.x-b.w/2<p.x+p.w/2&&b.x+b.w/2>p.x-p.w/2&&b.y-b.h/2<p.y+p.h/2&&b.y+b.h/2>p.y-p.h/2;
}
export function enemyStrikeContacts(e,a,p){
 if(!a.box)return false;
 if(a.swing&&e.type.blade){
  if(e.blade&&ptsHitRect(e.blade,p.x,p.y,p.w,p.h,2))return true;
  return e.stateT>a.active*.25&&attackBoxOverlap({x:e.wx+e.dir*(e.w/2+8),y:e.y,w:20+e.w*.3,h:e.h*.8},p);
 }
 const b=a.box(e);return !!b&&attackBoxOverlap(b,p);
}
// One attempt per seat per strike, including blocked/dodged contacts, matching solo hitDone.
export function resolvePartyEnemyContacts(e,a,party,resolve){
 e.attackContacts??=Object.create(null);
 const tracked=e.atk===a;
 for(const p of party){
  if(e.dead||(tracked&&e.atk!==a))return true;
  if(!p||p.id==null||p.map!==e.map||p.connected===false||p.dead||!(p.hp>0))continue;
  const key='seat:'+String(p.id);
  if(Object.hasOwn(e.attackContacts,key))continue;
  const box={x:p.x,y:p.y+(p.crouching?8:0),w:18,h:p.crouching?20:34};
  if(!enemyStrikeContacts(e,a,box))continue;
  e.attackContacts[key]=true;
  // Adapter must enforce guard/dodge/clash/element and return trusted outcome.
  if(resolve(e,p,Math.round(a.dmg*e.dmgMul))===true)return true;
  e.hitDone=true; // original repeated-strike and on-contact abilities observe this
  if(e.dead||(tracked&&e.atk!==a))return true;
 }
 return false;
}
