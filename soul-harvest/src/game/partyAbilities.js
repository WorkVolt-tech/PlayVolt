import {ctx,cam,fxs,S} from './core/state.js';
import {wshots} from './combat/ranged.js';
import {visualIdentity,soulEffectView,legendaryView,summonView,classBuffViews} from '../server/storyAbilityVisuals.js';
import {soldiers,soulFormProfile,soulEvolution} from './combat/summons.js';
import {classFx} from './combat/classes.js';
import {ascendedVisualState} from './combat/ascended.js';
import {masteryFx,momentum,levelOf} from './combat/mastery.js';
import {drawConfirmedAbilities} from './combat/storyAbilityRender.js';
import {sanitizeAbilityFX,SOUL_VISUALS,CLASS_VISUALS,WEAPON_VISUALS} from './partyAbilityRules.js';
export function capturePartyAbilities(){
 const raw={shots:[],soulEffects:[],specialClass:[],weaponEffects:[],legendary:[],summons:[],masteryWaves:[],rangedFields:[],classBuffs:[]};
 for(const s of wshots.slice(-10)){
  if(s.life<=0&&!s.boom)continue;
  const soul=s.soul?{id:s.soul.id,weapon:s.soul.weapon,col:s.soul.col,mix:s.soul.mix?{element:s.soul.mix.element,soul:s.soul.mix.soul,el:s.soul.mix.el,col:s.soul.mix.col}:null}:null;
  raw.shots.push({visualId:visualIdentity(s),kind:s.kind,x:s.x,y:s.y,vx:s.vx,vy:s.vy,r:s.r,col:s.col,boom:s.boom||0,aoe:s.aoe||0,el:s.el||null,elCol:s.elCol||null,soul,momentumTracer:s.momentumTracer||null,trail:(s.trail||[]).slice(-6)});
 }
 for(const f of fxs){
  try{
   if(f.legendaryVisualId&&raw.legendary.length<3)raw.legendary.push(legendaryView(f.legendaryVisualId,f));
   else if(typeof f.partyMasteryWave==='function'&&raw.masteryWaves.length<4)raw.masteryWaves.push(f.partyMasteryWave());
   else if(SOUL_VISUALS.has(f.visualKind)&&raw.soulEffects.length<8){const v=soulEffectView(f);if(v)raw.soulEffects.push(v);}
   else if(CLASS_VISUALS.has(f.visualKind)&&raw.specialClass.length<5){const v=soulEffectView(f);if(v)raw.specialClass.push(v);}
   else if(WEAPON_VISUALS.has(f.visualKind)&&raw.weaponEffects.length<6){const v=soulEffectView(f);if(v)raw.weaponEffects.push(v);}
   else if(f.visualKind==='mastery_field'&&raw.rangedFields.length<4){const v=soulEffectView(f);if(v)raw.rangedFields.push(v);}
  }catch{/* Cosmetic descriptor failure must not interrupt movement. */}
 }
 for(const s of soldiers.slice(0,6)){try{raw.summons.push(summonView(s,{soulFormProfile,soulEvolution}));}catch{}}
 raw.classBuffs=classBuffViews(classFx,ascendedVisualState());
 const type=S.ATK?.type,level=type?levelOf(type).L:0;
 if(type&&level>=15&&(type==='machinegun'||masteryFx.hold>=80))raw.masteryCharge={type,level,hold:masteryFx.hold||0,techCD:masteryFx.techCD||0,ultCD:masteryFx.ultCD||0,momentum:{charge:momentum.charge,storm:momentum.storm,cooldown:momentum.cooldown,overdrive:momentum.overdrive}};
 return sanitizeAbilityFX(raw);
}
// Render one closed descriptor at a time. A malformed peer must never leak
// a transform/save stack frame into the local renderer or hide other effects.
export function drawPartyAbilities(raw,f){
 const rendered=new Set();if(!raw||f.dead||!Object.keys(raw).length)return rendered;
 const save=ctx.save,restore=ctx.restore;let depth=0;
 save.call(ctx);ctx.translate(0,-cam.y);
 try{
  ctx.save=function(){depth++;save.call(ctx);};ctx.restore=function(){if(depth>0){depth--;restore.call(ctx);}};
  // CI only: inspect actual Canvas2D pixels before and after each receiver effect.
  const audit=import.meta.env.VITE_SOUL_HARVEST_WEAPON_AUDIT==='true'?globalThis.__partyAbilityAudit:null;
  const draw=(abilityFX,key,row)=>{ctx.save();let before,error=null;try{
    before=audit?.before?.(ctx,key,row);
    drawConfirmedAbilities([{...f,abilityFX}]);return true;
   }catch(e){error=e;return false;}finally{
    while(depth>0){restore.call(ctx);depth--;}
    audit?.after?.(ctx,key,row,before,error?.message||null);
   }};

  for(const [key,value] of Object.entries(raw)){
   if(key==='masteryCharge'){draw({masteryCharge:value},key,value);continue;}
   if(Array.isArray(value))for(const row of value)if(draw({[key]:[row]},key,row)&&row.visualId)rendered.add(row.visualId);
  }
 }finally{ctx.save=save;ctx.restore=restore;restore.call(ctx);}
 return rendered;
}
