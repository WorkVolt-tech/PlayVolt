// Original base soul and fusion draw bodies, shared with authoritative playback.
import {STORM_BLOOM_TIMING} from './stormBloomRules.js';
import {ECLIPSE_TIMING,ECLIPSE_STORY} from './eclipseNovaRules.js';
export function drawBaseSoulVisual(id,row,data,{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random=Math.random}){
 const draw=function(){switch(id){
 case 'fusion_eclipse1': {const {state}=data;
      const x=worldToScreen(state.x),y=state.y,p=Math.min(1,state.elapsed/ECLIPSE_TIMING.duration),fade=state.spent?Math.max(0,1-(state.elapsed-ECLIPSE_TIMING.duration)/ECLIPSE_TIMING.afterglow):1;
      ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=.35*fade;ctx.strokeStyle='#c09aff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,ECLIPSE_STORY.pullRadius,ECLIPSE_STORY.height,0,0,Math.PI*2);ctx.stroke();
      if(!state.spent){ctx.rotate(state.elapsed*.008);glow(0,0,'#a050ff',22+16*p,.7);for(let i=0;i<4;i++){ctx.strokeStyle=i%2?'#ffe2a0':'#d7a5ff';ctx.globalAlpha=.75;ctx.beginPath();ctx.arc(0,0,12+i*8,i*Math.PI/2,i*Math.PI/2+4);ctx.stroke();}}
      else{ctx.globalAlpha=.8*fade;ctx.strokeStyle='#fff1c0';ctx.lineWidth=3+5*fade;ctx.beginPath();ctx.ellipse(0,0,ECLIPSE_STORY.burstRadius*(1-fade*.65),ECLIPSE_STORY.height*(1-fade*.65),0,0,Math.PI*2);ctx.stroke();glow(0,0,'#ffffff',40*fade,.7);}
      ctx.restore();
    
 break;}
 case 'fusion_tempest1': {const {col,fire}=data;if(this.delay>0)return;ctx.save();ctx.globalCompositeOperation='lighter';for(const [i,p] of this.trail.entries())glow(worldToScreen(p[0]),p[1],col,3+i*.5,.5);const x=worldToScreen(this.wx);glow(x,this.y,col,12,.8);ctx.fillStyle=fire?'#fff0bb':'#ffffff';ctx.beginPath();ctx.arc(x,this.y,3,0,Math.PI*2);ctx.fill();ctx.restore();
 break;}
 case 'fusion_storm1': {const {state}=data;
      ctx.save();
      for(const z of state.zones){
        if(!z.valid||state.elapsed>=z.start+STORM_BLOOM_TIMING.window)continue;
        const x=worldToScreen(z.x),y=z.y,warning=!z.spent,fade=warning?1:Math.max(0,1-(state.elapsed-z.start)/STORM_BLOOM_TIMING.window);
        ctx.globalAlpha=warning?.4:.8*fade;ctx.strokeStyle='#d1f49b';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y-2,STORM_BLOOM_TIMING.radius,7,0,0,Math.PI*2);ctx.stroke();
        if(!warning){ctx.fillStyle='#397b28';for(const o of [-20,-10,0,10,20]){ctx.beginPath();ctx.moveTo(x+o-5,y);ctx.lineTo(x+o*.55,y-40*fade);ctx.lineTo(x+o+5,y);ctx.closePath();ctx.fill();}
          ctx.strokeStyle='#fff2a0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+9,y-120);ctx.lineTo(x-11,y-84);ctx.lineTo(x+8,y-48);ctx.lineTo(x,y-5);ctx.stroke();glow(x,y-22,'#e3f68b',20,fade);}
      }
      ctx.restore();
    
 break;}
 case 'bat1': { if (this.t < 0) return; drawBat(worldToScreen(this.x), this.y, this.t + this.seed, 1.15, this.dir, this.bit ? 1 - this.flee / 380 : 1); 
 break;}
 case 'bone1': { if (this.delay > 0) return; const sx = worldToScreen(this.wx), a = Math.atan2(this.vy, this.vx);
        ctx.save(); ctx.strokeStyle = 'rgba(232,220,192,.25)'; ctx.lineWidth = 3; ctx.beginPath(); this.trail.forEach((p, j) => (j ? ctx.lineTo(worldToScreen(p[0]), p[1]) : ctx.moveTo(worldToScreen(p[0]), p[1]))); ctx.stroke();
        ctx.translate(sx, this.y); ctx.rotate(a);
        ctx.fillStyle = '#efe6d2'; ctx.beginPath(); ctx.moveTo(-11, -2.2); ctx.lineTo(8, -2); ctx.lineTo(14, 0); ctx.lineTo(8, 2); ctx.lineTo(-11, 2.2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(-12, -2.6, 2.8, 0, Math.PI * 2); ctx.arc(-12, 2.6, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(120,100,70,.5)'; ctx.fillRect(-9, .6, 16, 1.2); ctx.restore(); 
 break;}
 case 'ghost1': { const k = this.t / 420, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#aaccff'; ctx.lineWidth = 3 * (1 - k) + 1;
        ctx.beginPath(); ctx.ellipse(sx, player.y, 10 + k * 46, 14 + k * 54, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); 
 break;}
 case 'blood1': { const sx = worldToScreen(player.x), k2 = this.t / 220; ctx.save(); ctx.fillStyle = '#aa0022';
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + this.t * .004, r = 60 * (1 - k2) + 6; ctx.globalAlpha = .4 + k2 * .6; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * r, player.y + Math.sin(a) * r * .8, 2.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); 
 break;}
 case 'blood2': { const k2 = this.t / 380, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = (1 - k2) * .8; ctx.strokeStyle = '#cc0033'; ctx.lineWidth = 6 * (1 - k2) + 1;
          ctx.beginPath(); ctx.ellipse(sx, player.y, 8 + k2 * 130, 6 + k2 * 100, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); 
 break;}
 case 'blood3': { const sx = worldToScreen(this.wx), a2 = Math.atan2(this.vy, this.vx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(a2);
            ctx.fillStyle = '#9a0020'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.quadraticCurveTo(0, -5, -6, 0); ctx.quadraticCurveTo(0, 5, 8, 0); ctx.fill();
            ctx.fillStyle = '#ff5a70'; ctx.beginPath(); ctx.ellipse(1, -1.4, 2.4, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); 
 break;}
 case 'shadow1': { const k2 = this.t / 520, sx = worldToScreen(this.x); ctx.save(); ctx.fillStyle = '#140a24';
        for (const [dx, dy, r] of this.puffs) { ctx.globalAlpha = .75 * (1 - k2); ctx.beginPath(); ctx.arc(sx + dx * (1 + k2), this.y + dy * (1 + k2) - k2 * 10, r * (1 + k2 * .8), 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); 
 break;}
 case 'shadow2': {const {ox,oy,nx,t}=data; const k2 = this.t / 260; ctx.save(); ctx.globalAlpha = .7 * (1 - k2); ctx.strokeStyle = '#2a1a44'; ctx.lineWidth = 10 * (1 - k2) + 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(worldToScreen(ox), oy); ctx.lineTo(worldToScreen(nx), Math.min(oy, t.y)); ctx.stroke(); ctx.restore(); 
 break;}
 case 'shadow3': { const k2 = this.t / 300, sx = worldToScreen(this.x); ctx.save(); ctx.globalAlpha = 1 - k2; ctx.strokeStyle = '#d8ccff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx - this.dir * 18, this.y - 16); ctx.quadraticCurveTo(sx + this.dir * 4, this.y - 2, sx + this.dir * 16, this.y + 18); ctx.stroke(); ctx.restore(); 
 break;}
 case 'lightning1': { if (this.t < 0) return; if(!this.pts?.length && this.from && this.end) this.pts=jagged(this.from[0],this.from[1],this.end[0],this.end[1],9,14);if(!this.pts?.length)return; const k2 = this.t / 260, P = this.pts.map(p => [worldToScreen(p[0]), p[1]]);
          ctx.save(); ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
          strokePts(P, '#6688ff', 7, .25 * (1 - k2)); strokePts(P, '#ffee55', 3, .8 * (1 - k2)); strokePts(P, '#ffffff', 1.2, 1 - k2);
          const mid = P[Math.floor(P.length / 2)]; strokePts(jagged(mid[0], mid[1], mid[0] + (random() - .5) * 40, mid[1] + 20 + random() * 20, 4, 6), '#ffee55', 1.2, .7 * (1 - k2));
          ctx.restore(); 
 break;}
 case 'ice1': {const {dur,R,ox,oy}=data; const k2 = Math.min(1, this.t / dur), r = R * k2, sx = worldToScreen(ox), fade = this.t > dur ? 1 - (this.t - dur) / 200 : 1;
        ctx.save(); ctx.globalAlpha = .12 * fade; ctx.fillStyle = '#bfeaff'; ctx.beginPath(); ctx.ellipse(sx, oy, r, r * .6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const a of this.shards) { const x = sx + Math.cos(a) * r, y = oy + Math.sin(a) * r * .6; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 2.5, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 2.5, y); ctx.closePath(); ctx.fill(); }
        ctx.restore(); 
 break;}
 case 'skull1': { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        this.trail.forEach((p, j) => { glow(worldToScreen(p[0]), p[1] + Math.sin(this.t * .02 + j) * 1.5, '#33cc66', 3 + j * .6, j / this.trail.length * .7); });
        ctx.globalCompositeOperation = 'source-over'; ctx.translate(sx, this.y); if (this.vx < 0) ctx.scale(-1, 1); ctx.rotate(Math.sin(this.t * .015) * .15);
        ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(0, -1, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-3.5, 3, 8, 4);
        ctx.fillStyle = '#1a1010'; ctx.beginPath(); ctx.arc(-.5, -1.5, 2, 0, Math.PI * 2); ctx.arc(3.6, -1.5, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2, 4.2, 1, 2.2); ctx.fillRect(.5, 4.2, 1, 2.2); ctx.fillRect(3, 4.2, 1, 2.2);
        ctx.fillStyle = '#66ff88'; ctx.fillRect(-1, -2, 1.2, 1.2); ctx.fillRect(3.1, -2, 1.2, 1.2);
        ctx.restore(); 
 break;}
 case 'drain1': { const k2 = this.t / 650, x0 = worldToScreen(this.ex), y0 = this.ey - 4, x1 = worldToScreen(player.x), y1 = player.y - 6, n = 16;
          ctx.save(); ctx.globalAlpha = (k2 < .2 ? k2 / .2 : 1 - (k2 - .2) / .8) * .8; ctx.strokeStyle = '#aa2266'; ctx.lineWidth = 2.2; ctx.beginPath();
          for (let i = 0; i <= n; i++) { const s = i / n, w = Math.sin(s * Math.PI * 3 + this.t * .02) * 7 * Math.sin(s * Math.PI); const x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s + w; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke(); ctx.restore(); 
 break;}
 case 'drain2': { if (this.t < 0) return; const sx = worldToScreen(this.x); glow(sx, this.y, '#ff3388', 6, .9); ctx.fillStyle = '#ffd0e8'; ctx.beginPath(); ctx.arc(sx, this.y, 2.2, 0, Math.PI * 2); ctx.fill(); 
 break;}
 case 'fire1': { const k2 = this.t / 320, sx = worldToScreen(this.x); ctx.save(); ctx.globalCompositeOperation = 'lighter';
            glow(sx, this.y, '#ff6600', 10 + k2 * 22, 1 - k2); glow(sx, this.y, '#ffdd66', 6 + k2 * 10, (1 - k2) * .9); ctx.restore(); 
 break;}
 case 'fire2': { if (this.delay > 0) return; const sx = worldToScreen(this.wx), fl = Math.sin(this.t * .05 + this.seed);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        this.trail.forEach((p, j) => glow(worldToScreen(p[0]), p[1], '#ff5500', 3 + j * .8, j / this.trail.length * .6));
        glow(sx, this.y, '#ff6600', 11 + fl * 1.5, .9); glow(sx, this.y, '#ffcc33', 6, 1);
        ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(sx, this.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); 
 break;}
 case 'venom1': {const {x,y}=data; ctx.save(); ctx.globalAlpha = .45 * (1 - this.t / 2400) + .15; ctx.fillStyle = '#5aaa1a'; ctx.beginPath(); ctx.ellipse(worldToScreen(x), y + 2, 44, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); 
 break;}
 case 'venom2': { const sx = worldToScreen(this.wx); glow(sx, this.y, '#7acc2a', 9, .7); ctx.fillStyle = '#c8ff8a'; ctx.beginPath(); ctx.arc(sx, this.y, 3.5, 0, Math.PI * 2); ctx.fill(); 
 break;}
 case 'thorn1': {const {x,ground}=data; const kk = this.t < 90 ? this.t / 90 : 1 - (this.t - 90) / 330, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = Math.max(0, kk); ctx.fillStyle = '#3a6a1a';
          for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(sx + o - 4, ground); ctx.lineTo(sx + o + (o ? o * .3 : 0), ground - (o ? 24 : 34) * kk); ctx.lineTo(sx + o + 4, ground); ctx.fill(); } ctx.restore(); 
 break;}
 case 'gear1': {if(this.delay>0)return;const sx=worldToScreen(this.wx);ctx.save();ctx.translate(sx,this.y);ctx.rotate(this.t*.02*Math.sign(this.vx));ctx.fillStyle='#d8a040';
        for(let t=0;t<8;t++){ctx.rotate(Math.PI/4);ctx.fillRect(-1.5,-8.5,3,3);}ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#5a3a10';ctx.beginPath();ctx.arc(0,0,2,0,Math.PI*2);ctx.fill();ctx.restore();
 break;}
 case 'holy1': {const {x0,y,x1,y1}=data; const kk = 1 - this.t / 320; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = kk;
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 12 * kk + 2; ctx.beginPath(); ctx.moveTo(worldToScreen(x0), y); ctx.lineTo(worldToScreen(x1), y1); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); 
 break;}
 case 'void1': {const {x,y}=data; const kk = Math.min(1, this.t / 200), sx = worldToScreen(x); ctx.save(); ctx.translate(sx, y); ctx.rotate(this.t * .01); ctx.globalCompositeOperation = 'lighter';
        glow(0, 0, '#8a2aff', 30 * kk, .6); ctx.strokeStyle = '#d0a0ff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, (10 + i * 8) * kk, i, i + 4); ctx.stroke(); } ctx.restore(); 
 break;}
 }};return draw.call(row);
}
