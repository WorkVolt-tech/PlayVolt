import React,{useId} from 'react';
import type {GearAppearance} from '../shared/equipment';
import type {ArmPose,LegPose,XY} from './athleteMotion';

type Props={home:boolean;big:boolean;gear:GearAppearance;skin:string;arms:ArmPose[];legs:LegPose[];head:XY;shoulderX:number;hipX:number;horizontal:number;handOpen?:boolean;headRotation?:number};
function blend(color:string,target:number,weight:number){
 const normalized=/^#[0-9a-f]{6}$/i.test(color)?color:'#8494a8';
 const raw=parseInt(normalized.slice(1),16);
 return '#'+[raw>>16&255,raw>>8&255,raw&255].map(x=>Math.round(x+(target-x)*weight).toString(16).padStart(2,'0')).join('');
}
const angle=(a:XY,b:XY)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const line=(a:XY,b:XY,c:XY)=>`M${a.x} ${a.y} Q${b.x} ${b.y} ${c.x} ${c.y}`;
export function AthleteArt({home,big,gear,skin,arms,legs,head,shoulderX,hipX,horizontal,handOpen=false,headRotation=0}:Props){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const jersey=gear.jersey??(home?'#245dc6':'#c52e3b'),helmet=gear.helmet??'#20334e',pants=gear.pants??'#d8e0e8',gloves=gear.gloves??'#e9edf2',cleats=gear.cleats??'#152435',accent=gear['shoulder-pads']??'#ecf4fa';
 const grad=(name:string)=>`url(#${uid}-${name})`;
 const defs=[['jersey',jersey],['skin',skin],['pants',pants],['glove',gloves],['cleat',cleats]] as const;
 const h=Math.max(0,Math.min(1,horizontal));
 const w=(big?.87:.76)*(1-.16*h),headW=big?.53:.50;
 return <g data-player-art="overhead" strokeLinejoin="round">
  <defs>
   {defs.map(([name,c])=><linearGradient key={name} id={uid+'-'+name} x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0" stopColor={blend(c,255,.32)}/><stop offset=".36" stopColor={c}/><stop offset="1" stopColor={blend(c,0,.40)}/></linearGradient>)}
   
  </defs>
  {legs.map((l,i)=><g key={'leg'+i}>
   <path d={line(l.hip,l.knee,l.foot)} fill="none" stroke="#182735" strokeWidth={.32+.08*h} strokeLinecap="round"/>
   <path d={line(l.hip,l.knee,l.foot)} fill="none" stroke={grad('pants')} strokeWidth={.255+.08*h} strokeLinecap="round"/>
   <g transform={`translate(${l.foot.x} ${l.foot.y}) rotate(${h>.4?angle(l.knee,l.foot)+180:0})`}>
    <path d="M-.21 -.12 Q-.27 0 -.19 .13 L.10 .14 Q.25 .10 .25 0 Q.25 -.11 .10 -.14Z" fill={grad('cleat')} stroke="#101c28" strokeWidth=".035"/>
    <path d="M-.06 -.085V.085 M.02 -.085V.085 M.1 -.075V.075" stroke={blend(cleats,255,.43)} strokeWidth=".022" opacity=".7"/>
   </g>
  </g>)}
  {/* Bare, separately shaded forearms; gloves are independent material. */}
  {arms.map((a,i)=><g key={'arm'+i} strokeLinecap="round" fill="none">
   <path d={line(a.shoulder,a.elbow,a.hand)} stroke={blend(skin,0,.55)} strokeWidth=".38"/>
   <path d={line(a.shoulder,a.elbow,a.hand)} stroke={grad('skin')} strokeWidth=".32"/>
   <path d={`M${a.shoulder.x} ${a.shoulder.y} L${(a.shoulder.x+a.elbow.x)/2} ${(a.shoulder.y+a.elbow.y)/2}`} stroke={grad('jersey')} strokeWidth=".43"/>
  </g>)}
  {h>.04&&<g>
   <path d={`M${hipX} -.37 Q${hipX-.15} 0 ${hipX} .37 L${shoulderX-.15} ${w*.8} Q${shoulderX+.23} 0 ${shoulderX-.15} ${-w*.8}Z`} fill={grad('jersey')} stroke="#102338" strokeWidth=".055"/>
   <path d={`M${hipX+.12} -.28 Q${shoulderX-.3} -.37 ${shoulderX-.18} -.49 M${hipX+.12} .28 Q${shoulderX-.3} .37 ${shoulderX-.18} .49`} fill="none" stroke={blend(jersey,0,.36)} opacity=".7" strokeWidth=".045"/>
   <path d={`M${hipX+.15} 0 H${shoulderX-.2}`} fill="none" stroke={blend(jersey,255,.3)} opacity=".45" strokeWidth=".04"/>
  </g>}
  {/* Standing: rounded shoulder pads sit directly beside the helmet, hiding the back. */}
  <g transform={`translate(${shoulderX} 0)`}>
   <path d={`M-.49 -.34 Q-.61 0 -.49 .34 L.14 .56 Q.34 0 .14 -.56Z`} fill={grad('jersey')} stroke="#102338" strokeWidth=".045"/>
   {[-1,1].map(s=><g key={s} transform={`scale(1 ${s})`}>
    <path d={`M-.36 .27 Q-.55 .36 -.49 ${w-.06} Q-.29 ${w+.14} .09 ${w+.08} Q.35 ${w-.01} .28 .46 Q.20 .20 -.03 .25Z`} fill={grad('jersey')} stroke="#13283b" strokeWidth=".065"/>
    <path d={`M-.37 ${w-.07} Q-.08 ${w+.02} .20 ${w-.08}`} fill="none" stroke={accent} strokeWidth=".14"/>
    <path d={`M-.38 .34 Q-.35 .23 -.12 .30`} fill="none" stroke={blend(jersey,255,.5)} opacity=".62" strokeWidth=".045"/>
   </g>)}
   {gear['protective-gear']&&<path d="M-.45 -.39v.78" stroke={gear['protective-gear']} strokeWidth=".09" opacity=".9"/>}
  </g>
  <g transform={`translate(${head.x} ${head.y}) rotate(${headRotation})`}>
   <ellipse rx=".60" ry={headW+.035} fill="#0b1523" stroke="#08131f" strokeWidth=".048"/>
   <ellipse cx="0" cy="0" rx=".545" ry={headW} fill={helmet} stroke={blend(helmet,255,.35)} strokeWidth=".038"/>
   <path d={`M-.46 -.18 Q-.38 ${-headW*.90} .15 ${-headW*.78} Q.37 -.28 .36 -.12 Q.11 -.34 -.46 -.18Z`} fill={blend(helmet,255,.40)} opacity=".52"/>
   <path d={`M-.42 .20 Q.05 ${headW*.69} .43 .13 Q.40 ${headW*.92} -.14 ${headW*.90} Q-.36 ${headW*.76} -.42 .20Z`} fill={blend(helmet,0,.45)} opacity=".64"/>
   <path d={`M-.43 0 Q0 -.045 .51 0`} fill="none" stroke="#edf1f5" strokeWidth=".115"/>
   <path d={`M-.32 ${-headW*.72} Q-.07 ${-headW*.90} .27 ${-headW*.66}`} fill="none" stroke="#fff" strokeWidth=".052" strokeLinecap="round" opacity=".48"/><path d={`M-.42 ${-headW*.42} Q-.54 0 -.40 ${headW*.40}`} stroke="#a7bed3" strokeWidth=".03" opacity=".42" fill="none"/>
   <path d={`M.25 ${-headW*.86} Q.61 ${-headW*.81} .65 0 Q.61 ${headW*.81} .25 ${headW*.86}`} fill="none" stroke="#0a1825" strokeWidth=".10" opacity=".9"/>
   <path d={`M.25 ${-headW*.86} Q.61 ${-headW*.81} .65 0 Q.61 ${headW*.81} .25 ${headW*.86}`} fill="none" stroke={gear.visor??'#b8c8d8'} strokeWidth=".058"/>
   <path d={`M.43 ${-headW*.61} Q.70 0 .43 ${headW*.61}`} fill="none" stroke={gear.visor??'#e8edf1'} strokeWidth=".038"/>
  </g>
  {arms.map((a,i)=><g key={'hand'+i} transform={`translate(${a.hand.x} ${a.hand.y}) rotate(${angle(a.elbow,a.hand)})`}>
   <path d="M-.18 -.115v.23" stroke={gear['wrist-arm']??blend(gloves,255,.1)} strokeWidth=".105" strokeLinecap="round"/>
   {handOpen?<path d="M-.13 -.12Q-.04 -.17 .03 -.14L.16 -.15Q.22 -.15 .22 -.09L.15 -.05L.24 -.035 Q.28 .015 .23 .06L.14 .07L.19 .12Q.19 .17 .12 .17L.02 .125Q-.06 .19 -.13 .10Z" fill={grad('glove')} stroke="#263847" strokeWidth=".033"/>:<path d="M-.12 -.12 Q.02 -.17 .18 -.11 Q.25 0 .17 .13 Q.02 .18 -.13 .11Z" fill={grad('glove')} stroke="#263847" strokeWidth=".033"/>}
   <path d="M.06 -.08Q.11 0 .055 .085" stroke={blend(gloves,0,.32)} fill="none" strokeWidth=".022" opacity=".8"/>
  </g>)}
 </g>;
}
