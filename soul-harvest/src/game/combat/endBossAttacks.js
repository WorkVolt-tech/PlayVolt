// Original Seraph, Soul Devourer and inherited Archivist/Sovereign attacks.
export function applyEndBossForce(e,p,kind){
 if(!p||p.dashing)return;
 if(kind==='gust'&&Math.abs(p.x-e.wx)<420)p.vx+=e.dir*.35;
 else if(kind==='devour'&&Math.abs(e.wx-p.x)<520)p.vx+=Math.sign(e.wx-p.x)*.55;
}
export function createEndBossAttacks(env,gravekeeper){
 if(!gravekeeper?.attacks||typeof gravekeeper.ai!=='function')throw Error('missing original Grave Keeper rules');
 const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = env.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
 function hoverTo(e, tx, ty, acc = .25, max = 3) {
  e.vx += Math.sign(tx - e.wx) * Math.min(acc, Math.abs(tx - e.wx) * .01); e.vy += Math.sign(ty - e.y) * Math.min(acc, Math.abs(ty - e.y) * .01);
  e.vx = Math.max(-max, Math.min(max, e.vx)); e.vy = Math.max(-max, Math.min(max, e.vy));
}

 const seraph={
  attacks: {
    pillars: { windup: 600, active: 200, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { if (e.phase2) { const dir = Math.sign(env.target(e).x - e.wx) || 1; for (let i = 0; i < 7; i++) env.groundHazard(e,e.wx + dir * (i - 1) * 110, 'pillar', 900, { warn: 650 + i * 170, active: 320, dmg: 20, w: 40 }); }
        else for (let i = -1; i <= 1; i++) env.groundHazard(e,env.target(e).x + i * 150, 'pillar', 900, { warn: 850, active: 380, dmg: 20, w: 44 }); } },
    dive: { heavy: true, windup: 700, active: 1600, recover: 1100, dmg: 24, untilLand: true, pose: 'dive',
      windupMove: e => { e.vy = -3; e.vx *= .8; },
      onStart: e => { const tx = env.target(e).x, ty = env.surfaceAt(env.target(e).x,env.target(e).y) - e.h / 2, d = Math.hypot(tx - e.wx, ty - e.y) || 1; e.dv = { vx: (tx - e.wx) / d * 13, vy: (ty - e.y) / d * 13, ty }; e.dir = Math.sign(tx - e.wx) || e.dir; },
      move: e => { e.vx = e.dv.vx; e.vy = e.dv.vy; if (e.y >= e.dv.ty - 2 || e.stateT > 1400) { e.y = e.dv.ty; e.vx = 0; e.vy = 0; env.shockwave(e, 120, 14, '#ffe6a0'); e.state = 'recover'; e.stateT = 0; } },
      box: e => ({ x: e.wx + e.dir * 10, y: e.y + 10, w: 40, h: 60 }) },
    gust: { windup: 650, active: 700, recover: 600, dmg: 0, pose: 'gust',
      onStart: e => { const rows = e.phase2 ? [-30, 0, 26] : [-28, 18], skip = Math.floor(env.random() * rows.length);
        rows.forEach((oy, i) => { if (i === skip && rows.length > 2) return; for (let k = 0; k < 3; k++) env.schedule(k*120,e,{kind:'seraphFeather',offset:oy}); }); },
      move: e => { e.vx = 0; e.vy = 0; env.force(e,'gust'); if (e.animT % 2 === 0) env.addPart(e.wx + e.dir * 40, e.y + (env.random() - .5) * 60, '#fff4d0', 1, 3); } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = seraph.attacks;
    if (e.state === 'chase') { e.orbit += .011; hoverTo(e, env.target(e).x + Math.cos(e.orbit) * 180, Math.min(env.target(e).y - 120, env.surfaceAt(env.target(e).x,env.target(e).y) - 150), .24, 2.6); }
    if (e.cool <= 0) e.begin(pick(e, [[A.pillars, 3], [A.dive, dist < 380 ? 3 : 1], [A.gust, 2]]));
  },
};
const devourer={
  attacks: {
    devour: { heavy: true, windup: 700, active: 1700, recover: 900, dmg: 34, pose: 'mouth',
      windupMove: e => { e.vx *= .85; hoverTo(e, e.wx, env.target(e).y - 14 * e.size, .5, 3.5); },     // sinks until its maw is level with you
      move: e => { e.vx = 0; e.vy = (env.target(e).y - 14 * e.size - e.y) * .1; env.force(e,'devour');
        if (e.animT % 2 === 0) env.addPart(env.target(e).x + (env.random() - .5) * 60, env.target(e).y + (env.random() - .5) * 40, '#b05aff', 1, 3); },
      box: e => ({ x: e.wx + e.dir * 38 * e.size, y: e.y + 14 * e.size, w: 70 * e.size, h: 54 * e.size }) },
    tentacles: { windup: 600, active: 200, recover: 700, dmg: 0, pose: 'eye',
      onStart: e => { const xs = e.phase2 ? [-240, -160, -80, 0, 80, 160, 240] : [-150, 0, 150, 300 * (env.random() < .5 ? -1 : 1)];
        xs.forEach((dx, i) => env.groundHazard(e,env.target(e).x + dx, 'tentacle', 150, { warn: 700 + (e.phase2 ? Math.abs(dx) * 1.6 : i * 90), active: 420, dmg: 22, w: 32 })); } },
    barrage: { windup: 650, active: 900, recover: 700, dmg: 0, pose: 'eye', track: true,
      onStart: e => { const waves = e.phase2 ? 4 : 3;
        for (let w = 0; w < waves; w++) env.schedule(w*260,e,{kind:'devourBarrage'}); },
      move: e => { e.vx *= .9; e.vy *= .9; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = devourer.attacks;
    hoverTo(e, env.target(e).x + (e.wx > env.target(e).x ? 150 : -150), env.surfaceAt(env.target(e).x,env.target(e).y) - 140 + Math.sin(e.animT * .03) * 16, .12, 1.6);
    if (e.cool <= 0) e.begin(dist < 260 ? pick(e, [[A.devour, 3], [A.tentacles, 2], [A.barrage, 1]]) : pick(e, [[A.barrage, 3], [A.tentacles, 3], [A.devour, 1]]));
    if (e.phase2 && e.cool > 300) e.cool = 300;                          // phase 2: no rest between attacks
  },
};
 const archiveSeal={name:'seal of silence',windup:850,active:160,recover:1000,dmg:0,onStart:e=>{const x=env.target(e).x;for(let i=-2;i<=2;i++)env.groundHazard(e,x+i*95,'bones',110,{warn:650+Math.abs(i)*180,active:400,dmg:26,w:42});}};
const archivePages={name:'falling pages',windup:650,active:160,recover:850,dmg:0,onStart:e=>{const a=Math.atan2(env.target(e).y-e.y,env.target(e).x-e.wx);for(let i=-3;i<=3;i++)env.shoot(e,a+i*.19,4.7,{dmg:19,col:'#e8d29f',r:6});}};
const throneLanes={name:'empty throne decree',windup:1000,active:180,recover:1100,dmg:0,onStart:e=>{const x=env.target(e).x;for(let i=-3;i<=3;i++)if(i!==1)env.groundHazard(e,x+i*85,'tentacle',150,{warn:850,active:450,dmg:32,w:48});}};
const crownBurst={name:'shattered crown',windup:800,active:120,recover:900,dmg:0,onStart:e=>{for(let i=0;i<12;i++)env.shoot(e,i*Math.PI/6,4.8,{dmg:22,col:'#ffd17a',r:7});}};
 const archivist={attacks:{...gravekeeper.attacks,archiveSeal,archivePages},ai(e,dt){if(e.cool<=0&&Math.abs(env.target(e).x-e.wx)<500){e.echoTurn=(e.echoTurn||0)+1;if(e.phase2||e.echoTurn%2===0){e.begin(e.echoTurn%2===0?archiveSeal:archivePages);return;}}gravekeeper.ai(e,dt);}};
 const sovereign={attacks:{...devourer.attacks,throneLanes,crownBurst},ai(e,dt){if(e.cool<=0){e.echoTurn=(e.echoTurn||0)+1;if(e.phase2||e.echoTurn%2===0){e.begin(e.echoTurn%2===0?throneLanes:crownBurst);return;}}devourer.ai(e,dt);}};
 const groups={seraph,devourer,archivist,sovereign},byId=Object.create(null);
 for(const id of ['seraph','devourer'])for(const [key,a] of Object.entries(groups[id].attacks)){
  a.name=key;a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 for(const [id,entries] of [['archivist',{archiveSeal,archivePages}],['sovereign',{throneLanes,crownBurst}]])for(const [key,a] of Object.entries(entries)){
  a.attackId=id+':'+key;byId[a.attackId]=a;
 }
 function execute(e,event){
  if(!['seraphFeather','devourBarrage'].includes(event.kind))throw Error('unknown end boss event');
  if(e.dead)return;
  const p=env.target(e);if(!p)return;
  if(event.kind==='seraphFeather'){
   if(![-30,0,26,-28,18].includes(event.offset))throw Error('invalid feather row');
   env.shoot(e,0,0,{wx:e.wx+e.dir*20,y:p.y+event.offset,vx:e.dir*6.5,vy:0,r:6,dmg:13,col:'#ffe6a0',visual:'feather',life:160});
  }else for(let i=0;i<4;i++){
   const a=Math.atan2(p.y-e.y,p.x-e.wx)+(i-1.5)*.45;
   env.shoot(e,a,3.4,{dmg:13,r:6,col:'#b05aff',homing:.025,visual:'soul',life:260});
  }
 }
 return {groups,byId,execute};
}
