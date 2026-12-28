// Body language for enemies and bosses. Appearance only: read from the attack state every view
// already has, with no clocks, randomness or memory, so solo and co-op show the same pose.
// No timing, hitbox, hurtbox, aim or movement value is changed here.
import {glow} from '../core/glow.js';
const out=t=>1-(1-t)*(1-t),soft=t=>t*t*(3-2*t),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const REST={g:0,o:0};
// One rhythm for every attack: g = gathering (wind-up), o = released. It never jumps between
// wind-up, strike and recovery: gather to 1, hand over to o, hold a moment, then settle to rest.
export function beat(e){
  const a=e.atk,p=clamp(e.prog||0,0,1);if(!a||e.dead)return REST;
  if(e.state==='windup')return {g:out(Math.min(1,p/.85)),o:0};
  if(e.state==='active'){const q=out(Math.min(1,p*Math.max(1,a.active/160)));return {g:1-q,o:q};}
  if(e.state==='recover')return {g:0,o:p<.2?1:1-soft((p-.2)/.8)};
  return REST;
}
// A value (angle, position, size) at rest, fully wound up, and at the release.
export function mix(e,rest,wind,hit){const {g,o}=beat(e);return rest+(wind-rest)*g+(hit-rest)*o;}
export const mix2=(e,rest,wind,hit)=>[mix(e,rest[0],wind[0],hit[0]),mix(e,rest[1],wind[1],hit[1])];
// swing = blade arc, strike = other blow, rush = charge, dive or leap (these hurt by touch);
// cast = magic, thrown and shot attacks, whose damage comes from what they send out.
export function kindOf(e){const a=e.atk;return !a||e.state==='chase'?'':a.swing?'swing':a.dmg===0?'cast':a.active>250?'rush':a.dmg>0?'strike':'cast';}
// Light gathering at a hand, mouth or weapon tip: 0..1, brightest at the release.
export function charge(e){const {g,o}=beat(e);return kindOf(e)==='cast'?(e.state==='recover'?Math.max(0,o*2-1)*.5:g*.8+o):0;}
export function spell(e,x,y,col,r=12){const k=charge(e);if(k>.06)glow(x,y,col,r*(.35+.65*k),.8*k);}
export const between=(a,b,bend=0)=>{const x=b[0]-a[0],y=b[1]-a[1];return [(a[0]+b[0])/2-y*bend,(a[1]+b[1])/2+x*bend];};
// wings: base beat, raised for the wind-up, snapped through at the release
export const batFlap=e=>mix(e,Math.sin(e.animT*.35)*.55,.8,kindOf(e)==='rush'?.9:-.7);
export const gargoyleFlap=e=>mix(e,Math.sin(e.animT*.2)*.3,.7,kindOf(e)==='rush'?-.9:-.6);
// The whole figure: breathing, walking bounce and lean, then coil and thrust with each attack.
// Ground figures move around their feet, which stay planted; flyers tilt around their centre.
export function carry(c,e){
  if(e.dead||e.frozen>0)return;
  const {g,o}=beat(e),kind=kindOf(e),k=kind==='swing'?.3:1,H=e.h/(e.size||1),vx=(e.vx||0)*(e.dir||1),flinch=e.hitFlash>0?(e.isBoss||e.type.armor?.4:1):0;
  if(e.type.flying){
    const a=Math.min(1,50/H),tilt=clamp(vx*.035,-.12,.14)*(1-g-o)+(-.2*g+(kind==='rush'?.12:.24)*o)*a*k-flinch*.14;
    c.translate((-3*g+4*o)*k,(-2.5*g+1.5*o)*k);c.rotate(tilt);const q=1+(.05*g-.02*o)*k;c.scale(q,q);return;
  }
  const floor=H/2,reach=clamp(H*.15,5,11),walk=e.onGround?Math.min(1,Math.abs(vx)/.6):0,t=e.animT;
  const breath=Math.sin(t*.075)*.9*(1-walk)+Math.cos(t*.44)*.9*walk;
  const lean=(clamp(vx*.9,-2,3.5)*(1-g-o)+reach*k*(1.15*o-.95*g)-flinch*4)/H,sy=1+breath/H*(1-g-o)+(-.07*g+.045*o)*k,sx=1+(1-sy)*.5;
  c.transform(sx,0,-lean*sy,sy,lean*sy*floor,floor*(1-sy));
}
