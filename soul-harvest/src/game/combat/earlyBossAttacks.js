// Original Road Warden, Hollow Stag and Grave Keeper attacks and phase AI.
// All rendering, projectile, summon and terrain effects use explicit adapters.
const lerp=(a,b,t)=>a+(b-a)*t;
export function createEarlyBossAttacks(env){
 const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = env.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
 const roadwarden={
  attacks: {
    chop: { swing: true, heavy: true, windup: 760, active: 180, recover: 720, dmg: 20, pose: 'chop',
      box: e => e.strikeBox(74, 56, -10), onStart: e => { e.vx = e.dir * 3; },
      onEnd: e => { env.shake(6); env.addPart(e.wx + e.dir * 50, e.y + e.h / 2, '#8a7a6a', 10, 4); } },
    lantern: { windup: 600, active: 300, recover: 700, dmg: 0, pose: 'throw',
      onStart: e => { const dx = env.target(e).x - e.wx, t = 46;
        env.shoot(e, 0, 0, { wx: e.wx + e.dir * 10, y: e.y - 20, vx: dx / t, vy: -(.22 * t) / 2 - 1, grav: .22, r: 6, dmg: 12, col: '#ffaa33', life: 300,
          landEffect:'roadwarden:lantern' }); } },
    charge: { heavy: true, windup: 600, active: 650, recover: 850, dmg: 18, pose: 'charge',
      move: e => { e.vx = e.dir * 7.5; if (e.animT % 3 === 0) env.addPart(e.wx - e.dir * 12, e.y + e.h / 2, '#6a5a4a', 2, 2); },
      box: e => ({ x: e.wx + e.dir * 10, y: e.y, w: 36, h: 52 }) },
    whirl: { heavy: true, windup: 650, active: 1300, recover: 900, dmg: 16, pose: 'whirl',
      move: e => { e.vx = e.dir * 2.2; if (e.hitDone && (e.whirlT = (e.whirlT || 0) + 16) > 420) { e.hitDone = false; e.attackContacts=Object.create(null); e.whirlT = 0; } if (e.animT % 2 === 0) env.addPart(e.wx + Math.cos(e.animT * .5) * 40, e.y - 6, '#c8c8d0', 1, 2); },
      box: e => ({ x: e.wx, y: e.y - 4, w: 96, h: 40 }) },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); e.face(); const A = roadwarden.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? (e.phase2 && env.random() < .35 ? A.whirl : A.chop) : dist > 150 && Math.abs(dy) < 30 ? pick(e, [[A.charge, 2], [A.lantern, 2]]) : e.phase2 ? pick(e, [[A.whirl, 1], [A.lantern, 1]]) : A.lantern);
    else if (dist > 70) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
};
const hollowstag={
  attacks: {
    ram: { heavy: true, windup: 650, active: 900, recover: 850, dmg: 20, pose: 'ram',
      windupMove: e => { e.vx = 0; if (e.animT % 5 === 0) env.addPart(e.wx - e.dir * 20, e.y + e.h / 2, '#5a4a2a', 2, 2); },
      move: e => { e.vx = e.dir * 9; if (e.animT % 2 === 0) env.addPart(e.wx - e.dir * 30, e.y + e.h / 2, '#6a5a3a', 2, 2);
        if (e.stuck === e.wx) { e.state = 'recover'; e.stateT = 0; env.shake(8); } e.stuck = e.wx; },
      box: e => ({ x: e.wx + e.dir * 26 * e.size, y: e.y - 6, w: 60 * e.size, h: 54 * e.size }),
      onEnd: e => { if (e.phase2 && !e.doubled) { e.doubled = true; e.dir = -e.dir; e.cool = 0; e.again = true; } else e.doubled = false; } },
    stomp: { heavy: true, windup: 750, active: 150, recover: 800, dmg: 0, pose: 'rear',
      onStart: e => { env.shockwave(e, 190, 18, '#9aff6a'); env.addPart(e.wx + e.dir * 20, e.y + e.h / 2, '#5a4a2a', 14, 5); } },
    toss: { heavy: true, windup: 420, active: 220, recover: 650, dmg: 18, pose: 'toss',
      box: e => ({ x: e.wx + e.dir * 24, y: e.y - e.h * .9, w: 80, h: 70 }) },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); const A = hollowstag.attacks;
    if (e.again) { e.again = false; e.begin(A.ram); e.dir = Math.sign(env.target(e).x - e.wx) || e.dir; return; }   // phase 2: wheels around and charges back
    e.face();
    if (e.cool <= 0) e.begin(dy < -40 && dist < 90 ? A.toss : dist < 110 ? pick(e, [[A.stomp, 2], [A.toss, 1]]) : pick(e, [[A.ram, 3], [A.stomp, 1]]));
    else if (dist > 140) e.walk(e.type.speed); else if (dist < 70) e.vx = -e.dir * .8;
  },
};
const gravekeeper={
  attacks: {
    swing: { swing: true, heavy: true, windup: 620, active: 190, recover: 650, dmg: 18, pose: 'swing',
      box: e => e.strikeBox(70, 50, -6), onStart: e => { e.vx = e.dir * 2.5; } },
    clods: { windup: 550, active: 300, recover: 650, dmg: 0, pose: 'scoop',
      onStart: e => { for (const off of [-70, 0, 70]) { const dx = env.target(e).x + off - e.wx, t = 44;
        env.shoot(e, 0, 0, { wx: e.wx + e.dir * 12, y: e.y - 10, vx: dx / t, vy: -(.22 * t) / 2 - .5, grav: .22, r: 6, dmg: 11, col: '#6a5a3a', visual:'clod', life: 240,
          landEffect:'gravekeeper:clod' }); } } },
    burrow: { heavy: true, windup: 520, active: 1200, recover: 700, dmg: 0, pose: 'dig',
      onStart: e => { e.hidden = true; env.addPart(e.wx, e.y + e.h / 2, '#5a4a2a', 14, 4); },
      move: (e, p) => { e.vx = 0; if (p < .62) e.wx = lerp(e.wx, env.target(e).x, .09); e.mound = p;
        if (e.animT % 3 === 0) env.addPart(e.wx + (env.random() - .5) * 20, e.y + e.h / 2, '#5a4a2a', 1, p < .62 ? 1.5 : 3); },
      onEnd: e => { e.hidden = false; e.mound = 0; e.face(); env.shake(8);
        env.addPart(e.wx, e.y + e.h / 2, '#5a4a2a', 22, 6); env.shockwave(e, 64, 20, '#8a7a5a');
        if (e.phase2 && env.minionCount() < 2) for (const s of [-1, 1]) env.summon('skeleton', e.wx + s * 70, e.y + e.h / 2 - env.type('skeleton').h / 2).rise = 450; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = gravekeeper.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? pick(e, [[A.swing, 3], [A.burrow, 1]]) : pick(e, [[A.clods, 3], [A.burrow, 2]]));
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
};
 const groups={roadwarden,hollowstag,gravekeeper},byId=Object.create(null);
 for(const [id,type] of Object.entries(groups))for(const [key,a] of Object.entries(type.attacks)){
  a.name=key;a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 function land(e,o){
  switch(o.landEffect){
   case 'roadwarden:lantern':env.groundHazard(e,o.wx,'fire',18,{fromY:o.y-20,warn:60,active:2600,tick:500,dmg:7,w:70});return;
   case 'gravekeeper:clod':env.addPart(o.wx,o.y,'#5a4a2a',6,3);return;
   default:throw Error('unknown early boss landing effect');
  }
 }
 return {groups,byId,land};
}
