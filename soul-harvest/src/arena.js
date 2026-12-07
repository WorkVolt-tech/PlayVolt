import Phaser from 'phaser';
import sources from './sources.json';
import entries from './entries.json';
import armor from './armor.json';
export function startArena(){
const V=(x,y)=>({x,y}), add=(a,b)=>V(a.x+b.x,a.y+b.y), sub=(a,b)=>V(a.x-b.x,a.y-b.y), mul=(a,s)=>V(a.x*s,a.y*s), len=a=>Math.hypot(a.x,a.y), rot=(a,t)=>V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t)), polar=(r,t)=>V(r*Math.cos(t),r*Math.sin(t)), angle=a=>Math.atan2(a.y,a.x), vec=a=>V(...a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
function solveIK(a,target,l1,l2,bend=1){let d=sub(target,a),r=Math.max(.001,len(d)),reach=clamp(r,Math.abs(l1-l2)+.01,l1+l2-.01),theta=angle(d),alpha=Math.acos(clamp((l1*l1+reach*reach-l2*l2)/(2*l1*reach),-1,1));return [add(a,polar(l1,theta+bend*alpha)),add(a,polar(reach,theta))]}
// Match a planted foot's local backward velocity to the actor's forward travel.
// Right foot contacts at phase 0; swing (lifted foot) travels forward in the second half.
const runCycles={sword:{period:480,speed:230},scythe:{period:500,speed:205},dual:{period:440,speed:255}};
function runningFoot(weapon,u,near){
 const {period,speed}=runCycles[weapon],stride=speed*(period/1000)/(2*.72),p=((u+(near?0:.5))%1+1)%1;
 if(p<.5)return V(stride*(.5-2*p),0);
 const t=(p-.5)*2,e=t*t*(3-2*t);return V(stride*(e-.5),Math.sin(Math.PI*t)*23);
}
// Shape-preserving cubic interpolation for fluid, non-overshooting attack poses.
function swingSample(keys,u){
 let i=keys.findIndex((k,j)=>j>0&&u<=k[0]);if(i<1)i=keys.length-1;
 const a=keys[i-1],b=keys[i],h=b[0]-a[0],t=clamp((u-a[0])/h,0,1);
 function slope(j,k){return (keys[k+1][j]-keys[k][j])/(keys[k+1][0]-keys[k][0]);}
 function tangent(j,k){if(k===0||k===keys.length-1)return 0;const p=slope(j,k-1),q=slope(j,k);return p*q<=0?0:2*p*q/(p+q);}
 return a.map((v,j)=>j===0?u:(2*t*t*t-3*t*t+1)*v+(t*t*t-2*t*t+t)*h*tangent(j,i-1)+(-2*t*t*t+3*t*t)*b[j]+(t*t*t-t*t)*h*tangent(j,i));
}
// Original full-body pose study, informed by publicly displayed Dead Cells attack examples.
// No third-party game art is included. Coordinates are Soul Harvest's local rig units.
// t, pelvis xy, neck xy, planted ankle x pair, near/far knee xy, weapon hand xy,
// weapon elbow xy, weapon aim, free hand xy, free elbow xy.
// A fresh, short pose-to-pose attack rig. Angles are unwrapped degrees;
// blade orientation is physically coupled to the forearm (roughly perpendicular).
const slashClips={"sword":{"attack1":[[0,0,-94,0.06,22,-22,105,20,-70],[0.1,-8,-88,-0.23,22,-28,155,-80,-170],[0.24,-13,-83,-0.36,23,-30,205,-105,-195],[0.3,-8,-83,-0.27,24,-30,258,-35,-125],[0.37,6,-79,0.16,38,-30,322,33,-57],[0.43,20,-76,0.4,50,-30,374,70,-20],[0.5,26,-70,0.51,56,-30,408,123,33],[0.57,28,-69,0.53,56,-30,435,169,79],[0.72,28,-69,0.53,56,-30,435,169,79],[0.84,13,-82,0.25,37,-26,468,100,10],[1,0,-94,0.06,22,-22,465,20,-70]],"attack2":[[0,0,-94,0.06,22,-22,105,20,-70],[0.12,-8,-86,-0.23,22,-28,140,145,65],[0.25,-14,-80,-0.34,23,-30,153,215,125],[0.32,-8,-82,-0.22,25,-30,121,175,85],[0.4,8,-79,0.17,42,-30,56,102,12],[0.46,22,-75,0.42,54,-30,2,40,-50],[0.53,25,-72,0.48,56,-30,-36,-22,-112],[0.6,26,-74,0.44,56,-30,-78,-52,-142],[0.73,26,-74,0.44,56,-30,-78,-52,-142],[0.86,11,-85,0.2,36,-26,25,-30,-120],[1,0,-94,0.06,22,-22,105,20,-70]]},"scythe":{"attack1":[[0,0,-94,0.08,22,-23,105,30,-66],[0.11,-9,-88,-0.25,22,-29,155,-66,-155],[0.25,-16,-81,-0.38,24,-32,202,-101,-193],[0.32,-10,-81,-0.28,26,-32,249,-43,-137],[0.4,4,-80,0.14,41,-32,308,20,-72],[0.47,19,-76,0.38,51,-32,360,59,-33],[0.54,27,-70,0.5,58,-32,398,112,20],[0.61,29,-68,0.53,58,-32,429,161,69],[0.76,29,-68,0.53,58,-32,429,161,69],[0.88,12,-84,0.22,37,-26,458,96,4],[1,0,-94,0.08,22,-23,465,30,-66]],"attack2":[[0,0,-94,0.08,22,-23,105,30,-66],[0.12,-9,-88,-0.24,22,-29,144,145,55],[0.25,-16,-81,-0.37,24,-32,158,215,125],[0.33,-9,-82,-0.24,26,-32,122,174,84],[0.41,7,-79,0.15,42,-32,57,103,13],[0.48,22,-75,0.41,55,-32,4,42,-48],[0.55,27,-71,0.49,58,-32,-36,-19,-109],[0.62,29,-74,0.44,58,-32,-78,-53,-143],[0.76,29,-74,0.44,58,-32,-78,-53,-143],[0.88,12,-85,0.22,37,-26,24,-22,-112],[1,0,-94,0.08,22,-23,105,30,-66]]}};
// Sword v7: independently posed cross-body cut, with a projected blade and arm overlap.
// The sword travels through the depth plane rather than spinning in the screen plane.
const swordCuts={"attack1":[[0,0,-94,0.06,0,22,-22,17,48,4,39,-58,1,-16,48],[0.1,-5,-92,-0.05,-8,22,-25,-12,49,-23,31,-133,0.85,21,36],[0.23,-12,-85,-0.2,-15,24,-30,-36,35,-35,23,-172,0.98,28,32],[0.29,-10,-84,-0.16,-12,24,-30,-29,31,-34,17,-165,0.9,28,32],[0.35,-3,-84,0.05,-5,29,-30,-8,29,-23,16,-155,0.68,16,29],[0.4,10,-82,0.24,9,39,-30,27,14,4,4,-82,0.7,-17,28],[0.46,19,-77,0.4,16,48,-30,43,42,31,8,12,1.03,-30,36],[0.52,25,-76,0.45,12,51,-30,29,55,31,18,42,0.77,-25,48],[0.6,24,-76,0.43,4,51,-30,8,50,23,28,105,0.7,-10,48],[0.72,20,-80,0.32,-3,51,-27,0,50,16,32,125,0.68,-14,46],[0.84,12,-85,0.2,-4,35,-26,8,49,6,34,55,0.8,-14,48],[1,0,-94,0.06,0,22,-22,17,48,4,39,-58,1,-16,48]],"attack2":[[0,0,-94,0.06,0,22,-22,17,48,4,39,-58,1,-16,48],[0.12,-5,-90,-0.1,-7,22,-26,4,51,10,32,118,0.68,-5,35],[0.25,-11,-83,-0.22,-15,24,-30,-30,52,-22,28,158,0.88,25,30],[0.32,-8,-84,-0.12,-10,27,-30,-19,49,-27,27,137,0.73,18,28],[0.4,6,-84,0.16,8,39,-30,22,45,8,55,77,0.68,-13,30],[0.46,18,-78,0.37,15,49,-30,41,18,23,48,-9,1.03,-25,42],[0.53,24,-77,0.44,9,51,-30,21,4,31,39,-57,0.86,-26,50],[0.61,24,-77,0.41,1,51,-30,1,9,23,27,-125,0.7,-12,48],[0.73,19,-81,0.3,-4,51,-27,-3,17,13,26,-140,0.72,-14,46],[0.86,11,-87,0.18,0,33,-25,9,35,4,32,-105,0.88,-15,48],[1,0,-94,0.06,0,22,-22,17,48,4,39,-58,1,-16,48]]};
function crossBodySwordPose(rig,gender,move,elapsed,duration,facing){
 const rows=swordCuts[move];if(!rows)return null;
 const u=clamp(elapsed/duration,0,1),v=swingSample(rows,u);
 const [,x,y,lean,yaw,front,back,gx,gy,ex,ey,aim,project,fx,fy]=v,rad=Math.PI/180;
 const root=V(x,y),neck=add(root,rot(V(0,-62),lean)),hips=add(root,V(0,3));
 const near=add(neck,V(5+yaw,17)),far=add(neck,V(-12-yaw*.6,18));
 const grip=add(neck,V(gx,gy)),elbow=add(neck,V(ex,ey)),d=sub(grip,elbow),wrist=sub(grip,mul(d,Math.min(7,len(d)*.33)/Math.max(1,len(d))));
 const freeGrip=add(neck,V(fx,fy)),off=swingArm(far,freeGrip,-1);
 const arms={right:{shoulder:near,elbow,wrist,grip,gripAim:aim*rad},left:off},legs={};
 const lift=u>.25&&u<.49?Math.sin(Math.PI*(u-.25)/.24)*9:u>.73&&u<.97?Math.sin(Math.PI*(u-.73)/.24)*6:0;
 for(const side of ['right','left']){const n=side==='right',hip=add(hips,V(n?8:-8,0)),ankle=V(n?front:back,-17-(n?lift:0));const [knee,foot]=solveIK(hip,ankle,46,40,-1);legs[side]={hip,knee,ankle:foot};}
 // The head counter-rotates and the scarf trails the shoulders, so the torso isn't a rigid block.
 const lag=swingSample(rows,clamp(u-.075,0,1));
 return {gender,root,neck,hips,lean,twist:yaw,headTilt:lag[3]*.17-lean*.06,scarfTilt:lag[3]*.45+(lag[1]-x)*.024,arms,legs,weapons:[{key:'sword',grip,rotation:aim*rad-rig.weaponMetadata.sword.nativeAimAngleDeg*rad,scale:.83*project,widthScale:.83}],facing:facing===-1?-1:1,motion:move,time:elapsed/1000,attackBehind:false};
}
function referencePose(rig,weapon,gender,move,elapsed,duration,facing){
 const rows=slashClips[weapon]?.[move];if(!rows)return null;
 const t=clamp(elapsed,0,duration),u=t/duration;
 let i=rows.findIndex((r,j)=>j>0&&u<=r[0]);if(i<1)i=rows.length-1;
 const a=rows[i-1],b=rows[i],f=clamp((u-a[0])/(b[0]-a[0]),0,1),v=a.map((x,j)=>mix(x,b[j],f));
 const [,x,y,lean,front,back,ua,fa,ba]=v,rad=Math.PI/180;
 const root=V(x,y),neck=add(root,rot(V(0,-62),lean)),hips=add(root,V(0,3));
 const arms={},legs={},near=add(neck,rot(V(8,16),lean)),far=add(neck,rot(V(-10,17),lean));
 const scale=weapon==='sword'?.83:1.02,bladeAim=ba*rad,rotation=bladeAim-rig.weaponMetadata[weapon].nativeAimAngleDeg*rad;
 const elbow=add(near,polar(29,ua*rad)),wrist=add(elbow,polar(28,fa*rad));let grip=add(wrist,polar(6,fa*rad));
 if(weapon==='scythe'){
  // The second fist is on the LOWER shaft, 39 pixels apart, not beside the blade hand.
  const m=rig.sprites.scythe.anchors,delta=rot(mul(sub(V(34,151),vec(m.primary)),scale),rotation);
  const cap=(a,b,max)=>{const d=sub(b,a),l=len(d);return l>max?add(a,mul(d,max/l)):b;};
  for(let j=0;j<18;j++){grip=cap(near,grip,55);grip=sub(cap(far,add(grip,delta),55),delta);}
  const right=swingArm(near,grip,Math.sin((fa-ua)*rad)>=0?-1:1),left=swingArm(far,add(grip,delta),-1);
  arms.right={...right,gripAim:bladeAim};arms.left={...left,gripAim:bladeAim};
 }else{
  arms.right={shoulder:near,elbow,wrist,grip,gripAim:bladeAim};
  const freeElbow=add(far,polar(29,(105+lean*50)*rad)),freeWrist=add(freeElbow,polar(27,(150+lean*30)*rad));
  arms.left={shoulder:far,elbow:freeElbow,wrist:freeWrist,grip:add(freeWrist,polar(6,(150+lean*30)*rad))};
 }
 for(const side of ['right','left']){const nearSide=side==='right',hip=add(hips,V(nearSide?8:-8,0)),ankle=V(nearSide?front:back,-17);const [knee,foot]=solveIK(hip,ankle,46,40,-1);legs[side]={hip,knee,ankle:foot};}
 return {gender,root,neck,hips,lean,twist:clamp(lean*35,-15,18),legs,arms,weapons:[{key:weapon,grip,rotation,scale}],facing:facing===-1?-1:1,motion:move,time:t/1000,attackBehind:grip.x<neck.x-6};
}
function swingArm(shoulder,grip,bend){
 let target=grip,elbow,wrist;
 for(let i=0;i<5;i++){[elbow,wrist]=solveIK(shoulder,target,30,31,bend);const d=sub(grip,elbow),l=Math.max(.001,len(d));target=sub(grip,mul(d,8/l));}
 [elbow,wrist]=solveIK(shoulder,target,30,31,bend);return {shoulder,elbow,wrist,grip};
}
// Right-facing local coordinates. Far limb = left, near limb = right. Flip the whole rig for left-facing.
function pose(rig,{gender='male',weapon='sword',motion='idle',time=0,facing=1}={}){
 const g=rig.profiles[gender],run=motion==='run',swing=motion==='swing',jump=motion==='jump',guard=motion==='guard',c=time*2*Math.PI/(run?runCycles[weapon].period/1000:.72),ph=(time%0.85)/0.85;
 const k=swing?Math.sin(ph*Math.PI):0, jumpH=jump?Math.sin(Math.PI*(time%1.1)/1.1)*72:0;
 const bob=run?-3+Math.abs(Math.sin(c))*4:Math.sin(time*5)*1.2;
 const root=V(swing?8*k:0,-94-bob-jumpH+(guard?4:0)); const lean=run?.34:swing?.12+.18*k:guard?-.08:.06;
 const neck=add(root,rot(V(0,-64),lean));const hips=add(root,V(0,3));
 let grip=add(neck,weapon==='sword'?V(17,48):V(43,44)),aim=weapon==='sword'?-1.02:-.42;
 if(weapon==='scythe'){grip=add(neck,V(33,43));aim=-1.05}if(weapon==='dual'){grip=add(neck,V(43,41));aim=-.45}
 if(run){grip=add(neck,V(5+Math.sin(c)*7,49));aim=-2.65+Math.sin(c)*.13}
 if(jump){grip=add(neck,V(43,28));aim=-.9}
 if(guard){grip=add(neck,V(32,32));aim=-1.35}
 if(swing){const keys=[[0,34,45,-.42],[.22,0,23,-2.65],[.48,59,20,-.25],[.68,50,48,1.15],[1,43,44,-.42]];let i=keys.findIndex((v,i)=>i>0&&ph<=v[0]);if(i<1)i=keys.length-1;let a=keys[i-1],b=keys[i],t=(ph-a[0])/(b[0]-a[0]);grip=add(neck,V(mix(a[1],b[1],t),mix(a[2],b[2],t)));aim=mix(a[3],b[3],t)}
 let arms={},legs={},weapons=[];const sh=side=>add(neck,rot(V(side==='right'?3:-11,17+(side==='right'?2:-1)),lean));
 // Keep target within arm reach, allowing a stable hand/weapon anchor without stretching.
 const reachable=(a,b,max)=>{let d=sub(b,a);return len(d)>max?add(a,mul(d,max/len(d))):b};
 grip=reachable(sh('right'),grip,62);let other=add(neck,V(-17,51));
 const wm=(key,grip,dir,scale)=>({key,grip,rotation:dir-rig.weaponMetadata[key].nativeAimAngleDeg*Math.PI/180,scale});
 let main=wm(weapon==='dual'?'dual_blade_right':weapon,grip,aim,weapon==='scythe'?1.02:weapon==='sword'?.83:.64);
 if(weapon==='scythe'){let md=rig.sprites.scythe.anchors,delta=rot(mul(sub(vec(md.secondary),vec(md.primary)),main.scale),main.rotation); // constrain both grips together if the far arm would overextend
  for(let i=0;i<4;i++){other=add(grip,delta);let corrected=reachable(sh('left'),other,61);grip=reachable(sh('right'),add(grip,sub(corrected,other)),62)}main.grip=grip;other=add(grip,delta)}
 if(weapon==='dual'){other=reachable(sh('left'),add(neck,V(-22+(run?Math.sin(c)*-13:0),42)),61);weapons.push(wm('dual_blade_left',other,2.45-(swing?k*.7:0),.58))}
 weapons.push(main);
 for(let side of ['left','right']){let near=side==='right',sign=near?1:-1;let shoulder=sh(side),hip=add(hips,V(sign*7,near?1:-2));let a=near?grip:other;
  // Hand axis follows forearm; solve toward wrist, then draw hand to exact grip.
  let wristTarget=add(a,V(-7,4));let [elbow,wrist]=solveIK(shoulder,wristTarget,30,31,near?1:-1);arms[side]={shoulder,elbow,wrist,grip:a};
  let fx=sign*22,fy=-17-jumpH;if(run){const foot=runningFoot(weapon,time*1000/runCycles[weapon].period,near);fx=foot.x;fy=-17-foot.y}if(jump){fx=sign*20+10;fy=-17-jumpH-15-(near?9:0)}if(swing)fx+=near?10*k:-5*k;
  let [knee,ankle]=solveIK(hip,V(fx,fy),46,40,-1);legs[side]={hip,knee,ankle};
 }
 return {gender,root,neck,hips,lean,legs,arms,weapons,facing:facing===-1?-1:1,motion,time};
}
function render(ctx,rig,imgs,p,{debug=false}={}){
 const draw=(key,anchor,at,sx,sy=sx,r=0)=>{let m=rig.sprites[key],im=imgs[key];if(!im||!m)return;let a=m.anchors[anchor];ctx.save();ctx.translate(at.x,at.y);ctx.rotate(r);ctx.scale(sx,sy);ctx.drawImage(im,-a[0],-a[1]);ctx.restore()};
 const segment=(key,a,b,thin=1)=>{let m=rig.sprites[key],from=vec(m.anchors.a),to=vec(m.anchors.b),d=sub(b,a),src=sub(to,from),scale=len(d)/len(src);ctx.save();ctx.translate(a.x,a.y);ctx.rotate(angle(d));ctx.scale(scale,scale*thin);ctx.rotate(-angle(src));ctx.drawImage(imgs[key],-from.x,-from.y);ctx.restore()};
 const leg=(s)=>{let l=p.legs[s];segment('thigh_'+s,l.hip,l.knee,.73);segment('shin_'+s,l.knee,l.ankle,.75);draw('boot_right','ankle',l.ankle,.52,.54)};
 const arm=(s)=>{let a=p.arms[s];segment('upper_arm_'+s,a.shoulder,a.elbow,.65);segment('forearm_'+s,a.elbow,a.wrist,.68)};const hand=s=>{let a=p.arms[s];
 if(a.gripAim===undefined){segment('glove_'+s,a.wrist,a.grip,.85);return;}
 // Original closed-fist overlay. Fixed size and rotated around palm center, not stretched to the blade.
 const fore=angle(sub(a.wrist,a.elbow)),g=a.grip;ctx.save();ctx.translate(g.x,g.y);
 ctx.rotate(a.gripAim);ctx.lineJoin='round';ctx.lineWidth=1.25;
 const src=imgs['glove_'+s],m=rig.sprites['glove_'+s];
 // Retain the selected glove's color on the cuff. Closed fingers cover the shaft.
 if(src&&m){const from=vec(m.anchors.a),to=vec(m.anchors.b),axis=angle(sub(to,from));
 ctx.save();ctx.translate(-Math.cos(fore-a.gripAim)*5,-Math.sin(fore-a.gripAim)*5);ctx.rotate(fore-a.gripAim-axis);ctx.scale(.29,.29);ctx.drawImage(src,-to.x,-to.y);ctx.restore();}
 ctx.fillStyle='#392a27';ctx.strokeStyle='#1a171b';ctx.beginPath();ctx.roundRect(-6,-7,12,14,4);ctx.fill();ctx.stroke();
 ctx.fillStyle='#786050';ctx.beginPath();ctx.roundRect(-3.6,-6,8.4,11.6,2.5);ctx.fill();
 ctx.strokeStyle='#382c2b';ctx.lineWidth=.85;for(const y of [-2.8,0.2,3.1]){ctx.beginPath();ctx.moveTo(-2.5,y);ctx.lineTo(4,y);ctx.stroke();}
 ctx.fillStyle='#ac8a70';ctx.beginPath();ctx.roundRect(-5,-6,4.8,8,2);ctx.fill();ctx.strokeStyle='#3b2d29';ctx.stroke();ctx.restore();
 };const weapon=w=>draw(w.key,'primary',w.grip,w.widthScale||w.scale,w.scale,w.rotation);
 ctx.save();ctx.scale(p.facing,1);let g=rig.profiles[p.gender];ctx.save();ctx.globalAlpha=.82;leg('left');arm('left');if(p.weapons.length===2)weapon(p.weapons[0]);if(p.weapons[0].key!=='scythe')hand('left');ctx.restore();if(p.attackBehind){arm('right');weapon(p.weapons.at(-1));hand('right');if(p.weapons[0].key==='scythe')hand('left');}leg('right');draw('pelvis','waist',add(p.root,V(0,-7)),.39,.58,p.lean);draw('chest','neck',p.neck,(p.gender==='female'?.43:.48)*(1+Math.abs(p.twist||0)*.014),.73,p.lean);draw('scarf','neck',add(p.neck,V(-4,4)),.31,.42,p.lean+(p.scarfTilt||0));draw(g.head,'neck',add(p.neck,V(0,3)),g.headScale,g.headScale,p.headTilt??p.lean*.25);if(!p.attackBehind){arm('right');weapon(p.weapons.at(-1));hand('right');if(p.weapons[0].key==='scythe')hand('left');}
 if(debug){ctx.lineWidth=1.2;ctx.strokeStyle='#6fffe5';ctx.fillStyle='#6fffe5';let line=(...ps)=>{ctx.beginPath();ps.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.stroke();ps.forEach(v=>{ctx.beginPath();ctx.arc(v.x,v.y,2.3,0,Math.PI*2);ctx.fill()})};line(p.neck,p.root);for(let s of ['left','right']){let a=p.arms[s],l=p.legs[s];line(p.neck,a.shoulder,a.elbow,a.wrist,a.grip);line(p.root,l.hip,l.knee,l.ankle)}}ctx.restore();
}

const swordEngine=(()=>{const V=(x,y)=>({x,y}), add=(a,b)=>V(a.x+b.x,a.y+b.y), sub=(a,b)=>V(a.x-b.x,a.y-b.y), mul=(a,s)=>V(a.x*s,a.y*s), len=a=>Math.hypot(a.x,a.y), rot=(a,t)=>V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t)), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
// Key: normalized time, hips x, crouch (positive down), lean radians, sword hand x/y relative to neck, blade aim radians, near foot x, far foot x, near/far foot lift.
const N=[0,0,0,.06,17,48,-1.02,22,-22,0,0];
const K=(t,x,y,l,gx,gy,a,n,f,nl=0,fl=0)=>[t,x,y,l,gx,gy,a,n,f,nl,fl];
const end=[1,...N.slice(1)];
const moves={
 idle:{label:'Idle',duration:1000,loop:true}, run:{label:'Run',duration:480,loop:true}, jump:{label:'Jump',duration:1100,loop:false},
 fall:{label:'Fall',duration:400,loop:true,keys:[K(0,0,0,.12,35,27,-.95,19,-15,0,10),K(1,0,0,.12,35,27,-.95,19,-15,0,10)]},
 land:{label:'Landing',duration:220,keys:[N,K(.25,0,15,.22,39,47,-.22,27,-24),end]},
 dash:{label:'Dash',duration:320,keys:[N,K(.22,13,6,.42,5,53,2.7,25,-38),K(.65,29,5,.40,4,47,2.7,48,-2,6,15),end]},
 attack1:{label:'Combo 1 · Overhead cleave',duration:330,active:[100,188],chain:[190,300],damage:18,knockback:12,swing:true,arcade:true,keys:[N,K(.10,-5,3,-.18,1,24,-1.85,22,-22),K(.24,-13,7,-.34,-12,0,-2.75,23,-25),K(.31,-9,3,-.20,-6,-9,-2.45,23,-25),K(.39,7,1,.21,36,3,-1.0,38,-25),K(.46,17,9,.43,43,41,.34,49,-25),K(.51,22,12,.47,20,57,1.53,49,-25),K(.64,22,12,.47,20,57,1.53,49,-25),K(.79,11,5,.23,12,49,1.05,36,-24),K(.92,3,1,.08,16,48,-.66,24,-22),end]},
 attack2:{label:'Combo 2 · Broad cross cut',duration:350,active:[115,207],chain:[215,320],damage:23,knockback:18,swing:true,arcade:true,keys:[N,K(.12,-7,6,-.19,-10,30,-2.38,22,-25),K(.24,-12,7,-.32,-21,15,-3.02,24,-26),K(.31,-7,3,-.14,-9,8,-2.55,26,-26),K(.39,8,1,.24,32,17,-.85,42,-26),K(.46,20,8,.46,44,39,.30,51,-26),K(.53,24,12,.50,10,53,1.95,51,-26),K(.68,24,12,.50,10,53,1.95,51,-26),K(.82,11,5,.22,10,49,.91,37,-24),end]},
 attack3:{label:'Combo 3 · Execution cleave',duration:610,active:[175,345],damage:36,knockback:44,swing:true,arcade:true,keys:[N,K(.15,-8,8,-.21,-5,20,-2.12,22,-26),K(.28,-17,10,-.38,-14,-4,-2.95,23,-30),K(.34,-14,5,-.25,-8,-9,-2.57,26,-30),K(.42,9,0,.22,39,3,-.88,45,-30),K(.49,25,13,.50,43,45,.54,59,-30),K(.56,28,17,.55,16,57,1.78,59,-30),K(.69,28,17,.55,16,57,1.78,59,-30),K(.83,14,7,.25,8,49,1.0,40,-26),end]},
 aerial:{label:'Aerial · Falling slash',duration:570,active:[145,325],damage:27,knockback:26,air:true,swing:true,arcade:true,keys:[N,K(.20,-7,-3,-.27,-10,-2,-2.72,18,-19,20,25),K(.28,-5,-5,-.20,-5,-9,-2.35,19,-20,22,25),K(.37,9,1,.24,37,4,-.95,27,-13,20,16),K(.44,18,8,.47,42,38,.42,31,-14,12,19),K(.53,19,12,.50,15,52,1.65,31,-14,12,19),K(.68,19,12,.50,15,52,1.65,31,-14,12,19),K(.84,8,5,.18,15,44,.58,24,-20,6,9),end]},
 dash_attack:{label:'Dash attack · Flash cleave',duration:510,active:[125,285],damage:30,knockback:32,swing:true,arcade:true,keys:[N,K(.16,5,7,.05,-13,12,-2.84,25,-34),K(.24,10,4,.10,-5,-2,-2.48,30,-32),K(.35,23,2,.30,33,5,-1.05,45,-26,4,10),K(.43,32,10,.48,43,37,.35,54,-15),K(.52,37,13,.51,13,52,1.77,60,-10),K(.66,37,13,.51,13,52,1.77,60,-10),K(.84,17,6,.24,15,48,.66,43,-17),end]},
 charged:{label:'Charged · Heavy cleave',duration:1040,active:[500,765],damage:48,knockback:60,swing:true,arcade:true,keys:[N,K(.15,-9,8,-.22,-6,13,-2.22,22,-29),K(.30,-17,12,-.40,-17,-6,-2.96,22,-33),K(.47,-17,12,-.40,-17,-6,-2.96,22,-33),K(.53,-12,6,-.25,-10,-8,-2.65,25,-33),K(.60,15,3,.31,37,1,-.95,47,-33),K(.65,28,14,.52,44,40,.42,59,-33),K(.72,31,18,.55,13,59,1.90,59,-33),K(.83,31,18,.55,13,59,1.90,59,-33),K(.93,12,5,.20,12,49,.70,37,-24),end]},
 block:{label:'Block',duration:450,guard:[90,450],loop:true,keys:[K(0,0,5,-.08,32,32,-1.35,22,-26),K(1,0,5,-.08,32,32,-1.35,22,-26)]},
 hurt:{label:'Hit reaction',duration:330,keys:[N,K(.22,-15,6,-.40,19,49,1.4,15,-32),K(.55,-10,5,-.24,27,49,.9,18,-30),end]},
 knockdown:{label:'Knockdown',duration:650,fall:[0,.2,.7,1],keys:[N,end]},
 getup:{label:'Get up',duration:500,recover:true,fall:[1,.82,.15,0],keys:[N,end]},
 death:{label:'Defeat',duration:900,fall:[0,.4,1,1],keys:[N,end]}
};
function sample(keys,u){let i=keys.findIndex((k,i)=>i>0&&u<=k[0]);if(i<1)i=keys.length-1;const a=keys[i-1],b=keys[i],s=clamp((u-a[0])/(b[0]-a[0]),0,1);return a.map((v,j)=>mix(v,b[j],s));}
function cap(a,b,max){let d=sub(b,a);return len(d)>max?add(a,mul(d,max/len(d))):b;}
function swordPose(rig,{gender='male',move='idle',elapsed=0,facing=1}={}){
 const m=moves[move];if(!m)throw Error('Unknown sword move: '+move);const t=clamp(elapsed,0,m.duration),u=t/m.duration;
 const authored=crossBodySwordPose(rig,gender,move,t,m.duration,facing);if(authored)return authored;
 if(!m.keys)return pose(rig,{gender,weapon:'sword',motion:move,time:t/1000,facing});
 const [,x,y,lean,gx,gy,aim,n,f,nl,fl]=(m.swing?swingSample:sample)(m.keys,u),air=m.air?Math.sin(Math.PI*u)*60:0;
 const root=V(x,-94+y-air), neck=add(root,rot(V(0,-64),lean)),hips=add(root,V(0,3)), arms={},legs={},twist=m.swing?clamp(lean*48,-15,19):0;
 for(const side of ['left','right']){const near=side==='right',shoulder=add(neck,rot(V(near?3+twist:-11-twist*.65,near?19:16),lean)),hip=add(hips,V(near?7:-7,near?1:-2));
 const grip=cap(shoulder,add(neck,near?V(gx,gy):m.swing?V(-17-twist*1.1,51-Math.abs(twist)*.7):V(-17-lean*15,51)),58);const [elbow,wrist]=solveIK(shoulder,add(grip,V(-6,4)),30,31,near?1:-1);arms[side]=m.swing?swingArm(shoulder,grip,near?1:-1):{shoulder,elbow,wrist,grip};
 const [knee,ankle]=solveIK(hip,V(near?n:f,-17-air-(near?nl:fl)),46,40,-1);legs[side]={hip,knee,ankle};}
 const w={key:'sword',grip:arms.right.grip,rotation:aim-rig.weaponMetadata.sword.nativeAimAngleDeg*Math.PI/180,scale:.83};
 const p={gender,root,neck,hips,lean,twist,legs,arms,weapons:[w],facing:facing===-1?-1:1,motion:move,time:t/1000};
 if(m.fall){const k=sample(m.fall.map((v,i)=>[i/3,v]),u)[1],a=-1.40*k, center=root, shift=V(-24*k,76*k);const tr=q=>add(add(center,rot(sub(q,center),a)),shift);for(const side of ['left','right']){for(const j of Object.keys(arms[side]))arms[side][j]=tr(arms[side][j]);for(const j of Object.keys(legs[side]))legs[side][j]=tr(legs[side][j]);}p.root=tr(root);p.neck=tr(neck);p.hips=tr(hips);p.lean+=a;w.grip=arms.right.grip;w.rotation+=a;}
 return p;
}
const phase=(move,t)=>{const m=moves[move];if(m.active)return t<m.active[0]?'windup':t<=m.active[1]?'active':'recovery';return m.guard&&t>=m.guard[0]?'guard':move;};
// Capsule follows visible sword between base and tip. Coordinates already mirrored to world-facing local space.
function bladeCapsule(rig,p){const w=p.weapons[0],md=rig.weaponMetadata.sword, g=V(md.grips.primary.x,md.grips.primary.y),tip=V(md.aimReference.x,md.aimReference.y);const delta=sub(tip,g);const at=t=>{const q=add(w.grip,rot(mul(delta,t*w.scale),w.rotation));return V(q.x*p.facing,q.y)};return {a:at(.20),b:at(1),radius:11};}
function activeCapsules(rig,opts,previousElapsed=opts.elapsed){const m=moves[opts.move];if(!m.active||opts.elapsed<m.active[0]||previousElapsed>m.active[1])return [];const lo=Math.max(previousElapsed,m.active[0]),hi=Math.min(opts.elapsed,m.active[1]);if(hi<lo)return [];const steps=Math.max(1,Math.ceil((hi-lo)/12));return Array.from({length:steps+1},(_,i)=>bladeCapsule(rig,swordPose(rig,{...opts,elapsed:mix(lo,hi,i/steps)})));}
function capsuleHitsCircle(c,target){const ab=sub(c.b,c.a),ap=sub(target,c.a),den=ab.x**2+ab.y**2,t=den?clamp((ap.x*ab.x+ap.y*ab.y)/den,0,1):0;return len(sub(target,add(c.a,mul(ab,t))))<=c.radius+target.radius;}

return {moves,pose:swordPose,phase,activeCapsules,capsuleHitsCircle};})();

