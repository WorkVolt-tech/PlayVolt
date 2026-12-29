import {TECH_HOLD,ULT_HOLD} from './masteryRules.js';
import {LIFT,SHOULDER,reachAt} from './heroCombatGeometry.js';
// What the charge bar shows. It is full only when releasing really does something: while the technique cools
// down the bar fills just as fast as the cooldown runs out, instead of standing full and doing nothing.
export function chargeBar(L,{hold=0,techCD=0,ultCD=0}){
  const canUlt=L>=30&&!(ultCD>0),ult=canUlt&&hold>=ULT_HOLD,ready=hold>=TECH_HOLD&&!(techCD>0);
  const k=canUlt?hold/ULT_HOLD:ready?1:hold/(hold+Math.max(TECH_HOLD-hold,techCD,1));
  return {canUlt,ult,ready,k:Math.max(0,Math.min(1,k))};
}
// Shared original charge and momentum indicators; render only.
export function drawMasteryCharge(player,t,L,fx,momentum,{ctx,worldToScreen}) {
  if(t==='machinegun'){drawMomentum(player,L,momentum,{ctx,worldToScreen});return;}if(!t||fx.hold<80)return;
  if(L<15)return;
  const {canUlt,ult,ready,k}=chargeBar(L,fx);
  const col=ult?'#ffd27a':ready?'#a8f0ff':'#5a72e0';
  const w=44,h=5,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+5);
  ctx.save();
  ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);
  ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);
  ctx.fillStyle=col;ctx.fillRect(x,y,w*k,h);
  if(canUlt){const mark=Math.round(x+w*TECH_HOLD/ULT_HOLD);ctx.fillStyle='#f0e4d0';ctx.fillRect(mark,y,1,h);}
  ctx.strokeStyle=ult||ready?'#ffffff':'#8c8099';ctx.lineWidth=1;ctx.strokeRect(x-.5,y-.5,w+1,h+1);
  ctx.restore();
  if(t==='whip'&&!player.dead){
   const px=worldToScreen(player.x)+player.dir*8,py=player.y-2,phase=fx.hold*.018,R=7+12*k;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=col;ctx.globalAlpha=.3+.5*k;ctx.lineWidth=1+1.7*k;
   for(let i=0;i<3;i++){const a=phase+i*Math.PI*2/3;ctx.beginPath();ctx.ellipse(px,py,R+i*2,R*.7+i,0,a,a+1.25);ctx.stroke();}
   ctx.globalAlpha=.8*k;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,py,1.2+2.2*k,0,Math.PI*2);ctx.fill();ctx.restore();
  }
}

function drawMomentum(player,L,momentum,{ctx,worldToScreen}){
 if(L<15||player.dead)return;
 drawMachineHeat(player,momentum,{ctx,worldToScreen});
 const s=momentum,w=72,h=6,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+15);
 const cap=L>=30?3000:1500,storm=s.storm>0,k=storm?s.storm/4000:s.charge/cap,col=storm?'#ff5a3a':s.overdrive?'#ff9a3a':'#80b9fa';
 ctx.save();ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*Math.min(1,k),h);
 if(L>=30&&!storm){ctx.fillStyle='#fff1cc';ctx.fillRect(x+w/2,y,1,h);}
 ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(storm?'LEAD STORM ×2 DAMAGE '+(s.storm/1000).toFixed(1)+'s':s.overdrive?'OVERDRIVE +50% FIRE RATE':'MOMENTUM',x+w/2,y-3);
 if(L>=30&&s.cooldown>0&&!storm){ctx.fillStyle='#d3b8a0';ctx.fillText('Storm '+Math.ceil(s.cooldown/1000)+'s',x+w/2,y+15);}ctx.restore();
}

// What Overdrive and Lead Storm look like on the machine gun: the barrel heats up, the muzzle flare grows and
// brass flies; Lead Storm adds a red blaze around the shooter. Worked out from the clock, so peers see the same.
function drawMachineHeat(p,m,{ctx,worldToScreen}){
 const storm=m.storm>0;if(!storm&&!m.overdrive)return;
 const now=performance.now(),x=worldToScreen(p.x),dir=p.dir===-1?-1:1,d=p.atk?.def,foot=p.y+(p.h||36)/2;
 ctx.save();ctx.lineCap='round';
 if(storm){
  const pulse=.5+.5*Math.sin(now*.012);
  ctx.globalCompositeOperation='lighter';
  ctx.fillStyle='#ff4a22';ctx.globalAlpha=.035;for(let r=44;r>8;r-=5){ctx.beginPath();ctx.arc(x,p.y,r,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#ff6a3a';ctx.lineWidth=1.6;ctx.globalAlpha=.45+.3*pulse;ctx.beginPath();ctx.ellipse(x,foot,24+4*pulse,5,0,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<9;i++){const k=(now*.0011+i*.37)%1,sx=x+Math.sin(i*2.4)*20+Math.sin(now*.004+i)*2;ctx.globalAlpha=(1-k)*.8;ctx.fillStyle=i%3?'#ff7a3a':'#ffd27a';ctx.beginPath();ctx.arc(sx,foot-k*50,1.7*(1-k*.6),0,Math.PI*2);ctx.fill();}
 }
 if(d?.shot&&Number.isFinite(d.aim)&&Number.isFinite(d.blade)){
  const c=Math.cos(d.aim),s=Math.sin(d.aim),R=reachAt(d.aim);
  ctx.translate(x,p.y+(p.crouchAmt||0)*11.5-LIFT);ctx.scale(dir,1);ctx.translate(SHOULDER.x+c*R,SHOULDER.y+s*R);ctx.rotate(d.aim);
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='butt';ctx.strokeStyle=storm?'#ffb060':'#ff6a1e';ctx.lineWidth=storm?3.2:2.4;   // hotter towards the muzzle
  for(let i=0;i<8;i++){ctx.globalAlpha=(i+1)/8*.9;ctx.beginPath();ctx.moveTo(9+i*2,-.3);ctx.lineTo(11+i*2,-.3);ctx.stroke();}
  const live=p.atk.t>=d.a0-10&&p.atk.t<=d.a1+15;
  if(live){                                                     // star-shaped muzzle flare
   const L=storm?26:17,W=storm?7:4.5,j=.85+.15*Math.sin(now*.09);
   ctx.globalAlpha=.9;ctx.fillStyle=storm?'#ff6a2a':'#ff9a3a';ctx.beginPath();ctx.moveTo(25,-1.6);ctx.lineTo(29,-W*j);ctx.lineTo(30,-1.8);ctx.lineTo(27+L*j,0);ctx.lineTo(30,1.8);ctx.lineTo(29,W*j);ctx.lineTo(25,1.6);ctx.closePath();ctx.fill();
   ctx.fillStyle='#fff2c8';ctx.beginPath();ctx.moveTo(25,-1);ctx.lineTo(27+L*.55*j,0);ctx.lineTo(25,1);ctx.closePath();ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';ctx.rotate(-d.aim);
  for(let i=0,n=storm?5:3;i<n;i++){                             // spent brass, thrown up and back
   const k=(now/420+i/n)%1,cx=4-k*(16+i%2*5),cy=-4-k*22+k*k*46;
   ctx.save();ctx.globalAlpha=1-k*k;ctx.translate(cx,cy);ctx.rotate(k*11+i);ctx.fillStyle='#5a3a10';ctx.fillRect(-2,-1.1,4,2.2);ctx.fillStyle='#ffcf5a';ctx.fillRect(-1.6,-.7,3.2,1.4);ctx.restore();
  }
 }
 ctx.restore();
}
