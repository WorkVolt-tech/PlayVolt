import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {COACH_ATTRIBUTES,SKILL_TREES,SPECIALIZATIONS,SPECIALIZATION_LEVELS,skillDefinition,coachXPForLevel,type CoachProgress,type Skill,type Path,type Tree} from '../shared/coachProgress';
import {TREE_LABELS,SKILL_EFFECTS,ATTRIBUTE_EFFECTS,COACH_NOT_YET,SPECIALTY_TEXT} from './coachSkillText';
import {PickConfirm,type PickChoice} from './PickConfirm';
type Intent={id:string;action:'attribute'|'skill'|'specialization';target:string;amount:number};
const labels={offensiveIntelligence:['Offensive intelligence','Intelligence offensive'],defensiveIntelligence:['Defensive intelligence','Intelligence défensive'],negotiation:['Negotiation','Négociation'],leadership:['Leadership','Leadership'],finance:['Finance','Finances'],development:['Development','Développement'],scouting:['Scouting','Dépistage'],adaptability:['Adaptability','Adaptabilité']} as const;
export function CoachAllocation({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [progress,setProgress]=useState<CoachProgress|null>(null),[status,setStatus]=useState<'load'|'ready'|'unavailable'|'error'>('load'),[busy,setBusy]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0),[tab,setTab]=useState<'attributes'|'skills'|'specialization'>('attributes');
 const [pending,setPending]=useState<Intent|null>(null);
 const [pick,setPick]=useState<PickChoice|null>(null);
 const lock=useRef(false),generation=useRef(0);
 const storageKey='endzone.coach.intent.v1:'+userId;
 function remember(intent:Intent|null){setPending(intent);try{if(intent)sessionStorage.setItem(storageKey,JSON.stringify(intent));else sessionStorage.removeItem(storageKey);}catch{}}
 useEffect(()=>{let active=true;generation.current++;setProgress(null);setStatus('load');setError(false);setPending(null);
 try{const saved=JSON.parse(sessionStorage.getItem(storageKey)??'null');if(saved&&typeof saved.id==='string'&&['attribute','skill','specialization'].includes(saved.action)&&typeof saved.target==='string'&&Number.isInteger(saved.amount))setPending(saved);}catch{}
 void(async()=>{try{const {data,error}=await db.from('endzone_coaches').select('level,xp,attribute_points,skill_points,attributes,skills,specialization,specialization_rank').eq('user_id',userId).maybeSingle();
 if(!active)return;
 if(error){setStatus(['42703','PGRST204'].includes(error.code)?'unavailable':'error');return;}
 if(!data){setStatus('unavailable');return;}
 setProgress({level:data.level,xp:Number(data.xp),attributePoints:data.attribute_points,skillPoints:data.skill_points,attributes:data.attributes,skills:data.skills,specialization:data.specialization??undefined,specializationRank:data.specialization_rank});setStatus('ready');
 }catch{if(active)setStatus('error');}})();return()=>{active=false;generation.current++;};},[userId,retry]);
 async function spend(action:Intent['action'],target:string,amount=1){
 if(lock.current||!progress)return;const intent=pending??{id:crypto.randomUUID(),action,target,amount};lock.current=true;setBusy(true);setError(false);remember(intent);const current=generation.current;
 try{const {data,error}=await db.rpc('endzone_allocate_coach',{p_request_id:intent.id,p_action:intent.action,p_target:intent.target,p_amount:intent.amount});
 if(current!==generation.current)return;
 if(error){if(error.code==='P0001'||error.code==='42501'||error.code==='PGRST202'){remember(null);}throw error;}
 if(!data||typeof data.attributePoints!=='number')throw Error('INVALID_RESPONSE');setProgress({...data,specialization:data.specialization??undefined});remember(null);
 }catch{if(current===generation.current)setError(true);}finally{lock.current=false;setBusy(false);}
 }
 const guard=(works:boolean,title:string,run:()=>void)=>{setPick(null);if(works)run();else setPick({title,text:COACH_NOT_YET[fr?1:0],final:false,run});};
 if(status==='load')return <p role="status">{fr?'Chargement de la progression…':'Loading progression…'}</p>;
 if(status!=='ready'||!progress)return <div className="career-panel"><small>{status==='unavailable'?(fr?'Allocation disponible après activation de la base de données.':'Point allocation awaits database activation.'):(fr?'Progression indisponible.':'Progression unavailable.')}</small><button onClick={()=>setRetry(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></div>;
 const p=progress,disabled=busy||!!pending,stage=p.specializationRank===3?null:SPECIALIZATION_LEVELS[p.specializationRank];
 const next=p.level===100?null:coachXPForLevel(p.level+1);
 return <div className="career-panel coach-allocation"><h3>{fr?'Développement':'Development'}</h3><div className="coach-metrics"><div><small>{fr?'Points d’attribut':'Attribute points'}</small><strong>{p.attributePoints}</strong></div><div><small>{fr?'Points de compétence':'Skill points'}</small><strong>{p.skillPoints}</strong></div></div><p>XP {p.xp.toLocaleString(fr?'fr-CA':'en-CA')}{next!==null?' / '+next.toLocaleString(fr?'fr-CA':'en-CA'):''}</p>
 <div className="coach-tabs">{(['attributes','skills','specialization'] as const).map((key,i)=><button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setPick(null);}}>{(fr?['Attributs','Compétences','Spécialité']:['Attributes','Skills','Specialty'])[i]}</button>)}</div>
 <small>{fr?'Les points dépensés ne sont pas remboursés.':'Points you spend cannot be taken back.'}</small>
 {tab==='attributes'&&COACH_ATTRIBUTES.map(key=><div className="coach-item" key={key}><span>{labels[key][fr?1:0]}<small className={'skill-effect'+(ATTRIBUTE_EFFECTS[key]?'':' not-yet')}>{(ATTRIBUTE_EFFECTS[key]??COACH_NOT_YET)[fr?1:0]}</small></span><strong>{p.attributes[key]}</strong><button disabled={disabled||p.attributePoints<1||p.attributes[key]>=100} aria-label={labels[key][fr?1:0]+' +1'} onClick={()=>guard(!!ATTRIBUTE_EFFECTS[key],labels[key][fr?1:0],()=>void spend('attribute',key))}>+1</button></div>)}
 {tab==='skills'&&Object.entries(SKILL_TREES).map(([tree,names])=><details key={tree}><summary>{TREE_LABELS[tree as Tree][fr?1:0]}</summary>{names.map(skill=>{const d=skillDefinition(skill),rank=p.skills[skill]??0;return <div className="coach-item" key={skill}><span>{skill}<small> · Lv {d.level}</small><small className={'skill-effect'+(SKILL_EFFECTS[skill as Skill]?'':' not-yet')}>{(SKILL_EFFECTS[skill as Skill]??COACH_NOT_YET)[fr?1:0]}</small></span><strong>{rank}/{d.maxRank}</strong><button disabled={disabled||p.skillPoints<1||rank>=d.maxRank||p.level<d.level||!!(d.previous&&!p.skills[d.previous])} onClick={()=>guard(!!SKILL_EFFECTS[skill as Skill],skill,()=>void spend('skill',skill as Skill))}>+1</button></div>})}</details>)}
 {tab==='specialization'&&<p className="not-yet">{SPECIALTY_TEXT[fr?1:0]}</p>}
 {tab==='specialization'&&Object.entries(SPECIALIZATIONS).map(([path,names])=><div key={path} className="coach-item"><span>{names.join(' → ')}</span><button disabled={disabled||stage===null||p.level<stage||!!(p.specialization&&p.specialization!==path)} onClick={()=>p.specialization?void spend('specialization',path as Path):setPick({title:names.join(' → '),text:SPECIALTY_TEXT[fr?1:0],final:true,run:()=>void spend('specialization',path as Path)})}>{stage===null?'✓':(fr?'Niv. ':'Lv ')+stage}</button></div>)}
 {pick&&<PickConfirm lang={lang} pick={pick} busy={disabled} onClose={()=>setPick(null)}/>}
 {pending&&<p role="status">{fr?'Allocation en attente.':'Allocation pending.'} <button disabled={busy} onClick={()=>void spend(pending.action,pending.target,pending.amount)}>{fr?'Réessayer la même demande':'Retry same request'}</button></p>}{error&&<p role="alert">{fr?'Allocation non confirmée.':'Allocation not confirmed.'}</p>}</div>;
}
