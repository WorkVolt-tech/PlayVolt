// Original boss hazard clock and contact rules, shared by solo and authoritative co-op.
// All damage is resolved by the caller's trusted combat/defense adapter.
export function createHazard(options){
 return {t:0,warn:700,active:300,dmg:15,hit:false,...options};
}
export function hazardBox(h){return {x:h.x,y:h.top+h.h/2,w:h.w,h:h.h};}
export function advanceHazard(h,dt,contacts,{onFire=()=>{},onHit=()=>{}}={}){
 h.t+=dt;
 if(h.t>=h.warn&&!h.fired){h.fired=true;onFire(h);}
 if(h.t>=h.warn&&h.t<h.warn+h.active){
  const box=hazardBox(h);
  for(const c of contacts){
   if(!c.eligible())continue;
   const s=c.state;
   if(h.tick){
    s.tickT=(s.tickT||0)-dt;
    if(s.tickT<=0&&c.overlaps(box)){s.tickT=h.tick;onHit(c,h);}
   }else if(!s.hit&&c.overlaps(box)){s.hit=true;onHit(c,h);}
  }
 }
 return h.t>h.warn+h.active+260;
}
// Match-owned stable seat IDs, not client-controlled identities. The map is
// checkpointable as ordinary JSON; each seat has its own hit/cooldown state.
export function storyHazardContacts(h,map,party){
 h.contacts??=Object.create(null);
 const seen=new Set(),contacts=[];
 for(const p of party){
  if(!p||p.id==null||p.map!==map)continue;
  const key='seat:'+String(p.id);
  if(seen.has(key))continue;
  seen.add(key);
  if(!Object.hasOwn(h.contacts,key))h.contacts[key]={hit:false};
  contacts.push({player:p,state:h.contacts[key],
   eligible:()=>p.connected!==false&&!p.dead&&p.hp>0,
   overlaps:b=>{
    const x=p.x,y=p.y+(p.crouching?8:0),w=18,height=p.crouching?20:34;
    return b.x-b.w/2<x+w/2&&b.x+b.w/2>x-w/2&&
      b.y-b.h/2<y+height/2&&b.y+b.h/2>y-height/2;
   }});
 }
 return contacts;
}

// Exact original ground hazard placement, with explicit terrain and target height.
export function groundHazardOptions(surfaceAt,targetY,x,style,h,opts={}){
 const fl=surfaceAt(x,opts.fromY??targetY);
 return {x,top:fl-h,w:opts.w||26,h,floor:fl,style,...opts};
}
