export const TIMER_FIELDS=[
 {id:'role',label:'Secret role',min:10,max:30,default:10},
 {id:'clue',label:'Each clue round',min:30,max:120,default:60},
 {id:'review',label:'Each clue review',min:15,max:45,default:20},
 {id:'discussion',label:'Discussion',min:45,max:180,default:90},
 {id:'vote',label:'Voting',min:15,max:90,default:30},
 {id:'guess',label:'Final guess',min:15,max:60,default:30}
];
export const defaultTimers=()=>Object.fromEntries(TIMER_FIELDS.map(f=>[f.id,f.default]));
export function timerValues(raw){return {...defaultTimers(),...Object.fromEntries(TIMER_FIELDS.filter(f=>Number.isInteger(raw?.[f.id])&&raw[f.id]>=f.min&&raw[f.id]<=f.max).map(f=>[f.id,raw[f.id]]))}}
export function validTimers(values){return TIMER_FIELDS.every(f=>values[f.id]!==''&&values[f.id]!=null&&Number.isInteger(Number(values[f.id]))&&Number(values[f.id])>=f.min&&Number(values[f.id])<=f.max)}
export function hostMembers(state){return (state?.players||[]).filter(p=>p.id!==state.me&&!p.departed)}
export function mayRemove(state,p){return !!state?.host&&!!p&&!p.departed&&p.id!==state.me&&(p.spectator||['lobby','reveal'].includes(state.phase))}
export function removedByHost(message){return message==='Removed by host'}
