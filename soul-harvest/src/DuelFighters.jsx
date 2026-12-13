import React,{useEffect,useRef} from 'react';
import {db} from './cloudCharacter.js';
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
 if(kits.current)actors.forEach((a,i)=>{
 const other=!!i,target=other?m.otherX:m.x,opp=other?m.x:m.otherX,hit=!!(other?m.otherAttack:m.attack),guard=!!(other?m.otherGuard:m.guard);
 if(a.x===null)a.x=target;const delta=target-a.x;a.x+=delta*Math.min(1,dt/65);const moving=Math.abs(delta)>1.5;a.phase+=moving?dt*.017:0;
 const profile=other?m.otherWeapon:m.weapon,age=other?m.otherAttackAge:m.attackAge;
 const kit=kits.current[i],type=kit.gear.weapon.type,duration=profile?.duration||250,t=age==null?Infinity:Math.max(0,age+now-m.receivedAt),step=other?m.otherCombo:m.combo,max=other?m.otherComboMax:m.comboMax,ap=t<duration?attackPose(type,t,duration,step,max):null;
 const height=Math.max(0,Number(other?m.otherY:m.y)||0),vy=Number(other?m.otherVy:m.vy)||0;
 a.y=a.y==null?height:a.y+(height-a.y)*Math.min(1,dt/45);const floor=227-a.y;
 const dashing=!!(other?m.otherDash:m.dash),dashDir=other?m.otherDashDir:m.dashDir;
 const p={dashing,dir:dashing?dashDir:opp>=target?1:-1,onGround:height<1&&vy===0,vx:moving?2:0,vy:-vy/60,runPhase:a.phase,animT:now/16,squash:0,lean:0,flip:0,crouchAmt:0,guarding:guard,atk:dashing?null:ap?.atk||null,swordAngle:()=>dashing?2.75:ap?.angle??(guard?-.25:restAngle(type,moving,a.phase)),mainExt:()=>ap&&!ap.atk.def.off?ap.ext:0,offAngle:()=>ap&&(ap.atk.def.off||ap.atk.def.both)?ap.angle+(ap.atk.def.both?.35:0):null,offExt:()=>ap&&(ap.atk.def.off||ap.atk.def.both)?ap.ext:0};
 if(dashing){for(let n=3;n>=1;n--){ctx.save();try{ctx.globalAlpha=.12*(4-n);ctx.translate(a.x-p.dir*n*13,floor);ctx.scale(1.7,1.7);drawHero(ctx,0,-19,p,kit,{shadow:false});}finally{ctx.restore();}}}
 ctx.save();try{ctx.translate(a.x,floor);ctx.scale(1.7,1.7);drawHero(ctx,0,-19,p,kit);if(guard){ctx.strokeStyle='#ffe49f';ctx.beginPath();ctx.ellipse(p.dir*13,-25,17,25,0,0,Math.PI*2);ctx.stroke();}}finally{ctx.restore();}

 ctx.fillStyle=other?'#ff9da8':'#a6d8ff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(other?'Opponent':'You',a.x,floor-89);if(ap&&max>1){ctx.fillStyle=step===max?'#ffd16a':'#e4d8ff';ctx.fillText(step===max?'FINISHER':step+' / '+max,a.x,floor-103);}
 });
 for(const shot of m.projectiles||[]){
 const x=Number(shot.x),y=189-Number(shot.y),dir=Number(shot.dir),magic=['staff','wand'].includes(shot.kind),arrow=['bow','crossbow'].includes(shot.kind),rocket=shot.kind==='bazooka';
 ctx.save();ctx.strokeStyle=magic?'#c49aff':arrow?'#dfc9a3':'#ffe6a0';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=rocket?5:magic?3:2;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=magic||rocket?12:3;
 ctx.beginPath();ctx.moveTo(x-dir*(rocket?17:arrow?19:10),y);ctx.lineTo(x,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y,magic?5:rocket?4:2,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 if(m.impact){const p=m.impact,age=Math.max(0,Date.now()-Date.parse(p.at));if(age<350){ctx.save();ctx.strokeStyle='#ffca86';ctx.globalAlpha=1-age/350;ctx.lineWidth=2;for(let n=0;n<8;n++){const a=n*Math.PI/4,r=5+age*.05;ctx.beginPath();ctx.moveTo(Number(p.x)+Math.cos(a)*r,189-Number(p.y)+Math.sin(a)*r);ctx.lineTo(Number(p.x)+Math.cos(a)*(r+8),189-Number(p.y)+Math.sin(a)*(r+8));ctx.stroke();}ctx.restore();}}
 if(m.countdown>0||m.finished){ctx.fillStyle='#ffe4a0';ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.fillText(m.finished?(m.result==='win'?'Victory':m.result==='loss'?'Defeat':'Draw'):String(m.countdown),300,45);}
 frame=requestAnimationFrame(draw);
 }frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);},[]);
 return <canvas ref={canvas} width={600} height={270} style={{width:'100%',height:'auto',border:'1px solid #746080',display:'block'}} aria-label="Soul Harvest duel arena"/>;
}
