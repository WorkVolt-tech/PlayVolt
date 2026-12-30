// Shared pieces for the gothic creature sprites (see core/clay.js). Appearance only.
import {rampOf} from '../core/clay.js';
export const col=c=>rampOf(c),cloth=c=>rampOf(c,true),flat=c=>rampOf(c,false,true);
export const fold=(f,p=0,b=.42,a=.28)=>(u,v)=>b+a*Math.sin(u*f+p+v*2.2)+.18*u-.06*v;
export const lit=(b=.22,k=.6)=>(u,v)=>b+k*u-.16*v;
export const dome=(k=0)=>(u,v)=>.3+k+.6*Math.sin(Math.min(1,u*1.12)*2.1)-.42*v;
export const ball=(c,x,y,q,ramp,k=0)=>c.limb([x,y],q,[x,y],q,ramp,k);
// same walk cycle and floor contact as enemy.js legs()
export function stance(e,w,len=15,hip=13){
  const moving=Math.abs(e.vx)>.25&&e.onGround,ph=e.animT*.22,s=moving?Math.sin(ph)*6:-4,up=k=>moving?Math.max(0,k)*3:0,floor=e.h/(2*e.size),lean=e.type.hurtLean||0;
  return [[moving?-s:4,up(-Math.cos(ph))],[s,up(Math.cos(ph))]].map(([x,lift])=>{const foot=floor-(x*Math.sin(lean)+w/2)/Math.cos(lean)-lift;return {knee:[x*.5+2,hip+(foot-hip)*.5+(len-(floor-hip))*.12],foot:[x,foot]};});
}
// far leg, then near leg: thigh, tall boot or greave, foot
export function legPair(c,e,{len=15,hip=13,w=3,thigh,boot,trim=null,gap=2.4,toe=5}){
  stance(e,w*1.4,len,hip).forEach(({knee,foot},i)=>{const k=i?0:-.2,x=i?-gap:gap,K=[knee[0]+x*.5,knee[1]],F=[foot[0]+x*.4,foot[1]];
    c.limb([x*.7,hip],w,K,w*.8,thigh,k);c.limb(K,w*.92,[F[0],F[1]-1],w*.66,boot,k);c.limb([F[0]-.4,F[1]],w*.7,[F[0]+toe,F[1]+w*.12],w*.46,boot,k,true);
    if(trim){c.limb([K[0]+.4,K[1]],w*.9,[K[0]+.5,K[1]+.2],w*.86,trim,k+.05);}});
}
export function bone(c,a,b,q,ramp,k=0){c.limb(a,q,b,q,ramp,k);ball(c,...a,q+.8,ramp,k);ball(c,...b,q+.8,ramp,k);}
// sword from the grip along angle a; len is the full reach
export function sword(c,x,y,a,len,w,steel,guard,live){
  c.save();c.translate(x,y);c.rotate(a);const s=col(live?'#f6eedc':steel),g=col(guard),t=Math.min(9,len*.3);
  c.limb([-6,0],1.4,[2,0],1.4,col('#5a3220'));ball(c,-6.6,0,1.9,g);
  c.shape([[2,-w],[len-t,-w*.84],[len,0],[len-t,w*.84],[2,w]],s,.44);c.shape([[2,-w],[len-t,-w*.84],[len,0],[2,0]],s,.88,true);c.line([5,.2],[len-t-2,.2],s,1);
  c.limb([1.4,-w-3],1.3,[1.4,w+3],1.3,g);c.restore();
}
export function tatter(x0,x1,y,n,deep,sway=0){const p=[];for(let i=0;i<=n;i++)p.push([x1+(x0-x1)*i/n+sway*(.4+.6*i/n),y-(i%2)*deep]);return p;}
