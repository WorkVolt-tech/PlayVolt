import React,{useEffect,useState} from 'react';
import {db} from './db';

// Step 110: an athlete's championship rings (ZoneBowl titles won with his team).
type Ring={slot:number;player:string;position:string|null;team:string;kind:string;wonAt:string};
export function AthleteRings({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr',[rings,setRings]=useState<Ring[]|null>(null);
 useEffect(()=>{let active=true;void db.rpc('endzone_trophy_case').then(({data,error})=>{if(active&&!error&&data)setRings(((data as {athleteRings?:Ring[]}).athleteRings??[]).filter(r=>r.slot===slot));});return()=>{active=false;};},[slot]);
 if(!rings?.length)return null;
 return <p className="athlete-rings" data-rings={rings.length}><small>💍 {fr?`Bagues de championnat : ${rings.length}`:`Championship rings: ${rings.length}`} · {rings.map(r=>`ZoneBowl ${new Date(r.wonAt).getFullYear()} (${r.team})`).join(', ')}</small></p>;
}
