import {TECH_HOLD,ULT_HOLD} from './masteryRules.js';
// Shared original charge and momentum indicators; render only.
export function drawMasteryCharge(player,t,L,fx,momentum,{ctx,worldToScreen}) {
  if(t==='machinegun'){drawMomentum(player,L,momentum,{ctx,worldToScreen});return;}if(!t||fx.hold<80)return;
  if(L<15)return;
  const canUlt=L>=30&&fx.ultCD<=0,ult=canUlt&&fx.hold>=ULT_HOLD;
  const ready=fx.hold>=TECH_HOLD&&fx.techCD<=0;
  const cooling=fx.techCD>0&&!ult;
  const max=canUlt?ULT_HOLD:TECH_HOLD,k=Math.min(1,fx.hold/max);
  const col=ult?'#ffd27a':cooling?'#b45a62':ready?'#9fd4ff':'#6a8aff';
  const w=44,h=5,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+5);
  ctx.save();
  ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);
  ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);
  ctx.fillStyle=col;ctx.fillRect(x,y,w*k,h);
  if(canUlt){const mark=Math.round(x+w*TECH_HOLD/ULT_HOLD);ctx.fillStyle='#f0e4d0';ctx.fillRect(mark,y,1,h);}
  ctx.strokeStyle=ult?'#ffd27a':ready?'#9fd4ff':'#8c8099';ctx.lineWidth=1;ctx.strokeRect(x-.5,y-.5,w+1,h+1);
  ctx.restore();
  if(t==='whip'&&!cooling&&!player.dead){
   const px=worldToScreen(player.x)+player.dir*8,py=player.y-2,phase=fx.hold*.018,R=7+12*k;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=col;ctx.globalAlpha=.3+.5*k;ctx.lineWidth=1+1.7*k;
   for(let i=0;i<3;i++){const a=phase+i*Math.PI*2/3;ctx.beginPath();ctx.ellipse(px,py,R+i*2,R*.7+i,0,a,a+1.25);ctx.stroke();}
   ctx.globalAlpha=.8*k;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,py,1.2+2.2*k,0,Math.PI*2);ctx.fill();ctx.restore();
  }
}

function drawMomentum(player,L,momentum,{ctx,worldToScreen}){
 if(L<15||player.dead)return;
 const s=momentum,w=72,h=6,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+15);
 const cap=L>=30?3000:1500,storm=s.storm>0,k=storm?s.storm/4000:s.charge/cap,col=storm?'#ffad52':s.overdrive?'#ffcf65':'#80b9fa';
 ctx.save();ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*Math.min(1,k),h);
 if(L>=30&&!storm){ctx.fillStyle='#fff1cc';ctx.fillRect(x+w/2,y,1,h);}
 ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(storm?'LEAD STORM '+(s.storm/1000).toFixed(1)+'s':s.overdrive?'OVERDRIVE':'MOMENTUM',x+w/2,y-3);
 if(L>=30&&s.cooldown>0&&!storm){ctx.fillStyle='#d3b8a0';ctx.fillText('Storm '+Math.ceil(s.cooldown/1000)+'s',x+w/2,y+15);}ctx.restore();
}
