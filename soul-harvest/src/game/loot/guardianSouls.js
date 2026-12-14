// Item-bound Tower guardian souls. Not ordinary collectible active skills.
export const GUARDIAN_SOULS=Object.freeze({
 archivist:{name:"Archivist's Forbidden Archive",base:'skull',col:'#bcb0ff',desc:'Spectral seals strike nearby foes, then detonate after a short delay.'},
 mirrorknight:{name:"Mirror Knight's Reflection",base:'shadow',col:'#d7efff',desc:'A mirrored strike repeats after a delay and grants a brief protective phase.'},
 sovereign:{name:"Hollow Sovereign's Eclipse",base:'void',col:'#be80ff',desc:'Draws nearby enemies into a void ring, then unleashes a second collapse.'},
 clockwork:{name:"Clockwork Guardian's Overload",base:'lightning',col:'#ffcf66',desc:'A powerful chain of electricity jumps between up to four targets.'},
 frostwraith:{name:"Frost Wraith's Eternal Winter",base:'ice',col:'#a5ebff',desc:'Freezes nearby foes before a delayed shattering burst.'}
});
export const guardianSoul=id=>Object.hasOwn(GUARDIAN_SOULS,id||'')?GUARDIAN_SOULS[id]:null;
export const guardianMarbleId=id=>'tower_guardian_'+id;
export const guardianFromMarble=id=>typeof id==='string'&&id.startsWith('tower_guardian_')&&guardianSoul(id.slice(15))?id.slice(15):null;

// The rolled base rate belongs to the marble, not to its wearer.
// Older guardian marbles retain their original 8% rate.
export const guardianBaseChance=value=>Number.isInteger(value)&&value>=8&&value<=12?value:8;
export const guardianRollChance=(random=Math.random)=>8+Math.min(4,Math.max(0,Math.floor(random()*5)));
// Personal effective LUK contributes up to three percentage points, capped at 250.
export function guardianActivationChance(base,luck=5){
 const luk=Number.isFinite(luck)?Math.max(5,Math.min(250,luck)):5;
 return (guardianBaseChance(base)+3*(luk-5)/245)/100;
}
