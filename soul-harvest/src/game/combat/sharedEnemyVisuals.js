// Bounded render-only state shared by the original enemy renderer and replicas.
const n=(v,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):min;
export function enemyVisualState(e){
 const ring=e.ring&&Number.isFinite(e.ring.life)&&e.ring.life>0?{max:n(e.ring.max,1,2000),life:n(e.ring.life,0,260),col:typeof e.ring.col==='string'?e.ring.col.slice(0,40):'#ffaa55'}:null;
 return {form:Number.isInteger(e.form)?n(e.form,0,2):null,w:Number.isFinite(e.w)?n(e.w,8,260):null,h:Number.isFinite(e.h)?n(e.h,8,260):null,lastPose:typeof e.lastPose==='string'?e.lastPose.slice(0,32):null,lairTurn:Number.isInteger(e.lairTurn)?n(e.lairTurn,0,100000):null,vx:n(e.vx||0,-40,40),vy:n(e.vy||0,-40,40),mound:n(e.mound,0,1),rise:n(e.rise,0,450),frozen:n(e.frozen,0,30000),broken:n(e.broken,0,30000),ring,
 marks:Array.isArray(e.marks)?e.marks.slice(0,12).filter(m=>m&&Number.isFinite(m.x)&&Number.isFinite(m.y)).map(m=>({x:n(m.x,-1000,100000),y:n(m.y,-1000,10000)})):null};
}
export function applyEnemyVisualState(e,raw,age=0){
 const p=enemyVisualState(raw||{}),t=n(age,0,500);
 if(p.form!==null)e.form=p.form;if(p.w!==null)e.w=p.w;if(p.h!==null)e.h=p.h;if(p.lastPose!==null)e.lastPose=p.lastPose;if(p.lairTurn!==null)e.lairTurn=p.lairTurn;
 e.vx=p.vx;e.vy=p.vy;e.mound=p.mound;e.marks=p.marks?.length?p.marks:null;
 for(const key of ['rise','frozen','broken'])e[key]=Math.max(0,p[key]-t);
 e.ring=p.ring&&p.ring.life>t?{...p.ring,life:p.ring.life-t}:null;
}
export function enemyAttackIdentity(e){
 const a=e.atk?.original||e.atk;if(!a)return null;
 if(a===e.type.signature)return 'signature';
 const key=Object.keys(e.type.attacks||{}).find(k=>e.type.attacks[k]===a);
 return key?'base:'+key:typeof a.attackId==='string'?a.attackId:null;
}
export function resolveEnemyAttackIdentity(type,id,adaptive={}){
 if(typeof id!=='string')return null;
 if(id==='signature')return type.signature||null;
 if(id.startsWith('base:')){const k=id.slice(5);return Object.hasOwn(type.attacks||{},k)?type.attacks[k]:null;}
 if(Object.hasOwn(adaptive,id))return adaptive[id];
 return (type.sharedChallengeAttacks||[]).find(a=>a.attackId===id)||null;
}
