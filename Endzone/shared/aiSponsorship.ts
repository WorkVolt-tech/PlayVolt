import {aiEquipmentLevel,canEquip,gearById,MANUFACTURERS,type ManufacturerId} from './equipment';
import {positions,type Position} from './athleteProgress';
// Pure offer policy. Funding, identity, match counts and contract persistence must
// be enforced by the trusted backend; never accept client-supplied eligibility.
export type AiSponsorProgram={brand:ManufacturerId;minLevel:number;minMatches:number;days:number;cashCents:number;giftIds:readonly string[];remainingCents:number};
export type AiSponsorProfile={position:Position;rating:number;matches:number;activeUntil:number|null;previousBrands:readonly ManufacturerId[]};
export function aiSponsorOffers(p:AiSponsorProfile,programs:readonly AiSponsorProgram[],now:number){
 if(!positions.includes(p.position)||!Number.isInteger(p.rating)||p.rating<1||p.rating>100||!Number.isSafeInteger(p.matches)||p.matches<0||!Number.isFinite(now)||p.activeUntil!==null&&!Number.isFinite(p.activeUntil))throw Error('INVALID_AI_SPONSOR_PROFILE');
 if(new Set(programs.map(s=>s.brand)).size!==programs.length)throw Error('DUPLICATE_SPONSOR_PROGRAM');
 const level=aiEquipmentLevel(p.rating),active=p.activeUntil!==null&&p.activeUntil>now;
 return programs.map(s=>{
  if(!MANUFACTURERS.some(m=>m.id===s.brand)||!Number.isInteger(s.minLevel)||s.minLevel<1||s.minLevel>100||!Number.isSafeInteger(s.minMatches)||s.minMatches<0||!Number.isInteger(s.days)||s.days<1||s.days>365||!Number.isSafeInteger(s.cashCents)||s.cashCents<=0||!Number.isSafeInteger(s.remainingCents)||s.remainingCents<0)throw Error('INVALID_SPONSOR_PROGRAM');
  const compatible=s.giftIds.map(gearById).filter(g=>g!==undefined&&g.manufacturer===s.brand&&canEquip(g,p.position,level)).sort((a,b)=>b!.priceCents-a!.priceCents||a!.id.localeCompare(b!.id));
  const gift=compatible.find(g=>g!.priceCents<=s.remainingCents-s.cashCents);
  const eligible=!active&&level>=s.minLevel&&p.matches>=s.minMatches&&s.remainingCents>=s.cashCents;
  return {brand:s.brand,days:s.days,cashCents:s.cashCents,giftId:gift?.id??null,giftValueCents:gift?.priceCents??0,eligible,renewal:p.previousBrands.includes(s.brand)};
 });
}
