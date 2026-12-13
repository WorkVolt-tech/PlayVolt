import {ABYSSAL_TIMING} from './abyssalCleaveRules.js';
import {createAvalanche,stepAvalanche,AVALANCHE_TIMING} from './avalancheRules.js';
import {createGlacierCharge,stepGlacierCharge,finishGlacierCharge} from './glacierChargeRules.js';
import {createGhoulRake,stepGhoulRake,moveRakeLunge} from './ghoulRakeRules.js';
import {SPARK_RING_TIMING,createSparkRing,sparkPosition,stepSparkRing} from './sparkRingRules.js';
import {createGyroCast,stepGyroCast} from './gyroRules.js';
import {wallContact} from '../loot/soulCombatChecks.js';
import {ROT_BOMB_STORY,rotBombContact,createRotBombCloud,stepRotBombCloud} from './rotBombRules.js';
import {VOID_SWARM_TIMING,createVoidSwarmRift,stepVoidSwarmRift} from './voidSwarmRules.js';
// Original creature and Echo active rules. Draw callbacks are never called by the authoritative simulation.
export const CREATURE_ACTIVE_IDS=Object.freeze(["bramble","wisp","briar","ghoul","rot","plague","hex","miasma","brass","tesla","spark","tinker","gyro","rimespear","frostwing","rimeshroud","glacier","avalanche","aegis","seraph","statue","voidphase","abyssal","voidbat","caller","husk","echo_retainer","echo_memory","echo_scribe"]);
export const CREATURE_REFINEMENT_PENDING=Object.freeze([]);
export const STORY_CREATURE_READY=Object.freeze(CREATURE_ACTIVE_IDS.filter(id=>!CREATURE_REFINEMENT_PENDING.includes(id)));
export function createCreatureSoulRules({player,game,ground,ctx,shake,addFx,burst,drawBat,missile,nearest,zap,addPart,floatTxt,worldToScreen,glow,updateHP,now=Date.now,random=Math.random,isCurrent=e=>!e.dead,setPoison=(e,s)=>{e.poison=s;},ghost=g=>player.ghosts.push(g),moveRiftTarget=()=>{},platforms=()=>[],worldWidth=()=>Infinity}){
const D = (g, k, base, m = 1) => Math.round((base + g.spellPow * m) * k);
const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
const around = (x, y, r) => foes().filter(e => Math.hypot(e.wx - x, e.y - y) < r);
const ahead = (range, h = 60) => foes().filter(e => { const dx = (e.wx - player.x) * player.dir; return dx > -10 && dx < range && Math.abs(e.y - player.y) < h; });
const UNDEAD = /Skeleton|Wraith|Ghoul|Husk|Wisp|Walker|Bones|Ghost|Necromancer|Caller|Witch/;
const poison = (e, d) => { if (e.dead) return; setPoison(e,{ t: 3000, n: Math.min(3, ((e.poison && e.poison.n) || 0) + 1), d: Math.max(2, Math.round(d)), k: 0 }); };
function ring(x, y, col, R, ms = 360, flat = .4) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(sx, y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
function line(x0, y0, x1, y1, col, ms = 140) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - this.t / ms; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(worldToScreen(x0), y0);
      const n = 5; for (let i = 1; i <= n; i++) ctx.lineTo(worldToScreen(x0 + (x1 - x0) * i / n) + (i < n ? (random() - .5) * 10 : 0), y0 + (y1 - y0) * i / n + (i < n ? (random() - .5) * 10 : 0)); ctx.stroke(); ctx.restore(); } });
}
// a creature that flies from you to a foe, then does something there
function flyTo(e, ms, draw, arrive) {
  const x0 = player.x, y0 = player.y - 10;
  addFx({ t: 0, update(dt) { this.t += dt; if (this.t >= ms && !this.done) { this.done = true; if (isCurrent(e)) arrive(e); } return this.t < ms; },
    draw() { const k = Math.min(1, this.t / ms), x = x0 + (e.wx - x0) * k, y = y0 + (e.y - y0) * k - Math.sin(k * Math.PI) * 30; draw(worldToScreen(x), y, this.t, Math.sign(e.wx - x0) || 1); } });
}
// a timed effect that follows you
function aura(ms, tickMs, tick, draw) {
  return addFx({ t: 0, k: 0, update(dt) { this.t += dt; if ((this.k += dt) >= tickMs) { this.k = 0; tick(this); } return this.t < ms && !player.dead; }, draw() { draw(this); } });
}
const spikeFx = (x, y, col, h = 30) => addFx({ t: 0, update(dt) { this.t += dt; return this.t < 380; },
  draw() { const kk = this.t < 80 ? this.t / 80 : 1 - (this.t - 80) / 300, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = Math.max(0, kk); ctx.fillStyle = col;
    for (const o of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(sx + o - 4, y); ctx.lineTo(sx + o, y - (o ? h * .7 : h) * kk); ctx.lineTo(sx + o + 4, y); ctx.fill(); } ctx.restore(); } });
