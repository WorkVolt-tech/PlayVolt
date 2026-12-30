/**
 * Step 95: what the field shows on one frame, as plain data, apart from how it is drawn.
 * `describeField` does every per-frame decision the old SVG Field made inline (camera window, markers, each
 * athlete's pose, facing, rings, gear marks, carried and free ball). Renderers (the SVG `Field`, the Phaser field)
 * only draw this description, so new art only has to read it.
 */
import {tackleHands,groundedTackler} from './tackleAlignment';
import {MANUFACTURERS,type GearAppearance,type ManufacturerId} from '../shared/equipment';
import {ballPerspective} from './ballPerspective';
import type {PresentationFrame} from './playback';
import {FIELD_WIDTH,FORWARD_DIVE_TICKS,type Cheer} from '../shared/simulation';
import {direction,type Match,type Team} from '../shared/football';
import {cameraCenter,cameraTarget,playerKey} from './watchCamera';
import {DEFAULT_UNIFORMS,type Uniform,type Uniforms} from '../shared/teamUniform';
import type {RouteOverlay} from './routeOverlay';
import {quarterbackPocketPose,quarterbackThrowPose,quarterbackReleasePoint} from './quarterbackMotion';
import {facingAngle,blockLimbs,carrierDivePose,diveCatchPose,runLimbs,skinForPlayer,swimLimbs,type ArmPose,type LegPose,type XY} from './athleteMotion';

/** Everything the overhead athlete art needs for one pose (body-local yards, x forward). */
export type ArtPose={home:boolean;big:boolean;gear:GearAppearance;skin:string;arms:ArmPose[];legs:LegPose[];head:XY;shoulderX:number;hipX:number;horizontal:number;handOpen:boolean;headRotation?:number;uniform:Pick<Uniform,'trim'|'style'|'edge'>};
/** A manufacturer mark on the helmet, jersey or sleeve (body-local yards; size undefined = default). */
export type Mark={brand?:ManufacturerId;x:number;y:number;size?:number};
type Base={id:string;x:number;y:number;team:Team;role:string;follow:boolean;carrier:boolean;/** Step 128: false when his position label would cover another one. */label:boolean;art:ArtPose;marks:{helmet:Mark;jersey:Mark;sponsor:Mark}};
/** One athlete. `kind` says which silhouette family the pose belongs to; `rotate` is his facing in degrees. */
export type AthleteSpec=
 |Base&{kind:'carrier-dive';land:boolean;horizontal:number;rotate:number;scale:number;ball?:{x:number;y:number}}
 |Base&{kind:'dive-catch';horizontal:number;lift:number;rotate:number;scale:number;ball?:{x:number}}
 |Base&{kind:'prone';rotate:number;retreat:number;scale:number;ball:boolean}
 |Base&{kind:'upright';jumping:boolean;lift:number;rotate:number;scale:number|string;qbStage?:string;helmetRotation?:{deg:number;x:number;y:number};ball?:{x:number;y:number;rotate:number};streaks:boolean};
export type FreeBall={shadow?:{x:number;y:number;rx:number;ry:number;opacity:number};glyph?:{x:number;y:number;scale:number;flight:boolean};loose?:{x:number;y:number;r:number}};
export type FieldScene={
 /** Visible window in field yards: x from `left`, `length` long; y from `top`, `height` wide. */
 camera:{left:number;length:number;top:number;height:number};
 /** Step 128: end zone colours (each side's helmet colour). */
 endZones:Record<Team,string>;
 lineOfScrimmage:number;lineToGain:number;
 sponsors:{side:Team;id:ManufacturerId;name:string}[];
 athletes:AthleteSpec[];
 ball:FreeBall;
 /** Step 97: route overlay (paths run since the snap, ball flights), when the coach turned it on. */
 routes?:RouteOverlay;
};

