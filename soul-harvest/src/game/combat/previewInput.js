// Controller-to-authority adapter. No prediction, damage, coordinates or story stats.
const ACTION_MAP=Object.freeze({left:'left',right:'right',up:'up',down:'down',jump:'jump',dash:'defense',skill1:'cast'});
export const PREVIEW_ACTIONS=Object.freeze(Object.keys(ACTION_MAP));
export const UNSUPPORTED_ACTIONS=Object.freeze(['attack','skill2','hpPotion','mpPotion']);
export function createPreviewInput(send){
 const sources=new Map();let enabled=false,seq=-1;
 const held=()=>Object.fromEntries(Object.values(ACTION_MAP).map(k=>[k,[...sources.values()].includes(k)]));
 const flush=()=>{if(!enabled)return false;return send({type:'input',seq:++seq,held:held()});};
 return {
  enable(lastSeq=-1){sources.clear();seq=Math.max(seq,Number.isSafeInteger(lastSeq)?lastSeq:-1);enabled=true;flush();},
  disable(){sources.clear();if(enabled)flush();enabled=false;},
  press(source,action){if(!enabled||!Object.hasOwn(ACTION_MAP,action)||sources.has(source))return false;sources.set(source,ACTION_MAP[action]);flush();return true;},
  release(source){if(!sources.delete(source))return false;flush();return true;},
  clear(){sources.clear();flush();},flush,held
 };
}
// Adapt authoritative snapshots for the existing read-only duel renderer.
export function toDuelView(state,id,room,now=Date.now()){
 const m=state?.match;if(!m||!m.fighters[id])return null;
 const you=m.fighters[id],other=m.fighters[1-id],stamp=new Date(now).toISOString(),time=ms=>new Date(now+ms).toISOString();
 const status=f=>({freeze:f.frozen>0?time(f.frozen):null,root:f.root>0?time(f.root):null});
 const sid=s=>'legendary_soul_'+s;
 const view={id:room,host:id===0,x:you.x,y:282-you.y,otherX:other.x,otherY:282-other.y,hp:you.hp,maxHp:you.maxHp,otherHp:other.hp,otherMaxHp:other.maxHp,mp:you.mp,maxMp:you.maxMp,guard:you.guarding,otherGuard:other.guarding,dash:you.dodgeT>0,otherDash:other.dodgeT>0,dashDir:you.dir,otherDashDir:other.dir,facing:you.dir,otherFacing:other.dir,status:status(you),otherStatus:status(other),serverNow:stamp,finished:!!m.result,result:m.result?(m.result.winner===null?'draw':m.result.winner===id?'win':'loss'):null,seconds:Math.max(0,180-m.tick/60),hazards:[],auras:[],projectiles:[]};
 for(const effect of m.effects||[]){
  const s=effect.state,skill=sid(effect.skill),host=effect.owner===0;
  if(effect.skill==='ash'){for(const p of s.bolts)if(p.launched&&!p.spent)view.projectiles.push({kind:'soul_'+skill,x:p.x,y:282-p.y,dir:Math.sign(p.vx),speed:Math.abs(p.vx),vy:-p.vy});}
  else if(effect.skill==='storm'){for(const p of s.columns)if(s.elapsed<p.end)view.hazards.push({skill,x:p.x,radius:28,start:time(p.start-s.elapsed),pulseAt:p.pulseAt===null?null:time(p.pulseAt-s.elapsed)});}
  else if(effect.skill==='sun'){for(const p of s.phases)if(s.elapsed<p.end)view.hazards.push({skill,x:s.x1,origin:s.x0,height:282-s.y0,radius:p.height,start:time(p.start-s.elapsed),pulseAt:p.pulseAt===null?null:time(p.pulseAt-s.elapsed)});}
  else if(effect.skill==='rime'||effect.skill==='thorn'){for(const [i,p] of s.phases.entries())if(p.valid!==false&&s.elapsed<p.end)view.hazards.push({skill:effect.skill==='thorn'?'briar':skill,x:p.x??s.x,radius:p.radius??26,phase:i+1,start:time(p.start-s.elapsed),pulseAt:p.pulseAt===null?null:time(p.pulseAt-s.elapsed)});}
  else if(effect.skill==='rot')view.hazards.push({skill,x:s.x,radius:s.radius,start:time(450-s.elapsed),pulseAt:s.pulseAt===null?null:time(s.pulseAt-s.elapsed)});
  else if(effect.skill==='void'||effect.skill==='grave')view.auras.push({skill,host,x:s.x,y:282-(s.y??m.fighters[effect.owner].y),radius:effect.skill==='void'?110:250,start:time(-s.elapsed),end:time(1500-s.elapsed),pulseAt:s.collapseAt===null?null:time((s.collapseAt??s.elapsed)-s.elapsed)});
 }
 const cast=[...(m.events||[])].reverse().find(e=>e.kind==='cast'&&m.tick-e.tick<39);
 if(cast){const f=m.fighters[cast.source],t=m.fighters[1-cast.source];view.cast={host:cast.source===0,skill:sid(cast.skill),x:f.x,y:282-f.y,tx:t.x,ty:282-t.y,at:time((cast.tick-m.tick)*1000/60),effect:'strike'};}
 return view;
}
