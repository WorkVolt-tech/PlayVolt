// Original base creature, Crimson Warden and Frontier attack definitions.
// Runtime callbacks are trusted adapters, not client-provided effects.
const pc=(e,k,d)=>(e.type.pal&&e.type.pal[k])||d;
export function createBaseEnemyAttacks(env){
 const groups={
  skeleton:{
      slash: { swing: true, windup: 420, active: 140, recover: 480, dmg: 11, box: e => e.strikeBox(44, 34, -6), onStart: e => { e.vx = e.dir * 3; } },
      lunge: { swing: true, windup: 520, active: 200, recover: 600, dmg: 13, box: e => e.strikeBox(48, 30, -4),
               onStart: e => { e.vx = e.dir * 6.5; } },
    },
  bat:{
      dive: { windup: 380, active: 460, recover: 500, dmg: 8, shake: true,
              onStart: e => { const { dx, dy } = e.toPlayer(); const d = Math.hypot(dx, dy) || 1; e.dvx = dx / d * 7.5; e.dvy = dy / d * 7.5; },
              move: e => { e.vx = e.dvx; e.vy = e.dvy; },
              box: e => ({ x: e.wx, y: e.y, w: 22, h: 18 }),
              recoverMove: e => { e.vy = -2.5; } },
    },
  ghost:{
      phase: { windup: 560, active: 380, recover: 600, dmg: 14, heavy: true,
               onStart: e => { const { dx, dy } = e.toPlayer(); const d = Math.hypot(dx, dy) || 1; e.dvx = dx / d * 8; e.dvy = dy / d * 8; },
               move: e => { e.vx = e.dvx; e.vy = e.dvy; },
               box: e => ({ x: e.wx, y: e.y, w: 22, h: 28 }) },
    },
  blood_knight:{
      cleave: { swing: true, heavy: true, windup: 700, active: 170, recover: 700, dmg: 22, box: e => e.strikeBox(64, 44, -8), onStart: e => { e.vx = e.dir * 2.5; },
                onEnd: e => { env.shake(5); env.addPart(e.wx + e.dir * 44, e.y + 18, '#aa2233', 8, 4); } },
      charge: { heavy: true, windup: 600, active: 620, recover: 800, dmg: 18, shake: true,
                move: e => { e.vx = e.dir * 7.2; if (e.animT % 3 === 0) env.addPart(e.wx - e.dir * 10, e.y + 18, '#5a3a3a', 2, 2); },
                box: e => ({ x: e.wx + e.dir * 8, y: e.y, w: 30, h: 38 }) },
    },
  necromancer:{
      orb: { windup: 650, active: 60, recover: 500, dmg: 0, track: true,
             onStart: e => { const { dx, dy } = e.toPlayer(); const a = Math.atan2(dy - 12, dx); env.shoot(e, a, 3.4, { dmg: 13, homing: .035, col: pc(e, 'orb', '#bb55ff'), r: 7, elem: e.type.elem }); e.casts++; } },
      summon: { windup: 900, active: 60, recover: 700, dmg: 0, heavy: true,
                onStart: e => { e.casts++; for (const s of [-1, 1]) { const id=e.type.minion||'skeleton',mt=env.type(id); env.spawnMinion(id,e.wx+s*34,e.y+e.h/2-mt.h/2,{hpOverride:32,alertT:30,cool:900}); } env.addPart(e.wx, e.y + 18, '#9933cc', 16, 4); } },
    },
  gargoyle:{
      slam: { windup: 520, active: 2000, recover: 900, dmg: 19, heavy: true, shake: true, untilLand: true,
              windupMove: e => { e.vx *= .85; e.vy = -.6; },
              move: e => { e.vy = Math.min(12, e.vy + 1.1); e.vx *= .9;
                const ground = e.vy > 0 && env.platforms().find(p => e.wx > p.wx && e.wx < p.wx + p.w && Math.abs(e.y + e.h / 2 - p.y) < 8 && (p.kind === 'solid' || p.y > env.target(e).y - 10));
                if (ground || e.y + e.h / 2 >= env.ground() - 1) {
                  e.vy = 0; e.y = (ground ? ground.y : env.ground()) - e.h / 2; env.shockwave(e, 90, 15, pc(e, 'wave', '#ffaa55')); e.state = 'recover'; e.stateT = 0; } },
              box: e => ({ x: e.wx, y: e.y + 4, w: 30, h: 34 }),
              recoverMove: (e, p) => { if (p > .5) e.vy = -1.8; } },
    },
  warden:{
    reap: { swing: true, heavy: true, windup: 650, active: 200, recover: 650, dmg: 24, box: e => e.strikeBox(92, 64, -6),
            onStart: e => { e.vx = e.dir * 4; } },
    leap: { heavy: true, windup: 550, active: 2000, recover: 800, dmg: 26, untilLand: true, shake: true,
            onStart: e => { const dx = env.target(e).x - e.wx; e.vy = -12; e.vx = Math.max(-9, Math.min(9, dx / 22)); },   // air drag included: lands where you stood
            move: e => { e.vx *= .995; },
            box: e => (e.vy > 0 ? { x: e.wx, y: e.y + 10, w: 44, h: 50 } : null),
            onLand: e => { if (e.state === 'active') { env.shockwave(e, 130, 18, '#ff3355'); e.state = 'recover'; e.stateT = 0; } } },
    bolts: { heavy: true, windup: 700, active: 60, recover: 700, dmg: 0, track: true,
             onStart: e => { const n = e.phase2 ? 7 : 5, base = Math.atan2(env.target(e).y - e.y, env.target(e).x - e.wx);
               for (let i = 0; i < n; i++) env.shoot(e, base + (i - (n - 1) / 2) * .2, 4.2, { dmg: 14, col: '#ff2244', r: 7 });
               if (e.phase2 && env.minionCount() < 3) for (const s of [-1, 1]) { env.spawnMinion('bat',e.wx+s*60,e.y-80,{rise:0,alertT:30}); } } },
  },
  frontier:{volley:{name:'memory shards',windup:720,active:90,recover:650,dmg:0,onStart:e=>{const a=Math.atan2(env.target(e).y-e.y,env.target(e).x-e.wx);for(let i=-1;i<=1;i++)env.shoot(e,a+i*.25,4.3,{dmg:18,r:5,col:'#e9cb8b'});}},rush:{name:'royal charge',heavy:true,windup:850,active:470,recover:900,dmg:25,move:e=>{e.vx=e.dir*8;},box:e=>({x:e.wx+e.dir*12,y:e.y,w:38,h:42})}}
 };
 const byId=Object.create(null);
 for(const [kind,attacks] of Object.entries(groups))for(const [key,a] of Object.entries(attacks)){
  a.attackId=kind+':'+key;byId[a.attackId]=a;
 }
 return {groups,byId};
}
// Save only trusted definition identity and original phase-adjusted durations.
// Actual enemy state, effects and timers must be checkpointed separately.
export function snapshotBaseAttack(a,registry){
 if(!a)return null;
 if(!Object.hasOwn(registry,a.attackId)||registry[a.attackId]!==a.original)throw Error('unknown original attack');
 return {id:a.attackId,windup:a.windup,recover:a.recover};
}
export function restoreBaseAttack(s,registry){
 if(!s)return null;
 if(!Object.hasOwn(registry,s.id)||!Number.isFinite(s.windup)||s.windup<320||!Number.isFinite(s.recover)||s.recover<180)throw Error('invalid attack checkpoint');
 const a=registry[s.id];
 return {...a,windup:s.windup,recover:s.recover,original:a};
}
