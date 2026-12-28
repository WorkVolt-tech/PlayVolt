import {sharedDamageMultiplier} from '../sharedCombat.js';
import {WAND_ELEMENTS as ELEMENTS,wandElement} from './wandElements.js';
// Soul Harvest — staff-bound soul soldiers and wand elemental attunement.
// Runtime allies are never written into saves or counted as enemy kills themselves.
// A recalled soldier retains its identity/cooldown; no mana is charged for reforming.
import {pixelSprite} from '../core/pixelSprite.js';
import { S, ctx, cam, VW, VH, MAP_H, WORLD_W } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { platforms, resolveGroundCollision, pushOutSolids } from '../world/level.js';
import { rankOf } from './skills.js';
import { meleeDamage } from './attrs.js';
import { updateMP } from '../ui/hud.js';

import {createSummonRules,MAX_SOUL_LEVEL} from './summonRules.js';
export {MAX_SOUL_LEVEL,ELEMENTS};
let progress=null,element='fire',uiSig='',panelType=null,uiElapsed=100;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const army=createSummonRules({weaponType:()=>S.ATK?.type,stats:()=>S.kit.stats,rankOf:id=>rankOf(id),platforms:()=>platforms,worldWidth:()=>WORLD_W,mapHeight:()=>MAP_H,viewWidth:()=>VW,isVisible:s=>s.x>=cam.x-25&&s.x<=cam.x+VW+25&&s.y>=cam.y-30&&s.y<=cam.y+VH+30,resolveGroundCollision:(...args)=>resolveGroundCollision(...args),pushOutSolids:s=>pushOutSolids(s),meleeDamage:(...args)=>meleeDamage(...args),hitEnemy:(target,damage)=>target.hit(damage),addPart:(...args)=>addPart(...args),floatTxt:(...args)=>floatTxt(...args),updateMP:()=>updateMP(),updateHP:()=>S.updateHP?.()});
export const {soldiers,soulFormProfile,summonAttributeScale,summonTempo,summonUpkeep,normalizeSoulXP,soulLevel,evolutionTier,soulEvolution,soulPower,summonerBonus,soldierBaseDamage,soulCapacity,usedCapacity,commandSummons,clearSummons,transferSummons,rallySummons,staffCast,protectOwner,combatTargets}=army;
export function damageSoldier(s,d){return Number.isFinite(d)&&d>0?army.damageSoldier(s,Math.max(1,Math.round(d*(S.foeDmg||1)*sharedDamageMultiplier()))):false;}
// Regular enemies can acquire the nearest corporeal soldier; bosses keep their original targeting.
export function summonEnemyTarget(e,p){if(e.isBoss)return p;let best=p,dist=Math.hypot(e.wx-p.x,e.y-p.y);for(const s of combatTargets()){const d=Math.hypot(e.wx-s.x,e.y-s.y);if(d<dist&&d<520){best=s;dist=d;}}return best;}
export const summonEnemyActive=e=>combatTargets().some(s=>Math.abs(e.wx-s.x)<600&&Math.abs(e.y-s.y)<420);
const {FORM_PROFILES,modes,owned,cost}=army;
export function bindSoulProgress(p,saveFn){progress=p;army.bindSoulProgress(p,saveFn);uiSig='';}
export function setReaverForm(id){const ok=army.setReaverForm(id);if(ok)uiSig='';return ok;}
export function updateSummons(dt,p,enemies){army.updateSummons(dt,p,enemies);uiElapsed+=Number.isFinite(dt)?dt:0;const type=S.ATK?.type;if(uiElapsed>=100||type!==panelType||p.dead){uiElapsed=0;updateMagicControls(p);}}
export function wandAttunement(){return wandElement(element);}
export function setAttunement(id){if(Object.hasOwn(ELEMENTS,id))element=id;}
function aura(x,y,r,alpha=1){
  if(![x,y,r,alpha].every(Number.isFinite)||r<=1||alpha<=0)return;
  const g=ctx.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba(165,176,255,'+(.30*alpha)+')');g.addColorStop(.55,'rgba(122,64,255,'+(.18*alpha)+')');g.addColorStop(1,'rgba(84,55,200,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function head(x,y,r,flame=false,tier=0,roleName='Warrior',form=soulFormProfile()){
  ctx.save();ctx.translate(x,y);
  if(flame){ctx.fillStyle='#6746ce';ctx.beginPath();ctx.moveTo(-r*1.3,3);ctx.quadraticCurveTo(-r*2,-r,r*.1,-r*2);ctx.quadraticCurveTo(r*2,-r*2,r*1.2,r*.4);ctx.quadraticCurveTo(0,r*2,-r*1.3,3);ctx.fill();}
  ctx.fillStyle='#35215f';ctx.strokeStyle='#ab9cff';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(-r,-r*.5);ctx.quadraticCurveTo(-r,-r*1.45,0,-r*1.4);ctx.quadraticCurveTo(r,-r*1.45,r,-r*.5);ctx.lineTo(r*.64,r*.75);ctx.lineTo(0,r);ctx.lineTo(-r*.64,r*.75);ctx.closePath();ctx.fill();ctx.stroke();
  if(tier){
    // Recognizable crests survive in both the body and floating-head form.
    ctx.fillStyle=tier===3?'#24143e':'#57378d';ctx.strokeStyle=tier===3?'#b9ddff':'#b19aff';ctx.lineWidth=.85;
    ctx.beginPath();ctx.moveTo(-r,-r*.6);
    if(roleName==='Mage'||roleName==='Archer'){ctx.lineTo(-r*.8,-r*1.5);ctx.lineTo(0,-r*(1.7+tier*.19));ctx.lineTo(r*.8,-r*1.5);}
    else if(roleName==='Scout'){ctx.lineTo(-r*1.18,-r*1.6);ctx.lineTo(0,-r*1.2);ctx.lineTo(r*1.18,-r*1.6);}
    else{ctx.lineTo(-r*1.15,-r*(1.2+tier*.28));ctx.lineTo(-r*.38,-r*1.18);ctx.lineTo(0,-r*(1.45+tier*.18));ctx.lineTo(r*.38,-r*1.18);ctx.lineTo(r*1.15,-r*(1.2+tier*.28));}
    ctx.lineTo(r,-r*.6);ctx.lineTo(0,-r*.93);ctx.closePath();ctx.fill();ctx.stroke();
    if(tier>=2){ctx.beginPath();ctx.moveTo(-r,-r*.12);ctx.lineTo(-r*.72,r*.7);ctx.lineTo(0,r*1.08);ctx.lineTo(r*.72,r*.7);ctx.lineTo(r,-r*.12);ctx.stroke();}
    if(tier===3){ctx.fillStyle='#9bdfff';ctx.beginPath();ctx.moveTo(0,-r*1.6);ctx.lineTo(r*.24,-r*1.25);ctx.lineTo(0,-r*.94);ctx.lineTo(-r*.24,-r*1.25);ctx.closePath();ctx.fill();}
  }
  if(form.id!=='neutral'){ctx.strokeStyle=form.trim;ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-r*.85,-r*.5);ctx.lineTo(0,-r*.9);ctx.lineTo(r*.85,-r*.5);ctx.stroke();}
  ctx.fillStyle=tier===3?'#e4fbff':'#a4eeff';ctx.fillRect(-r*.65,-r*.22,r*.45,1.6);ctx.fillRect(r*.2,-r*.22,r*.45,1.6);ctx.restore();
}
function limb(x,y,ex,ey,tx,ty,w,col){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.lineTo(tx,ty);ctx.stroke();}
function body(s,x,y,alpha){
  const tier=s.tier??soulEvolution(s.id).tier,form=s.form||soulFormProfile();
  const h=s.h,foot=h/2,step=s.climb?Math.sin(s.anim*.025)*5:s.ground?Math.sin(s.anim*.018)*Math.min(5,Math.abs(s.vx)*1.3):s.gliding?5:2;
  ctx.save();ctx.translate(x,y);ctx.scale(s.dir,1);ctx.globalAlpha*=alpha;if(s.gliding)ctx.rotate(-.18);
  // Spectral armor and trailing cloak, purple core / electric-blue highlights.
  ctx.fillStyle=tier>=2?'rgba(66,31,142,.86)':'rgba(96,48,188,.65)';ctx.beginPath();ctx.moveTo(-6,-h*.32);ctx.lineTo(-16-tier*3-Math.abs(s.vx)*1.5,foot-3);ctx.quadraticCurveTo(-4,foot-8,4,foot-1);ctx.lineTo(6,-h*.25);ctx.closePath();ctx.fill();
  if(tier>=2){ctx.strokeStyle='#8f8aff';ctx.lineWidth=.8;ctx.stroke();}
  limb(-3,3,-4+step*.5,foot-5,-5+step,foot,4,'#7159ce');limb(3,3,4-step*.5,foot-5,5-step,foot,4,'#9993ff');
  if(s.climb)limb(-4,-6,2,-h*.5,7,-h*.6+step,4,'#6250b1');else if(s.gliding)limb(-4,-6,-13,-9,-20,-8,4,'#6250b1');else limb(-4,-6,-8,0,-5,5,4,'#6250b1');
  ctx.fillStyle='#4d337f';ctx.strokeStyle='#9f8aff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-7,-h*.28);ctx.lineTo(7,-h*.28);ctx.lineTo(5,5);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#9edbff';ctx.beginPath();ctx.arc(0,-4,2,0,Math.PI*2);ctx.fill();
  if(tier){
    const shoulder=7+tier;
    ctx.fillStyle=tier===3?'#2e1d58':'#60429a';ctx.strokeStyle=tier===3?'#b9dcff':'#a991fa';ctx.lineWidth=.9;
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(side*4,-h*.31);ctx.lineTo(side*shoulder,-h*.35-tier);ctx.lineTo(side*(shoulder+1),-h*.15);ctx.lineTo(side*5,-h*.11);ctx.closePath();ctx.fill();ctx.stroke();
      if(tier>=2){ctx.beginPath();ctx.moveTo(side*3,4);ctx.lineTo(side*7,5);ctx.lineTo(side*6,10);ctx.lineTo(side*3,9);ctx.closePath();ctx.fill();ctx.stroke();}
    }
    ctx.strokeStyle='#9cd4ff';ctx.beginPath();ctx.moveTo(-4,-5);ctx.lineTo(0,0);ctx.lineTo(4,-5);ctx.stroke();
    if(tier===3){ctx.beginPath();ctx.moveTo(-3,1);ctx.lineTo(0,5);ctx.lineTo(3,1);ctx.stroke();}
  }
  // Keep the physics body unchanged: class-specific armor is purely visual.
  ctx.strokeStyle=form.trim;ctx.lineWidth=1.1;
  if(form.id==='heavy'){for(const side of [-1,1]){ctx.fillStyle='#413064';ctx.beginPath();ctx.moveTo(side*4,-h*.31);ctx.lineTo(side*(10+tier),-h*.4);ctx.lineTo(side*(11+tier),-h*.1);ctx.lineTo(side*5,-h*.08);ctx.closePath();ctx.fill();ctx.stroke();}}
  else if(form.id==='swift'){for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*3,-5);ctx.lineTo(side*8,0);ctx.lineTo(side*3,5);ctx.stroke();}}
  else if(form.id==='spectral'){ctx.beginPath();ctx.arc(0,-4,4.4,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(-5,3);ctx.lineTo(0,8);ctx.lineTo(5,3);ctx.stroke();}
  head(0,-h*.39,5.4,false,tier,s.role,form);
  const attackProgress=s.strike?1-clamp(s.strike.life/(s.strike.max||300),0,1):0;
  const windProgress=clamp((s.wind||0)/(s.windMax||220),0,1);
  const a=s.strike?(s.strike.ranged?Math.atan2(s.strike.y-s.y,Math.max(1,Math.abs(s.strike.x-s.x))):-1.5+Math.min(1,attackProgress*2.5)*3):s.wind>0?.75-2.25*windProgress:s.climb?-1.4:.75;
  const hx=7+Math.cos(a)*6,hy=-5+Math.sin(a)*5;
  limb(5,-h*.24,8,-3,hx,hy,4,'#9a86ed');
  ctx.strokeStyle=tier===3?'#e0faff':'#b9dcff';ctx.lineWidth=2+tier*.35;
  if(s.role==='Guardian'){
    ctx.fillStyle='#3f287b';ctx.beginPath();ctx.moveTo(hx+2,hy-7);ctx.lineTo(hx+9+tier*1.5,hy-4-tier);ctx.lineTo(hx+7+tier,hy+7);ctx.lineTo(hx+2,hy+11+tier);ctx.lineTo(hx-3-tier,hy+7);ctx.lineTo(hx-5-tier,hy-4-tier);ctx.closePath();ctx.fill();ctx.stroke();if(tier>=2){ctx.beginPath();ctx.moveTo(hx+2,hy-5);ctx.lineTo(hx+5,hy+2);ctx.lineTo(hx+2,hy+7);ctx.lineTo(hx-1,hy+2);ctx.closePath();ctx.stroke();}
  }else if(s.role==='Archer'){
    ctx.beginPath();ctx.moveTo(hx-2,hy-10);ctx.quadraticCurveTo(hx+13+tier*3,hy,hx-2,hy+10);ctx.stroke();ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(hx-2,hy-10);ctx.lineTo(hx-2,hy+10);ctx.stroke();
  }else if(s.role==='Mage'){
    ctx.beginPath();ctx.moveTo(hx,hy+10);ctx.lineTo(hx,hy-12);ctx.stroke();ctx.fillStyle='#a7bdff';ctx.beginPath();ctx.arc(hx,hy-13,3.6+tier*.8,0,Math.PI*2);ctx.fill();
  }else{
    ctx.beginPath();ctx.moveTo(hx-2,hy+2);ctx.lineTo(hx+(12+tier*3)*Math.cos(a-.6),hy+(12+tier*3)*Math.sin(a-.6));ctx.stroke();if(tier>=2){ctx.beginPath();ctx.moveTo(hx-3,hy-2);ctx.lineTo(hx+3,hy+3);ctx.stroke();}
  }
  if(s.blockT>0){ctx.strokeStyle='#9eeaff';ctx.fillStyle='rgba(100,210,255,.22)';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(13,-2,8,19,0,-Math.PI/2,Math.PI/2);ctx.fill();ctx.stroke();}
  ctx.restore();
}
export function drawSummons(rows=soldiers){
  for(const s of rows){
    const x=worldToScreen(s.x),y=s.y;
    if(![x,y,s.h].every(Number.isFinite)||x<-85||x>VW+85||y<cam.y-85||y>cam.y+VH+85)continue;
    const tier=s.tier??soulEvolution(s.id).tier;
    if(s.phase==='spirit'){
      const stride=rows.length>=5?3:1;
      for(let i=(s.trail?.length||0)-1;i>=0;i-=stride){const [tx,ty]=s.trail[i],sx=worldToScreen(tx);if(Number.isFinite(sx)&&Number.isFinite(ty)&&sx>=-12&&sx<=VW+12&&ty>=cam.y-12&&ty<=cam.y+VH+12)aura(sx,ty,8-i*.4,(1-i/10)*.65);}
      aura(x,y,22+tier*5);head(x,y+Math.sin(s.anim*.015)*2,7,true,tier,s.role,s.form||soulFormProfile());continue;
    }
    if(x<-50||x>VW+50)continue;
    const k=s.phase==='rise'?clamp(s.age/460,0,1):1;
    const fade=s.phase==='dissolve'?Math.max(0,1-s.age/240):1;
    ctx.save();ctx.globalAlpha=fade;
    aura(x,y,27+tier*5,.85);
    if(s.evolutionFlash>0)aura(x,y,44+s.evolutionFlash*.015,s.evolutionFlash/1100);
    const feet=y+s.h/2;
    if(s.phase==='body'&&s.maxHp>0){const hp=clamp(s.hp/s.maxHp,0,1),w=28;ctx.fillStyle='#24142d';ctx.fillRect(x-w/2,y-s.h/2-10,w,4);ctx.fillStyle=hp>.35?'#8bdcab':'#e67b8d';ctx.fillRect(x-w/2+1,y-s.h/2-9,(w-2)*hp,2);}
    ctx.strokeStyle='#9669ff';ctx.lineWidth=1.2;ctx.globalAlpha*=s.phase==='body'?.45:.95;
    ctx.beginPath();ctx.ellipse(x,feet,13+(1-k)*8,4,0,0,Math.PI*2);ctx.stroke();
    if(s.phase==='rise'){
      ctx.beginPath();ctx.ellipse(x,feet,8+8*k,3,0,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<6;i++){const a=i*Math.PI/3+s.anim*.006;ctx.fillStyle='#a9b8ff';ctx.fillRect(x+Math.cos(a)*15,feet-Math.sin(k*Math.PI)*s.h*.7+Math.sin(a)*3,1.7,3);}
    }
    ctx.globalAlpha=fade;
    if(tier>=2){ctx.save();ctx.strokeStyle=tier===3?'#b3d9ff':'#9678ff';ctx.globalAlpha*=.6;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,feet,18+tier*2,6,0,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<tier*2;i++){const a=i*Math.PI/tier+s.anim*.003;ctx.fillStyle='#a9c8ff';ctx.fillRect(x+Math.cos(a)*(17+tier*2),feet+Math.sin(a)*6,2,2);}ctx.restore();}
    if(s.phase==='rise'){ctx.save();ctx.beginPath();ctx.rect(x-40,feet-(s.h+10)*k-7,80,(s.h+10)*k+7);ctx.clip();pixelSprite(ctx,x,y+(1-k)*s.h*.65,[70,70,70,50],()=>body(s,0,0,k));ctx.restore();}
    else pixelSprite(ctx,x,y,[70,70,70,50],()=>body(s,0,0,1),{owner:s,key:Math.floor(s.anim/33)+'|'+s.dir+'|'+s.phase+(s.strike?1:0)+tier});
    if(s.burst){const b=s.burst,k=1-b.life/b.max,bx=worldToScreen(b.x);ctx.save();ctx.globalAlpha=b.life/b.max*.8;ctx.strokeStyle=b.tier===3?'#b8e6ff':'#a490ff';ctx.lineWidth=2+b.tier*.6;ctx.beginPath();ctx.ellipse(bx,b.y,Math.max(3,b.radius*k),Math.max(2,b.radius*k*.36),0,0,Math.PI*2);ctx.stroke();ctx.restore();}
    if(s.strike){const k=1-clamp(s.strike.life/(s.strike.max||300),0,1);ctx.globalAlpha=1-k;ctx.strokeStyle='#b4d9ff';ctx.lineWidth=s.strike.ranged?3:5;ctx.beginPath();if(s.strike.ranged){ctx.moveTo(x+s.dir*8,y-4);ctx.lineTo(worldToScreen(s.strike.x),s.strike.y);}else{ctx.arc(x+s.dir*5,y-3,25, s.dir===1?-1.5:Math.PI-1.5,s.dir===1?1.15:Math.PI+1.15);}ctx.stroke();}
    ctx.restore();
  }
}
// Compact optional menu inside the existing game viewport; never adds scroll.
function updateMagicControls(p){
  if(typeof document==='undefined')return;
  const el=document.getElementById('magic-controls');if(!el)return;
  const type=S.ATK?.type;
  if(p.dead||!['staff','wand'].includes(type)){el.hidden=true;panelType=type;uiSig='';return;}
  el.hidden=false;
  if(panelType!==type){el.innerHTML='';
    const toggle=document.createElement('button');toggle.className='magic-toggle';toggle.type='button';toggle.onclick=()=>{const open=el.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.blur();};toggle.setAttribute('aria-expanded','false');el.appendChild(toggle);
    const pane=document.createElement('div');pane.className='magic-pane';el.appendChild(pane);el.classList.remove('open');panelType=type;uiSig='';
  }
  const choices=owned();if(type==='staff'&&!choices.some(s=>s.id===army.selected))army.select(choices[0]?.id||null);
  const signature=type==='staff'?choices.map(x=>x.id+':'+rankOf(x.id)+':'+soulLevel(x.id).level).join(',')+'|'+army.selected+'|'+army.mode+'|'+usedCapacity()+'|'+soulCapacity(p)+'|'+soulFormProfile().label:element;
  const toggle=el.querySelector('.magic-toggle');toggle.textContent=type==='staff'?'Soul Army '+usedCapacity()+'/'+soulCapacity(p)+' ▾':ELEMENTS[element].name+' wand ▾';
  if(signature===uiSig){
    if(type==='staff'&&army.selected)showSoulProgress(el,army.selected,p);
    return;
  }
  uiSig=signature;
  const pane=el.querySelector('.magic-pane');pane.innerHTML='';
  const label=document.createElement('div');label.className='magic-label';label.textContent=type==='staff'?'Select a harvested soul':'Elemental attunement';pane.appendChild(label);
  const select=document.createElement('select');select.setAttribute('aria-label',label.textContent);
  const opts=type==='staff'?choices.map(x=>({id:x.id,name:soulEvolution(x.id).name+' Lv.'+soulLevel(x.id).level+' · '+(x.from||x.name)+' ('+cost(x.id)+')'})):Object.entries(ELEMENTS).map(([id,e])=>({id,name:e.name}));
  if(!opts.length)opts.push({id:'',name:'No harvested souls'});
  for(const item of opts){const o=document.createElement('option');o.value=item.id;o.textContent=item.name;select.appendChild(o);}
  select.value=type==='staff'?army.selected||'':element;select.disabled=!select.value;
  select.onchange=()=>{if(type==='staff')army.select(select.value);else setAttunement(select.value);uiSig='';select.blur();};pane.appendChild(select);
  if(type==='staff'){
    const prog=document.createElement('div');prog.className='magic-label soul-training';
    const xp=document.createElement('span');xp.className='soul-training-text';prog.appendChild(xp);
    const bar=document.createElement('progress');bar.className='soul-training-bar';bar.setAttribute('aria-label','Selected soul combat experience');bar.style.cssText='display:block;width:100%;height:6px;accent-color:#a899ff;margin-top:3px';prog.appendChild(bar);
    const owner=document.createElement('div');owner.className='soul-owner-power';prog.appendChild(owner);
    const tier=document.createElement('div');tier.className='soul-evolution';prog.appendChild(tier);
    const skills=document.createElement('div');skills.className='soul-abilities';prog.appendChild(skills);
    const synergy=document.createElement('div');synergy.className='soul-class-synergy';prog.appendChild(synergy);
    pane.appendChild(prog);showSoulProgress(el,army.selected,p);
    if(progress?.cls==='soulreaver'){
      const f=document.createElement('select');f.setAttribute('aria-label','Reaver army form');
      for(const id of ['heavy','swift','spectral']){const o=document.createElement('option');o.value=id;o.textContent=FORM_PROFILES[id].name+' form';f.appendChild(o);}
      f.value=soulFormProfile().id;f.onchange=()=>{setReaverForm(f.value);f.blur();};pane.appendChild(f);
    }
    const grid=document.createElement('div');grid.className='magic-buttons';
    for(const cmd of [...modes,'Recall']){const b=document.createElement('button');b.type='button';b.textContent=({Follow:'Stay close',Attack:'Aggressive',Defend:'Defensive',Recall:'Recall'})[cmd];b.title=({Follow:'Stay with you and attack nearby enemies',Attack:'Seek and attack enemies within a wide area',Defend:'Stay near you, block attacks and absorb part of incoming damage',Recall:'Recall soldiers to you'})[cmd];b.classList.toggle('chosen',army.mode===cmd);b.onclick=()=>{commandSummons(cmd);uiSig='';b.blur();};grid.appendChild(b);}pane.appendChild(grid);
    const hint=document.createElement('div');hint.className='magic-label';hint.textContent='Aggressive: seek enemies · Stay close: nearby enemies · Defensive: protect and block. Soldiers can fall in combat. Up+attack: summon · Down+attack: recall';pane.appendChild(hint);
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='Dismiss army';dismiss.onclick=()=>{clearSummons();uiSig='';dismiss.blur();};pane.appendChild(dismiss);
  }
}

