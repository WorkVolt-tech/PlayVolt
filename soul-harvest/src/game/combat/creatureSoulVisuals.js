// Original creature-soul visual draw bodies, without combat execution.
import {SPARK_RING_TIMING,sparkPosition} from './sparkRingRules.js';
import {VOID_SWARM_TIMING} from './voidSwarmRules.js';
export function drawCreatureSoulVisual(id,row,data,{ctx,player,worldToScreen,glow,drawBat,random=Math.random}){const draw=function(){switch(id){
 case 'creature_ring': {const {x,y,col,R,ms,flat}=data; const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(sx, y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); 
 break;}
 case 'creature_line': {const {x0,y0,x1,y1,col,ms}=data; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - this.t / ms; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(worldToScreen(x0), y0);
      const n = 5; for (let i = 1; i <= n; i++) ctx.lineTo(worldToScreen(x0 + (x1 - x0) * i / n) + (i < n ? (random() - .5) * 10 : 0), y0 + (y1 - y0) * i / n + (i < n ? (random() - .5) * 10 : 0)); ctx.stroke(); ctx.restore(); 
 break;}
 case 'creature_spike': {const {x,y,col,h}=data; const kk = this.t < 80 ? this.t / 80 : 1 - (this.t - 80) / 300, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = Math.max(0, kk); ctx.fillStyle = col;
    for (const o of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(sx + o - 4, y); ctx.lineTo(sx + o, y - (o ? h * .7 : h) * kk); ctx.lineTo(sx + o + 4, y); ctx.fill(); } ctx.restore(); 
 break;}
 case 'creature_guardCog': { const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(this.t * .03); ctx.fillStyle = '#d8a040'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-2, -9, 4, 4); } ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); 
 break;}
 case 'creature_wisp1': { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, this.y, '#9aff8a', 12, .7); glow(sx, this.y, '#ffffff', 3, .9); ctx.restore(); 
 break;}
 case 'creature_ghoul1': {const sx=worldToScreen(this.x);ctx.save();ctx.globalAlpha=1-this.t/160;ctx.strokeStyle='#d8e8b0';ctx.lineWidth=2;for(let j=-1;j<=1;j++){ctx.beginPath();ctx.moveTo(sx+this.dir*10,this.y-20+j*7);ctx.lineTo(sx+this.dir*50,this.y+6+j*7);ctx.stroke();}ctx.restore();
 break;}
 case 'creature_rot1': {const {state,t,x,y}=data;ctx.save();ctx.globalAlpha=.3*(1-state.elapsed/t.duration);ctx.fillStyle='#88aa33';ctx.beginPath();ctx.ellipse(worldToScreen(x),y,t.cloudRadius,34,0,0,Math.PI*2);ctx.fill();ctx.restore();
 break;}
 case 'creature_rot2': {const sx=worldToScreen(this.wx);ctx.save();ctx.fillStyle='#7a9a2a';ctx.beginPath();ctx.arc(sx,this.y,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ccff66';ctx.beginPath();ctx.arc(sx-2,this.y-2,3,0,Math.PI*2);ctx.fill();ctx.restore();
 break;}
 case 'creature_miasma1': { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.strokeStyle = '#c8ff88'; ctx.lineWidth = 1.5; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(sx, this.y + Math.sin(this.t * .01) * 3, 8, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(200,255,136,.25)'; ctx.fill(); ctx.restore(); 
 break;}
 case 'creature_spark1': {const {state}=data;
      for(let i=0;i<SPARK_RING_TIMING.count;i++){
        const [x,y]=sparkPosition(player,state.elapsed,i);
        const ready=state.readyAt[i]<=state.elapsed+1e-7;
        glow(worldToScreen(x),y,'#fff080',ready?7:5,ready?.8:.25);
      }
    
 break;}
 case 'creature_gyro1': {const {state}=data;drawBat(worldToScreen(state.x),state.y,state.elapsed*.08,1,state.dir,state.wait>0?.55:1);glow(worldToScreen(state.x),state.y,'#ffd27a',8,.4);
 break;}
 case 'creature_rimespear1': { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(Math.atan2(this.vy||0,this.vx||0)); ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -3); ctx.lineTo(-10, 3); ctx.fill(); ctx.restore(); glow(sx, this.y, '#9fe0ff', 7, .4); 
 break;}
 case 'creature_glacier1': {const {state}=data;const sx=worldToScreen(player.x+state.dir*18);ctx.save();ctx.globalAlpha=.7;ctx.fillStyle='#bfeaff';ctx.beginPath();ctx.ellipse(sx,player.y-2,6,20,0,0,Math.PI*2);ctx.fill();ctx.restore();
 break;}
 case 'creature_avalanche1': {const {state}=data;
      ctx.save();
      if(!state.waves.length){const x=state.landed?.x??player.x,y=state.landed?.y??(player.y+player.h/2);ctx.strokeStyle='#bfeaff';ctx.globalAlpha=.55;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(worldToScreen(x),y,24,7,0,0,Math.PI*2);ctx.stroke();}
      for(const w of state.waves){if(w.done)continue;const x=worldToScreen(w.x),y=w.y;ctx.globalAlpha=.85;ctx.fillStyle='#bfeaff';ctx.strokeStyle='#e8faff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-w.dir*24,y);ctx.lineTo(x-w.dir*8,y-20);ctx.lineTo(x+w.dir*6,y-31);ctx.lineTo(x+w.dir*20,y);ctx.closePath();ctx.fill();ctx.stroke();}
      ctx.restore();
    
 break;}
 case 'creature_seraph1': { const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(Math.atan2(this.vy, this.vx)); ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, this.y, '#ffe08a', 6, .4); 
 break;}
 case 'creature_abyssal1': {const sx=worldToScreen(this.wx),s=Math.sign(this.vx)||1;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.8;ctx.strokeStyle='#9a3aff';ctx.lineWidth=6;ctx.beginPath();ctx.arc(sx-s*14,this.y,30,s>0?-1.1:Math.PI-1.1,s>0?1.1:Math.PI+1.1);ctx.stroke();ctx.strokeStyle='#e0b0ff';ctx.lineWidth=2;ctx.stroke();glow(sx,this.y,'#a050ff',12,.5);ctx.restore();
 break;}
 case 'creature_voidbat1': {const {state}=data;
       const x=worldToScreen(state.x),y=state.y,t=state.elapsed/VOID_SWARM_TIMING.duration;
       ctx.save();ctx.globalCompositeOperation='lighter';glow(x,y,'#a050ff',20+10*t,.45);
       ctx.strokeStyle='#c080ff';ctx.globalAlpha=.65;ctx.lineWidth=2;
       ctx.beginPath();ctx.ellipse(x,y,VOID_SWARM_TIMING.radius,VOID_SWARM_TIMING.height,0,0,Math.PI*2);ctx.stroke();
       ctx.translate(x,y);ctx.rotate(state.elapsed*.012);
       for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,8+i*7,i,i+3.7);ctx.stroke();}
       ctx.restore();
      
 break;}
 case 'creature_echo_retainer1': {glow(worldToScreen(this.wx),this.y,'#e4be79',20,.4);
 break;}
 case 'creature_aura_bramble': {const a=this; const sx = worldToScreen(player.x); ctx.save(); ctx.strokeStyle = '#5a8a2a'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + player.animT * .02, x = sx + Math.cos(a) * 24, y = player.y + Math.sin(a) * 26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); ctx.stroke(); } ctx.restore(); 
 break;}
 case 'creature_aura_plague': {const a=this;const {radius,duration}=data;
      const sx=worldToScreen(player.x),sy=player.y-6;
      const fade=Math.min(1,Math.max(.15,a.t/180),Math.max(0,(duration-a.t)/350));
      ctx.save();ctx.globalAlpha*=fade;
      // Cached soft glow, visible in dark crypts without obscuring the knight.
      glow(sx,sy,'#83b53b',radius,.25);
      // Subtle dashed boundary marks the actual damaging radius, centered on player.
      ctx.save();ctx.globalAlpha*=.32;ctx.strokeStyle='#b9e86c';ctx.lineWidth=1;
      ctx.setLineDash([3,10]);ctx.lineDashOffset=-a.t*.015;
      ctx.beginPath();ctx.arc(sx,player.y,radius,0,Math.PI*2);ctx.stroke();ctx.restore();
      for(let i=0;i<22;i++){
        const phase=i*2.399963+a.t*(.0025+(i%4)*.00065);
        const rr=29+(i%5)*13, x=sx+Math.cos(phase)*rr+Math.sin(a.t*.008+i)*6;
        const y=sy+Math.sin(phase*1.22+i*.3)*(18+(i%4)*12);
        const wing=.65+Math.abs(Math.sin(a.t*.055+i))*1.8;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(phase*1.4)*.65);
        // Pale fluttering wings frame a dark insect body; the green rim gives
        // contrast on both ice and dark backgrounds. No extra collision objects.
        ctx.fillStyle='#d8f5b2';ctx.globalAlpha*=.8;
        ctx.beginPath();ctx.ellipse(-1.8,-1.2,2.5,wing,-.45,0,Math.PI*2);
        ctx.ellipse(1.8,-1.2,2.5,wing,.45,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#253713';ctx.strokeStyle='#a7d84c';ctx.lineWidth=.85;
        ctx.beginPath();ctx.ellipse(0,.7,1.5,2.5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#e7ff9c';ctx.fillRect(-.8,-1.7,1.6,1);ctx.restore();
      }
      ctx.restore();
    
 break;}
 case 'creature_aura_hex': {const a=this;const {ts,nowValue}=data; for (const e of ts) if (!e.dead && e.hexT > nowValue) { const sx = worldToScreen(e.wx); ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = '#88cc44'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, e.y - e.h / 2 - 10, 5, 0, Math.PI * 2); ctx.moveTo(sx - 5, e.y - e.h / 2 - 10); ctx.lineTo(sx + 5, e.y - e.h / 2 - 10); ctx.stroke(); ctx.restore(); } 
 break;}
 case 'creature_aura_brass': {const a=this;const {guard}=data; if (!guard.brass) { a.t = 1e9; return; } const sx = worldToScreen(player.x); for (let i = 0; i < guard.brass.n; i++) { const ang = player.animT * .05 + i * Math.PI * 2 / 3; ctx.save(); ctx.translate(sx + Math.cos(ang) * 26, player.y - 4 + Math.sin(ang) * 22); ctx.rotate(ang * 3); ctx.fillStyle = '#d8a040'; for (let j = 0; j < 8; j++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-1.5, -7, 3, 3); } ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } 
 break;}
 case 'creature_aura_tesla': {const a=this;const {x,y}=data; const sx = worldToScreen(x); ctx.save(); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(sx - 5, y - 30, 10, 30); ctx.strokeStyle = '#d8a040'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sx, y - 8 - i * 6, 8 - i, 2, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); glow(sx, y - 34, '#88ddff', 8 + Math.sin(a.t * .02) * 3, .8); 
 break;}
 case 'creature_aura_tinker': {const a=this;const {x,y,done}=data; if (done) return; const sx = worldToScreen(x); ctx.save(); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(sx - 9, y - 3, 18, 3); ctx.strokeStyle = '#d8b070'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let j = 0; j < 4; j++) { ctx.moveTo(sx - 8 + j * 5, y - 3); ctx.lineTo(sx - 6 + j * 5, y - 8); } ctx.stroke(); ctx.restore(); 
 break;}
 case 'creature_aura_rimeshroud': {const a=this; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(worldToScreen(player.x), player.y, '#bfeaff', 30, .3); ctx.restore(); 
 break;}
 case 'creature_aura_aegis': {const a=this; ctx.save(); ctx.globalAlpha = .5 + Math.sin(a.t * .01) * .2; ctx.strokeStyle = '#ffe8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(worldToScreen(player.x), player.y - 36, 12, 3.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(worldToScreen(player.x), player.y, '#ffe8a0', 26, .15); 
 break;}
 case 'creature_aura_caller': {const a=this; const sx = worldToScreen(player.x - player.dir * 20), y = player.y - 46 + Math.sin(a.t * .006) * 3; ctx.save(); ctx.fillStyle = '#e8d0ff'; ctx.beginPath(); ctx.ellipse(sx, y, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8a2aff'; ctx.beginPath(); ctx.arc(sx + player.dir * 2, y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, y, '#cc44ff', 10, .35); 
 break;}
 case 'creature_fly': {const {x0,y0,x1,y1,ms,style}=data,k=Math.min(1,this.t/ms),x=worldToScreen(x0+(x1-x0)*k),y=y0+(y1-y0)*k-Math.sin(k*Math.PI)*30;drawBat(x,y,this.t*.06,1,Math.sign(x1-x0)||1);if(style!=='bat')glow(x,y,style==='frost'?'#9fe0ff':'#a050ff',8,.4);break;}
 }};return draw.call(row);}
