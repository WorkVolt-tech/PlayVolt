import {useEffect,useMemo,useState} from 'react';
import {db} from './db';
import {matchUniforms,type TeamLook} from '../shared/teamUniform';
import type {Team} from '../shared/football';
/** Step 128: both sides' uniforms, with the coach's saved Team identity. The standard blue and red until it is known. */
export function useMatchUniforms(side:Team|undefined,opponentColor?:string|null){
 const [mine,setMine]=useState<TeamLook|null>(null);
 useEffect(()=>{let active=true;void (async()=>{try{const {data,error}=await db.rpc('endzone_branding_snapshot');if(active&&!error&&data)setMine(data);}catch{/* the match goes on in standard colours */}})();return()=>{active=false;};},[]);
 return useMemo(()=>side?matchUniforms(side,mine,opponentColor):undefined,[side,mine,opponentColor]);
}
const KEY='endzone-close-up';
/** Step 128: the close-up camera, remembered on this device. */
export function useCloseUp():[boolean,()=>void]{
 const [on,setOn]=useState(()=>{try{return localStorage.getItem(KEY)==='on';}catch{return false;}});
 return [on,()=>setOn(v=>{try{localStorage.setItem(KEY,v?'off':'on');}catch{/* private browsing */}return !v;})];
}
