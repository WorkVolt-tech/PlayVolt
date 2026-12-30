// Original regional signatures with explicit trusted runtime adapters.
export function createRegionalAttacks(env){
const dm = (e, n) => Math.round(n * (e.dmgMul || 1));
const aim = (e, yOff = -10) => Math.atan2(env.target(e).y + yOff - e.y, env.target(e).x - e.wx);
function shot(e, ang, speed, o) { env.emit(e,{ wx: e.wx + Math.cos(ang) * 14, y: e.y - 6 + Math.sin(ang) * 14, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, col: '#ffffff', life: 220, homing: 0, elem: e.type.elem, ...o, dmg: dm(e, o.dmg || 10) }); }
function zone(e, x, y, o) { env.emit(e,{ wx: x, y, vx: 0, vy: 0, r: 12, col: '#ffffff', life: 18, homing: 0, elem: e.type.elem, ...o, dmg: dm(e, o.dmg || 10) }); }
const feetOf = e => e.y + e.h / 2, pFeet = e => env.target(e).y + env.target(e).h / 2;

function eruptLine(e, n, step, dmg, col) {
  const dir = Math.sign(env.target(e).x - e.wx) || e.dir, y = feetOf(e) - 12, x0 = e.wx;
  for(let i=0;i<n;i++)env.schedule(i*90,e,{kind:'eruption',x:x0+dir*(40+i*step),y,dmg,col});
}
const markPlayer = (spread = [0]) => e => { e.marks = spread.map(o => ({ x: env.target(e).x + o, y: pFeet(e) - 4 })); };
const lob = (e, dist, o) => { const dir = Math.sign(env.target(e).x - e.wx) || e.dir, v = Math.sqrt(Math.max(40, dist) * .22); shot(e, dir > 0 ? -Math.PI / 4 : -3 * Math.PI / 4, v, { grav: .22, life: 300, ...o }); };

const SIG = {
  // ── skeletons ──
  bramble_husk: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 230, atk: { windup: 600, active: 60, recover: 500, dmg: 0, heavy: true, onStart: e => eruptLine(e, 5, 40, 11, '#6a9a3a') } },   // Root Snare
  crypt_ghoul: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 200, atk: { windup: 420, active: 900, recover: 500, dmg: 12, untilLand: true,                  // Pounce
    onStart: e => { e.vy = -7; e.vx = (Math.sign(env.target(e).x - e.wx) || e.dir) * 6.5; }, box: e => ({ x: e.wx + e.dir * 6, y: e.y, w: 30, h: 32 }),
    onLand: e => { if (e.state === 'active') { e.state = 'recover'; e.stateT = 0; env.addPart(e.wx, feetOf(e), '#6a6a5a', 6, 3); } } } },
  rot_walker: { when: (e, t) => e.onGround && t.dist < 300, atk: { windup: 650, active: 60, recover: 600, dmg: 0,                                       // Bile Lob
    onStart: e => { const dd = Math.abs(env.target(e).x - e.wx); for (const m of [.8, 1, 1.2]) lob(e, dd * m, { r: 7, dmg: 8, col: '#9acc33', landEffect:'bilePool' }); } } },
  tinker_bones: { when: (e, t) => e.onGround && t.dist < 340 && Math.abs(t.dy) < 40, atk: { windup: 520, active: 60, recover: 500, dmg: 0,             // Saw Toss
    onStart: e => shot(e, (Math.sign(env.target(e).x - e.wx) || e.dir) > 0 ? -.3 : Math.PI + .3, 4.5, { grav: .3, roll: true, spin: true, r: 8, dmg: 11, col: '#d8b070', life: 170, visual:{kind:'saw',col:'#d8b070'} }) } },
  frost_skeleton: { when: (e, t) => t.dist < 320, atk: { windup: 520, active: 60, recover: 500, dmg: 0,                                                 // Ice Shards
    onStart: e => { const a = aim(e); for (const o of [-.15, 0, .15]) shot(e, a + o, 5, { r: 5, dmg: 9, col: '#bfeaff', visual:{kind:'needle',col:'#dff4ff'} }); } } },
  void_husk: { when: (e, t) => t.dist < 280, atk: { windup: 750, active: 60, recover: 600, dmg: 0, heavy: true, onWindup: markPlayer(),                 // Void Grasp: pulls you in, then bursts
    windupMove: (e) => { e.vx *= .7; if (e.marks && env.target(e).onGround) env.target(e).vx += Math.sign(e.marks[0].x - env.target(e).x) * .35; },
    onStart: e => { const m = e.marks[0]; zone(e, m.x, m.y - 14, { r: 26, dmg: 13, col: '#a050ff', life: 16, visual:{kind:'rift',col:'#a050ff'} }); }, telegraph:{kind:'markFx',col:'#a050ff'} } },

  // ── bats ──
  briar_bat: { when: (e, t) => t.d2 < 320, atk: { windup: 450, active: 60, recover: 500, dmg: 0,                                                        // Thorn Volley
    onStart: e => { const a = aim(e); for (const o of [-.2, 0, .2]) shot(e, a + o, 4.5, { r: 4, dmg: 7, col: '#9ac85a', visual:{kind:'needle',col:'#9ac85a'} }); } } },
  plague_bat: { when: (e, t) => t.d2 < 260, atk: { windup: 400, active: 60, recover: 600, dmg: 0,                                                                     // Plague Cloud
    onStart: e => { const a = aim(e); for (const o of [-.4, 0, .4]) shot(e, a + o, 1.1, { r: 14, dmg: 6, col: 'rgba(160,210,60,.8)', life: 200, visual:{kind:'cloud',col:'rgba(150,200,60,1)'} }); } } },
  brass_bat: { when: (e, t) => t.d2 < 220, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                                       // Rivet Ring
    onStart: e => { for (let i = 0; i < 8; i++) shot(e, i / 8 * Math.PI * 2, 4, { r: 4, dmg: 7, col: '#ffd27a' }); } } },
  frost_bat: { when: (e, t) => Math.abs(t.dx) < 90 && t.dy > 40, atk: { windup: 350, active: 60, recover: 500, dmg: 0,                                                // Icicle Drop
    onStart: e => { for (const o of [-14, 0, 14]) env.emit(e,{ wx: e.wx + o, y: e.y + 10, vx: 0, vy: 2, grav: .35, r: 5, dmg: dm(e, 9), col: '#dff4ff', life: 160, homing: 0, elem: e.type.elem, visual:{kind:'needle',col:'#dff4ff'} }); } } },
  void_bat: { when: (e, t) => t.d2 < 300, atk: { windup: 450, active: 300, recover: 500, dmg: 10,                                                       // Blink Bite: vanishes, reappears behind you
    onStart: e => { env.addPart(e.wx, e.y, '#a050ff', 8, 3); e.wx = env.target(e).x - env.target(e).dir * 40; e.y = env.target(e).y - 12; env.addPart(e.wx, e.y, '#a050ff', 8, 3); },
    move: e => { e.vx = Math.sign(env.target(e).x - e.wx) * 5; e.vy = Math.sign(env.target(e).y - 8 - e.y) * 2; }, box: e => ({ x: e.wx, y: e.y, w: 24, h: 20 }) } },

  // ── ghosts ──
  forest_wisp: { when: (e, t) => t.d2 < 320, atk: { windup: 550, active: 60, recover: 600, dmg: 0,                                                      // Spore Orbs
    onStart: e => { const a = aim(e); for (const o of [-.5, 0, .5]) shot(e, a + o, 2, { r: 6, dmg: 8, col: '#9aff8a', homing: .03, life: 260 }); } } },
  bog_wisp: { when: (e, t) => t.d2 < 300, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                                       // Bubble Burst
    onStart: e => { const a = aim(e); for (let i = 0; i < 5; i++) shot(e, a + (i - 2) * .22, 1.4 + i * .15, { r: 7, dmg: 6, col: '#c8ff88', life: 240, visual:{kind:'bubble',col:'#c8ff88'} }); } } },
  spark_wisp: { when: (e, t) => t.d2 < 360, atk: { windup: 600, active: 60, recover: 500, dmg: 0, onWindup: e => { e.marks = [{ x: env.target(e).x, y: env.target(e).y - 8 }]; },   // Spark Arc: aims, then a fast bolt
    onStart: e => { const m = e.marks[0]; shot(e, Math.atan2(m.y - e.y, m.x - e.wx), 11, { r: 5, dmg: 12, col: '#fff080' }); }, telegraph:{kind:'aimLineFx',col:'#fff080'} } },
  rime_wraith: { when: (e, t) => t.d2 < 200, atk: { windup: 550, active: 60, recover: 700, dmg: 0, heavy: true,                                                       // Ice Ring
    onStart: e => { for (let i = 0; i < 8; i++) shot(e, i / 8 * Math.PI * 2, 3.2, { r: 5, dmg: 8, col: '#dff4ff', visual:{kind:'needle',col:'#dff4ff'} }); } } },
  seraph_wisp: { when: (e, t) => t.d2 < 340, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                      // Feather Fan
    onStart: e => { const a = aim(e); for (let i = 0; i < 5; i++) shot(e, a + (i - 2) * .15, 5, { r: 5, dmg: 8, col: '#fff4d0', visual:{kind:'feather',col:'#fff4d0'} }); } } },
  void_wraith: { when: (e, t) => t.d2 < 360, atk: { windup: 600, active: 450, recover: 600, dmg: 0, heavy: true,                                         // Dark Stream
    onStart: e => { for(let i=0;i<5;i++)env.schedule(i*90,e,{kind:'darkStream'}); } } },

  // ── knights ──
  brass_sentinel: { when: (e, t) => t.dist < 340 && Math.abs(t.dy) < 40, atk: { windup: 600, active: 60, recover: 700, dmg: 0, heavy: true,          // Cog Launcher
    onStart: e => { const dir = Math.sign(env.target(e).x - e.wx) || e.dir; for (const v of [4.5, 6]) shot(e, dir > 0 ? -.5 : Math.PI + .5, v, { grav: .3, roll: true, spin: true, r: 9, dmg: 13, col: '#d8a040', life: 200, visual:{kind:'saw',col:'#d8a040'} }); } } },
  frostbound_knight: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 260, atk: { windup: 650, active: 60, recover: 700, dmg: 0, heavy: true, onStart: e => eruptLine(e, 4, 48, 14, '#bfeaff') } },   // Glacier Spikes
  radiant_sentinel: { when: (e, t) => t.dist < 360, atk: { windup: 800, active: 60, recover: 700, dmg: 0, heavy: true, onWindup: markPlayer([-60, 0, 60]),   // Sun Pillars
    onStart: e => { for (const m of e.marks) zone(e, m.x, m.y - 14, { r: 16, dmg: 14, col: '#fff0b0', life: 16, visual:{kind:'pillar',col:'#fff0b0'} }); }, telegraph:{kind:'markFx',col:'#ffe08a'} } },
  abyssal_knight: { when: (e, t) => e.onGround && t.dist < 320 && Math.abs(t.dy) < 40, atk: { windup: 650, active: 60, recover: 700, dmg: 0, heavy: true,   // Void Wave along the floor
    onStart: e => { const dir = Math.sign(env.target(e).x - e.wx) || e.dir; env.emit(e,{ wx: e.wx + dir * 20, y: feetOf(e) - 14, vx: dir * 5.5, vy: 0, r: 12, dmg: dm(e, 16), col: '#a050ff', life: 140, homing: 0, elem: e.type.elem, visual:{kind:'wave',col:'#a050ff'} }); } } },

  // ── casters ──
  bog_witch: { when: (e, t) => t.dist < 380 && t.dist > 50, atk: { windup: 750, active: 60, recover: 700, dmg: 0, heavy: true, onWindup: markPlayer(),               // Mire Snare under your feet
    onStart: e => { const m = e.marks[0]; zone(e, m.x, m.y - 10, { r: 24, dmg: 12, col: '#88aa33', life: 26, visual:{kind:'pool',col:'#88aa33'} }); }, telegraph:{kind:'markFx',col:'#aaff66'} } },
  abyss_caller: { when: (e, t) => t.dist < 420 && t.dist > 50, atk: { windup: 800, active: 450, recover: 700, dmg: 0, heavy: true, onWindup: e => { e.marks = [{ x: env.target(e).x, y: env.target(e).y - 8 }]; },   // Eye Beam
    onStart: e => { const m = e.marks[0], a = Math.atan2(m.y - e.y, m.x - e.wx); for(let i=0;i<8;i++)env.schedule(i*50,e,{kind:'eyeBeam',angle:a}); }, telegraph:{kind:'aimLineFx',col:'#d080ff'} } },

  // ── gargoyles ──
  tesla_drone: { when: (e, t) => t.d2 < 300 && t.dy > 20, atk: { windup: 550, active: 60, recover: 700, dmg: 0,                                                       // Tesla Burst
    onStart: e => { for (const a of [.7, 1.2, 1.94, 2.44]) shot(e, a, 6, { r: 5, dmg: 9, col: '#aee8ff' }); } } },
  frost_gargoyle: { when: (e, t) => t.d2 < 340, atk: { windup: 600, active: 60, recover: 800, dmg: 0, heavy: true,                                                    // Hail
    onStart: e => { for(let i=0;i<5;i++)env.schedule(i*80,e,{kind:'hail',offset:(i-2)*40}); } } },
  marble_gargoyle: { when: (e, t) => t.d2 < 360, atk: { windup: 850, active: 60, recover: 800, dmg: 0, heavy: true, onWindup: markPlayer([-70, 0, 70]),              // Judgement
    onStart: e => { for (const m of e.marks) zone(e, m.x, m.y - 14, { r: 16, dmg: 14, col: '#fff0b0', life: 16, visual:{kind:'pillar',col:'#fff0b0'} }); }, telegraph:{kind:'markFx',col:'#ffe08a'} } },
};

 function execute(e,event){
  switch(event.kind){
   case 'eruption':
    if(e.dead)return;
    zone(e,event.x,event.y,{r:12,dmg:event.dmg,col:event.col,life:18,visual:{kind:'spike',col:event.col}});
    env.addPart(event.x,event.y+10,event.col,3,2);return;
   case 'darkStream':
    if(!e.dead)shot(e,aim(e),5.5,{r:6,dmg:7,col:'#c080ff'});return;
   case 'eyeBeam':
    if(!e.dead)shot(e,event.angle,9,{r:5,dmg:6,col:'#d080ff'});return;
   case 'hail':
    // Original hail continues after caster death.
    env.emit(e,{wx:env.target(e).x+event.offset,y:env.target(e).y-220,vx:0,vy:1,grav:.3,r:6,dmg:dm(e,9),col:'#dff4ff',life:200,homing:0,elem:e.type.elem});return;
   default:throw Error('unknown regional event');
  }
 }
 function land(e,o){
  if(o.landEffect!=='bilePool')throw Error('unknown regional landing effect');
  zone(e,o.wx,o.y-4,{r:18,dmg:5,col:'#88aa33',life:150,visual:{kind:'pool',col:'#88aa33'}});
 }
 const byId=Object.create(null);
 for(const [id,sig] of Object.entries(SIG)){
  sig.atk.sig=id;sig.atk.attackId='signature:'+id;byId[sig.atk.attackId]=sig.atk;
 }
 return {signatures:SIG,byId,execute,land};
}
