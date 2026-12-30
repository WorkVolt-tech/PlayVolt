import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {ScoutingReport} from './ScoutingReport';
import {DraftRoom} from './DraftRoom';
import {rarityCopy,type Rarity} from './scoutingView';
import {STARTER_COUNTS,growthBoostLine,type RosterPlayer} from '../shared/coachRoster';
import {POSITION_NAMES,growthProgress,validGames,type PlayerGames} from './rosterView';
import {PlayerCardView} from './PlayerCardView';
import {recommendedAttitude,type AttitudeTrait} from './attitude';
import {nextPointLine} from './trainingProgress';
import {TrainingNews} from './TrainingNews';
import {toRecommend,validCards,type PlayerCard,type Stat} from './playerCard';
import {AiSalaryRenewal} from './AiSalaryRenewal';
import {AiFreeAgency} from './AiFreeAgency';
import {AiDepartureArchive} from './AiDepartureArchive';
import {AiRetirement} from './AiRetirement';
import {AiIndividualSponsors} from './AiIndividualSponsors';
import {RosterPreview} from './RosterPreview';
import type {Health} from '../shared/athleteHealth';
import {HealthStatus} from './AthleteHealthPanel';
type Snapshot={revision:number;capCents:number;reservedCents?:number;players:(RosterPlayer&{health?:Health;healthRevision?:number;human?:boolean;level?:number;xp?:number|null;growthXp?:number|null;pointCostXp?:number|null;rarity?:string|null;growth?:string|null;stats?:{speed:number;acceleration:number;strength:number;skill:number}|null})[]};
const POSITION_ORDER=Object.keys(POSITION_NAMES);
export function RosterManager({lang,userId='me'}:{lang:'en'|'fr';userId?:string}){
 const fr=lang==='fr', [snapshot,setSnapshot]=useState<Snapshot|null>(null),[status,setStatus]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[expanded,setExpanded]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(false),[reload,setReload]=useState(0);
 const lock=useRef(false);
 type Boosts={development:number;trainingSpecialist:number;rookieDeveloper:number;superstarMaker:number;players:{slot:number;boost:number}[]};
 const [boosts,setBoosts]=useState<Boosts|null>(null);
 useEffect(()=>{let live=true;void(async()=>{try{const{data,error}=await db.rpc('endzone_growth_boosts');if(live&&!error&&data&&Array.isArray((data as Boosts).players))setBoosts(data as Boosts);}catch{/* optional: the roster works without it */}})();return()=>{live=false;};},[reload]);
 const boostOf=(slot:number)=>boosts?.players.find(x=>x.slot===slot)?.boost??0;
 // Step 134: every match counts as a game (the old counter only knew matches against other coaches).
 const [games,setGames]=useState<PlayerGames[]|null>(null);
 useEffect(()=>{let live=true;void(async()=>{try{const{data,error}=await db.rpc('endzone_player_games');const v=error?null:validGames(data);if(live&&v)setGames(v);}catch{/* the old counter stays */}})();return()=>{live=false;};},[reload]);
 // Step 135: stats and training focus of the computer players. Without the database step the roster works as before.
 const [cards,setCards]=useState<PlayerCard[]|null>(null),[openSlot,setOpenSlot]=useState<number|null>(null),[trainNote,setTrainNote]=useState('');
 useEffect(()=>{let live=true;void(async()=>{try{const{data,error}=await db.rpc('endzone_player_cards');const v=error?null:validCards(data);if(live&&v)setCards(v);}catch{/* no cards */}})();return()=>{live=false;};},[reload]);
 async function train(list:{slot:number;focus:Stat|null}[]){
  if(lock.current||!cards||!list.length)return;lock.current=true;setBusy(true);setTrainNote('');
  try{const {error}=await db.rpc('endzone_set_training',{p_focus:list});if(error)throw error;
   setCards(old=>old?.map(c=>{const x=list.find(y=>y.slot===c.slot);return x?{...c,focus:x.focus}:c;})??null);setReload(n=>n+1);setTrainNote(fr?'Entraînement enregistré.':'Training saved.');}
  catch(e){setTrainNote((e as {message?:string})?.message?.includes('ROSTER_LOCKED')?(fr?'Un match est en cours : changez l’entraînement après.':'A match is in progress: change the training after it.'):(fr?'Non enregistré. Réessayez.':'Not saved. Try again.'));setReload(n=>n+1);}
  finally{lock.current=false;setBusy(false);}
 }
 // Step 136: which attitude trait each man works on.
 const attitudeAdvice=(cards??[]).flatMap(c=>{if(!c.attitude)return [];const focus=recommendedAttitude(c.personality,c.attitude);return c.attitude.focus===focus?[]:[{slot:c.slot,focus}];});
 async function coachAttitude(list:{slot:number;focus:AttitudeTrait|null}[]){
  if(lock.current||!list.length)return;lock.current=true;setBusy(true);setTrainNote('');
  try{const {error}=await db.rpc('endzone_set_attitude',{p_focus:list});if(error)throw error;
   setCards(old=>old?.map(c=>{const x=list.find(y=>y.slot===c.slot);return x&&c.attitude?{...c,attitude:{...c.attitude,focus:x.focus}}:c;})??null);setTrainNote(fr?'Travail sur l’attitude enregistré.':'Attitude work saved.');}
  catch{setTrainNote(fr?'Non enregistré. Réessayez.':'Not saved. Try again.');setReload(n=>n+1);}
  finally{lock.current=false;setBusy(false);}
 }
 useEffect(()=>{let active=true;setStatus('loading');void(async()=>{try{
  const {data,error}=await db.rpc('endzone_roster_snapshot');
  if(!active)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
  if(!data||!Array.isArray(data.players)||!Number.isSafeInteger(data.revision)){setStatus('error');return;}
  setSnapshot(data);setStatus('ready');
 }catch{if(active)setStatus('error');}})();return()=>{active=false;};},[reload]);
 async function move(slot:number,depth:number){
  if(!snapshot||lock.current||status!=='ready')return;lock.current=true;setBusy(true);setNotice(false);
  try{const {error}=await db.rpc('endzone_move_roster_depth',{p_slot:slot,p_depth:depth,p_expected_revision:snapshot.revision});if(error)throw error;}
  catch{setNotice(true);}
  finally{setStatus('loading');setReload(n=>n+1);lock.current=false;setBusy(false);}
 }
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 if(status==='missing')return <RosterPreview lang={lang}/>;
 if(status==='error')return <div className="career-panel"><p role="alert">{fr?'Effectif indisponible.':'Roster unavailable.'}</p><button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></div>;
 if(!snapshot)return <p role="status">{fr?'Chargement de l’effectif…':'Loading roster…'}</p>;
 const players=snapshot.players,advice=cards?toRecommend(cards,new Map(players.map(p=>[p.slot,p.position]))):[];
 return <div className="career-panel coach-roadmap"><h3>{fr?'Effectif':'Roster'}</h3><small>{fr?'Effectif enregistré · salaires virtuels':'Saved roster · virtual salaries'}</small><p>{players.length} · {money(players.reduce((n,p)=>n+p.salaryCents,0))} / {money(snapshot.capCents)}</p>{snapshot.reservedCents!==undefined&&<small>{fr?'Contrats réservés':'Reserved contracts'}: {money(snapshot.reservedCents)}</small>}<button disabled={busy} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>{boosts&&growthBoostLine(lang,boosts)&&<small style={{display:'block'}}>{growthBoostLine(lang,boosts)}</small>}{cards&&status==='ready'&&<TrainingNews lang={lang} userId={userId} now={players.flatMap(p=>{const c=p.human?undefined:cards.find(c=>c.slot===p.slot);return c?[{slot:p.slot,name:p.name,rating:p.rating,stats:c.stats}]:[];})}/>}<button onClick={()=>setExpanded(x=>!x)}>{expanded?(fr?'Masquer':'Hide'):(fr?'Voir mes joueurs':'View my players')}</button>{expanded&&<><details className="roster-help"><summary>{fr?'Comment ça marche : ordre de jeu, note et progression':'How this works: playing order, rating and progress'}</summary><ul>
   <li><strong>{fr?'Ordre de jeu (profondeur)':'Playing order (depth)'}</strong> — {fr?'le numéro 1 de chaque position joue en premier. Les titulaires sont marqués ★. Les autres entrent quand un titulaire est fatigué, blessé ou expulsé. Changez le numéro pour choisir qui joue.':'number 1 at each position plays first. Starters are marked ★. The others come in when a starter is tired, hurt or ejected. Change the number to choose who plays.'}</li>
   <li><strong>{fr?'Note':'Rating'}</strong> — {fr?'le niveau du joueur, de 1 à 99. Elle fait sa vitesse, sa force et son habileté en match.':'how good he is, from 1 to 99. It sets his speed, strength and skill in matches.'}</li>
   <li><strong>{fr?'Comment ils progressent':'How they get better'}</strong> — {fr?'chaque match terminé donne de l’XP : 50 pour être disponible, 50 de plus pour une victoire et jusqu’à 100 selon les jeux joués. Quand la barre est pleine, sa note monte de 1.':'every finished match gives XP: 50 for being available, 50 more for a win and up to 100 for the snaps he plays. When the bar is full, his rating goes up by 1.'}</li>
   <li><strong>{fr?'Comment les renforcer plus vite':'How to make them stronger faster'}</strong> — {fr?'faites jouer ceux que vous voulez développer, gagnez, et montez l’attribut Développement et la compétence Training Specialist de votre entraîneur (ils ajoutent de l’XP à chaque match). Les entraînements d’équipe donnent aussi de l’XP à ceux qui viennent. L’équipement et les installations aident les jours de match.':'play the men you want to grow, win, and raise your coach’s Development attribute and Training Specialist skill (they add XP every match). Team practice also gives XP to those who come. Gear and facilities help on match day.'}</li>
  </ul></details>{cards&&cards.length>0&&<div className="roster-training"><strong>{fr?'À l’entraînement':'Training'}</strong><details className="roster-help"><summary>{fr?'Comment fonctionne l’entraînement':'How training works'}</summary><ul>
   <li><strong>{fr?'Vous choisissez':'You choose'}</strong> — {fr?'la qualité que chaque joueur travaille. C’est enregistré tout de suite et reste jusqu’à ce que vous changiez. Rien d’autre à lancer.':'the stat each player works on. It is saved right away and stays until you change it. There is nothing else to start.'}</li>
   <li><strong>{fr?'Il gagne de l’XP':'He earns XP'}</strong> — {fr?'à chaque match terminé, et 40 XP par entraînement d’équipe où il vient. Un titulaire en gagne plus qu’un remplaçant, et une victoire plus qu’une défaite.':'in every finished match, and 40 XP for each team practice he comes to. A starter earns more than a backup, and a win more than a loss.'}</li>
   <li><strong>{fr?'Sa barre est pleine':'His bar is full'}</strong> — {fr?'il gagne 1 point de note, et c’est là que votre choix compte : +4 dans cette qualité. Sans choix : +1 partout. Quand une qualité est environ 9 au-dessus de sa note, il progresse de nouveau partout.':'he gains 1 rating point, and that is when your choice counts: +4 in that stat. With no choice: +1 in everything. Once a stat is about 9 above his rating, he grows in everything again.'}</li>
   <li><strong>{fr?'Attitude':'Attitude'}</strong> — {fr?'plus rapide, sans XP : +2 par entraînement où il vient et +1 par match joué sans faute personnelle, jusqu’à +20.':'faster, without XP: +2 for each practice he comes to and +1 for each match he plays without a personal foul, up to +20.'}</li>
  </ul></details><small>{fr?`${cards.filter(c=>c.focus).length} joueurs IA sur ${cards.length} travaillent une qualité précise. Touchez « Stats et entraînement » sous un joueur pour voir ses qualités et choisir.`:`${cards.filter(c=>c.focus).length} of ${cards.length} computer players are working on one stat. Tap “Stats & training” under a player to see his stats and choose.`}</small>{advice.length>0?<button disabled={busy} onClick={()=>void train(advice)}>{fr?'Suivre le conseil pour tous':'Use the recommended focus for everyone'} ({advice.length})</button>:<small>{fr?'Tous suivent l’entraînement conseillé.':'Everyone is on the recommended focus.'}</small>}{cards.some(c=>c.attitude)&&(attitudeAdvice.length>0?<button disabled={busy} onClick={()=>void coachAttitude(attitudeAdvice)}>{fr?'Attitude : suivre le conseil pour tous':'Attitude: use the recommended work for everyone'} ({attitudeAdvice.length})</button>:<small>{fr?'Attitude : tous suivent le travail conseillé.':'Attitude: everyone is on the recommended work.'}</small>)}{trainNote&&<p role="status">{trainNote}</p>}</div>}<table className="roster-table"><thead><tr><th>{fr?'Joueur':'Player'}</th><th>{fr?'Note et progression':'Rating and progress'}</th><th>{fr?'Ordre de jeu':'Playing order'}</th></tr></thead><tbody>{[...players].sort((a,b)=>POSITION_ORDER.indexOf(a.position)-POSITION_ORDER.indexOf(b.position)||a.depth-b.depth).map((p,i,all)=>{const g=games?.find(x=>x.slot===p.slot),bar=p.human?null:growthProgress(p,lang),count=games?g?.games??0:p.matches,card=p.human?undefined:cards?.find(c=>c.slot===p.slot),shown=!!card&&openSlot===p.slot;return <React.Fragment key={p.slot}>{all[i-1]?.position!==p.position&&<tr className="roster-position"><th colSpan={3} scope="colgroup">{POSITION_NAMES[p.position][fr?1:0]} ({p.position}) <small>{STARTER_COUNTS[p.position]?(fr?STARTER_COUNTS[p.position]+(STARTER_COUNTS[p.position]>1?' titulaires':' titulaire'):STARTER_COUNTS[p.position]+(STARTER_COUNTS[p.position]>1?' starters':' starter')):(fr?'joue dans certaines formations':'plays in some formations')}</small></th></tr>}<tr><td>{!p.human&&p.skinTone&&<span aria-hidden="true" style={{display:'inline-block',width:10,height:10,borderRadius:'50%',background:p.skinTone,marginRight:5}}/>}{p.name}{p.human?' · '+(fr?'Joueur':'Human'):''}{p.depth<=STARTER_COUNTS[p.position]?' ★':''}<small style={{display:'block'}}>{fr?'Salaire':'Salary'}: {money(p.salaryCents)}{!p.human&&p.marketSalaryCents!=null&&<><br/>{fr?'Valeur estimée':'Market estimate'}: {money(p.marketSalaryCents)}</>}</small>{p.health&&<HealthStatus health={p.health} lang={lang}/>}</td><td><strong className="roster-rating">{p.human?'Lv '+p.level:p.rating}</strong>{!p.human&&count!=null&&<small style={{display:'block'}}>{count} {fr?(count===1?'match':'matchs'):(count===1?'game':'games')}{g&&g.snaps>0?' · '+g.snaps+(fr?' jeux':' snaps')+' · '+g.xp.toLocaleString(fr?'fr-CA':'en-CA')+' XP':''}</small>}{bar&&<div className="roster-growth"><progress max={100} value={bar.percent} aria-label={fr?'Progression vers le prochain point':'Progress to the next point'}/><small>{bar.text}</small>{nextPointLine(p,boostOf(p.slot),card,lang)&&<small className="next-point">{nextPointLine(p,boostOf(p.slot),card,lang)}</small>}</div>}{!p.human&&p.rarity&&<small style={{display:'block'}}>{rarityCopy[lang][p.rarity as Rarity]}{p.growth?' · '+p.growth:''}</small>}{card&&<button type="button" className="player-open" aria-expanded={shown} aria-label={(fr?'Stats et entraînement : ':'Stats & training: ')+p.name} onClick={()=>setOpenSlot(shown?null:p.slot)}>{fr?'Stats et entraînement':'Stats & training'}</button>}</td><td><select disabled={busy||status!=='ready'} aria-label={p.name+' depth'} value={p.depth} onChange={e=>void move(p.slot,Number(e.target.value))}>{players.filter(x=>x.position===p.position).map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></td></tr>{shown&&card&&<tr className="player-card-row"><td colSpan={3}><PlayerCardView lang={lang} name={p.name} position={p.position} card={card} totals={g?.stats} busy={busy} onFocus={focus=>void train([{slot:p.slot,focus}])} onAttitude={focus=>void coachAttitude([{slot:p.slot,focus}])}/></td></tr>}</React.Fragment>;})}</tbody></table></>}<AiSalaryRenewal lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiRetirement lang={lang} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><ScoutingReport lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><DraftRoom lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiFreeAgency lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiDepartureArchive lang={lang} revision={snapshot.revision}/><AiIndividualSponsors lang={lang} players={players}/>{notice&&<p role="status">{fr?'Changement non confirmé; effectif actualisé.':'Change not confirmed; roster refreshed.'}</p>}</div>;
}
