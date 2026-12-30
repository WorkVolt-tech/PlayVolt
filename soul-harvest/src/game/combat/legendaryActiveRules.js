// Original refined legendary effects, shared by solo and trusted server.
import {THORN_TIMING,createThornCast,stepThornCast} from './thornRules.js';
import {BLOOD_TIMING,createBloodCast,stepBloodCast} from './bloodRules.js';
import {createAshCast,stepAshCast,refreshAshBurn} from './ashRules.js';
import {enemyContact,wallContact} from '../loot/soulCombatChecks.js';
import {VOID_TIMING,createVoidCast,stepVoidCast} from './voidRules.js';
import {SUN_TIMING,createSunCast,stepSunCast} from './sunRules.js';
import {RIME_TIMING,createRimeCast,stepRimeCast} from './rimeRules.js';
import {STORM_TIMING,createStormCast,stepStormCast} from './stormRules.js';
import {ROT_TIMING,createRotCast,stepRotCast} from './rotRules.js';
import {GRAVE_TIMING,graveTargets,createGraveCast,stepGraveCast} from './graveRules.js';
export const LEGENDARY_ACTIVE_IDS=Object.freeze(["legendary_soul_grave","legendary_soul_rot","legendary_soul_storm","legendary_soul_rime","legendary_soul_sun","legendary_soul_void","legendary_soul_ash","legendary_soul_blood","legendary_soul_thorn"]);
export function createLegendaryEffect(id,g,k,{player,visible,zap,addPart=()=>{},burst=()=>{},flash=()=>{},updateHP=()=>{},floatTxt=()=>{},surfaceAt,groundAt,pushOutSolids,platforms,worldWidth,ground,bloodMult,setStatus=(e,key,value)=>{e[key]=value;}}){
 const WORLD_W=worldWidth,GROUND=ground;
 switch(id){
 case 'legendary_soul_grave': {
 if(!graveTargets(player,g.enemies).length)return false;
 const state=createGraveCast(Math.round((22+g.spellPow)*k*1.45));
 return {state,
  update(dt){
   // Keep the effect alive briefly after its final pulse so its confirmed hit can be rendered.
   if(this.finished){state.elapsed+=dt;return state.elapsed-this.finished<300;}
   const active=stepGraveCast(state,dt,player,g.enemies,{
    canCast:()=>!player.dead&&player.hp>0&&!(player.stunT>0)&&!(player.stonePose&&!player.stonePose.done),
    hit:(e,d)=>zap(e,d,'#b5b2df'),
    heal:n=>{if(n>0&&!player.dead){player.hp=Math.min(player.maxHp,player.hp+n);updateHP();floatTxt(player.x,player.y-48,'+'+n+' HP','#55ff99');}},
    onContact:e=>burst(e.wx,e.y,['#b5b2df','#dd77dd','#ffd0e8'],6,3)
   });
   if(!active)this.finished=state.elapsed;
   return true;
  },

 };}
 case 'legendary_soul_rot': {
 const target=g.enemies.filter(e=>!e.dead&&!e.hidden).sort((a,b)=>Math.abs(a.wx-player.x)-Math.abs(b.wx-player.x))[0];
 if(!target)return false;
 const d=Math.round((12+g.spellPow*.7)*k*1.45);
 const state=createRotCast({
  casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total:3*d,
  groundY:x=>surfaceAt(x,target.y)
 });
 return {state,
  finished:null,
  update(dt){
   if(this.finished!==null){state.elapsed+=dt;return state.elapsed-this.finished<300;}
   const live=stepRotCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    heightAboveGround:e=>state.y-(e.y+e.h/2),
    hit:(e,damage)=>{const before=e.hp;zap(e,damage,'#b4db56');return {damage:Math.max(0,before-e.hp),guarded:false};},
    // Preserve the prior venom pool's three-stack damage rate as a single dose; refreshing never stacks.
    poison:(e,duration)=>{setStatus(e,'poison',{t:duration,n:1,d:3*Math.max(2,Math.round(d*.15)),k:e.poison?.k||0});},
    onPulse:st=>burst(st.x,st.y-8,['#7acc2a','#b4db56','#3a6a14'],12,3),
    onContact:e=>addPart(e.wx,e.y,'#b4db56',5,2)
   });
   if(!live)this.finished=state.elapsed;
   return true;
  },

 };}
 case 'legendary_soul_storm': {
 const target=visible(g).filter(e=>!e.hidden).sort((a,b)=>Math.hypot(a.wx-player.x,a.y-player.y)-Math.hypot(b.wx-player.x,b.y-player.y))[0];
 if(!target)return false;
 // Keep the former first-target enhanced chain damage as the total column budget.
 const total=Math.max(8,Math.round((38+g.spellPow)*k*1.45));
 const state=createStormCast({casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total});
 return {state,
  update(dt){
   return stepStormCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#6edbff');return {damage:Math.max(0,before-e.hp)};},
    onStrike:c=>burst(c.x,surfaceAt(c.x,target.y)-8,['#ffffff','#6edbff','#88ccff'],12,4),
    onContact:e=>burst(e.wx,e.y-6,['#ffffff','#6edbff','#88ccff'],8,4)
   });
  },

 };}
 case 'legendary_soul_rime': {
 const target=visible(g).filter(e=>!e.hidden).sort((a,b)=>Math.hypot(a.wx-player.x,a.y-player.y)-Math.hypot(b.wx-player.x,b.y-player.y))[0];
 if(!target)return false;
 const total=Math.round((14+g.spellPow)*k*1.45);
 const state=createRimeCast({casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total,groundY:x=>surfaceAt(x,target.y)});
 return {state,
  update(dt){
   return stepRimeCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    heightAboveGround:e=>state.y-(e.y+e.h/2),
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#b6e9ff');return {damage:Math.max(0,before-e.hp),guarded:false};},
    freeze:(e,ms)=>{e.frozen=Math.max(e.frozen||0,ms);},
    thaw:e=>{e.frozen=0;},
    onPhase:(p,st)=>burst(st.x,st.y-8,['#ffffff','#b6e9ff','#88ddff'],p.kind==='frost'?12:24,4),
    onContact:(e,d,p,shattered)=>{burst(e.wx,e.y,['#ffffff','#bfeaff','#88ddff'],shattered?18:8,4);if(shattered)floatTxt(e.wx,e.y-46,'SHATTER','#b6e9ff');}
   });
  },

 };}
 case 'legendary_soul_sun': {
 const total=Math.round((26+g.spellPow)*k*1.45);
 const state=createSunCast({casterX:player.x,casterY:player.y,dir:player.dir,minX:0,maxX:WORLD_W,total,slope:g.aimUp?-220/300:0});
 const undead=/Skeleton|Ghost|Wraith|Ghoul|Husk|Bones|Walker|Necromancer|Caller|Witch|Wisp/;
 return {state,
  update(dt){
   return stepSunCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    hit:(e,d)=>{const before=e.hp;zap(e,Math.round(d*(undead.test(e.type?.label||'')?1.6:1)),'#fff0b0');return {damage:Math.max(0,before-e.hp)};},
    onPhase:()=>flash('#332a00',.2),
    onContact:e=>burst(e.wx,e.y,['#ffffff','#ffe08a','#fff0b0'],8,4)
   });
  },

 };}
 case 'legendary_soul_void': {
 const target=g.enemies.filter(e=>!e.dead&&!e.hidden&&(e.wx-player.x)*player.dir>-20&&Math.abs(e.wx-player.x)<480).sort((a,b)=>Math.abs(a.wx-player.x)-Math.abs(b.wx-player.x))[0];
 const total=Math.round((30+g.spellPow*1.1)*k*1.45);
 const state=createVoidCast({casterX:player.x,casterY:player.y,targetX:target?target.wx:player.x+player.dir*200,minX:0,maxX:WORLD_W,total});
 return {state,
  update(dt){
   return stepVoidCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    pullFactor:e=>e.isBoss?0:1,
    // Small substeps reuse the original solid collision resolver instead of teleporting through walls.
    move:(e,dx)=>{
     const count=Math.max(1,Math.ceil(Math.abs(dx)/4)),step=dx/count;
     for(let i=0;i<count;i++){
      e.wx=Math.max(e.w/2,Math.min(WORLD_W-e.w/2,e.wx+step));
      const contact=pushOutSolids(e,'wx');
      if(contact.wall)break;
     }
    },
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#c0a0ff');return {damage:Math.max(0,before-e.hp)};},
    onCollapse:st=>burst(st.x,st.y,['#8a2aff','#2a0848','#e0b0ff'],32,7),
    onContact:e=>burst(e.wx,e.y,['#d0a0ff','#8a2aff'],10,4)
   });
  },

 };}
 case 'legendary_soul_ash': {
 const perBolt=Math.round((30+g.spellPow)*k*1.45);
 const state=createAshCast({x:player.x,y:player.y,dir:player.dir,total:8*perBolt,aimUp:g.aimUp});
 return {state,
  update(dt){
   return stepAshCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    wall:(ax,ay,bx,by)=>Math.min(wallContact(platforms,ax,ay,bx,by),by>GROUND-2&&ay<=GROUND-2?(GROUND-2-ay)/(by-ay):Infinity),
    contact:(e,ax,ay,bx,by)=>enemyContact(e,ax,ay,bx,by,7,7),
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#ef9b61');return {damage:Math.max(0,before-e.hp),guarded:false};},
    // Story DOT uses its existing 500ms tick; refresh one dose, never stack.
    burn:(e,duration,d)=>{setStatus(e,'burn',refreshAshBurn(e.burn,duration,Math.max(1,Math.round(d*.1))));},
    onImpact:p=>burst(p.x,p.y,['#ff6600','#ef9b61','#ffdd66'],12,5)
   });
  },

 };}
 case 'legendary_soul_blood': {
 const total=Math.round((38+g.spellPow)*k*1.45*bloodMult());
 const state=createBloodCast({dir:player.dir,total});
 return {state,
  update(dt){
   return stepBloodCast(state,dt,player,g.enemies,{
    active:()=>!player.dead&&player.hp>0&&!(player.stunT>0)&&!(player.stonePose&&!player.stonePose.done)&&!(player.frozen>0),
    clearPath:(ax,ay,bx,by)=>wallContact(platforms,ax,ay,bx,by)>1,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#ff4466');return {damage:Math.max(0,before-e.hp)};},
    onSlash:p=>burst(p.x+state.dir*30,p.y,['#cc0033','#880018','#ff6688'],8,3),
    onContact:e=>burst(e.wx,e.y,['#cc0033','#ff6688'],6,3)
   });
  },

 };}
 case 'legendary_soul_thorn': {
 const total=Math.round((20+g.spellPow)*k*1.45);
 const state=createThornCast({x:player.x,footY:player.y+player.h/2,dir:player.dir,minX:0,maxX:WORLD_W,total,
  surface:(x,y)=>{const floor=surfaceAt(x,y);return groundAt(x,floor)?floor:null;}
 });
 if(!state.phases.some(p=>p.valid))return false;
 return {state,
  update(dt){
   return stepThornCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    feet:e=>e.y+e.h/2,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#9aff7a');return {damage:Math.max(0,before-e.hp),guarded:false};},
    root:e=>{e.stun=Math.max(e.stun||0,900);e.vy=Math.min(e.vy||0,-3);},
    onErupt:p=>burst(p.x,p.y-8,['#3a6a1a','#9eda72','#c4f5a2'],12,3),
    onContact:e=>burst(e.wx,e.y,['#5aaa3a','#9eda72'],6,3)
   });
  },

 };}
 default:return false;
 }
}
