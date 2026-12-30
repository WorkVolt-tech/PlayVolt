import React,{useEffect,useState} from 'react';
import {compareSeen,improvedLine,readSeen,writeSeen,type Improved,type Seen} from './trainingProgress';
/** Step 142: who gained a rating point since the coach last pressed OK (remembered on this device). */
export function TrainingNews({lang,userId,now}:{lang:'en'|'fr';userId:string;now:readonly Seen[]}){
 const fr=lang==='fr',[improved,setImproved]=useState<Improved[]>([]),state=JSON.stringify(now);
 useEffect(()=>{const r=compareSeen(readSeen(userId),JSON.parse(state));writeSeen(userId,r.kept);setImproved(r.improved);},[userId,state]);
 if(!improved.length)return null;
 return <div className="training-news" role="status"><strong>{fr?`${improved.length} joueur${improved.length>1?'s ont':' a'} progressé`:`${improved.length} ${improved.length===1?'player':'players'} improved`}</strong>
  <ul>{improved.map(i=><li key={i.slot}>{improvedLine(i,lang)}</li>)}</ul>
  <button onClick={()=>{writeSeen(userId,now);setImproved([]);}}>{fr?'Compris':'Got it'}</button></div>;
}
