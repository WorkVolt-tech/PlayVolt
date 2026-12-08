// Shared round screens for online rooms (Online.jsx) and practice with bots (main.jsx).
// Each phase screen exists once here; callers only map their own data into these props.
import React from 'react';
import {t,getLanguage} from './i18n.js';
import {localizedWord} from './frenchWords.js';
import ClueText from './ClueText.jsx';
import {RevealEffects} from './Effects.jsx';
import {MissionResults} from './ChaosBriefing.jsx';
import {AllyResults} from './Accomplice.jsx';
import {resultDetail,personalResult,imposterNames} from './roundView.js';

export const PHASE_TITLES={role:'Your secret role',clue1:'Round 1 · Submit a clue',review:'Round 1 · Reveal clues',clue2:'Round 2 · Submit a clue',review2:'Round 2 · Reveal clues',discussion:'Who is lying?',vote:'Make your accusation',guess:'Final word bonus',reveal:'Round complete'};
import {ROLE_LABELS,SPECIAL_ROLE_LABELS} from './roundLabels.js';
export {ROLE_LABELS};
export const ROLE_ICONS={crewmate:'🛡️',imposter:'😈',confused:'🌀',detective:'🕵️',accomplice:'🐍'};

/** Progress strip, phase title and timer: the single phase bar of the round. */
export function PhaseHeader({phases,phase,seconds}){
 const index=phases.indexOf(phase);
 return <><div className="progress">{phases.map((p,i)=><span key={p} className={i<=index?'done':''}/>)}</div>
  <div className="phase"><div><small>{t("PHASE")} {index+1} / {phases.length}</small><h2>{t(PHASE_TITLES[phase])}</h2></div>
   {seconds!=null&&phase!=='reveal'&&<div className={'timer '+(seconds<=10?'urgent bluff-clock-urgent':'')}>{seconds}s</div>}</div></>;
}

export function roleText(role,spectating){
 if(role==='imposter')return 'Fool as many players as possible. Guess the real secret word, not the Confused player’s related word.';
 if(role==='accomplice')return null;
 if(role==='detective')return 'You are innocent. During discussion, secretly investigate one other player.';
 if(role==='confused')return 'You are innocent, but your word is related to the real secret word. Give subtle clues.';
 if(role)return 'Memorize the word. Give subtle clues.';
 return spectating?'Watch without voting.':'Watch without voting.';
}

/** The secret role card shown in the role phase. `assist` is the Word Assist element, `ruleText` overrides the description. */
export function RoleCard({own,assist,ruleText}){
 const imp=own?.role==='imposter';
 return <div className={'rolecard bluff-secret-reveal '+(imp?'danger':'')}>
  <div className="roleicon">{({jester:'🤡',witness:'🤫',psychic:'🔮',double_agent:'🎭',lone_wolf:'🐺'})[own?.specialRole]||ROLE_ICONS[own?.role]||'👁️'}</div>
  <small>{t("KEEP THIS SECRET")}</small>
  <h2>{t(SPECIAL_ROLE_LABELS[own?.specialRole]||ROLE_LABELS[own?.role]||'Spectator')}</h2>
  <h1>{localizedWord(own?.word,getLanguage())||(imp?'???':t('Watch the round'))}</h1>
  {imp&&own?.category&&<p className="notice">{t('Category hint')}: <b>{t(own.category)}</b></p>}
  {assist}
  <p>{t(ruleText||roleText(own?.role))}</p>
 </div>;
}

/** Clue entry. `validate(text)` returns an error message or null; `advise(text)` returns a hint for innocents. */
export function ClueEntry({own,count,required,text,setText,feedback,setFeedback,validate,advise,onSubmit,disabled,assistDetails}){
 const imp=own?.role==='imposter';
 return <>
  <div className="wordstrip">{t("Your word")} <b>{localizedWord(own?.word,getLanguage())||'???'}</b></div>
  {assistDetails}
  <p className="clue-count">{t("Clues submitted")} <b>{count}/{required}</b> · {t("All clues are locked until submissions close.")}</p>
  {own&&!own.muted&&!own.submitted
   ?<form className="panel" onSubmit={e=>{e.preventDefault();if(!text.trim())return;const warning=validate(text);if(warning){setFeedback(warning);return}setFeedback('');onSubmit(text)}}>
     <label htmlFor="online-clue">{t("Your clue")}</label>
     <input id="online-clue" value={text} maxLength={80} onChange={e=>{setText(e.target.value);setFeedback('')}} placeholder={t("One word or short phrase")} aria-describedby="clue-rule"/>
     <small id="clue-rule">{t("One word or short phrase")}</small>
     {feedback&&<p className="clue-feedback" role="alert">{t(feedback)}</p>}
     {!feedback&&!imp&&<small className="notice" aria-live="polite">{t(advise(text))}</small>}
     <button className="button" disabled={disabled||!text.trim()}>{t("Submit clue")}</button>
    </form>
   :<p className="notice">{own?.submitted?t('✓ Clue submitted'):own?.muted?t('You are silenced this round.'):t('Spectating')}</p>}
 </>;
}

