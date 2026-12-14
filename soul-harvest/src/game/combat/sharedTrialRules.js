// The existing encounter RPC treats boss_ keys as non-respawning slots. Reserve
// a distinct namespace for Trial waves, so each kill is a unique server receipt.
// No schema change or per-client random spawning is required.
export const TRIAL_TYPES=Object.freeze(['skeleton','bat','ghost','blood_knight','necromancer','gargoyle']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function trialKey(wave,index){return 'boss_trial_w'+wave+'_'+index;}
export function trialSlot(key){const m=/^boss_trial_w([1-9]\d{0,5})_(0|[1-9]\d{0,5})$/.exec(key||'');if(!m)return null;const wave=Number(m[1]),index=Number(m[2]);return wave<=512&&index<2+wave+(wave%5===0?1:0)?{wave,index}:null;}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
export function trialPlan(party,wave,{x=1200,view=960,width=2400,floor=350}={}){
 if(!Number.isSafeInteger(wave)||wave<1||wave>512)return [];
 const count=2+wave,pool=Math.min(TRIAL_TYPES.length,1+Math.floor(wave/2)),anchor=clamp(Number.isFinite(x)?x:1200,0,width),v=clamp(Number.isFinite(view)?view:960,300,1500);
 const descriptor=i=>{
  const boss=i===count,seed=hash(String(party)+':'+wave+':'+i);
  return {key:trialKey(wave,i),wave,index:i,type:boss?'warden':TRIAL_TYPES[seed%pool],x:boss?clamp(anchor+v*.5,40,width-60):clamp(anchor+(seed&256?1:-1)*(v/2+80),40,width-40),floor,delay:boss?(count+1)*450:i*450,anchor,view:v};
 };
 return Array.from({length:count+(wave%5===0?1:0)},(_,i)=>descriptor(i));
}
export function trialRoster(rows){
 let wave=0;for(const r of rows||[]){const s=trialSlot(r.key);if(s)wave=Math.max(wave,s.wave);}
 const current=(rows||[]).filter(r=>trialSlot(r.key)?.wave===wave&&wave>0);
 const meta=current.find(r=>Number.isFinite(r.pose?.trialAnchor)&&Number.isFinite(r.pose?.trialView))?.pose;
 return {wave,current,anchor:meta?.trialAnchor,view:meta?.trialView};
}
