// Original creature weapon glyphs, pure client rendering.
export function drawCreatureWeaponGlyph(ctx,worldToScreen,kind,x,y,col,t,scale=1,angle=0){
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
