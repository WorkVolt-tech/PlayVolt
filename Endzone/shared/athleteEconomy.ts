// Endzone virtual career economy. Money uses integer cents; credits use whole units.
// No exchange rate or prices are approved by this module.
export type AthleteBalances={moneyCents:number;credits:number};
export function validAthleteBalances(v:unknown):v is AthleteBalances{
 if(!v||typeof v!=='object')return false;
 const b=v as AthleteBalances;
 return Number.isSafeInteger(b.moneyCents)&&b.moneyCents>=0&&Number.isSafeInteger(b.credits)&&b.credits>=0;
}
export function economyDelta(kind:'exchange'|'equipment'|'skill_points'|'lifestyle',balance:AthleteBalances,moneyDeltaCents:number,creditsDelta:number):AthleteBalances{
 if(!validAthleteBalances(balance)||!Number.isSafeInteger(moneyDeltaCents)||!Number.isSafeInteger(creditsDelta))throw Error('INVALID_BALANCE');
 if(!(kind==='exchange'&&moneyDeltaCents<0&&creditsDelta>0||['equipment','skill_points'].includes(kind)&&moneyDeltaCents===0&&creditsDelta<0||kind==='lifestyle'&&moneyDeltaCents<0&&creditsDelta===0))throw Error('INVALID_CURRENCY');
 const result={moneyCents:balance.moneyCents+moneyDeltaCents,credits:balance.credits+creditsDelta};
 if(!validAthleteBalances(result))throw Error('INSUFFICIENT_BALANCE_OR_LIMIT');
 return result;
}

export const DEFAULT_CENTS_PER_CREDIT=1000;
export function exchangeCost(credits:number,rate:number){
 if(!Number.isSafeInteger(credits)||credits<1||credits>1000000||!Number.isSafeInteger(rate)||rate<1||rate>1000000)throw Error('INVALID_EXCHANGE');
 return credits*rate;
}

// Initial catalog conversion is fixed independently of later exchange rate tuning.
export function initialEquipmentCreditPrice(priceCents:number){
 if(!Number.isSafeInteger(priceCents)||priceCents<=0)throw Error('INVALID_EQUIPMENT_PRICE');
 return Math.ceil(priceCents/DEFAULT_CENTS_PER_CREDIT);
}
