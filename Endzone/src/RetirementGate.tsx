import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';

type Legacy={name:string;position:string;debutAge:number;debutYear:number;retirementAge:number;retirementYear:number;elapsedYears:number;level:number;xp:number;gamesPlayed:number;totalPlays:number;matchXP:number;attributes:Record<string,number>};
type Retirement={retired:boolean;eligible:boolean;age:number;reason:string|null;legacy?:Legacy};
const reasons:Record<string,[string,string]>={
 MINIMUM_AGE:['Available from age 38.','Disponible à partir de 38 ans.'],
 ACTIVE_CONTRACT:['Finish or resolve your team contract first.','Terminez ou réglez votre contrat d’équipe.'],
 OPEN_APPLICATION:['Withdraw or resolve your pending recruitment applications first.','Retirez ou réglez vos candidatures en cours.'],
 ACTIVE_SPONSOR:['Wait until your sponsorship terms end.','Attendez la fin de vos ententes de commandite.'],
 UNPAID_SPONSOR_BONUS:['Collect your earned sponsorship bonus first.','Récupérez votre prime de commandite acquise.'],
 ATHLETE_BUSY:['Your athlete is busy. Retry shortly.','Votre athlète est occupé. Réessayez bientôt.'],
};
export function RetirementGate({lang,slot,children,showControls=true}:{lang:'en'|'fr';slot:number;children:React.ReactNode;showControls?:boolean}){
 const fr=lang==='fr';const [snapshot,setSnapshot]=useState<Retirement|null>(null),[status,setStatus]=useState<'loading'|'ready'|'legacy'|'error'>('loading'),[probe,setProbe]=useState(0),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[problem,setProblem]=useState('');
 const request=useRef<string|null>(null);
 useEffect(()=>{let live=true;setStatus('loading');void(async()=>{try{
  const {data,error}=await db.rpc('endzone_retirement_snapshot',{p_slot:slot});if(!live)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code)?'legacy':'error');return;}
  if(!data||typeof data.retired!=='boolean'||typeof data.age!=='number'||(data.retired&&!data.legacy)){setStatus('error');return;}
  setSnapshot(data as Retirement);setStatus('ready');
 }catch{if(live)setStatus('error');}})();return()=>{live=false;};},[slot,probe]);
 const describe=(reason:string)=>reasons[reason]?.[fr?1:0]??(fr?'Retraite indisponible. Actualisez et réessayez.':'Retirement unavailable. Refresh and retry.');
 async function retire(){
  if(!snapshot?.eligible||!confirm||busy)return;setBusy(true);setProblem('');
  try{
   request.current??=crypto.randomUUID();
   const {data,error}=await db.rpc('endzone_retire_athlete',{p_slot:slot,p_request:request.current});
   if(error){setProblem(describe(error.message));return;}
   if(!data||typeof data.retirementAge!=='number')throw Error('invalid legacy');
   setSnapshot({retired:true,eligible:false,age:data.retirementAge,reason:'RETIRED',legacy:data as Legacy});setConfirm(false);
  }catch{setProblem(fr?'Résultat non confirmé. Réessayez ou actualisez.':'Result unconfirmed. Retry or refresh.');}
  finally{setBusy(false);}
 }
 if(status==='loading')return <p role="status">{fr?'Vérification de la carrière…':'Checking career status…'}</p>;
 if(status==='legacy')return <>{children}</>;
 if(status==='error')return <><p role="alert">{fr?'Statut de retraite indisponible.':'Retirement status unavailable.'}</p><button onClick={()=>setProbe(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></>;
 if(snapshot?.retired&&snapshot.legacy){const r=snapshot.legacy;return <section aria-label={fr?'Héritage de carrière':'Career legacy'}>
  <h3>{fr?'Carrière terminée':'Retired — career legacy'}</h3>
  <dl><dt>{fr?'Âge à la retraite':'Retirement age'}</dt><dd>{r.retirementAge}</dd><dt>{fr?'Années de jeu (début – retraite)':'Game years (debut – retirement)'}</dt><dd>{r.debutYear} – {r.retirementYear}</dd><dt>{fr?'Années écoulées':'Years elapsed'}</dt><dd>{r.elapsedYears}</dd><dt>{fr?'Niveau final / XP':'Final level / XP'}</dt><dd>{r.level} / {r.xp}</dd><dt>{fr?'Matchs officiels joués':'Verified games played'}</dt><dd>{r.gamesPlayed}</dd><dt>{fr?'Jeux disputés':'Plays participated in'}</dt><dd>{r.totalPlays}</dd><dt>{fr?'XP de match':'Match XP'}</dt><dd>{r.matchXP}</dd></dl>
  <details><summary>{fr?'Attributs finaux':'Final attributes'}</summary><dl>{Object.entries(r.attributes??{}).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></details>
  <small>{fr?'Vos données et biens sont conservés. Cet emplacement reste réservé à votre héritage.':'Your records and assets are retained. This slot is reserved for your legacy.'}</small>
 </section>;}
 return <>{children}<section hidden={!showControls} aria-label={fr?'Retraite':'Retirement'}>
  <h3>{fr?'Retraite':'Retirement'}</h3>
  <p>{snapshot?.eligible?(fr?'Vous pouvez prendre votre retraite volontairement.':'You may voluntarily retire.'):describe(snapshot?.reason??'')}</p>
  <small>{fr?'Aucune retraite forcée à 40 ans.':'No forced retirement at age 40.'}</small>
  {snapshot?.eligible&&<><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/>{fr?'Je comprends que cette décision est définitive et que mon emplacement est conservé.':'I understand this is permanent and my athlete slot is retained.'}</label><button type="button" className="primary" disabled={!confirm||busy} onClick={()=>void retire()}>{busy?(fr?'Confirmation…':'Confirming…'):(fr?'Confirmer la retraite':'Confirm retirement')}</button></>}
  {problem&&<p role="alert">{problem}</p>}
  <button type="button" disabled={busy} onClick={()=>{setConfirm(false);setProblem('');setProbe(n=>n+1);}}>{fr?'Actualiser le statut':'Refresh status'}</button>
 </section></>;
}
