// Original blade-lock mechanics. Presentation and multiplayer ownership are adapters.
import {ptsMeet} from './blade.js';
// Only these melee weapon types support blade locks. Other families retain normal combat.
const CLASH_WEAPONS=new Set(['greatsword','sword','daggers','axe','scythe']);
export const canBladeClash=type=>CLASH_WEAPONS.has(type);
export const activeClash=c=>Boolean(c&&!c.result);
export const clashEnemyLocked=(c,e)=>activeClash(c)&&c.e===e;
export const CLASH_PUSH={skeleton:.17,blood_knight:.3,boss:.36};
export function bladesMeet(p,e){
 if(!p.atkBox||e.dead||e.hidden||e.clashCD>0||!e.atk||!e.atk.swing||!e.atk.box)return false;
 const late=e.state==='windup'&&e.atk.windup-e.stateT<130;
 return (e.state==='active'||late)&&!e.hitDone&&!!p.atkBox.pts&&!!e.blade&&ptsMeet(p.atkBox.pts,e.blade,9)&&Math.sign(e.wx-p.x)===p.dir;
}
export function swingsMeetRules(p,e){
 const a=p.atk;
 return !e.dead&&!e.hidden&&e.clashCD<=0&&!!a&&a.def.id!=='plunge'&&a.t>=a.def.a0*.4&&a.t<=a.def.a1+40&&p.dir===-e.dir&&Math.sign(e.wx-p.x)===p.dir;
}
export function startClashRules(p,e){
 const side=Math.sign(e.wx-p.x)||p.dir;p.dir=side;e.dir=-side;
 const kind=e.isBoss?'boss':e.type.armor?'blood_knight':'skeleton';
 const c={e,v:.5,t:0,max:3200,push:CLASH_PUSH[kind]*(e.phase2?1.15:1),taps:0,pop:0,x:(p.x+e.wx)/2,y:p.y-28,side,cx:(p.x+e.wx)/2,name:e.isBoss?(e.name||e.type.label||'BOSS').toUpperCase():e.type.armor?'BLOOD KNIGHT':'SKELETON',result:null,endT:0};
 p.atk=null;p.atkBox=null;p.vx=0;return c;
}
export function endClashRules(p,c,result,damage){
 if(c.result)return false;
 const e=c.e,side=c.side;c.result=result;c.endT=result==='escape'?220:450;
 e.clashCD=2500;e.state='chase';e.atk=null;e.cool=Math.max(e.cool||0,600);
 if(result==='escape'){Object.assign(p,{dashing:true,sliding:false,dashDir:-side,dashT:150,dodgeT:300,dodged:false,dashCD:450,atk:null,atkBox:null});e.vx=side*2;}
 else if(result==='draw'){p.vx=-side*5;e.vx=side*5;}
 else if(result==='win'){if(e.isBoss){e.breakCount=(e.breakCount||0)+1;e.breakDecay=10000;e.broken=Math.max(650,1400-(e.breakCount-1)*250);}else e.broken=1800;e.vx=side*(e.isBoss?4:7);e.hitFlash=200;p.vx=-side*2.5;}
 else if(result==='lose'){p.iframes=0;p.dodgeT=0;damage(Math.round((e.isBoss?24:e.type.armor?20:11)*1.2),e.wx);p.stunT=650;}
 return true;
}
export function tapClashRules(c,power,end){
 if(!c||c.result)return false;c.v=Math.min(1,c.v+.065*(power||1));c.taps++;c.pop=1;if(c.v>=1)end('win');return true;
}
export function stepClashRules(p,c,dt,end,move=(o,key,x)=>{o[key]=x;}){
 c.t+=dt;c.pop=Math.max(0,c.pop-dt/120);
 if(c.result){c.endT-=dt;return c.endT>0;}
 const e=c.e,side=c.side,shift=(c.v-.5)*26;
 move(p,'x',p.x+(c.x-side*22+side*shift-p.x)*.3);move(e,'wx',e.wx+(c.x+side*(e.w/2+14)+side*shift-e.wx)*.3);
 p.dir=side;e.dir=-side;p.animT++;e.animT++;c.cx=p.x+side*26;
 c.v-=c.push*dt/1000*(1+c.t/6000);
 if(c.v>=1)end('win');else if(c.v<=0)end('lose');else if(c.t>=c.max)end('draw');
 return true;
}
