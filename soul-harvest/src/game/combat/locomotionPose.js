// Visual-only locomotion for the shared hero renderer (solo, party, authority).
// Pure functions of already-synchronized pose values: no clocks, no mutation,
// so every client draws the same pose. Never used for aim, hitboxes or reach.
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};

// Fraction of the cycle a foot spends planted. The body covers TAU/.085 px per
// cycle, so a running foot must leave the ground early or it visibly skates.
export const stanceShare=speed=>mix(.54,.36,smooth(speed));

// One foot: [x, ankle y, boot pitch]. Positive pitch points the toe down.
// Heel strike -> flat -> heel peels off -> knee drives through -> next strike.
export function strideFoot(phase,speed){
  const u=((phase/TAU+.25)%1+1)%1,duty=stanceShare(speed),reach=mix(8.5,10.8,speed);
  if(u<duty){
    const t=u/duty,peel=smooth((t-.55)/.45);
    return [reach*(1-2*t),19-3.2*peel,mix(-.24*(1-smooth(t/.22)),.62,peel)];
  }
  const t=(u-duty)/(1-duty),t2=t*t,t3=t2*t;
  // Hermite: leaves and meets the ground still moving backward (follow-through).
  const m=-2*reach/duty*(1-duty)*.35;
  const x=-reach*(2*t3-3*t2+1)+m*(t3-2*t2+t)+reach*(3*t2-2*t3)+m*(t3-t2);
  const lift=mix(5,8.5,speed)*Math.sin(Math.PI*Math.pow(t,.82));
  return [x,19-3.2*(1-smooth(t/.4))-lift,mix(.62+.3*Math.sin(Math.PI*clamp(t/.5)),-.24,smooth((t-.25)/.7))];
}

// Lowest just after each foot takes the weight, highest between steps.
export const strideBob=phase=>-(1-Math.cos(2*phase+.9))*.9;
// Near-side swing, opposite the near leg: +1 hand forward, -1 hand back.
export const armSwing=phase=>Math.sin(phase);
// Rise/fall blend for the jump apex: 0 rising, 1 falling, no pop at vy = 0.
export const fallBlend=vy=>smooth((vy+2.6)/5.2);
// Braking or backpedalling: moving against the facing direction.
export const brakeAmount=(vx,dir)=>smooth((-vx*dir-.3)/2.4);

// Upper-body rotation about the hips.
export function bodyTilt({grounded,phase=0,mix:run=0,lean=0,vy=0,brake=0,landing=0}){
  if(!grounded)return mix(.09,-.05,fallBlend(vy));
  return lean*(1-brake)+run*(.03+.028*Math.sin(2*phase-.4))-.17*brake+.12*landing;
}
