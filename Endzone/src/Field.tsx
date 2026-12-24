import React from 'react';
import {tackleHands,groundedTackler} from './tackleAlignment';
import {MANUFACTURER_MARKS} from '../shared/manufacturerMarks';
import {MANUFACTURERS,type ManufacturerId} from '../shared/equipment';
import {ballPerspective} from './ballPerspective';
import type {PresentationFrame} from './playback';
import {FIELD_WIDTH,FORWARD_DIVE_TICKS} from '../shared/simulation';
import {direction,type Match,type Team} from '../shared/football';
import {cameraCenter,playerKey} from './watchCamera';
import {AthleteArt} from './AthleteArt';
import {quarterbackPocketPose,quarterbackThrowPose,quarterbackReleasePoint} from './quarterbackMotion';
import {facingAngle,blockLimbs,carrierDivePose,diveCatchPose,runLimbs,skinForPlayer,swimLimbs} from './athleteMotion';

function GearMark({brand,x,y,size=.32}:{brand?:ManufacturerId;x:number;y:number;size?:number}){
 if(!brand||!Object.hasOwn(MANUFACTURER_MARKS,brand))return null;
 return <g transform={`translate(${x-size/2} ${y-size/2}) scale(${size/16})`}><path d={MANUFACTURER_MARKS[brand]} fill="none" stroke="#101c2a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/><path d={MANUFACTURER_MARKS[brand]} fill="none" stroke="#fff4d9" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/></g>;
}
function FootballGlyph({scale=1,flight=false}:{scale?:number;flight?:boolean}){
 return <g transform={`scale(${scale})`}>
  {flight&&<ellipse rx=".74" ry=".45" fill="none" stroke="#fff5b7" strokeWidth=".09" opacity=".65"/>}
  <ellipse rx=".47" ry=".27" fill="#a95d30" stroke="#fff2ca" strokeWidth=".11"/>
  <path d="M-.19 0h.38 M-.10 -.07v.14 M0 -.07v.14 M.10 -.07v.14" stroke="#ffe8ca" strokeWidth=".035" strokeLinecap="round"/>
 </g>;
}
const lines=Array.from({length:21},(_,i)=>i*5);
const hashes=Array.from({length:99},(_,i)=>i+1);
export function Field({frame,match,full,label,followKey,sponsors}:{frame:PresentationFrame;match:Match;full:boolean;label:string;followKey?:string;sponsors?:Partial<Record<Team,ManufacturerId|null>>}){
 const length=full?120:62,center=cameraCenter(frame,full,followKey);
 const left=full?-10:center-length/2;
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

 const viewBox=[left,-3,length,FIELD_WIDTH+6].join(' ');
 return <svg className="endzone-field" role="img" aria-label={label} viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
  <defs><pattern id="turf" width="10" height={FIELD_WIDTH} patternUnits="userSpaceOnUse"><rect width="10" height={FIELD_WIDTH} fill="#226347"/><rect width="5" height={FIELD_WIDTH} fill="#286d4b"/></pattern></defs>
  <rect x="-10" y="0" width="120" height={FIELD_WIDTH} fill="#102e29" stroke="#d0e7dc" strokeWidth=".25"/>
  <rect x="0" y="0" width="100" height={FIELD_WIDTH} fill="url(#turf)"/>
  <rect x="-10" y="0" width="10" height={FIELD_WIDTH} fill="#134970"/><rect x="100" y="0" width="10" height={FIELD_WIDTH} fill="#792f42"/>
  <g fill="#e9f6ff" fontSize="3.2" fontWeight="900" textAnchor="middle" letterSpacing=".7"><text transform={'translate(-5 '+FIELD_WIDTH/2+') rotate(-90)'}>ENDZONE</text><text transform={'translate(105 '+FIELD_WIDTH/2+') rotate(90)'}>ENDZONE</text></g>
  {(['home','away'] as const).map(side=>{
   const brand=MANUFACTURERS.find(m=>m.id===sponsors?.[side]);if(!brand)return null;
   const x=side==='home'?22:78;
   return <g key={side}>
    {[-2.1,FIELD_WIDTH+1.1].map(y=><g key={y}><rect x={x-10} y={y-.8} width="20" height="1.8" rx=".25" fill="#112536" stroke="#b8c7d4" strokeWidth=".12"/><GearMark brand={brand.id} x={x-8.6} y={y+.1} size={1.15}/><text x={x+.5} y={y+.48} textAnchor="middle" fill="#f5e7c9" fontSize="1.06" fontWeight="800">{brand.name.toUpperCase()}</text></g>)}
    <text transform={`translate(${side==='home'?-7.7:107.7} ${FIELD_WIDTH/2}) rotate(${side==='home'?-90:90})`} textAnchor="middle" fontSize="1.1" fill="#f4e4bc" fontWeight="700">{brand.name.toUpperCase()}</text>
   </g>;
  })}
  <g stroke="#e2f4dc" strokeOpacity=".7" strokeWidth=".16">{lines.map(x=><line key={x} x1={x} y1="0" x2={x} y2={FIELD_WIDTH}/>)}
  {hashes.map(x=><path key={x} d={'M'+x+' 0v.8 M'+x+' '+(FIELD_WIDTH-0.8)+'v.8 M'+x+' 23v.65 M'+x+' '+(FIELD_WIDTH-23.65)+'v.65'}/>)}</g>
  <g fill="#eff9e9" fillOpacity=".8" fontSize="2.2" fontWeight="bold" textAnchor="middle">{lines.filter(x=>x>0&&x<100&&x%10===0).map(x=><g key={x}><text x={x} y="6">{Math.min(x,100-x)}</text><text x={x} y={FIELD_WIDTH-4} transform={'rotate(180 '+x+' '+(FIELD_WIDTH-4)+')'}>{Math.min(x,100-x)}</text></g>)}</g>
  <g fill="none" stroke="#ffdc69" strokeWidth=".45"><path d={'M-9 '+(FIELD_WIDTH/2-3.1)+'v6.2 M-9 '+FIELD_WIDTH/2+'h-1 M109 '+(FIELD_WIDTH/2-3.1)+'v6.2 M109 '+FIELD_WIDTH/2+'h1'}/></g>
  <line x1={match.ball} x2={match.ball} y1="0" y2={FIELD_WIDTH} stroke="#4dd9ff" strokeWidth=".3" strokeDasharray="1 .6"/>
  <line x1={match.lineToGain} x2={match.lineToGain} y1="0" y2={FIELD_WIDTH} stroke="#ffda49" strokeWidth=".35"/>
  <rect x="0" y="0" width="100" height={FIELD_WIDTH} fill="none" stroke="#e8f9e8" strokeWidth=".28"/>
  {frame.players.map(p=>{
   const contact=frame.players.find(q=>q.id===p.contactTarget),braced=!!p.contactPose&&!!contact;
   const timing=frame.spriteTimings?.[p.id];
   const catchAt=timing?.catchAt??(p.ballPose==='dive-catch'&&p.ballPoseUntil!==undefined?p.ballPoseUntil-6:undefined);
   const catchRelative=catchAt===undefined?undefined:frame.tick-catchAt;
   const anticipatesDive=!p.contactPose&&catchRelative!==undefined&&catchRelative>=-3&&catchRelative<6;
   const gesture=anticipatesDive?'dive-catch':!braced&&p.ballPose&&frame.tick<(p.ballPoseUntil??0)?p.ballPose:undefined;
   const throwing=gesture==='throw',jumping=gesture==='jump-catch',oneHand=gesture==='one-hand-catch'||gesture==='deflect',divingCatch=gesture==='dive-catch',receiving=gesture==='receive'||jumping||oneHand||divingCatch,handoff=gesture==='handoff',kicking=gesture==='kick',recovering=gesture==='recover';
   const angle=divingCatch&&timing?.catchAngle!==undefined?timing.catchAngle:gesture&&p.ballPoseAngle!==undefined?p.ballPoseAngle:braced&&contact?Math.atan2(contact.y-p.y,contact.x-p.x)*180/Math.PI:facingAngle(p,direction(p.team),frame.ball.holder===p.id)??p.face??(direction(p.team)===1?0:180);
   const home=p.team==='home',big=p.role==='OL'||p.role==='DL',gear=p.appearance??{};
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
   // Anticipation, catch and landing are strictly visual; holder/ball come
   // from the replay, so no ball is shown in the hands until actual possession.
   // The voluntary dive follows the real carrier path and actual landing frame.
   // A tackle retains its existing linked contact pose; a clean dive has its
   // own secured-ball silhouette and recovery.
   if(p.movePose==='forward-dive'&&((carrier&&!down&&move==='forward-dive')||(down&&!contact))){
    const rise=down?Math.max(0,Math.min(1,(frame.tick-(p.moveUntil??frame.tick))/5)):0;
    const progress=frame.carrierDiveProgress??Math.max(0,Math.min(1,(frame.tick-(p.moveStart??frame.tick))/FORWARD_DIVE_TICKS));
    const pose=carrierDivePose(progress,down&&(frame.carrierDiveProgress===undefined||progress>=1),rise),h=pose.horizontal;
    return <g key={p.id} data-athlete={p.id} data-carrier-dive={down?'land':'launch'} transform={`translate(${p.x} ${p.y})`}>
     <ellipse rx={1.05+.26*h} ry=".69" fill="#092c20" opacity={down?.51:.41}/>
     {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
     {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
     <g transform={`rotate(${p.moveAngle??angle}) scale(${pose.scale})`}>
      <AthleteArt home={home} big={big} gear={gear} skin={skin} {...pose} handOpen={false}/>
      <GearMark brand={gear.brands?.helmet} x={pose.head.x-.12} y={-.16}/>
      <GearMark brand={gear.brands?.jersey} x={pose.shoulderX-.2} y={-.40} size={.28}/>
      <GearMark brand={sponsors?.[p.team]??undefined} x={pose.shoulderX-.2} y={.40} size={.26}/>
      {carrier&&<g transform={`translate(${pose.arms[1].hand.x-.1} ${pose.arms[1].hand.y})`}><FootballGlyph scale={.86}/></g>}
     </g>
     <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
    </g>;
   }
   if(divingCatch&&catchRelative!==undefined&&!prone){
    const d=diveCatchPose(catchRelative),h=d.horizontal,shoulderX=.12+.38*h,hipX=-.34-.43*h;
    const arms=[-1,1].map(side=>({shoulder:{x:shoulderX-.12,y:side*.68},elbow:{x:(shoulderX+d.reach)*.51,y:side*(.84-.30*h)},hand:{x:d.reach,y:side*(.72-.39*h)}}));
    const legs=[-1,1].map(side=>({hip:{x:hipX,y:side*.26},knee:{x:hipX-.19-.27*h,y:side*(.29+.15*d.land)},foot:{x:hipX-.35-.47*h,y:side*(.31+.30*d.land)}}));
    const head={x:shoulderX+.08+.17*h,y:0};
    return <g key={p.id} data-athlete={p.id} transform={`translate(${p.x} ${p.y})`}>
     <ellipse rx={1.07+.27*h} ry=".70" fill="#092c20" opacity={.51-.18*d.lift}/>
     {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
     {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
     <g transform={`rotate(${angle}) scale(${d.scale})`}>
      <AthleteArt home={home} big={big} gear={gear} skin={skin} arms={arms} legs={legs} head={head} shoulderX={shoulderX} hipX={hipX} horizontal={h} handOpen={!carrier}/>
      <GearMark brand={gear.brands?.helmet} x={head.x-.12} y={-.16}/>
      <GearMark brand={gear.brands?.jersey} x={shoulderX-.2} y={-.40} size={.28}/>
      <GearMark brand={sponsors?.[p.team]??undefined} x={shoulderX-.2} y={.40} size={.26}/>
      {carrier&&<g transform={`translate(${d.reach-.10} 0) rotate(90)`}><FootballGlyph scale={.76}/></g>}
     </g>
     <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
    </g>;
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
    return <g key={p.id} data-athlete={p.id} transform={`translate(${p.x} ${p.y})`}>
     <ellipse rx="1.25" ry=".65" fill="#092c20" opacity=".48"/>
     {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
     {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
     <g transform={`rotate(${facing}) translate(${-(settle?.retreat??0)} 0) scale(${groundScale})`}>
      <AthleteArt home={home} big={big} gear={gear} skin={skin} arms={arms} legs={legs} head={{x:headX,y:headY}} shoulderX={shoulderX} hipX={hipX} horizontal={stretch} handOpen={tackling||diving}/>
      <GearMark brand={gear.brands?.helmet} x={headX-.14} y={headY-.18}/>
      <GearMark brand={gear.brands?.jersey} x={hipX+.35} y={-.19} size={.37}/><GearMark brand={sponsors?.[p.team]??undefined} x={hipX+.35} y={.23} size={.34}/>
      {carrier&&<g transform="translate(.18 .44)"><FootballGlyph scale={.88}/></g>}
     </g>
     <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
    </g>;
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
   const legs=qbPose?.legs??(kicking?[{hip:{x:-.27,y:-.27},knee:{x:-.61,y:-.37},foot:{x:-.87,y:-.43}},{hip:{x:-.27,y:.27},knee:{x:.36,y:.39},foot:{x:1.37,y:.25}}]:motion.legs);
   const head=qbPose?.head??{x:.11+bob*.25,y:0};
   const turn=qbPose?.turn??((move?(p.moveAngle??angle)+moveTurn:angle)+(shedding?swim.turn:stumble&&!move?25:miss?-25:recoveryAmount>0?18*recoveryAmount:0));
   const size=move==='flip'?(1+.30*Math.sin(moveT*Math.PI))+' '+Math.max(.32,Math.abs(Math.cos(moveT*Math.PI*2))):move==='hurdle'||move==='leap'?'1.12 .9':recovering?'1.12 .88':miss?'1.12 .89':(1+Math.min(.12,(p.elevation??0)*.07));
   const ballHand=arms[1].hand;
   return <g key={p.id} data-athlete={p.id} data-qb-motion={qbPose?.stage} transform={`translate(${p.x} ${p.y})`}>
    <ellipse rx="1.05" ry=".75" fill="#092c20" opacity={jumping?.35:.55} transform="translate(.18 .22)"/>
    {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
    {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
    <g transform={`translate(0 ${-jumpHeight}) rotate(${turn}) scale(${size})`}>
     <AthleteArt home={home} big={big} gear={gear} skin={skin} arms={arms} legs={legs} head={head} shoulderX={-.10} hipX={-.36} horizontal={0} headRotation={qbPose?.headRotation} handOpen={block||shedding||receiving||recovering||qbTiming?.kind==='snap'}/>
     <g transform={qbPose?`rotate(${qbPose.headRotation} ${head.x} ${head.y})`:undefined}><GearMark brand={gear.brands?.helmet} x={head.x-.14} y={-.18}/></g>
     <GearMark brand={gear.brands?.jersey} x={-.25} y={-.53} size={.26}/><GearMark brand={sponsors?.[p.team]??undefined} x={-.25} y={.53} size={.25}/>
     {carrier&&<g transform={`translate(${qbPose?.ball.x??(receiving||handoff?1.02:ballHand.x-.08)} ${qbPose?.ball.y??(receiving||handoff?0:ballHand.y)}) rotate(${qbPose?.ballAngle??(receiving||handoff?90:0)})`}><FootballGlyph scale={.83}/></g>}
    </g>
    {(stumble||miss)&&<path d="M-1.3 -.65l-.35 -.23 M-1.4 0h-.4 M-1.3 .65l-.35 .23" stroke="#f4e4c0" strokeWidth=".18" opacity=".75"/>}
    <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
   </g>;
  })}
  {!frame.ball.holder&&ballView.airborne&&<ellipse cx={displayBall.x} cy={displayBall.y} rx={.48*ballView.shadowScale} ry={.26*ballView.shadowScale} fill="#102b1d" opacity={ballView.shadowOpacity}/>}
  {!frame.players.some(p=>p.id===frame.ball.holder)&&<g transform={`translate(${displayBall.x} ${displayBall.y-ballView.offset*releaseBlend})`}><FootballGlyph scale={.83+(ballView.scale-.83)*releaseBlend} flight={frame.ball.flight&&releaseBlend>.15}/></g>}
  {frame.ball.loose&&<g><circle cx={frame.ball.x} cy={frame.ball.y} r={1.1+.4*Math.abs(Math.sin(frame.tick))} fill="none" stroke="#ffcc55" strokeWidth=".24" strokeDasharray=".5 .3"/><text x={frame.ball.x} y={frame.ball.y-1.8} fontSize="1.1" fontWeight="bold" textAnchor="middle" fill="#fff2b3" stroke="#183128" strokeWidth=".14" paintOrder="stroke">!</text></g>}
 </svg>;
}
