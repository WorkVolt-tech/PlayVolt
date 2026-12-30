// Shared original elite mutations, adaptive counters and challenge rotation.
export const ELITE_MUTATIONS=[
 {id:'berserker',label:'Berserker',color:'#ff6542'},
 {id:'vampiric',label:'Vampiric',color:'#e74383'},
 {id:'elemental',label:'Elemental',color:'#69bfff'},
 {id:'armored',label:'Armored',color:'#e4c77a'},
 {id:'summoner',label:'Summoner',color:'#8ee482'},
 {id:'phantom',label:'Phantom',color:'#b69cff'}
];
export function eliteMutationAt(x,y,lv){return ELITE_MUTATIONS[Math.abs(Math.floor(x*13+y*7+lv*17))%ELITE_MUTATIONS.length];}

export function elementalEnemyType(type,mutation,x){
 return mutation?.id==='elemental'?{...type,elem:type.elem||['fire','frost','lightning'][Math.abs(Math.floor(x/37))%3]}:type;
}
export function vampiricRecovery(e,h0,h1){
 if(h1<h0&&e.mutationId==='vampiric')e.hp=Math.min(e.maxHp,e.hp+Math.max(1,Math.round((h0-h1)*.6)));
}
export function createAdaptiveAttacks(env){
 const byId=Object.create(null);
 const summon={attackId:'adaptive:summon',name:'Call reinforcements',windup:900,active:120,recover:1100,dmg:0,noCombo:true,onStart:e=>{
  const x=Math.max(40,Math.min(env.width()-40,e.wx-e.dir*65));
  env.spawnReinforcement(e,x,e.y+e.h/2-(e.type.h||36)/2-2,Math.max(20,e.type.hp*.45));
 }};
 byId[summon.attackId]=summon;
 function pressure(punish,guard){
  const id='adaptive:'+ (punish?'heal':guard?'guard':'range')+':'+(guard?'slow':'fast');
  if(!Object.hasOwn(byId,id))byId[id]={attackId:id,name:punish?'Healing pursuit':guard?'Guard pressure':'Range pressure',heavy:true,windup:guard?900:650,active:120,recover:950,dmg:0,noCombo:true,track:true,onStart:e=>{
   const p=env.target(e),a=Math.atan2(p.y-e.y,p.x-e.wx);
   for(let i=-1;i<=1;i++)env.shoot(e,a+i*.22,guard?4:5.5,{dmg:guard?14:12,r:5,col:'#ffb36a',life:120});
  }};
  return byId[id];
 }
 // Pre-create every reachable definition so checkpoints restore before AI runs.
 pressure(true,true);pressure(true,false);pressure(false,true);pressure(false,false);
 function choose(e,p){
  if(!(e.isBoss||e.elite)||e.hidden||e.cool>0||e.adaptCD>0||e.comboRest>0)return false;
  const {dist,dy}=e.toPlayer();if(dist>410||Math.abs(dy)>130)return false;
  const healed=(p.potionSerial||0)!==(e.seenPotion||0);
  e.seenPotion=p.potionSerial||0;
  const punish=healed&&p.clock-(p.lastHealthPotion??-1e9)<900&&dist<330;
  const ranged=dist>185&&(p.atk||e.rangePressure>1300);
  const guard=p.guarding&&dist<105&&e.guardPressure>850;
  const summoner=e.mutationId==='summoner'&&!(e.summonCD>0)&&env.reinforcementCount(e)<2;
  if(!punish&&!ranged&&!guard&&!summoner)return false;
  e.adaptCD=e.isBoss?5200:7000;
  if(summoner){e.summonCD=12000;e.begin(summon);return true;}
  e.begin(pressure(punish,guard));return true;
 }
 return {byId,choose};
}
export function createChallengeAttacks(type,pattern,elite,env){
  const style=pattern||({skeleton:'bones',blood_knight:'fire',necromancer:'pillar',bat:'roots',ghost:'nova',gargoyle:'steam'}[type.base||type.hurtId]||'bones');
  const sequence=[
    {name:'delayed pursuit',heavy:true,windup:780,active:180,recover:elite?650:850,dmg:0,track:true,
      onStart:e=>{const x=env.target(e).x;for(const [i,dx] of [0,-85,85].entries())env.groundHazard(e,x+dx,style,style==='fire'||style==='poison'?20:65,{warn:500+i*200,active:270,dmg:elite?9:15,w:38});}},
    {name:'rolling barrage',windup:560,active:240,recover:elite?700:900,dmg:0,
      onStart:e=>{const x=env.target(e).x,dir=Math.sign(x-e.wx)||1;for(let i=0;i<(elite?3:5);i++)env.groundHazard(e,x+dir*(i-1)*65,style,style==='fire'||style==='poison'?20:80,{warn:550+i*150,active:260,dmg:elite?8:14,w:34});}},
    {name:'crossfire',heavy:true,windup:850,active:160,recover:1050,dmg:0,
      onStart:e=>{const a=Math.atan2(env.target(e).y-e.y,env.target(e).x-e.wx);for(let i=-1;i<=1;i++)env.shoot(e,a+i*.32,4.2,{dmg:elite?8:13,r:5,col:'#ffb36a',life:150});}}
  ];

 for(let i=0;i<sequence.length;i++)sequence[i].attackId='challenge:'+style+':'+(elite?'elite':'boss')+':'+i;
 return sequence;
}
export function challengeAI(e,dt,sequence,elite,original){
    const {dist,dy}=e.toPlayer();
    if(e.cool<=0&&dist<360&&Math.abs(dy)<150&&!e.hidden){
      e.challengeTurn=(e.challengeTurn||0)+1;
      if(e.challengeTurn%(elite?4:3)===0){
        const i=(Math.floor(e.challengeTurn/(elite?4:3))-1+(e.phase2?1:0))%sequence.length;
        e.begin(sequence[i]);return;
      }
    }

 original(e,dt);
}

// Original campaign boss challenge style, including explicit sentinel overrides.
export function bossChallengePattern(boss,region){return boss.pattern||({keep:'fire',wood:'roots',crypt:'bones',swamp:'poison',clock:'steam',frost:'nova',sanctuary:'pillar',abyss:'tentacle'}[region]);}
