import React from 'react';
import type {ArtPose} from './fieldScene';
import {athleteShapes} from './art/athleteShapes';
/** The overhead athlete as SVG (Step 128: the shapes live in art/athleteShapes.ts, shared with the Canvas field). */
export function AthleteArt(pose:ArtPose){
 return <g data-player-art="overhead" strokeLinejoin="round" strokeLinecap="round">
  {athleteShapes(pose).map((s,i)=><path key={i} d={s.d} fill={s.fill??'none'} stroke={s.stroke} strokeWidth={s.width} opacity={s.alpha} transform={s.at?`translate(${s.at.x} ${s.at.y}) rotate(${s.at.deg})`:undefined}/>)}
 </g>;
}
