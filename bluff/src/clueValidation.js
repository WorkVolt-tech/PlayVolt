import {FRENCH_WORDS} from './frenchWords.js';
import {translateClue} from './clueTranslation.js';
import {WORD_DATA} from './data.js';
import {CLUE_LEXICON,CLUE_DICTIONARY,CLUE_STOP_WORDS} from './clueVocabulary.js';
const stop=new Set(CLUE_STOP_WORDS),dictionary=new Set(CLUE_DICTIONARY);
const fold=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const stem=x=>x.length>4&&x.endsWith('ies')?x.slice(0,-3)+'y':x.length>4&&/(ches|shes|sses|xes|zes)$/.test(x)?x.slice(0,-2):x.length>3&&x.endsWith('s')&&!x.endsWith('ss')?x.slice(0,-1):x;
export function clueTokens(s){return [...new Set((fold(s).match(/[a-z]+/g)||[]).filter(x=>x.length>=2&&!stop.has(x)).map(stem))].sort()}
const leet={a:'[aàâäáãå4@]',b:'[b8]',c:'[cç]',e:'[eéèêë3]',g:'[g9]',i:'[iîïíì1!]',l:'[l1]',n:'[nñ]',o:'[oôöóòõ0]',s:'[s5$]',t:'[t7]',u:'[uùûüú]',y:'[yÿý]',z:'[z2]'};
const terms=[...new Set([...WORD_DATA.flatMap(w=>[w.word,...w.variants]),...Object.values(FRENCH_WORDS).map(w=>w.word),'Pianist','Pianoforte','Pianiste','Chevaux','Hiboux','Ciseaux','Bateaux','Navires'])].sort((a,b)=>b.length-a.length||a.localeCompare(b));
const pattern=terms.map(w=>Array.from(fold(w).replace(/[^a-z0-9]/g,'')).map(c=>leet[c]||c).join('[^\\p{L}\\p{N}]*')).join('|');
const protectedPattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+pattern+')(?:s|es)?(?![\\p{L}\\p{N}])','giu');
export function censorClueText(value){return String(value??'').normalize('NFKC').replace(protectedPattern,'████')}
// Preserve word order and digits. Normalize accents and obvious English plurals
// only when the singular exists in the vocabulary.
export function clueSignature(value){
 return (fold(value).match(/[\\p{L}\\p{N}]+/gu)||[]).map(t=>{
  const singular=/^[a-z]+$/.test(t)?stem(t):t;
  return dictionary.has(singular)?singular:t;
 }).join(' ');
}
export function clueError({clue,previous,secretWord}){
 const s=String(clue??'').trim();
 if(!s||Array.from(s).length>80)return 'Enter a word or short phrase (1–80 characters).';
 if(!/[\\p{L}\\p{N}]/u.test(s))return 'Enter a clue containing a letter or number.';
 if(secretWord){const words=[secretWord,FRENCH_WORDS[secretWord]?.word].filter(Boolean);const patterns=words.map(w=>Array.from(fold(w).replace(/[^a-z0-9]/g,'')).map(c=>leet[c]||c).join('[^\\p{L}\\p{N}]*'));if(new RegExp('(?<![\\p{L}\\p{N}])(?:'+patterns.join('|')+')(?![\\p{L}\\p{N}])','iu').test(s.normalize('NFKC')))return 'That clue contains a protected game word. Choose another.';}
 const signature=clueSignature(s),compact=signature.replace(/ /g,'');
 if(/^(asdfgh(jkl)?|qwerty(uiop)?|zxcvbn(m)?|qazwsx|123qwe)$/.test(compact)||/^([a-z])\1{5,}$/.test(compact))return 'Enter a meaningful clue instead of keyboard mashing.';
 if(previous!=null&&signature===clueSignature(previous))return 'Use a different clue from your first submission.';
 return null;
}
// This is feedback, not a gate. Unknown and indirect associations are accepted.
// The imposter never receives secret-related feedback.
export function clueAdvisory({assigned,role,chaos,objective,clue}){
 if(!String(clue??'').trim()||!assigned||role==='imposter'||chaos==='everyone_lies'||objective==='Give a misleading clue that points away from the word'||clueError({clue}))return '';
 const tokens=[...new Set([...clueTokens(clue),...clueTokens(translateClue(clue,'en'))])];
 return CLUE_LEXICON[assigned]?.some(t=>tokens.includes(t))?'Related clue recognized.':'Unfamiliar association — you can still submit if your clue makes sense.';
}
export function practiceClueError(match,id,round,clue){return clueError({clue,secretWord:match.word,previous:round===2?match.clues.find(c=>c.id===id&&c.round===1)?.text:null})}
export function practiceClueAdvisory(match,id,clue){const own=match.roles[id];return clueAdvisory({assigned:own?.word,role:own?.role,chaos:match.chaos?.type,objective:own?.objective?.text??own?.objective,clue})}
