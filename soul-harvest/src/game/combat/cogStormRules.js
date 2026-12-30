// Cog Storm: ballistic floor rebounds and one damaging contact per cog.
// Original story volley/rank/form scaling stays in the caller.
import {contact,enemyContact} from '../loot/soulCombatChecks.js';
export const COG_TIMING=Object.freeze({range:650,bounces:2,restitution:.65,minRebound:105,gravity:780,life:3000});
export const createCogFlight=()=>({travelled:0,bounces:0,spent:false,done:false});
function terrainContact(platforms,ax,ay,bx,by,r,ground){
 let best={fraction:Infinity,bounce:false};
 // One-way ledges and solid top faces bounce only while descending.
 const surfaces=platforms.length?platforms:[{kind:'plat',wx:-1e9,w:2e9,y:ground,h:1}];
 for(const p of surfaces){
  if(p.off||p.spirit)continue;
  const top=p.y-r;
  if(by>ay&&ay<=top+1e-7&&by>=top){
   const f=Math.max(0,(top-ay)/(by-ay)),x=ax+(bx-ax)*f;
   if(x>=p.wx&&x<=p.wx+p.w&&f<best.fraction)best={fraction:f,bounce:true,y:top};
  }
  if(p.kind==='solid'){
   const f=contact(ax,ay,bx,by,p.wx-r,p.y-r,p.wx+p.w+r,p.y+p.h+r);
   // At equal time prefer the descending top contact.
   if(f<best.fraction-1e-7)best={fraction:f,bounce:false};
  }
 }
 return best;
}
export function stepCogFlight(m,s,dt,targets,{platforms=[],ground,width,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,active=()=>true,hit,impact=()=>{},onBounce=()=>{}}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid cog step');
 if(s.done||!active()){s.done=true;return false;}
 let remaining=Math.min(dt,Math.max(0,m.life));
 // Substeps limit chord error, and preserve leftover time after a rebound.
 for(let iter=0;remaining>1e-7&&iter<64;iter++){
  if(!active()){s.done=true;return false;}
  const vx=m.vx*60,vy=m.vy*60,g=(m.gravity??COG_TIMING.gravity/3600)*3600;
  const span=Math.min(remaining,1000/120,Math.abs(vx)>1e-9?(COG_TIMING.range-s.travelled)/Math.abs(vx)*1000:remaining);
  if(span<=1e-7){s.done=true;return false;}
  const sec=span/1000,ax=m.wx,ay=m.y,bx=ax+vx*sec,by=ay+vy*sec+g*sec*sec/2;
  const terrain=terrainContact(platforms,ax,ay,bx,by,m.r,ground);
  let f=Math.min(1,terrain.fraction),boundary=false;
  if(bx<0&&bx<ax){const v=(0-ax)/(bx-ax);if(v<=f){f=v;boundary=true;}}
  if(bx>width&&bx>ax){const v=(width-ax)/(bx-ax);if(v<=f){f=v;boundary=true;}}
  f=Math.max(0,f);
  if(!s.spent){
   let target=null,first=Infinity;
   for(const e of targets){if(!eligible(e))continue;const q=enemyContact(e,ax,ay,bx,by,m.r,m.r);if(q<=f&&q<first){target=e;first=q;}}
   if(target){
    s.spent=true;m.hit.add(target);
    m.wx=ax+(bx-ax)*first;m.y=ay+(by-ay)*first;
    hit(target,m.dmg);impact(m,target);
    if(m.life<=0){s.done=true;return false;}
   }
  }
  m.wx=ax+(bx-ax)*f;m.y=ay+(by-ay)*f;
  const used=span*f;s.travelled+=Math.abs(m.wx-ax);m.life-=used;remaining-=used;m.vy=(vy+g*used/1000)/60;
  if(boundary){s.done=true;return false;}
  if(terrain.fraction<=1&&Math.abs(f-terrain.fraction)<1e-7){
   if(!terrain.bounce||s.bounces>=COG_TIMING.bounces){s.done=true;return false;}
   s.bounces++;m.y=terrain.y-.001;m.vy=-Math.max(COG_TIMING.minRebound,Math.abs(m.vy*60)*COG_TIMING.restitution)/60;onBounce(m,s);
  }
  if(s.travelled>=COG_TIMING.range-1e-7||m.life<=1e-7||m.y< -100||m.y>ground+2000){s.done=true;return false;}
 }
 return true;
}
