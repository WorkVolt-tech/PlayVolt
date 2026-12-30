/** Step 114: what a settled match earned, for the coach who played it (endzone_match_rewards). */
export type RewardPlayer={name:string;position:string;plays:number;xp:number};
export type MatchRewards={status:'settled';kind:'cpu'|'coach';opponent:string;score:{you:number;them:number};noContest:boolean;coachXp:number;franchiseXp:number;cashCents?:number;players:RewardPlayer[]}|{status:'pending'|'aborted'};
type Lang='en'|'fr';

export function validRewards(v:unknown):MatchRewards|null{
 if(!v||typeof v!=='object')return null;const o=v as Record<string,unknown>;
 if(o.status==='pending'||o.status==='aborted')return {status:o.status};
 if(o.status!=='settled')return null;
 const s=o.score as {you?:unknown;them?:unknown}|undefined,num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:0;
 const players=(Array.isArray(o.players)?o.players:[]).filter((p):p is RewardPlayer=>!!p&&typeof p==='object'&&typeof (p as RewardPlayer).name==='string'&&typeof (p as RewardPlayer).xp==='number')
  .map(p=>({name:p.name,position:String(p.position??''),plays:num(p.plays),xp:num(p.xp)}));
 return {status:'settled',kind:o.kind==='cpu'?'cpu':'coach',opponent:String(o.opponent??''),score:{you:num(s?.you),them:num(s?.them)},noContest:o.noContest===true,coachXp:num(o.coachXp),franchiseXp:num(o.franchiseXp),cashCents:num(o.cashCents),players};
}

/** "Coach +240 XP · Franchise +210 XP · 32 players +4,750 XP". */
export function rewardsLine(r:Extract<MatchRewards,{status:'settled'}>,lang:Lang):string{
 const fr=lang==='fr',n=(x:number)=>x.toLocaleString(fr?'fr-CA':'en-CA'),earned=r.players.filter(p=>p.xp>0);
 const parts=[(fr?'Entraîneur +':'Coach +')+n(r.coachXp)+' XP',(fr?'Franchise +':'Franchise +')+n(r.franchiseXp)+' XP'];
 parts.push(earned.length+(fr?' joueurs +':' players +')+n(earned.reduce((a,p)=>a+p.xp,0))+' XP');
 return parts.join(' · ');
}

/** Step 138: "+$140,000 for your team" — match pay, or ticket income of a home league game; null when none was paid. */
export function cashLine(r:Extract<MatchRewards,{status:'settled'}>,lang:Lang):string|null{
 if(!r.cashCents||r.cashCents<=0)return null;const fr=lang==='fr';
 return '+'+new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol',maximumFractionDigits:0}).format(r.cashCents/100)+(fr?' pour votre équipe':' for your team');
}

export function resultLine(r:Extract<MatchRewards,{status:'settled'}>,lang:Lang):string{
 const fr=lang==='fr',score=r.score.you+'–'+r.score.them+(fr?' contre ':' vs ')+r.opponent;
 if(r.noContest)return (fr?'Sans résultat officiel · ':'No contest · ')+score;
 return (r.score.you>r.score.them?(fr?'Victoire ':'Won '):r.score.you<r.score.them?(fr?'Défaite ':'Lost '):(fr?'Égalité ':'Tied '))+score;
}
