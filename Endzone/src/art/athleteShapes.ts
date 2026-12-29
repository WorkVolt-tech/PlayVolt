/**
 * Step 128: the overhead athlete, drawn once as a list of shapes for both renderers (SVG and Canvas). On a phone or a
 * laptop he is 15–40 pixels wide, so he is built from few, bold shapes: wide shoulders in the jersey colour, a smaller
 * helmet with one stripe, a face mask that shows where he looks, sleeves, gloves and cleats. Body-local yards, x forward.
 */
import type {ArtPose} from '../fieldScene';
import type {XY} from '../athleteMotion';
export type Shape={d:string;fill?:string;stroke?:string;width?:number;alpha?:number;/** Move and turn (degrees) before drawing. */at?:{x:number;y:number;deg:number}};
export function blend(color:string,target:number,weight:number){
 const raw=parseInt((/^#[0-9a-f]{6}$/i.test(color)?color:'#8494a8').slice(1),16);
 return '#'+[raw>>16&255,raw>>8&255,raw&255].map(x=>Math.round(x+(target-x)*weight).toString(16).padStart(2,'0')).join('');
}
/** Athletes are drawn a little larger than life, so they read at normal zoom. */
export const BODY_SCALE=1.2;
const n=(v:number)=>+v.toFixed(3);
const quad=(a:XY,b:XY,c:XY)=>`M${n(a.x)} ${n(a.y)} Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}`;
const angle=(a:XY,b:XY)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
function oval(cx:number,cy:number,rx:number,ry:number){
 const k=Math.SQRT1_2,t=Math.tan(Math.PI/8),p=(x:number,y:number)=>`${n(cx+x*rx)} ${n(cy+y*ry)}`;
 return `M${p(1,0)} Q${p(1,t)} ${p(k,k)} Q${p(t,1)} ${p(0,1)} Q${p(-t,1)} ${p(-k,k)} Q${p(-1,t)} ${p(-1,0)} Q${p(-1,-t)} ${p(-k,-k)} Q${p(-t,-1)} ${p(0,-1)} Q${p(t,-1)} ${p(k,-k)} Q${p(1,-t)} ${p(1,0)}Z`;
}
export function athleteShapes({big,gear,skin,arms,legs,head,shoulderX,hipX,horizontal,handOpen=false,headRotation=0,uniform}:ArtPose):Shape[]{
 const jersey=gear.jersey??'#245dc6',helmet=gear.helmet??'#20334e',pants=gear.pants??'#e4e9ee',gloves=gear.gloves??'#eef2f6',cleats=gear.cleats??'#1a2432';
 const {trim,style,edge}=uniform,h=Math.max(0,Math.min(1,horizontal)),W=(big?.86:.78)*(1-.16*h),S=shoulderX,out:Shape[]=[];
 const add=(...s:Shape[])=>{out.push(...s);};
 for(const l of legs){
  const d=quad(l.hip,l.knee,l.foot);
  add({d,stroke:edge,width:.42+.06*h},{d,stroke:pants,width:.29+.06*h});
  add({d:oval(.02,0,.25,.15),fill:cleats,stroke:edge,width:.06,at:{x:l.foot.x,y:l.foot.y,deg:h>.4?angle(l.knee,l.foot)+180:0}});
 }
 for(const a of arms){
  const d=quad(a.shoulder,a.elbow,a.hand),mid={x:a.shoulder.x+(a.elbow.x-a.shoulder.x)*.7,y:a.shoulder.y+(a.elbow.y-a.shoulder.y)*.7},sleeve=`M${n(a.shoulder.x)} ${n(a.shoulder.y)} L${n(mid.x)} ${n(mid.y)}`;
  add({d,stroke:edge,width:.42},{d,stroke:skin,width:.29},{d:sleeve,stroke:edge,width:.52},{d:sleeve,stroke:jersey,width:.40});
 }
 // Lying or diving: the back of the jersey and the waist.
 if(h>.04){
  const back=`M${n(hipX)} -.40 Q${n(hipX-.14)} 0 ${n(hipX)} .40 L${n(S-.12)} ${n(W*.82)} Q${n(S+.2)} 0 ${n(S-.12)} ${n(-W*.82)}Z`;
  add({d:back,fill:jersey,stroke:edge,width:.09});
  if(style==='stripe')add({d:`M${n(hipX+.08)} -.24 L${n(S-.2)} -.34 M${n(hipX+.08)} .24 L${n(S-.2)} .34`,stroke:trim,width:.10});
  add({d:`M${n(hipX+.02)} -.33 Q${n(hipX-.08)} 0 ${n(hipX+.02)} .33`,stroke:trim,width:.09});
 }
 // Shoulder pads: one clean silhouette, lit from the left.
 const x=(v:number)=>n(S+v),y=(v:number)=>n(v);
 add({d:`M${x(-.28)} ${y(-W)} Q${x(.12)} ${y(-W-.07)} ${x(.27)} ${y(-W+.22)} Q${x(.40)} -.35 ${x(.36)} 0 Q${x(.40)} .35 ${x(.27)} ${y(W-.22)} Q${x(.12)} ${y(W+.07)} ${x(-.28)} ${y(W)} Q${x(-.52)} ${y(W-.18)} ${x(-.45)} .35 Q${x(-.53)} 0 ${x(-.45)} -.35 Q${x(-.52)} ${y(-W+.18)} ${x(-.28)} ${y(-W)}Z`,fill:jersey,stroke:edge,width:.09});
 for(const s of [-1,1]){
  const band=(at:number)=>`M${x(-.38)} ${y(s*(at-.03))} Q${x(-.05)} ${y(s*(at+.05))} ${x(.26)} ${y(s*(at-.06))}`;
  add({d:band(W-.16),stroke:trim,width:.10});
  if(style==='stripe')add({d:band(W-.34),stroke:trim,width:.10});
  if(style==='modern')add({d:`M${x(-.40)} ${y(s*.30)} L${x(.26)} ${y(s*(W-.30))}`,stroke:trim,width:.13});
 }
 add({d:`M${x(-.40)} ${y(-W+.30)} Q${x(-.46)} 0 ${x(-.40)} ${y(W-.30)}`,stroke:blend(jersey,0,.42),width:.09,alpha:.75});
 // Helmet: shell, face opening (or visor), mask, stripe.
 const R=big?.45:.42,at={x:head.x,y:head.y,deg:headRotation};
 add({d:`M.18 ${n(-R*.92)} Q.70 ${n(-R*.84)} .70 0 Q.70 ${n(R*.84)} .18 ${n(R*.92)}Z`,fill:gear.visor??'#141d29',stroke:edge,width:.09,at});
 add({d:oval(0,0,.47,R),fill:helmet,stroke:edge,width:.09,at});
 add({d:`M-.33 ${n(-R*.42)} Q-.20 ${n(-R*.80)} .14 ${n(-R*.70)}`,stroke:blend(helmet,255,.55),width:.09,alpha:.7,at});
 add({d:'M-.45 0 H.44',stroke:colorOn(helmet,trim),width:.13,at});
 add({d:`M.36 ${n(-R*.80)} Q.67 ${n(-R*.66)} .67 0 Q.67 ${n(R*.66)} .36 ${n(R*.80)}`,stroke:'#dfe6ec',width:.075,at});
 for(const a of arms){
  const g={x:a.hand.x,y:a.hand.y,deg:angle(a.elbow,a.hand)};
  if(gear['wrist-arm'])add({d:'M-.20 -.10V.10',stroke:gear['wrist-arm'],width:.11,at:g});
  add({d:handOpen?oval(.05,0,.21,.19):oval(.02,0,.18,.15),fill:gloves,stroke:edge,width:.06,at:g});
 }
 return out;
}
const luminance=(c:string)=>{const v=parseInt(c.slice(1),16);return .299*(v>>16&255)+.587*(v>>8&255)+.114*(v&255);};
/** The trim colour if it shows on `base`, otherwise white or dark. */
function colorOn(base:string,trim:string){return Math.abs(luminance(base)-luminance(trim))>55?trim:luminance(base)>140?'#1b2433':'#f4f7fa';}
