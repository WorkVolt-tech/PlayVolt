import {minimumPlayers,lockAlly,sendSignal,incomingSignal} from './accomplice.js';
import {ALLY_RULE,AllySelection,AllyResults,AccompliceRules,SecretSignal,IncomingSignal} from './Accomplice.jsx';
import LanguagePicker,{useLanguage} from './LanguagePicker.jsx';
import {localizedWord,FRENCH_WORDS} from './frenchWords.js';
import ClueText from './ClueText.jsx';
import {t,getLanguage} from './i18n.js';
import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {AVATARS,MODES,BOTS} from './data.js';
import {PHASES,DURATIONS,createMatch,botClue,addClue,displayedClues,castVote,result,botVote,allCluesIn,allVotesIn,canPeek,requestPeek,canSeeClue,roundPoints,scoreBreakdown,botWordGuess,addRoundPoints,REVEAL_SECONDS,PEEK_WINDOW_SECONDS,phaseDuration} from './engine.js';
import {wordAssistFor} from './wordAssist.js';
import Online from './Online.jsx';
import {BluffHero,BluffIcon} from './Brand.jsx';
import TvApp,{isTvPage} from './tv/TvApp.jsx';
import './style.css';
import {initPwa} from './pwa.js';
import {initSound} from './sound.js';
import {SoundToggle,usePhaseCues,RevealEffects} from './Effects.jsx';
import Investigation from './Investigation.jsx';
import {PrivateBriefing,MissionResults} from './ChaosBriefing.jsx';
import {privatePracticeHint} from './imposterHints.js';
import {practiceClueError,practiceClueAdvisory} from './clueValidation.js';
import {investigate,botIdentifyAllies,botSendSignals} from './engine.js';
import {PhaseHeader,RoleCard,ClueEntry,ClueList,PreviousClues,VotePanel,GuessForm,RoundResults} from './RoundViews.jsx';
import {createLabel,practiceResults} from './roundView.js';
initSound();
initPwa();
const roleLabel={crewmate:'Crewmate',imposter:'Imposter',confused:'Confused player',detective:'Detective',accomplice:'Accomplice'};
const roleIcon={crewmate:'🛡️',imposter:'😈',confused:'🌀',detective:'🕵️',accomplice:'🐍'};
function Button({children,kind='',...props}){return <button className={'button '+kind} {...props}>{children}</button>}
function Player({p,detail,children}){return <div className="player"><span className="avatar">{p.emoji}</span><div className="playername"><strong>{p.name}{p.id==='me'?t(' (you)'):''}</strong><small>{detail|| (p.id==='me'?t('Host'):t('Demo player'))}</small></div>{children}</div>}
function Header({phase,leave,code}){return <header><a href="../../" aria-label="PlayVolt home">‹ PLAYVOLT</a><span className="preview">{t("DEMO · LOCAL")}</span><LanguagePicker/><SoundToggle/>{phase!=='home'&&<button className="leave" onClick={leave}>{t("Leave")}</button>}{phase==='home'&&<BluffIcon/>}</header>}
function Home({name,setName,emoji,setEmoji,mode,setMode,onCreate,spectator,setSpectator,online}){return <><BluffHero subtitle={t("4–10 players · Social deduction")}/><section className="panel"><label htmlFor="name">{t("Your nickname")}</label><input id="name" value={name} maxLength={20} onChange={e=>setName(e.target.value)} placeholder={t("Enter your name")}/><label>{t("Choose your avatar")}</label><div className="avatars">{AVATARS.map(e=><button aria-label={t('Avatar ')+e} aria-pressed={e===emoji} className={e===emoji?'selected':''} key={e} onClick={()=>setEmoji(e)}>{e}</button>)}</div></section><div className="sectionlabel">{t("CHOOSE YOUR GAME")}</div><div className="modes">{Object.entries(MODES).map(([key,m])=><button key={key} className={'mode '+(mode===key?'selected':'')} aria-pressed={mode===key} onClick={()=>setMode(key)}><span className="modeicon">{m.icon}</span><span><b>{t(key)}</b><small>{t(m.desc)}</small></span><span className="arrow">›</span></button>)}</div><label className="toggle"><span>{t("👁 Spectator mode")}</span><input type="checkbox" checked={spectator} onChange={e=>setSpectator(e.target.checked)}/></label><Button disabled={!name.trim()} onClick={onCreate}>{createLabel(mode,{practice:true})}</Button><Button kind="secondary" onClick={online}>{t("Back to online play")}</Button><p className="notice">{t("Local practice with simulated players. Practice scores do not count toward online rooms.")}</p><details><summary>{t("How to play")}</summary><p>Everyone gets a secret word except the imposter. Word Assist is on by default and shows a private category, meaning and illustration for your assigned word. The host can turn it off. Give two rounds of clues, discuss and vote. Clues stay hidden until submissions close. Crew see all clues immediately; an imposter may unlock one other clue per clue round as soon as another player submits. Correct accusations earn one personal point even if the group votes incorrectly. If you are the only innocent player to correctly identify an imposter, you earn three points (one regular point plus two bonus points). An imposter earns one point for each innocent player who votes for an innocent, plus one bonus point for guessing the secret word. Missing votes earn no points. In two-imposter games, a vote for either imposter is a correct accusation.</p></details></>}
function Lobby({players,code,settings,setSettings,add,remove,start,totals,startError}){const n=players.filter(p=>!p.spectator).length,min=minimumPlayers(settings);return <><section className="panel lobbyhead"><div><small>{t("DEMO ROOM")}</small><h2>{code}</h2></div><span className="tag">{n}/10 active</span></section><section className="panel"><h3>{t("Players")}</h3>{players.map(p=><Player key={p.id} p={p} detail={p.spectator?t('Spectator'):undefined}>{!p.spectator&&<span className="tag">{totals[p.id]||0} pts</span>}{p.id!=='me'&&<button className="leave" aria-label={t('Remove ')+p.name} onClick={()=>remove(p.id)}>×</button>}</Player>)}<Button kind="secondary" onClick={add} disabled={n>=10||players.length>=10}>{t("+ Add demo player")}</Button></section><section className="panel"><h3>{t("Game settings")}</h3>{settings.accomplice&&<AccompliceRules/>}{Object.entries({chaos:t('Chaos events'),roles:t('Special roles'),variants:t('Variant words'),objectives:t('Secret objectives'),wordAssist:t('Word Assist · category, meaning & illustration')}).filter(([key])=>!settings.accomplice||key==='wordAssist').map(([key,label])=><label className="toggle" key={key}><span>{t(label)}</span><input type="checkbox" checked={settings[key]} onChange={e=>setSettings(s=>({...s,[key]:e.target.checked}))}/></label>)}</section>{startError&&<p className="online-error" role="alert">{t("Could not start:")} {t(startError)}</p>}<Button disabled={n<min} onClick={start}>{n<min?t('Need ')+(min-n)+t(' more players'):t('Start game · ')+n+' players'}</Button></>}
function WordAssistCard({assist,compact=false}){if(!assist)return null;return <div className={'wordassist '+(compact?'compact':'')}><svg viewBox="0 0 100 80" className="wordart" aria-hidden="true" focusable="false"><circle cx="50" cy="40" r="38" fill="#142e3a" stroke="#315b68" strokeDasharray="2 4"/>{assist.icon?<text x="50" y="43" dominantBaseline="middle" textAnchor="middle" fontSize={Array.from(assist.icon).length>2?25:34} fontFamily="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">{assist.icon}</text>:<path d={assist.art} fill="none" stroke="#a6f4fa" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>}</svg><div className="wordassist-copy"><small>{t("WORD INTEL ·")} {assist.category}</small><p>{assist.definition}</p></div></div>}



