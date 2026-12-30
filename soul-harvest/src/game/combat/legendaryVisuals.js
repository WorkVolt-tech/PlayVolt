// Original solo legendary renderers, shared by the authoritative client.
import {GRAVE_TIMING} from './graveRules.js';
import {ROT_TIMING} from './rotRules.js';
import {STORM_TIMING} from './stormRules.js';
import {RIME_TIMING} from './rimeRules.js';
import {SUN_TIMING} from './sunRules.js';
import {VOID_TIMING} from './voidRules.js';
import {BLOOD_TIMING} from './bloodRules.js';
import {THORN_TIMING} from './thornRules.js';
export function drawLegendaryVisual(id,state,finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts}){
 if(!state||!player)return;
 switch(id){
 case 'legendary_soul_grave': {
   ctx.save();
   const sx=worldToScreen(player.x);
   if(!finished){ctx.globalAlpha=.24;ctx.strokeStyle='#b5b2df';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(sx,player.y,GRAVE_TIMING.range,GRAVE_TIMING.height,0,0,Math.PI*2);ctx.stroke();}
   for(const c of state.contacts){const age=state.elapsed-c.t;if(age>=300)continue;ctx.globalAlpha=(1-age/300)*.8;ctx.strokeStyle='#dd77dd';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(worldToScreen(c.x),c.y-4);ctx.quadraticCurveTo((worldToScreen(c.x)+sx)/2,player.y-30,sx,player.y-6);ctx.stroke();}
   ctx.restore();
 break;
 }
 case 'legendary_soul_rot': {
   const x=worldToScreen(state.x),y=state.y,r=state.radius;
   const warning=state.elapsed<ROT_TIMING.windup;
   const fade=finished===null?1:Math.max(0,1-(state.elapsed-finished)/300);
   ctx.save();ctx.globalAlpha=fade*(warning?.35:.25);ctx.fillStyle='#5aaa1a';ctx.strokeStyle='#b4db56';ctx.lineWidth=2;
   ctx.beginPath();ctx.ellipse(x,y-4,r,Math.max(7,r*.13),0,0,Math.PI*2);ctx.fill();ctx.stroke();
   if(!warning){
    for(let i=0;i<7;i++){const a=i*Math.PI*2/7+state.elapsed*.001,px=x+Math.cos(a)*r*.72,py=y-12-Math.abs(Math.sin(a))*28;
     glow(px,py,'#7acc2a',12+r*.14,.35*fade);}
    const age=state.pulseAt===null?Infinity:state.elapsed-state.pulseAt;
    if(age<300){ctx.globalAlpha=fade*(1-age/300)*.7;ctx.strokeStyle='#d8ff88';ctx.beginPath();ctx.ellipse(x,y-5,r*(.6+.4*age/300),10+age/25,0,0,Math.PI*2);ctx.stroke();}
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_storm': {
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const c of state.columns){
    if(state.elapsed>=c.end)continue;
    const x=worldToScreen(c.x),top=cam.y-20,bottom=cam.y+VH+20;
    if(state.elapsed<c.start){
     ctx.globalAlpha=.14+.12*Math.sin(state.elapsed*.025)**2;
     ctx.fillStyle='#6edbff';ctx.fillRect(x-STORM_TIMING.radius,top,STORM_TIMING.radius*2,bottom-top);
     ctx.strokeStyle='#b9eaff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
    }else if(c.spent){
     const fade=Math.max(0,1-(state.elapsed-c.pulseAt)/STORM_TIMING.window);
     const pts=jagged(x,top,x,bottom,14,14);
     strokePts(pts,'#6688ff',12,.28*fade);strokePts(pts,'#6edbff',5,.85*fade);strokePts(pts,'#ffffff',2,fade);
    }
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_rime': {
   const x=worldToScreen(state.x),y=state.y;
   ctx.save();
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const age=p.pulseAt===null?0:state.elapsed-p.pulseAt;
    const fade=warning?1:Math.max(0,1-age/RIME_TIMING.window);
    ctx.globalAlpha=warning?.16:.32*fade;ctx.fillStyle='#88ddff';ctx.strokeStyle='#b6e9ff';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(x,y-3,p.radius,Math.max(8,p.radius*.2),0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(!warning&&p.spent){
     ctx.globalAlpha=fade;ctx.fillStyle='#d8f4ff';
     for(let i=0;i<9;i++){
      const xx=x+(i-4)*p.radius/4,h=(p.kind==='frost'?28:42)*(1+.2*Math.sin(i*3));
      const lift=p.kind==='shatter'?age*.12:0;
      ctx.beginPath();ctx.moveTo(xx-4,y-lift);ctx.lineTo(xx+2,y-h-lift);ctx.lineTo(xx+7,y-lift);ctx.closePath();ctx.fill();
     }
    }
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_sun': {
   const x0=worldToScreen(state.x0),x1=worldToScreen(state.x1);
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const fade=warning?1:Math.max(0,1-(state.elapsed-p.pulseAt)/SUN_TIMING.window);
    if(!warning&&!p.spent)continue;
    ctx.globalAlpha=warning?.12:.3*fade;ctx.fillStyle='#ffe08a';
    ctx.beginPath();ctx.moveTo(x0,state.y0-p.height);ctx.lineTo(x1,state.y1-p.height);ctx.lineTo(x1,state.y1+p.height);ctx.lineTo(x0,state.y0+p.height);ctx.closePath();ctx.fill();
    ctx.globalAlpha=warning?.55:fade;ctx.strokeStyle=warning?'#ffe0a0':'#fff0b0';ctx.lineWidth=warning?1:Math.max(2,p.height*.7*fade);
    ctx.beginPath();ctx.moveTo(x0,state.y0);ctx.lineTo(x1,state.y1);ctx.stroke();
    if(!warning){ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.stroke();}
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_void': {
   const sx=worldToScreen(state.x),y=state.y;
   const progress=Math.min(1,state.elapsed/VOID_TIMING.duration);
   const fade=state.spent?Math.max(0,1-(state.elapsed-state.collapseAt)/VOID_TIMING.window):1;
   ctx.save();ctx.translate(sx,y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18*fade;
   ctx.strokeStyle='#c0a0ff';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.pullRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=.5*fade;ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   if(!state.spent){
    ctx.rotate(state.elapsed*.005*(1+progress));glow(0,0,'#8a2aff',22+progress*20,.7);
    for(let i=0;i<4;i++){ctx.globalAlpha=(.4+progress*.4)*fade;ctx.strokeStyle='#d0a0ff';ctx.lineWidth=1.5+i*.4;ctx.beginPath();ctx.arc(0,0,(18+i*9)*(1-progress*.3),i*Math.PI/2,i*Math.PI/2+4.2);ctx.stroke();}
    ctx.globalAlpha=.9;ctx.fillStyle='#180826';ctx.beginPath();ctx.arc(0,0,9+progress*6,0,Math.PI*2);ctx.fill();
   }else{
    ctx.globalAlpha=.8*fade;ctx.strokeStyle='#e0b0ff';ctx.lineWidth=4*fade+1;
    ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius*(1-fade*.7),VOID_TIMING.height*(1-fade*.7),0,0,Math.PI*2);ctx.stroke();
    glow(0,0,'#c0a0ff',45*fade,.8*fade);
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_ash': {
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.bolts){
    if(!p.launched||p.spent)continue;
    p.trail.forEach((point,i)=>glow(worldToScreen(point[0]),point[1],'#ff5500',3+i*.8,i/p.trail.length*.6));
    const x=worldToScreen(p.x);glow(x,p.y,'#ff6600',12,.9);glow(x,p.y,'#ffdd66',6,1);
    ctx.fillStyle='#fff6d0';ctx.beginPath();ctx.arc(x,p.y,2.6,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_blood': {
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=0;i<state.phases.length;i++){
    const p=state.phases[i];if(state.elapsed>=p.end)continue;
    if(!p.spent){
     if(state.elapsed>=p.start||p.start-state.elapsed>220)continue;
     const x=worldToScreen(player.x),y=player.y;
     ctx.globalAlpha=.13;ctx.fillStyle='#cc0033';
     ctx.fillRect(Math.min(x,x+state.dir*BLOOD_TIMING.reach),y-BLOOD_TIMING.height,BLOOD_TIMING.reach,BLOOD_TIMING.height*2);
     continue;
    }
    const age=state.elapsed-p.pulseAt,fade=Math.max(0,1-age/BLOOD_TIMING.window),x=worldToScreen(p.x),y=p.y;
    ctx.globalAlpha=fade*.8;ctx.strokeStyle='#e75b79';ctx.lineWidth=6*fade+1;ctx.beginPath();
    ctx.moveTo(x+state.dir*12,y+(i%2?45:-45));
    ctx.quadraticCurveTo(x+state.dir*BLOOD_TIMING.reach,y,x+state.dir*24,y+(i%2?-45:45));ctx.stroke();
    ctx.strokeStyle='#ffd0da';ctx.lineWidth=2;ctx.stroke();
   }
   ctx.restore();
 break;
 }
 case 'legendary_soul_thorn': {
   ctx.save();
   for(const p of state.phases){
    if(!p.valid||state.elapsed>=p.end)continue;
    const x=worldToScreen(p.x),y=p.y;
    if(state.elapsed<p.start){
     ctx.globalAlpha=.22;ctx.fillStyle='#9eda72';ctx.fillRect(x-THORN_TIMING.radius,y-4,THORN_TIMING.radius*2,5);
     continue;
    }
    if(!p.spent)continue;
    const age=state.elapsed-p.pulseAt,kk=Math.min(1,age/25)*Math.max(0,1-age/THORN_TIMING.window);
    ctx.globalAlpha=Math.min(1,kk*1.6);ctx.fillStyle='#3a6a1a';ctx.strokeStyle='#9eda72';ctx.lineWidth=1.5;
    for(const o of [-16,-8,0,8,16]){
     const height=(o===0?60:45-Math.abs(o))*kk;
     ctx.beginPath();ctx.moveTo(x+o-5,y);ctx.quadraticCurveTo(x+o+8,y-height*.6,x+o*.45,y-height);ctx.lineTo(x+o+5,y);ctx.closePath();ctx.fill();ctx.stroke();
    }
   }
   ctx.restore();
 break;
 }
 }
}
