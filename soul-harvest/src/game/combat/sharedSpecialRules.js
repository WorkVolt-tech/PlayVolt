// Shared daily lair and weekly curse encounters. Original solo wave counts and
// elite placement preserved; room/stage keys prevent duplicate wave creation.
const SWAPS={morph:['skeleton','ghost','bat'],beast:['blood_knight','gargoyle','skeleton'],speed:['bat','skeleton','gargoyle'],summon:['skeleton','necromancer','ghost'],magic:['necromancer','ghost','gargoyle'],ranged:['necromancer','blood_knight','gargoyle'],physical:['blood_knight','skeleton','blood_knight']};
const FOES=['skeleton','blood_knight','necromancer','ghost','gargoyle','bat'];
export const specialMap=id=>typeof id==='string'&&(id.startsWith('lair_chamber_')||id.startsWith('curse_'));
export function specialSlot(key){const m=/^boss_special_p([0-9]{1,7})_s([1-5])_([0-6])$/.exec(key||'');return m?{period:Number(m[1]),stage:Number(m[2]),index:Number(m[3])}:null;}
export const specialLast=map=>map.startsWith('lair_chamber_')?4:5;
export function specialPlan(map,period,stage,{x=1100,width=2300,ground=580,boss,level=23}={}){
 if(!specialMap(map)||!Number.isInteger(period)||period<0||!Number.isInteger(stage)||stage<1||stage>specialLast(map))return [];
 const lair=map.startsWith('lair_chamber_'),last=stage===specialLast(map),id=lair?map.slice(13):boss;
 if(!Object.hasOwn(SWAPS,id))return [];
 const n=last?1:lair?[4,6,7][stage-1]:3+stage;
 const anchor=Math.max(90,Math.min(width-90,Number.isFinite(x)?x:1100));
 return Array.from({length:n},(_,i)=>({key:'boss_special_p'+period+'_s'+stage+'_'+i,period,stage,index:i,boss:last,elite:!last&&(lair?(stage===2&&i===5||stage===3&&(i===0||i===4)):i>=n-Math.ceil(stage/2)),type:last?id:lair?SWAPS[id][i%3]:FOES[((period*31+stage*17+i*13)>>>0)%FOES.length],x:last?Math.max(90,Math.min(width-90,anchor<(lair?900:1150)?(lair?1250:1600):(lair?550:650))):Math.max(90,Math.min(width-90,anchor+(i%2?1:-1)*((lair?220:230)+Math.floor(i/2)*(lair?85:100)))),anchor,ground,level,lair}));
}
export function specialRoster(rows,period){let stage=0;for(const r of rows||[]){const s=specialSlot(r.key);if(s?.period===period)stage=Math.max(stage,s.stage);}const current=(rows||[]).filter(r=>{const s=specialSlot(r.key);return s?.period===period&&s.stage===stage;});return {stage,current,anchor:current.find(r=>Number.isFinite(r.pose?.specialAnchor))?.pose.specialAnchor};}
