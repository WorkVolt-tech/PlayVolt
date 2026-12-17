import {PERSONALITIES,type Personality} from './lifestyleMood';
import {validAthleteBalances,type AthleteBalances} from './athleteEconomy';
export const AI_SPENDING_INTERVAL=3;
export const AI_RESERVE_PERCENT:Record<Personality,number>={ambitious:35,humble:60,flashy:20,'family-oriented':45,workaholic:30,materialistic:25};
export type SpendingCandidate={id:string;kind:'vehicle'|'property'|'equipment';price:number;score:number};
export type SpendingDecision={kind:'save'}|{kind:'exchange';credits:number;costCents:number}|{kind:'vehicle'|'property'|'equipment';id:string;price:number};
export function aiSpendingDecision(p:Personality,b:AthleteBalances,rate:number,candidates:readonly SpendingCandidate[],matches:number):SpendingDecision{
 if(!PERSONALITIES.includes(p)||!validAthleteBalances(b)||!Number.isInteger(rate)||rate<1||rate>1000000||!Number.isSafeInteger(matches)||matches<0||candidates.some(c=>!c.id||!['vehicle','property','equipment'].includes(c.kind)||!Number.isSafeInteger(c.price)||c.price<=0||!Number.isSafeInteger(c.score)||c.score<=0))throw Error('INVALID_AI_SPENDING');
 if(!matches||matches%AI_SPENDING_INTERVAL!==0)return {kind:'save'};
 const spendable=b.moneyCents-Math.ceil(b.moneyCents*AI_RESERVE_PERCENT[p]/100);
 const order=p==='flashy'||p==='materialistic'?['vehicle','property','equipment']:p==='family-oriented'||p==='humble'?['property','vehicle','equipment']:['equipment','property','vehicle'];
 for(const kind of order){
  const list=candidates.filter(c=>c.kind===kind).sort((a,b)=>b.score-a.score||a.price-b.price||a.id.localeCompare(b.id));
  const item=list.find(c=>c.price<=(kind==='equipment'?b.credits:spendable));
  if(item)return {kind:item.kind,id:item.id,price:item.price};
  if(kind==='equipment'&&list.length){
   const amount=Math.min(1000000,Math.floor(spendable/rate),Math.max(0,Math.min(...list.map(c=>c.price))-b.credits));
   if(amount>0&&b.credits+amount>=Math.min(...list.map(c=>c.price)))return {kind:'exchange',credits:amount,costCents:amount*rate};
  }
 }
 return {kind:'save'};
}
