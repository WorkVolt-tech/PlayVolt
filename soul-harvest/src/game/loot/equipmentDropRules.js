// Shared equipment quantity curve. Luck 5 = base odds, total Luck 250 = hard cap.
export const EQUIPMENT_DROP_CAP_LUCK=250;
export const EQUIPMENT_DROP_RATES=Object.freeze({
 regular:Object.freeze([.035,.10]),elite:Object.freeze([.45,.75]),
 towerRegular:Object.freeze([.12,.50]),towerElite:Object.freeze([.65,.75])
});
export function equipmentDropChance({elite=false,tower=false,boss=false,luck=1}={}){
 if(boss)return tower?1:0; // Campaign boss signatures handled by progression.
 const [base,cap]=EQUIPMENT_DROP_RATES[tower?(elite?'towerElite':'towerRegular'):(elite?'elite':'regular')];
 const progress=Math.max(0,Math.min(1,((Number.isFinite(luck)?luck:1)-1)/((EQUIPMENT_DROP_CAP_LUCK-5)*.03)));
 return Math.min(cap,base+(cap-base)*progress);
}
