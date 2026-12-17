// Abyssal Cleave: traveling gravity wave, sustained contact then one strike per target.
// The legacy normalized duel uses the same timing but a single opponent and 24 base damage.
export const ABYSSAL_TIMING=Object.freeze({duration:850,speed:280,range:230,pullRadius:65,height:45,strikeRadius:32,contact:150,pullSpeed:320});
export function createAbyssalWave(){return {elapsed:0,travelled:0,contact:new Map(),done:false};}
export function stepAbyssalWave(m,s,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,move,hit,impact=()=>{},guarded=()=>false,pullFactor=()=>1,wall=()=>Infinity,width=Infinity,clearPath=()=>true}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid Abyssal step');
 if(s.done||!active())return false;
 const t=ABYSSAL_TIMING,span=Math.min(dt,Math.max(0,m.life)),ratio=span/(1000/60);
 const dx=m.vx*ratio,dy=m.vy*ratio,len=Math.hypot(dx,dy);
 const scale=len?Math.min(1,Math.max(0,t.range-s.travelled)/len):0;
 const ax=m.wx,ay=m.y,bx=ax+dx*scale,by=ay+dy*scale;
 let f=Math.min(1,wall(ax,ay,bx,by));
 if(bx<0&&bx<ax)f=Math.min(f,(0-ax)/(bx-ax));
 if(bx>width&&bx>ax)f=Math.min(f,(width-ax)/(bx-ax));
 f=Math.max(0,f);m.wx=ax+(bx-ax)*f;m.y=ay+(by-ay)*f;
 s.travelled+=Math.hypot(m.wx-ax,m.y-ay);s.elapsed+=span;m.life-=span;
 const terminal=f<1||m.life<=1e-7||m.wx<=0||m.wx>=width;
 const pullRadius=t.pullRadius*(m.r/22),strikeRadius=t.strikeRadius*(m.r/22);
 const present=new Set();
 for(const e of targets){
  if(!active()){s.done=true;return false;}
  if(!eligible(e)||Math.abs(e.y-m.y)>t.height||e.wx<Math.min(ax,m.wx)-pullRadius||e.wx>Math.max(ax,m.wx)+pullRadius||!clearPath(m,e))continue;
  present.add(e);
  const delta=m.wx-e.wx;
  const distance=Math.sign(delta)*Math.min(Math.abs(delta),t.pullSpeed*span/1000)*(guarded(e)?.25:1)*Math.max(0,Math.min(1,pullFactor(e)));
  if(distance)move(e,distance);
  if(m.hit.has(e))continue;
  const contact=(s.contact.get(e)||0)+span;s.contact.set(e,contact);
  if(Math.abs(e.wx-m.wx)>strikeRadius||contact+1e-7<t.contact&&!terminal)continue;
  m.hit.add(e);hit(e,m.dmg);impact(m,e);
  if(m.life<=0&&!terminal){s.done=true;return false;}
 }
 for(const e of s.contact.keys())if(!present.has(e))s.contact.delete(e);
 if(terminal){s.done=true;return false;}return true;
}
