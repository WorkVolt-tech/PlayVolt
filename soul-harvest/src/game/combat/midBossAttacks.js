// Original Toad King, Artificer, Turret and Rime Troll attack definitions.
export function createMidBossAttacks(env){
 const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = env.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
 const toadking={
  attacks: {
    tongue: { heavy: true, windup: 520, active: 380, recover: 650, dmg: 14, pose: 'tongue',
      box: e => { const len = 280 * Math.min(1, e.prog * 2.2); return { x: e.wx + e.dir * (30 + len / 2), y: e.y - 2, w: len, h: 16 }; },
      move: e => { e.vx = 0; if (e.hitDone && !e.reeled) { e.reeled = true; env.reel(e,-e.dir*9,-3); } },
      onStart: e => { e.reeled = false; e.reelSeats=[]; } },
    flop: { heavy: true, windup: 560, active: 2000, recover: 800, dmg: 22, untilLand: true, pose: 'flop',
      onStart: e => { const dx = env.target(e).x - e.wx; e.vy = -13; e.vx = Math.max(-9, Math.min(9, dx / 24)); },
      box: e => (e.vy > 0 ? { x: e.wx, y: e.y, w: 70, h: 50 } : null),
      onLand: e => { if (e.state !== 'active') return; env.shockwave(e, 160, 16, '#9acc4a'); env.addPart(e.wx, e.y + e.h / 2, '#5a7a2a', 18, 5); e.state = 'recover'; e.stateT = 0;
        if (e.phase2 && !e.twice) { e.twice = true; e.again = true; } else e.twice = false; } },
    spit: { windup: 600, active: 250, recover: 650, dmg: 0, pose: 'tongue',
      onStart: e => { for (const off of [-80, 0, 80]) { const dx = env.target(e).x + off - e.wx, t = 50;
        env.shoot(e, 0, 0, { wx: e.wx + e.dir * 30, y: e.y - 8, vx: dx / t, vy: -(.2 * t) / 2 - .5, grav: .2, r: 7, dmg: 11, col: '#9acc4a', visual:'glob', life: 300,
          landEffect:'toadking:spit' }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); const A = toadking.attacks;
    if (e.again && e.onGround) { e.again = false; e.face(); e.begin(A.flop); return; }
    e.face();
    if (e.cool <= 0 && e.onGround) e.begin(dist < 300 && dist > 60 ? pick(e, [[A.tongue, 3], [A.flop, 2], [A.spit, 1]]) : pick(e, [[A.flop, 2], [A.spit, 2]]));
    else if (dist > 320) e.walk(e.type.speed);
  },
};
const turret={
  attacks: { bolt: { windup: 550, active: 60, recover: 400, dmg: 0, track: true,
    onStart: e => env.shoot(e, Math.atan2(env.target(e).y - 8 - e.y, env.target(e).x - e.wx), 4.4, { dmg: 11, r: 4, col: '#ffcc66' }) } },
  ai(e) { e.face(); e.vx = 0; if (e.cool <= 0 && Math.abs(env.target(e).x - e.wx) < 520) e.begin(turret.attacks.bolt); },
};
const artificer={
  attacks: {
    smash: { swing: true, heavy: true, windup: 650, active: 180, recover: 700, dmg: 20, pose: 'smash',
      box: e => e.strikeBox(70, 50, -6), onEnd: e => { env.shake(6); env.addPart(e.wx + e.dir * 44, e.y + e.h / 2, '#c8a050', 10, 4); } },
    turret: { windup: 600, active: 200, recover: 500, dmg: 0, pose: 'kneel',
      onStart: e => { const t=env.spawnTurret(e,e.wx+e.dir*40,e.y+e.h/2-15,{level:12,rise:0,alertT:30,cool:600}); env.addPart(t.wx, t.y, '#c8a050', 10, 3); } },
    arc: { heavy: true, windup: 500, active: 200, recover: 650, dmg: 0, pose: 'kneel',
      onStart: e => { const y = env.surfaceAt(env.target(e).x, env.target(e).y); env.hazard(e,{ x: env.target(e).x, top: y - 14, w: 360, h: 14, floor: y - 7, style: 'beam', warn: 800, active: 350, dmg: 17 }); } },
    bombs: { windup: 550, active: 300, recover: 600, dmg: 0, pose: 'throw',
      onStart: e => { for (const off of [-60, 40, 140]) { const dx = env.target(e).x + off * e.dir - e.wx, t = 48;
        env.shoot(e, 0, 0, { wx: e.wx, y: e.y - 20, vx: dx / t, vy: -(.22 * t) / 2 - .5, grav: .22, r: 6, dmg: 12, col: '#ffaa33', visual:'bomb', life: 300,
          landEffect:'artificer:bomb' }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = artificer.attacks;
    const turrets = env.turretCount();
    if (e.cool <= 0) e.begin(dist < 80 ? A.smash : pick(e, [[A.turret, turrets < (e.phase2 ? 2 : 1) ? 3 : 0], [A.arc, 3], [A.bombs, e.phase2 ? 3 : 0], [A.smash, dist < 150 ? 2 : 0]]));
    else if (dist > 260) e.walk(e.type.speed); else if (dist < 120 && dist > 70) e.vx = -e.dir * .7;
  },
};
const rimetroll={
  attacks: {
    boulder: { windup: 700, active: 300, recover: 650, dmg: 0, pose: 'heave',
      onStart: e => { const n = e.phase2 ? 2 : 1;
        for (let i = 0; i < n; i++) { const dx = env.target(e).x + (i ? (env.random() - .5) * 220 : 0) - e.wx, t = 52;
          env.shoot(e, 0, 0, { wx: e.wx, y: e.y - 40, vx: dx / t, vy: -(.24 * t) / 2 - .5, grav: .24, r: 13, dmg: 20, col: '#cfefff', visual:'ice', life: 300,
            landEffect:'rimetroll:boulder' }); } } },
    pound: { heavy: true, windup: 750, active: 160, recover: 800, dmg: 0, pose: 'pound',
      onStart: e => { env.shockwave(e, 170, 17, '#cfefff'); env.shake(12); const ceil = Math.max(env.cameraY(e), 90), n = e.phase2 ? 6 : 4;
        for (let i = 0; i < n; i++) { const x = env.target(e).x + (i - n / 2 + .5) * 90 + (env.random() - .5) * 30, fl = env.surfaceAt(x,env.target(e).y); env.hazard(e,{ x, top: ceil, w: 18, h: fl - ceil, floor: fl, ceil, style: 'icicle', warn: 750 + i * 110, active: 220, dmg: 15 }); } } },
    leap: { heavy: true, windup: 550, active: 2000, recover: 750, dmg: 22, untilLand: true, pose: 'leap',
      onStart: e => { const dx = env.target(e).x - e.wx; e.vy = -12; e.vx = Math.max(-9, Math.min(9, dx / 22)); },
      box: e => (e.vy > 0 ? { x: e.wx, y: e.y, w: 56, h: 66 } : null),
      onLand: e => { if (e.state !== 'active') return; env.shockwave(e, 120, 14, '#cfefff'); e.state = 'recover'; e.stateT = 0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = rimetroll.attacks;
    if (e.cool <= 0 && e.onGround) e.begin(dist < 110 ? pick(e, [[A.pound, 3], [A.leap, 1]]) : pick(e, [[A.boulder, 3], [A.leap, 2], [A.pound, 1]]));
    else if (dist > 160) e.walk(e.type.speed);
  },
};
 const groups={toadking,turret,artificer,rimetroll},byId=Object.create(null);
 for(const [id,type] of Object.entries(groups))for(const [key,a] of Object.entries(type.attacks)){
  if(id!=='turret')a.name=key;
  a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 function land(e,o){
  switch(o.landEffect){
   case 'toadking:spit':env.groundHazard(e,o.wx,'poison',16,{fromY:o.y-20,warn:80,active:2200,tick:600,dmg:6,w:60});return;
   case 'artificer:bomb':env.hazard(e,{x:o.wx,top:o.y-60,w:110,h:70,style:'nova',warn:350,active:180,dmg:16});return;
   case 'rimetroll:boulder':
    env.addPart(o.wx,o.y,'#cfefff',14,4);
    for(const a of [-2.6,-2.0,-1.1,-.5])env.shoot(e,a,4.2,{dmg:10,r:5,grav:.18,col:'#cfefff',visual:'ice',life:90},{wx:o.wx,y:o.y+4});
    return;
   default:throw Error('unknown mid boss landing effect');
  }
 }
 return {groups,byId,land};
}
