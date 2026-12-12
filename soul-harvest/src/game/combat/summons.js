// Soul Harvest — staff-bound soul soldiers and wand elemental attunement.
// Runtime allies are never written into saves or counted as enemy kills themselves.
// A recalled soldier retains its identity/cooldown; no mana is charged for reforming.
import { S, ctx, cam, VW, VH, MAP_H, WORLD_W, soulInv } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { platforms, resolveGroundCollision, pushOutSolids } from '../world/level.js';
import { SOULS, SOUL } from './souls.js';
import { rankOf, soulPassivePower } from './skills.js';
import { meleeDamage } from './attrs.js';
import { formInfo } from './soulforms.js';
import { updateMP } from '../ui/hud.js';

export const soldiers=[];
// Combat levels are per harvested soul identity, independent of collection rank.
// Copies of the same soul share progression; dismissal never resets training.
export const MAX_SOUL_LEVEL=30;
const xpNeed=l=>20+10*(l-1)+2*(l-1)*(l-1);
const MAX_SOUL_XP=Array.from({length:MAX_SOUL_LEVEL-1},(_,i)=>xpNeed(i+1)).reduce((a,b)=>a+b,0);
let progress=null,persistProgress=null;
// A class modifies an army, not the harvested identity or evolution tree.
// Purple/blue remains the base palette, with a form-specific silhouette and trim.
const FORM_PROFILES={
  neutral:{name:'Neutral',scale:{int:1,luk:.5},damage:1,speed:1,tempo:1,crit:0,trim:'#9f8aff',upkeep:1,abilityRate:1,stagger:0},
  heavy:{name:'Heavy',scale:{str:1,vit:.5},damage:1.15,speed:.94,tempo:1.1,crit:0,trim:'#b69aff',upkeep:1,abilityRate:1,stagger:180},
  swift:{name:'Swift',scale:{dex:1,luk:.5},damage:1,speed:1.18,tempo:.85,crit:.08,trim:'#d0a2ff',upkeep:1,abilityRate:1,stagger:0},
  spectral:{name:'Spectral',scale:{int:1,luk:.5},damage:1.08,speed:1,tempo:1,crit:0,trim:'#83dfff',upkeep:.75,abilityRate:1,stagger:0}
};
export function soulFormProfile(cls=progress?.cls,chosen=progress?.summonForm){
  const f=formInfo(cls)?.id||'neutral';
  const id=f==='reaver'&&['heavy','swift','spectral'].includes(chosen)?chosen:f==='reaver'?'spectral':f;
  const base=FORM_PROFILES[id]||FORM_PROFILES.neutral;
  return {...base,id,cls,capacity:cls==='soulweaver'?1:0,
    bleed:cls==='bloodsovereign'?.12:0,leech:cls==='bloodsovereign'?.05:0,
    voidBonus:cls==='voidlord'?1.2:1,abilityRate:cls==='voidlord'?.75:base.abilityRate,
    label:cls==='soulreaver'?'Reaver · '+base.name:base.name};
}
export function setReaverForm(id){
  if(progress?.cls!=='soulreaver'||!['heavy','swift','spectral'].includes(id))return false;
  progress.summonForm=id;uiSig='';
  if(persistProgress)persistProgress();return true;
}
export const summonAttributeScale=()=>soulFormProfile().scale;
export const summonTempo=(s,profile=soulFormProfile())=>(rangedRole(s.role)?1100:s.role==='Scout'?720:900)*profile.tempo;
export const summonUpkeep=(capacity,profile=soulFormProfile())=>capacity*profile.upkeep;
export function normalizeSoulXP(raw){
  const clean={};
  for(const {id} of SOULS){
    const x=raw?.[id];
    if(Number.isFinite(x)&&x>0)clean[id]=Math.min(MAX_SOUL_XP,Math.floor(x));
  }
  return clean;
}
export function bindSoulProgress(p,saveFn){
  progress=p;progress.summonXP=normalizeSoulXP(p.summonXP);persistProgress=saveFn;uiSig='';
}
export function soulLevel(id){
  let xp=progress?.summonXP?.[id]||0,level=1;
  while(level<MAX_SOUL_LEVEL&&xp>=xpNeed(level)){xp-=xpNeed(level);level++;}
  return {level,xp:level===MAX_SOUL_LEVEL?0:xp,next:level===MAX_SOUL_LEVEL?0:xpNeed(level)};
}
// Evolution is derived from saved combat XP, never collection rank or owner level.
const EVOLUTION={
  Warrior:['Warrior','Soul Knight','Abyssal Knight','Dread Champion'],
  Guardian:['Guardian','Soul Sentinel','Phantom Bastion','Eternal Warden'],
  Scout:['Scout','Soul Stalker','Void Assassin','Phantom Reaper'],
  Archer:['Archer','Soul Ranger','Spectral Marksman','Eclipse Hunter'],
  Mage:['Mage','Soul Acolyte','Astral Sorcerer','Abyssal Archmage']
};
const TIERS=['Unevolved','Awakened','Ascendant','Sovereign'];
const EVOLUTION_BONUS=[0,.15,.30,.50];
// Each tier adds an automatically used ability, retaining earlier abilities.
const ABILITIES={
  Warrior:[
    {name:'Soul Cleave',mult:1.35,radius:35,max:2,cd:4200},
    {name:'Abyssal Sweep',mult:1.65,radius:60,max:3,cd:8000},
    {name:'Dread Rupture',mult:2.25,radius:85,max:5,cd:16000,stun:450}],
  Guardian:[
    {name:'Shield Bash',mult:1.25,radius:0,max:1,cd:4200,stun:450},
    {name:'Phantom Bulwark',mult:1.40,radius:45,max:3,cd:8000,slow:1800},
    {name:'Eternal Judgment',mult:1.90,radius:80,max:5,cd:16000,stun:700}],
  Scout:[
    {name:'Soul Fang',mult:1.60,radius:0,max:1,cd:3800},
    {name:'Void Ambush',mult:1.90,radius:40,max:2,cd:7600},
    {name:'Reaper Rush',mult:2.40,radius:65,max:4,cd:15000}],
  Archer:[
    {name:'Spirit Arrow',mult:1.40,radius:0,max:1,cd:4200,slow:1000},
    {name:'Spectral Volley',mult:1.55,radius:65,max:3,cd:8000},
    {name:'Eclipse Rain',mult:2.00,radius:95,max:5,cd:16000,slow:1600}],
  Mage:[
    {name:'Astral Bolt',mult:1.40,radius:35,max:2,cd:4500},
    {name:'Soul Nova',mult:1.60,radius:65,max:4,cd:8500,slow:1200},
    {name:'Abyssal Convergence',mult:2.15,radius:100,max:6,cd:17000,stun:450}]
};
export const evolutionTier=level=>level>=30?3:level>=20?2:level>=10?1:0;
export function soulEvolution(id){
  const level=soulLevel(id).level,tier=evolutionTier(level),r=role(id);
  return {level,tier,title:TIERS[tier],name:EVOLUTION[r][tier],bonus:EVOLUTION_BONUS[tier],abilities:ABILITIES[r].slice(0,tier)};
}
export const soulPower=id=>(1+.035*(soulLevel(id).level-1))*(1+soulEvolution(id).bonus);