function Round({phase,seconds,remaining,now,peek,onPeek,onInvestigate,onIdentify,onSignal,match,players,advance,submit,vote,guess,guesses,again,lobby,totals}){const [text,setText]=useState(''),[reaction,setReaction]=useState(''),[clueFeedback,setClueFeedback]=useState('');const timer=useRef();useEffect(()=>{setText('');setReaction('');setClueFeedback('');return()=>clearTimeout(timer.current)},[phase]);const me=match.roles.me,imp=me?.role==='imposter',round=phase==='clue2'||phase==='review2'?2:1,cluePhase=phase==='clue1'||phase==='clue2',review=phase==='review'||phase==='review2',r=phase==='reveal'?result(match):null;
const pendingGuess=phase==='reveal'&&imp&&!Object.hasOwn(guesses,'me');const ready=phase==='reveal'&&r.imposters.every(id=>Object.hasOwn(guesses,id));const scores=ready?scoreBreakdown(match,guesses):null;
usePhaseCues({phase,seconds,ready});
const baseAssist=wordAssistFor(match,'me');const translatedAssist=getLanguage()==='fr'?FRENCH_WORDS[me?.word]:null;const assist=baseAssist&&translatedAssist?{...baseAssist,category:translatedAssist.category,definition:translatedAssist.definition}:baseAssist;
const eligible=players.filter(p=>!p.spectator&&p.id!==match.muted);const own=me&&{...me,submitted:match.clues.some(c=>c.id==='me'&&c.round===round),muted:match.muted==='me'};
const clueItems=(round)=>displayedClues(match,round).map(clue=>{const p=players.find(p=>p.id===clue.id),blind=match.chaos?.type==='blind_round'||(cluePhase&&clue.round===round),shown=canSeeClue(match,'me',clue,peek,now),chosen=(Array.isArray(peek)?peek:[peek]).find(p=>p?.id===clue.id&&p?.round===clue.round),pending=!!chosen&&!shown;return {key:clue.id+'-'+clue.round,clue,emoji:blind?'❓':p?.emoji,name:blind?t('Anonymous'):p?.name,round:clue.round,own:clue.id==='me',text:shown?clue.text:null,pending:pending?t("Revealing in")+' '+Math.max(1,Math.ceil((chosen.readyAt-now)/1000))+'s…':false,canPeek:canPeek(match,'me',clue,phase,remaining,peek)}});
const categoryHint=({animals:'Animals',food:'Food',drinks:'Drinks',objects:'Everyday objects',places:'Places',nature:'Nature',weather:'Weather',vehicles:'Vehicles',sports:'Sports',leisure:'Hobbies & entertainment',professions:'Professions',concepts:'Concepts & emotions',geo:'Nature',abstract:'Concepts & emotions',events:'Weather'})[match.category]||'General';
const hint=privatePracticeHint(match,'me');
 const fairOwn=imp?{...own,category:categoryHint,hint}:own;
 const peekNote=imp?((review||cluePhase)?t('Reveals remaining: ')+Math.max(0,(round===1?2:1)-(Array.isArray(peek)?peek:[peek]).filter(p=>p?.round===round).length):t('Other clues stay hidden.')):null;
const scoredPlayers=players.map(p=>({...p,total:totals[p.id]||0}));
return <><PhaseHeader phases={PHASES} phase={phase} seconds={seconds}/>
{phase==='role'&&<RoleCard own={fairOwn} assist={<WordAssistCard assist={assist}/>} ruleText={me?.role==='accomplice'?ALLY_RULE:!me?'You are watching without voting.':null}/>}
{<PrivateBriefing own={me} phase={phase} objective={me?.objective} bonusEnabled/>}
{match.chaos&&phase!=='reveal'&&<div className="chaos"><b>{match.chaos.icon} {t(match.chaos.title)}</b><small>{t(match.chaos.desc)}{match.chaos.type==='reveal_first_letter'?' · '+localizedWord(match.word,getLanguage())[0]:''}</small></div>}
{cluePhase&&<ClueEntry own={fairOwn} count={match.clues.filter(c=>c.round===round).length} required={eligible.length} text={text} setText={setText} feedback={clueFeedback} setFeedback={setClueFeedback} validate={clue=>practiceClueError(match,'me',round,clue)} advise={clue=>practiceClueAdvisory(match,'me',clue)} onSubmit={clue=>{submit(clue);setText('')}} assistDetails={assist&&<details className="wordassist-details"><summary>{t("Word Assist · meaning & illustration")}</summary><WordAssistCard assist={assist} compact/></details>}/>}
{imp&&phase==='clue2'&&<PreviousClues items={clueItems(1)}/>}
{(review||(cluePhase&&imp))&&<ClueList title={t('Round ')+round+t(' clues')} items={clueItems(round)} imposterNote={peekNote} onPeek={c=>onPeek(c.clue)} peekLabel={t('Tap to reveal')}/>}
{me?.role==='detective'&&<Investigation players={players} viewer="me" result={match.investigations?.me} phase={phase} disabled={seconds===0} onInvestigate={onInvestigate}/>}
{me&&(!ready)&&<IncomingSignal clue={incomingSignal(match,'me')}/>} {me?.role==='accomplice'&&<SecretSignal players={players} viewer="me" target={match.signals?.me?.target} phase={phase} disabled={seconds===0} onSend={onSignal}/>}
{me?.role==='accomplice'&&<AllySelection players={players} viewer="me" target={match.allies?.me} phase={phase} disabled={seconds===0} onLock={onIdentify}/>}
{phase==='discussion'&&<ClueList title={t('All clues')} items={clueItems()} imposterNote={peekNote} onPeek={c=>onPeek(c.clue)} peekLabel={t('Tap to reveal')}/>}
{(cluePhase||phase==='discussion')&&<div className="reactions">{['👀','🤔','😂','😈','🚨','🎯'].map(e=><button key={e} onClick={()=>{clearTimeout(timer.current);setReaction(e);timer.current=setTimeout(()=>setReaction(''),1000)}}>{e}</button>)}{reaction&&<span className="reactionpop">{reaction}</span>}</div>}
{phase==='vote'&&<VotePanel players={players.filter(p=>p.id!=='me'&&!p.spectator)} role={me?.role} selected={match.votes.me} disabled={!me||!!match.votes.me} onVote={vote} count={Object.keys(match.votes).length} required={Object.keys(match.roles).length}/>}
{phase==='reveal'&&(pendingGuess?<GuessForm text={text} setText={setText} onGuess={guess} onSkip={()=>guess('')}/>:!ready?<p className="notice">{t("Calculating scores…")}</p>:<RoundResults word={match.word} players={scoredPlayers} results={practiceResults(match,scores,r.counts)} meId={me?'me':null} Row={Player} actions={<><Button onClick={again}>{t("Play again")}</Button><Button kind="secondary" onClick={lobby}>{t("Back to lobby")}</Button></>}/>)}

















{['role','discussion','vote'].includes(phase)&&<Button kind="secondary" onClick={advance}>{t("Continue demo ›")}</Button>}</>}
function DemoApp({online}){const [phase,setPhase]=useState('home'),[name,setName]=useState(''),[emoji,setEmoji]=useState('🎭'),[mode,setMode]=useState('Classic'),[spectator,setSpectator]=useState(false),[settings,setSettings]=useState(MODES.Classic),[players,setPlayers]=useState([]),[match,setMatch]=useState(null),[code,setCode]=useState(''),[seconds,setSeconds]=useState(0),[guesses,setGuesses]=useState({}),[leaving,setLeaving]=useState(false),[totals,setTotals]=useState({}),[clock,setClock]=useState({phase:null,end:0,now:0}),[peek,setPeek]=useState(null),[startError,setStartError]=useState('');const scored=useRef(false),deadline=useRef(null);const remaining=clock.phase===phase?Math.max(0,(clock.end-clock.now)/1000):Infinity;
const advance=()=>{setPhase(p=>p===phase?(PHASES[PHASES.indexOf(p)+1]||p):p);};
useEffect(()=>{window.scrollTo(0,0)},[phase]);
useEffect(()=>{if(!DURATIONS[phase])return;const start=Date.now(),duration=phaseDuration(match,phase),end=start+duration*1000;deadline.current={phase,end};setClock({phase,end,now:start});setSeconds(duration);const t=setInterval(()=>{const now=Date.now();setClock({phase,end,now});setSeconds(Math.max(0,Math.ceil((end-now)/1000)));if(now>=end){clearInterval(t);advance()}},100);return()=>{clearInterval(t);deadline.current=null}},[phase,match?.roles]);
function onSignal(target,clue){const d=deadline.current;if(!d||d.phase!==phase)return;setMatch(m=>sendSignal(m,'me',target,clue,phase,(d.end-Date.now())/1000));}
function onIdentify(target){const d=deadline.current;if(!d||d.phase!==phase)return;setMatch(m=>lockAlly(m,'me',target,phase,(d.end-Date.now())/1000));}
function onInvestigate(target){const d=deadline.current;if(!d||d.phase!==phase)return;setMatch(m=>investigate(m,'me',target,phase,(d.end-Date.now())/1000));}
function onPeek(clue){const now=Date.now(),d=deadline.current;if(!d||d.phase!==phase)return;setPeek(old=>requestPeek(match,'me',clue,phase,(d.end-now)/1000,old,now));}
useEffect(()=>{if(!match)return;if((phase==='clue1'||phase==='clue2')&&allCluesIn(match,phase==='clue1'?1:2))advance();else if(phase==='vote'&&allVotesIn(match))advance()},[phase,match]);
useEffect(()=>{if(phase!=='reveal'||!match)return;const missing=result(match).imposters.filter(id=>id!=='me'&&!Object.hasOwn(guesses,id));if(missing.length){const additions=Object.fromEntries(missing.map(id=>[id,botWordGuess(match,id)]));setGuesses(old=>({...additions,...old}));}},[phase,match,guesses]);
useEffect(()=>{if(phase!=='reveal'||!match||scored.current||!result(match).imposters.every(id=>Object.hasOwn(guesses,id)))return;scored.current=true;setTotals(old=>addRoundPoints(old,roundPoints(match,guesses)))},[phase,match,guesses]);
useEffect(()=>{if(!match||phase!=='review2')return;const timer=setTimeout(()=>setMatch(m=>botSendSignals(m)),1500);return()=>clearTimeout(timer)},[phase,match?.roles]);
useEffect(()=>{if(!match||phase!=='discussion')return;const timer=setTimeout(()=>setMatch(m=>botIdentifyAllies(m)),1500);return()=>clearTimeout(timer)},[phase,match?.roles]);
useEffect(()=>{if(!match||!['clue1','clue2','vote'].includes(phase))return;const bots=players.filter(p=>p.id!=='me'&&!p.spectator);const timers=bots.map((p,i)=>setTimeout(()=>setMatch(m=>phase==='vote'?((identified)=>castVote(identified,p.id,botVote(identified,p.id)))(botIdentifyAllies(m)):addClue(m,p.id,phase==='clue1'?1:2,botClue(m,p,i,phase==='clue1'?1:2))),900+i*650));return()=>timers.forEach(clearTimeout)},[phase,match?.roles,players]);
function create(){setStartError('');setTotals({});setSettings({...MODES[mode]});setPlayers([{id:'me',name:name.trim(),emoji,spectator},...BOTS.slice(0,mode==='Accomplice'&&spectator?5:4).map(([name,emoji],i)=>({id:'bot'+i,name,emoji}))]);setCode('DEMO'+Math.floor(Math.random()*90+10));setPhase('lobby')}
function add(){setPlayers(ps=>{const i=BOTS.findIndex((_,i)=>!ps.some(p=>p.id==='bot'+i));if(i<0||ps.length>=10)return ps;const [name,emoji]=BOTS[i];return [...ps,{id:'bot'+i,name,emoji}];})}
function start(){try{const nextMatch=createMatch(players,settings);scored.current=false;setPeek(null);setMatch(nextMatch);setGuesses({});setStartError('');setPhase('role')}catch(e){setStartError(e.message||'Could not start the practice match.');}}
function next(){if(['clue1','clue2','vote'].includes(phase)){setMatch(m=>players.filter(p=>p.id!=='me'&&!p.spectator).reduce((acc,p,i)=>phase==='vote'?((identified)=>castVote(identified,p.id,botVote(identified,p.id)))(botIdentifyAllies(acc)):addClue(acc,p.id,phase==='clue1'?1:2,botClue(acc,p,i,phase==='clue1'?1:2)),m));}advance()}
return <div className="shell"><Header phase={phase} code={code} leave={()=>setLeaving(true)}/><main key={phase} className="screen">{phase==='home'?<Home {...{name,setName,emoji,setEmoji,mode,setMode,spectator,setSpectator}} onCreate={create} online={online}/>:phase==='lobby'?<Lobby {...{players,code,settings,setSettings,add,start,totals,startError}} remove={id=>{setPlayers(ps=>ps.filter(p=>p.id!==id));setTotals(old=>{const next={...old};delete next[id];return next})}}/>:match&&<Round {...{phase,seconds,remaining,now:clock.now,peek,onPeek,onInvestigate,onIdentify,onSignal,match,players,guesses,totals}} advance={next} submit={text=>setMatch(m=>addClue(m,'me',phase==='clue1'?1:2,text))} vote={id=>setMatch(m=>castVote(m,'me',id))} guess={text=>{if(phase==='reveal'&&match.roles.me?.role==='imposter')setGuesses(old=>Object.hasOwn(old,'me')?old:{...old,me:text.trim()})}} again={start} lobby={()=>setPhase('lobby')}/>}</main>{leaving&&<div className="overlay" role="dialog" aria-modal="true" aria-label="Leave demo room"><section className="panel"><h2>{t("Leave this room?")}</h2><p>{t("Your current demo round will be lost.")}</p><Button kind="secondary" onClick={()=>setLeaving(false)}>{t("Cancel")}</Button><Button onClick={()=>{setLeaving(false);setPhase('home');setMatch(null);setPlayers([])}}>{t("Leave room")}</Button></section></div>}</div>}
function App(){const [practice,setPractice]=useState(false);return practice?<DemoApp online={()=>setPractice(false)}/>:<Online practice={()=>setPractice(true)}/>}
function LocalizedApp(){useLanguage();return isTvPage()?<TvApp/>:<App/>}
createRoot(document.getElementById('root')).render(<LocalizedApp/>);
