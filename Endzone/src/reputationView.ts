import {REPUTATION_STYLES,type ReputationStyle} from '../shared/coachReputation';
export type MyReputation={style:ReputationStyle;matches:number;support:number;strict:number;friction:number;winning:number;askPct:number};
export function validMyReputation(x:unknown):x is MyReputation{
 const r=x as MyReputation;
 return !!r&&typeof r==='object'&&REPUTATION_STYLES.includes(r.style)&&Number.isSafeInteger(r.matches)&&r.matches>=0
  &&[r.support,r.strict,r.friction,r.winning].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)&&Number.isInteger(r.askPct)&&r.askPct>=-20&&r.askPct<=20;
}
/** What the style means and what moves it, for the coach. */
export function reputationAdvice(r:MyReputation,lang:'en'|'fr'){
 const fr=lang==='fr';
 if(r.style==='unknown')return fr?`Encore ${5-Math.min(5,r.matches)} match(s) avant que votre réputation se forme.`:`${5-Math.min(5,r.matches)} more match(es) before your reputation forms.`;
 if(r.style==='toxic')return fr?'Trop de joueurs résistent à vos interventions. Calmer et encourager plutôt que réprimander fera baisser la friction.':'Too many players push back against your interventions. Calming and encouraging instead of reprimanding will bring friction down.';
 if(r.askPct<0)return fr?`Les agents libres IA et les renouvellements vous demandent ${-r.askPct} % de moins.`:`AI free agents and renewals ask you ${-r.askPct}% less.`;
 return fr?'Aucun effet sur les demandes salariales pour l’instant. Gagner en soutenant vos joueurs mène à une réputation inspirante.':'No effect on salary asks for now. Winning while supporting your players leads to an inspirational reputation.';
}
