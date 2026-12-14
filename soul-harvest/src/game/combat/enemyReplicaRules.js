// Bounded, time-based enemy replica playback. Only DB snapshots set HP/generation.
export function nextEnemyPose(previous,row,now){
 const same=previous&&previous.generation===row.generation;
 const gap=same?now-previous.received:Infinity;
 const snap=!same||gap>450||Math.hypot(row.x-previous.x,row.y-previous.y)>300;
 const duration=snap?0:Math.max(35,Math.min(160,gap||80));
 return {...row,received:now,duration,fromX:snap?row.x:previous.x,fromY:snap?row.y:previous.y,
  vx:snap?0:(row.x-previous.x)/Math.max(1,gap)*16.67,vy:snap?0:(row.y-previous.y)/Math.max(1,gap)*16.67};
}
export function sampleEnemyPose(p,now){
 const age=Math.max(0,now-p.received);
 const k=p.duration?Math.min(1,age/p.duration):1;
 // No extrapolation past the last confirmed position or attack phase.
 const limit=p.state==='windup'?p.atk?.windup:p.state==='active'?p.atk?.active:p.state==='recover'?p.atk?.recover:Infinity;
 return {x:p.fromX+(p.x-p.fromX)*k,y:p.fromY+(p.y-p.fromY)*k,
  vx:k<1?p.vx:0,vy:k<1?p.vy:0,
  stateT:Math.min(Number.isFinite(limit)?limit:10000,p.stateT+Math.min(age,160)),
  animT:p.animT+Math.min(age,160)/16.67};
}
