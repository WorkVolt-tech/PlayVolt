import React,{useEffect,useState} from 'react';
import {db} from './db';
import {ageAtWorldYear,ageProfile} from '../shared/athleteHealth';
import type {Position} from '../shared/athleteProgress';
type Snapshot={age:number;debutAge:number;debutYear:number;worldYear:number;position:Position};
export function CareerAgeSummary({lang,slot,position,ai=false,refreshKey=0}:{lang:'en'|'fr';slot:number;position:Position;ai?:boolean;refreshKey?:number}){
 const fr=lang==='fr',[snapshot,setSnapshot]=useState<Snapshot|null>(null);
 useEffect(()=>{let active=true;setSnapshot(null);void(async()=>{
  try{const {data,error}=await db.rpc('endzone_career_age_snapshot',{p_slot:slot,p_ai:ai});
   if(!active||error||!data||data.position!==position||ageAtWorldYear(data.debutAge,data.debutYear,data.worldYear)!==data.age)return;
   setSnapshot(data);
  }catch{/* Do not invent age on a preview without the staged database migration. */}
 })();return()=>{active=false;};},[slot,ai,position,refreshKey]);
 if(!snapshot)return null;
 const profile=ageProfile(snapshot.age,position);
 const labels={rookie:fr?'Jeune talent':'Young talent',earlyPrime:fr?'Début de l’apogée':'Early prime',establishedVeteran:fr?'Vétéran confirmé':'Established veteran',decline:fr?'Fin de carrière':'Late career',retirementWindow:fr?'Âge de retraite':'Retirement window',extendedCareer:fr?'Carrière prolongée':'Extended career'};
 return <small style={{display:'block'}}>{snapshot.age} {fr?'ans':'years old'} · {labels[profile.phase]} · {fr?'Année mondiale':'World year'} {snapshot.worldYear}</small>;
}
