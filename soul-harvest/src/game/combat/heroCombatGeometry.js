// Original hero grip and articulated whip geometry, independent of renderer.
export const SHOULDER = { x: 2.2, y: -10.6 }, ARM = 19;            // drawn arm: a relaxed hand hangs at the pants pocket
export const HIT_ARM = 15, HIT_FAR_ARM = 14.4;                       // reach used for attack hitboxes (kept as tuned)
// how far the hand sits from the shoulder for a given arm angle: the full length when hanging down (pocket),
// a little less pointing forward or up (a working arm keeps a slight bend instead of locking out straight)
export const reachAt = (a, base = HIT_ARM) => base + 4 * Math.max(0, Math.sin(a));
export const FAR_SHOULDER = { x: -3.6, y: -12.2 }, FAR_ARM = 18.4, OFF_DAGGER = 17;   // off hand (second dagger)
export const LIFT = 9;   // the upper body sits this far up from the old layout: longer legs

export const ARM_SEG = 11.6, ARM_REACH = ARM_SEG * 2 - .02;
export function reachableHand(sh, hand) {
  const dx=hand[0]-sh[0], dy=hand[1]-sh[1], d=Math.hypot(dx,dy);
  return d<=ARM_REACH ? hand : [sh[0]+dx*ARM_REACH/d,sh[1]+dy*ARM_REACH/d];
}