const scytheEngine=(()=>{const V=(x,y)=>({x,y}),add=(a,b)=>V(a.x+b.x,a.y+b.y),sub=(a,b)=>V(a.x-b.x,a.y-b.y),mul=(a,s)=>V(a.x*s,a.y*s),len=a=>Math.hypot(a.x,a.y),rot=(a,t)=>V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
// t, hip x, crouch, lean, grip x/y relative to neck, aim angle (unwrapped), near/far foot x, near/far foot lift.
const K=(t,x,y,l,gx,gy,a,n,f,nl=0,fl=0)=>[t,x,y,l,gx,gy,a,n,f,nl,fl];
const N=K(0,0,0,.08,27,49,-1.05,22,-23),E=K(1,...N.slice(1));
const moves={
 idle:{label:'Idle · Reaper stance',duration:1200,loop:true,keys:[N,K(.5,0,-2,.05,26,47,-1.1,22,-23),E]},
 run:{label:'Run · Trailing scythe',duration:500,loop:true,keys:[K(0,0,0,.24,16,52,2.6,34,-31),K(.25,0,-4,.24,20,48,2.55,0,0,22,0),K(.5,0,0,.24,16,52,2.6,-31,34),K(.75,0,-4,.24,20,48,2.55,0,0,0,22),K(1,0,0,.24,16,52,2.6,34,-31)]},
 jump:{label:'Jump',duration:1100,airHeight:78,keys:[N,K(.2,0,0,.17,22,36,-1.6,22,-12,16,25),K(.7,0,0,.12,25,39,-1.1,20,-10,12,18),E]},
 fall:{label:'Fall',duration:400,loop:true,keys:[K(0,0,0,.12,22,37,-1.4,20,-17,10,18),K(1,0,0,.12,22,37,-1.4,20,-17,10,18)]},
 land:{label:'Landing',duration:250,keys:[N,K(.3,0,17,.26,29,48,-.7,29,-28),E]},
 dash:{label:'Dash',duration:380,keys:[N,K(.2,12,5,.36,9,51,2.6,30,-34),K(.65,36,5,.4,10,48,2.6,52,-3,5,12),E]},
 attack1:{label:'Combo 1 · Reaper sweep',duration:440,active:[145,268],chain:[275,400],damage:24,knockback:18,swing:true,arcade:true,keys:[N,K(.12,-8,5,-.20,6,29,-1.98,22,-25),K(.26,-15,8,-.36,-12,13,-2.84,23,-28),K(.33,-12,4,-.23,-9,3,-2.47,25,-28),K(.42,6,1,.21,26,12,-1.02,39,-28,4),K(.49,19,10,.43,36,39,.34,49,-28),K(.57,25,14,.50,8,55,1.78,49,-28),K(.71,25,14,.50,8,55,1.78,49,-28),K(.84,12,6,.22,13,48,.91,35,-25),K(.94,3,1,.09,24,49,-.7,25,-23),E]},
 attack2:{label:'Combo 2 · Wide harvest',duration:470,active:[160,290],chain:[300,425],damage:29,knockback:24,swing:true,arcade:true,keys:[N,K(.13,-8,6,-.20,1,27,-2.17,23,-25),K(.27,-17,8,-.36,-16,8,-3.02,24,-29),K(.34,-11,4,-.22,-10,1,-2.61,26,-29),K(.43,8,2,.24,28,13,-1.04,42,-29),K(.50,20,10,.45,36,39,.41,52,-29),K(.59,27,15,.52,3,54,1.94,52,-29),K(.72,27,15,.52,3,54,1.94,52,-29),K(.86,13,6,.22,12,49,.92,37,-25),E]},
 attack3:{label:'Combo 3 · Reaping spin',duration:850,active:[220,615],damage:42,knockback:50,swing:true,arcade:true,keys:[N,K(.15,-10,8,-.27,-13,15,-2.62,22,-30),K(.26,-15,10,-.37,-17,5,-2.96,24,-30),K(.34,2,2,.10,20,8,-1.73,37,-30),K(.42,17,8,.40,38,34,-.22,48,-25),K(.50,22,12,.48,7,53,1.44,50,-25),K(.60,18,7,.30,-12,44,3.0,46,-26),K(.68,8,1,.12,-8,12,4.65,35,-26),K(.76,18,7,.38,31,23,5.85,47,-26),K(.84,24,13,.48,9,53,7.85,50,-26),K(.91,13,6,.25,15,48,7.25,37,-24),K(1,...N.slice(1,6),Math.PI*2-1.05,...N.slice(7))]},
 aerial:{label:'Aerial · Descending reaper',duration:690,airHeight:65,active:[175,440],damage:34,knockback:34,swing:true,arcade:true,keys:[N,K(.19,-7,-3,-.24,-12,6,-2.80,19,-17,16,25),K(.28,-8,-4,-.23,-10,0,-2.55,20,-17,22,25),K(.38,7,1,.23,26,9,-1.05,28,-13,22,18),K(.46,17,8,.43,35,37,.40,32,-14,12,19),K(.56,20,13,.49,7,55,1.85,32,-14,12,19),K(.70,20,13,.49,7,55,1.85,32,-14,12,19),K(.86,7,5,.18,14,48,.58,24,-20,6,9),E]},
 dash_attack:{label:'Dash attack · Reaper hook',duration:680,active:[160,400],damage:35,pull:36,swing:true,arcade:true,keys:[N,K(.17,4,6,.03,-13,15,-2.85,24,-33),K(.26,9,3,.08,-8,3,-2.58,31,-32),K(.37,23,2,.26,28,10,-1.05,45,-23,4,10),K(.45,35,9,.45,37,36,.32,56,-13),K(.54,39,14,.50,7,54,1.85,60,-8),K(.69,39,14,.50,7,54,1.85,60,-8),K(.86,17,5,.20,14,48,.66,42,-16),E]},
 charged:{label:'Charged · Soul reaper',duration:1250,active:[570,1010],damage:55,pull:46,swing:true,arcade:true,keys:[N,K(.18,-10,8,-.25,-9,18,-2.32,23,-29),K(.33,-17,13,-.38,-16,5,-2.99,24,-33),K(.46,-17,13,-.38,-16,5,-2.99,24,-33),K(.52,-11,6,-.24,-10,1,-2.65,27,-33),K(.59,9,1,.23,29,12,-1.04,43,-33),K(.65,24,11,.47,38,40,.41,57,-33),K(.73,29,17,.53,5,57,1.95,57,-33),K(.83,29,17,.53,5,57,1.95,57,-33),K(.94,12,5,.20,16,49,.66,35,-25),E]},
 block:{label:'Block · Cross-shaft guard',duration:500,guard:[80,500],loop:true,keys:[K(0,0,5,-.08,22,36,-.75,25,-27),K(1,0,5,-.08,22,36,-.75,25,-27)]},
 hurt:{label:'Hit reaction',duration:350,keys:[N,K(.24,-13,6,-.35,16,47,1.2,14,-31),K(.58,-7,3,-.18,22,47,.2,18,-28),E]},
 knockdown:{label:'Knockdown',duration:690,fall:[0,.3,.85,1],keys:[N,E]},getup:{label:'Get up',duration:520,fall:[1,.75,.18,0],keys:[N,E]},death:{label:'Defeat',duration:950,fall:[0,.4,1,1],keys:[N,E]}
};
function sample(keys,u){let i=keys.findIndex((k,i)=>i>0&&u<=k[0]);if(i<1)i=keys.length-1;const a=keys[i-1],b=keys[i],s=clamp((u-a[0])/(b[0]-a[0]),0,1);return a.map((v,j)=>mix(v,b[j],s));}
function cap(a,b,max){const d=sub(b,a);return len(d)>max?add(a,mul(d,max/len(d))):b;}
function scythePose(rig,{gender='male',move='idle',elapsed=0,facing=1}={}){
 const m=moves[move];if(!m)throw Error('Unknown scythe move '+move);const t=clamp(elapsed,0,m.duration),u=t/m.duration;
 const authored=referencePose(rig,'scythe',gender,move,t,m.duration,facing);if(authored)return authored;
 const [,x,y,lean,gx,gy,aim,n,f,nl,fl]=(m.swing?swingSample:sample)(m.keys,u),air=(m.airHeight||0)*Math.sin(Math.PI*u),root=V(x,-94+y-air),neck=add(root,rot(V(0,-64),lean)),hips=add(root,V(0,3)),arms={},legs={},twist=m.swing?clamp(lean*40,-13,17):0;
 const shoulder=s=>add(neck,rot(V(s==='right'?3+twist:-11-twist*.65,s==='right'?19:16),lean));
 const md=rig.sprites.scythe.anchors,scale=1.02,rotation=aim-rig.weaponMetadata.scythe.nativeAimAngleDeg*Math.PI/180,delta=rot(mul(sub(V(...md.secondary),V(...md.primary)),scale),rotation);
 // Project primary grip into the intersection of both arms' reach discs; wrist offset reserves hand length.
 const offset=V(-6,4),a=m.swing?shoulder('right'):sub(shoulder('right'),offset),b=m.swing?sub(shoulder('left'),delta):sub(sub(shoulder('left'),delta),offset);let grip=add(neck,V(gx,gy));
 for(let i=0;i<20;i++){grip=cap(a,grip,58);grip=cap(b,grip,58)}
 const other=add(grip,delta);
 for(const side of ['left','right']){const near=side==='right',s=shoulder(side),hip=add(hips,V(near?7:-7,near?1:-2)),g=near?grip:other,[elbow,wrist]=solveIK(s,add(g,offset),30,31,near?1:-1),[knee,ankle]=solveIK(hip,(move==='run'?(()=>{const q=runningFoot('scythe',u,near);return V(q.x,-17-q.y)})():V(near?n:f,-17-air-(near?nl:fl))),46,40,-1);arms[side]=m.swing?swingArm(s,g,near?1:-1):{shoulder:s,elbow,wrist,grip:g};legs[side]={hip,knee,ankle};}
 const w={key:'scythe',grip,rotation,scale},p={gender,root,neck,hips,lean,twist,legs,arms,weapons:[w],facing:facing===-1?-1:1,motion:move,time:t/1000};
 if(m.fall){const k=sample(m.fall.map((v,i)=>[i/3,v]),u)[1],a=-1.4*k,shift=V(-24*k,76*k),tr=q=>add(add(root,rot(sub(q,root),a)),shift);for(const s of ['left','right']){for(const j of Object.keys(arms[s]))arms[s][j]=tr(arms[s][j]);for(const j of Object.keys(legs[s]))legs[s][j]=tr(legs[s][j]);}p.root=tr(root);p.neck=tr(neck);p.hips=tr(hips);p.lean+=a;w.grip=arms.right.grip;w.rotation+=a;}
 return p;
}
const phase=(move,t)=>{const m=moves[move];return m.active?(t<m.active[0]?'windup':t<=m.active[1]?'active':'recovery'):m.guard&&t>=m.guard[0]?'guard':move;};
// Trace curved blade only; never the shaft. Points measured from native 84x201 PNG.
const edges=[[[4,70],[13,46]],[[13,46],[31,31]],[[31,31],[49,24]],[[49,24],[61,25]],[[61,25],[73,35]],[[73,35],[80,44]]];
function bladeCapsules(rig,p){const w=p.weapons[0],g=rig.weaponMetadata.scythe.grips.primary;const at=xy=>{const q=add(w.grip,rot(mul(sub(V(...xy),g),w.scale),w.rotation));return V(q.x*p.facing,q.y)};return edges.map(([a,b])=>({a:at(a),b:at(b),radius:9}));}
function activeCapsules(rig,opts,previousElapsed=opts.elapsed){const m=moves[opts.move];if(!m.active||opts.elapsed<m.active[0]||previousElapsed>m.active[1])return [];const lo=Math.max(previousElapsed,m.active[0]),hi=Math.min(opts.elapsed,m.active[1]);if(hi<lo)return [];const steps=Math.max(1,Math.ceil((hi-lo)/10));return Array.from({length:steps+1},(_,i)=>bladeCapsules(rig,scythePose(rig,{...opts,elapsed:mix(lo,hi,i/steps)}))).flat();}
function capsuleHitsCircle(c,target){const ab=sub(c.b,c.a),ap=sub(target,c.a),den=ab.x**2+ab.y**2,t=den?clamp((ap.x*ab.x+ap.y*ab.y)/den,0,1):0;return len(sub(target,add(c.a,mul(ab,t))))<=c.radius+target.radius;}
// Movement is data for authoritative combat; preview applies it to targets only. One hit per target per attack.
function impactTarget(target,actorX,facing,move){const m=moves[move];if(m.pull){const dx=actorX-target.x,d=Math.min(m.pull,Math.max(0,Math.abs(dx)-30));return {...target,x:target.x+Math.sign(dx)*d};}return {...target,x:target.x+facing*(m.knockback||0)};}

return {moves,pose:scythePose,phase,activeCapsules,capsuleHitsCircle};})();

