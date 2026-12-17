import { BODIES, HAIR_STYLES, HAIR_COLORS, SKIN_TONES, EYE_COLORS, SLOTS, ITEMS, DEFAULT_LOADOUT, resolveLoadout } from './game/gear.js';
import { drawHero } from './game/hero.js';
import { buildMoves } from './game/entities/movesets.js';
import { remoteHeroPose } from './game/combat/remoteAttackPose.js';
import { encodeSpriteGif } from './spriteGif.js';

const $=id=>document.getElementById(id);
const loadout=structuredClone(DEFAULT_LOADOUT);
const baseW=320,baseH=260,anchorX=160,anchorY=130;
const movement=[
 ['idle','Idle',1400,u=>({})],
 ['run','Run',650,u=>({vx:3.7,runPhase:u*Math.PI*2})],
 ['jump','Jump / fall',800,u=>({onGround:false,vy:-7+14*u,squash:u<.12?-.5*(1-u/.12):0})],
 ['flip','Air flip',650,u=>({onGround:false,vy:-4+8*u,flip:Math.max(.001,1-u)})],
 ['glide','Glide',750,u=>({onGround:false,gliding:true,vx:2,vy:1})],
 ['dash','Dash',320,u=>({dashing:true,vx:8})],
 ['guard','Guard',600,u=>({guarding:true})],
 ['crouch','Crouch',600,u=>({crouching:true,crouchAmt:1})],
 ['landing','Landing',300,u=>({squash:.8*(1-u)})],
 ['wall','Wall cling',600,u=>({onGround:false,cling:1,vy:1.6})]
];
let kit,motions,elapsed=0,playing=true,last=performance.now(),busy=false;
function select(parent,label,options,value,onChange){
 const wrap=document.createElement('label');wrap.textContent=label;const s=document.createElement('select');
 for(const o of options){const opt=document.createElement('option');opt.value=o.id;opt.textContent=o.name;s.append(opt);}
 s.value=value;s.addEventListener('change',()=>onChange(s.value));wrap.append(s);parent.append(wrap);
}
const colors=xs=>xs.map(id=>({id,name:id}));
for(const [key,label,options] of [['body','Body',BODIES],['skin','Skin',colors(SKIN_TONES)],['hairStyle','Hair style',HAIR_STYLES],['hairColor','Hair color',colors(HAIR_COLORS)],['eyes','Eye color',colors(EYE_COLORS)]]){
 select($('appearance'),label,options,loadout.look[key],v=>{loadout.look[key]=v;refresh();});
}
for(const slot of SLOTS)select($('appearance'),slot.name,ITEMS[slot.id],loadout.gear[slot.id],v=>{loadout.gear[slot.id]=v;refresh();});
function refresh(){
 kit=resolveLoadout(loadout);const moves=buildMoves(kit.gear.weapon,kit.stats);
 motions=movement.map(([id,name,dur,state])=>({id,name,dur,state}));
 const attacks=[...moves.combo.map((d,i)=>['combo-'+(i+1),'Attack '+(i+1),d]),...['crouch','air','up','plunge'].map(k=>['attack-'+k,k[0].toUpperCase()+k.slice(1)+' attack',moves[k]])];
 for(const [id,name,d] of attacks)if(d&&Number.isFinite(d.dur)&&d.dur>0)motions.push({id,name,dur:d.dur,state:u=>({onGround:id!=='attack-air'&&id!=='attack-plunge',plunging:id==='attack-plunge',crouching:id==='attack-crouch',crouchAmt:id==='attack-crouch'?1:0,atk:{def:d,t:Math.min(d.dur-0.001,u*d.dur)}})});
 const old=$('motion').value;$('motion').replaceChildren();for(const m of motions){const o=document.createElement('option');o.value=m.id;o.textContent=m.name;$('motion').append(o);} $('motion').value=motions.some(m=>m.id===old)?old:'idle';elapsed=0;
}
const current=()=>motions.find(m=>m.id===$('motion').value)||motions[0];
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function paint(c,m,t,scale,dir,k){
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.setTransform(scale,0,0,scale,0,0);
 const u=Math.max(0,Math.min(.999999,t/m.dur)),state=m.state(u);
 const f={dir,onGround:true,x:anchorX,y:anchorY,vx:0,vy:0,animT:t/(1000/60),runPhase:0,lean:0,flip:0,squash:0,castT:0,...state};
 if(f.cling)f.cling=dir;if(m.id==='run')f.vx*=dir;if(m.id==='dash'||m.id==='glide')f.vx*=dir;
 drawHero(ctx,anchorX,anchorY,remoteHeroPose(f,k),k,{shadow:false});ctx.setTransform(1,0,0,1,0,0);
}
refresh();
$('motion').onchange=()=>{elapsed=0;};$('direction').onchange=()=>{};$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';};$('restart').onclick=()=>{elapsed=0;};
$('timeline').oninput=()=>{playing=false;$('play').textContent='Play';elapsed=Number($('timeline').value)/1000*current().dur;};
function tick(now){const m=current();if(playing)elapsed=(elapsed+Math.min(100,now-last))%m.dur;last=now;paint($('preview'),m,elapsed,2,Number($('direction').value),kit);$('timeline').value=String(Math.round(elapsed/m.dur*1000));$('time').textContent=Math.round(elapsed)+' / '+Math.round(m.dur)+' ms';requestAnimationFrame(tick);}
requestAnimationFrame(tick);

