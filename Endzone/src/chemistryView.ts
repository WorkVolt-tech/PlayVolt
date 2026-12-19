import {chemistryBonus} from '../shared/chemistry';
export type MyChemistry={chemistry:number;matches:number;coreSize:number;bonus:number};
export function validMyChemistry(x:unknown):x is MyChemistry{
 const c=x as MyChemistry;
 return !!c&&typeof c==='object'&&Number.isInteger(c.chemistry)&&c.chemistry>=0&&c.chemistry<=100&&Number.isSafeInteger(c.matches)&&c.matches>=0
  &&Number.isInteger(c.coreSize)&&c.coreSize>=0&&c.coreSize<=53&&c.bonus===chemistryBonus(c.chemistry);
}
export function chemistryAdvice(c:MyChemistry,lang:'en'|'fr'){
 const fr=lang==='fr';
 if(c.matches===0)return fr?'La chimie se forme quand le même groupe joue ensemble match après match.':'Chemistry forms when the same group plays together match after match.';
 if(c.chemistry<50)return fr?'Trop de rotation : gardez un noyau stable de partants et écartez les fauteurs de troubles.':'Too much rotation: keep a settled core of starters and limit disruptive players.';
 return fr?'Un noyau stable et des leaders naturels maintiennent la chimie. Les victoires aident aussi.':'A settled core and natural leaders keep chemistry up. Wins help too.';
}
