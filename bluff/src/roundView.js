// Pure display decisions for the Bluff round and entry screens, kept out of JSX so they can be tested.
import {t,getLanguage} from './i18n.js';
import {SPECIAL_ROLE_LABELS} from './roundLabels.js';

/** One line describing how a player scored this round (used in the collapsed scores list). */
export function resultDetail(r,labels){
 const how=r.role==='accomplice'?t('Accomplice protection score')
  :r.role==='imposter'?r.base+t(' fooled')+(r.bonus?t(' + word bonus'):'')
  :r.base?t('Correct accusation')+((r.bonus-(r.specialBonus||0)-(r.chaosBonus||0))>0?t(' + sole accuser bonus'):''):t('No correct accusation');
 return t(SPECIAL_ROLE_LABELS[r.specialRole]||labels[r.role]||'Player')+' · '+(r.votes||0)+t(' votes · ')+how+(r.mission?t(' · +1 mission'):'')+(r.signalBonus?' · +1 '+t('Secret Signal bonus'):'')+(r.specialBonus?' · +'+r.specialBonus+' '+t('Role bonus'):'')+(r.chaosBonus?' · +'+r.chaosBonus+' '+t('Chaos bonus'):'');
}

/** Short description of the viewer's own result, shown under the secret word. */
export function personalResult(r){
 if(r.role==='accomplice')return 'Accomplice protection score';
 if(r.role==='imposter')return r.base+t(' fooled')+(r.bonus?t(' + word bonus'):'');
 if(r.chaosBonus)return '+'+r.chaosBonus+' '+t('Chaos bonus');
 if(r.specialBonus)return '+'+r.specialBonus+' '+t('Role bonus');
 if(r.base)return r.bonus?'★ Sole correct accuser!':'✓ You found an imposter!';
 return 'No correct accusation';
}

export function imposterNames(players,results){
 return results.filter(r=>r.role==='imposter').map(r=>players.find(p=>p.id===r.id)?.name).filter(Boolean);
}

/** Label for the single Create button, naming the selected mode. */
export function createLabel(mode,{practice=false,lang=getLanguage()}={}){
 const name=t(mode,lang);
 if(lang==='fr')return practice?'Créer une partie d’entraînement '+name:'Créer une salle '+name;
 return practice?'Create '+mode+' practice room':'Create '+mode+' room';
}

/** Practice results in the same row shape the server returns for online rooms. */
export function practiceResults(match,scores,counts){
 return Object.keys(match.roles).filter(id=>scores[id]).map(id=>{const s=scores[id];return {
  id,role:match.roles[id].role,votes:counts[id]||0,points:s.total||0,base:s.base||0,bonus:s.bonus||0,
  mission:s.mission||0,signalBonus:s.signalBonus||0,allyTarget:match.allies?.[id],objective:match.roles[id]?.objective};});
}
