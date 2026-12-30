import {lairDay,lairBossIndex} from '../combat/lairCalendar.js';
// Daily lair: seven original combat archetypes and animated, floor-anchored bodies.
import { Enemy, shoot, glow } from './enemy.js';
import { ET } from './enemyTypes.js';
import { hazard } from './bosses.js';
import { beat, between, charge, mix, mix2 } from './enemyMotion.js';
import { lairBeast, lairFighter, lairMage } from './gothicBosses.js';
import { game } from '../game.js';
import { player } from './player.js';
import { S, GROUND, WORLD_W } from '../core/state.js';
import { surfaceAt } from '../world/level.js';
import { notif } from '../core/util.js';

export const LAIR_BOSSES=[
 {id:'morph',name:'VHALOR, THE MANY-FACED',reward:'lair_morph',hp:1.05,w:48,h:74,col:'#b58cff'},
 {id:'beast',name:'GROMMAW, THE MOUNTAIN THAT WALKS',reward:'lair_beast',hp:1.45,w:144,h:146,col:'#ef8f45'},
 {id:'speed',name:'SYLITH, THE LAST FLASH',reward:'lair_speed',hp:.82,w:26,h:56,col:'#70e7f4'},
 {id:'summon',name:'MORVANE, THE GRAVE CHOIR',reward:'lair_summon',hp:1.05,w:50,h:88,col:'#9be879'},
 {id:'magic',name:'ASTRAEL, THE STARLESS ARCHON',reward:'lair_magic',hp:1,w:58,h:96,col:'#c5a1ff'},
 {id:'ranged',name:'KAELIX, THE HUNDRED BARRELS',reward:'lair_ranged',hp:.95,w:44,h:72,col:'#ffcf78'},
 {id:'physical',name:'DRAEVEN, THE LIVING ARSENAL',reward:'lair_physical',hp:1.2,w:56,h:86,col:'#f0ad91'}
];
export const LAIR_WAVES=[
 ['skeleton','bat','skeleton','ghost'],
 ['blood_knight','necromancer','bat','gargoyle','skeleton','elite:skeleton'],
 ['elite:blood_knight','ghost','necromancer','gargoyle','elite:necromancer','skeleton','bat']
];
export function lairBossForDay(day){const index=lairBossIndex(day);return {...LAIR_BOSSES[index],day,index};}
export function dailyLairBoss(now=Date.now()){return lairBossForDay(lairDay(now));}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const box=(e,reach,h,oy=0)=>({x:e.wx+e.dir*reach*.45,y:e.y+oy,w:reach,h});
const aim=e=>Math.atan2(player.y-e.y,player.x-e.wx);
function groundMark(x,style,w,h,warn,dmg){
 x=clamp(x,35,WORLD_W-35);const floor=surfaceAt(x,player.y);
 hazard({x,top:floor-h,floor,w,h,style,warn,active:270,dmg});
}
function fan(e,n,spread,speed,dmg,col,extra={}){
 const a=aim(e);for(let i=0;i<n;i++)shoot(e,a+(i-(n-1)/2)*spread,speed,{dmg,r:5,col,life:170,...extra});
}
const melee=(name,pose,reach,height,windup,active,recover,dmg,speed=0)=>({
 name,pose,windup,active,recover,dmg,heavy:windup>=600,
 onStart:e=>{e.vx=e.dir*speed;},box:e=>box(e,reach,height,e.h*.18)
});
const shot=(name,pose,windup,recover,fn)=>({name,pose,windup,active:180,recover,dmg:0,heavy:windup>=600,onStart:fn});
const delayed=()=>shot('Delayed eruption','cast',720,900,e=>{const x=player.x;[-110,0,110].forEach((dx,i)=>groundMark(x+dx,'pillar',42,110,450+i*200,16));});
const ram=melee('Crushing charge','ram',140,76,820,340,850,26,9);
const claws=melee('Rending claws','claw',82,58,430,180,520,15,5);
const dash=melee('Flash step','dash',66,48,330,180,480,14,12);
const slam=shot('Seismic fracture','slam',900,1050,e=>{for(let i=-2;i<=2;i++)groundMark(e.wx+i*110,'roots',55,75,350+Math.abs(i)*140,22);});
const summonAttack=shot('Raise the choir','summon',850,1050,e=>{
 const live=game.enemies.filter(m=>m.minion&&!m.dead).length;
 for(let i=0;i<Math.min(3,4-live);i++){
  const t=[ET.skeleton,ET.ghost,ET.blood_knight][i],x=clamp(e.wx+(i-1)*100,70,WORLD_W-70);
  const m=new Enemy(t,x,GROUND-t.h/2-(t.flying?80:2),{minion:true,lvl:S.regionLevel});m.rise=0;m.alertT=30;game.enemies.push(m);
 }
});
const moves={
 morph:[
  [claws,ram],
  [shot('Spectral volley','cast',540,700,e=>fan(e,5,.22,4.3,14,'#c7a0ff',{homing:.012})),delayed()],
  [dash,melee('Twin fang','claw',94,44,480,180,600,19,7)]
 ],
 beast:[ram,slam,melee('Mountain sweep','claw',180,110,700,260,900,25,3)],
 speed:[dash,melee('Delayed flash','dash',80,50,660,180,550,19,14),shot('Afterimage knives','throw',420,650,e=>fan(e,3,.2,7.5,12,'#75edff'))],
 summon:[summonAttack,shot('Grave rain','cast',680,900,e=>{for(let i=-1;i<=1;i++)groundMark(player.x+i*90,'bones',38,60,650+i*100,13);}),melee('Reaper stroke','scythe',100,66,650,200,780,19,2)],
 magic:[delayed(),shot('Astral convergence','cast',820,900,e=>fan(e,7,.19,3.9,13,'#d4aaff',{homing:.018})),shot('Comet field','cast',720,1050,e=>{const x=player.x;for(let i=-2;i<=2;i++)groundMark(x+i*100,'nova',70,85,600+Math.abs(i)*100,19);})],
 ranged:[shot('Longbow volley','bow',650,750,e=>fan(e,3,.18,7,15,'#ffdf9a')),shot('Crossbow burst','crossbow',490,760,e=>fan(e,5,.12,8,12,'#dfeaff')),shot('Cannon shell','cannon',900,1100,e=>{const a=aim(e);shoot(e,a,5,{r:12,dmg:24,col:'#ff9148',life:160});groundMark(player.x,'fire',70,22,800,15);})],
 physical:[melee('Greatsword cleave','greatsword',112,80,700,220,850,24,4),melee('Spear thrust','spear',155,44,530,180,660,20,6),melee('Axe execution','axe',95,90,850,200,950,28,3),melee('Twin blade rush','daggers',75,55,350,200,530,16,8)]
};
function poly(c,p,col){c.fillStyle=col;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function ellipse(c,x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
function line(c,x,y,x2,y2,col,w=3){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function weapon(c,e,pose,col,sleeve=null){
 // guns and bows take aim and kick back, spears draw back and thrust, staffs rise and point, blades swing
 const aim=pose==='bow'||pose==='crossbow'||pose==='cannon',staff=pose==='cast'||pose==='summon',{g,o}=beat(e),idle=.5+Math.sin(e.animT*.06)*.05;
 const a=aim?mix(e,idle,-.3,pose==='cannon'?-.22:-.08):staff?mix(e,idle,-1.75,pose==='summon'?.75:-.1):pose==='spear'?mix(e,idle,-.12,0):e.state==='active'?-1.9+3.1*e.prog:mix(e,idle,-1.9,1.2);
 const push=aim?mix(e,0,2,pose==='cannon'?-9:-4):pose==='spear'?mix(e,0,-14,16):0,hx=12+Math.cos(a)*push,hy=-5+Math.sin(a)*push-(staff?9*g:0);
 if(sleeve){const s=[e.w*.26,-e.h*.2];c.strokeStyle=sleeve;c.lineWidth=6;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(...s);c.lineTo(...between(s,[hx+2,hy],.25));c.lineTo(hx+2,hy);c.stroke();}
 c.save();c.translate(hx,hy);c.rotate(a);
 if(pose==='bow'){c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.arc(4,0,21,-1.3,1.3);c.stroke();{const pull=10-16*g;line(c,10,-20,pull,0,'#eee',1);line(c,pull,0,10,20,'#eee',1);if(g>.1)line(c,pull,0,30,0,'#ffdf9a',2);}}
 else if(pose==='crossbow'||pose==='cannon'){c.fillStyle='#3c3540';c.fillRect(0,-5,pose==='cannon'?44:32,10);c.fillStyle=col;c.fillRect(12,-3,22,6);if(pose==='crossbow')line(c,20,-15,20,15,col,4);const k=charge(e);if(k>.1)glow(pose==='cannon'?46:34,0,col,(pose==='cannon'?20:11)*k,.8*k);}
 else if(pose==='cast'||pose==='summon'){line(c,0,0,36,0,'#705c88',4);ellipse(c,40,0,7,7,col);glow(40,0,col,12+charge(e)*12,.45+charge(e)*.3);}
 else{const len=pose==='spear'?68:pose==='daggers'?24:pose==='axe'?38:pose==='scythe'?48:44;line(c,0,0,len,0,'#675747',4);poly(c,pose==='axe'?[[len-13,-14],[len+12,-12],[len+12,12],[len-13,14]]:pose==='scythe'?[[len-3,0],[len+14,-21],[len+22,-18],[len+5,8]]:[[8,-4],[len,-3],[len+8,0],[len,3],[8,4]],col);}
 c.restore();
}
function drawBoss(c,e,d){
 const col=d.col, floor=e.h/2, h=e.h,w=e.w,t=e.animT,pose=e.atk?.pose||e.lastPose||'greatsword';
 c.save();c.beginPath();c.rect(-500,-500,1000,500+floor);c.clip();
 if(d.id==='beast'||(d.id==='morph'&&e.form===0)){
   c.save();lairBeast(c,e,d);c.restore();
 }else if(d.id==='magic'||(d.id==='morph'&&e.form===1)){
   lairMage(c,e,d);
   for(let i=0;i<3;i++){c.strokeStyle=col;c.lineWidth=1.5;c.beginPath();const q=mix(e,1,.8,1.25);c.ellipse(0,-h*.08,(w*.48+i*4)*q,(h*.24+i*4)*q,t*.015+i,0,Math.PI*2);c.stroke();}
   for(let i=0;i<4;i++){const a=t*.03+i*Math.PI/2;const q=mix(e,1,.75,1.35);ellipse(c,Math.cos(a)*w*.55*q,Math.sin(a)*h*.3*q,4,4,col);}
   weapon(c,e,'cast',col);
 }else{
   const dark=d.id==='speed'?'#1e3c4c':d.id==='summon'?'#243628':d.id==='ranged'?'#40382d':'#352a3a';
   if(d.id==='summon'){const s=[-w*.22,-h*.2],p=mix2(e,[-w*.2,0],[-w*.62,-h*.46],[-w*.66,-h*.06]);c.strokeStyle=dark;c.lineWidth=7;c.lineCap='round';c.beginPath();c.moveTo(...s);c.lineTo(...between(s,p,-.15));c.lineTo(...p);c.stroke();ellipse(c,p[0],p[1],3.4,3.4,'#d3d4ba');const k=charge(e);if(k>.06)glow(p[0],p[1]-3,col,16*k,.8*k);}   // the free hand calls the choir
   lairFighter(c,e,d,dark);
   if(d.id==='ranged'){c.fillStyle='#99917e';c.fillRect(-w*.45,-h*.18,8,30);for(let i=0;i<3;i++)line(c,-w*.4,-h*.18+i*7,-w*.2,-h*.18+i*7,col,2);}
   if(d.id==='speed'&&e.state==='active'){c.globalAlpha*=.25;for(let i=1;i<4;i++)ellipse(c,-i*13,-h*.1,9,22,col);c.globalAlpha*=4;}
   weapon(c,e,d.id==='summon'?(pose==='scythe'?'scythe':'summon'):d.id==='ranged'?(pose==='greatsword'?'bow':pose):d.id==='speed'?'daggers':pose,col,dark);
 }
 if(e.state==='windup'){c.strokeStyle=col;c.lineWidth=1.5;c.globalAlpha*=.55;c.beginPath();c.ellipse(0,floor-3,Math.min(w*.8,70),4+e.prog*4,0,0,Math.PI*2);c.stroke();}
 c.restore();
}
export function createLairBoss(id){
 const d=LAIR_BOSSES.find(x=>x.id===id)||LAIR_BOSSES[0];
 const sharedChallengeAttacks=(id==='morph'?moves.morph.flat():moves[id]||[]).map((a,i)=>({ ...a,attackId:'lair:'+id+':'+i }));
 const listFor=e=>id==='morph'?sharedChallengeAttacks.slice((e.form||0)*2,(e.form||0)*2+2):sharedChallengeAttacks;
 return {sharedChallengeAttacks,hp:800,w:d.w,h:d.h,speed:id==='speed'?4.7:id==='beast'?.8:1.6,armor:true,isBoss:true,xp:100,rest:id==='speed'?380:650,hurtId:'lair_'+id,comboPool:listFor,
  ai(e){
   if(e.form===undefined)e.form=0;
   const {dist,dy}=e.toPlayer();e.face();
   if(e.cool<=0){
    const n=e.lairTurn||0;
    if(id==='morph'&&n>0&&n%2===0&&e.lastMorph!==n){
      e.lastMorph=n;e.form=(e.form+1)%3;
      const dims=[[64,66],[48,82],[30,58]][e.form],foot=e.y+e.h/2;e.w=dims[0];e.h=dims[1];e.y=foot-e.h/2;
      e.cool=700;notif('Vhalor transforms — '+['Beast','Spectral mage','Assassin'][e.form]);return;
    }
    const list=listFor(e),a=list[n%list.length];
    if((a.box&&dist>Math.max(50,id==='beast'?145:100))||Math.abs(dy)>180){e.walk(e.type.speed);return;}
    if(dist>520){e.walk(e.type.speed);return;}
    e.lairTurn=n+1;e.lastPose=a.pose;e.begin(a);return;
   }
   if(dist>(id==='ranged'||id==='magic'||id==='summon'?210:60))e.walk(e.type.speed);
   else if((id==='ranged'||id==='magic')&&dist<95)e.vx=-e.dir*1.5;
   else e.vx*=.72;
  },draw(c,e){drawBoss(c,e,d);}};
}
