import type {Position} from './athleteProgress';
export const AI_FIRST_NAMES=["Adrian","Malik","Gabriel","Darius","Mateo","Noah","Elias","Jalen","Luca","Isaiah","Andre","Kai","Samuel","Rafael","Jordan","Micah","Theo","Amir","Marcus","Owen","Julian","Ezra","Nicolas","Caleb","Leon","Daniel","Kofi","Xavier","Emmanuel","Sebastian","Jamal","Hugo"] as const;
export const AI_LAST_NAMES=["Bennett","Okafor","Morales","Chen","Baptiste","Reed","Diallo","Silva","Nguyen","Brooks","Haddad","Carter","Dubois","Patel","Rivera","Mensah","Walker","Kim","Santos","Wilson","Laurent","Garcia","Adeyemi","Morgan","Rossi","Pierre","Anderson","Ali","Flores","Johnson","Mendes","Thomas","Nakamura","Davis","Clarke","Joseph","Park","Martin","Gomez","Harris","N'Dour","Lopez","Lavoie","James","Ahmed","Foster","Costa","Brown","Sato","Wright","Desir","Robinson","Singh","Williams","Hernandez","Baker","Diaz","Scott","Lewis","King","Tremblay","Miller","Castillo","Taylor"] as const;
export const AI_SKIN_TONES=["#f1c9a5","#e1ab82","#c98c60","#ad704a","#855234","#593725"] as const;
// Name and complexion are independent fictional cosmetic choices.
export function aiIdentity(slot:number,seed=0){
 if(!Number.isInteger(slot)||slot<1||slot>53||!Number.isSafeInteger(seed)||seed<0||seed>65535)throw Error('INVALID_AI_IDENTITY');
 return {name:AI_FIRST_NAMES[(seed+slot*11)%AI_FIRST_NAMES.length]+' '+AI_LAST_NAMES[(seed+slot*17)%AI_LAST_NAMES.length],skinTone:AI_SKIN_TONES[(Math.floor(seed/256)+slot*5)%AI_SKIN_TONES.length]};
}
export function aiMarketSalary(position:Position,rating:number,matches:number){
 if(!Number.isInteger(rating)||rating<1||rating>100||!Number.isSafeInteger(matches)||matches<0)throw Error('INVALID_AI_VALUATION');
 const base=3000000+Math.max(0,rating-40)**2*10000+Math.min(matches,100)*250000;
 return Math.floor(base*(position==='QB'?120:position==='K'||position==='P'?85:100)/100);
}
