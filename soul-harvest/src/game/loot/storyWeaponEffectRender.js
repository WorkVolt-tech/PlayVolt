// Render-only projection of original soul-infused weapon carriers and impact effects.
import {drawSoulSlash,drawSoulMelee,drawSoulImpact} from './weaponSoulVisuals.js';
import {drawCreatureWeaponGlyph} from './creatureWeaponGlyph.js';
import {lightningArc} from '../combat/elemFx.js';
export function drawStoryWeaponEffect(ctx,o,worldToScreen,glow){
 const d=o.data;if(!d||!Number.isFinite(o.t))return;
 const t=o.t,screen=worldToScreen,glyph=(kind,x,y,col,t,scale=1,angle=0)=>drawCreatureWeaponGlyph(ctx,screen,kind,x,y,col,t,scale,angle);
 ctx.save();try{
 switch(o.visualKind){
 case 'weapon_slash':drawSoulSlash(ctx,screen(o.x),o.y,d.dir,d.geo,d.id,d.col,t,d.mix);break;
 case 'weapon_carrier':drawSoulMelee(ctx,d.type,d.id,d.col,screen(o.x),o.y,t,d.opts);break;
 case 'weapon_impact':drawSoulImpact(ctx,d.type,d.id,d.col,screen(d.x),d.y,t,d.ms,d.r,d.mix);break;
 case 'weapon_ring':{const k=t/d.ms,r=8+k*d.R;ctx.globalAlpha=Math.max(0,1-k);ctx.strokeStyle=d.col;ctx.lineWidth=4*(1-k)+1;ctx.beginPath();ctx.ellipse(screen(d.x),d.y,r,r*d.flat,0,0,Math.PI*2);ctx.stroke();break;}
 case 'weapon_element_arc':lightningArc(ctx,screen(d.x),d.y,screen(d.tx),d.ty,t,3,1.15,Math.max(0,1-t/220));break;
 case 'weapon_lightning':lightningArc(ctx,screen(d.x),d.y,screen(d.tx),d.ty,t,1,1.25,Math.max(0,1-t/240),d.col);break;
 case 'weapon_bat':{const k=Math.min(1,t/260),x=d.x0+(d.x1-d.x0)*k,y=d.y0+(d.y1-d.y0)*k-Math.sin(k*Math.PI)*30;glow(screen(x),y,'#8a3acc',6,.6);ctx.fillStyle='#2a0838';ctx.fillRect(screen(x)-4,y-1,8,2);break;}
 case 'weapon_bone':{const k=Math.max(0,t<100?t/100:1-(t-100)/250),x=screen(o.x);ctx.globalAlpha=k;ctx.fillStyle='#e8e4d8';for(const dx of [-7,0,7]){ctx.beginPath();ctx.moveTo(x+dx-3,o.y);ctx.lineTo(x+dx,o.y-26*k-(dx?0:8));ctx.lineTo(x+dx+3,o.y);ctx.fill();}break;}
 case 'weapon_skull':{const x=screen(o.x);glow(x,o.y,'#33cc66',9,.7);ctx.fillStyle='#e8e4d8';ctx.beginPath();ctx.arc(x,o.y,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1a1010';ctx.fillRect(x-3,o.y-2,2,2);ctx.fillRect(x+1,o.y-2,2,2);break;}
 case 'weapon_holy':ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(0,1-t/300);ctx.fillStyle='#ffe08a';ctx.fillRect(screen(o.x)-6,o.y-160,12,180);break;
 case 'weapon_glyph':ctx.globalAlpha=Math.max(0,Math.min(1,(d.ms-t)/140));glyph(d.kind,d.x,d.y,d.col,t,d.scale);break;
 case 'weapon_glyph_fly':{const k=Math.min(1,t/d.ms),x=d.x+(d.x1-d.x)*k,y=d.y+(d.y1-d.y)*k-Math.sin(Math.PI*k)*d.arc;glyph(d.kind,x,y,d.col,t,.85,d.kind==='spear'?Math.atan2(d.y1-d.y,d.x1-d.x)+Math.PI/2:0);break;}
 case 'weapon_gyro':{if(t<140*d.index)break;const k=Math.min(1,(t-140*d.index)/140);glyph('gyro',d.x+(d.x1-d.x)*k,d.y+(d.y1-d.y)*k-12*Math.sin(k*Math.PI),d.col,t);break;}
 case 'weapon_glyph_pulse':{ctx.globalAlpha=Math.max(0,Math.min(1,(d.ms-t)/100));if(d.kind==='fly'||d.kind==='bubble'||d.kind==='spark'){const n=d.kind==='fly'?14:d.kind==='bubble'?6:4;for(let i=0;i<n;i++){const a=i*2.4+t*.005;glyph(d.kind,d.x+Math.cos(a)*(24+i%4*10),d.y+Math.sin(a*1.2)*23,d.col,t+i*19,.8);}}else glyph(d.kind,d.x,d.y,d.col,t,1.05);break;}
 }
 }finally{ctx.restore();}
}
