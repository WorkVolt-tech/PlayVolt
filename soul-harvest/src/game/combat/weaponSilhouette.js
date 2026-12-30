// Shared portrait/held silhouette, along positive x from the guard.
// No state, damage, or canvas globals.
export function traceBlade(g,L,W,{curve=0,tip=10}={}){
 g.beginPath();g.moveTo(0,-W);g.quadraticCurveTo(L*.5,-W-curve,L-tip,-W*.8);g.lineTo(L,0);g.lineTo(L-tip,W*.8);g.quadraticCurveTo(L*.5,W-curve*.3,0,W);g.closePath();
}
export function traceSpear(g,L,W){
 g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.42,-W*1.6,L,0);g.quadraticCurveTo(L*.42,W*1.6,0,0);g.closePath();
}
export function traceScythe(g,L,W){
 g.beginPath();g.moveTo(0,-W*.07);g.quadraticCurveTo(-L*.22,W*.73,-L,W);g.quadraticCurveTo(-L*.39,W*.53,-L*.11,W*.13);g.closePath();
}
export function drawWhipGrip(g,guard,blade,{tip=true}={}){
 g.save();
 // Leather-wrapped cylindrical grip, brass/metal collar and visible spear-tip.
 g.fillStyle='#3a2416';g.fillRect(-5,-1.65,8,3.3);
 g.strokeStyle='#1a0e08';g.lineWidth=.45;
 for(let x=-4.5;x<2.6;x+=1.7){g.beginPath();g.moveTo(x,-1.5);g.lineTo(x+1,1.5);g.stroke();}
 g.fillStyle=guard;g.fillRect(-6,-2.05,1.8,4.1);g.fillRect(2.4,-2.2,2.1,4.4);
 g.fillStyle='rgba(255,255,255,.55)';g.fillRect(2.7,-1.7,1.5,.65);
 if(tip)drawWhipTip(g,blade,4.4,0,0,3.5);
 g.restore();
}
export function drawWhipTip(g,col,x,y,a,L=3.5){
 g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;
 g.beginPath();g.moveTo(0,-1.25);g.lineTo(L,0);g.lineTo(0,1.25);g.closePath();g.fill();
 g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=.5;g.beginPath();g.moveTo(.2,-.85);g.lineTo(L,0);g.stroke();g.restore();
}
