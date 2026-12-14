// Display-only prediction: never send coordinates or predict HP/damage.
// Bound extrapolation and correction, and reset on map change or reconnection.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,k)=>a+(b-a)*k;
export const STORY_ACTIONS=Object.freeze(['left','right','up','down','jump','dash','attack','hpPotion','mpPotion','skill1','skill2']);
export function createStoryInput(send){
 const sources=new Map();let enabled=false,seq=-1;
 const held=()=>Object.fromEntries(STORY_ACTIONS.map(k=>[k,[...sources.values()].includes(k)]));
 const flush=()=>enabled&&send({type:'input',seq:++seq,held:held()});
 return {enable(ack=-1){sources.clear();seq=Math.max(seq,Number.isSafeInteger(ack)?ack:-1);enabled=true;flush();},disable(){sources.clear();if(enabled)flush();enabled=false;},press(id,k){if(!enabled||!STORY_ACTIONS.includes(k)||sources.has(id))return false;sources.set(id,k);return flush();},release(id){if(sources.delete(id))return flush();return false;},clear(){sources.clear();flush();},flush,held};
}

// Interpolate cosmetic clocks and positions only for the very same confirmed effect.
// Never pair effects by array index or soul type: several copies can coexist.
const FX_CLOCKS=['x','y','wx','vx','vy','t','elapsed','age','anim','flee','ex','ey','x0','y0','x1','y1','tx','ty','life','evolutionFlash','ang','hold','charge','storm','cooldown','techCD','ultCD'];
function mixVisualFields(p,r,k,depth=0){
 const v={...(k<.5?p:r)};
 for(const key of FX_CLOCKS)if(Number.isFinite(p[key])&&Number.isFinite(r[key]))v[key]=lerp(p[key],r[key],k);
 if(depth<2)for(const key of ['data','state','strike','burst','momentum'])if(p[key]&&r[key]&&typeof p[key]==='object'&&typeof r[key]==='object'&&!Array.isArray(p[key])&&!Array.isArray(r[key]))v[key]=mixVisualFields(p[key],r[key],k,depth+1);
 return v;
}
export function mixAbilityVisuals(older,newer,k){
 if(!older||!newer)return k<.5?older:newer;
 if(!Object.keys(older).length&&!Object.keys(newer).length)return older;
 const v={...(k<.5?older:newer)};
 if(older.masteryCharge&&newer.masteryCharge&&older.masteryCharge.type===newer.masteryCharge.type)v.masteryCharge=mixVisualFields(older.masteryCharge,newer.masteryCharge,k);
 for(const key of ['shots','rangedFields','classBuffs','specialClass','weaponEffects','masteryWaves','soulEffects','legendary','summons','missiles','arts']){
  if(!Array.isArray(older[key])&&!Array.isArray(newer[key]))continue;
  const a=Array.isArray(older[key])?older[key]:[],b=Array.isArray(newer[key])?newer[key]:[],prev=new Map(a.filter(o=>o.visualId!=null).map(o=>[o.visualId,o])),next=new Map(b.filter(o=>o.visualId!=null).map(o=>[o.visualId,o]));
  v[key]=(k<.5?a:b).map(o=>{const p=prev.get(o.visualId),r=next.get(o.visualId);return p&&r?mixVisualFields(p,r,k):o;});
 }
 return v;
}

