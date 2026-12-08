import {t,getLanguage} from './i18n.js';
import React from 'react';
import {SPECIAL_ROLE_LABELS} from './roundLabels.js';
import {OBJECTIVES} from './data.js';
const roleNames={crewmate:'Crewmate',imposter:'Imposter',confused:'Confused',detective:'Detective',accomplice:'Accomplice'};
export function PrivateBriefing({own,phase,objective,bonusEnabled=false}){
 if(!own||phase==='lobby'||phase==='reveal')return null;
 const m=OBJECTIVES.find(x=>x.text===(typeof objective==='string'?objective:objective?.text));
 return <section className={'panel private-briefing '+(own.role==='imposter'?'briefing-imposter':'')}><div className="briefing-role"><small>{t("YOUR PRIVATE ROLE")}</small><strong>{t(SPECIAL_ROLE_LABELS[own.specialRole]||roleNames[own.role]||'Player')}</strong></div>{objective&&<details open={phase==='role'?true:undefined}><summary>🎯 {bonusEnabled&&m?t('Secret mission · +1 point'):t('Secret objective')}</summary><p>{m?m.icon+' '+t(m.title)+' — ':''}{t(typeof objective==='string'?objective:objective.text)}</p><small>{t("Keep this private.")} {bonusEnabled&&m?t('Verified when the match ends.'):t('Legacy objective.')}</small></details>}</section>
}
export function MissionResults({players,results}){
 const entries=results.filter(r=>OBJECTIVES.some(m=>m.text===(typeof r.objective==='string'?r.objective:r.objective?.text)));
 if(!entries.length)return null;
 return <section className="panel mission-results"><h3>{t("🎯 Secret missions revealed")}</h3>{entries.map(r=>{const m=OBJECTIVES.find(m=>m.text===(typeof r.objective==='string'?r.objective:r.objective?.text));return <div key={r.id} className="mission-result"><div><strong>{players.find(p=>p.id===r.id)?.name||t('Player')} · {t(m.title)}</strong><small>{t(m.text)}</small></div><span className={r.mission?'mission-done':'mission-missed'}>{r.mission?'✓ +1':t('Not completed')}</span></div>})}</section>
}
