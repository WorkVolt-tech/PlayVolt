// Cinder Rupture: staged five-bolt refinement, independent of rendering.
// All launch positions and directions are captured at cast time. The trusted
// simulation owns targets, wall/hurtbox contacts, defenses, damage and burn.
export const ASH_TIMING=Object.freeze({count:5,spacing:100,speed:380,spread:24,reach:340,burnDuration:3000});
export function createAshCast({x,y,dir,total,aimUp=false}){
 const budget=Math.max(0,Math.round(total)),base=Math.floor(budget/5),remainder=budget%5,sign=dir<0?-1:1;
 return {elapsed:0,bolts:Array.from({length:5},(_,i)=>{
  const vy=(i-2)*ASH_TIMING.spread,angle=Math.atan2(vy,ASH_TIMING.speed)-(aimUp?.7:0),speed=Math.hypot(ASH_TIMING.speed,vy);
  return {x,y,vx:sign*Math.cos(angle)*speed,vy:Math.sin(angle)*speed,remaining:ASH_TIMING.reach,damage:base+(i<remainder?1:0),launch:i*ASH_TIMING.spacing,launched:false,spent:false,trail:[]};
 })};
}
export function stepAshCast(state,dt,targets,{active=()=>true,wall=()=>Infinity,contact,hit,burn=()=>{},onImpact=()=>{}}){
 const previous=state.elapsed;state.elapsed+=dt;
 if(!active())return false;
 for(const p of state.bolts){
  if(!active())return false;
  if(p.spent||state.elapsed<p.launch)continue;
  p.launched=true;
  const seconds=Math.max(0,state.elapsed-Math.max(previous,p.launch))/1000;
  if(!seconds)continue;
  const travel=Math.min(p.remaining,ASH_TIMING.speed*seconds),time=travel/ASH_TIMING.speed;
  const ax=p.x,ay=p.y,bx=ax+p.vx*time,by=ay+p.vy*time;
  let first=wall(ax,ay,bx,by),victim=null;
  for(const e of targets){
   if(e.dead||e.hidden||e.hp<=0)continue;
   const t=contact(e,ax,ay,bx,by);
   if(t>=0&&t<=1&&t<first){first=t;victim=e;}
  }
  p.trail.push([ax,ay]);if(p.trail.length>8)p.trail.shift();
  if(first>=0&&first<=1){
   p.x=ax+(bx-ax)*first;p.y=ay+(by-ay)*first;p.spent=true;
   if(victim&&p.damage>0){
    const result=hit(victim,p.damage);
    if(result?.damage>0&&!result.guarded&&!victim.dead&&victim.hp>0)burn(victim,ASH_TIMING.burnDuration,p.damage);
   }
   onImpact(p,victim);
  }else{
   p.x=bx;p.y=by;p.remaining-=travel;
   if(p.remaining<=1e-8)p.spent=true;
  }
 }
 return active()&&state.bolts.some(p=>!p.spent);
}
export function refreshAshBurn(existing,duration,damage){
 return {t:Math.max(existing?.t||0,duration),d:Math.max(existing?.d||0,damage),n:1,k:existing?.k||0};
}
