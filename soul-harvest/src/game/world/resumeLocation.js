// A session resume is distinct from death/fast-travel checkpoint selection.
// Older saves already contain map; the optional grounded position is new.
export function resumeMap(save,maps,checkpoint,start,allowTower=false){
 const id=save?.map;
 return typeof id==='string'&&Object.hasOwn(maps,id)&&(!maps[id].mode||maps[id].mode==='world'||id==='trial'||(allowTower&&(id==='ascension_tower'||maps[id].mode==='lair'||maps[id].mode==='curse')))?id:checkpoint||start;
}
export function safeResumePosition(p,map,platforms,w=22,h=36){
 if(!p||!map||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<w/2||p.x>map.w-w/2||p.y<h/2||p.y>map.h-h/2)return null;
 const foot=p.y+h/2;
 // Require actual static supporting terrain, not a stale moving platform.
 const supports=[...(map.ground||[]),...(map.plats||[])].some(([x,y,width])=>p.x>=x+w/2&&p.x<=x+width-w/2&&Math.abs(y-foot)<=4);
 if(!supports)return null;
 if(platforms.some(b=>b.kind==='solid'&&p.x+w/2>b.wx&&p.x-w/2<b.wx+b.w&&p.y+h/2-3>b.y&&p.y-h/2<b.y+b.h))return null;
 return {x:p.x,y:p.y};
}
