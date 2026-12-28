import React,{useEffect,useState} from 'react';
import {db} from './db';
import {ringsLine,type AthleteRing} from './trophyRoomView';

// Step 110/113: an athlete's championship rings (ZoneBowl and league titles won with his team).
type Ring=AthleteRing;
export function AthleteRings({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr',[rings,setRings]=useState<Ring[]|null>(null);
 useEffect(()=>{let active=true;void db.rpc('endzone_trophy_case').then(({data,error})=>{if(active&&!error&&data)setRings(((data as {athleteRings?:Ring[]}).athleteRings??[]).filter(r=>r.slot===slot));});return()=>{active=false;};},[slot]);
 if(!rings?.length)return null;
 return <p className="athlete-rings" data-rings={rings.length}><small>💍 {fr?`Bagues de championnat : ${rings.length}`:`Championship rings: ${rings.length}`} · {ringsLine(rings,lang)}</small></p>;
}
