import type {Ball} from '../shared/simulation';
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
// Stylized vertical camera: world coordinates remain authoritative and untouched.
// A bounded nonlinear scale keeps high kicks visible without obscuring the field.
export function ballPerspective(ball:Ball){
 const h=clamp(Number.isFinite(ball.height)?ball.height!:0,0,20);
 const lift=ball.flight||ball.holder?h:0;
 const scale=ball.flight?1+1.8*lift/(lift+2.8):ball.holder?.88+.25*lift/(lift+1):.78;
 // True overhead: flight stays above its actual ground coordinates. Height changes size/shadow, not the landing point.
 const offset=ball.flight?0:ball.holder?lift*1.6:0;
 return {scale,offset,shadowScale:1+lift*.045,shadowOpacity:clamp(.55-lift*.045,.12,.55),airborne:lift>.12};
}
