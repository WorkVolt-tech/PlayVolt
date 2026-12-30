export const LAIR_TIME_ZONE='America/Toronto';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:LAIR_TIME_ZONE,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
export function lairDay(now=Date.now()){
 const p=Object.fromEntries(fmt.formatToParts(now).map(v=>[v.type,v.value]));
 return Math.floor(Date.UTC(+p.year,+p.month-1,+p.day)/86400000);
}
export const lairBossIndex=day=>((day+3)%7+7)%7;
