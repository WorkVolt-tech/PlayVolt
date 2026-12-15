// Original attack trajectory and sweep construction; geometry and whip pose supplied by adapter.
import {sweep,bbox} from './blade.js';
  // blade angle along a move's timeline: wind-up pulls back, the strike eases out, then it holds
export function moveAngle(d,t){
    const s = Math.sign(d.to - d.from) || 1, start = d.from - s * .4;
    if (t < d.a0) { const k = t / d.a0; return d.from + (start - d.from) * (1 - (1 - k) * (1 - k)); }
    if (t <= d.a1) { const k = (t - d.a0) / (d.a1 - d.a0); return start + (d.to - start) * (1 - Math.pow(1 - k, 3)); }
    return d.to;
}
  // stabs drive the hand forward
export function moveExt(d,t){
    if (!d.thrust) return 0;
    if (t < d.a0) return -3 * t / d.a0;
    if (t <= d.a1) {
      const k = (t - d.a0) / (d.a1 - d.a0);
      if (d.jabs) return d.thrust * Math.abs(Math.sin(Math.PI * k * d.jabs));   // repeated quick thrusts: in, back, in again
      return d.thrust * (1 - (1 - k) * (1 - k));
    }
    return Math.max(0, d.thrust * (1 - (t - d.a1) / 90));
}

  // every blade that cuts in the current move, as poses for the sweep tracer (see combat/blade.js)
export function blades(f,weaponType,reachBonus,geometry,whipWorldPose){
    const {LIFT,HIT_ARM,HIT_FAR_ARM,OFF_DAGGER,SHOULDER,FAR_SHOULDER}=geometry;
    const a = f.atk, d = a.def, out = [], dir = f.dir;
    const upY = (f.crouchAmt || 0) * 11.5 - LIFT;
    const w = {type:weaponType};
    if (!d.off) {
      const t = w.type, len = d.blade * (t === 'spear' && d.id !== 'tech' ? reachBonus() : 1);
      const r0 = t === 'scythe' ? len * .55 : t === 'spear' ? len * .45 : t === 'axe' ? len * .5 : t === 'whip' ? 4 : t === 'gauntlets' ? 0 : 3;
      const shape = { dir, arm: HIT_ARM, r0, r1: len + (t === 'axe' ? 5 : 2), hook: t === 'scythe' ? 24 : t === 'axe' ? 10 : 0 };
      // Trace the full flexible centerline, from the first link to the tip.
      const whip=t==='whip' && d.id!=='plunge';
      if(whip){shape.chain=true;shape.arm=0;}
      const at = time => {
        if(whip)return whipWorldPose(f,d,time,len);
        return {x:f.x+dir*SHOULDER.x,y:f.y+upY+SHOULDER.y,a:moveAngle(d,time),ext:moveExt(d,time)};
      };
      out.push({ key:'main',shape,at,pose:at(Math.min(a.t,d.a1)) });
    }
    if (d.off || d.both) {
      const shape = { dir, arm: HIT_FAR_ARM, r0: 2, r1: OFF_DAGGER + 1, hook: 0 };
      const at = t => ({ x: f.x + dir * FAR_SHOULDER.x, y: f.y + upY + FAR_SHOULDER.y, a: moveAngle(d, t) + (d.both ? .35 : 0), ext: moveExt(d, t) });
      out.push({ key: 'off', shape, at, pose: at(Math.min(a.t, d.a1)) });
    }
    return out;
}


export function traceAttack(f,a,prevT,getBlades){
  const d=a.def;let whipFrame=null;
        if (d.shot) { /* no blade to trace */ } else if (a.t >= d.a0 && prevT <= d.a1) {
          // trace every blade from where it was last step to where it is now — hits land only where steel passes
          const pts = [];
          for (const b of getBlades()) {
            const previous=a.prev[b.key]||b.at(d.a0);
            sweep(previous,b.pose,b.shape,pts);
            if(b.shape.chain)whipFrame={attack:a,previous,shape:b.shape,len:d.blade};
            a.prev[b.key]=b.pose;
          }
          const bb = bbox(pts);
          f.atkBox = bb ? { pts, wx: (bb.x0 + bb.x1) / 2, y: (bb.y0 + bb.y1) / 2, w: bb.x1 - bb.x0, h: bb.y1 - bb.y0,
                          dmg: d.dmg, kb: d.kb, stop: d.stop, shake: d.shake, heavy: d.heavy, pogo: d.pogo, pull: d.pull, stun: d.stun, launch: d.launch, exec: d.exec, hit: a.hit } : null;
        } else f.atkBox = null;
  return whipFrame;
}
export function refreshWhip(f,whipFrame,whipWorldPose){
    // Refresh after movement so the hitbox matches the rendered chain.
    if(whipFrame&&f.atkBox&&f.atkBox.hit===whipFrame.attack.hit){
      const a=whipFrame.attack,pose=whipWorldPose(f,a.def,Math.min(a.t,a.def.a1),whipFrame.len);
      const pts=sweep(whipFrame.previous,pose,whipFrame.shape,[]),bb=bbox(pts);
      a.prev.main=pose;
      if(bb)Object.assign(f.atkBox,{pts,wx:(bb.x0+bb.x1)/2,y:(bb.y0+bb.y1)/2,w:bb.x1-bb.x0,h:bb.y1-bb.y0});
    }
}
