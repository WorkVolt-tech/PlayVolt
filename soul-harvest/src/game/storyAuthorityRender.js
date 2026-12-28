import {drawEnemyStatus} from './combat/storyVisualRender.js';
import {drawConfirmedAbilities} from './combat/storyAbilityRender.js';
import {drawWeaponShots} from './combat/ranged.js';
// Reuse the actual story renderer without constructing a local combat runtime.
// The old render helpers read shared canvas/camera state; scope those values
// to one synchronous frame and restore them even when an effect fails.
import {ctx as previousCtx,cam,VW,VH,WORLD_W,MAP_H,GROUND,setCtx,setVW,setWorld,S} from './core/state.js';
import {MAPS} from './world/maps.js';
import {level,drawBg,drawPlatform} from './world/level.js';
import {ET,BOSS_TYPE} from './entities/enemyTypes.js';
import {BOSSES,drawHazards} from './entities/bosses.js';
import {Enemy,glow} from './entities/enemy.js';
import {enemyAttackProgress} from './combat/enemyAttackRules.js';
export function originalEnemyType(id){return id==='warden'?BOSS_TYPE:Object.hasOwn(BOSSES,id)?BOSSES[id]:Object.hasOwn(ET,id)?ET[id]:null;}
const finite=(n,d=0)=>Number.isFinite(n)?n:d;
export function createEnemyRenderView(row,type){
 const atk=row.atk&&['windup','active','recover'].every(k=>Number.isFinite(row.atk[k])&&row.atk[k]>0)?{...row.atk}:null;
 const e={...row,type,wx:row.x,size:Math.max(.1,finite(row.size,1)),w:finite(row.w,type.w||24),h:finite(row.h,type.h||40),vx:finite(row.vx),vy:finite(row.vy),animT:finite(row.animT),stateT:finite(row.stateT),dir:row.dir===-1?-1:1,atk,state:!atk&&['windup','active','recover'].includes(row.state)?'chase':row.state||'chase',deathT:finite(row.deathT),rise:finite(row.rise),hitFlash:finite(row.hitFlash),frozen:finite(row.frozen),broken:finite(row.broken),isBoss:!!(row.isBoss||type.isBoss),onGround:!!row.onGround};
 e.phase2=e.isBoss&&e.hp<e.maxHp*.5;e.phase3=e.isBoss&&e.hp<=e.maxHp*.25;e.prog=enemyAttackProgress(e);
 return e;
}
// a lasting sprite for each co-op enemy, although its view is rebuilt every frame
const spriteOwners=new Map();
function spriteOwner(key){let o=spriteOwners.get(key);if(!o){if(spriteOwners.size>160)spriteOwners.clear();spriteOwners.set(key,o={});}return o;}
export function drawOriginalStoryScene(canvasCtx,s,camera,width){
 const m=MAPS[s.map];if(!m)return;
 const prior={ctx:previousCtx,x:cam.x,y:cam.y,vw:VW,w:WORLD_W,h:MAP_H,g:GROUND,theme:level.theme,clash:S.clash};
 setCtx(canvasCtx);setVW(width);setWorld(m.w,m.h,m.floor);cam.x=camera.x;cam.y=camera.y;level.theme=m.theme;S.clash=null;
 try{
  canvasCtx.save();try{drawBg();canvasCtx.translate(0,-Math.round(camera.y));
   for(const p of s.terrain||[])if(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.w>0&&p.h>=0)drawPlatform({...p,wx:p.x});
   drawHazards(s.hazards||[],{particles:false});
   for(const row of s.enemies||[]){
    const type=originalEnemyType(row.typeId);if(!type?.draw)continue;
    const e=createEnemyRenderView(row,type);if(row.key)e.spriteOwner=spriteOwner(s.map+':'+row.key+':'+row.typeId);if(e.isBoss&&m.boss)e.bossDef=m.boss;
    const lock=(s.clashes||[]).find(c=>c.enemyKey===row.key&&!c.result);S.clash=lock?{...lock,e}:null;
    canvasCtx.save();try{Enemy.prototype.draw.call(e);drawEnemyStatus(canvasCtx,e,e.wx-cam.x);if(!e.dead&&!e.hidden&&e.atk?.swing&&type.fx)type.fx(e,e.wx-cam.x);}finally{canvasCtx.restore();}
   }
   S.clash=null;drawConfirmedAbilities(s.fighters);
   drawWeaponShots(s.fighters.flatMap(f=>(f.shots||[]).filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&o.r>0).map(o=>({...o,trail:o.trail||[],aoe:o.aoe||0}))));
   for(const o of s.enemyShots||[]){if(!Number.isFinite(o.wx)||!Number.isFinite(o.y)||!Number.isFinite(o.r)||o.r<=0||o.wx<cam.x-80||o.wx>cam.x+width+80||o.y<cam.y-80||o.y>cam.y+VH+80)continue;
    const x=o.wx-cam.x,r=Math.min(100,o.r),col=/^#[0-9a-f]{6}$/i.test(o.col||'')?o.col:'#bb55ff';
    canvasCtx.save();canvasCtx.globalCompositeOperation='lighter';glow(x,o.y,col,r*1.6,.8);canvasCtx.fillStyle=col;canvasCtx.beginPath();canvasCtx.arc(x,o.y,r,0,Math.PI*2);canvasCtx.fill();canvasCtx.fillStyle='#ffffff';canvasCtx.beginPath();canvasCtx.arc(x,o.y,r*.4,0,Math.PI*2);canvasCtx.fill();canvasCtx.restore();
   }
  }finally{canvasCtx.restore();}
 }finally{setCtx(prior.ctx);setVW(prior.vw);setWorld(prior.w,prior.h,prior.g);cam.x=prior.x;cam.y=prior.y;level.theme=prior.theme;S.clash=prior.clash;}
}