const feet = () => player.y + player.h / 2;

// shared state for the two defensive souls (read by player.takeDmg through creatureGuard)
const guard = { brass: null, aegis: null };
function creatureGuard(fromX) {
  if (guard.aegis && guard.aegis.t > 0) {                                     // Radiant Aegis: the attacker is smitten
    const t = foes().sort((a, b) => Math.abs(a.wx - (fromX ?? player.x)) - Math.abs(b.wx - (fromX ?? player.x)))[0];
    if (t && Math.abs(t.wx - player.x) < 220) { zap(t, guard.aegis.d, '#fff0a0'); line(t.wx, t.y - 120, t.wx, t.y, '#fff4c0', 200); }
  }
  const b = guard.brass; if (!b || b.n <= 0 || b.t <= 0) return false;       // Brass Bulwark: the hit is blocked and a cog flies back
  b.n--; floatTxt(player.x, player.y - 50, 'BLOCKED', '#ffd27a'); addPart(player.x, player.y, '#d8a040', 8, 3);
  const t = foes().sort((a, c) => Math.abs(a.wx - (fromX ?? player.x)) - Math.abs(c.wx - (fromX ?? player.x)))[0];
  if (t) { const dir = Math.sign(t.wx - player.x) || player.dir; missile({ wx: player.x, y: player.y - 8, vx: dir * 9, vy: 0, r: 8, dmg: b.d, txt: '#ffd27a', life: 900, draw() { const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(this.t * .03); ctx.fillStyle = '#d8a040'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-2, -9, 4, 4); } ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }); }
  if (b.n <= 0) guard.brass = null;
  return true;
}
function updateCreatureGuard(dt) { for (const k of ['brass', 'aegis']) if (guard[k] && (guard[k].t -= dt) <= 0) guard[k] = null; }

