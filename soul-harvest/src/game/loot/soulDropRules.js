// Soul quantity is independent of equipment drop odds. Total LUK includes gear and passives.
export const SOUL_DROP_RATES=Object.freeze({
 regular:Object.freeze({primary:[.40,.90],secondary:[.30,.75]}),
 elite:Object.freeze({primary:[.75,1],secondary:[.60,.85]}),
 towerRegular:Object.freeze({primary:[.50,.95],secondary:[.40,.80]}),
 towerElite:Object.freeze({primary:[.85,1],secondary:[.70,.95]})
});
export function soulDropChance({luck=5,elite=false,tower=false,secondary=false}={}){
 const p=Math.max(0,Math.min(1,((Number.isFinite(luck)?luck:5)-5)/245));
 const row=SOUL_DROP_RATES[tower?(elite?'towerElite':'towerRegular'):(elite?'elite':'regular')];
 const [base,cap]=row[secondary?'secondary':'primary'];
 return base+(cap-base)*p;
}