const dualEngine=(()=>{const V=(x,y)=>({x,y}),add=(a,b)=>V(a.x+b.x,a.y+b.y),sub=(a,b)=>V(a.x-b.x,a.y-b.y),mul=(a,s)=>V(a.x*s,a.y*s),len=a=>Math.hypot(a.x,a.y),rot=(a,t)=>V(a.x*Math.cos(t)-a.y*Math.sin(t),a.x*Math.sin(t)+a.y*Math.cos(t)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
// time, root x, crouch, lean, near grip x/y/aim, far grip x/y/aim, foot x/lift pairs.
const K=(t,x,y,l,rx,ry,ra,lx,ly,la,n=22,f=-22,nl=0,fl=0)=>[t,x,y,l,rx,ry,ra,lx,ly,la,n,f,nl,fl];
const N=K(0,0,3,.16,37,43,-.4,-20,40,2.5),E=K(1,...N.slice(1));
const A=(label,duration,active,damage,hand,keys,extra={})=>({label,duration,active,damage,hand,keys,...extra});
const moves={
 idle:{label:'Idle · Twin guard',duration:900,loop:true,keys:[N,K(.5,0,1,.12,35,41,-.45,-19,38,2.45),E]},
 run:{label:'Run · Blade trail',duration:440,loop:true,keys:[K(0,0,3,.35,12,43,2.8,-20,39,2.8,35,-34),K(.25,0,-3,.32,25,39,2.6,-31,44,2.95,0,0,25,0),K(.5,0,3,.35,30,43,2.7,-10,39,2.7,-34,35),K(.75,0,-3,.32,25,39,2.6,-31,44,2.95,0,0,0,25),K(1,0,3,.35,12,43,2.8,-20,39,2.8,35,-34)]},
 jump:{label:'Jump · Twin tuck',duration:950,airHeight:88,keys:[N,K(.24,4,0,.20,29,23,-1.2,-21,28,-2.3,21,-16,24,18),K(.72,0,0,.14,34,30,-.7,-22,35,2.7,20,-17,16,22),E]},
 fall:{label:'Fall',duration:360,loop:true,keys:[K(0,0,0,.2,34,28,-.8,-23,30,-2.1,19,-18,9,15),K(1,0,0,.2,34,28,-.8,-23,30,-2.1,19,-18,9,15)]},
 land:{label:'Landing',duration:180,keys:[N,K(.3,0,19,.32,41,43,-.3,-30,40,2.8,29,-28),E]},
 dash:{label:'Dash · Low sprint',duration:260,keys:[N,K(.18,12,8,.48,5,44,2.8,-29,39,3.0,33,-36),K(.64,45,7,.45,9,45,2.9,-27,42,2.8,57,0,7,13),E]},
 attack1:A('Combo 1 · Right flick',250,[70,145],10,'right',[N,K(.24,-3,5,-.03,9,52,1.55,-21,35,2.5),K(.48,10,2,.25,49,35,-.12,-20,43,2.8,29,-22),K(.64,12,0,.22,45,14,-1.3,-17,43,2.6,31,-22),E],{chain:[150,230],knockback:4}),
 attack2:A('Combo 2 · Left cross',270,[75,160],12,'left',[N,K(.22,-2,2,.04,29,43,2.6,-22,7,-2.6),K(.48,13,2,.36,13,46,2.7,38,29,-.10,32,-20),K(.63,16,4,.32,15,45,2.5,39,48,.65,35,-20),E],{chain:[165,250],knockback:5}),
 attack3:A('Combo 3 · Twin cross-cut',300,[85,195],15,'both',[N,K(.22,-4,2,-.04,-5,20,-2.4,-20,55,2.2),K(.44,11,3,.27,45,30,-.2,34,39,.02,33,-22),K(.63,17,7,.34,47,56,1.1,36,15,-1.25,38,-20),E],{chain:[200,280],knockback:6}),
 attack4:A('Combo 4 · Reversal',280,[70,175],16,'right',[N,K(.20,-5,4,.0,2,26,2.8,-19,37,2.7),K(.45,12,2,.29,51,34,.12,9,44,2.8,32,-21),K(.65,15,0,.23,46,19,-1.4,-18,43,2.8,33,-20),E],{chain:[180,260],knockback:7}),
 attack5:A('Combo 5 · Twin finisher',400,[125,270],25,'both',[N,K(.25,-8,10,-.1,4,53,2.6,-30,45,2.8,19,-30),K(.44,14,6,.32,48,38,-.08,40,34,-.18,38,-17),K(.62,23,3,.4,49,15,-1.1,39,51,1.05,47,-18),E],{knockback:32}),
 aerial:A('Aerial · Spiral cross',460,[115,330],22,'both',[N,K(.24,0,0,-.04,6,16,-2.3,-18,19,-2.2,18,-15,20,25),K(.48,14,0,.26,49,29,-.08,37,35,.14,28,-12,22,12),K(.67,19,3,.34,44,54,1.5,35,12,-1.3,30,-13,5,18),E],{airHeight:72,knockback:16}),
 dash_attack:A('Dash attack · Twin lunge',390,[100,240],24,'both',[N,K(.22,-4,7,.28,4,46,2.8,-28,40,2.8,13,-33),K(.43,25,5,.48,50,36,-.1,40,31,-.08,47,-12,4,13),K(.62,48,5,.43,51,40,.15,38,42,.05,59,5),E],{knockback:18}),
 charged:A('Charged · Blade flurry',750,[350,575],38,'both',[N,K(.24,-7,9,-.13,5,13,-2.5,-24,52,2.6,17,-31),K(.46,-9,11,-.10,5,13,-2.5,-24,52,2.6,17,-31),K(.57,15,4,.32,48,32,-.08,39,44,.1,37,-20),K(.65,19,4,.35,47,48,1.0,37,14,-1.2,43,-19),K(.74,23,5,.38,47,17,-1.2,39,48,1.0,45,-18),E],{knockback:38}),
 block:{label:'Block · Crossed blades',duration:340,guard:[45,340],loop:true,keys:[K(0,0,6,-.03,30,39,-1.2,24,39,-.65,23,-26),K(1,0,6,-.03,30,39,-1.2,24,39,-.65,23,-26)]},
 hurt:{label:'Hit reaction',duration:280,keys:[N,K(.25,-13,7,-.35,14,48,1.4,-24,43,2.8,14,-31),K(.6,-6,3,-.12,29,42,.2,-20,41,2.7),E]},
 knockdown:{label:'Knockdown',duration:600,fall:[0,.3,.85,1],keys:[N,E]},getup:{label:'Get up',duration:430,fall:[1,.75,.18,0],keys:[N,E]},death:{label:'Defeat',duration:840,fall:[0,.4,1,1],keys:[N,E]}
};
function sample(keys,u){let i=keys.findIndex((k,i)=>i>0&&u<=k[0]);if(i<1)i=keys.length-1;const a=keys[i-1],b=keys[i],s=clamp((u-a[0])/(b[0]-a[0]),0,1);return a.map((v,j)=>mix(v,b[j],s));}
function cap(a,b,max){const d=sub(b,a);return len(d)>max?add(a,mul(d,max/len(d))):b;}
function dualPose(rig,{gender='male',move='idle',elapsed=0,facing=1}={}){
 const m=moves[move];if(!m)throw Error('Unknown dual blade move '+move);const t=clamp(elapsed,0,m.duration),u=t/m.duration;
 const [,x,y,lean,rx,ry,ra,lx,ly,la,n,f,nl,fl]=sample(m.keys,u),air=(m.airHeight||0)*Math.sin(Math.PI*u),root=V(x,-94+y-air),neck=add(root,rot(V(0,-64),lean)),hips=add(root,V(0,3)),arms={},legs={},weapons=[];
 for(const side of ['left','right']){const near=side==='right',shoulder=add(neck,rot(V(near?3:-11,near?19:16),lean)),hip=add(hips,V(near?7:-7,near?1:-2)),aim=near?ra:la,offset=rot(V(-7,0),aim),desired=add(neck,near?V(rx,ry):V(lx,ly)),wt=cap(shoulder,add(desired,offset),60),[elbow,wrist]=solveIK(shoulder,wt,30,31,near?1:-1),grip=sub(wrist,offset),[knee,ankle]=solveIK(hip,(move==='run'?(()=>{const q=runningFoot('dual',u,near);return V(q.x,-17-q.y)})():V(near?n:f,-17-air-(near?nl:fl))),46,40,-1);arms[side]={shoulder,elbow,wrist,grip};legs[side]={hip,knee,ankle};const key='dual_blade_'+side;weapons.push({key,grip,rotation:aim-rig.weaponMetadata[key].nativeAimAngleDeg*Math.PI/180,scale:.68});}
 const p={gender,root,neck,hips,lean,legs,arms,weapons,facing:facing===-1?-1:1,motion:move,time:t/1000};
 if(m.fall){const k=sample(m.fall.map((v,i)=>[i/3,v]),u)[1],a=-1.4*k,shift=V(-24*k,76*k),tr=q=>add(add(root,rot(sub(q,root),a)),shift);for(const s of ['left','right']){for(const j of Object.keys(arms[s]))arms[s][j]=tr(arms[s][j]);for(const j of Object.keys(legs[s]))legs[s][j]=tr(legs[s][j]);}p.root=tr(root);p.neck=tr(neck);p.hips=tr(hips);p.lean+=a;for(const w of weapons){w.grip=arms[w.key.endsWith('right')?'right':'left'].grip;w.rotation+=a;}}
 return p;
}
const phase=(move,t)=>{const m=moves[move];return m.active?(t<m.active[0]?'windup':t<=m.active[1]?'active':'recovery'):m.guard&&t>=m.guard[0]?'guard':move;};
function bladeCapsules(rig,p){return p.weapons.map(w=>{const md=rig.weaponMetadata[w.key],g=md.grips.primary,tip=md.aimReference,at=t=>{const q=add(w.grip,rot(mul(sub(tip,g),w.scale*t),w.rotation));return V(q.x*p.facing,q.y)};return {a:at(.20),b:at(1),radius:8,hand:w.key.endsWith('right')?'right':'left'};});}
function activeCapsules(rig,opts,previousElapsed=opts.elapsed){const m=moves[opts.move];if(!m.active||opts.elapsed<m.active[0]||previousElapsed>m.active[1])return [];const lo=Math.max(previousElapsed,m.active[0]),hi=Math.min(opts.elapsed,m.active[1]);if(hi<lo)return [];const steps=Math.max(1,Math.ceil((hi-lo)/8));return Array.from({length:steps+1},(_,i)=>bladeCapsules(rig,dualPose(rig,{...opts,elapsed:mix(lo,hi,i/steps)})).filter(c=>m.hand==='both'||c.hand===m.hand)).flat();}
function impactTarget(target,actorX,facing,move){return {...target,x:target.x+facing*(moves[move].knockback||0)};}

return {moves,pose:dualPose,phase,activeCapsules,capsuleHitsCircle: (c,target)=>{const ab=sub(c.b,c.a),ap=sub(target,c.a),d=ab.x**2+ab.y**2,t=d?clamp((ap.x*ab.x+ap.y*ab.y)/d,0,1):0;return len(sub(target,add(c.a,mul(ab,t))))<=c.radius+target.radius;}};})();

// Soul Harvest color-mask renderer, no external dependencies.
// maskRGBA must have the same size as source. Canvas expands grayscale PNG to RGB.
function recolorRGBA(sourceRGBA, maskRGBA, hex, referenceLuma) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Expected #RRGGBB');
  if (sourceRGBA.length !== maskRGBA.length || !(referenceLuma>0 && referenceLuma<255)) throw new Error('Invalid mask or reference luminance');
  const target=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const result=new Uint8ClampedArray(sourceRGBA);
  for(let i=0;i<result.length;i+=4){
    const w=maskRGBA[i]/255;
    if(!w || !sourceRGBA[i+3]) continue;
    const l=.2126*sourceRGBA[i]+.7152*sourceRGBA[i+1]+.0722*sourceRGBA[i+2];
    for(let c=0;c<3;c++){
      const tone=l<=referenceLuma?target[c]*l/referenceLuma:target[c]+(255-target[c])*(l-referenceLuma)/(255-referenceLuma);
      result[i+c]=Math.round(sourceRGBA[i+c]*(1-w)+tone*w);
    }
  }
  return result;
}
function recolorCanvas(sourceImage,maskImage,hex,referenceLuma){
  const w=sourceImage.naturalWidth||sourceImage.width,h=sourceImage.naturalHeight||sourceImage.height;
  if(w!==(maskImage.naturalWidth||maskImage.width)||h!==(maskImage.naturalHeight||maskImage.height))throw new Error('Size mismatch');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(maskImage,0,0);const mask=ctx.getImageData(0,0,w,h);
  ctx.clearRect(0,0,w,h);ctx.drawImage(sourceImage,0,0);const source=ctx.getImageData(0,0,w,h);
  source.data.set(recolorRGBA(source.data,mask.data,hex,referenceLuma));ctx.putImageData(source,0,0);return canvas;
}

