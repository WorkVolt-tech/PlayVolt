// Real, licensed SoundWeaver audio already used by Pin & Spin (MIT).
// No role-specific cues; no audio until a user gesture, no queued sounds.
const ids=["tap-ui-tick","drawer-open","confirm-unlock","notification-ding","level-up","achievement","success-subtle-ping"];
let ctx=null,muted=true,initialized=false,active=new Set();
const listeners=new Set(),buffers=new Map(),loading=new Map();
const KEY='bluff_sound_v1';
try{muted=localStorage.getItem(KEY)!=='on'}catch{}
export const soundEnabled=()=>!muted;
export const onSoundChange=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
function emit(){listeners.forEach(fn=>fn())}
function prepare(id){if(!ctx||buffers.has(id)||loading.has(id))return;const p=fetch('/sounds/'+id+'.mp3').then(r=>{if(!r.ok)throw Error('sound unavailable');return r.arrayBuffer()}).then(bytes=>new Promise((resolve,reject)=>{const result=ctx.decodeAudioData(bytes,resolve,reject);result?.then?.(resolve,reject)})).then(b=>buffers.set(id,b)).catch(()=>{}).finally(()=>loading.delete(id));loading.set(id,p)}
function unlock(){if(muted)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!ctx)ctx=new AC();if(ctx.state!=='running')ctx.resume().catch(()=>{});const src=ctx.createBufferSource();src.buffer=ctx.createBuffer(1,1,ctx.sampleRate);src.connect(ctx.destination);src.start();ids.forEach(prepare)}catch{}}
export function setSoundEnabled(value){muted=!value;try{localStorage.setItem(KEY,value?'on':'off')}catch{}if(value)unlock();else{for(const src of active){try{src.stop()}catch{}}active.clear()}emit()}
export function initSound(){if(initialized||typeof window==='undefined')return;initialized=true;window.addEventListener('pointerdown',unlock,{passive:true});window.addEventListener('keydown',unlock)}
export function playCue(id){if(muted||!ids.includes(id)||ctx?.state!=='running'||document.hidden)return;const buffer=buffers.get(id);if(!buffer){prepare(id);return}try{const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;gain.gain.value=.55;src.connect(gain);gain.connect(ctx.destination);active.add(src);src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect()};src.start()}catch{}}
