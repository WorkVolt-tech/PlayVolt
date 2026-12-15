const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const color=c=>typeof c==='string'&&/^#[0-9a-f]{3,8}$/i.test(c)?c:'#bdaaff';
export function drawConfirmedArt(c,o,toScreen=x=>x){
 if(!(o.ms>0)||!Number.isFinite(o.t))return;
 const k=clamp(o.t/o.ms,0,1),x=toScreen(o.x),y=o.y;
 c.save();try{
 c.globalAlpha=1-k;c.strokeStyle=c.fillStyle=color(o.col);c.globalCompositeOperation='lighter';
 c.beginPath();
 switch(o.kind){
 case 'slash':c.lineWidth=o.w*(1-k*.5);c.arc(x,y,o.R,o.dir>0?o.a0:Math.PI-o.a1,o.dir>0?o.a1:Math.PI-o.a0);c.stroke();break;
 case 'thrust':{const e=o.len*Math.min(1,k*3);c.lineWidth=4;c.moveTo(x,y);c.lineTo(x+o.dir*e,y);c.stroke();c.beginPath();c.moveTo(x+o.dir*(e+10),y);c.lineTo(x+o.dir*e,y-5);c.lineTo(x+o.dir*e,y+5);c.fill();break;}
 case 'ring':{const r=8+k*o.R;c.lineWidth=5*(1-k)+1;c.ellipse(x,y,r,r*o.flat,0,0,Math.PI*2);c.stroke();break;}
 case 'tracer':c.lineWidth=2;c.moveTo(toScreen(o.x0),o.y0);c.lineTo(toScreen(o.x1),o.y1);c.stroke();break;
 case 'whip':c.lineWidth=3;c.moveTo(x,y-8);c.quadraticCurveTo(x+o.dir*110,y-60*(1-k),x+o.dir*225,y-4);c.stroke();break;
 case 'pinwheel':{const a=k*Math.PI*2;c.globalAlpha=1-k*.7;c.lineWidth=4;c.moveTo(x-Math.cos(a)*90,y-Math.sin(a)*30);c.lineTo(x+Math.cos(a)*90,y+Math.sin(a)*30);c.stroke();break;}
 case 'nova':c.arc(x,y,Math.max(1,40*(1-k)),0,Math.PI*2);c.fill();break;
 }
 }finally{c.restore();}
}
