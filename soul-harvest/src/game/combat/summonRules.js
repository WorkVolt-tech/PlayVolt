// Original staff army rules, isolated per player; rendering and trusted hit routing are injected.
import {SOULS,SOUL} from './souls.js';
import {soulPassivePower} from './soulRankRules.js';
import {formInfo} from './formRules.js';
export const MAX_SOUL_LEVEL=30;
const xpNeed=l=>20+10*(l-1)+2*(l-1)*(l-1);
const MAX_SOUL_XP=Array.from({length:MAX_SOUL_LEVEL-1},(_,i)=>xpNeed(i+1)).reduce((a,b)=>a+b,0);
export function createSummonRules({weaponType,stats,rankOf,platforms,worldWidth,mapHeight,viewWidth,isVisible,resolveGroundCollision,pushOutSolids,meleeDamage,hitEnemy,setBleed=(target,bleed)=>{target.bleed=bleed;},addPart=()=>{},floatTxt=()=>{},updateMP=()=>{},updateHP=()=>{}}){
  if([weaponType,stats,rankOf,platforms,worldWidth,mapHeight,viewWidth,isVisible,resolveGroundCollision,pushOutSolids,meleeDamage,hitEnemy].some(fn=>typeof fn!=='function'))throw Error('complete summon execution required');
const soldiers=[];
// Combat levels are per harvested soul identity, independent of collection rank.
// Copies of the same soul share progression; dismissal never resets training.
let progress=null,persistProgress=null,trainingSavePending=false;
// A class modifies an army, not the harvested identity or evolution tree.
// Purple/blue remains the base palette, with a form-specific silhouette and trim.
const FORM_PROFILES={
  neutral:{name:'Neutral',scale:{int:1,luk:.5},damage:1,speed:1,tempo:1,crit:0,trim:'#9f8aff',upkeep:1,abilityRate:1,stagger:0},
  heavy:{name:'Heavy',scale:{str:1,vit:.5},damage:1.15,speed:.94,tempo:1.1,crit:0,trim:'#b69aff',upkeep:1,abilityRate:1,stagger:180},
  swift:{name:'Swift',scale:{dex:1,luk:.5},damage:1,speed:1.18,tempo:.85,crit:.08,trim:'#d0a2ff',upkeep:1,abilityRate:1,stagger:0},
  spectral:{name:'Spectral',scale:{int:1,luk:.5},damage:1.08,speed:1,tempo:1,crit:0,trim:'#83dfff',upkeep:.75,abilityRate:1,stagger:0}
};
function soulFormProfile(cls=progress?.cls,chosen=progress?.summonForm){
  const f=formInfo(cls)?.id||'neutral';
  const id=f==='reaver'&&['heavy','swift','spectral'].includes(chosen)?chosen:f==='reaver'?'spectral':f;
  const base=FORM_PROFILES[id]||FORM_PROFILES.neutral;
  return {...base,id,cls,capacity:cls==='soulweaver'?1:0,
    bleed:cls==='bloodsovereign'?.12:0,leech:cls==='bloodsovereign'?.05:0,
    voidBonus:cls==='voidlord'?1.2:1,abilityRate:cls==='voidlord'?.75:base.abilityRate,
    label:cls==='soulreaver'?'Reaver · '+base.name:base.name};
}
function setReaverForm(id){
  if(progress?.cls!=='soulreaver'||!['heavy','swift','spectral'].includes(id))return false;
  progress.summonForm=id;
  if(persistProgress)persistProgress();return true;
}
const summonAttributeScale=()=>soulFormProfile().scale;
const summonTempo=(s,profile=soulFormProfile())=>(rangedRole(s.role)?1100:s.role==='Scout'?720:900)*profile.tempo;
const summonUpkeep=(capacity,profile=soulFormProfile())=>capacity*profile.upkeep;
function normalizeSoulXP(raw){
  const clean={};
  for(const {id} of SOULS){
    const x=raw?.[id];
    if(Number.isFinite(x)&&x>0)clean[id]=Math.min(MAX_SOUL_XP,Math.floor(x));
  }
  return clean;
}
function bindSoulProgress(p,saveFn){
  progress=p;progress.summonXP=normalizeSoulXP(p.summonXP);persistProgress=saveFn;trainingSavePending=false;mode=modes.includes(p.summonMode)?p.summonMode:'Follow';
}
function soulLevel(id){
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
const evolutionTier=level=>level>=30?3:level>=20?2:level>=10?1:0;
function soulEvolution(id){
  const level=soulLevel(id).level,tier=evolutionTier(level),r=role(id);
  return {level,tier,title:TIERS[tier],name:EVOLUTION[r][tier],bonus:EVOLUTION_BONUS[tier],abilities:ABILITIES[r].slice(0,tier)};
}
const soulPower=id=>(1+.035*(soulLevel(id).level-1))*(1+soulEvolution(id).bonus);

// Every summoner level adds one point of base soldier attack power.
// Keep the level-one baseline, then scale with the owner, soul rank and training.
const summonerBonus=level=>Math.max(0,(Number.isFinite(level)?level:1)-1);
function soldierBaseDamage(s,p,stats,rally=false){
  const core=7.7+summonerBonus(p.level)+soulPassivePower(Math.max(1,rankOf(s.id)))*2;
  const form=soulFormProfile();
  const spell=form.id==='spectral'?Math.max(0,stats.spell||0)*.15:0;
  return Math.max(1,Math.round((core*(s.cost===2?1.45:1)*(rally?1.35:1)*(stats.dmgMult??1)+(stats.dmg||0)*.35+spell)*soulPower(s.id)*form.damage));
}
function gainSoulXP(s,amount,kill=false){
  if(!progress||!SOUL[s.id]||!rankOf(s.id)||!Number.isFinite(amount)||amount<=0)return;
  const before=soulLevel(s.id).level;
  progress.summonXP[s.id]=Math.min(MAX_SOUL_XP,(progress.summonXP[s.id]||0)+Math.floor(amount));
  const after=soulLevel(s.id).level;
  if(after>before){
    const evolved=evolutionTier(after)>evolutionTier(before);
    floatTxt(s.x,s.y-38,evolved?soulEvolution(s.id).name.toUpperCase():'SOUL LEVEL '+after,'#c0b6ff');
    addPart(s.x,s.y,'#9eb5ff',evolved?28:12,evolved?5:3);
    if(evolved)for(const copy of soldiers)if(copy.id===s.id)copy.evolutionFlash=1100;
  }
  if((kill||after>before)&&persistProgress)trainingSavePending=true;
}
// XP is awarded only for actual HP removed, not misses or invulnerable targets.
function soulCombatXP(e,beforeHP){
  if(!(e.hp<beforeHP))return 0;
  const kill=e.dead===true;
  return 1+(kill?(e.minion?2:Math.max(2,Math.round((e.type?.xp||8)*(e.xpMul||1)*(e.isBoss?2:1)))):0);
}
const modes=['Follow','Attack','Defend'];
let mode='Follow',selected=null,upkeep=0,boost=0,nextCombatId=0;
const behavior=()=>mode==='Attack'?{leash:850,range:850,vertical:420,recall:1050}:mode==='Defend'?{leash:105,range:125,vertical:100,recall:180}:{leash:165,range:220,vertical:180,recall:380};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const approach=(n,target,step)=>n+clamp(target-n,-step,step);
const sq=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function role(id){
  if(['brass','bramble','bone','aegis','statue','avalanche','glacier'].includes(id))return 'Guardian';
  if(['bat','briar','plague','frostwing','gyro','voidbat','shadow','ghoul'].includes(id))return 'Scout';
  if(['skull','fire','ice','lightning','venom','rimespear','tinker','gear'].includes(id))return 'Archer';
  if(['blood','drain','rot','abyssal','husk'].includes(id))return 'Warrior';
  return 'Mage';
}
const rangedRole=r=>r==='Archer'||r==='Mage';
const cost=id=>SOUL[id]?.parents?2:1;
const soulCapacity=p=>Math.min(8,3+Math.floor(Math.max(0,p.level-1)/10))+soulFormProfile().capacity;
const usedCapacity=()=>soldiers.reduce((n,s)=>n+s.cost,0);
const owned=()=>SOULS.filter(s=>rankOf(s.id)>0);
const validPlatform=q=>!q.off&&!q.spirit&&!q.seal&&q.w>=18;
const standing=(x,feet)=>platforms().find(q=>validPlatform(q)&&x>=q.wx-3&&x<=q.wx+q.w+3&&Math.abs(feet-q.y)<5);
const freeBody=(x,y,w,h,ignore)=>!platforms().some(q=>q!==ignore&&q.kind==='solid'&&!q.off&&x+w/2>q.wx&&x-w/2<q.wx+q.w&&y+h/2>q.y+1&&y-h/2<q.y+q.h);
function landing(p,s){
  const feet=p.y+p.h/2;
  const candidates=[];
  for(const q of platforms()){
    if(!validPlatform(q)||q.y<feet-9||q.y>feet+135)continue;
    const preferred=p.x-p.dir*(24+(s.index%4)*19);
    const x=clamp(preferred,q.wx+9,q.wx+q.w-9);
    if(Math.abs(x-p.x)>110||!freeBody(x,q.y-s.h/2,s.w,s.h,q))continue;
    candidates.push({x,y:q.y-s.h/2,score:Math.abs(x-preferred)+Math.abs(q.y-feet)*2.8});
  }
  return candidates.sort((a,b)=>a.score-b.score)[0]||null;
}
function phase(s,kind){s.phase=kind;s.age=0;s.target=null;s.targetScan=0;s.wind=0;s.vx=0;s.vy=0;s.airGoal=undefined;s.airJumps=1;s.climb=0;s.gliding=false;s.jump=0;s.drop=null;s.strike=null;}
function recall(s){if(s.phase==='body'||s.phase==='rise'){phase(s,'dissolve');addPart(s.x,s.y,'#b477ff',10,3);}}
function commandSummons(cmd){
  if(cmd==='Recall'){mode='Follow';soldiers.forEach(recall);}
  else if(modes.includes(cmd)){mode=cmd;soldiers.forEach(s=>{s.target=null;s.targetScan=0;s.wind=0;});}
  if(progress&&modes.includes(cmd)&&progress.summonMode!==mode){progress.summonMode=mode;persistProgress?.();}
}
function clearSummons(){soldiers.length=0;mode=modes.includes(progress?.summonMode)?progress.summonMode:'Follow';upkeep=0;boost=0;}
function transferSummons(p){
  if(p.dead||weaponType()!=='staff'){clearSummons();return;}
  for(const s of soldiers){s.x=p.x-p.dir*(75+s.index*15);s.y=p.y-30;phase(s,'spirit');s.trail=[];}
}
function rallySummons(p,ultimate=false){
  if(!soldiers.length){floatTxt(p.x,p.y-44,'SUMMON A SOUL FIRST','#bca0ff');return;}
  commandSummons('Recall');boost=ultimate?9000:4500;
  floatTxt(p.x,p.y-44,ultimate?'SOUL LEGION':'SOUL RALLY','#a5baff');
}
function staffCast(p,d){
  if(weaponType()!=='staff'||p.dead)return false;
  if(d.id==='crouch'){commandSummons('Recall');floatTxt(p.x,p.y-44,'RECALL','#bca0ff');return true;}
  if(d.id!=='up')return false;
  const choices=owned();
  if(!choices.length){floatTxt(p.x,p.y-44,'HARVEST A SOUL FIRST','#bca0ff');return false;}
  if(!choices.some(s=>s.id===selected))selected=choices[0].id;
  const id=selected,n=cost(id),r=role(id);
  if(usedCapacity()+n>soulCapacity(p)){floatTxt(p.x,p.y-44,'SOUL CAPACITY FULL','#bca0ff');return false;}
  // A soul is a learned archetype, not a consumable. MP pays for each soldier.
  const price=Math.max(1,Math.ceil((6+n*5)*(1-(stats().manaCost||0)/100)));
  if(p.mp<price){floatTxt(p.x,p.y-44,'NOT ENOUGH MANA','#a5baff');return false;}
  p.mp-=price;updateMP();
  const index=Array.from({length:9},(_,i)=>i).find(i=>!soldiers.some(s=>s.index===i))??soldiers.length;
  const s={id,role:r,cost:n,index,x:p.x,y:p.y-15,w:16,h:r==='Guardian'?35:30,dir:p.dir,vx:0,vy:0,phase:'spirit',age:0,off:0,stuck:0,jump:0,cd:350,wind:0,anim:0,trail:[],target:null,targetScan:index*17,airJumps:1,ground:false,rank:Math.max(1,rankOf(id))};
  s.combatId=nextCombatId++;s.maxHp=Math.max(1,Math.round((35+Math.max(1,p.level)*3+Math.max(0,p.maxHp||0)*.12+soulLevel(id).level*4)*(r==='Guardian'?1.65:r==='Warrior'?1.2:r==='Scout'?.85:1)*(n===2?1.3:1)));s.hp=s.maxHp;s.hurtT=0;s.guardCD=0;s.blockT=0;
  const land=landing(p,s);if(land){s.x=land.x;s.y=land.y;s.phase='rise';}
  s.abilityCD=[1800,4500,8500];
  const evo=soulEvolution(id);
  soldiers.push(s);addPart(s.x,s.y,'#9368ff',12+evo.tier*6,3+evo.tier);
  floatTxt(p.x,p.y-44,evo.name.toUpperCase(),'#bba0ff');return true;
}
// Exact segment/AABB intersection: one bounded geometry pass, never a distance-sized loop.
function lineClear(ax,ay,bx,by){
  if(![ax,ay,bx,by].every(Number.isFinite))return false;
  const dx=bx-ax,dy=by-ay;
  for(const q of platforms()){
    if(q.kind!=='solid'||q.off||![q.wx,q.y,q.w,q.h].every(Number.isFinite))continue;
    if(Math.max(ax,bx)<=q.wx||Math.min(ax,bx)>=q.wx+q.w||Math.max(ay,by)<=q.y||Math.min(ay,by)>=q.y+q.h)continue;
    let lo=0,hi=1;
    for(const [v,d,min,max] of [[ax,dx,q.wx,q.wx+q.w],[ay,dy,q.y,q.y+q.h]]){
      if(Math.abs(d)<1e-9){if(v<=min||v>=max){lo=1;hi=0;break;}continue;}
      const a=(min-v)/d,b=(max-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      if(hi<=lo)break;
    }
    if(hi>lo&&hi>0&&lo<1)return false;
  }
  return true;
}
function damageSoldier(s,damage,{unblockable=false,intercept=false}={}){
  if(!soldiers.includes(s)||s.phase!=='body'||s.hp<=0||!Number.isFinite(damage)||damage<=0)return false;
  const blocking=!unblockable&&!intercept&&mode==='Defend'&&!(s.guardCD>0)&&!s.strike&&s.wind===0;
  if(blocking){s.guardCD=s.role==='Guardian'?650:1000;s.blockT=300;floatTxt(s.x,s.y-35,'BLOCK','#9eeaff');}
  const dealt=Math.min(s.hp,Math.max(1,Math.round(damage*(s.role==='Guardian'?.72:1)*(blocking?(s.role==='Guardian'?.35:.55):1))));s.hp-=dealt;s.hurtT=180;
  floatTxt(s.x,s.y-24,'-'+dealt,'#ff9eab');addPart(s.x,s.y,'#a75dce',5,2);
  if(s.hp===0){soldiers.splice(soldiers.indexOf(s),1);floatTxt(s.x,s.y-38,'SOUL FALLEN','#d4a1ff');addPart(s.x,s.y,'#9970ff',16,4);}
  return true;
}
function protectOwner(p,damage,sourceX){
  if(mode!=='Defend'||!Number.isFinite(sourceX)||!Number.isFinite(damage)||damage<=1)return damage;
  const side=Math.sign(sourceX-p.x)||p.dir||1;
  const candidates=combatTargets().filter(s=>Math.abs(s.x-p.x)<=75&&Math.abs(s.y-p.y)<=45&&(s.x-p.x)*side>=-8&&lineClear(s.x,s.y,p.x,p.y)&&!(s.guardCD>0)&&!s.strike&&s.wind===0).sort((a,b)=>(a.role==='Guardian'?0:1)-(b.role==='Guardian'?0:1)||Math.abs(a.x-p.x)-Math.abs(b.x-p.x)||a.index-b.index);
  const s=candidates[0];if(!s)return damage;
  const cost=s.role==='Guardian'?.72:1,share=s.role==='Guardian'?.8:.65,absorbed=Math.min(damage-1,Math.floor(damage*share),Math.floor(s.hp/cost));
  if(absorbed<=0)return damage;
  s.guardCD=s.role==='Guardian'?850:1200;s.blockT=360;s.dir=side;damageSoldier(s,absorbed,{intercept:true});floatTxt(p.x,p.y-48,'SOUL GUARD','#9eeaff');return damage-absorbed;
}
function combatTargets(){return soldiers.filter(s=>s.phase==='body'&&s.hp>0);}
function eligibleTarget(s,p,e){
  if(!e||e.dead||e.hidden||!Number.isFinite(e.hp)||e.hp<=0||![e.wx,e.y].every(Number.isFinite))return false;
  const {leash,range,vertical}=behavior();
  return Math.abs(e.y-s.y)<=vertical&&Math.hypot(e.wx-p.x,e.y-p.y)<=leash&&Math.hypot(e.wx-s.x,e.y-s.y)<=range;
}
function enemyTarget(s,p,enemies){
  let best=null,score=Infinity;
  for(const e of enemies){
    if(!eligibleTarget(s,p,e))continue;
    const d=Math.hypot(e.wx-s.x,e.y-s.y)-(e===s.target?30:0);
    if(d>=score)continue;
    const v=d+(lineClear(s.x,s.y,e.wx,e.y)?0:45);
    if(v<score){best=e;score=v;}
  }
  return best;
}
function jumpGoal(s,tx,ty){
  const foot=s.y+s.h/2;
  if(ty>=foot-20)return null;
  let best=null,score=Infinity;
  for(const q of platforms()){
    const rise=foot-q.y;if(!validPlatform(q)||rise<18||rise>220||q.y<ty-45)continue;
    const dest=clamp(tx, q.wx+9,q.wx+q.w-9),near=clamp(s.x,q.wx+9,q.wx+q.w-9);
    const x=Math.abs(dest-s.x)<=205?dest:near;
    if(Math.abs(x-s.x)>205||!freeBody(x,q.y-s.h/2,s.w,s.h,q))continue;
    const v=Math.abs(x-tx)+Math.abs(q.y-ty)*1.1+Math.abs(x-s.x)*.25;
    if(v<score){best={x,y:q.y};score=v;}
  }
  return best;
}
function climbWall(s,dir){
  if(!dir)return null;
  const edge=s.x+dir*(s.w/2+3),top=s.y-s.h/2,bottom=s.y+s.h/2;
  return platforms().find(q=>q.kind==='solid'&&!q.off&&!q.spirit&&!q.seal&&!q.cracked&&q.h>=26&&q.y<bottom-8&&q.y+q.h>top+4&&Math.abs(edge-(dir>0?q.wx:q.wx+q.w))<=8);
}
function moveBody(s,p,tx,ty,dt,scale,engaging=false){
  const feet=s.y+s.h/2,dx=tx-s.x;
  const ground=s.vy>=0?standing(s.x,feet):null;
  s.jump=Math.max(0,s.jump-dt);s.gliding=false;s.climb=0;
  if(ground){s.airJumps=1;if(s.vy>=0)s.airGoal=undefined;}
  const elevated=ty<feet-26;
  let steer=dx;
  if(ground&&s.jump<=0){
    const goal=jumpGoal(s,tx,ty);
    if(goal||elevated&&Math.abs(dx)<180){
      s.vy=-11.8;s.jump=220;s.airGoal=goal?.x??tx;steer=s.airGoal-s.x;
    }else if(Math.abs(dx)>22&&!standing(s.x+Math.sign(dx)*19,feet)&&ty<=feet+20){
      s.vy=-10.8;s.jump=220;s.airGoal=tx;
    }
  }else if(!ground&&s.airJumps>0&&s.jump<=0&&elevated&&s.vy>=-3){
    s.vy=-10.8;s.airJumps--;s.jump=220;s.airGoal=tx;
  }
  if(!ground&&s.airGoal!==undefined&&!engaging)steer=s.airGoal-s.x;
  const speed=(s.role==='Scout'?4.8:s.role==='Guardian'?3.6:4.2)*soulFormProfile().speed;
  s.vx=approach(s.vx,Math.abs(steer)>5?Math.sign(steer)*speed:0,.8*scale);
  if(Math.abs(steer)>5)s.dir=Math.sign(steer);
  const drop=ground&&ground.kind==='plat'&&ty>feet+45&&Math.abs(dx)<65?ground:null;
  if(drop)s.drop=drop;
  if(s.drop&&feet>s.drop.y+10)s.drop=null;
  const wall=elevated&&climbWall(s,Math.sign(dx)||s.dir);
  if(wall&&s.vy>=-3){
    s.climb=Math.sign(dx)||s.dir;s.dir=s.climb;s.vy=-3.8;s.vx=0;
  }else{
    s.vy=Math.min(12,s.vy+.55*scale);
    if(!ground&&s.vy>1.8&&(Math.abs(steer)>20||engaging&&ty<feet&&Math.abs(ty-feet)<80)){s.gliding=true;s.vy=1.8;}
  }
  s.x=clamp(s.x+s.vx*scale,s.w/2,worldWidth()-s.w/2);s.y+=s.vy*scale;
  const res=resolveGroundCollision(s.x,s.y,s.w,s.h,s.vy*scale,q=>q===s.drop||q.spirit);
  if(res.onGround){s.y=res.y;s.vy=0;s.airGoal=undefined;s.airJumps=1;}
  const hit=pushOutSolids(s);s.ground=res.onGround||hit.floor||s.vy>=0&&!!standing(s.x,s.y+s.h/2);
  if(s.ground&&s.jump<=0&&hit.wall&&Math.abs(dx)>22){s.vy=-11.2;s.jump=220;s.airGoal=tx;s.airJumps=1;}
}
function nextAbility(s){
  const list=soulEvolution(s.id).abilities;
  if(!s.abilityCD)s.abilityCD=[1800,4500,8500];
  for(let i=list.length-1;i>=0;i--)if(s.abilityCD[i]<=0){s.abilityCD[i]=Math.round(list[i].cd*soulFormProfile().abilityRate);return {...list[i],tier:i+1};}
  return null;
}
function abilityTargets(s,e,p,enemies,ability){
  if(!ability||ability.max<=1)return [e];
  const {leash}=behavior();
  return [e,...enemies.filter(o=>o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.wx-e.wx,o.y-e.y)<=ability.radius&&Math.hypot(o.wx-p.x,o.y-p.y)<=leash&&lineClear(s.x,s.y-6,o.wx,o.y)).sort((a,b)=>Math.hypot(a.wx-e.wx,a.y-e.y)-Math.hypot(b.wx-e.wx,b.y-e.y)).slice(0,ability.max-1)];
}
function attack(s,e,p,dt,enemies){
  if(!e||e.dead||e.hidden)return false;
  const ranged=rangedRole(s.role),reach=ranged?155:35,dx=e.wx-s.x,dy=e.y-s.y;
  if(Math.abs(dx)>reach+Math.min(18,(e.w||0)/2)||Math.abs(dy)>(ranged?100:35)+Math.min(15,(e.h||0)/2)||!lineClear(s.x,s.y-6,e.wx,e.y)){s.wind=0;return false;}
  s.dir=Math.sign(dx)||s.dir;s.vx=0;
  if(s.cd>0)return true;
  s.wind+=dt;
  const form=soulFormProfile();
  const windup=(ranged?300:s.ground?220:115)*form.tempo;
  s.windMax=windup;
  if(s.wind<windup)return true;
  s.wind=0;s.cd=summonTempo(s,form);
  const base=soldierBaseDamage(s,p,stats(),boost>0);
  const ability=nextAbility(s),targets=abilityTargets(s,e,p,enemies,ability);
  for(const target of targets){
    if(target.dead||target.hidden)continue;
    const spellMult=ability?Math.max(0,1+(stats().spellPct||0)/100)*form.voidBonus:1;
    const roll=meleeDamage(base*(ability?.mult||1)*spellMult*(target===e?1:.65),target,'staff',{scale:form.scale,critBonus:form.crit}),beforeHP=target.hp;
    target.lastWeapon='staff';hitEnemy(target,roll.dmg);
    gainSoulXP(s,soulCombatXP(target,beforeHP),target.dead===true);
    if(target.hp<beforeHP){
      const dealt=beforeHP-target.hp;
      const stagger=Math.max(ability?.stun||0,form.stagger);
      if(!target.dead&&stagger&&!target.isBoss)target.stun=Math.max(target.stun||0,stagger);
      if(form.bleed&&!target.dead){
        const left=Math.max(1,Math.round(dealt*form.bleed));
        // Refresh only if stronger than an existing bleed (never erase a class skill's stronger bleed).
        if(!target.bleed||target.bleed.left<left)setBleed(target,{left,t:3000,k:0});
      }
      const healPct=form.leech+(ability?Math.max(0,stats().spellLs||0)/100:0);
      if(healPct>0&&!p.dead){const hp=Math.min(p.maxHp,p.hp+Math.floor(dealt*healPct));if(hp>p.hp){p.hp=hp;updateHP();}}

      if(!target.dead&&ability?.slow)target.slowT=Math.max(target.slowT||0,ability.slow);
      floatTxt(target.wx,target.y-30,'-'+roll.dmg,'#b8a2ff');target.hitFlash=Math.max(target.hitFlash||0,70);addPart(target.wx,target.y,'#987bff',ability?10:6,3);
    }
  }
  if(ability){floatTxt(s.x,s.y-42,ability.name.toUpperCase(),'#b8d9ff');s.burst={x:e.wx,y:e.y,life:480,max:480,radius:Math.max(22,ability.radius),tier:ability.tier};}
  s.strike={x:e.wx,y:e.y,life:300,max:300,ranged};
  return true;
}
function updateSummons(dt,p,enemies){
  if(p.dead||weaponType()!=='staff'){if(soldiers.length)clearSummons();return;}
  for(let i=soldiers.length-1;i>=0;i--)if(!rankOf(soldiers[i].id)){const gone=soldiers.splice(i,1)[0];addPart(gone.x,gone.y,'#a377ff',8,3);}
  while(soldiers.length&&usedCapacity()>soulCapacity(p)){const dismissed=soldiers.pop();addPart(dismissed.x,dismissed.y,'#a377ff',8,3);}
  if(!soldiers.length||!Number.isFinite(dt)||dt<=0||![p.x,p.y,p.h].every(Number.isFinite))return;
  const roster=new Set(enemies);
  const scale=clamp(dt/16.667,.1,2);boost=Math.max(0,boost-dt);
  upkeep+=dt;
  if(upkeep>=5000){upkeep-=5000;const charge=summonUpkeep(usedCapacity());
    if(p.mp>=charge){p.mp-=charge;updateMP();}
    else {const s=soldiers.pop();if(s)addPart(s.x,s.y,'#a377ff',10,3);floatTxt(p.x,p.y-44,'SOUL FADED — LOW MP','#bca0ff');}
  }
  for(const s of soldiers){
    if(![s.x,s.y,s.vx,s.vy].every(Number.isFinite)){s.x=p.x;s.y=p.y-15;phase(s,'spirit');s.trail=[];}
    s.age+=dt;s.anim+=dt;s.cd=Math.max(0,s.cd-dt);s.hurtT=Math.max(0,(s.hurtT||0)-dt);s.guardCD=Math.max(0,(s.guardCD||0)-dt);s.blockT=Math.max(0,(s.blockT||0)-dt);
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
    const visible=isVisible(s,p);
    s.off=visible?0:s.off+dt;
    if(s.y>mapHeight()+35){damageSoldier(s,s.hp/(s.role==='Guardian'?.72:1),{unblockable:true});continue;}
    if(distance>behavior().recall){recall(s);continue;}
    const followX=mode==='Defend'?p.x+(s.index%2===0?1:-1)*(24+Math.floor(s.index/2)*12):p.x-p.dir*(25+s.index*19),followY=p.y+p.h/2;
    let target=roster.has(s.target)&&eligibleTarget(s,p,s.target)?s.target:null;
    s.targetScan=(s.targetScan||0)-dt;
    if(distance>behavior().leash+60)target=null;
    else if(s.targetScan<=0){target=enemyTarget(s,p,enemies);s.targetScan=120+(s.index%4)*13;}
    const tx=target?(mode==='Defend'?clamp(target.wx,p.x-65,p.x+65):target.wx):followX,ty=target?target.y+s.h/2:followY;
    const oldX=s.x,oldY=s.y;
    if(target!==s.target)s.wind=0;s.target=target;
    const fighting=!(s.blockT>0)&&attack(s,target,p,dt,enemies);
    moveBody(s,p,fighting||s.blockT>0?s.x:tx,s.blockT>0?s.y+s.h/2:ty,dt,scale,!!target);
    if(!fighting&&(target||distance>90)&&Math.hypot(s.x-oldX,s.y-oldY)<.65)s.stuck+=dt;else s.stuck=Math.max(0,s.stuck-dt*2);
    if(s.stuck>1700)recall(s);
  }
  // One progression write per army update, even when several soldiers kill at once.
  if(trainingSavePending&&persistProgress){trainingSavePending=false;persistProgress();}
}

return {soldiers,soulFormProfile,setReaverForm,summonAttributeScale,summonTempo,summonUpkeep,normalizeSoulXP,bindSoulProgress,soulLevel,evolutionTier,soulEvolution,soulPower,summonerBonus,soldierBaseDamage,soulCapacity,usedCapacity,commandSummons,clearSummons,transferSummons,rallySummons,staffCast,updateSummons,damageSoldier,protectOwner,combatTargets,FORM_PROFILES,modes,owned,cost,get mode(){return mode;},get selected(){return selected;},select:id=>{if(id!==null&&!owned().some(s=>s.id===id))return false;selected=id;return true;}};
}
