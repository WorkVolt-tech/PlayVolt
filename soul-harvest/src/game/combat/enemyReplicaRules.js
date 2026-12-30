// Adaptive, bounded playback. Start at the currently displayed position, never
// at the previous target: early/irregular snapshots must not rewind the actor.
export function nextEnemyPose(previous,row,now){
 const same=previous&&previous.generation===row.generation;
 const gap=same?Math.max(1,now-previous.received):Infinity;
 const snap=!same||gap>900||Math.hypot(row.x-previous.x,row.y-previous.y)>300;
 const shown=snap?row:sampleEnemyPose(previous,now);
 const cadence=snap?100:Math.max(60,Math.min(350,(previous.cadence||gap)*.65+gap*.35));
 const stationary=same&&row.x===previous.x&&row.y===previous.y;
 const remaining=stationary?Math.max(0,previous.duration-gap):Infinity;
 const duration=snap?0:Math.min(remaining,Math.max(65,Math.min(380,cadence*1.12)));
 const samePhase=same&&previous.state===row.state&&previous.atk?.original===row.atk?.original;
 const limit=row.state==='windup'?row.atk?.windup:row.state==='active'?row.atk?.active:row.state==='recover'?row.atk?.recover:10000;
 const stateT=samePhase?Math.min(Number.isFinite(limit)?limit:10000,Math.max(row.stateT,shown.stateT)):row.stateT;
 return {...row,stateT,animT:same?Math.max(row.animT,shown.animT):row.animT,received:now,cadence,duration,fromX:shown.x,fromY:shown.y,
  vx:snap?0:(row.x-shown.x)/Math.max(1,duration)*16.67,vy:snap?0:(row.y-shown.y)/Math.max(1,duration)*16.67};
}
export function sampleEnemyPose(p,now){
 const age=Math.max(0,now-p.received),k=p.duration?Math.min(1,age/p.duration):1;
 const limit=p.state==='windup'?p.atk?.windup:p.state==='active'?p.atk?.active:p.state==='recover'?p.atk?.recover:10000;
 return {x:p.fromX+(p.x-p.fromX)*k,y:p.fromY+(p.y-p.fromY)*k,
  vx:k<1?p.vx:0,vy:k<1?p.vy:0,
  stateT:Math.min(Number.isFinite(limit)?limit:10000,p.stateT+Math.min(age,350)),
  animT:p.animT+Math.min(age,350)/16.67};
}