function showSoulProgress(el,id,p){
  const box=el.querySelector('.soul-training');
  if(!box)return;
  box.hidden=!id;if(!id)return;
  const l=soulLevel(id),text=l.next?'Lv. '+l.level+' · '+l.xp+'/'+l.next+' XP · Rank '+rankOf(id):'Lv. '+l.level+' MAX · Rank '+rankOf(id);
  const label=box.querySelector('.soul-training-text'),bar=box.querySelector('progress');
  if(label.textContent!==text)label.textContent=text;
  const owner=box.querySelector('.soul-owner-power'),power='Summoner Lv. '+p.level+' · +'+summonerBonus(p.level)+' base damage';
  if(owner&&owner.textContent!==power)owner.textContent=power;
  const form=soulFormProfile(),synergy=box.querySelector('.soul-class-synergy');
  const txt=form.label+' · '+Object.keys(form.scale).map(k=>k.toUpperCase()).join(' / ');
  if(synergy&&synergy.textContent!==txt)synergy.textContent=txt;
  const evo=soulEvolution(id),tier=box.querySelector('.soul-evolution'),abilities=box.querySelector('.soul-abilities');
  const tierText=evo.title+' · '+evo.name+' · +'+Math.round(evo.bonus*100)+'% evolution damage';
  const skillText=evo.abilities.length?evo.abilities.map(a=>a.name).join(' · '):'First evolution at Lv. 10';
  if(tier&&tier.textContent!==tierText)tier.textContent=tierText;
  if(abilities&&abilities.textContent!==skillText)abilities.textContent=skillText;
  if(bar.max!==(l.next||1))bar.max=l.next||1;
  if(bar.value!==(l.next?l.xp:1))bar.value=l.next?l.xp:1;
}