export function createStoryPlayback(){
 let frames=[],visual=null,last=0;
 return {reset(){frames=[];visual=null;last=0;},push(m,now){
  if(!m||!Number.isFinite(now)||!Number.isSafeInteger(m.tick)||!Array.isArray(m.fighters)||!Array.isArray(m.enemies))return false;
  const prev=frames.at(-1);if(prev&&m.map!==prev.m.map){frames=[];visual=null;last=0;}else if(prev&&m.tick<prev.m.tick)return false;else if(prev&&m.tick===prev.m.tick)return false;
  // Anchor playback to simulation time rather than irregular WebSocket arrival time.
  // Limit clock correction; after a stall discard the obsolete buffer instead of replaying a backlog.
  const prior=frames.at(-1);
  if(prior&&(now-prior.arrival>250||Math.abs(now-(prior.now+(m.tick-prior.m.tick)*1000/60))>250)){frames=[];visual=null;}
  const p=frames.at(-1),expected=p?p.now+(m.tick-p.m.tick)*1000/60:now;
  const stamp=p?Math.max(p.now+1,expected+clamp(now-expected,-5,5)):now;
  frames.push({m,now:stamp,arrival:now});if(frames.length>8)frames.shift();return true;
 },sample(now,seat,held={},playing=true){
  const latest=frames.at(-1);if(!latest)return null;
  const t=now-100;let a=frames[0],b=latest;for(let i=1;i<frames.length;i++)if(frames[i].now>=t){b=frames[i];a=frames[i-1];break;}else a=frames[i];
  const k=clamp((t-a.now)/Math.max(1,b.now-a.now),0,1);
  const mix=(older,newer,key)=>{const map=new Map(older.map(r=>[r[key],r]));return newer.map(r=>{const p=map.get(r[key]);if(!p||p.generation!==r.generation||p.dead!==r.dead)return r;const v={...(k<.5?p:r),x:lerp(p.x,r.x,k),y:lerp(p.y,r.y,k)};for(const n of ['animT','runPhase','lean','squash','flip','crouchAmt','stateT','castT'])if(Number.isFinite(p[n])&&Number.isFinite(r[n]))v[n]=lerp(p[n],r[n],k);if(p.atk&&r.atk&&p.atk.id!=null&&p.atk.id===r.atk.id&&Number.isFinite(p.atk.t)&&Number.isFinite(r.atk.t))v.atk={...r.atk,t:lerp(p.atk.t,r.atk.t,k)};if(p.abilityFX||r.abilityFX)v.abilityFX=mixAbilityVisuals(p.abilityFX,r.abilityFX,k);if(Array.isArray(r.shots)){const prev=new Map((p.shots||[]).map(s=>[s.id,s]));v.shots=r.shots.map(s=>{const old=s.id!=null?prev.get(s.id):null;return old?{...s,x:lerp(old.x,s.x,k),y:lerp(old.y,s.y,k)}:s;});}return v;});};
  const fighters=mix(a.m.fighters,b.m.fighters,'id'),enemies=mix(a.m.enemies,b.m.enemies,'key');
  const oldClashes=new Map((a.m.clashes||[]).map(c=>[c.seat,c]));const clashes=(k<.5?a.m.clashes||[]:b.m.clashes||[]).map(c=>{const p=oldClashes.get(c.seat),r=(b.m.clashes||[]).find(v=>v.seat===c.seat);if(!p||!r||p.enemyKey!==r.enemyKey||p.result!==r.result)return c;return {...c,...Object.fromEntries(['v','t','endT','pop','cx','y'].filter(n=>Number.isFinite(p[n])&&Number.isFinite(r[n])).map(n=>[n,lerp(p[n],r[n],k)]))};});
  const me=latest.m.fighters.find(f=>f.id===seat),dt=clamp(now-last,0,40);last=now;
  if(me){const age=playing?clamp(now-latest.arrival,0,100):0,dir=Number(!!held.right)-Number(!!held.left);
   const vx=playing&&!me.dead&&!me.atk&&!me.guarding&&!me.dashing&&!(latest.m.clashes||[]).some(c=>c.seat===seat&&!c.result)?dir*(Math.max(3.7,Math.abs(me.vx||0))):me.vx||0;
   const target={x:clamp(me.x+vx*age/16.67,11,latest.m.width-11),y:clamp(me.y+(me.vy||0)*age/16.67,0,latest.m.height)};
   if(!visual||!playing||me.dead||Math.hypot(visual.x-target.x,visual.y-target.y)>90)visual=target;
   else{const f=1-Math.exp(-dt/36);visual={x:lerp(visual.x,target.x,f),y:lerp(visual.y,target.y,f)};}
   const i=fighters.findIndex(f=>f.id===seat);if(i>=0)fighters[i]={...fighters[i],...visual,hp:me.hp,mp:me.mp,dead:me.dead};
  }
  return {...latest.m,fighters,enemies,clashes,visualTick:lerp(a.m.tick,b.m.tick,k),visualEvents:latest.m.fighters.flatMap(f=>f.visualEvents||[])};
 }};
}

// Bounded diagnostics: input-to-confirmation includes server tick and snapshot delay.
export function createStoryDiagnostics(){
 let pending=new Map(),lastFrame=null,lastSnapshot=null,fps=0,interval=0,ackMs=0,ackSamples=0,gap=0,samples=0;
 const smooth=(old,n)=>old?old*.85+n*.15:n;
 return {reset(){pending.clear();lastFrame=null;lastSnapshot=null;fps=interval=ackMs=ackSamples=gap=samples=0;},
 sent(seq,now){if(!Number.isSafeInteger(seq)||!Number.isFinite(now))return;pending.set(seq,now);if(pending.size>128)pending.delete(pending.keys().next().value);},
 snapshot(tick,ack,now){if(!Number.isFinite(now)||!Number.isSafeInteger(tick))return;
  if(lastSnapshot&&tick>lastSnapshot.tick){const dt=now-lastSnapshot.now;if(dt>0){interval=smooth(interval,dt);gap=Math.max(gap,dt);samples++;}}
  if(!lastSnapshot||tick>lastSnapshot.tick)lastSnapshot={tick,now};
  if(Number.isSafeInteger(ack)&&pending.has(ack)){const elapsed=now-pending.get(ack);if(elapsed>=0&&elapsed<5000){ackMs=smooth(ackMs,elapsed);ackSamples++;}}
  for(const seq of pending.keys())if(seq<=ack)pending.delete(seq);
 },
 frame(now){if(lastFrame!==null){const dt=now-lastFrame;if(dt>0&&dt<250)fps=smooth(fps,1000/dt);}lastFrame=now;},
 stats(now){return {fps:Math.round(fps),confirmationMs:ackSamples?Math.round(ackMs):null,snapshotHz:interval?Math.round(1000/interval):0,maxGapMs:Math.round(gap),snapshotAgeMs:lastSnapshot?Math.max(0,Math.round(now-lastSnapshot.now)):null,samples};}
 };
}

// Canvas consumes every snapshot; React only needs immediate state transitions and a bounded HUD cadence.
export function createStoryHudGate(interval=100){
 let key=null,last=-Infinity;
 return {reset(){key=null;last=-Infinity;},accept(s,now){const next=JSON.stringify([s.phase,s.seats.map(v=>v?[v.id,v.name,v.connected]:null),s.match?.result?.reason??null,s.match?.map??null,s.match?.fighters.map(f=>[f.id,!!f.dead,Math.ceil(f.hp),Math.floor(f.mp)])??null]);
 if(next!==key||now-last>=interval){key=next;last=now;return true;}return false;}};
}