// registered when the game starts (not at load: skills.js may still be loading through a circular import)
const CREATURE_FX = ({
  // 🌵 thorns wrap you: anything touching you is cut and rooted
  bramble(g, k) {
    const d = D(g, k, 6, .3);
    aura(4000, 400, () => { for (const e of around(player.x, player.y, 46)) { zap(e, d, '#9aff7a'); if (!e.isBoss) e.stun = Math.max(e.stun || 0, 600); } },
      () => { const sx = worldToScreen(player.x); ctx.save(); ctx.strokeStyle = '#5a8a2a'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + player.animT * .02, x = sx + Math.cos(a) * 24, y = player.y + Math.sin(a) * 26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); ctx.stroke(); } ctx.restore(); });
    floatTxt(player.x, player.y - 60, 'BRAMBLE GUARD', '#9aff7a');
  },
  // 🍃 seeking wisps that root
  wisp(g, k) {
    const d = D(g, k, 14, .8);
    for (let i = 0; i < 3; i++) missile({ wx: player.x, y: player.y - 14, vx: player.dir * 4, vy: (i - 1) * 1.5, r: 8, dmg: d, txt: '#9aff8a', homing: .1, life: 1800, delay: i * 120,
      impact(m, e) { if (e && !e.isBoss) e.stun = Math.max(e.stun || 0, 800); addPart(m.wx, m.y, '#9aff8a', 6, 3); },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, this.y, '#9aff8a', 12, .7); glow(sx, this.y, '#ffffff', 3, .9); ctx.restore(); } });
  },
  // 🌱 bats fly to 4 foes and burst into thorns
  briar(g, k) {
    const d = D(g, k, 16, .9), ts = nearest(g, player.x, player.y, 4); if (!ts.length) return false;
    ts.forEach((e, i) => game.later(i * 70, () => flyTo(e, 260, (sx, y, t, dir) => drawBat(sx, y, t * .06, 1, dir), t => {
      zap(t, d, '#9aff7a'); spikeFx(t.wx, t.y + t.h / 2, '#4a7a22');
      for (const o of around(t.wx, t.y, 55)) { if (o !== t) zap(o, Math.round(d * .5), '#9aff7a'); if (!o.isBoss) o.stun = Math.max(o.stun || 0, 600); } })));
  },
  // 🧟 lunge forward raking three times; each rake heals
  ghoul(g,k){
    const state=createGhoulRake(player,D(g,k,12,.7),foes(),{
      eligible:isCurrent,move:dx=>moveRakeLunge(player,dx,platforms(),worldWidth())
    });if(!state)return false;
    addFx({state,update(dt){return stepGhoulRake(state,dt,player,foes(),{
      eligible:isCurrent,hit:(e,d)=>zap(e,d,'#d8e8b0'),
      heal:d=>{if(d>0){player.hp=Math.min(player.maxHp,player.hp+d);updateHP();}},
      clearPath:(p,e)=>wallContact(platforms(),p.x,p.y,e.wx,e.y)>1,
      onStrike:(p,dir)=>addFx({t:0,x:p.x,y:p.y,dir,update(dt){this.t+=dt;return this.t<160;},
        draw(){const sx=worldToScreen(this.x);ctx.save();ctx.globalAlpha=1-this.t/160;ctx.strokeStyle='#d8e8b0';ctx.lineWidth=2;for(let j=-1;j<=1;j++){ctx.beginPath();ctx.moveTo(sx+this.dir*10,this.y-20+j*7);ctx.lineTo(sx+this.dir*50,this.y+6+j*7);ctx.stroke();}ctx.restore();}
      })
    });},draw(){}});
  },
  // 🦠 a rotting glob bursts into a big poison cloud
  rot(g, k) {
    const d=D(g,k,14,.8),t=ROT_BOMB_STORY;
    missile({wx:player.x,y:player.y-12,vx:player.dir*t.speed,vy:t.launchVy,gravity:t.gravity,r:t.radius,dmg:Math.round(d*.6),txt:'#aaff44',life:t.life,
      sweep:(m,ax,ay,bx,by)=>rotBombContact(m,ax,ay,bx,by,{targets:foes(),platforms:platforms(),ground:ground(),width:worldWidth(),eligible:isCurrent}),
      burstOnExpiry:true,
      impact(m){
        if(m.burst)return;m.burst=true;m.life=0;
        const x=m.wx,y=Math.min(m.y,ground()-10),state=createRotBombCloud(x,y,d);
        ring(x,y,'#9acc33',t.cloudRadius,400,.5);burst(x,y,['#9acc33','#ddff88'],18,5);
        addFx({state,update(dt){return stepRotBombCloud(state,dt,foes(),{
          active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:isCurrent,
          poison:(e,v)=>{const old=e.poison;setPoison(e,{t:3000,n:Math.min(3,(old?.n||0)+1),d:Math.max(2,Math.round(v)),k:old?.t>0?old.k||0:0});},
          hit:(e,v)=>zap(e,v,'#aaff66')
        });},draw(){ctx.save();ctx.globalAlpha=.3*(1-state.elapsed/t.duration);ctx.fillStyle='#88aa33';ctx.beginPath();ctx.ellipse(worldToScreen(x),y,t.cloudRadius,34,0,0,Math.PI*2);ctx.fill();ctx.restore();}});
      },
      draw(){const sx=worldToScreen(this.wx);ctx.save();ctx.fillStyle='#7a9a2a';ctx.beginPath();ctx.arc(sx,this.y,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ccff66';ctx.beginPath();ctx.arc(sx-2,this.y-2,3,0,Math.PI*2);ctx.fill();ctx.restore();}
    });
  },
  // A visible swarm of winged plague flies and a faint green miasma follow the caster.
  plague(g, k) {
    const d = D(g, k, 5, .25), radius=95, duration=5000;
    burst(player.x, player.y-8, ['#aacc44','#d8ff9a','#557a22'], 16, 3);
    aura(duration, 500, () => {
      for (const e of around(player.x, player.y, radius)) {
        const previous=e.poison;
        poison(e, d * .4);
        // Refresh duration/stacks without starving the poison tick accumulator.
        if(e.poison&&previous?.t>0)e.poison.k=previous.k||0;
        zap(e, Math.round(d * .4), '#bbdd55');
        if(!e.dead)addPart(e.wx,e.y,'#aacc44',3,1.4);
      }
    }, a => {
      const sx=worldToScreen(player.x),sy=player.y-6;
      const fade=Math.min(1,Math.max(.15,a.t/180),Math.max(0,(duration-a.t)/350));
      ctx.save();ctx.globalAlpha*=fade;
      // Cached soft glow, visible in dark crypts without obscuring the knight.
      glow(sx,sy,'#83b53b',radius,.25);
      // Subtle dashed boundary marks the actual damaging radius, centered on player.
      ctx.save();ctx.globalAlpha*=.32;ctx.strokeStyle='#b9e86c';ctx.lineWidth=1;
      ctx.setLineDash([3,10]);ctx.lineDashOffset=-a.t*.015;
      ctx.beginPath();ctx.arc(sx,player.y,radius,0,Math.PI*2);ctx.stroke();ctx.restore();
      for(let i=0;i<22;i++){
        const phase=i*2.399963+a.t*(.0025+(i%4)*.00065);
        const rr=29+(i%5)*13, x=sx+Math.cos(phase)*rr+Math.sin(a.t*.008+i)*6;
        const y=sy+Math.sin(phase*1.22+i*.3)*(18+(i%4)*12);
        const wing=.65+Math.abs(Math.sin(a.t*.055+i))*1.8;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(phase*1.4)*.65);
        // Pale fluttering wings frame a dark insect body; the green rim gives
        // contrast on both ice and dark backgrounds. No extra collision objects.
        ctx.fillStyle='#d8f5b2';ctx.globalAlpha*=.8;
        ctx.beginPath();ctx.ellipse(-1.8,-1.2,2.5,wing,-.45,0,Math.PI*2);
        ctx.ellipse(1.8,-1.2,2.5,wing,.45,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#253713';ctx.strokeStyle='#a7d84c';ctx.lineWidth=.85;
        ctx.beginPath();ctx.ellipse(0,.7,1.5,2.5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#e7ff9c';ctx.fillRect(-.8,-1.7,1.6,1);ctx.restore();
      }
      ctx.restore();
    });
    floatTxt(player.x, player.y - 60, 'PLAGUE SWARM', '#bbdd55');
  },
  // 🧪 curse the 3 nearest foes
  hex(g, k) {
    const d = D(g, k, 10, .6), ts = nearest(g, player.x, player.y, 3); if (!ts.length) return false;
    for (const e of ts) { e.hexT = now() + 6000; poison(e, d * .5); zap(e, Math.round(d * .5), '#88cc44'); line(player.x, player.y - 12, e.wx, e.y, '#88cc44', 200); floatTxt(e.wx, e.y - 50, 'HEXED', '#aaff66'); }
    aura(6000, 1e9, () => {}, () => { for (const e of ts) if (!e.dead && e.hexT > now()) { const sx = worldToScreen(e.wx); ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = '#88cc44'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, e.y - e.h / 2 - 10, 5, 0, Math.PI * 2); ctx.moveTo(sx - 5, e.y - e.h / 2 - 10); ctx.lineTo(sx + 5, e.y - e.h / 2 - 10); ctx.stroke(); ctx.restore(); } });
  },
  // 🫧 bubbles drift ahead and pop in poison
  miasma(g, k) {
    const d = D(g, k, 11, .6);
    for (let i = 0; i < 5; i++) missile({ wx: player.x, y: player.y - 10, vx: player.dir * (2 + i * .5), vy: -.4 + (i % 2) * .5, r: 9, dmg: d, txt: '#c8ff88', life: 1800, delay: i * 90,
      impact(m, e) { burst(m.wx, m.y, ['#c8ff88', '#88cc44'], 8, 3); for (const o of around(m.wx, m.y, 45)) { poison(o, d * .3); if (o !== e) zap(o, Math.round(d * .4), '#c8ff88'); } },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.strokeStyle = '#c8ff88'; ctx.lineWidth = 1.5; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(sx, this.y + Math.sin(this.t * .01) * 3, 8, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(200,255,136,.25)'; ctx.fill(); ctx.restore(); } });
  },
  // 🔩 a cog shield blocks 3 hits and fires back
  brass(g, k) {
    guard.brass = { n: 3, t: 8000, d: D(g, k, 18, 1) }; floatTxt(player.x, player.y - 60, 'BRASS BULWARK', '#ffd27a');
    aura(8000, 1e9, () => {}, a => { if (!guard.brass) { a.t = 1e9; return; } const sx = worldToScreen(player.x); for (let i = 0; i < guard.brass.n; i++) { const ang = player.animT * .05 + i * Math.PI * 2 / 3; ctx.save(); ctx.translate(sx + Math.cos(ang) * 26, player.y - 4 + Math.sin(ang) * 22); ctx.rotate(ang * 3); ctx.fillStyle = '#d8a040'; for (let j = 0; j < 8; j++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-1.5, -7, 3, 3); } ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
  },
  // 📡 a coil turret zaps the nearest foe
  tesla(g, k) {
    const d = D(g, k, 10, .6), x = player.x, y = feet();
    aura(6000, 600, () => { const t = foes().filter(e => Math.hypot(e.wx - x, e.y - y) < 280).sort((a, b) => Math.abs(a.wx - x) - Math.abs(b.wx - x))[0]; if (t) { zap(t, d, '#aee8ff'); line(x, y - 34, t.wx, t.y, '#aee8ff'); } },
      a => { const sx = worldToScreen(x); ctx.save(); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(sx - 5, y - 30, 10, 30); ctx.strokeStyle = '#d8a040'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sx, y - 8 - i * 6, 8 - i, 2, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); glow(sx, y - 34, '#88ddff', 8 + Math.sin(a.t * .02) * 3, .8); });
  },
  // 💫 sparks circle you
  spark(g,k){
    const state=createSparkRing(D(g,k,6,.3));
    addFx({state,update(dt){return stepSparkRing(state,dt,player,foes(),{
      eligible:isCurrent,hit:(e,d)=>{const hp=e.hp;zap(e,d,'#fff080');return e.hp<hp;},
      onContact:(e,i,damaged)=>{if(damaged&&isCurrent(e)&&random()<.25&&!e.isBoss)e.stun=Math.max(e.stun||0,300);}
    });},draw(){
      for(let i=0;i<SPARK_RING_TIMING.count;i++){
        const [x,y]=sparkPosition(player,state.elapsed,i);
        const ready=state.readyAt[i]<=state.elapsed+1e-7;
        glow(worldToScreen(x),y,'#fff080',ready?7:5,ready?.8:.25);
      }
    }});
  },
  // 🪤 spring traps
  tinker(g, k) {
    const d = D(g, k, 18, 1), y = feet();
    for (let i = 1; i <= 3; i++) { const x = player.x + player.dir * i * 55; let done = false;
      aura(8000, 60, a => { if (done) return; const e = foes().find(o => Math.abs(o.wx - x) < o.w / 2 + 10 && Math.abs(o.y + o.h / 2 - y) < 24); if (e) { done = true; zap(e, d, '#ffd27a'); if (!e.isBoss) { e.vy = -8; e.stun = Math.max(e.stun || 0, 500); } addPart(x, y, '#d8a040', 8, 4); a.t = 1e9; } },
        () => { if (done) return; const sx = worldToScreen(x); ctx.save(); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(sx - 9, y - 3, 18, 3); ctx.strokeStyle = '#d8b070'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let j = 0; j < 4; j++) { ctx.moveTo(sx - 8 + j * 5, y - 3); ctx.lineTo(sx - 6 + j * 5, y - 8); } ctx.stroke(); ctx.restore(); }); }
  },
  // 🪽 a clockwork bat ricochets between foes
  gyro(g,k){
    const d=D(g,k,14,.8),target=nearest(g,player.x,player.y,1)[0];if(!target)return false;
    const state=createGyroCast({x:player.x,y:player.y-10,target,damage:d});
    addFx({state,update(dt){return stepGyroCast(state,dt,foes(),{
      active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:e=>!!e&&isCurrent(e),width:worldWidth(),
      wall:(ax,ay,bx,by)=>wallContact(platforms(),ax,ay,bx,by),
      hit:(e,v)=>{const hp=e.hp;zap(e,v,'#ffd27a');return e.hp<hp;},
      onContact:e=>addPart(e.wx,e.y,'#d8a040',4,3)
    });},draw(){drawBat(worldToScreen(state.x),state.y,state.elapsed*.08,1,state.dir,state.wait>0?.55:1);glow(worldToScreen(state.x),state.y,'#ffd27a',8,.4);}});
  },
  // 🧊 ice spears pierce and freeze the first foe each hits
  rimespear(g, k) {
    const d = D(g, k, 13, .8);
    for (let i = 0; i < 3; i++) missile({ wx: player.x, y: player.y - 10 + (i - 1) * 8, vx: player.dir * 11, vy: (i - 1) * .4, r: 7, dmg: d, txt: '#bfeaff', pierce: true, life: 900, delay: i * 70,
      impact(m, e) { if (e && !m.froze && !e.isBoss) { m.froze = true; e.frozen = Math.max(e.frozen || 0, 1200); floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); } },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.scale(Math.sign(this.vx) || 1, 1); ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -3); ctx.lineTo(-10, 3); ctx.fill(); ctx.restore(); glow(sx, this.y, '#9fe0ff', 7, .4); } });
  },
  // 🌨️ icy bats dive and chill
  frostwing(g, k) {
    const d = D(g, k, 15, .9), ts = nearest(g, player.x, player.y, 4); if (!ts.length) return false;
    ts.forEach((e, i) => game.later(i * 70, () => flyTo(e, 240, (sx, y, t, dir) => { drawBat(sx, y, t * .06, 1, dir); glow(sx, y, '#9fe0ff', 8, .4); }, t => {
      zap(t, d, '#bfeaff'); t.slowT = Math.max(t.slowT || 0, 2000); if (!t.isBoss && random() < .25) { t.frozen = Math.max(t.frozen || 0, 800); floatTxt(t.wx, t.y - 52, 'FROZEN', '#9fe0ff'); } addPart(t.wx, t.y, '#dff4ff', 8, 3); })));
  },
  // 🥶 untouchable; foes you pass through freeze
  rimeshroud(g, k) {
    const d = D(g, k, 12, .7), done = new Set(); player.wraith = true; player.wraithT = 2000;
    aura(2000, 50, () => { for (const e of foes()) if (!done.has(e) && Math.abs(e.wx - player.x) < e.w / 2 + 14 && Math.abs(e.y - player.y) < e.h / 2 + 14) { done.add(e); zap(e, d, '#dff4ff'); if (!e.isBoss) e.frozen = Math.max(e.frozen || 0, 1500); } },
      () => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(worldToScreen(player.x), player.y, '#bfeaff', 30, .3); ctx.restore(); });
    floatTxt(player.x, player.y - 60, 'RIME SHROUD', '#dff4ff');
  },
  // 🏔️ charge behind an ice shield
  glacier(g,k){
    const state=createGlacierCharge(player,D(g,k,20,1));if(!state)return false;
    addFx({state,update(dt){return stepGlacierCharge(state,dt,player,foes(),{
      eligible:isCurrent,platforms:platforms(),width:worldWidth(),hit:(e,d)=>zap(e,d,'#bfeaff'),
      control:(e,dir,profile)=>{if(!e.isBoss){e.frozen=Math.max(e.frozen||0,profile.freeze);e.vx=(e.vx||0)+dir*profile.knockback;}},
      clearPath:(p,e)=>wallContact(platforms(),p.x,p.y,e.wx,e.y)>1,
      onMove:(p,s)=>addPart(p.x-s.dir*10,p.y+14,'#dff4ff',2,2)
    });},draw(){const sx=worldToScreen(player.x+state.dir*18);ctx.save();ctx.globalAlpha=.7;ctx.fillStyle='#bfeaff';ctx.beginPath();ctx.ellipse(sx,player.y-2,6,20,0,0,Math.PI*2);ctx.fill();ctx.restore();}});
  },
  // ⛰️ leap and crash down with a frozen shockwave
  avalanche(g,k){
    const state=createAvalanche(player,D(g,k,22,1.1));if(!state)return false;
    addFx({state,update(dt){return stepAvalanche(state,dt,player,foes(),{
      platforms:platforms(),width:worldWidth(),eligible:isCurrent,hit:(e,d)=>zap(e,d,'#dff4ff'),
      freeze:(e,t)=>{e.frozen=Math.max(e.frozen||0,t);},
      clearPath:(w,e)=>wallContact(platforms(),w.x,w.y-10,e.wx,w.y-10)>1,
      onLand:({x,y})=>{shake.t=Math.max(shake.t,9);addPart(x,y,'#dff4ff',16,6);},
      onLaunch:({x,y})=>ring(x,y,'#dff4ff',48,220,.3)
    });},draw(){
      ctx.save();
      if(!state.waves.length){const x=state.landed?.x??player.x,y=state.landed?.y??feet();ctx.strokeStyle='#bfeaff';ctx.globalAlpha=.55;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(worldToScreen(x),y,24,7,0,0,Math.PI*2);ctx.stroke();}
      for(const w of state.waves){if(w.done)continue;const x=worldToScreen(w.x),y=w.y;ctx.globalAlpha=.85;ctx.fillStyle='#bfeaff';ctx.strokeStyle='#e8faff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-w.dir*24,y);ctx.lineTo(x-w.dir*8,y-20);ctx.lineTo(x+w.dir*6,y-31);ctx.lineTo(x+w.dir*20,y);ctx.closePath();ctx.fill();ctx.stroke();}
      ctx.restore();
    }});
  },
  // 🔆 heal over time; attackers are smitten
  aegis(g, k) {
    guard.aegis = { t: 4000, d: D(g, k, 14, .8) }; floatTxt(player.x, player.y - 60, 'RADIANT AEGIS', '#ffe8a0');
    aura(4000, 250, () => { player.hp = Math.min(player.maxHp, player.hp + Math.max(1, Math.round(player.maxHp * .01))); updateHP(); },
      a => { ctx.save(); ctx.globalAlpha = .5 + Math.sin(a.t * .01) * .2; ctx.strokeStyle = '#ffe8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(worldToScreen(player.x), player.y - 36, 12, 3.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(worldToScreen(player.x), player.y, '#ffe8a0', 26, .15); });
  },
  // 🪶 a fan of seeking feathers of light
  seraph(g, k) {
    const d = D(g, k, 10, .6);
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .15; missile({ wx: player.x, y: player.y - 12, vx: player.dir * Math.cos(a) * 8, vy: Math.sin(a) * 8, r: 6, dmg: 0, homing: .04, life: 1200, txt: '#fff4d0',
      impact(m, e) { if (e) zap(e, Math.round(d * (UNDEAD.test(e.type.label || '') ? 1.6 : 1)), '#fff4d0'); },
      draw() { const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(Math.atan2(this.vy, this.vx)); ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, this.y, '#ffe08a', 6, .4); } }); }
  },
  // Petrify the actual curled character, then unfold into the quake.
  statue(g, k) {
    const d=D(g,k,22,1.1),pose={t:0,done:false};
    player.stonePose=pose;player.iframes=Math.max(player.iframes,1250);
    Object.assign(player,{vx:0,atk:null,atkBox:null,dashing:false,sliding:false,plunging:false,guarding:false,hang:null,climb:null,cling:0,gliding:false,flip:0,buffer:0,queued:0,jumpBuf:0});
    addPart(player.x,player.y,'#c8c3b8',8,1.5);
    addFx({t:0,update(dt){
      if(player.dead)return false;
      this.t+=dt;pose.t=this.t;
      if(this.t>=1180&&!pose.done){
        pose.done=true;shake.t=Math.max(shake.t,8);ring(player.x,feet(),'#ffe08a',170,420,.3);
        addPart(player.x,player.y+6,'#e0dcd4',18,4);addPart(player.x,feet(),'#fff0a0',12,5);
        for(const e of foes())if(Math.abs(e.wx-player.x)<170&&Math.abs(e.y-player.y)<80){zap(e,Math.round(d*(UNDEAD.test(e.type.label||'')?1.6:1)),'#fff0a0');e.vx+=Math.sign(e.wx-player.x)*6;}
      }
      if(this.t>=1430){if(player.stonePose===pose)player.stonePose=null;return false;}return true;
    },draw(){}});
    floatTxt(player.x,player.y-60,'STONE SAINT','#e0dcd4');
  },
  // 🕳️ blink to the farthest foe ahead and tear a rift there
  voidphase(g, k) {
    const d = D(g, k, 18, 1), t = ahead(320, 80).sort((a, b) => Math.abs(b.wx - player.x) - Math.abs(a.wx - player.x))[0]; if (!t) return false;
    for (let i = 0; i < 5; i++) ghost({ x: player.x + (t.wx - player.x) * i / 5, y: player.y, dir: player.dir, life: 12 });
    player.x = t.wx - player.dir * 26; player.iframes = Math.max(player.iframes, 300);
    const x = t.wx, y = t.y; ring(x, y, '#c080ff', 80, 400, .6);
    for (const e of around(x, y, 90)) { if (!e.isBoss) e.vx += Math.sign(x - e.wx) * 4; zap(e, d, '#c080ff'); }
  },
  // 🌘 a huge void wave that drags foes along
  abyssal(g,k){
    const d=D(g,k,20,1.1);
    missile({wx:player.x,y:player.y-4,vx:player.dir*ABYSSAL_TIMING.speed/60,vy:0,r:22,dmg:d,txt:'#c080ff',pierce:true,life:ABYSSAL_TIMING.duration,
      gravityWave:{active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:isCurrent,move:moveRiftTarget,pullFactor:e=>e.isBoss?0:1,
        wall:(ax,ay,bx,by)=>wallContact(platforms(),ax,ay,bx,by),clearPath:(m,e)=>wallContact(platforms(),m.wx,m.y,e.wx,e.y)>1},
      draw(){const sx=worldToScreen(this.wx),s=Math.sign(this.vx)||1;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.8;ctx.strokeStyle='#9a3aff';ctx.lineWidth=6;ctx.beginPath();ctx.arc(sx-s*14,this.y,30,-1.1,1.1);ctx.stroke();ctx.strokeStyle='#e0b0ff';ctx.lineWidth=2;ctx.stroke();glow(sx,this.y,'#a050ff',12,.5);ctx.restore();}
    });
  },
  // 🌌 bats open small rifts on 4 foes
  voidbat(g, k) {
    // Keep the story bat approach and rank scaling; contacts now seed fixed rifts.
    const d = D(g, k, 15, .9), ts = nearest(g, player.x, player.y, 4); if (!ts.length) return false;
    ts.forEach((e, i) => game.later(i * 70, () => flyTo(e, 260, (sx, y, t, dir) => { drawBat(sx, y, t * .06, 1, dir); glow(sx, y, '#a050ff', 8, .4); }, primary => {
      const state=createVoidSwarmRift({x:primary.wx,y:primary.y,damage:d});
      addFx({state,update(dt){return stepVoidSwarmRift(state,dt,foes(),{
       active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:isCurrent,pullFactor:e=>e.isBoss?0:1,move:moveRiftTarget,
       // Retain the original story full primary / half collateral damage budget.
       hit:(e,damage)=>zap(e,Math.round(damage*(e===primary?1:.5)),'#c080ff'),
       onBurst:r=>{ring(r.x,r.y,'#a050ff',VOID_SWARM_TIMING.radius,380,.6);burst(r.x,r.y,['#8a2aff','#a050ff','#e0b0ff'],12,4);}
      });},draw(){
       const x=worldToScreen(state.x),y=state.y,t=state.elapsed/VOID_SWARM_TIMING.duration;
       ctx.save();ctx.globalCompositeOperation='lighter';glow(x,y,'#a050ff',20+10*t,.45);
       ctx.strokeStyle='#c080ff';ctx.globalAlpha=.65;ctx.lineWidth=2;
       ctx.beginPath();ctx.ellipse(x,y,VOID_SWARM_TIMING.radius,VOID_SWARM_TIMING.height,0,0,Math.PI*2);ctx.stroke();
       ctx.translate(x,y);ctx.rotate(state.elapsed*.012);
       for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,8+i*7,i,i+3.7);ctx.stroke();}
       ctx.restore();
      }});
    })));
  },
  // 👁️ an eye that fires void bolts
  caller(g, k) {
    const d = D(g, k, 10, .6);
    aura(6000, 700, () => { const t = nearest(g, player.x, player.y, 1)[0]; if (!t) return; const ex = player.x - player.dir * 20, ey = player.y - 46, a = Math.atan2(t.y - ey, t.wx - ex);
        missile({ wx: ex, y: ey, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, r: 6, dmg: d, txt: '#d080ff', homing: .06, life: 1000 }); },
      a => { const sx = worldToScreen(player.x - player.dir * 20), y = player.y - 46 + Math.sin(a.t * .006) * 3; ctx.save(); ctx.fillStyle = '#e8d0ff'; ctx.beginPath(); ctx.ellipse(sx, y, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8a2aff'; ctx.beginPath(); ctx.arc(sx + player.dir * 2, y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, y, '#cc44ff', 10, .35); });
    floatTxt(player.x, player.y - 60, 'ABYSSAL EYE', '#d080ff');
  },
  // ☠️ void spikes in a line that pull foes to the middle
  husk(g, k) {
    const d = D(g, k, 12, .7), dir = player.dir, y = feet(), mid = player.x + dir * 120;
    for (let i = 0; i < 5; i++) game.later(i * 60, () => { const x = player.x + dir * (40 + i * 40); spikeFx(x, y, '#5a3a7a', 34);
      for (const e of foes()) if (Math.abs(e.wx - x) < 26 && Math.abs(e.y + e.h / 2 - y) < 60) { zap(e, d, '#c080ff'); if (!e.isBoss) e.vx += Math.sign(mid - e.wx) * 3; } });
  },
  echo_retainer(g,k){
    const d=D(g,k,24,1.1),dir=player.dir;
    missile({wx:player.x+dir*18,y:player.y-4,vx:dir*8,vy:0,r:18,dmg:0,txt:'#e4be79',pierce:true,life:700,
      impact(m,e){if(e){zap(e,d,'#e4be79');if(!e.isBoss)e.stun=Math.max(e.stun||0,450);}},
      draw(){glow(worldToScreen(this.wx),this.y,'#e4be79',20,.4);}});
  },
  echo_memory(g,k){
    const d=D(g,k,12,.75);for(let i=0;i<5;i++){const a=(i-2)*.18;missile({wx:player.x,y:player.y-12,vx:player.dir*Math.cos(a)*8,vy:Math.sin(a)*8,r:6,dmg:d,homing:.08,life:1100,txt:'#f1ddb0'});}
  },
  echo_scribe(g,k){
    const d=D(g,k,26,1.15),ts=nearest(g,player.x,player.y,3);if(!ts.length)return false;
    ts.forEach((e,i)=>{const x=e.wx,y=e.y;ring(x,y,'#d6b8ee',55,450+i*120,.6);game.later(450+i*120,()=>{ring(x,y,'#f1ddb0',70,300,.7);for(const o of around(x,y,70))zap(o,d,'#d6b8ee');});});
  },
});

function cancel(){guard.brass=null;guard.aegis=null;player.stonePose=null;finishGlacierCharge(player);}
return {handlers:CREATURE_FX,creatureGuard,updateCreatureGuard,cancel,guard};
}
