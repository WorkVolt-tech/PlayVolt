import React,{useEffect,useRef} from 'react';
import {db} from './cloudCharacter.js';
import {SOUL} from './game/combat/souls.js';
import {drawHero} from './game/hero.js';
import {resolveLoadout,loadLoadout,restAngle,REST} from './game/gear.js';
import {characterLook,loadSave} from './game/world/save.js';
const slots=['weapon','head','chest','cloak','hands','feet'];
const evolutionColors={light:'#ffe6a0',dark:'#ce8cff',neutral:'#9ae6dd'};
function appearance(){
 const save=loadSave()||{},local=loadLoadout(),gear={...local.gear};
 for(const slot of slots){const equipped=save.inv?.find(i=>i.uid===save.eq?.[slot]);if(equipped?.base)gear[slot]=equipped.base;}
 return {...(characterLook()||local.look),...gear,evolution:save.evolution||null};
}
function kitFor(p){
 const look=Object.fromEntries(['body','skin','hairStyle','hairColor','eyes'].filter(k=>p?.[k]!=null).map(k=>[k,p[k]]));
 const gear=Object.fromEntries(slots.filter(k=>p?.[k]).map(k=>[k,p[k]]));
 const kit=resolveLoadout({look,gear});if(evolutionColors[p?.evolution])kit.evolution={id:p.evolution,col:evolutionColors[p.evolution]};return kit;
}
function attackPose(type,t,duration,step=1,max=1){
 const ranged=['bow','crossbow','glock','revolver','machinegun','rifle','bazooka','staff','wand'].includes(type),thrust=['spear','daggers','gauntlets'].includes(type),blade=REST[type]?.len||30;
 const a0=duration*.3,a1=duration*.74;
 const heavy=max>1&&step===max,reverse=step%2===0,off=(type==='daggers'||type==='gauntlets')&&reverse&&!heavy;
 const from=thrust?-.2:heavy?-2.5:reverse?1.45:-2.1,to=thrust?-.2:heavy?1.85:reverse?-1.9:1.25;
 const def={from,to,a0,a1,dur:duration,blade,shot:ranged,aim:-.12,thrust:thrust?(heavy?17:12):0,both:type==='daggers'&&heavy,off,heavy};
 const k=Math.max(0,Math.min(1,(t-a0)/(a1-a0))),angle=ranged?def.aim:thrust?-.2:def.from+(def.to-def.from)*(1-Math.pow(1-k,3));
 return {atk:{def,t},angle,ext:thrust?Math.sin(k*Math.PI)*def.thrust:0};
}
export default function DuelFighters({match}){
 const canvas=useRef(null),latest=useRef(match),kits=useRef(null);latest.current={...match,receivedAt:performance.now()};
 useEffect(()=>{let live=true;const own=appearance();kits.current=[kitFor(own),kitFor(null)];async function sync(send){try{const {data,error}=await db.rpc('soul_harvest_duel_appearance',{appearance:send?own:null});if(live&&!error&&data)kits.current=[kitFor(data.you||own),kitFor(data.other)];}catch{}}sync(true);const t=setInterval(()=>sync(false),1500);return()=>{live=false;clearInterval(t);};},[]);
 useEffect(()=>{let frame,last=performance.now(),id=null;const actors=[{x:null,phase:0,attackAt:null,wasAttack:false},{x:null,phase:0,attackAt:null,wasAttack:false}];function draw(now){
 const c=canvas.current,m=latest.current;if(!c||!m){frame=requestAnimationFrame(draw);return;}const ctx=c.getContext('2d'),dt=Math.min(50,now-last);last=now;
 if(id!==m.id){id=m.id;for(const a of actors)Object.assign(a,{x:null,y:null,phase:0,attackAt:null,wasAttack:false});}
 const bg=ctx.createLinearGradient(0,0,0,220);bg.addColorStop(0,'#17101e');bg.addColorStop(1,'#372436');ctx.fillStyle=bg;ctx.fillRect(0,0,600,270);
 ctx.fillStyle='#261e2c';ctx.fillRect(0,227,600,43);ctx.strokeStyle='#9b8055';ctx.beginPath();ctx.moveTo(0,227);ctx.lineTo(600,227);ctx.stroke();
 for(const pet of m.summons||[]){
 const x=Number(pet.x),y=189-Number(pet.y),color=SOUL[pet.skill]?.col||'#bd8dff';
 ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=10;ctx.lineWidth=2;
 if(pet.skill==='tesla'){ctx.fillStyle='#73583b';ctx.fillRect(-5,0,10,36);ctx.fillStyle=color;for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(0,j*7,9-j,3,0,0,Math.PI*2);ctx.stroke();}ctx.beginPath();ctx.arc(0,-3,5+Math.sin(now*.014),0,Math.PI*2);ctx.fill();}
 else{ctx.translate(0,Math.sin(now*.005)*4);ctx.beginPath();ctx.ellipse(0,0,12,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#24132e';ctx.beginPath();ctx.ellipse(0,0,4,7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f1dfff';ctx.fillRect(-1,-3,2,3);}
 ctx.restore();
 }
 for(const hazard of m.hazards||[]){
 const x=Number(hazard.x),r=Number(hazard.radius),sid=hazard.skill,clock=Date.parse(m.serverNow),armed=clock>=Date.parse(hazard.start),color=SOUL[sid]?.col||'#acb77b',floor=226;
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=armed?9:0;ctx.lineWidth=2;
 ctx.globalAlpha=armed?.3:.12;ctx.beginPath();ctx.ellipse(x,floor-2,r,7,0,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=armed?.9:.65;ctx.setLineDash(armed?[]:[4,4]);ctx.stroke();ctx.setLineDash([]);
 if(armed&&sid==='tinker'){ctx.fillRect(x-12,floor-5,24,5);ctx.beginPath();ctx.moveTo(x-8,floor-5);ctx.lineTo(x-4,floor-14);ctx.lineTo(x+2,floor-5);ctx.lineTo(x+6,floor-14);ctx.lineTo(x+10,floor-5);ctx.stroke();}
 else if(armed&&sid==='fusion_storm'){for(let j=-2;j<=2;j++){const px=x+j*r/3;ctx.fillStyle='#9eda72';ctx.beginPath();ctx.moveTo(px-5,floor);ctx.lineTo(px,floor-25);ctx.lineTo(px+5,floor);ctx.fill();ctx.strokeStyle='#c6efff';ctx.beginPath();ctx.moveTo(px,floor-25);ctx.lineTo(px+7,floor-43);ctx.lineTo(px-5,floor-49);ctx.lineTo(px+4,floor-64);ctx.stroke();}}else if(sid==='avalanche'&&hazard.waveDir){const dir=Number(hazard.waveDir),age=Math.max(0,clock-Date.parse(hazard.start));ctx.globalAlpha=armed?.95:.45;ctx.fillStyle='#a9ddf5';ctx.strokeStyle='#e2f8ff';for(let j=0;j<4;j++){const px=x-dir*j*11,hh=armed?34-j*6+Math.sin(age*.02+j)*5:5;ctx.beginPath();ctx.moveTo(px-7,floor);ctx.lineTo(px+dir*5,floor-hh);ctx.lineTo(px+9,floor);ctx.closePath();ctx.fill();ctx.stroke();}if(armed){ctx.globalAlpha=.45;ctx.beginPath();ctx.moveTo(x-dir*52,floor-4);ctx.lineTo(x,floor-4);ctx.stroke();}}else if(armed&&['briar','avalanche'].includes(sid)){for(let j=-2;j<=2;j++){const px=x+j*r/3;ctx.beginPath();ctx.moveTo(px-5,floor);ctx.lineTo(px,floor-18-Math.abs(Math.sin(j*3+now*.01))*12);ctx.lineTo(px+5,floor);ctx.fill();}}
 else if(sid==='legendary_soul_rime'){const phase=Number(hazard.phase),age=Math.max(0,clock-Date.parse(hazard.pulseAt||hazard.start)+now-m.receivedAt);ctx.strokeStyle='#def6ff';ctx.fillStyle='#8dd4f5';if(!armed){ctx.globalAlpha=.35;ctx.beginPath();ctx.ellipse(x,floor-3,r,9,0,0,Math.PI*2);ctx.stroke();}else{ctx.globalAlpha=Math.max(0,1-age/280);for(let j=-3;j<=3;j++){const px=x+j*r/4,hh=phase===1?36+12*Math.cos(j*2):55+20*Math.cos(j*2);ctx.beginPath();ctx.moveTo(px-8,floor);ctx.lineTo(px+4,floor-hh);ctx.lineTo(px+12,floor);ctx.closePath();ctx.fill();ctx.stroke();}if(phase===2){for(let j=0;j<12;j++){const angle=j*Math.PI/6,d=age*.24;ctx.beginPath();ctx.moveTo(x+Math.cos(angle)*d,floor-24+Math.sin(angle)*d*.6);ctx.lineTo(x+Math.cos(angle)*(d+8),floor-24+Math.sin(angle)*(d+8)*.6);ctx.stroke();}}}}else if(sid==='legendary_soul_storm'){ctx.strokeStyle='#6edbff';ctx.fillStyle='#d5f7ff';if(!armed){ctx.globalAlpha=.45;ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(x,floor-160);ctx.lineTo(x,floor);ctx.stroke();ctx.setLineDash([]);}else{const age=Math.max(0,clock-Date.parse(hazard.pulseAt||hazard.start)+now-m.receivedAt);ctx.globalAlpha=Math.max(0,1-age/240);ctx.shadowBlur=18;for(let k=0;k<3;k++){ctx.lineWidth=4-k;ctx.beginPath();ctx.moveTo(x+k*7-7,0);for(let j=1;j<=7;j++){ctx.lineTo(x+Math.sin(j*2.7+k*2+Math.floor(age/45))*12,floor*j/7);}ctx.stroke();}ctx.globalAlpha=Math.max(0,.8-age/300);ctx.beginPath();ctx.ellipse(x,floor-3,r,8,0,Math.PI*2);ctx.fill();}}else if(sid==='legendary_soul_rot'){const age=hazard.pulseAt?Math.max(0,clock-Date.parse(hazard.pulseAt)+now-m.receivedAt):999;ctx.globalAlpha=armed?.24:.12;ctx.fillStyle='#7d9e39';ctx.beginPath();ctx.ellipse(x,floor-23,r,32,0,0,Math.PI*2);ctx.fill();if(armed){for(let j=0;j<14;j++){const q=now*.0015+j*2.399;ctx.globalAlpha=.28+.12*Math.sin(q);ctx.fillStyle=j%2?'#c5e77a':'#7d9e39';ctx.beginPath();ctx.arc(x+Math.cos(q)*r*.85,floor-12-(Math.sin(q)+1)*16,4+j%5,0,Math.PI*2);ctx.fill();}if(age<350){ctx.globalAlpha=.7*(1-age/350);ctx.strokeStyle='#d8ed9a';ctx.beginPath();ctx.ellipse(x,floor-5,r*(.45+.55*age/350),9+age*.025,0,0,Math.PI*2);ctx.stroke();}}}else if(armed&&['venom','rot'].includes(sid)){ctx.globalAlpha=.4;for(let j=0;j<7;j++){const phase=now*.002+j*2.4;ctx.beginPath();ctx.arc(x+Math.cos(phase)*r*.72,floor-8-(Math.sin(phase)+1)*(sid==='rot'?15:5),3+j%4,0,Math.PI*2);ctx.fill();}}
 else if(sid==='echo_scribe'){ctx.strokeRect(x-12,floor-18,24,16);ctx.beginPath();ctx.moveTo(x-7,floor-13);ctx.lineTo(x+7,floor-13);ctx.moveTo(x-7,floor-8);ctx.lineTo(x+7,floor-8);ctx.stroke();}
 ctx.restore();
 }
 for(const aura of m.auras||[]){
 const sid=aura.skill,other=aura.host!==m.host,center=['void','fusion_eclipse','voidbat','abyssal'].includes(sid)?Number(aura.x):Number(other?m.otherX:m.x),height=['void','fusion_eclipse','voidbat','abyssal'].includes(sid)?Number(aura.y):Number(other?m.otherY:m.y),y=189-height,r=Number(aura.radius),color=SOUL[sid]?.col||'#bbaaff',elapsed=Math.max(0,Date.parse(m.serverNow)-Date.parse(aura.start))+now-m.receivedAt;
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=9;ctx.lineWidth=2;ctx.globalAlpha=.18;ctx.beginPath();ctx.ellipse(center,y,r,Math.min(45,r*.55),0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=.65;ctx.setLineDash([5,7]);ctx.stroke();ctx.setLineDash([]);
 if(['void','fusion_eclipse','voidbat'].includes(sid)){for(let i=0;i<3;i++){if(sid==='fusion_eclipse')ctx.strokeStyle=i%2?'#ffe6a0':'#b788ff';ctx.beginPath();ctx.arc(center,y,sid==='voidbat'?5+i*5:10+i*8,elapsed*.008+i,elapsed*.008+i+3.8);ctx.stroke();}}
 else if(sid==='legendary_soul_grave'){const tx=Number(other?m.x:m.otherX),ty=189-Number(other?m.y:m.otherY),age=aura.drainAt?Math.max(0,Date.parse(m.serverNow)-Date.parse(aura.drainAt)+now-m.receivedAt):999;ctx.shadowColor='#b5b2df';ctx.shadowBlur=12;ctx.strokeStyle='#c7b8f7';ctx.globalAlpha=.28;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(center,y,22+Math.sin(elapsed*.008)*3,0,Math.PI*2);ctx.stroke();if(Math.abs(tx-center)<=r&&Math.abs(ty-y)<=45){ctx.globalAlpha=.22;ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+center)/2,(ty+y)/2-22,center,y);ctx.stroke();}if(age<300){const sx=Number(aura.drainX),sy=189-Number(aura.drainY);ctx.fillStyle='#e0d3ff';for(let j=0;j<6;j++){const q=Math.max(0,Math.min(1,(age-j*19)/185));ctx.globalAlpha=(1-age/300)*Math.sin(Math.PI*q);ctx.beginPath();ctx.arc(sx+(center-sx)*q,sy+(y-sy)*q-20*Math.sin(Math.PI*q),3.5,0,Math.PI*2);ctx.fill();}}}else if(sid==='abyssal'){const dir=Number(aura.dir)||1;ctx.save();ctx.translate(center,y);ctx.scale(dir,1);ctx.strokeStyle='#bd74ff';ctx.fillStyle='#482078';ctx.globalAlpha=.72;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-40,-36);ctx.quadraticCurveTo(52,-26,37,3);ctx.quadraticCurveTo(28,30,-40,39);ctx.quadraticCurveTo(2,12,-40,-36);ctx.fill();ctx.stroke();for(let j=0;j<7;j++){const a=elapsed*.012+j*Math.PI*2/7,q=20+18*Math.sin(a);ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(Math.cos(a)*q,Math.sin(a)*32,2.5,0,Math.PI*2);ctx.fillStyle='#d6a0ff';ctx.fill();}ctx.restore();}else if(sid==='glacier'){const dir=Number(aura.dir)||1;ctx.save();ctx.translate(center+dir*23,y);ctx.scale(dir,1);ctx.globalAlpha=.8;ctx.strokeStyle='#c8f5ff';ctx.fillStyle='#82cce8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-6,-26);ctx.lineTo(17,-17);ctx.lineTo(23,0);ctx.lineTo(12,25);ctx.lineTo(-6,33);ctx.closePath();ctx.fill();ctx.stroke();ctx.globalAlpha=.65;for(let j=0;j<4;j++){const q=(elapsed*.12+j*14)%55;ctx.beginPath();ctx.moveTo(-q,-22+j*15);ctx.lineTo(-q-19,-22+j*15);ctx.stroke();}ctx.restore();}else if(sid==='ghoul'){const strikeAge=aura.strikeAt?Math.max(0,Date.parse(m.serverNow)-Date.parse(aura.strikeAt)+now-m.receivedAt):999;if(strikeAge<180){const dir=Number(aura.dir)||1,k=strikeAge/180;ctx.globalAlpha=1-k;ctx.lineWidth=4;ctx.strokeStyle='#b8c890';for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(center+dir*(24+k*25),y-14+j*10,24,12,dir*.45,dir>0?-1.15:Math.PI-1.15,dir>0?1.15:Math.PI+1.15);ctx.stroke();}}}else if(sid==='spark'){for(let i=0;i<4;i++){const a=elapsed*.006+i*Math.PI/2,ready=Date.parse(aura.sparkCooldowns?.[i]||'')<=Date.parse(m.serverNow)||!aura.sparkCooldowns?.[i];ctx.globalAlpha=ready?1:.35;ctx.shadowBlur=ready?14:3;ctx.beginPath();ctx.arc(center+Math.cos(a)*r,y+Math.sin(a)*30,ready?5:3,0,Math.PI*2);ctx.fill();}}
 else if(sid==='bramble'){for(let i=0;i<9;i++){const a=i*Math.PI*2/9;const x=center+Math.cos(a)*r*.7,yy=y+Math.sin(a)*29;ctx.beginPath();ctx.moveTo(x-3,yy+5);ctx.lineTo(x,yy-6);ctx.lineTo(x+3,yy+5);ctx.fill();}}
 else{for(let i=0;i<12;i++){const a=i*2.4+elapsed*.003;ctx.beginPath();ctx.arc(center+Math.cos(a)*r*.65,y+Math.sin(a)*24,2+(i%3),0,Math.PI*2);ctx.fill();}}
 ctx.restore();
 }
 if(kits.current)actors.forEach((a,i)=>{
 const other=!!i,target=other?m.otherX:m.x,opp=other?m.x:m.otherX,hit=!!(other?m.otherAttack:m.attack),guard=!!(other?m.otherGuard:m.guard);
 if(a.x===null)a.x=target;const delta=target-a.x;a.x+=delta*Math.min(1,dt/65);const moving=Math.abs(delta)>1.5;a.phase+=moving?dt*.017:0;
 const profile=other?m.otherWeapon:m.weapon,age=other?m.otherAttackAge:m.attackAge;
 const kit=kits.current[i],type=kit.gear.weapon.type,duration=profile?.duration||250,t=age==null?Infinity:Math.max(0,age+now-m.receivedAt),step=other?m.otherCombo:m.combo,max=other?m.otherComboMax:m.comboMax,ap=t<duration?attackPose(type,t,duration,step,max):null;
 const height=Math.max(0,Number(other?m.otherY:m.y)||0),vy=Number(other?m.otherVy:m.vy)||0;
 a.y=a.y==null?height:a.y+(height-a.y)*Math.min(1,dt/45);const floor=227-a.y;
 const dashing=!!(other?m.otherDash:m.dash),dashDir=other?m.otherDashDir:m.dashDir;
 const ward=!!(other?m.otherWard:m.ward),cast=m.cast&&m.cast.host===(other?!m.host:m.host)?m.cast:null,castAge=cast?Math.max(0,Date.now()-Date.parse(cast.at)):999;
 const knock=Number(other?m.otherKnockV:m.knockV)||0,stagger=Date.parse((other?m.otherStatus:m.status)?.stagger||'')>Date.parse(m.serverNow||'');
 const p={wraith:ward,castT:castAge<420?420-castAge:0,castId:cast?.skill,castCol:SOUL[cast?.skill]?.col,dashing,dir:dashing?dashDir:opp>=target?1:-1,onGround:height<1&&vy===0,vx:moving?2:0,vy:-vy/60,runPhase:a.phase,animT:now/16,squash:stagger?.16:0,lean:Math.max(-.3,Math.min(.3,knock/1100)),flip:0,crouchAmt:0,guarding:guard,atk:dashing||stagger?null:ap?.atk||null,swordAngle:()=>dashing?2.75:ap?.angle??(guard?-.25:restAngle(type,moving,a.phase)),mainExt:()=>ap&&!ap.atk.def.off?ap.ext:0,offAngle:()=>ap&&(ap.atk.def.off||ap.atk.def.both)?ap.angle+(ap.atk.def.both?.35:0):null,offExt:()=>ap&&(ap.atk.def.off||ap.atk.def.both)?ap.ext:0};
 if(dashing){for(let n=3;n>=1;n--){ctx.save();try{ctx.globalAlpha=.12*(4-n);ctx.translate(a.x-p.dir*n*13,floor);ctx.scale(1.7,1.7);drawHero(ctx,0,-19,p,kit,{shadow:false});}finally{ctx.restore();}}}
 ctx.save();try{ctx.translate(a.x,floor);ctx.scale(1.7,1.7);drawHero(ctx,0,-19,p,kit);if(guard){ctx.strokeStyle='#ffe49f';ctx.beginPath();ctx.ellipse(p.dir*13,-25,17,25,0,0,Math.PI*2);ctx.stroke();}}finally{ctx.restore();}

 ctx.fillStyle=other?'#ff9da8':'#a6d8ff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(other?'Opponent':'You',a.x,floor-89);const statuses=other?m.otherStatus:m.status;const defenseClock=Date.parse(m.serverNow||'');if(Date.parse(statuses?.brass||'')>defenseClock){ctx.save();ctx.fillStyle='#dbb360';ctx.strokeStyle='#ffe3a0';for(let j=0;j<Number(statuses.brass_hits||0);j++){const ang=now*.004+j*Math.PI*2/3;ctx.beginPath();ctx.arc(a.x+Math.cos(ang)*32,floor-38+Math.sin(ang)*30,6,0,Math.PI*2);ctx.fill();ctx.stroke();}ctx.restore();}const colors={burn:'#ff8d44',stone:'#aaa9b4',stagger:'#ffd492',freeze:'#96deff',root:'#81bd51',poison:'#b4da49',hex:'#b683ef'};const active=Object.keys(colors).filter(k=>Date.parse(statuses?.[k]||'')>Date.parse(m.serverNow||''));active.forEach((k,j)=>{ctx.save();ctx.strokeStyle=colors[k];ctx.globalAlpha=.7;ctx.lineWidth=2;ctx.beginPath();if(k==='root')ctx.ellipse(a.x,floor-4,19,5,0,0,Math.PI*2);else ctx.ellipse(a.x,floor-38,23+j*3,36+j*3,0,0,Math.PI*2);ctx.stroke();ctx.restore();});if(stagger){ctx.fillStyle='#ffd492';ctx.fillText('STAGGERED',a.x,floor-103);}else if(ap&&max>1){ctx.fillStyle=step===max?'#ffd16a':'#e4d8ff';ctx.fillText(step===max?'FINISHER':step+' / '+max,a.x,floor-103);}
 });
 for(const shot of m.projectiles||[]){
 if(shot.launch&&Date.parse(shot.launch)>Date.parse(m.serverNow||''))continue;
 const x=Number(shot.x),y=189-Number(shot.y),dir=Number(shot.dir),magic=['staff','wand'].includes(shot.kind)||String(shot.kind).startsWith('soul_'),arrow=['bow','crossbow'].includes(shot.kind),rocket=shot.kind==='bazooka';
 ctx.save();ctx.strokeStyle=magic?(shot.element==='fire'?'#ff8d44':shot.element==='ice'?'#a7deff':SOUL[String(shot.kind).slice(5)]?.col||'#c49aff'):arrow?'#dfc9a3':'#ffe6a0';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=rocket?5:magic?3:2;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=magic||rocket?12:3;
 const sid=String(shot.kind).slice(5),angle=shot.heading!=null?-Number(shot.heading):Math.atan2(-Number(shot.vy||0),dir*Number(shot.speed||380));
 ctx.translate(x,y);ctx.rotate(angle);
 if(['bone','rimespear'].includes(sid)){ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-8,-3);ctx.lineTo(-8,3);ctx.closePath();ctx.fill();}
 else if(['bat','frostwing','voidbat','gyro'].includes(sid)){const flap=Math.sin(now*.035+Number(shot.x)*.05)*5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-10,-5+flap);ctx.lineTo(-7,4);ctx.lineTo(0,2);ctx.lineTo(7,4);ctx.lineTo(10,-5+flap);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();}
 else if(sid==='seraph'){ctx.beginPath();ctx.ellipse(0,0,10,2.5,0,0,Math.PI*2);ctx.fill();}
 else if(sid==='gear'){ctx.rotate(now*.012);for(let j=0;j<8;j++){ctx.rotate(Math.PI/4);ctx.fillRect(-1.5,-8,3,3);}ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();}
 else if(sid==='skull'){ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.fillRect(-4,3,8,4);ctx.fillStyle='#231726';ctx.fillRect(-3,-2,2,3);ctx.fillRect(1,-2,2,3);}
 else if(sid==='miasma'){ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();}
 else{ctx.beginPath();ctx.moveTo(-(rocket?17:arrow?19:10),0);ctx.lineTo(0,0);ctx.stroke();ctx.beginPath();ctx.arc(0,0,magic?5:rocket?4:2,0,Math.PI*2);ctx.fill();}
 ctx.restore();
 }
 if(m.cast){const e=m.cast,age=Math.max(0,Date.now()-Date.parse(e.at));if(age<650){const color=SOUL[e.skill]?.col||'#c49aff',x=Number(e.x),y=189-Number(e.y),tx=Number(e.tx),ty=189-Number(e.ty);ctx.save();ctx.globalAlpha=1-age/650;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=3;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(x,y,12+age*.065,0,Math.PI*2);ctx.stroke();if(e.hit&&['strike','blink','drain'].includes(e.effect)){ctx.beginPath();ctx.moveTo(x,y);for(let j=1;j<8;j++)ctx.lineTo(x+(tx-x)*j/8,y+(ty-y)*j/8+Math.sin(j*7+age*.03)*8);ctx.lineTo(tx,ty);ctx.stroke();ctx.beginPath();ctx.arc(tx,ty,8+age*.04,0,Math.PI*2);ctx.stroke();}ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(SOUL[e.skill]?.name||e.skill,x,y-32);ctx.restore();}}
 if(m.impact){const p=m.impact,age=Math.max(0,Date.now()-Date.parse(p.at));if(age<350){ctx.save();ctx.strokeStyle='#ffca86';ctx.globalAlpha=1-age/350;ctx.lineWidth=2;for(let n=0;n<8;n++){const a=n*Math.PI/4,r=5+age*.05;ctx.beginPath();ctx.moveTo(Number(p.x)+Math.cos(a)*r,189-Number(p.y)+Math.sin(a)*r);ctx.lineTo(Number(p.x)+Math.cos(a)*(r+8),189-Number(p.y)+Math.sin(a)*(r+8));ctx.stroke();}ctx.restore();}}
 if(m.countdown>0||m.finished){ctx.fillStyle='#ffe4a0';ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.fillText(m.finished?(m.result==='win'?'Victory':m.result==='loss'?'Defeat':'Draw'):String(m.countdown),300,45);}
 frame=requestAnimationFrame(draw);
 }frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);},[]);
 return <canvas ref={canvas} width={600} height={270} style={{width:'100%',height:'auto',border:'1px solid #746080',display:'block'}} aria-label="Soul Harvest duel arena"/>;
}
