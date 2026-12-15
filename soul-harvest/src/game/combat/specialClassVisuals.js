import {FORMS} from './formRules.js';
// Original specialized class visual bodies. Called with projected visual-only rows.
export function drawSpecialClassVisual(id,row,data,{ctx,player,worldToScreen,glow}){
 const draw=function(){switch(id){
case 'class_form_quake':{const {x,y,R}=data,F=FORMS.heavy,k=Math.max(0,Math.min(1,this.t/420)),sx=worldToScreen(x);ctx.save();ctx.globalAlpha=1-k;ctx.strokeStyle=F.dark;ctx.lineWidth=3;
 for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(sx,y+12);for(let i=1;i<=4;i++)ctx.lineTo(sx+s*i*R/4*Math.min(1,k*3),y+12+(i%2?-3:3));ctx.stroke();}
 ctx.fillStyle=F.col;for(const s of [-1,0,1]){ctx.beginPath();ctx.moveTo(sx+s*14-5,y+12);ctx.lineTo(sx+s*14,y+12-20*(1-k));ctx.lineTo(sx+s*14+5,y+12);ctx.fill();}ctx.restore();break;}
case 'class_form_echo':{const {x,y,R}=data,F=FORMS.spectral,k=Math.max(0,Math.min(1,this.t/380)),sx=worldToScreen(x);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-k;ctx.strokeStyle=F.col;ctx.lineWidth=2;ctx.beginPath();ctx.arc(sx,y,10+k*R,0,Math.PI*2);ctx.stroke();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+k*2;ctx.fillStyle=F.col;ctx.fillRect(sx+Math.cos(a)*(10+k*R)-1.5,y+Math.sin(a)*(10+k*R)-1.5,3,3);}ctx.restore();break;}
case 'class_ascended_ring':{const {x,y,col,R,ms,flat,base=8}=data,k=Math.max(0,Math.min(1,this.t/ms));ctx.save();ctx.globalAlpha=1-k;ctx.strokeStyle=col;ctx.lineWidth=5*(1-k)+1;ctx.beginPath();ctx.ellipse(worldToScreen(x),y,base+k*R,(base+k*R)*flat,0,0,Math.PI*2);ctx.stroke();ctx.restore();break;}
case 'class_reload_mag':{const {x,y,rot}=data;ctx.save();ctx.translate(worldToScreen(x),y);ctx.rotate(rot);ctx.fillStyle='#3a3a3a';ctx.fillRect(-2,-4,4,8);ctx.fillStyle='#c8a050';ctx.fillRect(-2,-4,4,1.5);ctx.restore();break;}

case 'class_afterimage':{const {x0,y0}=data;if(!data.done)glow(worldToScreen(x0),y0-6,'#8a6aff',16,.5);
break;}
case 'class_firestorm':{const {tx,ty}=data;if(!ctx)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35;ctx.fillStyle='#ff5a1a';ctx.beginPath();ctx.ellipse(worldToScreen(tx),ty+16,90,9,0,0,Math.PI*2);ctx.fill();ctx.restore();
break;}
case 'class_storm':{const {x,y0,e}=data;if(!ctx)return;const kk=Math.min(1,this.t/180),sx=worldToScreen(x),y=y0+(e.y-y0)*kk;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#e8d0ff';ctx.globalAlpha=.8;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx,y-26);ctx.lineTo(sx,y);ctx.stroke();ctx.restore();glow(sx,y,'#e8d0ff',9,.7);
break;}
case 'class_reap':{const {x,y}=data;if(!ctx)return;const kk=this.t/360,sx=worldToScreen(x);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-kk;ctx.strokeStyle='#e8d0ff';ctx.lineWidth=10*(1-kk)+2;ctx.beginPath();ctx.arc(sx,y-6,70+kk*120,-Math.PI*.95,Math.PI*.95*(kk*2-1));ctx.stroke();ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.stroke();ctx.restore();
break;}
case 'class_crimson':{const {dir,y}=data;if(!ctx)return;const sx=worldToScreen(this.x),kk=this.t/750;ctx.save();ctx.globalAlpha=1-kk*.6;ctx.fillStyle='#b8101e';ctx.beginPath();ctx.moveTo(sx-dir*22,y+20);ctx.quadraticCurveTo(sx,y-40,sx+dir*16,y+20);ctx.fill();ctx.fillStyle='#ff5a6a';ctx.beginPath();ctx.moveTo(sx-dir*8,y+20);ctx.quadraticCurveTo(sx+dir*2,y-22,sx+dir*12,y+20);ctx.fill();ctx.restore();
break;}
case 'class_pool':{const {x,y}=data;if(!ctx)return;ctx.save();ctx.globalAlpha=.55*Math.max(0,1-this.t/3000);ctx.fillStyle='#8a0a18';ctx.beginPath();ctx.ellipse(worldToScreen(x),y-2,22,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
break;}
case 'class_beam':{const {dir,angs}=data; if(!ctx)return; const sx = worldToScreen(player.x), y = player.y - 8; ctx.save(); ctx.globalCompositeOperation = 'lighter';
        angs.forEach((a, i) => { const w = (i ? 8 : 14) * (1 + Math.sin(this.t * .05) * .15); ctx.strokeStyle = '#8a3aff'; ctx.globalAlpha = .55; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + dir * 14, y); ctx.lineTo(sx + dir * Math.cos(a) * 600, y + Math.sin(a) * 600); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = .9; ctx.lineWidth = w * .25; ctx.stroke(); });
        ctx.restore(); 
break;}
case 'class_timestop':{const {ms}=data; if(!ctx)return; ctx.save(); ctx.globalAlpha = .1 * (1 - this.t / ms); ctx.fillStyle = '#6a4aaa'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); 
break;}
case 'class_singularity':{const {x,y}=data; if(!ctx)return; const sx = worldToScreen(x), kk = Math.min(1, this.t / 300); ctx.save(); ctx.fillStyle = '#05000a'; ctx.beginPath(); ctx.arc(sx, y, 16 * kk, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a06aff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(sx, y, (26 + i * 14) * kk, (8 + i * 4) * kk, this.t * .004 * (i % 2 ? 1 : -1), 0, Math.PI * 1.6); ctx.stroke(); } ctx.restore(); glow(sx, y, '#8a3aff', 30 * kk, .35); 
break;}
}};return draw.call(row);
}
