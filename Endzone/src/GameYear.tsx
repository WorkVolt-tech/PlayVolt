import React,{useEffect,useState} from 'react';
import {db} from './db';
type Year={year:number;endsAt:string};
/** The shared 14-day game year (Step 124). Hidden until the database has one. */
export function GameYear({lang}:{lang:'en'|'fr'}){
 const fr=lang==='fr',[y,setY]=useState<Year|null>(null);
 useEffect(()=>{let live=true;void(async()=>{try{const {data,error}=await db.rpc('endzone_game_year');if(live&&!error&&data&&Number.isSafeInteger(data.year)&&Number.isFinite(Date.parse(data.endsAt)))setY(data);}catch{/* optional line */}})();return()=>{live=false;};},[]);
 if(!y)return null;
 const left=Date.parse(y.endsAt)-Date.now(),days=Math.ceil(left/86400000),date=new Date(y.endsAt).toLocaleDateString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric'});
 return <p className="game-year"><strong>{fr?'Année de jeu':'Game year'} {y.year}</strong> · {left<=0?(fr?'la nouvelle année ouvre dès que les ligues sont terminées':'the new year opens once every league has finished')
  :(days===1?(fr?'dernier jour':'last day'):fr?days+' jours restants':days+' days left')+' · '+(fr?'tous les joueurs vieillissent d’un an le ':'every player gets a year older on ')+date}</p>;
}
