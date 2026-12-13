// Original story attack timing and move selection. No browser, rendering, globals, network or database dependencies.
export function whipTiming(def) {
  const air=def.whipStyle==='helicopter';
  const wind=Math.round(def.a0*(air?.72:1.25));
  const active=Math.round((def.a1-def.a0)*(air?.85:1.12));
  const recovery=Math.round(Math.max(0,def.dur-def.a1)*(air?.65:1.25));
  const a0=wind,a1=wind+active;
  return {...def,a0,a1,dur:a1+Math.max(air?60:85,recovery)};
}
export const chainAt=d=>d.a1+(d.chainDelay ?? (d.whipStyle==='underhand'||d.whipStyle==='overhand'?85:25));
// Map re-timed multi-hit moves onto their original hit-reset boundaries.
export function rehitTick(d,t) {
  const q=d.rehitSource;
  if(!q)return Math.floor(t/d.rehit);
  const mapped=t<=d.a0?t*q.a0/Math.max(1,d.a0):
    t<=d.a1?q.a0+(t-d.a0)*(q.a1-q.a0)/Math.max(1,d.a1-d.a0):
    q.a1+(t-d.a1);
  return Math.floor(mapped/q.interval+1e-9);
}

export function selectAttack(fighter,moves,input,down){
    let def;
    if (moves.type==='staff' && down) def=moves.crouch;
    else if (input.up && !down) def = moves.up;                 // Up + Attack: rising slash / upward stab (anti-air)
    else if (!fighter.onGround) {
      def = moves.air;
      // ranged weapons in the air shoot straight ahead; hold forward (left/right) while shooting to aim diagonally down
      if (moves.type!=='staff' && moves.ranged && def.shot && !(input.left || input.right)) def = { ...def, aim: 0 };   // a level copy of the air shot, made once
    }
    else if (down) def = moves.crouch;
    else if(moves.type==='whip'){
      // Two alternating ground hits. Reuse the existing opener and finisher
      // stats, with distinct animation styles; never mutate the shared moves.
      const chain=moves.combo,step=fighter.comboStep%2;
      const base=chain[step?chain.length-1:0];
      def={...base,whipStyle:step?'overhand':'underhand'};
      fighter.comboStep=(step+1)%2;fighter.combo=step+1;
    }
    else { const n = moves.combo.length; def = moves.combo[fighter.comboStep % n]; fighter.comboStep = (fighter.comboStep + 1) % n; fighter.combo = fighter.comboStep === 0 ? n : fighter.comboStep; }
    if(moves.type==='whip' && def===moves.air){
      // Enough active time for one readable full revolution; existing
      // landing cancellation and one-hit-per-target tracking still apply.
      const a0=Math.max(def.a0,95),a1=Math.max(def.a1,a0+240);
      def={...def,whipStyle:'helicopter',a0,a1,dur:Math.max(def.dur,a1+100)};
    }
    if(moves.type==='whip' && !def.shot && def.id!=='plunge') def=whipTiming(def);
  return def;
}

export function advanceAttackTime(attack,dt,speed){
  const prev=attack.t;
  attack.t+=dt*speed;
  if(attack.def.rehit&&rehitTick(attack.def,attack.t)!==rehitTick(attack.def,prev))attack.hit.clear();
  return prev;
}
export function releaseDueShots(attack,fire){
  const fires=attack.def.fires||[attack.def.a0];attack.fired=attack.fired||0;
  while(attack.fired<fires.length&&attack.t>=fires[attack.fired]){attack.fired++;attack.lunged=true;fire();}
}