/**
 * Clue list for review and discussion. Items: {key, emoji, name, round, own, text (null when hidden),
 * pending (false or a status string), canPeek}.
 */
export function ClueList({title,items,imposterNote,onPeek,busy,peekLabel,onReact}){
 return <section className="panel"><h3>{title} <small>{items.length}</small></h3>
  {imposterNote&&<p className="notice">{imposterNote}</p>}
  {items.length?items.map(c=><div key={c.key} className={'clue '+(c.text!=null?'clue-open':'clue-locked')}>
   <span className="avatar">{c.emoji||'❓'}</span>
   <div><small>{c.name||t('Anonymous')} · Round {c.round}{c.own?t(' · You'):''}</small>
    {c.text!=null?<ClueText value={c.text} className="revealedword"/>
     :c.pending?<span className="peekstatus" role="status">{c.pending}</span>
     :c.canPeek?<button className="cluepeek" disabled={busy} onClick={()=>onPeek(c)}>{peekLabel||t("🔒 Tap to reveal · 4s")}</button>
     :<span className="peekstatus">{t("🔒 Hidden clue")}</span>}{onReact&&c.text!=null&&!c.own&&<div style={{display:'flex',gap:4,flexWrap:'wrap',marginTop:5}}>{[['laugh','😂','Funny'],['think','🤔','Interesting'],['eyes','👀','Suspicious'],['flag','🚩','Red flag']].map(([id,emoji,label])=><button type="button" key={id} aria-label={t(label)} aria-pressed={c.myReaction===id} disabled={busy} onClick={()=>onReact(c,c.myReaction===id?'':id)} style={{minHeight:36,minWidth:36,padding:'4px 7px',border:c.myReaction===id?'2px solid #49d7e5':'1px solid #345562',background:c.myReaction===id?'#203945':'transparent',borderRadius:8}}>{emoji}{c.reactions?.[id]>0?' '+c.reactions[id]:''}</button>)}</div>}</div>
  </div>):<p className="notice">{t("No clues submitted.")}</p>}
 </section>;
}

/** Accusation list. `selected` marks the player already voted for. */
export function VotePanel({players,role,selected,voted,disabled,onVote,count,required,suspicions=[]}){
 const ally=role==='accomplice';
 return <section className="panel"><h3>{t(ally?"Redirect the vote":"Choose an imposter")}</h3>
  {ally&&<p>{t("Vote for someone other than your suspected ally.")}</p>}
  {players.map(p=><button className={'vote '+(selected===p.id?'selected':'')} key={p.id} disabled={disabled} onClick={()=>onVote(p.id)}>
   <span>{p.emoji}</span><b>{p.name}{suspicions.includes(p.id)?' 🚩':''}</b><span>{selected===p.id?'✓':'›'}</span></button>)}
  {!players.length&&<p className="notice">{t('No eligible suspects remaining.')}</p>}
  <p className="notice">{selected||voted?t('✓ Vote submitted · '):''}{count}/{required} {t("votes cast")}</p>
 </section>;
}

/** The imposter's one guess at the secret word. */
export function GuessForm({text,setText,onGuess,onSkip,disabled}){
 return <section className="panel"><h3>{t("Final word bonus")}</h3>
  <form onSubmit={e=>{e.preventDefault();if(text.trim())onGuess(text)}}>
   <p className="notice">{t("Guess the real secret word for +1 bonus point. A related word does not count.")}</p>
   <label htmlFor="online-guess">{t("Your one guess")}</label>
   <input id="online-guess" value={text} maxLength={80} onChange={e=>setText(e.target.value)}/>
   <button className="button" disabled={disabled||!text.trim()}>{t("Submit guess")}</button>
   <button type="button" className="button secondary" disabled={disabled} onClick={onSkip}>{t("Skip bonus")}</button>
  </form>
 </section>;
}

