import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {OUTCOME_LABELS} from '../shared/practice';
import {validOverview,athleteActions,coachPracticeLine,whoCame,earliestStartInput,type PracticeOverview} from './practiceView';
import {adviceLine,talkAdvice,talkLine,validAbsent,validTalkResult,type AbsentPlayer,type Approach} from './attitude';
// Team practice (Step 52). Coach schedules; athletes reply, check in, or excuse a missed promise.
// Missing a practice you never committed to has no consequence.
export function TeamPractice({lang,userId,slot}:{lang:'en'|'fr';userId:string;slot?:number}){
 const fr=lang==='fr',coach=slot===undefined;
 const [o,setO]=useState<PracticeOverview|null|'unavailable'>(null),[offset,setOffset]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [when,setWhen]=useState(''),[focus,setFocus]=useState<'team'|'discipline'>('team'),[reload,setReload]=useState(0);
 const pending=useRef<{key:string;id:string}|null>(null),lock=useRef(false);
 useEffect(()=>{let on=true;void db.rpc('endzone_practice_overview').then(({data,error})=>{if(!on)return;
  if(error||!validOverview(data)){setO('unavailable');return;}setOffset(Date.parse(data.now)-Date.now());setO(data);});return()=>{on=false;};},[userId,reload]);
 // Step 136: the computer players who missed the last practice. The practice list is read first, because reading it closes a finished practice.
 const [absent,setAbsent]=useState<AbsentPlayer[]>([]),loaded=o!==null&&o!=='unavailable';
 useEffect(()=>{if(!coach||!loaded)return;let on=true;void(async()=>{try{const{data,error}=await db.rpc('endzone_practice_talk_list');const v=error?null:validAbsent(data);if(on&&v)setAbsent(v);}catch{/* before the database step: no talks */}})();return()=>{on=false;};},[coach,loaded,userId,reload]);
 async function talk(a:AbsentPlayer,approach:Approach){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{const {data,error}=await db.rpc('endzone_practice_talk',{p_practice:a.practiceId,p_slot:a.slot,p_approach:approach});if(error||!validTalkResult(data))throw error??Error('ERROR');
   setAbsent(old=>old.map(x=>x.slot===a.slot&&x.practiceId===a.practiceId?{...x,talk:data}:x));}
  catch{setError('TALK');}finally{lock.current=false;setBusy(false);}
 }
 if(o===null||o==='unavailable')return null;
 const now=Date.now()+offset,fmt=(s:string)=>new Date(s).toLocaleString(fr?'fr-CA':'en-CA',{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const focusLabel=(f:string)=>f==='discipline'?(fr?'Discipline':'Discipline'):(fr?'Équipe':'Team');
 async function run(key:string,call:()=>PromiseLike<{error:unknown}>){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{const {error}=await call();if(error)throw error;pending.current=null;setReload(n=>n+1);}catch(e){setError(String((e as {message?:string})?.message??'ERROR'));}finally{lock.current=false;setBusy(false);}
 }
 if(coach){
  if(o.coach===null)return null;
  const schedule=()=>{const starts=new Date(when||earliestStartInput(now));const key='s:'+starts.toISOString()+':'+focus;
   const id=pending.current?.key===key?pending.current.id:crypto.randomUUID();pending.current={key,id};
   void run(key,()=>db.rpc('endzone_schedule_practice',{p_request:id,p_starts:starts.toISOString(),p_focus:focus}));};
  return <details className="career-panel team-practice"><summary><strong>{fr?'Entraînements':'Team practice'}</strong> · {o.coach.filter(p=>p.status==='scheduled').length} {fr?'à venir':'upcoming'}</summary>
   <div className="practice-form"><label><small>{fr?'Début':'Starts'}</small><input type="datetime-local" value={when||earliestStartInput(now)} min={earliestStartInput(now)} onChange={e=>setWhen(e.target.value)}/></label>
    <label><small>{fr?'Objectif':'Focus'}</small><select value={focus} onChange={e=>setFocus(e.target.value as 'team'|'discipline')}><option value="team">{focusLabel('team')}</option><option value="discipline">{focusLabel('discipline')}</option></select></label>
    <button disabled={busy} onClick={schedule}>{fr?'Planifier (2 h)':'Schedule (2 h)'}</button></div>
   {error&&<p role="alert">{error==='PRACTICE_LIMIT'?(fr?'Maximum 3 entraînements par période de 7 jours.':'At most 3 practices in any 7 days.'):error==='PRACTICE_OVERLAP'?(fr?'Chevauche un autre entraînement.':'Overlaps another practice.'):error==='TALK'?(fr?'Discussion non confirmée. Réessayez.':'Talk not confirmed. Try again.'):error==='PRACTICE_WINDOW'?(fr?'Entre 1 h et 7 jours à l’avance.':'Between 1 hour and 7 days ahead.'):(fr?'Non confirmé. Réessayez.':'Not confirmed. Try again.')}</p>}
   <ul className="squad-morale-list">{o.coach.slice().reverse().map(p=><li key={p.practiceId}><span>{fmt(p.startsAt)} · {focusLabel(p.focus)}</span>
    <small>{p.summary?(fr?(p.summary.punctual+p.summary.late+p.summary.noShow?`${p.summary.punctual} à l’heure · ${p.summary.late} en retard · ${p.summary.noShow} absents · `:'')+`${p.summary.aiAttended} joueurs IA sur ${p.summary.aiTotal} sont venus`+(p.summary.chemistry?' · chimie +1':''):(p.summary.punctual+p.summary.late+p.summary.noShow?`${p.summary.punctual} on time · ${p.summary.late} late · ${p.summary.noShow} no-show · `:'')+`${p.summary.aiAttended} of ${p.summary.aiTotal} computer players came`+(p.summary.chemistry?' · chemistry +1':''))
     :coachPracticeLine(p,now,o,lang,ms=>fmt(new Date(ms).toISOString()))}{p.summary?.xp?` · +${p.summary.xp} XP ${fr?'chacun':'each'}`:''}</small>
    {(()=>{const w=whoCame(p);return w&&<details className="practice-who"><summary>{p.status==='final'?(fr?'Qui est venu?':'Who came?'):(fr?'Qui est là?':'Who is there?')} {w.came.length}/{w.came.length+w.missed.length}</summary>
     <p><strong>{p.status==='final'?(fr?'Venus':'Came'):(fr?'Présents':'There now')} ({w.came.length})</strong> {w.came.join(', ')||'–'}</p>
     <p><strong>{p.status==='final'?(fr?'Absents':'Missed it'):(fr?'Pas venus':'Not there')} ({w.missed.length})</strong> {w.missed.join(', ')||'–'}</p></details>;})()}</li>)}</ul>
   {absent.length>0&&<div className="practice-talks"><strong>{fr?'Parler aux absents':'Talk to those who missed it'}</strong><small>{fr?'Une discussion par joueur, dans les 7 jours. Bien menée, elle améliore son professionnalisme et il viendra plus souvent. Trop dure, elle coûte du moral.':'One talk each, within 7 days. If it goes well he becomes more professional and comes more often. Too harsh, and it costs morale.'}</small>
    <ul>{absent.map(a=>{const best=talkAdvice(a);return <li key={a.slot}><span><strong>{a.name}</strong> ({a.position})</span>{a.talk?<small className={'talk-result '+a.talk.reaction}>{talkLine(a.talk,lang)}</small>:<><small>{adviceLine(a,lang)}</small><span className="talk-topics">{(best==='strict'?['strict','supportive'] as const:['supportive','strict'] as const).map(k=><button key={k} disabled={busy} aria-label={(k==='strict'?(fr?'Être strict avec ':'Be strict with '):(fr?'Être compréhensif avec ':'Be supportive with '))+a.name} onClick={()=>void talk(a,k)}>{k==='strict'?(fr?'Strict':'Strict'):(fr?'Compréhensif':'Supportive')}{k===best?' ✓':''}</button>)}</span></>}</li>;})}</ul></div>}
   <details><summary>{fr?'Comment fonctionne l’entraînement?':'How does practice work?'}</summary><ul>
    <li>{fr?'Planifiez-le de 1 h à 7 jours à l’avance. Il dure 2 heures en temps réel; vous n’avez rien à faire pendant ce temps.':'Schedule it 1 hour to 7 days ahead. It lasts 2 hours of real time; you don’t need to do anything during it.'}</li>
    <li>{fr?'Les joueurs IA viennent selon leur professionnalisme. Chacun qui vient gagne du moral et de l’XP. Dès le début, la liste montre qui est là. Pour améliorer leur attitude : Effectif → Voir mes joueurs → Stats et entraînement.':'Computer players come depending on how professional they are. Everyone who comes gains morale and XP. From the start, the list shows who is there. To improve their attitude: Squad → View my players → Stats & training.'}</li>
    <li>{fr?'Les athlètes humains répondent et confirment leur arrivée eux-mêmes; ils gagnent moral et confiance. Ne pas répondre n’est jamais sanctionné.':'Human athletes reply and check in themselves; they gain morale and trust. Not replying is never penalised.'}</li>
    <li>{fr?'Si au moins 75 % viennent, la chimie de l’équipe monte de 1. L’objectif Discipline calme aussi les têtes chaudes.':'If at least 75% come, team chemistry goes up by 1. The Discipline focus also calms hotheads.'}</li>
    <li>{fr?'Vous pouvez continuer à jouer pendant l’entraînement : rien n’est bloqué. Si un match est en cours à la fin, le résultat attend la fin de ce match.':'You can keep playing while practice runs: nothing is locked. If a match is still going when it ends, the result waits for that match.'}</li></ul></details>
  </details>;
 }
 const mine=o.athlete.filter(p=>p.slot===slot);
 if(mine.length===0)return null;
 return <div className="career-panel team-practice"><small>{fr?'Entraînements':'Team practice'}</small>
  <ul className="squad-morale-list">{mine.slice().reverse().map(p=>{const {phase,actions}=athleteActions(p,now);const act=(action:string)=>void run(p.practiceId+action,()=>db.rpc('endzone_practice_respond',{p_slot:slot,p_practice:p.practiceId,p_action:action==='excuse-late'?'excused':action,p_note:null}));
   return <li key={p.practiceId}><span>{fmt(p.startsAt)} · {focusLabel(p.focus)}</span>
    <small>{p.outcome?OUTCOME_LABELS[p.outcome][fr?1:0]:p.checkedInAt?(fr?'Présent':'Checked in'):phase==='open'?(fr?'En cours':'Happening now'):p.response==='attending'?(fr?'Présence confirmée':'You said you\u2019ll attend'):p.response==='excused'?(fr?'Excusé':'Excused'):(fr?'Pas de réponse':'No reply')}</small>
    {actions.length>0&&<span className="talk-topics">{actions.map(a=><button key={a} disabled={busy} onClick={()=>act(a)}>{a==='attending'?(fr?'Je serai là':'I\u2019ll attend'):a==='excused'?(fr?'Je ne peux pas':'Can\u2019t make it'):a==='check-in'?(fr?'Je suis arrivé':'Check in'):(fr?'Envoyer une excuse':'Send an excuse')}</button>)}</span>}</li>;})}</ul>
  {error&&<p role="alert">{fr?'Non confirmé. Réessayez.':'Not confirmed. Try again.'}</p>}
  <small>{fr?'Confirmer puis manquer sans excuse coûte de la confiance; vous avez 12 h après la fin pour vous excuser.':'Saying you\u2019ll attend and then missing without an excuse costs trust; you have 12 h after the end to excuse yourself.'}</small></div>;
}