/** Step 128: how the match looks on this screen: team uniforms and the close-up camera. */
export type FieldLook={uniforms?:Uniforms;close?:boolean};
export const CLOSE_UP=.55;
export function describeField(frame:PresentationFrame,match:Match,full:boolean,followKey?:string,sponsors?:Partial<Record<Team,ManufacturerId|null>>,routes?:RouteOverlay,look:FieldLook={}):FieldScene{
 const uniforms=look.uniforms??DEFAULT_UNIFORMS,close=!full&&!!look.close;
 // Step 128: the close-up shows the same shape of window at CLOSE_UP of the size, following the ball both ways.
 const length=full?120:close?62*CLOSE_UP:62,height=(FIELD_WIDTH+6)*(close?CLOSE_UP:1),target=cameraTarget(frame,followKey)??frame.ball;
 const left=full?-10:close?Math.max(-10,Math.min(110-length,target.x-length/2)):cameraCenter(frame,full,followKey)-length/2;
 const top=close?Math.max(-3,Math.min(FIELD_WIDTH+3-height,target.y-height/2)):-3;
 const ballView=ballPerspective(frame.ball);
 // At release the drawn ball starts at the actual throwing hand, then
 // immediately joins the recorded trajectory without moving the game ball.
 let displayBall={x:frame.ball.x,y:frame.ball.y},releaseBlend=1;
 if(frame.ball.flight&&!frame.ball.holder&&!frame.ball.loose){
  for(const [id,timing] of Object.entries(frame.quarterbacks??{})){
   if(timing.kind!=='pass'||frame.tick<timing.release||frame.tick>=timing.release+1.6)continue;
   const qb=frame.players.find(p=>p.id===id&&!p.contactPose);if(!qb)continue;
   const forward=direction(qb.team);
   const pocket=quarterbackPocketPose(qb.vx,qb.vy,forward,frame.spriteTimings?.[id]?.gaitDistance??0);
   const hand=quarterbackReleasePoint(qb,quarterbackThrowPose(0,timing.angle,forward,pocket));
   releaseBlend=Math.max(0,Math.min(1,(frame.tick-timing.release)/1.6));
   displayBall={x:hand.x+(frame.ball.x-hand.x)*releaseBlend,y:hand.y+(frame.ball.y-hand.y)*releaseBlend};break;
  }
 }
 const athletes=frame.players.map((p):AthleteSpec=>{
  const contact=frame.players.find(q=>q.id===p.contactTarget),braced=!!p.contactPose&&!!contact;
  const timing=frame.spriteTimings?.[p.id];
  const catchAt=timing?.catchAt??(p.ballPose==='dive-catch'&&p.ballPoseUntil!==undefined?p.ballPoseUntil-6:undefined);
  const catchRelative=catchAt===undefined?undefined:frame.tick-catchAt;
  const anticipatesDive=!p.contactPose&&catchRelative!==undefined&&catchRelative>=-3&&catchRelative<6;
  const gesture=anticipatesDive?'dive-catch':!braced&&p.ballPose&&frame.tick<(p.ballPoseUntil??0)?p.ballPose:undefined;
  const throwing=gesture==='throw',jumping=gesture==='jump-catch',oneHand=gesture==='one-hand-catch'||gesture==='deflect',divingCatch=gesture==='dive-catch',receiving=gesture==='receive'||jumping||oneHand||divingCatch,handoff=gesture==='handoff',kicking=gesture==='kick',holding=gesture==='hold',recovering=gesture==='recover'||holding;
  const angle=divingCatch&&timing?.catchAngle!==undefined?timing.catchAngle:gesture&&p.ballPoseAngle!==undefined?p.ballPoseAngle:braced&&contact?Math.atan2(contact.y-p.y,contact.x-p.x)*180/Math.PI:facingAngle(p,direction(p.team),frame.ball.holder===p.id,frame.ball)??p.face??(direction(p.team)===1?0:180);
  const home=p.team==='home',big=p.role==='OL'||p.role==='DL',{trim,style,edge,...kit}=uniforms[p.team],uniform={trim,style,edge};
  // Step 126: jersey, helmet and pants are the team's, never the athlete's own gear colour.
  const gear:GearAppearance={...p.appearance,...kit};
  const skin=skinForPlayer(p.id,p.team,gear.skinTone);
  const carrier=frame.ball.holder===p.id,down=p.contactPose==='down',diving=p.contactPose==='dive'||p.contactPose==='dive-miss',tackling=p.contactPose==='tackle'||p.contactPose==='dive',miss=p.contactPose==='miss'||p.contactPose==='dive-miss',stumble=p.contactPose==='stumble';
  const terminalContact=frame.contactProgress!==undefined&&!!contact&&((down&&frame.ball.holder===p.id&&(contact.contactPose==='tackle'||contact.contactPose==='dive'))||(tackling&&contact.contactPose==='down'&&frame.ball.holder===contact.id))&&contact.contactTarget===p.id;
  const fall=terminalContact?Math.max(0,Math.min(1,frame.contactProgress??0)):0;
  const eased=fall*fall*(3-2*fall);
  // Replay-clock driven gait: pause and rewind preserve the same pose.
  const move=carrier&&!down&&frame.tick<(p.moveUntil??0)?p.movePose:undefined;
  const moveT=Math.max(0,Math.min(1,(frame.tick-(p.moveStart??frame.tick))/Math.max(1,(p.moveUntil??frame.tick)-(p.moveStart??frame.tick))));
  const moveTurn=move==='spin'?360*moveT:move==='double-juke'?Math.sin(moveT*Math.PI*4)*34*(p.moveSide??1):move==='juke'?Math.sin(moveT*Math.PI*2)*30*(p.moveSide??1):move==='truck'?-12*Math.sin(moveT*Math.PI):0;
  const speed=Math.hypot(p.vx,p.vy),stride=Math.min(1,speed/7),moving=!braced&&!gesture&&speed>.18;
  const phase=(p.id.charCodeAt(0)+(Number(p.id.slice(1))||0)*.73)+Math.PI*2*(timing?.gaitDistance!==undefined?timing.gaitDistance/2.55:frame.tick*.1*2.0);
  const swing=moving?Math.sin(phase)*stride*(big?.36:.55):0;
  const bob=moving?Math.abs(Math.sin(phase))*stride*.10:0;
  const leftHand=oneHand?1.85:divingCatch?1.7:recovering?1.3:jumping?1.55:receiving||handoff?1.18:throwing?.55:.69+swing,rightHand=oneHand?.45:divingCatch?1.7:recovering?1.3:jumping?1.55:throwing?1.45:receiving||handoff?1.18:carrier?.47:.69-swing;
  const leftY=recovering?-.24:receiving||handoff?-.38:-.75,rightY=recovering?.24:throwing?.28:receiving||handoff?.38:carrier?.48:.75;
  const jumpHeight=(p.elevation??0)*1.6+(jumping&&p.elevation===undefined?Math.sin(Math.PI*Math.max(0,Math.min(1,1-((p.ballPoseUntil??frame.tick)-frame.tick)/5)))*.8:0);
  // Only tackle, fall and dive poses expose horizontal anatomy; upright players remain top-down.
  const recovery=frame.missRecovery?.[p.id];
  const recoveryAmount=recovery?Math.max(0,1-recovery.progress):0;
  const prone=down||diving||tackling||recoveryAmount>.45;
  const base={id:p.id,x:p.x,y:p.y,team:p.team,role:p.role,follow:followKey===playerKey(p),carrier,label:true};
  const sponsor=sponsors?.[p.team]??undefined;
  // Anticipation, catch and landing are strictly visual; holder/ball come
  // from the replay, so no ball is shown in the hands until actual possession.
  // The voluntary dive follows the real carrier path and actual landing frame.
  // A tackle retains its existing linked contact pose; a clean dive has its
  // own secured-ball silhouette and recovery.
  if(p.movePose==='forward-dive'&&((carrier&&!down&&move==='forward-dive')||(down&&!contact))){
   const rise=down?Math.max(0,Math.min(1,(frame.tick-(p.moveUntil??frame.tick))/5)):0;
   const progress=frame.carrierDiveProgress??Math.max(0,Math.min(1,(frame.tick-(p.moveStart??frame.tick))/FORWARD_DIVE_TICKS));
   const pose=carrierDivePose(progress,down&&(frame.carrierDiveProgress===undefined||progress>=1),rise),h=pose.horizontal;
   return {...base,kind:'carrier-dive',land:down,horizontal:h,rotate:p.moveAngle??angle,scale:pose.scale,
    art:{home,big,gear,skin,uniform,...pose,handOpen:false},
    marks:{helmet:{brand:gear.brands?.helmet,x:pose.head.x-.12,y:-.16},jersey:{brand:gear.brands?.jersey,x:pose.shoulderX-.2,y:-.40,size:.28},sponsor:{brand:sponsor,x:pose.shoulderX-.2,y:.40,size:.26}},
    ...(carrier?{ball:{x:pose.arms[1].hand.x-.1,y:pose.arms[1].hand.y}}:{})};
  }
  if(divingCatch&&catchRelative!==undefined&&!prone){
   const d=diveCatchPose(catchRelative),h=d.horizontal,shoulderX=.12+.38*h,hipX=-.34-.43*h;
   const arms=[-1,1].map(side=>({shoulder:{x:shoulderX-.12,y:side*.68},elbow:{x:(shoulderX+d.reach)*.51,y:side*(.84-.30*h)},hand:{x:d.reach,y:side*(.72-.39*h)}}));
   const legs=[-1,1].map(side=>({hip:{x:hipX,y:side*.26},knee:{x:hipX-.19-.27*h,y:side*(.29+.15*d.land)},foot:{x:hipX-.35-.47*h,y:side*(.31+.30*d.land)}}));
   const head={x:shoulderX+.08+.17*h,y:0};
   return {...base,kind:'dive-catch',horizontal:h,lift:d.lift,rotate:angle,scale:d.scale,
    art:{home,big,gear,skin,uniform,arms,legs,head,shoulderX,hipX,horizontal:h,handOpen:!carrier},
    marks:{helmet:{brand:gear.brands?.helmet,x:head.x-.12,y:-.16},jersey:{brand:gear.brands?.jersey,x:shoulderX-.2,y:-.40,size:.28},sponsor:{brand:sponsor,x:shoulderX-.2,y:.40,size:.26}},
    ...(carrier?{ball:{x:d.reach-.10}}:{})};
  }
  if(prone){
   const t=terminalContact?eased:1;
   const stretch=recovery?recoveryAmount:down?.72+.28*t:diving?.88+.12*t:.35+.65*t;
   const shoulderX=.25+.42*stretch,hipX=-.45-.32*stretch;
   const width=big?.84:.69,half=width*(1-.26*stretch);
   const headX=shoulderX+.46,headY=down?.25*t:0;
   const bend=recovery?.32*(1-recoveryAmount):down?.46*t:diving?.12:.28*(1-t);
   const reach=recovery?.69+.86*recoveryAmount:down?.35:diving?1.55:1.08;
   const facing=recovery?recovery.angle:angle+(down?155+25*t:0);
   const settle=terminalContact&&tackling&&contact?groundedTackler(Math.hypot(contact.x-p.x,contact.y-p.y),fall,diving):undefined;
   const wrap=tackling&&contact&&contact.contactPose==='down'&&contact.contactTarget===p.id?tackleHands(Math.hypot(contact.x-p.x,contact.y-p.y)+(settle?.retreat??0),shoulderX,diving,t):undefined;
   const arms=[-1,1].map(side=>{
    const hx=wrap?.x??(down?(carrier?.35:.72):reach),hy=side*(wrap?.y??(down?.43:diving?.39:.48));
    return {shoulder:{x:shoulderX-.18,y:side*half},elbow:{x:wrap?.elbowX??shoulderX+.18,y:side*(wrap?.elbowY??half+.18)},hand:{x:hx,y:hy}};
   });
   const legs=[-1,1].map(side=>{
    const kneeX=hipX-.34+(settle?.turn??0)*.003,kneeY=side*(.35+bend)+(settle?.turn??0)*.012,footX=kneeX-.34+.26*bend,footY=side*(.28+bend)+(settle?.turn??0)*.018;
    return {hip:{x:hipX+.14,y:side*.30},knee:{x:kneeX,y:kneeY},foot:{x:footX,y:footY}};
   });
   const groundScale=down?1-.12*t:terminalContact?1-.10*t:recovery?.88+.12*(1-recoveryAmount):1;
   return {...base,kind:'prone',rotate:facing,retreat:settle?.retreat??0,scale:groundScale,ball:carrier,
    art:{home,big,gear,skin,uniform,arms,legs,head:{x:headX,y:headY},shoulderX,hipX,horizontal:stretch,handOpen:tackling||diving},
    marks:{helmet:{brand:gear.brands?.helmet,x:headX-.14,y:headY-.18},jersey:{brand:gear.brands?.jersey,x:hipX+.35,y:-.19,size:.37},sponsor:{brand:sponsor,x:hipX+.35,y:.23,size:.34}}};
  }
  const qbTiming=frame.quarterbacks?.[p.id],forward=direction(p.team);
  // Only pocket and real-pass poses use this clip. Contact, handoff, kick,
  // receiver, evasive moves and a QB committed to a run use existing poses.
  const qbAllowed=!!qbTiming&&p.role==='QB'&&!p.contactPose&&!move&&
   (qbTiming.kind==='pass'?(!gesture||gesture==='throw'):qbTiming.kind==='snap'?(!gesture||receiving):carrier&&!gesture&&p.team===match.possession&&(p.x-match.ball)*forward<0);
  const qp=qbAllowed?quarterbackPocketPose(p.vx,p.vy,forward,timing?.gaitDistance??0,qbTiming?.kind==='snap'):undefined;
  const qbPose=qp&&qbTiming?.kind==='pass'?quarterbackThrowPose(frame.tick-qbTiming.release,qbTiming.angle,forward,qp,{...runLimbs(phase,speed>.18?stride:0,false),turn:facingAngle(p,forward,false)??(forward===1?0:180),head:{x:.11+Math.abs(Math.sin(phase))*stride*.025,y:0}}):qp;
  const gait=runLimbs(phase,moving?stride:0,carrier);
  const block=p.contactPose==='block'||p.contactPose==='blocked';
  const shedding=p.contactPose==='shed';
  // The contact clip starts at the same authoritative replay tick on both
  // sides. Sustained drive uses continuous motion; shed is a one-shot swim.
  const contactAge=timing?.contactAge??0;
  const swim=swimLimbs(contactAge,(p.id.charCodeAt(p.id.length-1)%2)?1:-1);
  const engage=block?blockLimbs(contactAge,p.contactPose==='blocked'):shedding?swim:null;
  const motion=engage??gait;
  const arms=qbPose?.arms??motion.arms.map((arm,i)=>{
   const side=i===0?-1:1;
   if(move==='stiff-arm')return {...arm,elbow:{x:.34,y:side*.94},hand:{x:i===0?1.85:.55,y:i===0?-1.05:.45}};
   if(p.contactPose==='strip')return {...arm,hand:{x:i===0?1.5:.85,y:i===0?-.24:.55}};
   if(gesture&&!engage)return {...arm,elbow:{x:((i===0?leftHand:rightHand)+arm.shoulder.x)*.40,y:side*.82},hand:{x:i===0?leftHand:rightHand,y:i===0?leftY:rightY}};
   return arm;
  });
  const legs=qbPose?.legs??(kicking?kickLegs(1-((p.ballPoseUntil??frame.tick)-frame.tick)/7):motion.legs);
  const head=qbPose?.head??{x:.11+bob*.25,y:0};
  const turn=qbPose?.turn??((move?(p.moveAngle??angle)+moveTurn:angle)+(shedding?swim.turn:stumble&&!move?25:miss?-25:recoveryAmount>0?18*recoveryAmount:0));
  const size=move==='flip'?(1+.30*Math.sin(moveT*Math.PI))+' '+Math.max(.32,Math.abs(Math.cos(moveT*Math.PI*2))):move==='hurdle'||move==='leap'?'1.12 .9':recovering?'1.12 .88':miss?'1.12 .89':(1+Math.min(.12,(p.elevation??0)*.07));
  const ballHand=arms[1].hand;
  // Step 96: the touchdown celebration — both arms raised in a V (seen from above), ball in the right hand, two hops.
  const party=frame.celebration?.id===p.id?frame.celebration.progress:undefined;
  if(party!==undefined){
   const hop=.32*Math.abs(Math.sin(party*Math.PI*2));
   const raised=arms.map((arm,i)=>{const side=i===0?-1:1;return {...arm,elbow:{x:.18,y:side*.92},hand:{x:.58,y:side*1.04}};});
   return {...base,kind:'upright',jumping:hop>.05,lift:hop,rotate:angle,scale:1+hop*.2,streaks:false,
    art:{home,big,gear,skin,uniform,arms:raised,legs:runLimbs(phase,0,false).legs,head:{x:.11,y:0},shoulderX:-.10,hipX:-.36,horizontal:0,handOpen:true},
    marks:{helmet:{brand:gear.brands?.helmet,x:-.03,y:-.18},jersey:{brand:gear.brands?.jersey,x:-.25,y:-.53,size:.26},sponsor:{brand:sponsor,x:-.25,y:.53,size:.25}},
    ...(carrier?{ball:{x:raised[1].hand.x+.06,y:raised[1].hand.y,rotate:90}}:{})};
  }
  // Step 132: after a touchdown, and standing in the huddle.
  const pose=p.cheer&&frame.tick>=p.cheer.at?cheerPose(p.cheer,frame.tick,speed,arms,legs):p.face!==undefined&&!p.cheer&&!carrier&&!p.contactPose&&!gesture?huddlePose(p.role==='QB',Math.max(0,1-speed/1.6),arms,legs):null;
  if(pose)return {...base,kind:'upright',jumping:pose.lift>.05,lift:pose.lift,rotate:angle+pose.turn,scale:1+pose.lift*.2,streaks:false,
   art:{home,big,gear,skin,uniform,arms:pose.arms,legs:pose.legs,head:pose.head,shoulderX:pose.shoulderX,hipX:pose.hipX,horizontal:pose.lean,handOpen:pose.handOpen},
   marks:{helmet:{brand:gear.brands?.helmet,x:pose.head.x-.14,y:-.18},jersey:{brand:gear.brands?.jersey,x:pose.shoulderX-.15,y:-.53,size:.26},sponsor:{brand:sponsor,x:pose.shoulderX-.15,y:.53,size:.25}},
   ...(carrier?{ball:{x:pose.arms[1].hand.x+.06,y:pose.arms[1].hand.y,rotate:90}}:{})};
  return {...base,kind:'upright',jumping,lift:jumpHeight,rotate:turn,scale:size,streaks:stumble||miss,
   ...(qbPose?.stage!==undefined?{qbStage:qbPose.stage}:{}),
   ...(qbPose?{helmetRotation:{deg:qbPose.headRotation,x:head.x,y:head.y}}:{}),
   art:{home,big,gear,skin,uniform,arms,legs,head,shoulderX:-.10,hipX:-.36,horizontal:0,headRotation:qbPose?.headRotation,handOpen:block||shedding||receiving||recovering||qbTiming?.kind==='snap'},
   marks:{helmet:{brand:gear.brands?.helmet,x:head.x-.14,y:-.18},jersey:{brand:gear.brands?.jersey,x:-.25,y:-.53,size:.26},sponsor:{brand:sponsor,x:-.25,y:.53,size:.25}},
   ...(carrier?{ball:{x:qbPose?.ball.x??(holding?1.2:receiving||handoff?1.02:ballHand.x-.08),y:qbPose?.ball.y??(holding||receiving||handoff?0:ballHand.y),rotate:qbPose?.ballAngle??(receiving||handoff?90:0)}}:{})};
 });
 placeLabels(athletes);
 const ball:FreeBall={};
 if(!frame.ball.holder&&ballView.airborne)ball.shadow={x:displayBall.x,y:displayBall.y,rx:.48*ballView.shadowScale,ry:.26*ballView.shadowScale,opacity:ballView.shadowOpacity};
 if(!frame.players.some(p=>p.id===frame.ball.holder))ball.glyph={x:displayBall.x,y:displayBall.y-ballView.offset*releaseBlend,scale:.83+(ballView.scale-.83)*releaseBlend,flight:frame.ball.flight&&releaseBlend>.15};
 if(frame.ball.loose)ball.loose={x:frame.ball.x,y:frame.ball.y,r:1.1+.4*Math.abs(Math.sin(frame.tick))};
 const boards=(['home','away'] as const).flatMap(side=>{const brand=MANUFACTURERS.find(m=>m.id===sponsors?.[side]);return brand?[{side,id:brand.id,name:brand.name}]:[];});
 return {camera:{left,length,top,height},endZones:{home:uniforms.home.helmet,away:uniforms.away.helmet},lineOfScrimmage:match.ball,lineToGain:match.lineToGain,sponsors:boards,athletes,ball,...(routes?{routes}:{})};
}
type Pose={arms:ArmPose[];legs:LegPose[];head:XY;shoulderX:number;hipX:number;lean:number;lift:number;turn:number;handOpen:boolean};
const toward=(a:XY,b:XY,u:number):XY=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});
/** Step 132: bent over in the huddle, helmet in and hands on the knees; the quarterback stands and talks. `u`: 0 walking → 1 set. */
function huddlePose(caller:boolean,u:number,arms:ArmPose[],legs:LegPose[]):Pose|null{
 if(u<=0)return null;
 const lean=caller?0:.42*u,shoulderX=-.10+(caller?0:.34*u),hipX=-.36-(caller?0:.26*u);
 return {lean,shoulderX,hipX,lift:0,turn:0,handOpen:true,head:{x:.11+(caller?.02:.62*u),y:0},
  arms:arms.map((a,i)=>{const s=i?1:-1;return {...a,shoulder:{x:shoulderX-.05,y:s*.62},elbow:toward(a.elbow,caller?{x:.42,y:s*.84}:{x:.34,y:s*.92},u),hand:toward(a.hand,caller?{x:.92,y:s*.42}:{x:.62,y:s*.62},u)};}),
  legs:legs.map((l,i)=>{const s=i?1:-1;return {hip:{x:hipX+.06,y:s*.27},knee:toward(l.knee,{x:hipX+.02,y:s*.40},u),foot:toward(l.foot,{x:hipX-.30,y:s*.42},u)};})};
}
/** Step 132: one reaction to a touchdown at `tick`. Running men raise their arms as they go; they jump once they are there. */
function cheerPose(c:Cheer,tick:number,speed:number,arms:ArmPose[],legs:LegPose[]):Pose{
 const t=(tick-c.at)*.1+c.seed*.6,u=Math.min(1,(tick-c.at)/5),still=speed<1.2,beat=Math.abs(Math.sin(t*Math.PI*(1.5+c.seed*.5)));
 const reach=(side:number,elbow:XY,hand:XY)=>{const a=arms[side<0?0:1];return {...a,elbow:toward(a.elbow,elbow,u),hand:toward(a.hand,hand,u)};};
 const pose=(l:XY,lh:XY,r:XY,rh:XY,o:Partial<Pose>={}):Pose=>({arms:[reach(-1,l,lh),reach(1,r,rh)],legs,head:{x:.11,y:0},shoulderX:-.10,hipX:-.36,lean:0,lift:0,turn:0,handOpen:true,...o});
 const up=(s:number,w=0)=>[{x:.18,y:s*.92},{x:.62+w,y:s*(1.06-w*.4)}] as const;
 switch(c.kind){
  case 'dejected':return pose({x:-.18,y:-1.02},{x:-.42,y:-.62},{x:-.18,y:1.02},{x:-.42,y:.62},{head:{x:.11+.24*u,y:0},handOpen:false});
  case 'clap':{const w=.14+.34*beat;return pose({x:.42,y:-.78},{x:.88,y:-w},{x:.42,y:.78},{x:.88,y:w});}
  case 'pump':return pose({x:-.02,y:-.9},{x:.34,y:-.8},{x:.42,y:.9},{x:.62+.55*beat,y:.82},{handOpen:false,lift:still?.10*beat:0});
  case 'jump':return pose(...up(-1,.12*beat),...up(1,.12*beat),{lift:still?.55*beat*u:0,turn:still?Math.sin(t*2.6)*14:0});
  case 'dance':return pose({x:.25,y:-.95},{x:.55+.35*Math.sin(t*7),y:-.95},{x:.25,y:.95},{x:.55-.35*Math.sin(t*7),y:.95},{lift:still?.14*beat:0,turn:still?Math.sin(t*3.4)*48*u:0});
  case 'spike':{const s=tick-c.at;return s<9||s>18?pose(...up(-1),...up(1),{lift:still&&s>18?.38*beat:0}):pose({x:.3,y:-.85},{x:.5,y:-.7},{x:.45,y:.8},{x:s<13?.35:1.25,y:.7},{head:{x:.11+(s<13?0:.2),y:0}});}
  default:return pose(...up(-1),...up(1),{lift:still?.34*beat*u:0});
 }
}
/** Step 130: the kicking leg is at the ball at the kick (`t` 0), swings up, and comes back down while the other stays planted (`t` 0→1). */
function kickLegs(t:number){
 const swing=t<.2?.5+5*Math.max(0,t):t<.55?1.5:1.5-1.7*(t-.55)/.45;
 return [{hip:{x:-.27,y:-.27},knee:{x:-.42,y:-.33},foot:{x:-.6,y:-.36}},{hip:{x:-.27,y:.27},knee:{x:-.1+swing*.35,y:.36},foot:{x:swing,y:.25}}];
}
/** Step 128: size and place of the position labels, shared by both renderers. */
export const LABEL={size:.95,y:2.05} as const;
/** Labels in a pile covered each other: the carrier, the followed player and the quarterback first, then left to right. */
function placeLabels(athletes:AthleteSpec[]){
 const placed:{x:number;y:number;w:number}[]=[],rank=(a:AthleteSpec)=>a.carrier?0:a.follow?1:a.role==='QB'?2:3;
 for(const a of [...athletes].sort((p,q)=>rank(p)-rank(q)||p.id.localeCompare(q.id))){
  const w=(a.role.length*.68+.3)*LABEL.size;
  // Nor does a label sit on another man, unless it is one of those three.
  a.label=!placed.some(b=>Math.abs(b.x-a.x)<(b.w+w)/2&&Math.abs(b.y-a.y)<LABEL.size)&&(rank(a)<3||!athletes.some(b=>b!==a&&Math.abs(b.x-a.x)<.9&&Math.abs(b.y-a.y-LABEL.y+.3)<.75));
  if(a.label)placed.push({x:a.x,y:a.y,w});
 }
}
export {FIELD_WIDTH};
