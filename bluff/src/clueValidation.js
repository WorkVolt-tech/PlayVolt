import {WORD_DATA} from './data.js';
import {CLUE_LEXICON,CLUE_DICTIONARY,CLUE_STOP_WORDS} from './clueVocabulary.js';
const stop=new Set(CLUE_STOP_WORDS),dictionary=new Set(CLUE_DICTIONARY);
const fold=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const stem=x=>x.length>4&&x.endsWith('ies')?x.slice(0,-3)+'y':x.length>4&&/(ches|shes|sses|xes|zes)$/.test(x)?x.slice(0,-2):x.length>3&&x.endsWith('s')&&!x.endsWith('ss')?x.slice(0,-1):x;
export function clueTokens(s){return [...new Set((fold(s).match(/[a-z]+/g)||[]).filter(x=>x.length>=2&&!stop.has(x)).map(stem))].sort()}
const leet={a:'[a4@]',b:'[b8]',e:'[e3]',g:'[g9]',i:'[i1!]',l:'[l1]',o:'[o0]',s:'[s5$]',t:'[t7]',z:'[z2]'};
const terms=[...new Set([...WORD_DATA.flatMap(w=>[w.word,...w.variants]),'Pianist','Pianoforte'])].sort((a,b)=>b.length-a.length||a.localeCompare(b));
const pattern=terms.map(w=>Array.from(fold(w).replace(/[^a-z0-9]/g,'')).map(c=>leet[c]||c).join('[^\\p{L}\\p{N}]*')).join('|');
const protectedPattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+pattern+')(?:s|es)?(?![\\p{L}\\p{N}])','giu');
export function censorClueText(value){return String(value??'').normalize('NFKC').replace(protectedPattern,'████')}
export function clueError({assigned,role,chaos,objective,clue,previous}){
 const s=String(clue??'').trim();
 if(!s||s.length>80)return 'Enter a word or short phrase (1–80 characters).';
 if(!/^[\p{L}\s'-]+$/u.test(s))return 'Use words, not numbers, symbols or coded text.';
 if(censorClueText(s)!==s.normalize('NFKC'))return 'That clue contains a protected game word. Choose another.';
 const tokens=clueTokens(s);
 if(!tokens.length||tokens.length>8||tokens.some(t=>!dictionary.has(t)))return 'Use a recognizable word or short phrase.';
 if(previous!=null&&tokens.join('|')===clueTokens(previous).join('|'))return 'Use a different clue from your first submission.';
 if(role==='imposter'||chaos==='everyone_lies'||objective==='Give a misleading clue that points away from the word')return null;
 if(!CLUE_LEXICON[assigned]?.some(t=>tokens.includes(t)))return 'Try a clue more closely related to your assigned word.';
 return null;
}
export function practiceClueError(match,id,round,clue){const own=match.roles[id];return clueError({assigned:own?.word,role:own?.role,chaos:match.chaos?.type,objective:own?.objective?.text,clue,previous:round===2?match.clues.find(c=>c.id===id&&c.round===1)?.text:null})}
