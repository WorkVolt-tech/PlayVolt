import { guardSoul } from './soulBalance.js';
import { applySoulControl } from './soulCombatChecks.js';
// Creature-specific weapon payloads. No skill casts, mana costs or movement overrides.
// Damage D is supplied by the weapon's existing proc and class/rank scaling.
// Each proc is bounded; no recursive weapon-hit procs. All timed objects live
// in the existing map-local FX list, so changing rooms clears them.
export const CREATURE_WEAPON_TEXT={
 bramble:'erupts into a thorn cage around the impact, rooting up to three foes',
 wisp:'releases up to three seeking wisps that pierce armor and briefly root their targets',
 briar:'sends thorn-winged bats to up to three foes, bursting into briars on arrival',
 ghoul:'rakes the target three times and restores 20% of actual damage as HP',
 rot:'bursts into a lingering rot cloud that damages and poisons up to three foes per pulse',
 plague:'releases a visible swarm of flies that spreads poison to up to four nearby foes in three waves',
 hex:'marks up to two foes with a poison curse, increasing damage taken by 25% for two seconds',
 miasma:'sends up to three floating poison bubbles to nearby foes, popping on arrival',
 brass:'strikes with a spinning cog and grants a brief 250 ms protective shield',
 tesla:'plants a miniature coil that shocks the nearest foe three times',
 spark:'surrounds the impact with rotating sparks that discharge three times',
 tinker:'places a spring trap that snaps shut after a short delay, launching non-boss foes',
 gyro:'releases a mechanical bat that ricochets between up to four distinct foes',
 rimespear:'launches up to three ice spears at distinct nearby foes, freezing normal enemies',
 frostwing:'sends diving frost bats that chill up to three foes',
 rimeshroud:'releases a spectral frost pulse that pierces armor, chills foes and briefly protects you',
 glacier:'crashes an ice shield into nearby foes, knocking them outward and chilling them',
 avalanche:'drops an ice mass that shatters into a wide freezing shockwave',
 aegis:'strikes with a radiant shield and restores 20% of actual damage as HP',
 seraph:'releases up to three seeking light feathers, dealing 60% extra damage against undead',
 statue:'briefly immobilizes normal foes with stone magic, then releases a golden quake',
 voidphase:'opens paired portals and strikes nearby foes through armor without moving your character',
 abyssal:'unleashes a void crescent that pulls nearby foes inward and siphons life',
 voidbat:'sends void bats to nearby foes, opening small collapsing rifts',
 caller:'summons a temporary floating eye that shoots three void bolts at nearby enemies',
 husk:'raises dark crystal spikes that pull up to three foes toward the impact'
};
export function createCreatureWeaponPayloads({near,hurt,heal,ring,zapLine,addFx,ctx,worldToScreen,addPart,player,glow,now=Date.now,isCurrent=()=>true,setStatus=(e,k,s)=>{e[k]=s;}}){
 const live=o=>o&&isCurrent(o)&&!o.dead&&!o.hidden;
 const targets=(x,y,e,r,n)=>[...(live(e)&&Math.hypot(e.wx-x,e.y-y)<r?[e]:[]),...near(x,y,r,new Set(e?[e]:[]),n)].slice(0,n);
 const hit=(o,d,c,spectral=false)=>{if(!live(o)||player.dead)return 0;const before=o.hp;hurt(o,d,c,spectral);return Math.max(0,before-o.hp);};
 const slow=(o,t=1200)=>{if(live(o))o.slowT=Math.max(o.slowT||0,t);};
 const root=(o,t=500)=>applySoulControl(o,'stun',t,now());
 const freeze=(o,t=850)=>{if(!live(o))return;slow(o,1200);applySoulControl(o,'frozen',t,now());};
 const poison=(o,d,t=1500)=>{if(!live(o))return;const p=o.poison?.t>0?o.poison:null;setStatus(o,'poison',{t:Math.max(t,p?.t||0),n:Math.max(1,p?.n||0),d:Math.max(p?.d||0,Math.max(1,Math.round(d))),k:p?.k||0});};
 const pull=(o,x,f=4)=>{if(live(o)&&!o.isBoss)o.vx=(o.vx||0)+Math.sign(x-o.wx)*f;};
 const guard=t=>guardSoul(player,t,now());
 const undead=o=>/Skeleton|Wraith|Ghost|Ghoul|Husk|Wisp|Walker|Bones|Necromancer|Caller|Witch|Colossus|Grave/i.test(o.type?.label||'');
 // Small readable silhouettes, not emoji or generic rectangles. Each is
 // rendered in the soul color; a pale rim preserves contrast on dark maps.
 function glyph(kind,x,y,col,t,scale=1,angle=0){
  ctx.save();ctx.translate(worldToScreen(x),y);ctx.rotate(angle);ctx.scale(scale,scale);
  ctx.fillStyle=col;ctx.strokeStyle='#f4ecdf';ctx.lineWidth=.8;
  const poly=pts=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.stroke();};
  const ellipse=(x,y,a,b)=>{ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fill();ctx.stroke();};
  if(kind==='bat'||kind==='gyro'||kind==='fly'){
   const wing=3+Math.abs(Math.sin(t*.045))*4;
   if(kind==='fly'){ellipse(-3,-1,3,wing*.5);ellipse(3,-1,3,wing*.5);ctx.fillStyle='#35421b';ellipse(0,1,2,3);}
   else {poly([[-11,-wing],[-5,-2],[-3,1],[0,-4],[3,1],[5,-2],[11,-wing],[8,6],[4,3],[0,7],[-4,3],[-8,6]]);if(kind==='gyro'){ctx.fillStyle='#4d3621';ellipse(0,0,3,3);}}
  }else if(kind==='spear'||kind==='crystal'){poly([[-3,9],[-5,-1],[0,-14],[5,-1],[3,9]]);ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(0,8);ctx.stroke();}
  else if(kind==='thorn'){poly([[-8,7],[-5,-5],[-1,0],[2,-11],[4,0],[9,-5],[6,7]]);}
  else if(kind==='feather'){poly([[-7,8],[-8,0],[-3,-8],[7,-12],[5,0],[0,7]]);ctx.beginPath();ctx.moveTo(-9,11);ctx.lineTo(5,-8);ctx.stroke();}
  else if(kind==='eye'){ctx.beginPath();ctx.moveTo(-11,0);ctx.quadraticCurveTo(0,-13,11,0);ctx.quadraticCurveTo(0,13,-11,0);ctx.fill();ctx.stroke();ctx.fillStyle='#24112f';ellipse(0,0,4,5);}
  else if(kind==='shield'){poly([[0,-11],[9,-7],[8,4],[0,12],[-8,4],[-9,-7]]);ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(0,8);ctx.moveTo(-5,-1);ctx.lineTo(5,-1);ctx.stroke();}
  else if(kind==='coil'){poly([[-6,10],[6,10],[4,6],[3,-5],[-3,-5],[-4,6]]);ellipse(0,-7,8,4);for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-5,i*4-1);ctx.lineTo(5,i*4-1);ctx.stroke();}}
  else if(kind==='trap'){poly([[-11,7],[-11,-5],[-5,0],[-2,-6],[0,0],[2,-6],[5,0],[11,-5],[11,7]]);ctx.beginPath();ctx.moveTo(-8,4);ctx.lineTo(8,4);ctx.stroke();}
  else if(kind==='claw'){for(const dx of [-5,0,5])poly([[dx-3,8],[dx+2,-9],[dx+5,-10],[dx+1,6]]);}
  else if(kind==='crescent'){ctx.beginPath();ctx.moveTo(-9,-11);ctx.quadraticCurveTo(17,0,-9,11);ctx.quadraticCurveTo(5,0,-9,-11);ctx.fill();ctx.stroke();}
  else if(kind==='portal'){ctx.fillStyle='#21102d';ellipse(0,0,7,12);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,8,13,0,0,Math.PI*2);ctx.stroke();}
  else if(kind==='hex'){ctx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3;const x=Math.cos(a)*10,y=Math.sin(a)*10;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.stroke();ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(5,6);ctx.moveTo(5,-6);ctx.lineTo(-5,6);ctx.stroke();}
  else if(kind==='stone'){poly([[-9,5],[-7,-7],[2,-12],[9,-4],[10,5],[3,10],[-5,9]]);ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(2,-1);ctx.lineTo(-2,3);ctx.lineTo(3,8);ctx.stroke();}
  else if(kind==='cog'){poly(Array.from({length:20},(_,i)=>{const a=i*Math.PI/10,r=i%2?7:10;return [Math.cos(a)*r,Math.sin(a)*r];}));ctx.fillStyle='#3d2d22';ellipse(0,0,3,3);}
  else if(kind==='bubble'||kind==='wisp'){ctx.globalAlpha*=.75;ellipse(0,0,7,7);ctx.fillStyle='#fff';ellipse(-2,-3,1.8,1.8);}
  else {poly([[0,-9],[3,-2],[9,0],[3,2],[0,9],[-3,2],[-9,0],[-3,-2]]);}
  ctx.restore();
 }
 function stamp(kind,x,y,col,ms=420,scale=1){
  addFx({t:0,update(dt){this.t+=dt;return this.t<ms&&!player.dead;},draw(){ctx.save();ctx.globalAlpha=Math.min(1,(ms-this.t)/140);glyph(kind,x,y,col,this.t,scale);ctx.restore();}});
 }
 // One flight per target, captured at activation; never retargets infinitely.
 function fly(kind,x,y,o,col,ms,arrive,arc=25){
  addFx({t:0,done:false,update(dt){this.t+=dt;if(player.dead)return false;if(this.t>=ms&&!this.done){this.done=true;if(live(o))arrive(o);}return this.t<ms;},
   draw(){const k=Math.min(1,this.t/ms),px=x+(o.wx-x)*k,py=y+(o.y-y)*k-Math.sin(Math.PI*k)*arc;glyph(kind,px,py,col,this.t,.85,kind==='spear'?Math.atan2(o.y-y,o.wx-x)+Math.PI/2:0);}});
 }
 // A finite number of scheduled pulses, including under a slow frame.
 // No child timers or unbounded spawning. Map transitions clear the FX.
 function pulse(x,y,col,kind,interval,count,action,drawExtra){
  const duration=interval*count+100;
  addFx({t:0,n:0,update(dt){if(player.dead)return false;this.t+=dt;while(this.n<count&&this.t>=(this.n+1)*interval){this.n++;action(this.n);}return this.t<duration;},
   draw(){ctx.save();ctx.globalAlpha=Math.min(1,(duration-this.t)/100);if(drawExtra)drawExtra(this.t);else glyph(kind,x,y,col,this.t,1.05);ctx.restore();}});
 }
 const impact=(o,c,kind='crystal')=>{stamp(kind,o.wx,o.y,c,300,.8);addPart(o.wx,o.y,c,5,3);};
 const burst=(x,y,c,r)=>{ring(x,y,c,r,400,.55);addPart(x,y,c,9,3);};
 const C={
 bramble(x,y,e,D){const c='#84c552';for(const o of targets(x,y,e,65,3)){hit(o,D*(o===e?.85:.45),c);root(o,800);stamp('thorn',o.wx,o.y+o.h/2-9,c,650,1.3);}burst(x,y,c,65);},
 wisp(x,y,e,D){const c='#b2f6a0';for(const [i,o] of targets(x,y,e,180,3).entries())fly('wisp',x,y-10,o,c,220+i*60,v=>{hit(v,D*(i===0?.85:.45),c,true);root(v,450);impact(v,c,'wisp');});},
 briar(x,y,e,D){const c='#7acc4a';for(const [i,o] of targets(x,y,e,145,3).entries())fly('bat',x,y-12,o,c,240+i*45,v=>{hit(v,D*(i===0?.85:.45),c);root(v,400);impact(v,c,'thorn');});},
 ghoul(x,y,e,D){const c='#c5d8a0',o=targets(x,y,e,65,1)[0];if(!o)return;pulse(x,y,c,'claw',110,3,()=>{if(live(o)){const d=hit(o,D*.36,c);heal(Math.round(d*.2));impact(o,c,'claw');}},t=>glyph('claw',o.wx,o.y,c,t,1.15,-.3));},
 rot(x,y,e,D){const c='#93bc33';pulse(x,y,c,'bubble',350,3,()=>{for(const o of targets(x,y,e,70,3)){hit(o,D*.28,c);poison(o,D*.035);}},t=>{glow(worldToScreen(x),y,c,48,.3);for(let i=0;i<6;i++){const a=i*2.4+t*.002;glyph('bubble',x+Math.cos(a)*35,y+Math.sin(a)*18,c,t,.65);}});},
 plague(x,y,e,D){const c='#b8dc55';pulse(x,y,c,'fly',300,3,()=>{for(const o of targets(x,y,e,105,4)){hit(o,D*.18,c);poison(o,D*.045);}},t=>{for(let i=0;i<14;i++){const a=i*2.4+t*.005;glyph('fly',x+Math.cos(a)*(24+i%4*17),y+Math.sin(a*1.2)*27,c,t+i*19,.8);}});},
 hex(x,y,e,D){const c='#a8d65b';for(const o of targets(x,y,e,105,2)){hit(o,D*.62,c);if(live(o)){o.hexT=Math.max(o.hexT||0,now()+2000);poison(o,D*.035);stamp('hex',o.wx,o.y-25,c,650,1.1);}}},
 miasma(x,y,e,D){const c='#c8ff88';for(const [i,o] of targets(x,y,e,130,3).entries())fly('bubble',x,y-5,o,c,280+i*90,v=>{hit(v,D*(i===0?.8:.45),c);poison(v,D*.05);burst(v.wx,v.y,c,28);},18);},
 brass(x,y,e,D){const c='#e8bd66',o=targets(x,y,e,80,1)[0];if(o){hit(o,D*.95,c);impact(o,c,'cog');}guard(250);stamp('shield',player.x,player.y-9,c,250,1.3);},
 tesla(x,y,e,D){const c='#88ddff';pulse(x,y,c,'coil',300,3,()=>{const o=targets(x,y,null,145,1)[0];if(o){zapLine({x,y:y-12},{x:o.wx,y:o.y},c);hit(o,D*.38,c);}},t=>{glyph('coil',x,y-5,c,t,1.4);glow(worldToScreen(x),y-15,c,13,.45);});},
 spark(x,y,e,D){const c='#fff080';pulse(x,y,c,'spark',220,3,()=>{for(const o of targets(x,y,e,70,2)){hit(o,D*.27,c);zapLine({x,y},{x:o.wx,y:o.y},c);}},t=>{for(let i=0;i<4;i++){const a=t*.009+i*Math.PI/2;glyph('spark',x+Math.cos(a)*38,y+Math.sin(a)*23,c,t,.7);}});},
 tinker(x,y,e,D){const c='#d8b070';pulse(x,y+8,c,'trap',300,1,()=>{for(const o of targets(x,y,e,56,3)){hit(o,D*(o===e?.95:.45),c);if(live(o)&&!o.isBoss){if(root(o,350))o.vy=Math.min(o.vy||0,-5);}impact(o,c,'trap');}burst(x,y,c,48);});},
 gyro(x,y,e,D){const c='#e8c070',ts=targets(x,y,e,180,4);let prev={wx:x,y};ts.forEach((o,i)=>{const from=prev;prev=o;addFx({t:0,done:false,update(dt){if(player.dead)return false;this.t+=dt;if(this.t>=140*(i+1)&&!this.done){this.done=true;hit(o,D*(i===0?.7:.38),c);if(live(o))impact(o,c,'cog');}return this.t<140*(i+1);},draw(){if(this.t<140*i)return;const k=Math.min(1,(this.t-140*i)/140);glyph('gyro',from.wx+(o.wx-from.wx)*k,from.y+(o.y-from.y)*k-12*Math.sin(k*Math.PI),c,this.t);}});});},
 rimespear(x,y,e,D){const c='#bfeaff';for(const [i,o] of targets(x,y,e,155,3).entries())fly('spear',x-22,y-15+i*8,o,c,130+i*35,v=>{hit(v,D*(i===0?.95:.4),c);freeze(v,900);impact(v,c);},0);},
 frostwing(x,y,e,D){const c='#9fd8ff';for(const [i,o] of targets(x,y,e,165,3).entries())fly('bat',x,y-25,o,c,220+i*50,v=>{hit(v,D*(i===0?.85:.45),c);slow(v,1600);impact(v,c);},38);},
 rimeshroud(x,y,e,D){const c='#dff4ff';for(const o of targets(x,y,e,70,3)){hit(o,D*(o===e?.85:.4),c,true);slow(o,1500);}guard(200);burst(x,y,c,65);stamp('wisp',x,y,c,350,1.4);},
 glacier(x,y,e,D){const c='#a8d8f0';for(const o of targets(x,y,e,75,3)){hit(o,D*(o===e?.95:.5),c);slow(o,1400);pull(o,x,-5);}stamp('shield',x,y,c,350,1.6);burst(x,y,c,70);},
 avalanche(x,y,e,D){const c='#c8e0f0';pulse(x,y,c,'stone',240,1,()=>{for(const o of targets(x,y,e,100,4)){hit(o,D*(o===e?.9:.4),c);freeze(o,700);}burst(x,y,c,95);},t=>glyph('stone',x,y-65*(1-Math.min(1,t/240)),c,t,1.7));},
 aegis(x,y,e,D){const c='#ffe8a0';let total=0;for(const o of targets(x,y,e,65,2))total+=hit(o,D*(o===e?1:.5),c);heal(Math.round(total*.2));stamp('shield',player.x,player.y-10,c,450,1.2);burst(x,y,c,55);},
 seraph(x,y,e,D){const c='#fff4d0';for(const [i,o] of targets(x,y,e,180,3).entries())fly('feather',x,y-15,o,c,180+i*45,v=>{hit(v,D*(i===0?.85:.4)*(undead(v)?1.6:1),c);impact(v,c,'feather');},20);},
 statue(x,y,e,D){const c='#e0dcd4',ts=targets(x,y,e,75,3);for(const o of ts){root(o,550);stamp('stone',o.wx,o.y,c,400,1.25);}pulse(x,y,c,'stone',350,1,()=>{for(const o of ts)hit(o,D*(o===e?1:.5),c);burst(x,y,'#ffe08a',75);});},
 voidphase(x,y,e,D){const c='#c080ff';stamp('portal',x-22,y,c,400);stamp('portal',x+22,y,c,400);for(const o of targets(x,y,e,85,3)){hit(o,D*(o===e?.95:.45),c,true);zapLine({x:x-22,y},{x:o.wx,y:o.y},c);} },
 abyssal(x,y,e,D){const c='#aa60ff';let total=0;for(const o of targets(x,y,e,100,3)){pull(o,x,5);total+=hit(o,D*(o===e?.95:.45),c);}heal(Math.round(total*.15));stamp('crescent',x,y,c,400,2);burst(x,y,c,80);},
 voidbat(x,y,e,D){const c='#b080ff';for(const [i,o] of targets(x,y,e,145,3).entries())fly('bat',x,y-12,o,c,220+i*60,v=>{pull(v,x,3);hit(v,D*(i===0?.85:.45),c);stamp('portal',v.wx,v.y,c,350,.8);burst(v.wx,v.y,c,30);});},
 caller(x,y,e,D){const c='#d080ff';pulse(x,y-25,c,'eye',350,3,()=>{const o=targets(x,y,null,155,1)[0];if(o){fly('spark',x,y-25,o,c,160,v=>{hit(v,D*.38,c);impact(v,c,'spark');},0);}},t=>glyph('eye',x,y-25+Math.sin(t*.006)*4,c,t,1.15));},
 husk(x,y,e,D){const c='#a78adf';for(const o of targets(x,y,e,90,3)){pull(o,x,5);hit(o,D*(o===e?.95:.5),c);root(o,350);stamp('crystal',o.wx,o.y+o.h/2-10,c,450,1.5);}burst(x,y,c,85);}
 };
 return C;
}
