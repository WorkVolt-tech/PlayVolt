import {useCallback,useEffect,useRef,useState} from 'react';
import {db} from './db';
import {attributeText} from './pickText';
import type {Position} from '../shared/athleteProgress';
import {workoutProjection,MAX_WORKOUT_FATIGUE,WORKOUT_XP,WORKOUT_FATIGUE,RECOVERY_FATIGUE} from '../shared/physicalTraining';
type Stat={value:number;cap:number;carry:number};
type Snapshot={age:number;growthUnits:number;progressionRevision:number;healthRevision:number;fatigue:number;injured:boolean;locked:boolean;serverTime:string;nextAt:string|null;attributes:Record<string,Stat>};
type Action='workout'|'recovery';
type Request={p_slot:number;p_revision:number;p_health_revision:number;p_request:string;p_activity:Action;p_attribute:string|null};
type Receipt={activity:Action;attribute:string|null;pointsGained:number;carry:number;awardedXP:number;fatigue:number};
const names:Record<string,[string,string]>={speed:['Speed','Vitesse'],strength:['Strength','Force'],stamina:['Stamina','Endurance'],acceleration:['Acceleration','Accélération'],agility:['Agility','Agilité'],jumping:['Jumping','Saut'],power:['Power','Puissance'],throwPower:['Throw power','Puissance de lancer'],kickPower:['Kick power','Puissance de pied'],elusiveness:['Elusiveness','Esquive']};
function valid(s:unknown):s is Snapshot{
 if(!s||typeof s!=='object')return false;const x=s as Snapshot;
 return Number.isSafeInteger(x.age)&&x.age>=19&&Number.isSafeInteger(x.growthUnits)&&x.growthUnits>=70&&x.growthUnits<=135&&Number.isSafeInteger(x.progressionRevision)&&Number.isSafeInteger(x.healthRevision)&&Number.isFinite(x.fatigue)&&x.fatigue>=0&&x.fatigue<=100&&typeof x.injured==='boolean'&&typeof x.locked==='boolean'&&Number.isFinite(Date.parse(x.serverTime))&&(x.nextAt===null||Number.isFinite(Date.parse(x.nextAt)))&&!!x.attributes&&Object.entries(x.attributes).every(([k,v])=>Object.hasOwn(names,k)&&v&&Number.isSafeInteger(v.value)&&Number.isSafeInteger(v.cap)&&Number.isSafeInteger(v.carry)&&v.value>=1&&v.cap>=v.value&&v.cap<=100&&v.carry>=0&&v.carry<100);
}
export function PhysicalTrainingPanel({lang,slot,position,onChanged}:{lang:'en'|'fr';slot:number;position?:Position;onChanged:()=>void}){
 const fr=lang==='fr',label=(key:string)=>names[key]?.[fr?1:0]??key;
 const [data,setData]=useState<Snapshot|null>(null),[status,setStatus]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[attribute,setAttribute]=useState('speed'),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState<Receipt|null>(null),[message,setMessage]=useState(''),[pending,setPending]=useState<Request|null>(null);
 const lock=useRef(false),version=useRef(0);
 const refresh=useCallback(async()=>{const v=++version.current;setStatus('loading');try{
  const {data,error}=await db.rpc('endzone_physical_training_snapshot',{p_slot:slot});if(v!==version.current)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
  if(!valid(data)){setStatus('error');return;}setData(data);setAttribute(a=>data.attributes[a]&&data.attributes[a].value<data.attributes[a].cap?a:Object.keys(data.attributes).find(k=>data.attributes[k].value<data.attributes[k].cap)??'');setStatus('ready');
 }catch{if(v===version.current)setStatus('error');}},[slot]);
 useEffect(()=>{void refresh();return()=>{version.current++;};},[refresh]);
 const request=async(activity:Action,retry=false)=>{
  if(!data||lock.current)return;const params=retry?pending:{p_slot:slot,p_revision:data.progressionRevision,p_health_revision:data.healthRevision,p_request:crypto.randomUUID(),p_activity:activity,p_attribute:activity==='workout'?attribute:null};if(!params)return;
  lock.current=true;setBusy(true);setMessage('');setPending(params);
  try{
   const {data:result,error}=await db.rpc('endzone_complete_physical_training',params);
   if(error){
    if(error.code==='P0001'){setPending(null);setMessage(error.message);await refresh();return;}
    setMessage('UNCONFIRMED');return;
   }
   setPending(null);setReceipt(result as Receipt);onChanged();window.dispatchEvent(new CustomEvent('endzone-health-updated',{detail:slot}));await refresh();
  }catch{setMessage('UNCONFIRMED');}finally{lock.current=false;setBusy(false);}
 };
 const cooldown=!!data?.nextAt&&Date.parse(data.nextAt)>Date.parse(data.serverTime),stat=data?.attributes[attribute],projection=data&&stat?workoutProjection(stat.value,stat.cap,stat.carry,data.growthUnits):null;
 const errors:Record<string,[string,string]>={ROSTER_BUSY:['Team is busy. Refresh and try again.','Équipe occupée. Actualisez et réessayez.'],ROSTER_LOCKED:['Training is locked during a match.','Entraînement bloqué pendant un match.'],TRAINING_COOLDOWN:['Your physical session is on cooldown.','Votre séance physique est en période de récupération.'],INJURY_RECOVERY_REQUIRED:['Medical clearance is required before workouts.','Une autorisation médicale est requise.'],FATIGUE_RECOVERY_REQUIRED:['Choose recovery instead.','Choisissez la récupération.'],STALE_PROGRESSION:['Progression changed. Try again after refreshing.','La progression a changé. Réessayez après actualisation.'],STALE_HEALTH:['Health changed. Try again after refreshing.','La santé a changé. Réessayez après actualisation.'],ATTRIBUTE_CAP:['That attribute is at its cap.','Cet attribut a atteint sa limite.'],UNCONFIRMED:['Request not confirmed. Retry the same request safely.','Demande non confirmée. Réessayez la même demande.']};
 return <section className="coach-allocation"><h4>{fr?'Entraînement physique':'Physical training'}</h4>
 {status==='missing'?<small>{fr?'Activation de la base requise.':'Database activation required.'}</small>:status==='loading'?<p role="status">{fr?'Chargement…':'Loading…'}</p>:status==='error'?<p role="status">{fr?'Entraînement indisponible.':'Training unavailable.'}</p>:data&&<>
 <div className="coach-metrics"><div><small>{fr?'Fatigue':'Fatigue'}</small><strong>{Math.round(data.fatigue)}%</strong></div><div><small>{fr?'Progression physique':'Physical growth'}</small><strong>{data.growthUnits}%</strong></div></div>
 <small>{fr?'Une séance physique ou de récupération par 24 h.':'One physical workout or recovery session every 24h.'}</small>
 {data.locked?<p>{fr?'Match en cours : entraînement bloqué.':'Match in progress: training locked.'}</p>:data.injured?<p>{fr?'Blessure : autorisation médicale requise avant l’entraînement.':'Injured: medical clearance required before workouts.'}</p>:data.fatigue>MAX_WORKOUT_FATIGUE?<p>{fr?'Fatigue élevée : choisissez la récupération.':'High fatigue: choose recovery.'}</p>:null}
 {data.nextAt&&<p>{fr?'Prochaine disponibilité':'Next available'}: {new Date(data.nextAt).toLocaleString(fr?'fr-CA':'en-CA')}</p>}
 <label>{fr?'Attribut à entraîner':'Train attribute'} <select value={attribute} disabled={busy||!!pending} onChange={e=>setAttribute(e.target.value)}>{Object.entries(data.attributes).map(([k,v])=><option key={k} value={k} disabled={v.value>=v.cap}>{label(k)} · {v.value}/{v.cap}</option>)}</select></label>
 {position&&attribute&&<small className={'skill-effect'+(attributeText(position,attribute).off?' not-yet':'')}>{attributeText(position,attribute).text[fr?1:0]}</small>}
 {stat&&projection&&stat.value<stat.cap&&<p>{fr?'Gain estimé':'Projected gain'}: +{projection.points} {fr?'point(s)':'point(s)'} · {projection.carry}% {fr?'vers le prochain point':'toward next point'} · +{WORKOUT_XP} XP {fr?'max.':'max.'}</p>}
 <button disabled={busy||!!pending||cooldown||data.locked||data.injured||data.fatigue>MAX_WORKOUT_FATIGUE||!stat||stat.value>=stat.cap} onClick={()=>void request('workout')}>{fr?'S’entraîner':'Complete workout'} (+{WORKOUT_FATIGUE}% {fr?'fatigue':'fatigue'})</button>
 <button disabled={busy||!!pending||cooldown||data.locked||data.fatigue<=0} onClick={()=>void request('recovery')}>{fr?'Récupérer':'Recovery session'} (−{RECOVERY_FATIGUE}% {fr?'fatigue':'fatigue'})</button>
 <small>{fr?'La récupération ne guérit pas une blessure et ne remplace pas l’autorisation médicale.':'Recovery reduces fatigue; it does not heal injuries or replace medical clearance.'}</small>
 </>}
 {receipt&&<p role="status">{receipt.activity==='workout'?(fr?'Séance terminée : ':'Workout complete: ')+label(receipt.attribute??'')+' +'+receipt.pointsGained+' · '+receipt.awardedXP+' XP':(fr?'Récupération terminée.':'Recovery complete.')} · {fr?'Fatigue':'Fatigue'} {Math.round(receipt.fatigue)}%</p>}
 {message&&<p role="alert">{errors[message]?.[fr?1:0]??(fr?'Demande refusée. Actualisez les données.':'Request declined. Refresh data.')}</p>}
 {pending&&<button disabled={busy} onClick={()=>void request(pending.p_activity,true)}>{fr?'Réessayer la demande':'Retry request'}</button>}
 {status!=='missing'&&<button disabled={busy} onClick={()=>void refresh()}>{fr?'Actualiser':'Refresh'}</button>}
 </section>;
}