// Every summoner level adds one point of base soldier attack power.
// Keep the level-one baseline, then scale with the owner, soul rank and training.
export const summonerBonus=level=>Math.max(0,(Number.isFinite(level)?level:1)-1);
export function soldierBaseDamage(s,p,stats,rally=false){
  const core=7.7+summonerBonus(p.level)+soulPassivePower(Math.max(1,rankOf(s.id)))*2;
  const form=soulFormProfile();
  const spell=form.id==='spectral'?Math.max(0,stats.spell||0)*.15:0;
  return Math.max(1,Math.round((core*(s.cost===2?1.45:1)*(rally?1.35:1)*(stats.dmgMult??1)+(stats.dmg||0)*.35+spell)*soulPower(s.id)*form.damage));
}
function gainSoulXP(s,amount,kill=false){
  if(!progress||!SOUL[s.id]||!soulInv[s.id]||!Number.isFinite(amount)||amount<=0)return;
  const before=soulLevel(s.id).level;
  progress.summonXP[s.id]=Math.min(MAX_SOUL_XP,(progress.summonXP[s.id]||0)+Math.floor(amount));
  const after=soulLevel(s.id).level;
  if(after>before){
    const evolved=evolutionTier(after)>evolutionTier(before);
    floatTxt(s.x,s.y-38,evolved?soulEvolution(s.id).name.toUpperCase():'SOUL LEVEL '+after,'#c0b6ff');
    addPart(s.x,s.y,'#9eb5ff',evolved?28:12,evolved?5:3);
    if(evolved)for(const copy of soldiers)if(copy.id===s.id)copy.evolutionFlash=1100;
  }
  if((kill||after>before)&&persistProgress)persistProgress();
}
// XP is awarded only for actual HP removed, not misses or invulnerable targets.
function soulCombatXP(e,beforeHP){
  if(!(e.hp<beforeHP))return 0;
  const kill=e.dead===true;
  return 1+(kill?(e.minion?2:Math.max(2,Math.round((e.type?.xp||8)*(e.xpMul||1)*(e.isBoss?2:1)))):0);
}
const modes=['Follow','Attack','Defend'];
let mode='Follow',selected=null,element='fire',upkeep=0,boost=0,uiSig='',panelType=null;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const approach=(n,target,step)=>n+clamp(target-n,-step,step);
const sq=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const ELEMENTS={
  fire:{name:'Fire',col:'#ff8850'},ice:{name:'Ice',col:'#a4e8ff'},lightning:{name:'Lightning',col:'#ffe884'},
  earth:{name:'Earth',col:'#d5b27d'},wind:{name:'Wind',col:'#b6ffe5'}
};
export function wandAttunement(){return {id:element,...ELEMENTS[element]};}
export function setAttunement(id){if(ELEMENTS[id])element=id;}
function role(id){
  if(['brass','bramble','bone','aegis','statue','avalanche','glacier'].includes(id))return 'Guardian';
  if(['bat','briar','plague','frostwing','gyro','voidbat','shadow','ghoul'].includes(id))return 'Scout';
  if(['skull','fire','ice','lightning','venom','rimespear','tinker','gear'].includes(id))return 'Archer';
  if(['blood','drain','rot','abyssal','husk'].includes(id))return 'Warrior';
  return 'Mage';
}
const rangedRole=r=>r==='Archer'||r==='Mage';
const cost=id=>SOUL[id]?.parents?2:1;
export const soulCapacity=p=>Math.min(8,3+Math.floor(Math.max(0,p.level-1)/10))+soulFormProfile().capacity;
export const usedCapacity=()=>soldiers.reduce((n,s)=>n+s.cost,0);
const owned=()=>SOULS.filter(s=>soulInv[s.id]>0);
const validPlatform=q=>!q.off&&!q.spirit&&!q.seal&&q.w>=18;
const standing=(x,feet)=>platforms.find(q=>validPlatform(q)&&x>=q.wx-3&&x<=q.wx+q.w+3&&Math.abs(feet-q.y)<5);
const freeBody=(x,y,w,h,ignore)=>!platforms.some(q=>q!==ignore&&q.kind==='solid'&&!q.off&&x+w/2>q.wx&&x-w/2<q.wx+q.w&&y+h/2>q.y+1&&y-h/2<q.y+q.h);
function landing(p,s){
  const feet=p.y+p.h/2;
  const candidates=[];
  for(const q of platforms){
    if(!validPlatform(q)||q.y<feet-9||q.y>feet+135)continue;
    const preferred=p.x-p.dir*(24+(s.index%4)*19);
    const x=clamp(preferred,q.wx+9,q.wx+q.w-9);
    if(Math.abs(x-p.x)>110||!freeBody(x,q.y-s.h/2,s.w,s.h,q))continue;
    candidates.push({x,y:q.y-s.h/2,score:Math.abs(x-preferred)+Math.abs(q.y-feet)*2.8});
  }
  return candidates.sort((a,b)=>a.score-b.score)[0]||null;
}
function phase(s,kind){s.phase=kind;s.age=0;s.target=null;s.wind=0;s.vx=0;s.vy=0;}
function recall(s){if(s.phase==='body'||s.phase==='rise'){phase(s,'dissolve');addPart(s.x,s.y,'#b477ff',10,3);}}
export function commandSummons(cmd){
  if(cmd==='Recall'){mode='Follow';soldiers.forEach(recall);}
  else if(modes.includes(cmd)){mode=cmd;soldiers.forEach(s=>{s.target=null;s.wind=0;});}
}
export function clearSummons(){soldiers.length=0;mode='Follow';upkeep=0;boost=0;}
export function transferSummons(p){
  if(p.dead||S.ATK?.type!=='staff'){clearSummons();return;}
  for(const s of soldiers){s.x=p.x-p.dir*(75+s.index*15);s.y=p.y-30;phase(s,'spirit');s.trail=[];}
}
export function rallySummons(p,ultimate=false){
  if(!soldiers.length){floatTxt(p.x,p.y-44,'SUMMON A SOUL FIRST','#bca0ff');return;}
  commandSummons('Recall');boost=ultimate?9000:4500;
  floatTxt(p.x,p.y-44,ultimate?'SOUL LEGION':'SOUL RALLY','#a5baff');
}
export function staffCast(p,d){
  if(S.ATK?.type!=='staff'||p.dead)return false;
  if(d.id==='crouch'){commandSummons('Recall');floatTxt(p.x,p.y-44,'RECALL','#bca0ff');return true;}
  if(d.id!=='up')return false;
  const choices=owned();
  if(!choices.length){floatTxt(p.x,p.y-44,'HARVEST A SOUL FIRST','#bca0ff');return false;}
  if(!choices.some(s=>s.id===selected))selected=choices[0].id;
  const id=selected,n=cost(id),r=role(id);
  if(usedCapacity()+n>soulCapacity(p)){floatTxt(p.x,p.y-44,'SOUL CAPACITY FULL','#bca0ff');return false;}
  // A soul is a learned archetype, not a consumable. MP pays for each soldier.
  const price=Math.max(1,Math.ceil((6+n*5)*(1-(S.kit.stats.manaCost||0)/100)));
  if(p.mp<price){floatTxt(p.x,p.y-44,'NOT ENOUGH MANA','#a5baff');return false;}
  p.mp-=price;updateMP();
  const index=Array.from({length:9},(_,i)=>i).find(i=>!soldiers.some(s=>s.index===i))??soldiers.length;
  const s={id,role:r,cost:n,index,x:p.x,y:p.y-15,w:16,h:r==='Guardian'?35:30,dir:p.dir,vx:0,vy:0,phase:'spirit',age:0,off:0,stuck:0,jump:0,cd:350,wind:0,anim:0,trail:[],target:null,ground:false,rank:Math.max(1,rankOf(id))};
  const land=landing(p,s);if(land){s.x=land.x;s.y=land.y;s.phase='rise';}
  s.abilityCD=[1800,4500,8500];
  const evo=soulEvolution(id);
  soldiers.push(s);addPart(s.x,s.y,'#9368ff',12+evo.tier*6,3+evo.tier);
  floatTxt(p.x,p.y-44,evo.name.toUpperCase(),'#bba0ff');return true;
}
function lineClear(ax,ay,bx,by){
  const steps=Math.ceil(Math.hypot(bx-ax,by-ay)/12);
  for(let i=1;i<steps;i++){const k=i/steps,x=ax+(bx-ax)*k,y=ay+(by-ay)*k;if(platforms.some(q=>q.kind==='solid'&&!q.off&&x>q.wx&&x<q.wx+q.w&&y>q.y&&y<q.y+q.h))return false;}
  return true;
}
function enemyTarget(s,p,enemies){
  const leash=mode==='Attack'?250:mode==='Defend'?95:165;
  const range=rangedRole(s.role)?220:145;
  let best=null,score=Infinity;
  for(const e of enemies){
    if(e.dead||e.hidden||Math.hypot(e.wx-p.x,e.y-p.y)>leash||Math.abs(e.y-s.y)>110)continue;
    const d=Math.hypot(e.wx-s.x,e.y-s.y);
    if(d>range||d>=score)continue;
    best=e;score=d;
  }
  return best;
}
function jumpGoal(s,tx,ty){
  const foot=s.y+s.h/2;
  if(ty>=foot-20)return null;
  // Choose a reachable higher platform; do not jump at unreachable ceilings.
  let best=null,score=Infinity;
  for(const q of platforms){
    const rise=foot-q.y;if(!validPlatform(q)||rise<18||rise>120||q.y<ty-35)continue;
    const x=clamp(tx,q.wx+9,q.wx+q.w-9);
    const near=clamp(s.x,q.wx+9,q.wx+q.w-9);
    const dest=Math.abs(x-s.x)<140?x:near;
    if(Math.abs(dest-s.x)>145||!freeBody(dest,q.y-s.h/2,s.w,s.h,q))continue;
    const v=Math.abs(dest-tx)+Math.abs(q.y-ty)*1.1+Math.abs(dest-s.x)*.25;
    if(v<score){best={x:dest,y:q.y};score=v;}
  }
  return best;
}
function moveBody(s,p,tx,ty,dt,scale){
  const feet=s.y+s.h/2,dx=tx-s.x;
  const ground=standing(s.x,feet);
  s.jump=Math.max(0,s.jump-dt);
  let steer=dx;
  const target=ground&&s.jump<=0?jumpGoal(s,tx,ty):null;
  if(target){
    const delta=target.x-s.x;
    if(Math.abs(delta)<145){s.vy=-11.8;s.jump=650;s.airGoal=target.x;steer=delta;}
  }
  if(!ground&&s.airGoal!==undefined){steer=s.airGoal-s.x;if(Math.abs(steer)<5)steer=0;}
  else if(ground&&s.vy>=0)s.airGoal=undefined;
  const speed=(s.role==='Scout'?4.8:s.role==='Guardian'?3.6:4.2)*soulFormProfile().speed;
  s.vx=approach(s.vx,Math.abs(steer)>7?Math.sign(steer)*speed:0,.8*scale);
  if(Math.abs(steer)>5)s.dir=Math.sign(steer);
  // One-way platform drop: only pass the platform presently beneath the feet.
  const drop=ground&&ground.kind==='plat'&&ty>feet+35&&Math.abs(dx)<65?ground:null;
  if(drop)s.drop=drop;
  if(s.drop&&feet>s.drop.y+10)s.drop=null;
  s.vy=Math.min(12,s.vy+.55*scale);
  s.x=clamp(s.x+s.vx*scale,s.w/2,WORLD_W-s.w/2);s.y+=s.vy*scale;
  const res=resolveGroundCollision(s.x,s.y,s.w,s.h,s.vy*scale,q=>q===s.drop||q.spirit);
  if(res.onGround){s.y=res.y;s.vy=0;s.airGoal=undefined;}
  const hit=pushOutSolids(s);s.ground=res.onGround||hit.floor||!!standing(s.x,s.y+s.h/2);
  // A short obstacle or gap gets a real jump before recall is considered.
  if(s.ground&&s.jump<=0&&Math.abs(dx)>25&&(hit.wall||(!standing(s.x+Math.sign(dx)*19,s.y+s.h/2)&&ty<=feet+20))){
    s.vy=-11.2;s.jump=650;s.airGoal=s.x+Math.sign(dx)*90;
  }
}
function nextAbility(s){
  const list=soulEvolution(s.id).abilities;
  if(!s.abilityCD)s.abilityCD=[1800,4500,8500];
  for(let i=list.length-1;i>=0;i--)if(s.abilityCD[i]<=0){s.abilityCD[i]=Math.round(list[i].cd*soulFormProfile().abilityRate);return {...list[i],tier:i+1};}
  return null;
}
function abilityTargets(s,e,p,enemies,ability){
  if(!ability||ability.max<=1)return [e];
  const leash=mode==='Attack'?250:mode==='Defend'?95:165;
  return [e,...enemies.filter(o=>o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.wx-e.wx,o.y-e.y)<=ability.radius&&Math.hypot(o.wx-p.x,o.y-p.y)<=leash&&lineClear(s.x,s.y-6,o.wx,o.y)).sort((a,b)=>Math.hypot(a.wx-e.wx,a.y-e.y)-Math.hypot(b.wx-e.wx,b.y-e.y)).slice(0,ability.max-1)];
}
function attack(s,e,p,dt,enemies){
  if(!e||e.dead||e.hidden)return false;
  const ranged=rangedRole(s.role),reach=ranged?155:35,dx=e.wx-s.x,dy=e.y-s.y;
  if(Math.abs(dx)>reach||Math.abs(dy)>(ranged?75:27)||!lineClear(s.x,s.y-6,e.wx,e.y)){s.wind=0;return false;}
  s.dir=Math.sign(dx)||s.dir;s.vx=0;
  if(s.cd>0)return true;
  s.wind+=dt;
  const form=soulFormProfile();
  if(s.wind<(ranged?300:220)*form.tempo)return true;
  s.wind=0;s.cd=summonTempo(s,form);
  const base=soldierBaseDamage(s,p,S.kit.stats,boost>0);
  const ability=nextAbility(s),targets=abilityTargets(s,e,p,enemies,ability);
  for(const target of targets){
    if(target.dead||target.hidden)continue;
    const spellMult=ability?Math.max(0,1+(S.kit.stats.spellPct||0)/100)*form.voidBonus:1;
    const roll=meleeDamage(base*(ability?.mult||1)*spellMult*(target===e?1:.65),target,'staff',{scale:form.scale,critBonus:form.crit}),beforeHP=target.hp;
    target.lastWeapon='staff';target.hit(roll.dmg);
    gainSoulXP(s,soulCombatXP(target,beforeHP),target.dead===true);
    if(target.hp<beforeHP){
      const dealt=beforeHP-target.hp;
      const stagger=Math.max(ability?.stun||0,form.stagger);
      if(!target.dead&&stagger&&!target.isBoss)target.stun=Math.max(target.stun||0,stagger);
      if(form.bleed&&!target.dead){
        const left=Math.max(1,Math.round(dealt*form.bleed));
        // Refresh only if stronger than an existing bleed (never erase a class skill's stronger bleed).
        if(!target.bleed||target.bleed.left<left)target.bleed={left,t:3000,k:0};
      }
      const healPct=form.leech+(ability?Math.max(0,S.kit.stats.spellLs||0)/100:0);
      if(healPct>0&&!p.dead){const hp=Math.min(p.maxHp,p.hp+Math.floor(dealt*healPct));if(hp>p.hp){p.hp=hp;if(S.updateHP)S.updateHP();}}

      if(!target.dead&&ability?.slow)target.slowT=Math.max(target.slowT||0,ability.slow);
      floatTxt(target.wx,target.y-30,'-'+roll.dmg,'#b8a2ff');target.hitFlash=Math.max(target.hitFlash||0,70);addPart(target.wx,target.y,'#987bff',ability?10:6,3);
    }
  }
  if(ability){floatTxt(s.x,s.y-42,ability.name.toUpperCase(),'#b8d9ff');s.burst={x:e.wx,y:e.y,life:480,max:480,radius:Math.max(22,ability.radius),tier:ability.tier};}
  s.strike={x:e.wx,y:e.y,life:180,ranged};
  return true;
}
export function updateSummons(dt,p,enemies){
  updateMagicControls(p);
  if(p.dead||S.ATK?.type!=='staff'){if(soldiers.length)clearSummons();return;}
  for(let i=soldiers.length-1;i>=0;i--)if(!rankOf(soldiers[i].id)){const gone=soldiers.splice(i,1)[0];addPart(gone.x,gone.y,'#a377ff',8,3);}
  while(soldiers.length&&usedCapacity()>soulCapacity(p)){const dismissed=soldiers.pop();addPart(dismissed.x,dismissed.y,'#a377ff',8,3);}
  if(!soldiers.length)return;
  const scale=clamp(dt/16.667,.1,2);boost=Math.max(0,boost-dt);
  upkeep+=dt;
  if(upkeep>=5000){upkeep-=5000;const charge=summonUpkeep(usedCapacity());
    if(p.mp>=charge){p.mp-=charge;updateMP();}
    else {const s=soldiers.pop();if(s)addPart(s.x,s.y,'#a377ff',10,3);floatTxt(p.x,p.y-44,'SOUL FADED — LOW MP','#bca0ff');}
  }
  for(const s of soldiers){
    s.age+=dt;s.anim+=dt;s.cd=Math.max(0,s.cd-dt);
    if(s.abilityCD)s.abilityCD=s.abilityCD.map(t=>Math.max(0,t-dt));
    s.evolutionFlash=Math.max(0,(s.evolutionFlash||0)-dt);
    if(s.burst){s.burst.life-=dt;if(s.burst.life<=0)s.burst=null;}
    if(s.strike){s.strike.life-=dt;if(s.strike.life<=0)s.strike=null;}
    if(s.phase==='dissolve'){if(s.age>=240){phase(s,'spirit');s.y-=12;s.trail=[];}continue;}
    if(s.phase==='spirit'){
      const land=landing(p,s),goal=land?{x:land.x,y:land.y-12}:{x:p.x-p.dir*25,y:p.y-35};
      const dx=goal.x-s.x,dy=goal.y-s.y,dist=Math.hypot(dx,dy),speed=Math.min(dist,Math.max(7,Math.min(26,dist*.085))*scale);
      s.trail.unshift([s.x,s.y]);if(s.trail.length>9)s.trail.pop();
      if(dist>.001){s.x+=dx/dist*speed;s.y+=dy/dist*speed;}
      if(land&&Math.hypot(goal.x-s.x,goal.y-s.y)<8){s.x=land.x;s.y=land.y;phase(s,'rise');s.trail=[];addPart(s.x,s.y+s.h/2,'#806cff',14,3);}
      continue;
    }
    if(s.phase==='rise'){
      if(!standing(s.x,s.y+s.h/2)){phase(s,'spirit');continue;}
      if(s.age>=460){phase(s,'body');s.off=0;s.stuck=0;s.ground=true;}
      continue;
    }
    const distance=Math.hypot(s.x-p.x,s.y-p.y);
    const visible=s.x>=cam.x-25&&s.x<=cam.x+VW+25&&s.y>=cam.y-30&&s.y<=cam.y+VH+30;
    s.off=visible?0:s.off+dt;
    if(distance>Math.max(280,VW*.65)||s.off>700||s.y>MAP_H+35){recall(s);continue;}
    const followX=p.x-p.dir*(25+s.index*19),followY=p.y+p.h/2;
    let target=distance>190?null:enemyTarget(s,p,enemies);
    const tx=target?target.wx:followX,ty=target?target.y+target.h/2:followY;
    const oldX=s.x,oldY=s.y;
    if(target!==s.target)s.wind=0;s.target=target;
    const fighting=attack(s,target,p,dt,enemies);
    moveBody(s,p,fighting?s.x:tx,ty,dt,scale);
    if(!fighting&&distance>90&&Math.hypot(s.x-oldX,s.y-oldY)<.65)s.stuck+=dt;else s.stuck=Math.max(0,s.stuck-dt*2);
    if(s.stuck>1700)recall(s);
  }
}
function aura(x,y,r,alpha=1){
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
  const tier=soulEvolution(s.id).tier,form=soulFormProfile();
  const h=s.h,foot=h/2,step=s.ground?Math.sin(s.anim*.018)*Math.min(5,Math.abs(s.vx)*1.3):2;
  ctx.save();ctx.translate(x,y);ctx.scale(s.dir,1);ctx.globalAlpha*=alpha;
  // Spectral armor and trailing cloak, purple core / electric-blue highlights.
  ctx.fillStyle=tier>=2?'rgba(66,31,142,.86)':'rgba(96,48,188,.65)';ctx.beginPath();ctx.moveTo(-6,-h*.32);ctx.lineTo(-16-tier*3-Math.abs(s.vx)*1.5,foot-3);ctx.quadraticCurveTo(-4,foot-8,4,foot-1);ctx.lineTo(6,-h*.25);ctx.closePath();ctx.fill();
  if(tier>=2){ctx.strokeStyle='#8f8aff';ctx.lineWidth=.8;ctx.stroke();}
  limb(-3,3,-4+step*.5,foot-5,-5+step,foot,4,'#7159ce');limb(3,3,4-step*.5,foot-5,5-step,foot,4,'#9993ff');
  limb(-4,-6,-8,0,-5,5,4,'#6250b1');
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
  const a=s.strike?1-Math.max(0,s.strike.life/180):s.wind>0?-.8:.75;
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
  ctx.restore();
}
export function drawSummons(){
  for(const s of soldiers){
    const x=worldToScreen(s.x),y=s.y,evo=soulEvolution(s.id),tier=evo.tier;
    if(s.phase==='spirit'){
      for(let i=s.trail.length-1;i>=0;i--){const [tx,ty]=s.trail[i];aura(worldToScreen(tx),ty,8-i*.4,(1-i/10)*.65);}
      if(x<-45||x>VW+45||y<cam.y-45||y>cam.y+VH+45)continue;
      aura(x,y,22+tier*5);head(x,y+Math.sin(s.anim*.015)*2,7,true,tier,s.role);continue;
    }
    if(x<-50||x>VW+50)continue;
    const k=s.phase==='rise'?clamp(s.age/460,0,1):1;
    const fade=s.phase==='dissolve'?Math.max(0,1-s.age/240):1;
    ctx.save();ctx.globalAlpha=fade;
    aura(x,y,27+tier*5,.85);
    if(s.evolutionFlash>0)aura(x,y,44+s.evolutionFlash*.015,s.evolutionFlash/1100);
    const feet=y+s.h/2;
    ctx.strokeStyle='#9669ff';ctx.lineWidth=1.2;ctx.globalAlpha*=s.phase==='body'?.45:.95;
    ctx.beginPath();ctx.ellipse(x,feet,13+(1-k)*8,4,0,0,Math.PI*2);ctx.stroke();
    if(s.phase==='rise'){
      ctx.beginPath();ctx.ellipse(x,feet,8+8*k,3,0,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<6;i++){const a=i*Math.PI/3+s.anim*.006;ctx.fillStyle='#a9b8ff';ctx.fillRect(x+Math.cos(a)*15,feet-Math.sin(k*Math.PI)*s.h*.7+Math.sin(a)*3,1.7,3);}
    }
    ctx.globalAlpha=fade;
    if(tier>=2){ctx.save();ctx.strokeStyle=tier===3?'#b3d9ff':'#9678ff';ctx.globalAlpha*=.6;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,feet,18+tier*2,6,0,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<tier*2;i++){const a=i*Math.PI/tier+s.anim*.003;ctx.fillStyle='#a9c8ff';ctx.fillRect(x+Math.cos(a)*(17+tier*2),feet+Math.sin(a)*6,2,2);}ctx.restore();}
    if(s.phase==='rise'){ctx.save();ctx.beginPath();ctx.rect(x-40,feet-(s.h+10)*k-7,80,(s.h+10)*k+7);ctx.clip();body(s,x,y+(1-k)*s.h*.65,k);ctx.restore();}
    else body(s,x,y,1);
    if(s.burst){const b=s.burst,k=1-b.life/b.max,bx=worldToScreen(b.x);ctx.save();ctx.globalAlpha=b.life/b.max*.8;ctx.strokeStyle=b.tier===3?'#b8e6ff':'#a490ff';ctx.lineWidth=2+b.tier*.6;ctx.beginPath();ctx.ellipse(bx,b.y,Math.max(3,b.radius*k),Math.max(2,b.radius*k*.36),0,0,Math.PI*2);ctx.stroke();ctx.restore();}
    if(s.strike){ctx.globalAlpha=s.strike.life/180;ctx.strokeStyle='#b4b4ff';ctx.lineWidth=s.strike.ranged?2:3;ctx.beginPath();ctx.moveTo(x+s.dir*8,y-4);ctx.quadraticCurveTo((x+worldToScreen(s.strike.x))/2,y-15,worldToScreen(s.strike.x),s.strike.y);ctx.stroke();}
    ctx.restore();
  }
}
// Compact optional menu inside the existing game viewport; never adds scroll.
function updateMagicControls(p){
  if(typeof document==='undefined')return;
  const el=document.getElementById('magic-controls');if(!el)return;
  const type=S.ATK?.type;
  if(p.dead||!['staff','wand'].includes(type)){el.hidden=true;panelType=null;uiSig='';return;}
  el.hidden=false;
  if(panelType!==type){el.innerHTML='';
    const toggle=document.createElement('button');toggle.className='magic-toggle';toggle.type='button';toggle.onclick=()=>{const open=el.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.blur();};toggle.setAttribute('aria-expanded','false');el.appendChild(toggle);
    const pane=document.createElement('div');pane.className='magic-pane';el.appendChild(pane);el.classList.remove('open');panelType=type;uiSig='';
  }
  const choices=owned();if(type==='staff'&&!choices.some(s=>s.id===selected))selected=choices[0]?.id||null;
  const signature=type==='staff'?choices.map(x=>x.id+':'+rankOf(x.id)+':'+soulLevel(x.id).level).join(',')+'|'+selected+'|'+mode+'|'+usedCapacity()+'|'+soulCapacity(p)+'|'+soulFormProfile().label:element;
  const toggle=el.querySelector('.magic-toggle');toggle.textContent=type==='staff'?'Soul Army '+usedCapacity()+'/'+soulCapacity(p)+' ▾':ELEMENTS[element].name+' wand ▾';
  if(signature===uiSig){
    if(type==='staff'&&selected)showSoulProgress(el,selected,p);
    return;
  }
  uiSig=signature;
  const pane=el.querySelector('.magic-pane');pane.innerHTML='';
  const label=document.createElement('div');label.className='magic-label';label.textContent=type==='staff'?'Select a harvested soul':'Elemental attunement';pane.appendChild(label);
  const select=document.createElement('select');select.setAttribute('aria-label',label.textContent);
  const opts=type==='staff'?choices.map(x=>({id:x.id,name:soulEvolution(x.id).name+' Lv.'+soulLevel(x.id).level+' · '+(x.from||x.name)+' ('+cost(x.id)+')'})):Object.entries(ELEMENTS).map(([id,e])=>({id,name:e.name}));
  if(!opts.length)opts.push({id:'',name:'No harvested souls'});
  for(const item of opts){const o=document.createElement('option');o.value=item.id;o.textContent=item.name;select.appendChild(o);}
  select.value=type==='staff'?selected||'':element;select.disabled=!select.value;
  select.onchange=()=>{if(type==='staff')selected=select.value;else setAttunement(select.value);uiSig='';select.blur();};pane.appendChild(select);
  if(type==='staff'){
    const prog=document.createElement('div');prog.className='magic-label soul-training';
    const xp=document.createElement('span');xp.className='soul-training-text';prog.appendChild(xp);
    const bar=document.createElement('progress');bar.className='soul-training-bar';bar.setAttribute('aria-label','Selected soul combat experience');bar.style.cssText='display:block;width:100%;height:6px;accent-color:#a899ff;margin-top:3px';prog.appendChild(bar);
    const owner=document.createElement('div');owner.className='soul-owner-power';prog.appendChild(owner);
    const tier=document.createElement('div');tier.className='soul-evolution';prog.appendChild(tier);
    const skills=document.createElement('div');skills.className='soul-abilities';prog.appendChild(skills);
    const synergy=document.createElement('div');synergy.className='soul-class-synergy';prog.appendChild(synergy);
    pane.appendChild(prog);showSoulProgress(el,selected,p);
    if(progress?.cls==='soulreaver'){
      const f=document.createElement('select');f.setAttribute('aria-label','Reaver army form');
      for(const id of ['heavy','swift','spectral']){const o=document.createElement('option');o.value=id;o.textContent=FORM_PROFILES[id].name+' form';f.appendChild(o);}
      f.value=soulFormProfile().id;f.onchange=()=>{setReaverForm(f.value);f.blur();};pane.appendChild(f);
    }
    const grid=document.createElement('div');grid.className='magic-buttons';
    for(const cmd of [...modes,'Recall']){const b=document.createElement('button');b.type='button';b.textContent=cmd;b.classList.toggle('chosen',mode===cmd);b.onclick=()=>{commandSummons(cmd);uiSig='';b.blur();};grid.appendChild(b);}pane.appendChild(grid);
    const hint=document.createElement('div');hint.className='magic-label';hint.textContent='Attack: soul bolt · Up+attack: summon · Down+attack: recall';pane.appendChild(hint);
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
