import React from 'react';
import type {Frame} from '../shared/simulation';
type Player=Frame['players'][number];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function contactMotion(p:Player,q:Player,progress:number){
 const t=clamp(progress),fall=clamp((t-.16)/.64),smooth=fall*fall*(3-2*fall);
 const down=p.contactPose==='down',dive=p.contactPose==='dive'||p.contactPose==='dive-miss',miss=p.contactPose==='miss'||p.contactPose==='dive-miss',stumble=p.contactPose==='stumble';
 const angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
 const side=p.y<q.y?-1:1;
 return {angle:angle+(down?180:0)+side*(down?45*smooth:miss?24:stumble?18:12*smooth),fall:smooth,down,dive,miss,stumble,
  shift:down?-.10*smooth:dive?.16*(1-smooth):.10*(1-smooth),reach:down?.50:miss?1.0:dive?1.48:lerp(1.22,.94,smooth)};
}
export function ContactAthlete({player:p,target:q,progress,carrier,followed}:{player:Player;target:Player;progress:number;carrier:boolean;followed:boolean}){
 const m=contactMotion(p,q,progress),home=p.team==='home',gear=p.appearance??{},shirt=home?'#49bdf7':'#f16b72',pants=gear.pants??shirt,shoe=gear.cleats??'#182e3b',glove=gear.gloves??'#f2e1c5',helmet=gear.helmet??(home?'#c7f5ff':'#ffe3e3'),big=p.role==='OL'||p.role==='DL';
 const prone=m.down||m.dive||p.contactPose==='tackle',extension=prone?m.fall:0;
 const kneeX=-.85-.25*extension,footX=-1.20-.45*extension,spread=.39+.12*extension;
 const handX=m.reach,handY=m.down?.42:m.miss?.76:.34;
 return <g transform={`translate(${p.x} ${p.y})`}>
  <ellipse rx={1.0+.25*extension} ry=".68" fill="#092c20" opacity=".48"/>
  {followed&&<circle r="1.65" fill="none" stroke="#73eaff" strokeWidth=".32"/>}
  {carrier&&<circle r="1.35" fill="none" stroke="#fff06a" strokeWidth=".22"/>}
  <g transform={`rotate(${m.angle}) translate(${m.shift} 0)`}>
   {/* Independent thighs, knees, shins, and cleats; never tint footwear with jersey. */}
   {[-1,1].map((side,i)=><g key={side} strokeLinecap="round" strokeLinejoin="round">
    <path d={`M-.5 ${side*.38} L${kneeX} ${side*(spread+.13)} L${footX+(i===0?.12*extension:0)} ${side*spread}`} fill="none" stroke={pants} strokeWidth=".43"/>
    <path d={`M${footX+(i===0?.12*extension:0)} ${side*spread} h-.28`} stroke={shoe} strokeWidth=".34"/>
   </g>)}
   <rect x="-.70" y={big?-.94:-.80} width={1.25+.10*extension} height={big?1.88:1.60} rx=".40" fill={shirt} stroke="#102335" strokeWidth=".13"/>
   {gear.jersey&&<path d="M-.55 -.12h.75" stroke={gear.jersey} strokeWidth=".24"/>}
   {gear['shoulder-pads']&&<path d="M-.44 -.74h.64 M-.44 .74h.64" stroke={gear['shoulder-pads']} strokeWidth=".26" strokeLinecap="round"/>}
   {gear['protective-gear']&&<path d="M-.65 -.55v1.1" stroke={gear['protective-gear']} strokeWidth=".18"/>}
   {[-1,1].map(side=><g key={side}>
    <path d={`M-.12 ${side*.78} Q.48 ${side*(.98-.18*extension)} ${handX} ${side*handY}`} fill="none" stroke={shirt} strokeWidth=".46" strokeLinecap="round"/>
    <circle cx={handX} cy={side*handY} r=".19" fill={glove}/>
    {gear['wrist-arm']&&<path d={`M.40 ${side*.76}l.15 ${side*-.14}`} stroke={gear['wrist-arm']} strokeWidth=".22"/>}
   </g>)}
   <ellipse cx=".38" rx=".57" ry=".53" fill={helmet} stroke="#13283c" strokeWidth=".12"/>
   <path d="M-.06 0H.83" stroke={home?'#2479b1':'#a82e40'} strokeWidth=".18"/>
   <path d="M.82 -.32v.64" stroke={gear.visor??'#263746'} strokeWidth={gear.visor?'.32':'.17'}/>
  </g>
  <text y="1.65" textAnchor="middle" fontSize=".83" fill="white" stroke="#092620" strokeWidth=".13" paintOrder="stroke" fontWeight="700">{p.role}</text>
 </g>;
}
