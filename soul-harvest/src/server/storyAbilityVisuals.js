// Explicit cosmetic projections. No damage, targets, closures, account data or RNG state.
// Weak identity does not retain expired simulation objects. IDs are cosmetic only.
const ids=new WeakMap();let nextVisualId=0;
export function visualIdentity(o){if(!ids.has(o))ids.set(o,++nextVisualId);return ids.get(o);}
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o&&(typeof o[k]==='boolean'||typeof o[k]==='string'&&o[k].length<=64||Number.isFinite(o[k])||o[k]===null)).map(k=>[k,o[k]]));
const trail=o=>(Array.isArray(o)?o:[]).slice(-8).filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>p.slice(0,2));
export function legendaryView(id,e){
 const state=pick(e.state,['elapsed','x','y','radius','pulseAt','x0','x1','y0','y1','dir','spent','collapseAt']);
 for(const key of ['contacts','columns','phases','bolts'])if(Array.isArray(e.state[key]))state[key]=e.state[key].slice(0,32).map(p=>({...pick(p,['x','y','t','start','end','spent','pulseAt','height','radius','kind','valid','launched']),...(key==='bolts'?{trail:trail(p.trail)}:{})}));
 return {visualId:visualIdentity(e),id,state,finished:e.finished??null};
}
export function missileView(o){
 if(!Number.isFinite(o.wx)||!Number.isFinite(o.y)||!Number.isFinite(o.r)||o.delay>0)return null;
 return {visualId:visualIdentity(o),...pick(o,['wx','y','vx','vy','r','t','life','txt','col','kind','element','visualKind']),trail:trail(o.trail),...(soulEffectView(o)||{})};
}
export function summonView(s,army){
 const form=army.soulFormProfile();
 return {visualId:visualIdentity(s),...pick(s,['id','index','role','x','y','h','dir','vx','phase','age','anim','ground','wind','windMax','gliding','climb','evolutionFlash','hp','maxHp','hurtT','blockT']),tier:army.soulEvolution(s.id).tier,form:pick(form,['id','trim']),trail:trail(s.trail),strike:s.strike?pick(s.strike,['x','y','life','max','ranged']):null,burst:s.burst?pick(s.burst,['x','y','life','max','radius','tier']):null};
}
export function artView(o){
 if(!o.visual)return null;
 return {visualId:visualIdentity(o),...pick(o.visual,['kind','x','y','dir','R','col','a0','a1','w','len','flat','x0','y0','x1','y1']),t:o.t,ms:o.visual.ms};
}

// Capture only the explicitly authored cosmetic descriptor and primitive drawing fields.
function visualData(value,depth=0){
 if(value===null||typeof value==='boolean'||Number.isFinite(value))return value;
 if(typeof value==='string')return value.slice(0,64);
 if(depth>=5)return null;
 if(Array.isArray(value))return value.slice(0,32).map(v=>visualData(v,depth+1));
 if(value&&Object.getPrototypeOf(value)===Object.prototype)return Object.fromEntries(Object.entries(value).slice(0,24).map(([k,v])=>[k,visualData(v,depth+1)]));
 return null;
}
export function soulEffectView(o){
 if(typeof o.visualKind!=='string'||typeof o.visualData!=='function'||o.t<0||o.delay>0)return null;
 const row={visualId:visualIdentity(o),...pick(o,['visualKind','t','x','y','wx','vx','vy','dir','r','seed','bit','flee','delay','ex','ey','life','element','txt','visualForm'])};
 for(const k of ['trail','puffs','pts','from','shards'])if(Array.isArray(o[k]))row[k]=visualData(o[k]);
 row.data=visualData(o.visualData());
 if(row.visualKind==='lightning1')row.end=row.data?.end;
 return row;
}

// Timed class buffs carry only the fields the shared draw functions consume.
export function classBuffViews(fx,asc){
 const rows=[];for(const [key,o,fields] of [['ward',fx.ward,['hp','max','t']],['deadeye',fx.deadeye,['n','t']],['spirits',fx.spirits,['n','t','life']],['eternal',asc.eternal,['t']],['thralls',asc.thralls,['n','t','ang']]])if(o&&Number.isFinite(o.t)&&(key==='spirits'?o.t<o.life:o.t>0))rows.push({visualId:visualIdentity(o),key,...pick(o,fields)});
 return rows;
}