function alphaBounds(c){
 const {width:w,height:h}=c,b=c.getContext('2d').getImageData(0,0,w,h).data;
 let l=w,r=-1,t=h,bot=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(b[(y*w+x)*4+3]){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>bot)bot=y;}
 if(r<0)throw Error('The renderer returned an empty frame');
 if(l===0||t===0||r===w-1||bot===h-1)throw Error('Pose touches the render boundary; export stopped to avoid clipping.');
 return [l,t,r+1,bot+1];
}
function png(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed')),'image/png'));}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function settings(){return {m:current(),scale:Number($('scale').value),dir:Number($('direction').value),fps:Number($('fps').value),k:kit,t:elapsed};}
function renderSet(s,single=false){
 const times=single?[s.t]:Array.from({length:Math.max(2,Math.ceil(s.m.dur*s.fps/1000))},(_,i)=>i*s.m.dur/Math.max(2,Math.ceil(s.m.dur*s.fps/1000)));
 const scratch=canvas(baseW*s.scale,baseH*s.scale);
 let box=[scratch.width,scratch.height,0,0];
 for(const t of times){paint(scratch,s.m,t,s.scale,s.dir,s.k);const b=alphaBounds(scratch);box=[Math.min(box[0],b[0]),Math.min(box[1],b[1]),Math.max(box[2],b[2]),Math.max(box[3],b[3])];}
 const pad=4*s.scale;box=[Math.max(0,box[0]-pad),Math.max(0,box[1]-pad),Math.min(scratch.width,box[2]+pad),Math.min(scratch.height,box[3]+pad)];
 const w=box[2]-box[0],h=box[3]-box[1],frames=[];
 for(const t of times){paint(scratch,s.m,t,s.scale,s.dir,s.k);const c=canvas(w,h);c.getContext('2d').drawImage(scratch,box[0],box[1],w,h,0,0,w,h);frames.push(c);}
 return {frames,w,h,anchor:{x:anchorX*s.scale-box[0],y:anchorY*s.scale-box[1]},times};
}
function atlas(s,r){
 const cols=Math.min(r.frames.length,Math.max(1,Math.floor(2048/r.w))),rows=Math.ceil(r.frames.length/cols);
 if(rows*r.h>8192)throw Error('Sheet too tall; reduce scale or frame rate.');
 const sheet=canvas(cols*r.w,rows*r.h),ctx=sheet.getContext('2d');
 const frameMs=s.m.dur/r.frames.length,frames={};
 r.frames.forEach((c,i)=>{const x=i%cols*r.w,y=Math.floor(i/cols)*r.h;ctx.drawImage(c,x,y);frames[s.m.id+'-'+String(i).padStart(3,'0')]={frame:{x,y,w:r.w,h:r.h},rotated:false,trimmed:false,spriteSourceSize:{x:0,y:0,w:r.w,h:r.h},sourceSize:{w:r.w,h:r.h},duration:frameMs};});
 return {sheet,data:{frames,meta:{app:'Soul Harvest Sprite Exporter',image:filename(s)+'-sheet.png',format:'RGBA8888',size:{w:sheet.width,h:sheet.height},scale:'1',frameWidth:r.w,frameHeight:r.h,anchor:r.anchor,frameRate:1000/frameMs,animation:s.m.id,look:s.k.look,gear:s.k.ids}}};
}
function filename(s){return 'soul-harvest-'+s.k.ids.weapon+'-'+s.k.look.body+'-'+s.m.id+(s.dir<0?'-left':'-right')+'-'+s.scale+'x-'+s.fps+'fps';}
async function run(kind){
 if(busy)return;busy=true;for(const id of ['png','sheet','json','gif'])$(id).disabled=true;
 $('status').textContent='Rendering '+kind+'…';
 try{await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const s=settings(),r=renderSet(s,kind==='png'),name=filename(s);
  if(kind==='png')download(await png(r.frames[0]),name+'.png');
  else if(kind==='gif'){const frames=r.frames.map(c=>c.getContext('2d').getImageData(0,0,r.w,r.h).data);download(new Blob([encodeSpriteGif(frames,r.w,r.h,s.m.dur/r.frames.length/10)],{type:'image/gif'}),name+'.gif');}
  else{const a=atlas(s,r);if(kind==='sheet')download(await png(a.sheet),name+'-sheet.png');else download(new Blob([JSON.stringify(a.data,null,2)],{type:'application/json'}),name+'-sheet.json');}
  $('status').textContent='Export generated: '+r.frames.length+' frame(s), '+r.w+' × '+r.h+' px each.';
 }catch(e){$('status').textContent='Export failed: '+e.message;console.error(e);}finally{busy=false;for(const id of ['png','sheet','json','gif'])$(id).disabled=false;}
}
for(const id of ['png','sheet','json','gif'])$(id).onclick=()=>run(id);
