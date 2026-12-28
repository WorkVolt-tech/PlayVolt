// Held electricity is a short spark travelling along the weapon itself.
// Keep the larger branching lightningArc for attack releases and impacts.
const clamp01=v=>Math.max(0,Math.min(1,v));
export function travellingSpark(path,t,scale=1,seed=0){
 // Arc-length sampling keeps the pulse moving evenly on a curved whip or bow.
 const samples=24,points=[],dist=[0];
 for(let i=0;i<=samples;i++){const p=path(i/samples);points.push(p);if(i)dist.push(dist[i-1]+Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]));}
 const length=dist[samples];if(length<.5)return null;
 const travel=Math.max(230,Math.min(700,length*10)),period=travel+310;
 const cycle=Math.floor((t+seed*173)/period),age=((t+seed*173)%period+period)%period;
 if(age>=travel)return null;
 const phase=age/travel,head=phase*length,span=Math.min(length*.38,8*scale),tail=Math.max(0,head-span);
 if(head-tail<.3)return null;
 const at=d=>{d=Math.max(0,Math.min(length,d));let i=1;while(i<samples&&dist[i]<d)i++;const f=(d-dist[i-1])/Math.max(.0001,dist[i]-dist[i-1]);return [points[i-1][0]+(points[i][0]-points[i-1][0])*f,points[i-1][1]+(points[i][1]-points[i-1][1])*f];};
 const n=5,pts=[];
 for(let i=0;i<=n;i++){const d=tail+(head-tail)*i/n,p=at(d),a=at(d-.8),b=at(d+.8),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.max(.001,Math.hypot(dx,dy)),j=i===0||i===n?0:(i%2?1:-1)*(1.1+.35*Math.sin(cycle*2.3+i+seed))*scale;pts.push([p[0]-dy/l*j,p[1]+dx/l*j]);}
 const alpha=Math.min(1,phase*12,(1-phase)*8);
 return {points:pts,alpha,phase,length,head,tail};
}
export function drawTravellingSpark(c,path,t,scale=1,seed=0,col='#ffe04a'){
 const spark=travellingSpark(path,t,scale,seed);if(!spark)return;
 const pts=spark.points,trace=()=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 c.save();c.globalCompositeOperation=c.clay?'lighter':'source-over';c.lineCap='butt';c.lineJoin='miter';
 c.strokeStyle=col;c.globalAlpha=spark.alpha*.23;c.lineWidth=2.6*scale;trace();
 c.globalAlpha=spark.alpha*.94;c.lineWidth=1.25*scale;trace();
 c.strokeStyle='#fffbd5';c.globalAlpha=spark.alpha*.75;c.lineWidth=.5*scale;trace();
 // Tiny detached-looking glint at the moving front, not a stationary aura.
 const [x,y]=pts[pts.length-1];c.fillStyle=col;c.globalAlpha=spark.alpha*.85;c.fillRect(x-.55*scale,y-.55*scale,1.1*scale,1.1*scale);
 c.restore();
}

