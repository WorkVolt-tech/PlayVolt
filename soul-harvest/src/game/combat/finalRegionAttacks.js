// Original Bog Mother, Clockwork Knight and Frost Wraith attacks and phase AI.
export function createFinalRegionAttacks(env){
 const lerp=(a,b,t)=>a+(b-a)*t;
 const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = env.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
 function hoverTo(e, tx, ty, acc = .25, max = 3) {
  e.vx += Math.sign(tx - e.wx) * Math.min(acc, Math.abs(tx - e.wx) * .01); e.vy += Math.sign(ty - e.y) * Math.min(acc, Math.abs(ty - e.y) * .01);
  e.vx = Math.max(-max, Math.min(max, e.vx)); e.vy = Math.max(-max, Math.min(max, e.vy));
}

 const bogmother={
  attacks: {
    submerge: { windup: 500, active: 700, recover: 450, dmg: 0, pose: 'sink',
      onStart: e => { e.hidden = true; e.dest = Math.max(80, Math.min(env.width() - 80, env.target(e).x + (env.target(e).x > e.wx ? 170 : -170))); env.addPart(e.wx, e.y + e.h / 2, '#5a7a2a', 14, 4); },
      move: (e, p) => { e.vx = 0; e.wx = lerp(e.wx, e.dest, .08); if (e.animT % 3 === 0) env.addPart(e.wx, e.y + e.h / 2, '#7a9a3a', 1, 2); },
      onEnd: e => { e.hidden = false; e.face(); env.addPart(e.wx, e.y + e.h / 2, '#7a9a3a', 18, 5); env.shockwave(e, 70, 14, '#9acc4a'); } },
    lob: { windup: 650, active: 300, recover: 650, dmg: 0, pose: 'cast',
      onStart: e => { const n = e.phase2 ? 5 : 3;
        for (let i = 0; i < n; i++) { const tx = env.target(e).x + (i - (n - 1) / 2) * 90, dx = tx - e.wx, t = 55, vx = dx / t, vy = -(.18 * t) / 2 - 1;
          env.shoot(e, 0, 0, { wx: e.wx + e.dir * 14, y: e.y - 30, vx, vy, grav: .18, r: 7, dmg: 12, col: '#9acc4a', visual:'glob', life: 400,
            landEffect:'bogmother:lob' }); } } },
    tendrils: { heavy: true, windup: 600, active: 200, recover: 800, dmg: 0, pose: 'cast',
      onStart: e => { const dir = Math.sign(env.target(e).x - e.wx) || e.dir;
        for (let i = 1; i <= 7; i++) env.groundHazard(e,e.wx + dir * (50 + i * 70), 'tendril', 90, { fromY: e.y, warn: 350 + i * 130, active: 300, dmg: 17, w: 28 });
        if (e.phase2 && env.minionCount() < 2) env.summon('ghost', e.wx - dir * 60, e.y - 60).rise = 0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = bogmother.attacks;
    if (e.cool <= 0) e.begin(dist < 90 ? A.submerge : pick(e, [[A.lob, 3], [A.tendrils, 3], [A.submerge, 2]]));
    else if (dist > 260) e.walk(e.type.speed); else if (dist < 120) e.vx = -e.dir * e.type.speed;
  },
};
const clockwork={
  attacks: {
    charge: { heavy: true, windup: 750, active: 950, recover: 1400, dmg: 24, pose: 'charge',
      windupMove: e => { e.vx = -e.dir * .6; if (e.animT % 2 === 0) env.addPart(e.wx - e.dir * 20, e.y - 20, '#e8e0d0', 1, 2); },
      move: (e, p) => { e.vx = e.dir * 10.5; if (e.animT % 2 === 0) env.addPart(e.wx - e.dir * 20, e.y + 30, '#c8a050', 2, 3);
        if (e.stuck === e.wx) { e.state = 'recover'; e.stateT = 0; env.shake(8); } e.stuck = e.wx; },
      box: e => ({ x: e.wx + e.dir * 30 * e.size, y: e.y - 4, w: 70 * e.size, h: 50 * e.size }),
      onEnd: () => {}, recoverMove: e => { if (e.animT % 3 === 0) env.addPart(e.wx + (env.random() - .5) * 30, e.y - 30, '#ffffff', 1, 2); } },   // overheated: steam pours off it
    saws: { windup: 600, active: 300, recover: 600, dmg: 0, pose: 'throw',
      onStart: e => { const n = e.phase2 ? 3 : 2;
        for(let i=0;i<n;i++)env.schedule(i*260,e,{kind:'clockworkSaw',index:i}); } },
    thrust: { swing: true, heavy: true, windup: 520, active: 170, recover: 600, dmg: 22, pose: 'thrust',
      box: e => e.strikeBox(96 * e.size, 30, -8), onStart: e => { e.vx = e.dir * 5; } },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); e.face(); const A = clockwork.attacks;
    if (e.phase2 && (e.ventT = (e.ventT || 0) - 16) <= 0) {             // phase 2: vents hiss open under the floor
      e.ventT = 2600; for (let i = 0; i < 3; i++) env.groundHazard(e,env.target(e).x + (i - 1) * 160 + (env.random() - .5) * 40, 'steam', 110, { warn: 900, active: 500, dmg: 14, w: 30 });
    }
    if (e.cool <= 0) e.begin(dist < 100 ? A.thrust : Math.abs(dy) < 40 && dist > 160 ? pick(e, [[A.charge, 3], [A.saws, 2]]) : A.saws);
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
};
const frostwraith={
  attacks: {
    storm: { windup: 600, active: 200, recover: 700, dmg: 0, pose: 'raise',
      onStart: e => { const n = e.phase2 ? 9 : 6, ceil = Math.max(env.cameraY(e), 90);
        for (let i = 0; i < n; i++) { const x = i === 0 ? env.target(e).x : env.target(e).x + (i - n / 2) * 70 + (env.random() - .5) * 30;
          const fl = env.surfaceAt(x,env.target(e).y); env.hazard(e,{ x, top: ceil, w: 18, h: fl - ceil, floor: fl, ceil, style: 'icicle', warn: 900 + (i % 3) * 160, active: 220, dmg: 16 }); } } },
    beam: { heavy: true, windup: 300, active: 1400, recover: 700, dmg: 0, pose: 'beam',
      onStart: e => { const rows = e.phase2 ? [env.target(e).y - 12, env.target(e).y + 12] : [env.target(e).y - 6];
        for (const y of rows) env.hazard(e,{ x: e.wx + e.dir * 520, top: y - 7, w: 1000, h: 14, floor: y, style: 'beam', warn: 850, active: 450, dmg: 18 }); },
      move: e => { e.vx = 0; e.vy = 0; } },
    blink: { windup: 450, active: 350, recover: 700, dmg: 0, pose: 'blink',
      onStart: e => { env.addPart(e.wx, e.y, '#cfefff', 18, 4); e.hidden = true; },
      move: (e, p) => { if (p > .5 && e.hidden) { e.hidden = false; e.wx = env.target(e).x + (env.random() < .5 ? -1 : 1) * 70; e.y = env.target(e).y - 20; e.face(); env.addPart(e.wx, e.y, '#cfefff', 18, 4);
        env.hazard(e,{ x: e.wx, top: e.y - 60, w: 200, h: 120, style: 'nova', warn: 520, active: 200, dmg: 20 }); } },
      onEnd: e => { e.hidden=false; e.hiddenT=0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = frostwraith.attacks;
    e.orbit += .01; hoverTo(e, env.target(e).x + Math.cos(e.orbit) * 220, env.target(e).y - 70 + Math.sin(e.orbit * 1.7) * 30, .2, 2.2);
    if (e.cool <= 0) e.begin(dist < 120 ? pick(e, [[A.blink, 1], [A.storm, 1]]) : pick(e, [[A.storm, 3], [A.beam, 3], [A.blink, 2]]));
  },
};
 const groups={bogmother,clockwork,frostwraith},byId=Object.create(null);
 for(const [id,type] of Object.entries(groups))for(const [key,a] of Object.entries(type.attacks)){
  a.name=key;a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 function execute(e,event){
  if(event.kind!=='clockworkSaw'||!Number.isInteger(event.index)||event.index<0||event.index>2)throw Error('unknown clockwork event');
  if(e.dead)return;
  env.shoot(e,0,0,{wx:e.wx+e.dir*20,y:e.y-10,vx:e.dir*(4+event.index*.6),vy:-3,grav:.4,roll:true,spin:true,r:11,dmg:16,col:'#c8a050',visual:'saw',life:260});
 }
 function land(e,o){
  if(o.landEffect!=='bogmother:lob')throw Error('unknown final region landing');
  env.groundHazard(e,o.wx,'poison',16,{fromY:o.y-20,warn:80,active:2600,tick:600,dmg:6,w:64});
 }
 return {groups,byId,execute,land};
}