const rigBase={"version": 2, "status": "side-facing prototype, low-resolution turnaround head, shared foreshortened starter armor", "units": "logical pixels, y down, angles radians clockwise from +x", "sprites": {"male_head": {"file": "sprites/male_head.png", "width": 228, "height": 212, "anchors": {"neck": [115, 202]}}, "female_head": {"file": "sprites/female_head.png", "width": 187, "height": 210, "anchors": {"neck": [99, 198]}}, "female_hair": {"file": "sprites/female_hair.png", "width": 157, "height": 146, "anchors": {"crown": [80, 25]}}, "chest": {"file": "sprites/chest.png", "width": 121, "height": 148, "anchors": {"neck": [60, 18], "waist": [60, 107]}}, "scarf": {"file": "sprites/scarf.png", "width": 93, "height": 84, "anchors": {"neck": [46, 20]}}, "upper_arm_left": {"file": "sprites/upper_arm_left.png", "width": 74, "height": 53, "anchors": {"a": [53.3, 15.1], "b": [36.5, 45.4]}}, "forearm_left": {"file": "sprites/forearm_left.png", "width": 74, "height": 53, "anchors": {"a": [36.5, 8.399999999999999], "b": [19.7, 41.3]}}, "glove_left": {"file": "sprites/glove_left.png", "width": 66, "height": 71, "anchors": {"a": [39.6, 12.6], "b": [26, 50.4]}}, "boot_left": {"file": "sprites/boot_left.png", "width": 57, "height": 65, "anchors": {"ankle": [34.2, 29.4], "sole": [28, 60.2]}}, "thigh_left": {"file": "sprites/thigh_left.png", "width": 55, "height": 78, "anchors": {"a": [32.5, 13.5], "b": [27.3, 70.2]}}, "shin_left": {"file": "sprites/shin_left.png", "width": 55, "height": 49, "anchors": {"a": [27.3, 8.200000000000003], "b": [25.2, 47.099999999999994]}}, "upper_arm_right": {"file": "sprites/upper_arm_right.png", "width": 69, "height": 55, "anchors": {"a": [18.4, 15.8], "b": [34, 47.4]}}, "forearm_right": {"file": "sprites/forearm_right.png", "width": 69, "height": 55, "anchors": {"a": [34, 8.399999999999999], "b": [49.6, 42.8]}}, "glove_right": {"file": "sprites/glove_right.png", "width": 65, "height": 71, "anchors": {"a": [25, 12.6], "b": [38.4, 50.4]}}, "boot_right": {"file": "sprites/boot_right.png", "width": 48, "height": 65, "anchors": {"ankle": [18.3, 29.4], "sole": [23.5, 60.2]}}, "thigh_right": {"file": "sprites/thigh_right.png", "width": 55, "height": 78, "anchors": {"a": [21.400000000000006, 13.5], "b": [26.700000000000003, 70.2]}}, "shin_right": {"file": "sprites/shin_right.png", "width": 55, "height": 49, "anchors": {"a": [26.700000000000003, 8.200000000000003], "b": [28.799999999999997, 47.099999999999994]}}, "pelvis": {"file": "sprites/pelvis.png", "width": 106, "height": 48, "anchors": {"waist": [52.5, 16.2]}}, "sword": {"file": "sprites/sword.png", "width": 62, "height": 200, "anchors": {"primary": [30.5, 38]}}, "scythe": {"file": "sprites/scythe.png", "width": 84, "height": 201, "anchors": {"primary": [42, 113], "secondary": [48, 85]}}, "dual_blade_left": {"file": "sprites/dual_blade_left.png", "width": 33, "height": 126, "anchors": {"primary": [20, 97]}}, "dual_blade_right": {"file": "sprites/dual_blade_right.png", "width": 32, "height": 126, "anchors": {"primary": [12, 97]}}, "male_profile_head": {"file": "sprites/male_profile_head.png", "width": 46, "height": 43, "anchors": {"neck": [25.0, 38.0]}}, "female_profile_head": {"file": "sprites/female_profile_head.png", "width": 51, "height": 44, "anchors": {"neck": [33.66666666666667, 39.0]}}}, "bones": {"torso": {"parent": "root"}, "head": {"parent": "torso"}, "pelvis": {"parent": "root"}, "upper_arm_left": {"parent": "torso"}, "forearm_left": {"parent": "upper_arm_left"}, "hand_left": {"parent": "forearm_left"}, "thigh_left": {"parent": "pelvis"}, "shin_left": {"parent": "thigh_left"}, "foot_left": {"parent": "shin_left"}, "upper_arm_right": {"parent": "torso"}, "forearm_right": {"parent": "upper_arm_right"}, "hand_right": {"parent": "forearm_right"}, "thigh_right": {"parent": "pelvis"}, "shin_right": {"parent": "thigh_right"}, "foot_right": {"parent": "shin_right"}}, "profiles": {"male": {"shoulderHalf": 10, "hipHalf": 7, "headScale": 1.65, "head": "male_profile_head"}, "female": {"shoulderHalf": 10, "hipHalf": 7, "headScale": 1.55, "head": "female_profile_head"}}, "weaponMetadata": {"sword": {"textureKey": "starter_sword", "path": "assets/weapons/starter/sword.png", "width": 62, "height": 200, "grips": {"primary": {"x": 30.5, "y": 38}}, "origin": {"x": 0.491935, "y": 0.19}, "aimReference": {"x": 30.5, "y": 195}, "nativeAimAngleDeg": 90.0, "sourceCrop": [345, 137, 411, 340]}, "scythe": {"textureKey": "starter_scythe", "path": "assets/weapons/starter/scythe.png", "width": 84, "height": 201, "grips": {"primary": {"x": 42, "y": 113}, "secondary": {"x": 48, "y": 85}}, "origin": {"x": 0.5, "y": 0.562189}, "aimReference": {"x": 58, "y": 29}, "nativeAimAngleDeg": -79.216, "sourceCrop": [338, 406, 424, 610]}, "dual_blade_left": {"textureKey": "starter_dual_blade_left", "path": "assets/weapons/starter/dual_blade_left.png", "width": 33, "height": 126, "grips": {"primary": {"x": 20, "y": 97}}, "origin": {"x": 0.606061, "y": 0.769841}, "aimReference": {"x": 21, "y": 3}, "nativeAimAngleDeg": -89.39, "sourceCrop": [337, 703, 402, 832]}, "dual_blade_right": {"textureKey": "starter_dual_blade_right", "path": "assets/weapons/starter/dual_blade_right.png", "width": 32, "height": 126, "grips": {"primary": {"x": 12, "y": 97}}, "origin": {"x": 0.375, "y": 0.769841}, "aimReference": {"x": 10, "y": 3}, "nativeAimAngleDeg": -91.219, "sourceCrop": [337, 703, 402, 832]}}};




