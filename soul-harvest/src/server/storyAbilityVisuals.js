// Explicit cosmetic projections. No damage, targets, closures, account data or RNG state.
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o&&(typeof o[k]==='boolean'||typeof o[k]==='string'&&o[k].length<=64||Number.isFinite(o[k])||o[k]===null)).map(k=>[k,o[k]]));
const trail=o=>(Array.isArray(o)?o:[]).slice(-8).filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>p.slice(0,2));
export function legendaryView(id,e){
 const state=pick(e.state,['elapsed','x','y','radius','pulseAt','x0','x1','y0','y1','dir','spent','collapseAt']);
 for(const key of ['contacts','columns','phases','bolts'])if(Array.isArray(e.state[key]))state[key]=e.state[key].slice(0,32).map(p=>({...pick(p,['x','y','t','start','end','spent','pulseAt','height','radius','kind','valid','launched']),...(key==='bolts'?{trail:trail(p.trail)}:{})}));
 return {id,state,finished:e.finished??null};
}
export function missileView(o){
 if(!Number.isFinite(o.wx)||!Number.isFinite(o.y)||!Number.isFinite(o.r)||o.delay>0)return null;
 return {...pick(o,['wx','y','vx','vy','r','t','life','txt','col','kind','element','visualKind']),trail:trail(o.trail)};
}
export function summonView(s,army){
 const form=army.soulFormProfile();
 return {...pick(s,['id','index','role','x','y','h','dir','vx','phase','age','anim','ground','wind','evolutionFlash']),tier:army.soulEvolution(s.id).tier,form:pick(form,['id','trim']),trail:trail(s.trail),strike:s.strike?pick(s.strike,['x','y','life','ranged']):null,burst:s.burst?pick(s.burst,['x','y','life','max','radius','tier']):null};
}
export function artView(o){
 if(!o.visual)return null;
 return {...pick(o.visual,['kind','x','y','dir','R','col','a0','a1','w','len','flat','x0','y0','x1','y1']),t:o.t,ms:o.visual.ms};
}
