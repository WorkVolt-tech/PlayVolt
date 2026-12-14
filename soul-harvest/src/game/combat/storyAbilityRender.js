import {drawMasteryCharge} from './masteryChargeVisuals.js';
import {drawClassBuffs,drawAscendedBuffs} from './classBuffVisuals.js';
import {drawSpecialClassVisual} from './specialClassVisuals.js';
import {drawStoryWeaponEffect} from '../loot/storyWeaponEffectRender.js';
import {drawBaseSoulVisual} from './baseSoulVisuals.js';
import {drawCreatureSoulVisual} from './creatureSoulVisuals.js';
// Client-only rendering of server-confirmed ability poses. No effect updates or hit logic.
import {drawLegendaryVisual} from './legendaryVisuals.js';
import {drawSummons} from './summons.js';
import {drawWeaponShots} from './ranged.js';
import {ctx,cam,VH} from '../core/state.js';
import {worldToScreen} from '../core/util.js';
import {glow} from '../entities/enemy.js';
import {drawBat,jagged,strokePts} from './skills.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const color=c=>typeof c==='string'&&/^#[0-9a-f]{3,8}$/i.test(c)?c:'#bdaaff';
export function drawConfirmedArt(c,o,toScreen=x=>x){
 if(!(o.ms>0)||!Number.isFinite(o.t))return;
 const k=clamp(o.t/o.ms,0,1),x=toScreen(o.x),y=o.y;
 c.save();try{
 c.globalAlpha=1-k;c.strokeStyle=c.fillStyle=color(o.col);c.globalCompositeOperation='lighter';
 c.beginPath();
 switch(o.kind){
 case 'slash':c.lineWidth=o.w*(1-k*.5);c.arc(x,y,o.R,o.dir>0?o.a0:Math.PI-o.a1,o.dir>0?o.a1:Math.PI-o.a0);c.stroke();break;
 case 'thrust':{const e=o.len*Math.min(1,k*3);c.lineWidth=4;c.moveTo(x,y);c.lineTo(x+o.dir*e,y);c.stroke();c.beginPath();c.moveTo(x+o.dir*(e+10),y);c.lineTo(x+o.dir*e,y-5);c.lineTo(x+o.dir*e,y+5);c.fill();break;}
 case 'ring':{const r=8+k*o.R;c.lineWidth=5*(1-k)+1;c.ellipse(x,y,r,r*o.flat,0,0,Math.PI*2);c.stroke();break;}
 case 'tracer':c.lineWidth=2;c.moveTo(toScreen(o.x0),o.y0);c.lineTo(toScreen(o.x1),o.y1);c.stroke();break;
 case 'whip':c.lineWidth=3;c.moveTo(x,y-8);c.quadraticCurveTo(x+o.dir*110,y-60*(1-k),x+o.dir*225,y-4);c.stroke();break;
 case 'pinwheel':{const a=k*Math.PI*2;c.globalAlpha=1-k*.7;c.lineWidth=4;c.moveTo(x-Math.cos(a)*90,y-Math.sin(a)*30);c.lineTo(x+Math.cos(a)*90,y+Math.sin(a)*30);c.stroke();break;}
 case 'nova':c.arc(x,y,Math.max(1,40*(1-k)),0,Math.PI*2);c.fill();break;
 }
 }finally{c.restore();}
}
export function drawConfirmedAbilities(fighters){
 for(const f of fighters){
  const fx=f.abilityFX;if(!fx)continue;
  const deps={ctx,player:f,worldToScreen,glow,drawBat,jagged,strokePts};
  const charge=fx.masteryCharge;if(charge&&!f.dead)drawMasteryCharge(f,charge.type,charge.level,charge,charge.momentum,deps);
  for(const o of fx.rangedFields||[]){const d=o.data;if(o.visualKind!=='mastery_field'||!d||!Number.isFinite(d.t)||!(d.R>0))continue;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25*Math.max(0,1-d.t/d.life)+.08;ctx.fillStyle=color(d.col);ctx.beginPath();ctx.ellipse(worldToScreen(d.x),d.y+10,d.R,8,0,Math.PI*2);ctx.fill();ctx.restore();}
  const buffs=Object.fromEntries((fx.classBuffs||[]).map(o=>[o.key,o]));
  drawClassBuffs(buffs,f,deps);drawAscendedBuffs(buffs,f,deps);
  const drawSoul=o=>{if(!o.visualKind||!o.data)return false;const row={...o};if(o.visualKind.startsWith('creature_'))drawCreatureSoulVisual(o.visualKind,row,o.data,deps);else drawBaseSoulVisual(o.visualKind,row,o.data,deps);return true;};
  for(const o of fx.soulEffects||[])drawSoul(o);
  for(const o of fx.specialClass||[])drawSpecialClassVisual(o.visualKind,{...o},o.data,deps);
  for(const o of fx.weaponEffects||[])drawStoryWeaponEffect(ctx,o,worldToScreen,glow);
  for(const w of fx.masteryWaves||[]){const x=worldToScreen(w.x);ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=color(w.col);ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(x-w.dir*24,w.y);ctx.lineTo(x-w.dir*8,w.y-w.height);ctx.lineTo(x+w.dir*8,w.y-w.height*.65);ctx.lineTo(x+w.dir*15,w.y);ctx.closePath();ctx.fill();ctx.restore();}
  for(const l of fx.legendary||[])drawLegendaryVisual(l.id,l.state,l.finished,f,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});
  for(const o of fx.arts||[])drawConfirmedArt(ctx,o,worldToScreen);
  drawSummons(fx.summons||[]);
  for(const m of fx.missiles||[]){
   if(drawSoul(m))continue;
   const kind=m.visualKind||m.kind,col=color(m.col||m.txt);
   if(kind==='axe'){ctx.save();ctx.translate(worldToScreen(m.wx),m.y);ctx.rotate(m.t*.03);ctx.fillStyle='#9aa0aa';ctx.fillRect(-1.5,-9,3,18);ctx.fillStyle='#d8dde4';ctx.beginPath();ctx.moveTo(1,-9);ctx.quadraticCurveTo(10,-4,1,1);ctx.fill();ctx.restore();continue;}
   drawWeaponShots([{...m,x:m.wx,col,kind:kind||'orb',r:clamp(m.r,1,60),trail:m.trail||[]}]);
  }
 }
}