const $=id=>document.getElementById(id),ctx=document.createElement('canvas').getContext('2d');ctx.canvas.width=960;ctx.canvas.height=450;
const engines={sword:swordEngine,scythe:scytheEngine,dual:dualEngine},rig=structuredClone(rigBase),base={},assets={},equipped={};let imgs={},ready=false;
const defaultConfig={gender:'male',hair:'male/hair/front_spiky',hairColor:'#8d394b',eye:'male/face/eye_01',eyeColor:'#b44158',skin:'#e5a582',mark:'none',beard:'none',chest:'original',boots:'original',gloves:'original',waist:'original',scarf:true,weapon:'sword',facing:'1'};let config={...defaultConfig};
function image(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Image load failed'));im.src=src;});}
function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function tone(id,color){const a=assets[id];return recolorCanvas(a.source,a.mask,color,entries[id].referenceLuma);}
function fit(key,id,map){const source=equipped[id];if(!source)return;const target=rigBase.sprites[key], sourceMeta=armor[id], c=canvas(target.width,target.height), g=c.getContext('2d');const [ta,sa]=map;const to=target.anchors[ta],from=sourceMeta.anchors[sa];const sx=target.width/source.width,sy=target.height/source.height;g.translate(to[0]-from.x*sx,to[1]-from.y*sy);g.scale(sx,sy);g.drawImage(source,0,0);imgs[key]=c;}
function head(){let c=canvas(180,190),g=c.getContext('2d');let skin=tone(config.gender+'/head/side',config.skin);const eye=tone(config.eye,config.eyeColor);g.translate(180,0);g.scale(-1,1);const hx=42,hy=32,hw=97,hh=120;
 // Hair and face drawn in source's left-facing orientation then mirrored to rig's right-facing convention.
 const hair=config.hair==='none'?null:tone(config.hair,config.hairColor);if(hair&&/long|twin/.test(config.hair)){g.drawImage(hair,22,8,145,174);}g.drawImage(skin,hx,hy,hw,hh);
 g.drawImage(eye,48,91,27,17);g.strokeStyle='#44303a';g.lineWidth=2.6;g.lineCap='round';g.beginPath();g.moveTo(49,87);g.quadraticCurveTo(59,82,71,87);g.stroke();g.strokeStyle='#8c4c47';g.lineWidth=1.8;g.beginPath();g.moveTo(49,122);g.lineTo(58,123);g.stroke();
 if(config.mark!=='none'){g.strokeStyle=config.mark==='scar'?'#ab554f':'#483353';g.lineWidth=2.5;g.beginPath();if(config.mark==='scar'){g.moveTo(71,107);g.lineTo(62,119);}else{g.moveTo(75,108);g.lineTo(83,114);g.lineTo(75,120);g.lineTo(69,114);g.closePath();}g.stroke();}
 if(config.beard!=='none'){g.fillStyle=config.hairColor;g.globalAlpha=.8;g.beginPath();g.moveTo(47,127);g.lineTo(68,135);g.lineTo(81,125);g.lineTo(78,139);g.lineTo(61,145);g.lineTo(50,136);g.closePath();g.fill();g.globalAlpha=1;}
 if(hair){if(/long|twin/.test(config.hair)){g.save();g.beginPath();g.rect(0,0,180,77);g.clip();g.drawImage(hair,22,8,145,174);g.restore();}else g.drawImage(hair,24,5,141,100);}
 const key='custom_head';rig.sprites[key]={width:180,height:190,anchors:{neck:[76,150]}};rig.profiles[config.gender].head=key;rig.profiles[config.gender].headScale=.64;imgs[key]=c;
}
const arcadeFrames=new Map();
function rebuild(){if(!ready)return;arcadeFrames.clear();imgs={...base};head();if(config.chest!=='original')fit('chest',config.chest,['neck','neck']);if(config.waist!=='original')fit('pelvis',config.waist,['waist','waist']);if(config.boots!=='original')fit('boot_right',config.boots,['ankle','ankle']);if(config.gloves!=='original'){fit('glove_right',config.gloves,['a','wrist']);fit('glove_left',config.gloves.replace('screen_right','screen_left'),['a','wrist']);}if(!config.scarf)delete imgs.scarf;}

const W=960,H=450,S=.72,GROUND=408,platforms=[{x:0,w:960,y:GROUND},{x:110,w:220,y:296},{x:625,w:230,y:296},{x:365,w:230,y:188}], keys=new Set(), particles=[];let ai=true,debug=false,player,enemies,clock=0,paused=false,last=0,acc=0,hitboxes=[],kills=0,hitCount=0,hitPause=0;const stepMs=1000/120;
function reset(){player={x:240,y:GROUND,vy:0,vx:0,facing:1,hp:150,ground:true,jumps:0,drop:0,move:'idle',t:0,queue:false,hit:new Set(),inv:0,dashWindow:0,guard:false};enemies=[{id:1,x:350,y:GROUND,home:GROUND,hp:110,max:110,r:31,cd:1.5,wind:0,flash:0,vx:0},{id:2,x:520,y:GROUND,home:GROUND,hp:130,max:130,r:31,cd:2.1,wind:0,flash:0,vx:0},{id:3,x:740,y:296,home:296,hp:100,max:100,r:31,cd:1.9,wind:0,flash:0,vx:0}];particles.length=0;hitboxes=[];clock=0;kills=0;hitCount=0;hitPause=0;keys.clear();}
reset();function engine(){return engines[config.weapon]};function motion(){return engine().moves[player.move]};function busy(){return !['idle','run','jump','fall','block','land'].includes(player.move)};
let swordTransition=null;
const smoothSwordMoves=new Set(['idle','run','attack1','attack2']);
function start(name){
 if(!engine().moves[name])return;
 swordTransition=null;
 if(ready&&config.weapon==='sword'&&smoothSwordMoves.has(player.move)&&smoothSwordMoves.has(name)&&player.move!==name&&(swordCuts[name]||swordCuts[player.move])){
  swordTransition={actor:player,from:engine().pose(rig,localOpts(player.t)),facing:player.facing,duration:swordCuts[name]?55:75};
 }
 player.move=name;player.t=0;player.queue=false;player.hit=new Set();
}
function blendSwordTransition(p,time){
 const tr=swordTransition;if(config.weapon!=='sword'||!tr||tr.actor!==player||tr.facing!==p.facing||time>=tr.duration)return p;
 const a=tr.from,u=clamp(time/tr.duration,0,1),q=u*u*(3-2*u);
 const point=(v,w)=>V(mix(v.x,w.x,q),mix(v.y,w.y,q));
 const turn=(v,w)=>{let d=w-v;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return v+d*q;};
 const out={...p,root:point(a.root,p.root),neck:point(a.neck,p.neck),hips:point(a.hips,p.hips),lean:mix(a.lean,p.lean,q),twist:mix(a.twist||0,p.twist||0,q),headTilt:mix(a.headTilt??a.lean*.25,p.headTilt??p.lean*.25,q),scarfTilt:mix(a.scarfTilt||0,p.scarfTilt||0,q),arms:{},legs:{}};
 const aw=a.weapons[0],bw=p.weapons[0],rotation=turn(aw.rotation,bw.rotation);
 for(const side of ['left','right']){
  const aa=a.arms[side],ba=p.arms[side],arm={};
  for(const k of ['shoulder','elbow','wrist','grip'])arm[k]=point(aa[k],ba[k]);
  if(side==='right')arm.gripAim=rotation+rig.weaponMetadata.sword.nativeAimAngleDeg*Math.PI/180;
  out.arms[side]=arm;const al=a.legs[side],bl=p.legs[side],leg={};for(const k of ['hip','knee','ankle'])leg[k]=point(al[k],bl[k]);out.legs[side]=leg;
 }
 out.weapons=[{...bw,grip:out.arms.right.grip,rotation,scale:mix(aw.scale,bw.scale,q),widthScale:mix(aw.widthScale||aw.scale,bw.widthScale||bw.scale,q)}];
 out.attackBehind=false;return out;
}
function input(name){if(!ready||player.hp<=0||kills===3)return;const p=player,m=motion();if(name==='jump'&&p.jumps<2&&!busy()){p.vy=p.jumps===0?-525:-465;p.ground=false;p.jumps++;start('jump');}else if(name==='down'&&p.ground&&p.y<GROUND){p.drop=.25;p.ground=false;p.jumps=1;p.y+=5;p.vy=65;start('fall');}else if(name==='dash'&&!busy()){start('dash');p.dashWindow=.38;}else if(name==='attack'){if(p.move==='dash'){start('dash_attack');return;}if(m.chain&&p.move.startsWith('attack')&&p.t>=m.chain[0]&&p.t<=m.chain[1]){p.queue=true;return;}if(!busy())start(!p.ground?'aerial':p.dashWindow>0?'dash_attack':'attack1');}else if(name==='charge'&&!busy())start(p.ground?'charged':'aerial');}
const map={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowDown:'down',s:'down',ArrowUp:'jump',w:'jump',' ':'jump',j:'attack',k:'dash',l:'charge',Shift:'block'};window.addEventListener('keydown',e=>{if(/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&e.key!=='Shift')return;const k=map[e.key]||map[e.key.toLowerCase()];if(!k)return;e.preventDefault();if(!keys.has(k)){keys.add(k);input(k)}});window.addEventListener('keyup',e=>{const k=map[e.key]||map[e.key.toLowerCase()];if(k)keys.delete(k)});window.addEventListener('blur',()=>keys.clear());document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(!keys.has(k)){keys.add(k);input(k)}b.classList.add('active')};const up=()=>{keys.delete(k);b.classList.remove('active')};b.onpointerup=up;b.onpointercancel=up;b.onlostpointercapture=up;});
function weaponChange(w){if(!engines[w])return;config.weapon=w;$('weapon').value=w;player.move='idle';swordTransition=null;start('idle');player.dashWindow=0;}
$('weapon').onchange=e=>weaponChange(e.target.value);$('gender').onchange=e=>{config.gender=e.target.value;config.eye=config.gender+'/face/eye_01';config.hair=config.gender==='female'?'female/hair/long':'male/hair/front_spiky';rebuild();};$('reset').onclick=reset;$('debug').onclick=()=>{debug=!debug;$('debug').setAttribute('aria-pressed',debug);$('debug').classList.toggle('active',debug)};$('ai').onclick=()=>{ai=!ai;$('ai').textContent='Enemy AI: '+(ai?'On':'Off');$('ai').setAttribute('aria-pressed',ai)};
$('import').onchange=async e=>{try{const v=JSON.parse(await e.target.files[0].text()),n={...defaultConfig};if(['male','female'].includes(v.gender))n.gender=v.gender;if(engines[v.weapon])n.weapon=v.weapon;for(const k of ['hairColor','eyeColor','skin'])if(/^#[0-9a-f]{6}$/i.test(v[k]))n[k]=v[k];if(v.hair==='none'||entries[v.hair]?.channel==='hair')n.hair=v.hair;if(entries[v.eye]?.channel==='eyes'&&v.eye.startsWith(n.gender+'/'))n.eye=v.eye;else n.eye=n.gender+'/face/eye_01';if(['none','scar','sigil'].includes(v.mark))n.mark=v.mark;if(['none','stubble','beard'].includes(v.beard))n.beard=v.beard;for(const [k,re] of [['chest',/^torso_/],['waist',/^waist_/],['boots',/^boot_.*screen_right$/],['gloves',/^glove_.*screen_right$/]])if(armor[v[k]]&&re.test(v[k]))n[k]=v[k];if(typeof v.scarf==='boolean')n.scarf=v.scarf;config=n;$('gender').value=n.gender;weaponChange(n.weapon);rebuild();notice='Hero preset imported';noticeTime=2;}catch(err){notice='Invalid hero preset';noticeTime=3;}e.target.value='';};
let notice='',noticeTime=0;
function groundPhysics(p,dt){const old=p.y;p.drop=Math.max(0,p.drop-dt);p.vy+=1420*dt;p.y+=p.vy*dt;p.ground=false;if(p.vy>=0){for(const f of [...platforms].sort((a,b)=>a.y-b.y)){if(f.y!==GROUND&&p.drop>0)continue;if(p.x>=f.x+7&&p.x<=f.x+f.w-7&&old<=f.y+.5&&p.y>=f.y){p.y=f.y;p.vy=0;p.ground=true;p.jumps=0;break;}}}if(p.y>GROUND){p.y=GROUND;p.vy=0;p.ground=true;p.jumps=0;}if(!p.ground&&p.jumps===0&&p.vy>30)p.jumps=1;}
function airOffset(m,t){return (m.airHeight||(m.air?60:0))*Math.sin(Math.PI*clamp(t/m.duration,0,1));}
function localOpts(t){return{gender:config.gender,move:player.move,elapsed:t,facing:player.facing};}
function worldCaps(m,t){return engine().activeCapsules(rig,localOpts(t),Math.max(0,t-stepMs)).map(c=>({a:{x:player.x+c.a.x*S,y:player.y+(c.a.y+airOffset(m,t))*S},b:{x:player.x+c.b.x*S,y:player.y+(c.b.y+airOffset(m,t))*S},radius:c.radius*S}));}
function hurtEnemy(e,m){const p=player;if(m.arcade)hitPause=Math.max(hitPause,m.damage>=40?65:config.weapon==='scythe'?48:33);e.hp=Math.max(0,e.hp-m.damage);e.flash=.22;e.wind=0;e.cd=Math.max(e.cd,.65);e.vx=m.pull?Math.sign(p.x-e.x)*Math.min(300,(m.pull||0)*5):p.facing*(m.knockback||0)*6;particles.push({x:e.x,y:e.y-74,text:'−'+m.damage,color:'#ffe2a1',life:.85});hitCount++;if(!e.hp){kills++;particles.push({x:e.x,y:e.y-88,text:'SOUL +1',color:'#a4e7ff',life:1.4});}}
function tick(ms){if(hitPause>0){hitPause=Math.max(0,hitPause-ms);return;}const dt=ms/1000,p=player;clock+=dt;noticeTime=Math.max(0,noticeTime-dt);p.inv=Math.max(0,p.inv-dt);p.dashWindow=Math.max(0,p.dashWindow-dt);const wasGround=p.ground;if(p.hp>0&&kills<3){const dir=Number(keys.has('right'))-Number(keys.has('left'));p.guard=keys.has('block')&&!busy();if(!busy()){if(dir)p.facing=dir;p.vx=dir*(p.guard?65:config.weapon==='dual'?255:config.weapon==='scythe'?205:230);let want=p.guard?'block':!p.ground?(p.vy<0?'jump':'fall'):dir?'run':'idle';if(p.move!==want&&!(p.move==='land'&&p.t<motion().duration&&!dir))start(want);}else p.vx=p.move==='dash'?p.facing*550:p.move==='dash_attack'?p.facing*180:(!p.ground?dir*100:0);p.x=clamp(p.x+p.vx*dt,24,W-24);groundPhysics(p,dt);if(!wasGround&&p.ground&&!busy())start('land');}else{p.vx=0;if(!p.ground)groundPhysics(p,dt);}
 let m=motion();p.t=Math.min(p.t+ms,m.duration);hitboxes=m.active&&p.hp>0?worldCaps(m,p.t):[];for(const e of enemies){if(!e.hp||p.hit.has(e.id))continue;if(hitboxes.some(c=>engine().capsuleHitsCircle(c,{x:e.x,y:e.y-47,radius:e.r}))){p.hit.add(e.id);hurtEnemy(e,m);}}
 if(p.t>=m.duration){if(p.move==='death'){}else if(p.queue&&m.chain){start('attack'+(Number(p.move.slice(6))+1));}else if(m.loop)p.t=0;else start(p.ground?'idle':'fall');}
 for(const e of enemies){e.flash=Math.max(0,e.flash-dt);e.cd=Math.max(0,e.cd-dt);if(!e.hp)continue;const f=platforms.find(q=>q.y===e.home&&e.x>=q.x-40&&e.x<=q.x+q.w+40)||platforms[0];e.x=clamp(e.x+e.vx*dt,f.x+e.r,f.x+f.w-e.r);e.vx*=Math.exp(-7*dt);if(!ai||p.hp<=0||kills===3){e.wind=0;continue;}const dx=p.x-e.x,same=Math.abs(p.y-e.y)<52;if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.cd=1.35;if(Math.abs(p.x-e.x)<77&&Math.abs(p.y-e.y)<55&&p.inv<=0){const blocked=p.guard&&Math.sign(e.x-p.x)===p.facing;let dmg=blocked?3:13;p.hp=Math.max(0,p.hp-dmg);p.inv=.7;particles.push({x:p.x,y:p.y-105,text:blocked?'GUARD −3':'−13',color:blocked?'#b7dfff':'#ff8a88',life:.8});if(!p.hp)start('death');else if(!blocked){p.x=clamp(p.x+Math.sign(p.x-e.x)*19,24,W-24);start('hurt');}}}}else if(same&&Math.abs(dx)<280){if(Math.abs(dx)>53)e.x=clamp(e.x+Math.sign(dx)*64*dt,f.x+e.r,f.x+f.w-e.r);else if(e.cd<=0)e.wind=.48;}}
 for(const f of particles){f.y-=33*dt;f.life-=dt;}for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0)particles.splice(i,1);
}
function path(pts,fill,stroke){ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function background(){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1b2537');g.addColorStop(.6,'#33434c');g.addColorStop(1,'#151f29');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='#c7d6e81c';ctx.beginPath();ctx.arc(770,90,57,0,Math.PI*2);ctx.fill();for(let i=0;i<9;i++){let x=i*125-25,h=70+(i*43%105);ctx.fillStyle='#101b2a77';ctx.fillRect(x,180-h,86,265+h);ctx.fillRect(x+12,155-h,62,30);ctx.beginPath();ctx.moveTo(x+8,155-h);ctx.lineTo(x+44,105-h);ctx.lineTo(x+80,155-h);ctx.fill();}for(let i=0;i<7;i++){let x=i*150+10;ctx.fillStyle='#18252f';ctx.strokeStyle='#53605d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,410);ctx.lineTo(x,140);ctx.quadraticCurveTo(x+53,58,x+106,140);ctx.lineTo(x+106,410);ctx.fill();ctx.stroke();ctx.fillStyle='#8ba8ab15';ctx.fillRect(x+46,151,10,205);}for(let i=0;i<14;i++){let x=(i*137+clock*8)%W,y=70+(i*79%300);ctx.fillStyle='#b9dfcb44';ctx.fillRect(x,y,2,2);}for(const f of platforms){ctx.fillStyle='#555c55';ctx.fillRect(f.x,f.y,f.w, f.y===GROUND?42:24);ctx.strokeStyle='#303b3e';ctx.lineWidth=1;for(let y=f.y+5;y<f.y+24;y+=9){ctx.beginPath();ctx.moveTo(f.x,y);ctx.lineTo(f.x+f.w,y);ctx.stroke();for(let x=f.x+(y%2?12:0);x<f.x+f.w;x+=32){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+9);ctx.stroke();}}ctx.fillStyle='#769371';ctx.fillRect(f.x,f.y,f.w,5);ctx.fillStyle='#8fa98a';ctx.fillRect(f.x,f.y,f.w,1);}}
function bar(x,y,w,h,ratio,color){ctx.fillStyle='#10131f';ctx.fillRect(x,y,w,h);ctx.fillStyle=color;ctx.fillRect(x+1,y+1,Math.max(0,(w-2)*ratio),h-2);ctx.strokeStyle='#d7cde33d';ctx.strokeRect(x,y,w,h);}
function enemyDraw(e){if(!e.hp)return;let x=e.x,y=e.y;ctx.save();ctx.translate(x,y);ctx.fillStyle='#0b13236b';ctx.beginPath();ctx.ellipse(0,0,33,5,0,0,7);ctx.fill();let b=Math.sin(clock*4+e.id)*2;ctx.translate(0,b);const g=ctx.createRadialGradient(-9,-65,2,0,-45,42);g.addColorStop(0,e.flash?'#ffffff':'#a5dbd4');g.addColorStop(.45,e.wind?'#ed9a74':'#55a9b3');g.addColorStop(1,'#284b70');ctx.fillStyle=g;ctx.strokeStyle=e.wind?'#ffc071':'#182941';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-29,-7);ctx.quadraticCurveTo(-44,-24,-26,-54);ctx.quadraticCurveTo(-21,-83,0,-76);ctx.quadraticCurveTo(27,-88,31,-47);ctx.quadraticCurveTo(41,-17,29,-7);ctx.quadraticCurveTo(0,1,-29,-7);ctx.fill();ctx.stroke();path([[-12,-73],[-20,-93],[-2,-84],[7,-72]],'#5d9e8b','#274c55');ctx.fillStyle='#172a3b';ctx.beginPath();ctx.ellipse(-10,-48,4,7,0,0,7);ctx.ellipse(10,-48,4,7,0,0,7);ctx.fill();ctx.fillStyle='#dcf5e6';ctx.fillRect(-11,-52,2,3);ctx.fillRect(9,-52,2,3);ctx.strokeStyle='#214359';ctx.beginPath();ctx.arc(0,-38,7,0,Math.PI);ctx.stroke();ctx.restore();bar(x-28,y-101,56,6,e.hp/e.max,'#e2a85e');if(e.wind){ctx.font='bold 14px system-ui';ctx.fillStyle='#ffbf71';ctx.textAlign='center';ctx.fillText('!',x,y-107);}if(debug){ctx.beginPath();ctx.arc(x,y-47,e.r,0,7);ctx.strokeStyle='#ffb962';ctx.lineWidth=1;ctx.stroke();}}
function arcadeFrameTime(m,t){
 if(!m.arcade)return t;const u=clamp(t/m.duration,0,1);const authored=(config.weapon==='sword'?swordCuts:slashClips[config.weapon])?.[player.move];if(authored){let i=authored.length-1;while(i>0&&authored[i][0]>u+1e-8)i--;return m.duration*authored[i][0];}let i=m.keys.length-1;
 while(i>0&&m.keys[i][0]>u)i--;
 // Hold authored key frames, with one breakdown during a long return to idle.
 const a=m.keys[i],b=m.keys[i+1];if(b&&b[0]-a[0]>.15&&i>0&&u>a[0]+(b[0]-a[0])*.55&&a.slice(1).some((v,j)=>v!==b[j+1]))return m.duration*(a[0]+(b[0]-a[0])*.55);
 return m.duration*a[0];
}
function drawArcadeFrame(m,t){
 const time=arcadeFrameTime(m,t),key=config.weapon+'/'+player.move+'/'+time.toFixed(4);
 let sprite=arcadeFrames.get(key);if(!sprite){
  sprite=canvas(480,390);const g=sprite.getContext('2d');g.translate(240,315);
  render(g,rig,imgs,engine().pose(rig,{...localOpts(time),facing:1}));
  if(arcadeFrames.size>=84)arcadeFrames.delete(arcadeFrames.keys().next().value);
  arcadeFrames.set(key,sprite);
 }
 ctx.save();ctx.scale(player.facing,1);ctx.drawImage(sprite,-240,-315);ctx.restore();
}
function swingRibbon(m,t){
 if(debug||!m.swing||!m.active||t<m.active[0]||t>m.active[1]+65)return;
 const md=rig.weaponMetadata[config.weapon],lo=Math.max(m.active[0],t-55),hi=Math.min(t,m.active[1]);if(hi<=lo)return;
 const pts=[];for(let i=0;i<=9;i++){const time=mix(lo,hi,i/9),p=engine().pose(rig,localOpts(time)),w=p.weapons[0],g=md.grips.primary,tip=md.aimReference,d=sub(tip,g);
 const at=q=>{const v=add(w.grip,rot(mul(d,w.scale*q),w.rotation));return V(v.x*p.facing,v.y);};
 pts.push([at(config.weapon==='scythe'?.64:.48),at(1.08)]);}
 ctx.save();const fade=1-clamp((t-m.active[1])/65,0,1);for(let i=1;i<pts.length;i++){ctx.globalAlpha=fade*(i/pts.length)**2*.64;ctx.fillStyle=config.weapon==='scythe'?'#d6fbff':'#f0f5ff';ctx.beginPath();for(const [j,q] of [pts[i-1][0],pts[i-1][1],pts[i][1],pts[i][0]].entries())j?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);ctx.closePath();ctx.fill();}ctx.restore();
}
function draw(){background();const p=player,m=motion();for(const e of enemies)enemyDraw(e);ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#10132177';if(p.ground){ctx.beginPath();ctx.ellipse(0,0,26,5,0,0,7);ctx.fill();}const fluid=config.weapon==='sword'&&smoothSwordMoves.has(p.move),rt=fluid&&hitPause===0?Math.min(m.duration,p.t+acc):p.t;ctx.translate(0,airOffset(m,m.arcade&&!debug&&!fluid?arcadeFrameTime(m,p.t):rt)*S);ctx.scale(S,S);if(p.inv>0&&Math.floor(p.inv*20)%2)ctx.globalAlpha=.65;let po=engine().pose(rig,localOpts(rt));if(fluid)po=blendSwordTransition(po,rt);swingRibbon(m,rt);if(m.arcade&&!debug&&!fluid)drawArcadeFrame(m,p.t);else render(ctx,rig,imgs,po,{debug});ctx.restore();if(hitboxes.length&&(debug||!m.swing)){ctx.lineCap='round';ctx.lineWidth=debug?3:5;ctx.strokeStyle=debug?'#ff8f76':'#b5c9f6a0';for(const c of hitboxes){ctx.beginPath();ctx.moveTo(c.a.x,c.a.y);ctx.lineTo(c.b.x,c.b.y);ctx.stroke();}ctx.lineCap='butt';}for(const f of particles){ctx.save();ctx.globalAlpha=Math.min(1,f.life*3);ctx.fillStyle=f.color;ctx.textAlign='center';ctx.font='bold 17px system-ui';ctx.shadowColor='#101322';ctx.shadowBlur=5;ctx.fillText(f.text,f.x,f.y);ctx.restore();}ctx.fillStyle='#101422c9';ctx.fillRect(12,11,245,59);ctx.fillStyle='#eee8ff';ctx.font='bold 12px system-ui';ctx.textAlign='left';ctx.fillText('SOULBEARER   •   LV 1',22,29);bar(22,37,224,13,p.hp/150,'#ca526a');ctx.fillStyle='#fff';ctx.font='11px system-ui';ctx.fillText(p.hp+' / 150 HP',30,47);ctx.fillStyle='#c9c5d9';ctx.fillText(config.weapon==='dual'?'Dual blades':config.weapon==='sword'?'Sword':'Scythe',22,62);ctx.textAlign='right';ctx.font='bold 15px system-ui';ctx.fillStyle='#e7d5ff';ctx.fillText('SOULS  '+kills+' / 3',W-20,28);ctx.font='12px system-ui';ctx.fillText('Hits '+hitCount,W-20,47);if(m.chain&&p.t>=m.chain[0]&&p.t<=m.chain[1]){ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.fillStyle='#ffda96';ctx.fillText(p.queue?'NEXT HIT QUEUED':'ATTACK AGAIN',p.x,p.y-150);}if(kills===3||p.hp<=0){ctx.fillStyle='#0b0d1cbc';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#ead7ff';ctx.font='bold 32px system-ui';ctx.fillText(kills===3?'ARENA CLEARED':'DEFEATED',W/2,H/2-5);ctx.font='16px system-ui';ctx.fillText('Reset to try another build',W/2,H/2+24);}if(noticeTime>0){ctx.fillStyle='#fff';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText(notice,W/2,25);}$('status').textContent=m.label+' · '+engine().phase(p.move,p.t)+(p.queue?' · Next combo queued':'')+'  |  '+(p.ground?'Grounded':'Airborne · '+p.jumps+'/2 jumps');}
function frame(now){if(!last)last=now;acc+=Math.min(80,now-last);last=now;while(acc>=stepMs){tick(stepMs);acc-=stepMs;}draw();}
window.arena={get ready(){return ready},get state(){return {motionRevision:'sword-fluid-v9',player:{...player,hit:[...player.hit]},enemies:enemies.map(e=>({...e})),kills,hitCount,config:{...config}}},reset,input};
Promise.all([...Object.entries(sources).map(async([k,v])=>base[k]=await image(v)),...Object.entries(entries).map(async([k,v])=>assets[k]={source:await image(v.source),mask:await image(v.mask)}),...Object.entries(armor).map(async([k,v])=>equipped[k]=await image(v.source))]).then(()=>{ready=true;rebuild();new Phaser.Game({type:Phaser.CANVAS,parent:'stage',width:W,height:H,backgroundColor:'#10111b',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:{create(){this.textures.addCanvas('arena-frame',ctx.canvas);this.add.image(0,0,'arena-frame').setOrigin(0);draw();},update(time){frame(time);}}})}).catch(e=>$('status').textContent='Asset loading failed: '+e.message);

}
