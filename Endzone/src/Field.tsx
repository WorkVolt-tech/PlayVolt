import React from 'react';
import {tackleHands,groundedTackler} from './tackleAlignment';
import {MANUFACTURER_MARKS} from '../shared/manufacturerMarks';
import {MANUFACTURERS,type ManufacturerId} from '../shared/equipment';
import {ballPerspective} from './ballPerspective';
import type {PresentationFrame} from './playback';
import {FIELD_WIDTH} from '../shared/simulation';
import {direction,type Match,type Team} from '../shared/football';
import {cameraCenter,playerKey} from './watchCamera';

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
   const gesture=!braced&&p.ballPose&&frame.tick<(p.ballPoseUntil??0)?p.ballPose:undefined;
   const throwing=gesture==='throw',jumping=gesture==='jump-catch',oneHand=gesture==='one-hand-catch'||gesture==='deflect',divingCatch=gesture==='dive-catch',receiving=gesture==='receive'||jumping||oneHand||divingCatch,handoff=gesture==='handoff',kicking=gesture==='kick',recovering=gesture==='recover';
   const angle=gesture&&p.ballPoseAngle!==undefined?p.ballPoseAngle:braced&&contact?Math.atan2(contact.y-p.y,contact.x-p.x)*180/Math.PI:Math.abs(p.vx)+Math.abs(p.vy)>.1?Math.atan2(p.vy,p.vx)*180/Math.PI:(direction(p.team)===1?0:180);
   const home=p.team==='home',big=p.role==='OL'||p.role==='DL',c=home?'#49bdf7':'#f16b72',helmet=p.appearance?.helmet??(home?'#c7f5ff':'#ffe3e3'),gear=p.appearance??{};
   const carrier=frame.ball.holder===p.id,down=p.contactPose==='down',diving=p.contactPose==='dive'||p.contactPose==='dive-miss',tackling=p.contactPose==='tackle'||p.contactPose==='dive',miss=p.contactPose==='miss'||p.contactPose==='dive-miss',stumble=p.contactPose==='stumble';
   const terminalContact=frame.contactProgress!==undefined&&!!contact&&((down&&frame.ball.holder===p.id&&(contact.contactPose==='tackle'||contact.contactPose==='dive'))||(tackling&&contact.contactPose==='down'&&frame.ball.holder===contact.id))&&contact.contactTarget===p.id;
   const fall=terminalContact?Math.max(0,Math.min(1,frame.contactProgress??0)):0;
   const eased=fall*fall*(3-2*fall);
   // Replay-clock driven gait: pause and rewind preserve the same pose.
   const move=carrier&&!down&&frame.tick<(p.moveUntil??0)?p.movePose:undefined;
   const moveT=Math.max(0,Math.min(1,(frame.tick-(p.moveStart??frame.tick))/Math.max(1,(p.moveUntil??frame.tick)-(p.moveStart??frame.tick))));
   const moveTurn=move==='spin'?360*moveT:move==='double-juke'?Math.sin(moveT*Math.PI*4)*34*(p.moveSide??1):move==='juke'?Math.sin(moveT*Math.PI*2)*30*(p.moveSide??1):move==='truck'?-12*Math.sin(moveT*Math.PI):0;
   const speed=Math.hypot(p.vx,p.vy),stride=Math.min(1,speed/7),moving=!braced&&!gesture&&speed>.18;
   const phase=(p.id.charCodeAt(0)+Number(p.id.slice(1)||0)*.73)+frame.tick*.1*Math.PI*2*(1.6+stride*1.5);
   const swing=moving?Math.sin(phase)*stride*(big?.36:.55):0;
   const legSwing=swing*.42*(1-(frame.missRecovery?.[p.id]?Math.max(0,1-frame.missRecovery[p.id].progress)*.65:0));
   const bob=moving?Math.abs(Math.sin(phase))*stride*.10:0;
   const leftHand=oneHand?1.85:divingCatch?1.7:recovering?1.3:jumping?1.55:receiving||handoff?1.18:throwing?.55:.69+swing,rightHand=oneHand?.45:divingCatch?1.7:recovering?1.3:jumping?1.55:throwing?1.45:receiving||handoff?1.18:carrier?.47:.69-swing;
   const leftY=recovering?-.24:receiving||handoff?-.38:-.75,rightY=recovering?.24:throwing?.28:receiving||handoff?.38:carrier?.48:.75;
   const jumpHeight=(p.elevation??0)*1.6+(jumping&&p.elevation===undefined?Math.sin(Math.PI*Math.max(0,Math.min(1,1-((p.ballPoseUntil??frame.tick)-frame.tick)/5)))*.8:0);
   // Only tackle/dive poses use the alternate horizontal anatomy. Standing and other gestures retain the original sprite.
   const recovery=frame.missRecovery?.[p.id];
   const recoveryAmount=recovery?Math.max(0,1-recovery.progress):0;
   const prone=down||diving||tackling||recoveryAmount>.45;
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
    return <g key={p.id} data-athlete={p.id} transform={`translate(${p.x} ${p.y})`}>
     <ellipse rx="1.25" ry=".65" fill="#092c20" opacity=".48"/>
     {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
     {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
     <g transform={`rotate(${facing}) translate(${- (settle?.retreat??0)} 0)`}>
      {[-1,1].map(side=>{
       const kneeX=hipX-.34+(settle?.turn??0)*.003,kneeY=side*(.35+bend)+(settle?.turn??0)*.012,footX=kneeX-.34+.26*bend,footY=side*(.28+bend)+(settle?.turn??0)*.018;
       return <g key={side} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M${hipX+.14} ${side*.30} Q${hipX-.1} ${side*.34} ${kneeX} ${kneeY} L${footX} ${footY}`} stroke={gear.pants??c} strokeWidth=".38"/>
        <path d={`M${footX} ${footY} l-.23 ${side*.025}`} stroke={gear.cleats??'#182e3b'} strokeWidth=".29"/>
       </g>;
      })}
      <path d={`M${hipX} -.37 Q${hipX-.16} 0 ${hipX} .37 L${shoulderX-.24} ${half} Q${shoulderX+.25} ${half} ${shoulderX+.25} 0 Q${shoulderX+.25} ${-half} ${shoulderX-.24} ${-half} Z`} fill={c} stroke="#102335" strokeWidth=".13"/>
      {gear.jersey&&<path d={`M${hipX+.18} 0 H${shoulderX-.12}`} stroke={gear.jersey} strokeWidth=".22"/>}
      {gear['shoulder-pads']&&<path d={`M${shoulderX-.32} ${-half} h.4 M${shoulderX-.32} ${half} h.4`} stroke={gear['shoulder-pads']} strokeWidth=".23" strokeLinecap="round"/>}
      {gear['protective-gear']&&<path d={`M${hipX+.1} -.32v.64`} stroke={gear['protective-gear']} strokeWidth=".18"/>}
      {[-1,1].map(side=>{
       const hx=wrap?.x??(down?(carrier?.35:.72):reach),hy=side*(wrap?.y??(down?.43:diving?.39:.48));
       return <g key={side}><path d={`M${shoulderX-.22} ${side*half} Q${wrap?.elbowX??shoulderX+.18} ${side*(wrap?.elbowY??half+.18)} ${hx} ${hy}`} fill="none" stroke={c} strokeWidth=".43" strokeLinecap="round"/><circle cx={hx} cy={hy} r=".18" fill={gear.gloves??gear.skinTone??'#f2e1c5'}/>{gear['wrist-arm']&&<path d={`M${hx-.17} ${hy} l-.1 ${side*.13}`} stroke={gear['wrist-arm']} strokeWidth=".2"/>}</g>;
      })}
      <ellipse cx={headX} cy={headY} rx=".50" ry=".45" fill={helmet} stroke="#13283c" strokeWidth=".12"/>
      <path d={`M${headX-.42} ${headY} h.84`} stroke={home?'#2479b1':'#a82e40'} strokeWidth=".15"/>
      <path d={`M${headX+.40} ${headY-.27} v.54`} stroke={gear.visor??'#263746'} strokeWidth={gear.visor?'.28':'.16'}/>
      <GearMark brand={gear.brands?.helmet} x={headX-.14} y={headY-.18}/>
      <GearMark brand={gear.brands?.jersey} x={hipX+.35} y={-.19} size={.37}/><GearMark brand={sponsors?.[p.team]??undefined} x={hipX+.35} y={.23} size={.34}/>
      {carrier&&<g transform="translate(.18 .44)"><FootballGlyph scale={.88}/></g>}
     </g>
     <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
    </g>;
   }
   return <g key={p.id} data-athlete={p.id} transform={'translate('+p.x+' '+p.y+')'}>
    <ellipse rx="1.05" ry=".75" fill="#092c20" opacity={jumping?.35:.55} transform="translate(.18 .22)"/>
    {followKey===playerKey(p)&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
    {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
    <g transform={'translate(0 '+(-jumpHeight)+') rotate('+((move?(p.moveAngle??angle)+moveTurn:angle)+(terminalContact?(down?35:-12)*eased:down?90:stumble&&!move?25:miss?-25:recoveryAmount>0?18*recoveryAmount:0))+') scale('+(move==='flip'?(1+.5*Math.sin(moveT*Math.PI))+' '+Math.max(.22,Math.abs(Math.cos(moveT*Math.PI*2))):move==='hurdle'||move==='leap'?'1.3 .72':recovering?'1.3 .78':terminalContact?(1+.23*eased)+' '+(1-.12*eased):down?'1.65 .72':divingCatch?'1.75 .65':diving?'1.85 .66':tackling?'1.25 .85':miss?'1.35 .7':moving?(1+stride*.10)+' '+(1-stride*.045):'1 1')+')'}>
     {diving&&<g strokeLinecap="round"><path d="M-1.65 -.5L-.6 -.35 M-1.65 .5L-.6 .35" stroke={gear.pants??c} strokeWidth=".44"/><path d="M-1.65 -.5h-.25 M-1.65 .5h-.25" stroke={gear.cleats??'#182e3b'} strokeWidth=".34"/></g>}
     {kicking&&<g stroke={c} strokeWidth=".48" strokeLinecap="round"><path d="M-.52 -.4L-1.15 -.55" /><path d="M-.52 .42Q.15 .45 1.45 .25" fill="none"/><path d="M1.45 .25l.25 -.04" stroke="#182e3b"/></g>}
     {moving&&<g fill="none" stroke={c} strokeWidth=".43" strokeLinecap="round">
       <path d={`M-.48 -.42 Q${-.66+legSwing*.4} -.55 ${-.84+legSwing} -.48 M-.48 .42 Q${-.66-legSwing*.4} .55 ${-.84-legSwing} .48`}/>
       <path d={`M${-.84+legSwing} -.48h-.18 M${-.84-legSwing} .48h-.18`} stroke={gear.cleats??'#182e3b'} strokeWidth=".31"/>
     </g>}
     {braced&&!down&&<path d="M-.95 -.52L-1.38 -.84 M-.95 .52L-1.38 .84" stroke={c} strokeWidth=".42" strokeLinecap="round"/>}
     <rect x="-.7" y={big?-1.02:-.84} width="1.25" height={big?2.04:1.68} rx=".42" fill={c} stroke="#102335" strokeWidth=".13"/>
     {gear.jersey&&<path d="M-.55 -.12h.75" stroke={gear.jersey} strokeWidth=".24"/>}
     {gear['shoulder-pads']&&<path d="M-.44 -.85h.64 M-.44 .85h.64" stroke={gear['shoulder-pads']} strokeWidth=".26" strokeLinecap="round"/>}
     {gear.pants&&<path d="M-.68 -.43l-.35 -.08 M-.68 .43l-.35 .08" stroke={gear.pants} strokeWidth=".38" strokeLinecap="round"/>}
     {gear['protective-gear']&&<path d="M-.7 -.64v1.28" stroke={gear['protective-gear']} strokeWidth=".18"/>}
     {terminalContact&&!diving&&<g strokeLinecap="round"><path d="M-.65 -.4L-1.12 -.48 M-.65 .4L-1.12 .48" stroke={gear.pants??c} strokeWidth=".43"/><path d="M-1.12 -.48h-.28 M-1.12 .48h-.28" stroke={gear.cleats??'#182e3b'} strokeWidth=".34"/></g>}
     {gear.cleats&&!moving&&!terminalContact&&<path d="M-1.17 -.42h.28 M-1.17 .42h.28" stroke={gear.cleats} strokeWidth=".32" strokeLinecap="round"/>}
     <path d={move==='stiff-arm'?'M-.15 -.88 Q.65 -1.2 1.85 -1.05 M-.15 .88 Q.4 .85 .55 .45':braced?(p.contactPose==='strip'?'M-.15 -.88 Q.5 -1.1 1.5 -.24 M-.15 .88 Q.45 .85 .85 .55':p.contactPose==='shed'?'M-.15 -.88 Q.65 -1.25 1.1 -.95 M-.15 .88 Q.45 .95 .9 .35':'M-.15 -.88 Q.55 -.83 1.12 -.48 M-.15 .88 Q.55 .83 1.12 .48'):`M-.15 -.88 Q${.15+swing*.5} -1.08 ${leftHand} ${leftY} M-.15 .88 Q${.15-swing*.5} ${carrier?.74:1.08} ${rightHand} ${rightY}`} fill="none" stroke={c} strokeWidth=".48" strokeLinecap="round"/>
     <circle cx={move==='stiff-arm'?1.85:braced?(p.contactPose==='strip'?1.5:1.12):leftHand} cy={move==='stiff-arm'?-1.05:braced?(p.contactPose==='strip'?-.24:p.contactPose==='shed'?-.95:-.48):leftY} r=".19" fill={gear.gloves??gear.skinTone??'#f2e1c5'}/><circle cx={move==='stiff-arm'?.55:braced?(p.contactPose==='strip'?.85:p.contactPose==='shed'?.9:1.12):rightHand} cy={move==='stiff-arm'?.45:braced?(p.contactPose==='strip'?.55:p.contactPose==='shed'?.35:.48):rightY} r=".19" fill={gear.gloves??gear.skinTone??'#f2e1c5'}/>
     {carrier&&<g transform={`translate(${move==='stiff-arm'?.55:braced?.78:receiving||handoff?1.05:throwing?rightHand:recovering?1.1:.36} ${move==='stiff-arm'?.45:braced?.42:receiving||handoff?0:throwing?rightY:recovering?0:.48}) rotate(${receiving||handoff?90:0})`}><FootballGlyph scale={.88}/></g>}
     <ellipse cx={.38+bob} rx=".57" ry=".53" fill={helmet} stroke="#13283c" strokeWidth=".12"/>
     {gear['wrist-arm']&&<path d="M.32 -.87l.15 .2 M.32 .87l.15 -.2" stroke={gear['wrist-arm']} strokeWidth=".24"/>}
     <GearMark brand={gear.brands?.helmet} x={.24+bob} y={-.18}/><GearMark brand={gear.brands?.jersey} x={-.32} y={-.36} size={.37}/><GearMark brand={sponsors?.[p.team]??undefined} x={-.32} y={.36} size={.34}/>
     <path d="M-.06 0H.83" stroke={home?'#2479b1':'#a82e40'} strokeWidth=".18"/><path d="M.82 -.32v.64" stroke={gear.visor??'#263746'} strokeWidth={gear.visor?'.32':'.17'}/>
    </g>
    {(down||stumble||miss||diving)&&<path d="M-1.6 -.65l-.5 -.3 M-1.75 0h-.55 M-1.6 .65l-.5 .3" stroke="#f4e4c0" strokeWidth=".18" opacity=".85"/>}
    <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
   </g>;
  })}
  {!frame.ball.holder&&ballView.airborne&&<ellipse cx={frame.ball.x} cy={frame.ball.y} rx={.48*ballView.shadowScale} ry={.26*ballView.shadowScale} fill="#102b1d" opacity={ballView.shadowOpacity}/>}
  {!frame.players.some(p=>p.id===frame.ball.holder)&&<g transform={`translate(${frame.ball.x} ${frame.ball.y-ballView.offset})`}><FootballGlyph scale={ballView.scale} flight={frame.ball.flight}/></g>}
  {frame.ball.loose&&<g><circle cx={frame.ball.x} cy={frame.ball.y} r={1.1+.4*Math.abs(Math.sin(frame.tick))} fill="none" stroke="#ffcc55" strokeWidth=".24" strokeDasharray=".5 .3"/><text x={frame.ball.x} y={frame.ball.y-1.8} fontSize="1.1" fontWeight="bold" textAnchor="middle" fill="#fff2b3" stroke="#183128" strokeWidth=".14" paintOrder="stroke">!</text></g>}
 </svg>;
}