/**
 * Results: the word, the imposter(s) and your own points first, then the actions,
 * then the vote reveal. Scores, missions and the accomplice breakdown are collapsed.
 * `results` rows: {id, role, votes, points, base, bonus, mission, signalBonus, allyTarget}.
 */
export function RoundResults({word,players,results,meId,note,actions,Row}){
 const mine=results.find(r=>r.id===meId);
 const personal=mine?personalResult(mine):null;
 const imposters=imposterNames(players,results);
 return <>
  <div className="rolecard bluff-secret-reveal result-summary">
   <small>{t("THE SECRET WORD")}</small>
   <h1>{localizedWord(word,getLanguage())}</h1>
   {imposters.length>0&&<p className="result-imposters">😈 {t(imposters.length>1?'Imposters':'Imposter')}: <b>{imposters.join(' · ')}</b></p>}
   {personal&&<p className={'result-personal '+(mine.points?'positive':'')}><b>+{mine.points} {t(mine.points===1?'point':'points')}</b> · {t(personal)}</p>}
  </div>
  <div className="result-actions">{actions}</div>
  <RevealEffects players={players} results={results}/>
  <details className="panel result-details"><summary>{t("Round scores")}</summary>
   {note&&<p className="notice">{note}</p>}
   {[...results].sort((a,b)=>b.points-a.points).map(r=>{const p=players.find(x=>x.id===r.id);return p&&<Row key={r.id} p={p} detail={resultDetail(r,ROLE_LABELS)}>
    <span className={'scoregain '+(r.points?'positive':'')}>+{r.points}</span><span className="tag">{p.total||0} pts</span></Row>})}
   <MissionResults players={players} results={results}/>
   <AllyResults players={players} results={results}/>
  </details>
 </>;
}

export function ChampionshipBoard({championship:c,mode,compact=false}){if(!c)return null;return <section className="panel" style={{minWidth:0}}><h3>🏆 {t(c.finished?'Championship complete':'Party Championship')}</h3><p className="notice">{t('Matches completed')}: {c.completed}/{c.length}{mode?' · '+t(mode):''}</p>{!compact&&<><h3>{t('Championship standings')}</h3>{(c.standings||[]).map((r,i)=><div className="player" key={r.id}><span>#{1+(c.standings||[]).filter(s=>s.points>r.points).length}</span><b style={{flex:1}}>{r.name}</b><span className="tag">{r.points} {t('points')}</span></div>)}</>}{c.finished&&<div style={{display:'grid',gap:8,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,180px),1fr))'}}>{(c.awards||[]).map(a=><div key={a.title} style={{border:'1px solid #345562',borderRadius:8,padding:10}}><small>🏅 {t(a.title)}</small><div><b>{a.winners.map(w=>w.name).join(' · ')}</b></div><span>{a.value}</span></div>)}</div>}</section>}

export function SpecialRoleBriefing({own,phase,players,busy,onPredict}){const role=own.specialRole;if(!role)return null;const instructions={jester:'Earn +2 bonus points if you alone receive the most votes.',witness:'Earn +1 bonus point if a majority of innocent players vote for an imposter.',psychic:'Predict the most-voted player before voting. Correct predictions earn +2 bonus points.',double_agent:'Secret mission: vote for an imposter and receive at least one vote. Earn +2 bonus points.',lone_wolf:'You are an independent imposter. You do not know the other imposter’s identity.'};return <section className="panel"><h3>{t(SPECIAL_ROLE_LABELS[role]||role)}</h3><p>{t(instructions[role])}</p>{role==='witness'&&<p className="notice">{t('Known imposter')}: <b>{players.find(p=>p.id===own.witnessTarget)?.name||t('Player')}</b></p>}{role==='psychic'&&(own.predictionTarget?<p className="notice">{t('Prediction locked')}: <b>{players.find(p=>p.id===own.predictionTarget)?.name||t('Player')}</b></p>:['review','clue2','review2','discussion'].includes(phase)&&<details><summary>{t('Choose your prediction')}</summary>{players.map(p=><button key={p.id} type="button" className="vote" disabled={busy} onClick={()=>onPredict(p.id)}><span>{p.emoji}</span><b>{p.name}</b><span>🔮</span></button>)}</details>)}</section>}