const whip01 = n => Math.max(0,Math.min(1,n));
const whipSmooth = n => {n=whip01(n);return n*n*(3-2*n);};
const whipMix = (a,b,k) => a+(b-a)*k;
const whipHandMix=(a,b,k)=>[whipMix(a[0],b[0],k),whipMix(a[1],b[1],k)];
function whipHandMotion(atk,ang,ext,len,runPhase=0,running=false) {
  // The weapon arm counter-swings against the free arm, with a lagging wrist.
  const stride=running?Math.sin(runPhase):0;
  const idleHand=running?[3.2-9*stride,2.8-3*Math.abs(stride)]:[5.5,3.4];
  const idleAngle=running?1.64+.36*Math.sin(runPhase-.65):1.48;
  const idle={hand:idleHand,angle:idleAngle,extension:0,draw:0,bend:0,snap:0,sway:running?Math.sin(runPhase-.9)*5:0,drag:running?5:0,active:false};
  if(!atk||atk.def.id==='plunge')return idle;
  const d=atk.def,t=atk.t;
  const style=d.whipStyle || (d.id==='air'?'helicopter':d.id==='tech'&&Math.abs(d.to-d.from)>5.5?'spin':'underhand');
  if(style==='spin'){
    const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)),turn=d.to-d.from;
    const wind=whipSmooth(t/Math.max(1,d.a0)),recover=whipSmooth((t-d.a1)/Math.max(1,d.dur-d.a1));
    // Five full sweeps with an explosive opening, continuous recovery (no reverse spin).
    const a=t<d.a0?whipMix(idleAngle,d.from,wind):t<=d.a1?d.from+turn*k:whipMix(d.to,idleAngle+Math.round((d.to-idleAngle)/(Math.PI*2))*Math.PI*2,recover);
    const extension=t<d.a0?whipSmooth((t/Math.max(1,d.a0)-.48)/.52):t<=d.a1?1:1-recover;
    const drive=t<d.a0?wind:t<=d.a1?1:1-recover;
    return {hand:whipHandMix(idleHand,[7+Math.cos(a)*8,-9+Math.sin(a)*7],drive),angle:a,extension,draw:0,sway:0,snap:Math.max(0,1-k*4),active:t>=d.a0&&t<=d.a1,style};
  }
  if(style==='overhand'||style==='helicopter'){
    const air=style==='helicopter', raised=air?[6,-28]:[-4,-28], front=air?raised:[16.8,-7.6];
    const startAngle=air?0:-2.65, endAngle=air?Math.PI*2:.12;
    const make=(hand,angle,extension,draw,snap,active,flat=1)=>({hand,angle,extension,draw,bend:0,snap,sway:0,active,flat,style});
    if(t<d.a0){
      const k=whip01(t/Math.max(1,d.a0)), lift=whipSmooth(k/.55), drive=whipSmooth((k-.55)/.45);
      // Raise the actual fist above the hood, then drive it forward.
      // The air strike holds the fist high while the cord circles it.
      const hand=k<.55?whipHandMix(idleHand,raised,lift):whipHandMix(raised,front,drive);
      const angle=k<.55?whipMix(idleAngle,startAngle,lift):whipMix(startAngle,air?0:endAngle,drive);
      return make(hand,angle,whipSmooth((k-.66)/.34),lift*(1-drive),0,false,air?whipMix(1,.24,lift):1);
    }
    if(t<=d.a1){
      const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)),settle=whipSmooth(k);
      if(air)return make([raised[0]+Math.sin(k*2*Math.PI)*1.6,raised[1]+(1-Math.cos(k*2*Math.PI))*.9],k*2*Math.PI,1,0,.65,true,.24);
      return make([front[0]-1.2*settle,front[1]+.6*settle],endAngle+.045*settle,1,0,1-settle,true);
    }
    const k=whip01((t-d.a1)/Math.max(1,(d.dur||d.a1+120)-d.a1)),rel=whipSmooth(k);
    return make(whipHandMix(air?raised:[front[0]-1.2,front[1]+.6],idleHand,rel),
      whipMix(air?endAngle:endAngle+.045,air?idleAngle+Math.PI*2:idleAngle,rel),1-rel,0,0,false,air?whipMix(.24,1,rel):1);
  }
  // Directional moves still have their distinct targets. Normal combo
  // strikes never swing over the head.
  const aimedUp=d.id==='up', aimedDown=d.id==='crouch';
  const target=aimedUp?-.88:aimedDown?.17:.035;
  const back=[-9,-4.2],backAngle=2.65;
  const front=[16.8,aimedUp?-11.5:aimedDown?-3.4:-7.6];
  if(t<d.a0){
    const k=whip01(t/Math.max(1,d.a0)),draw=whipSmooth(k/.48),drive=whipSmooth((k-.48)/.52);
    const hand=whipHandMix(whipHandMix(idleHand,back,draw),front,drive);
    const angle=whipMix(whipMix(idleAngle,backAngle,draw),target,drive);
    return {hand,angle,extension:whipSmooth((k-.63)/.37),draw:draw*(1-drive),bend:0,snap:0,sway:0,active:false};
  }
  if(t<=d.a1){
    const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)), settle=whipSmooth(k);
    return {hand:[front[0]-1.2*settle,front[1]+.6*settle],angle:target+.045*settle,
      extension:1,draw:0,bend:0,snap:1-settle,sway:0,active:true};
  }
  const k=whip01((t-d.a1)/Math.max(1,(d.dur||d.a1+120)-d.a1)),rel=whipSmooth(k);
  return {hand:whipHandMix([front[0]-1.2,front[1]+.6],idleHand,rel),
    angle:whipMix(target+.045,idleAngle,rel),extension:1-rel,draw:0,bend:0,snap:0,sway:0,active:false};
}
// The hand leads; each successive joint follows an earlier wrist direction.
// No underlying Bezier cord: this articulated polyline is the weapon itself.
export function whipMotion(atk,ang,ext,len,runPhase=0,running=false){
  return {...whipHandMotion(atk,ang,ext,len,runPhase,running),
    def:atk?.def||null,time:atk?.t||0,runPhase,running};
}
const WHIP_JOINTS=20;
export function whipChain(hx,hy,ang,len,motion){
  const m=motion||{extension:0,draw:0,sway:0};
  const flat=m.flat||1,extension=whip01(m.extension||0),span=Math.max(0,len-4),step=span/WHIP_JOINTS;
  const A=[hx+Math.cos(ang)*4,hy+Math.sin(ang)*4*flat],nodes=[A];
  // At rest the extra chain is gathered at the grip; feed it out as the wrist
  // drives. Every exposed link has its own orientation and a bounded length.
  const exposed=span*extension;
  const air=m.style==='helicopter',spin=m.style==='spin',over=m.style==='overhand';
  for(let i=0;i<WHIP_JOINTS;i++){
    const u=(i+.5)/WHIP_JOINTS;
    const lag=(spin?24:air?58:over?48:44)*u;
    const delayed=m.def?whipHandMotion({def:m.def,t:Math.max(0,m.time-lag)},0,0,len):m;
    // At the end of the windup, the proximal links snap forward before the tip.
    // During recovery the tip keeps moving after the hand starts to relax.
    const slack=1-whip01(delayed.extension||0);
    const phase=m.running?(m.runPhase||0)-u*2.3:0;
    const hang=1.58+(m.running?.36+.29*Math.sin(phase):.12)+.19*Math.sin(u*Math.PI);
    const drawAngle=delayed.angle??ang;
    let a=m.def?whipMix(hang,drawAngle,1-slack*.78):whipMix(hang,drawAngle,extension);
    if(m.def&&delayed.draw>0){
      // Load the tail behind the hand before the forward crack.
      const back=over?-2.55:2.62;
      a=whipMix(a,back,whip01(delayed.draw)*(.35+.55*u));
    }
    if(m.def&&extension>0){
      const t=m.time-m.def.a0,travel=t/Math.max(1,m.def.a1-m.def.a0);
      const envelope=Math.max(0,1-Math.abs(travel-.25)/.8);
      const wave=Math.sin((travel*1.4-u)*Math.PI*2)*.20*u*envelope;
      a+=wave;
    }
    const l=Math.max(0,Math.min(step,exposed-i*step)),last=nodes[nodes.length-1];
    nodes.push([last[0]+Math.cos(a)*l,last[1]+Math.sin(a)*l*flat]);
  }
  const D=nodes[nodes.length-1];
  const point=u=>{
    const n=whip01(u)*Math.min(WHIP_JOINTS,step>0?exposed/step:0),j=Math.min(WHIP_JOINTS-1,Math.floor(n));
    return whipHandMix(nodes[j],nodes[j+1],n-j);
  };
  return {A,D,nodes,point,exposed};
}
// World-space chain follows the same fitted grip and body transforms as drawHero.
export function whipWorldPose(p,d,time,len){
  const m=whipMotion({def:d,t:time},0,0,len),ext=p.moveExt?p.moveExt(d,time):0;
  const [hx,hy]=reachableHand([SHOULDER.x-1+ext*.3,SHOULDER.y-3.5],m.hand);
  const curve=whipChain(hx,hy,m.angle,len,m),angle=(p.lean||0)+(p.flip>0?(1-p.flip)*Math.PI*2:0);
  const c=Math.cos(angle),s=Math.sin(angle),sq=p.squash||0,upY=(p.crouchAmt||0)*11.5-LIFT;
  const points=[];
  for(let i=0;i<=WHIP_JOINTS*2;i++){
    const j=Math.min(WHIP_JOINTS-1,Math.floor(i/2)),[x,y0]=whipHandMix(curve.nodes[j],curve.nodes[j+1],i/2-j),y=y0+upY;
    const rx=(c*x-s*y)*(1+sq*.22),ry=19+(s*x+c*y-19)*(1-sq*.22);
    points.push(p.x+p.dir*rx,p.y+ry);
  }
  return {x:p.x,y:p.y,a:m.angle+angle,time,points};
}

export const HERO_BLADE_GEOMETRY={LIFT,HIT_ARM,HIT_FAR_ARM,OFF_DAGGER,SHOULDER,FAR_SHOULDER};

export function bazookaMount(ang) {
  const c=Math.cos(ang), s=Math.sin(ang);
  return [1.6+6*c+3.6*s, -14.6+6*s-3.6*c];
}
export function bazookaMuzzle(ang) {
  const [x,y]=bazookaMount(ang);
  return [x+29*Math.cos(ang),y+29*Math.sin(ang)];
}

 // Staff art extends 16 units below its origin and 40 above. Slide the
 // entire unchanged staff along its own shaft through the fitted hand.
 // Grounded carry targets the bottom of the shaft (not the grip) at feet level.
 export function staffCarryOrigin(hx,hy,angle,bodyY,grounded,wall=false){
  const c=Math.cos(angle),s=Math.sin(angle);
  const shift=wall?0:grounded&&s<-.25?Math.max(-12,Math.min(25,(17-bodyY-hy)/(-s)-16)):8;
  const x=hx-c*shift,y=hy-s*shift;
  return {x,y,shift,bottomY:bodyY+y-16*s,tipY:bodyY+y+43*s};
 }
