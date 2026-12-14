// Boss state comes from confirmed encounter rows, never the local damage prediction.
export function bossSnapshot(row){
 if(!row||typeof row.key!=='string'||!row.key.startsWith('boss_')||!Number.isFinite(row.hp)||!Number.isFinite(row.maxHp)||row.maxHp<=0)return null;
 return {flag:row.key.slice(5),generation:row.generation||0,dead:row.hp<=0,phase:row.hp<=0?0:row.hp<=row.maxHp*.25?3:row.hp<row.maxHp*.5?2:1};
}
// Events may have spent time waiting in the sender's RPC queue before the
// database assigned a timestamp. Preserve both components of their age.
export function attackAge(event){
 const finite=v=>Number.isFinite(v)?Math.max(0,v):0;
 return Math.min(120000,finite(event.age)+finite(event.queuedAge));
}
export function hazardPlayback(age,warn,active){
 if(!Number.isFinite(age)||age>=warn+active+260)return null;
 // A late event never restarts its warning or extends its damaging window.
 return {t:Math.max(0,age),fired:age>=warn,hit:age>=warn+active};
}
export function projectilePlayback(age,life,vx,vy,grav){
 const steps=Math.max(0,Math.floor(age/16.67));
 if(steps>=life)return null;
 return {life:life-steps,dx:vx*steps,dy:vy*steps+grav*steps*(steps+1)/2,vy:vy+grav*steps};
}

// Confirmed corpses cannot retain an attack state with a missing descriptor.
export function settleDefeatedActor(e,deathT=50){
 Object.assign(e,{hp:0,dead:true,deathT,state:'chase',stateT:0,atk:null,blade:null,bladePrev:null,hidden:false,hitDone:true,vx:0,vy:0});
}
export function enemyWindupVisible(e){return !e.dead&&e.state==='windup'&&!!e.atk;}