// Angular, branching electric arcs. No filled flame silhouettes, no random
// frame-to-frame flicker; redraw the jagged path at a controlled cadence.
export function lightningArc(c,x,y,tx,ty,t=0,seed=0,scale=1,alpha=1,col='#e5b93c'){
 const dx=tx-x,dy=ty-y,L=Math.hypot(dx,dy);if(L<.05)return;
 const nx=-dy/L,ny=dx/L,n=Math.max(3,Math.min(12,Math.ceil(L/9))),tick=Math.floor(t/65),pts=[[x,y]];
 for(let i=1;i<n;i++){const u=i/n,j=(Math.sin(tick*2.13+seed*3.7+i*7.81)*.65+(i%2?1:-1)*.7)*Math.min(L*.18,6*scale);pts.push([x+dx*u+nx*j,y+dy*u+ny*j]);}pts.push([tx,ty]);
 const trace=p=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 c.save();c.globalCompositeOperation=c.clay?'lighter':'source-over';c.lineCap='butt';c.lineJoin='miter';c.globalAlpha=alpha*.32;c.strokeStyle=col;c.lineWidth=4*scale;trace(pts);
 c.globalAlpha=alpha*.95;c.lineWidth=1.65*scale;c.strokeStyle=col;trace(pts);
 c.globalAlpha=alpha*.8;c.lineWidth=.65*scale;c.strokeStyle='#fffbd5';trace(pts);
 c.globalAlpha=alpha*.9;c.strokeStyle=col;c.lineWidth=1.1*scale;
 for(let i=1;i<n;i+=3){const [bx,by]=pts[i],side=i%2?1:-1,r=Math.min(13*scale,L*.32);trace([[bx,by],[bx+nx*r*.5*side+dx/L*r*.2,by+ny*r*.5*side+dy/L*r*.2],[bx+nx*r*.35*side+dx/L*r*.65,by+ny*r*.35*side+dy/L*r*.65],[bx+nx*r*side+dx/L*r*.9,by+ny*r*side+dy/L*r*.9]]);}
 c.restore();
}

// One small element particle (flame, frost sparkle, arc, drip, glint, smoke, soul wisp), drawn in whatever space

// the caller is in. Used on the held weapon (hero.js weaponExtras) and on projectiles (ranged.js drawShots).
// ph: 0→1 life phase of this particle · i: its index · t: time in ms · (px, py): a unit vector across the weapon

// a: overall strength, so the held weapon keeps its own shape under the effect
export function elemBit(ctx, fx, col, x, y, ph, i, t, px = 0, py = 1, sc = 1, a = 1) {
  if (fx === 'fire') { ctx.fillStyle = col[0]; ctx.globalAlpha = (1 - ph) * a; ctx.beginPath(); ctx.moveTo(x - 2.2 * sc, y); ctx.lineTo(x, y - (4 + ph * 7) * sc); ctx.lineTo(x + 2.2 * sc, y); ctx.fill(); }
  else if (fx === 'ice') { ctx.strokeStyle = col[1]; ctx.globalAlpha = (.5 + .5 * Math.sin(t * .006 + i * 2)) * a; ctx.lineWidth = 1; const r = 2.6 * sc; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); }
  else if(fx==='lightning'){const side=i%2?1:-1;lightningArc(ctx,x-px*4*sc,y-py*4*sc,x+(px*11*side-py*7)*sc,y+(py*11*side+px*7)*sc,t,i,sc,.92*a,col[0]);}
  else if (fx === 'poison' || fx === 'blood') { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation=ctx.clay?'lighter':'source-over'; ctx.fillStyle = fx === 'blood' ? '#d01020' : col[0]; ctx.globalAlpha = (1 - ph) * a; ctx.beginPath(); ctx.arc(x, y + ph * 9 * sc, 1.5 * sc, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = op; }
  else if (fx === 'holy') { ctx.fillStyle = col[1]; ctx.globalAlpha = (.5 + .5 * Math.sin(t * .005 + i)) * a; ctx.beginPath(); ctx.arc(x, y, 2 * sc, 0, Math.PI * 2); ctx.fill(); }
  else if (fx === 'dark') { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation=ctx.clay?'lighter':'source-over'; ctx.fillStyle = ctx.clay ? col[0] : 'rgba(40,0,70,.5)'; ctx.globalAlpha = (1 - ph) * a; ctx.beginPath(); ctx.arc(x, y - ph * 6 * sc, (2 + ph * 2) * sc, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = op; }
  else { ctx.fillStyle = col[0]; ctx.globalAlpha = (1 - ph) * .9 * a; ctx.beginPath(); ctx.arc(x + Math.sin(t * .004 + i) * 2, y - ph * 8 * sc, 1.6 * sc, 0, Math.PI * 2); ctx.fill(); }   // soul wisps
}
