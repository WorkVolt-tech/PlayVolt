// Original Mirror Knight, Thornwing and Bone Colossus combat.
// Deferred strikes carry data instead of unserializable timer closures.
export function createLateBossAttacks(env){
 const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = env.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
 function hoverTo(e, tx, ty, acc = .25, max = 3) {
  e.vx += Math.sign(tx - e.wx) * Math.min(acc, Math.abs(tx - e.wx) * .01); e.vy += Math.sign(ty - e.y) * Math.min(acc, Math.abs(ty - e.y) * .01);
  e.vx = Math.max(-max, Math.min(max, e.vx)); e.vy = Math.max(-max, Math.min(max, e.vy));
}

 const mirrorknight={
  attacks: {
    slash: { swing: true, heavy: true, windup: 520, active: 160, recover: 600, dmg: 20, pose: 'slash',
      box: e => e.strikeBox(66, 48, -8), onStart: e => { e.vx = e.dir * 4; },
      onWindup: e => { if (e.phase2 && env.random() < .5) { env.addPart(e.wx, e.y, '#bfe6ff', 14, 4); e.wx = Math.max(40, Math.min(env.width() - 40, env.target(e).x - env.target(e).dir * 50)); e.face(); env.addPart(e.wx, e.y, '#bfe6ff', 14, 4); } } },
    phantoms: { windup: 600, active: 300, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { const n = e.phase2 ? 3 : 2, y = env.surfaceAt(env.target(e).x, env.target(e).y) - 20, from = Math.sign(e.wx - env.target(e).x) || 1;
        for(let i=0;i<n;i++)env.schedule(i*420,e,{kind:'mirrorPhantom',y,from}); } },
    lance: { heavy: true, windup: 350, active: 300, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { const y = env.target(e).y - 6; env.hazard(e,{ x: e.wx + e.dir * 450, top: y - 7, w: 900, h: 14, floor: y, style: 'beam', warn: 750, active: 380, dmg: 18 }); } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = mirrorknight.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? A.slash : pick(e, [[A.phantoms, 3], [A.lance, 2], [A.slash, dist < 200 ? 2 : 0]]));
    else if (dist > 110) e.walk(e.type.speed);
  },
};
const thornwing={
  attacks: {
    swoop: { heavy: true, windup: 650, active: 1100, recover: 600, dmg: 20,
      windupMove: (e, p) => { e.vy = -2.2; e.vx = -e.dir * 1.2; },
      onStart: e => { e.sw = { x0: e.wx, y0: e.y, dir: e.dir, len: Math.max(260, Math.min(760, 2 * Math.abs(env.target(e).x - e.wx))), depth: Math.max(80, Math.min(300, env.target(e).y - e.y + 4)) }; },
      move: (e, p) => { const s = e.sw; e.vx = 0; e.vy = 0; e.wx = s.x0 + s.dir * s.len * p; e.y = s.y0 + Math.sin(p * Math.PI) * s.depth; if (e.animT % 2 === 0) env.addPart(e.wx, e.y, '#6a8a2a', 1, 2); },
      box: e => ({ x: e.wx, y: e.y, w: 70 * e.size, h: 34 * e.size }) },
    volley: { windup: 700, active: 400, recover: 650, dmg: 0, track: true,
      onStart: e => { const n = e.phase2 ? 9 : 6, base = Math.atan2(env.target(e).y - e.y, env.target(e).x - e.wx);
        for (let i = 0; i < n; i++) env.shoot(e, base + (i - (n - 1) / 2) * .17, 4.6, { dmg: 13, r: 5, col: '#9acc4a', visual:'thorn' });
        if(e.phase2)env.schedule(380,e,{kind:'thornFollowup'}); } },
    roots: { heavy: true, windup: 500, active: 200, recover: 900, dmg: 0,
      onStart: e => { const px = env.target(e).x, n = e.phase2 ? 5 : 3, gap = e.phase2 ? 110 : 140;
        for (let i = 0; i < n; i++) { const x = px + (i - (n - 1) / 2) * gap; env.groundHazard(e,x, 'roots', 80, { warn: 750 + Math.abs(i - (n - 1) / 2) * 120, active: 380, dmg: 18, w: 30 }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face();
    e.orbit += .012; hoverTo(e, env.target(e).x + Math.cos(e.orbit) * 200, env.target(e).y - 160 + Math.sin(e.orbit * 2) * 20, .22, 2.6);
    const A = thornwing.attacks;
    if (e.cool <= 0) e.begin(dist > 120 && dist < 420 ? pick(e, [[A.swoop, 4], [A.volley, 3], [A.roots, 3]]) : pick(e, [[A.volley, 1], [A.roots, 1]]));
  },
};
const colossus={
  attacks: {
    smash: { heavy: true, windup: 850, active: 160, recover: 800, dmg: 26, pose: 'smash',
      box: e => e.strikeBox(120, 70, 20),
      onStart: e => { env.shockwave(e,230,16,'#e8dcc0',{wx:e.wx+e.dir*80,y:e.y,h:e.h,type:e.type}); e.ring = { r: 0, max: 230, col: '#e8dcc0', life: 260 }; env.addPart(e.wx + e.dir * 90, e.y + e.h / 2, '#a89880', 14, 5); } },
    sweep: { heavy: true, windup: 650, active: 260, recover: 700, dmg: 20, pose: 'sweep',
      box: e => ({ x: e.wx + e.dir * 60, y: e.y + e.h / 2 - 14, w: 190, h: 26 }) },
    rain: { windup: 800, active: 100, recover: 900, dmg: 0, pose: 'roar',
      onStart: e => { env.shake(10); const n = e.phase2 ? 8 : 5;
        for (let i = 0; i < n; i++) { const x = i === 0 ? env.target(e).x : env.target(e).x + (env.random() - .5) * 520; env.groundHazard(e,x, 'bones', 30, { warn: 800 + i * 140, active: 140, dmg: 16, w: 36 }); }
        if (e.phase2 && env.minionCount() < 2) for (const s of [-1, 1]) env.summon('skeleton', e.wx + s * 90, e.y + e.h / 2 - env.type('skeleton').h / 2).rise = 450; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = colossus.attacks;
    if (e.cool <= 0) e.begin(dist < 110 ? pick(e, [[A.smash, 3], [A.sweep, 2]]) : dist < 210 ? pick(e, [[A.sweep, 2], [A.rain, 1], [A.smash, 1]]) : A.rain);
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.4 : 1));
  },
};
 const groups={mirrorknight,thornwing,colossus},byId=Object.create(null);
 for(const [id,type] of Object.entries(groups))for(const [key,a] of Object.entries(type.attacks)){
  a.name=key;a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 function execute(e,event){
  if(!['mirrorPhantom','thornFollowup'].includes(event.kind))throw Error('unknown late boss event');
  if(e.dead)return;
  const p=env.target(e);if(!p)return;
  if(event.kind==='mirrorPhantom'){
   env.shoot(e,0,0,{wx:p.x+event.from*380,y:event.y,vx:-event.from*7.5,vy:0,r:14,dmg:16,col:'#bfe6ff',visual:'phantom',life:120});
  }else{
   const b=Math.atan2(p.y-e.y,p.x-e.wx);
   for(let i=0;i<5;i++)env.shoot(e,b+(i-2)*.22,4.2,{dmg:12,r:5,col:'#9acc4a',visual:'thorn'});
  }
 }
 return {groups,byId,execute};
}
