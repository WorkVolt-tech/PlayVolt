import {drawBaseSoulVisual} from './baseSoulVisuals.js';
import {STORM_BLOOM_TIMING,createStormBloom,stepStormBloom} from './stormBloomRules.js';
import {TEMPEST_TIMING,tempestVolley,applyTempestImpact} from './frostfireTempestRules.js';
import {rotBombContact} from './rotBombRules.js';
import {ECLIPSE_TIMING,ECLIPSE_STORY,createEclipseNova,stepEclipseNova,eclipseStoryDamage} from './eclipseNovaRules.js';
import {wallContact} from '../loot/soulCombatChecks.js';
import {moveVoidSwarmTarget} from './voidSwarmRules.js';
import {pushOutSolids} from '../world/collisionRules.js';
import {COG_TIMING} from './cogStormRules.js';
// Original fifteen base soul effects, extracted as a per-cast factory.
// Rendering callbacks remain in descriptors; authoritative callers never invoke draw().
export const BASE_ACTIVE_IDS=Object.freeze(["bat","bone","ghost","blood","shadow","lightning","ice","skull","drain","fire","venom","thorn","gear","holy","void"]);
export const FUSION_READY_IDS=Object.freeze(['fusion_eclipse','fusion_tempest','fusion_storm']);
export function createBaseSoulEffects({player,visible,nearest,addFx,missile,aim,burst,zap,knock,updateHP,addPart,flash,floatTxt,drawBat,worldToScreen,jagged,strokePts,glow,ctx,game,GROUND,WORLD_W,bloodMult,random=Math.random,setPoison=(e,v)=>{e.poison=v;},setBurn=(e,v)=>{e.burn=v;},isCurrent=e=>!e.dead,platforms=()=>[]}){
 return {
  fusion_eclipse(g,k){
    const current=e=>!e.dead&&!e.hidden&&isCurrent(e);
    const clearPath=(ax,ay,bx,by)=>wallContact(platforms(),ax,ay,bx,by)>1;
    const state=createEclipseNova(player,game.enemies,eclipseStoryDamage(g.spellPow,k),{width:WORLD_W,eligible:current,clearPath});
    addFx({state,update(dt){return stepEclipseNova(state,dt,game.enemies,{
      active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:current,clearPath,
      move:(e,dx)=>moveVoidSwarmTarget(e,dx,WORLD_W,(o,key)=>pushOutSolids(platforms(),o,key)),
      hit:(e,d)=>zap(e,d,'#e8c8ff'),onBurst:s=>{burst(s.x,s.y,['#d7a5ff','#ffe6a0','#ffffff'],24,6);flash('#36264b',.2);}
    });},visualKind:'fusion_eclipse1',visualData(){return {state:{x:state.x,y:state.y,elapsed:state.elapsed,spent:state.spent}};},draw(){drawBaseSoulVisual('fusion_eclipse1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});}});
  },
  fusion_tempest(g,k){
    const current=e=>!e.dead&&!e.hidden&&isCurrent(e);
    for(const bolt of tempestVolley(g.spellPow,k)){
      const fire=bolt.element==='fire',col=fire?'#ffaa44':'#bfeaff';
      missile({wx:player.x,y:player.y-10,...aim(player.dir*bolt.speed,bolt.vy),r:bolt.r,dmg:bolt.damage,txt:col,delay:bolt.delay,life:TEMPEST_TIMING.life,element:bolt.element,
        sweepPierce:true,active:()=>!player.dead&&player.hp>0&&player.connected!==false,
        sweep:(m,ax,ay,bx,by)=>rotBombContact(m,ax,ay,bx,by,{targets:game.enemies,platforms:platforms(),ground:GROUND,width:WORLD_W,eligible:current}),
        impact(m,e){if(e)applyTempestImpact(e,m.element,m.lastDamageDealt||0,{eligible:current,setBurn});burst(m.wx,m.y,fire?['#ff6600','#ffcc66']:['#bfeaff','#ffffff'],8,3);},
        visualKind:'fusion_tempest1',visualData(){return {col,fire};},draw(){drawBaseSoulVisual('fusion_tempest1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});}
      });
    }
  },
  fusion_storm(g,k){
    const state=createStormBloom(player,g.spellPow,k,{platforms:platforms(),ground:GROUND,width:WORLD_W});
    const current=e=>!e.dead&&!e.hidden&&isCurrent(e);
    if(!state.zones.some(z=>z.valid))return false;
    addFx({state,update(dt){return stepStormBloom(state,dt,game.enemies,{
      active:()=>!player.dead&&player.hp>0&&player.connected!==false,eligible:current,
      supported:z=>!platforms().length?Math.abs(z.y-GROUND)<2:platforms().some(p=>!p.off&&z.x>=p.wx&&z.x<=p.wx+p.w&&Math.abs(p.y-z.y)<2),
      clearPath:(z,e)=>wallContact(platforms(),z.x,z.y-10,e.wx,e.y)>1,
      hit:(e,d)=>zap(e,d,'#e3f68b'),
      onStrike:z=>burst(z.x,z.y-8,['#d1f49b','#ffee55','#ffffff'],14,5)
    });},visualKind:'fusion_storm1',visualData(){return {state:{elapsed:state.elapsed,zones:state.zones.map(z=>({x:z.x,y:z.y,valid:z.valid,spent:z.spent,start:z.start}))}};},draw(){drawBaseSoulVisual('fusion_storm1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});}});
  },
  // 🦇 a swarm erupts from the cloak, each bat curves to its prey and bites
  bat(g, k) {
    const t = visible(g); if (!t.length) return false;
    const n = Math.min(12, Math.max(6, t.length * 2)), per = new Map();
    for (let i = 0; i < n; i++) { const e = t[i % t.length]; per.set(e, (per.get(e) || 0) + 1); }
    const dmgFor = e => Math.round((20 + g.spellPow) * k / per.get(e));
    burst(player.x, player.y - 6, ['#4a1460', '#2a0838', '#8844bb'], 18, 4);
    for (let i = 0; i < n; i++) {
      const e = t[i % t.length], sx0 = player.x + (random() - .5) * 16, sy0 = player.y - 8 + (random() - .5) * 10;
      const ctrl = [(sx0 + e.wx) / 2 + (random() - .5) * 140, Math.min(sy0, e.y) - 60 - random() * 70];
      addFx({ t: -i * 45, dur: 420 + random() * 220, s0: [sx0, sy0], ctrl, e, bit: false, flee: 0, x: sx0, y: sy0, dir: 1, seed: random() * 1000,
        update(dt) {
          this.t += dt; if (this.t < 0) return true;
          if (!this.bit) {
            const p = Math.min(1, this.t / this.dur), q = 1 - p, ex = this.e.wx, ey = this.e.y - 6;
            const nx = q * q * this.s0[0] + 2 * q * p * this.ctrl[0] + p * p * ex, ny = q * q * this.s0[1] + 2 * q * p * this.ctrl[1] + p * p * ey;
            this.dir = nx >= this.x ? 1 : -1; this.x = nx; this.y = ny;
            if (p >= 1) { this.bit = true; if (isCurrent(this.e)) zap(this.e, dmgFor(this.e), '#cc77ff'); burst(this.x, this.y, ['#ff3355', '#8844bb', '#2a0838'], 6, 3.5); }
            return true;
          }
          this.flee += dt; this.x += this.dir * 2.2; this.y -= 2.6; return this.flee < 380;
        },
        visualKind:'bat1',visualData(){return {};},draw(){drawBaseSoulVisual('bat1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});},
      });
    }
  },
  // 🦴 three sharpened bones spin out, shattering into shards on impact
  bone(g, k) {
    for (let i = -1; i <= 1; i++) missile({ wx: player.x + player.dir * 22, y: player.y - 8 + i * 12, ...aim(player.dir * 9.5, i * .5), r: 6, dmg: Math.round((32 + g.spellPow) * k), txt: '#e8dcc0', delay: (i + 1) * 60,
      impact(m) { burst(m.wx, m.y, ['#efe6d2', '#c8b890', '#ffffff'], 9, 4); },
      visualKind:'bone1',visualData(){return {};},draw(){drawBaseSoulVisual('bone1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
  },
  // 👻 the knight dissolves into a wraith: blue wisps and after-images while untouchable
  ghost(g) {
    player.wraith = true; player.wraithT = 2500;
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; },
      visualKind:'ghost1',visualData(){return {};},draw(){drawBaseSoulVisual('ghost1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    addFx({ t: 0, update(dt) { this.t += dt; if (player.wraith && random() < .5) addPart(player.x + (random() - .5) * 18, player.y + 10, random() < .5 ? '#aaccff' : '#ffffff', 1, 1.2); return player.wraith; }, draw() {} });
    burst(player.x, player.y, ['#aaccff', '#ffffff', '#5577cc'], 20, 4);
  },
  // 🩸 blood gathers into the knight, then bursts out as a ring of droplets and a shockwave
  blood(g, k) {
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 220; },
      visualKind:'blood1',visualData(){return {};},draw(){drawBaseSoulVisual('blood1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    g.later(220, () => {
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 380; },
        visualKind:'blood2',visualData(){return {};},draw(){drawBaseSoulVisual('blood2',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
      for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2;
        missile({ wx: player.x, y: player.y, vx: Math.cos(ang) * 8.5, vy: Math.sin(ang) * 8.5, r: 6, dmg: Math.round((38 + g.spellPow) * k * bloodMult()), txt: '#ff4466', life: 700, gravity: .05,
          impact(m) { burst(m.wx, m.y, ['#cc0033', '#880018', '#ff6688'], 6, 3); },
          visualKind:'blood3',visualData(){return {};},draw(){drawBaseSoulVisual('blood3',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
      }
      flash('#440000', .4, 8);
    });
  },
  // 🌑 vanish in smoke, a shadow streak, reappear behind the target and cut it
  shadow(g, k) {
    const [t] = nearest(g, player.x, player.y, 1); if (!t) return false;
    const side = t.wx >= player.x ? 1 : -1, ox = player.x, oy = player.y;
    const nx = Math.max(20, Math.min(WORLD_W - 20, t.wx + side * (t.w / 2 + 22)));
    const smoke = (x, y) => addFx({ t: 0, x, y, puffs: Array.from({ length: 9 }, () => [(random() - .5) * 26, (random() - .5) * 30, 5 + random() * 7]),
      update(dt) { this.t += dt; return this.t < 520; },
      visualKind:'shadow1',visualData(){return {};},draw(){drawBaseSoulVisual('shadow1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    smoke(ox, oy);
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 260; },
      visualKind:'shadow2',visualData(){return {ox,oy,nx,t:{y:t.y}};},draw(){drawBaseSoulVisual('shadow2',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    player.x = nx; player.y = Math.min(player.y, t.y); player.vy = 0; player.dir = -side; player.iframes = Math.max(player.iframes, 300);
    smoke(nx, player.y);
    const d = Math.round((26 + g.spellPow) * k); zap(t, d, '#aa99dd'); knock(t, -side, 6);
    addFx({ t: 0, x: t.wx, y: t.y - 6, dir: -side, update(dt) { this.t += dt; return this.t < 300; },
      visualKind:'shadow3',visualData(){return {};},draw(){drawBaseSoulVisual('shadow3',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    flash('#000011', .3);
  },
  // ⚡ a crackling bolt leaps from the knight's hand to the nearest foe, then on to the next
  lightning(g, k) {
    const chain = nearest(g, player.x, player.y, 5); if (!chain.length) return false;
    let fx = player.x + player.dir * 10, fy = player.y - 14;
    chain.forEach((e, i) => {
      const from = [fx, fy]; fx = e.wx; fy = e.y - 6;
      const d = Math.max(8, Math.round(((38 + g.spellPow) - i * 6) * k));
      addFx({ t: -i * 70, from, e, pts: null, done: false,
        update(dt) { this.t += dt; if (this.t < 0) return true;
          if (!isCurrent(this.e)) return false;
          if (!this.done) { this.done = true; zap(this.e, d, '#ffee55'); burst(this.e.wx, this.e.y - 6, ['#ffffff', '#ffee55', '#88ccff'], 8, 4); }
          if (!this.pts || random() < .5) this.pts = jagged(this.from[0], this.from[1], this.e.wx, this.e.y - 6, 9, 14);
          return this.t < 260; },
        visualKind:'lightning1',visualData(){return {end:[this.e.wx,this.e.y-6]};},draw(){drawBaseSoulVisual('lightning1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    });
    flash('#222244', .25);
  },
  // ❄️ a ring of frost sweeps out; enemies freeze inside ice as it reaches them
  ice(g, k) {
    const t = visible(g); if (!t.length) return false;
    const ox = player.x, oy = player.y, R = 480, dur = 520, done = new Set();
    addFx({ t: 0, shards: Array.from({ length: 22 }, (_, i) => i / 22 * Math.PI * 2),
      update(dt) { this.t += dt; const r = R * Math.min(1, this.t / dur);
        for (const e of t) if (!done.has(e) && Math.hypot(e.wx - ox, (e.y - oy) * 1.6) < r) { done.add(e); if (isCurrent(e)) { e.frozen = 2500 + 1500 * (k - 1); zap(e, Math.round((14 + g.spellPow) * k), '#bfeaff'); burst(e.wx, e.y, ['#ffffff', '#bfeaff', '#88ddff'], 10, 3); } }
        if (random() < .6) addPart(ox + (random() - .5) * r * 2, oy - 60 + random() * 40, '#e8f8ff', 1, .6);
        return this.t < dur + 200; },
      visualKind:'ice1',visualData(){return {dur,R,ox,oy};},draw(){drawBaseSoulVisual('ice1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    flash('#002233', .3);
  },
  // 💀 grinning skulls with green ghost-fire tails, drifting toward the nearest foe
  skull(g, k) {
    for (let i = 0; i < 5; i++) missile({ wx: player.x, y: player.y - 10, ...aim(player.dir * (6.5 + random() * 2), (random() - .5) * 3), r: 7, dmg: Math.round((24 + g.spellPow) * k), txt: '#bbffbb', delay: i * 110, homing: .06, trailN: 10, life: 1500,
      impact(m) { burst(m.wx, m.y, ['#88ff99', '#e8e4d8', '#33aa55'], 10, 4); },
      visualKind:'skull1',visualData(){return {};},draw(){drawBaseSoulVisual('skull1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
  },
  // 💜 crimson tendrils latch onto every foe on screen; life flows back along them as orbs
  drain(g, k) {
    const t = visible(g); if (!t.length) return false;
    let total = 0, pending = 0, shown = false;
    for (const e of t) {
      const before = e.hp, d = Math.round((22 + g.spellPow) * k); zap(e, d, '#dd77dd');
      const heal = Math.max(1, Math.round((before - e.hp) * .5)); total += heal; pending += 3;
      addFx({ t: 0, e, ex: e.wx, ey: e.y, update(dt) { this.t += dt; if (isCurrent(this.e)) { this.ex = this.e.wx; this.ey = this.e.y; } return this.t < 650; },
        visualKind:'drain1',visualData(){return {};},draw(){drawBaseSoulVisual('drain1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
      for (let j = 0; j < 3; j++) addFx({ t: -j * 120 - 80, e, x: e.wx, y: e.y, amt: Math.floor(heal / 3) + (j < heal % 3 ? 1 : 0),
        update(dt) { this.t += dt; if (this.t < 0) { this.x = this.e.wx; this.y = this.e.y; return true; }
          const dx = player.x - this.x, dy = player.y - 6 - this.y, d2 = Math.hypot(dx, dy);
          if (d2 < 10) { player.hp = Math.min(player.maxHp, player.hp + this.amt); updateHP(); addPart(player.x, player.y, '#55ff99', 2, 2);
            if (--pending <= 0 && !shown) { shown = true; floatTxt(player.x, player.y - 48, '+' + total + ' HP', '#55ff99'); } return false; }
          const sp = Math.min(9, 3 + this.t * .02); this.x += dx / d2 * sp; this.y += dy / d2 * sp; return true; },
        visualKind:'drain2',visualData(){return {};},draw(){drawBaseSoulVisual('drain2',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    }
    flash('#220022', .3);
  },
  // 🔥 a spray of roaring fireballs that arc down and explode
  fire(g, k) {
    for (let i = 0; i < 8; i++) missile({ wx: player.x, y: player.y, ...aim(player.dir * (5 + random() * 6), -3 + random() * 5), r: 7, dmg: Math.round((30 + g.spellPow) * k), txt: '#ffaa44', delay: i * 70, gravity: .14, life: 1200, seed: random() * 100,
      onTick(m) { if (random() < .5) addPart(m.wx, m.y, random() < .5 ? '#ff6600' : '#ffcc33', 1, 1.2); },
      impact(m) {
        addFx({ t: 0, x: m.wx, y: m.y, update(dt) { this.t += dt; return this.t < 320; },
          visualKind:'fire1',visualData(){return {};},draw(){drawBaseSoulVisual('fire1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
        burst(m.wx, m.y, ['#ff6600', '#ffcc33', '#661100'], 12, 5); },
      visualKind:'fire2',visualData(){return {};},draw(){drawBaseSoulVisual('fire2',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    flash('#440000', .35, 5);
  },
  // 🐍 three globs arc out and leave bubbling poison pools
  venom(g, k) {
    const d = Math.round((12 + g.spellPow * .7) * k);
    for (let i = 0; i < 3; i++) missile({ wx: player.x, y: player.y - 8, ...aim(player.dir * (4 + i * 2.2), -4 - i * .6), r: 7, dmg: d, txt: '#aaff66', gravity: .2, life: 1400,
      impact(m) { const x = m.wx, y = Math.min(m.y, GROUND - 4); burst(x, y, ['#7acc2a', '#3a6a14'], 8, 3);
        addFx({ t: 0, tick: 0, update(dt) { this.t += dt; if ((this.tick += dt) >= 400) { this.tick = 0; for (const e of game.enemies) if (!e.dead && Math.abs(e.wx - x) < 48 && Math.abs(e.y - y) < 50) { zap(e, Math.max(2, Math.round(d * .25)), '#aaff66'); setPoison(e,{ t: 2000, n: 3, d: Math.max(2, Math.round(d * .15)), k: 0 }); } }
            if (random() < .3) addPart(x + (random() - .5) * 70, y, '#9aff4a', 1, .8); return this.t < 2400; },
          visualKind:'venom1',visualData(){return {x,y};},draw(){drawBaseSoulVisual('venom1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} }); },
      visualKind:'venom2',visualData(){return {};},draw(){drawBaseSoulVisual('venom2',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
  },
  // 🌿 thorns burst from the ground one after another, rooting what they catch
  thorn(g, k) {
    const d = Math.round((20 + g.spellPow) * k), dir = player.dir, hit = new Set();
    for (let i = 0; i < 6; i++) { const x = player.x + dir * (40 + i * 38), y = GROUND - 2;
      g.later(i * 70, () => { const ground = player.onGround ? player.y + player.h / 2 : y;
        for (const e of game.enemies) if (!e.dead && !hit.has(e) && Math.abs(e.wx - x) < 26 && Math.abs(e.y + e.h / 2 - ground) < 60) { hit.add(e); zap(e, d, '#9aff7a'); e.stun = Math.max(e.stun, 900); e.vy = Math.min(e.vy || 0, -3); }
        addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; }, visualKind:'thorn1',visualData(){return {x,ground};},draw(){drawBaseSoulVisual('thorn1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} }); }); }
  },
  // ⚙️ brass cogs spin out and bounce along the floor, cutting through foes
  gear(g,k){
    const d=Math.round((16+g.spellPow*.8)*k);
    for(let i=0;i<4;i++)missile({wx:player.x,y:player.y-6,...aim(player.dir*(6+i*.8),-2-i),r:8,dmg:d,txt:'#ffd27a',delay:i*90,gravity:COG_TIMING.gravity/3600,life:COG_TIMING.life,pierce:true,seed:i,
      cogFlight:{platforms,eligible:isCurrent,active:()=>!player.dead&&player.hp>0&&player.connected!==false,onBounce:m=>addPart(m.wx,m.y+m.r,'#ffcc66',3,2)},
      visualKind:'gear1',visualData(){return {};},draw(){drawBaseSoulVisual('gear1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});}
    });
  },
  // ✨ a lance of light across the screen; the dead suffer most
  holy(g, k) {
    const d = Math.round((26 + g.spellPow) * k), x0 = player.x + player.dir * 16, y = player.y - 8, x1 = x0 + player.dir * (g.aimUp ? 300 : 440), y1 = g.aimUp ? y - 220 : y;
    const UNDEAD = /Skeleton|Ghost|Wraith|Ghoul|Husk|Bones|Walker|Necromancer|Caller|Witch|Wisp/;
    let n = 0;
    for (const e of game.enemies) { if (e.dead) continue; const t = Math.max(0, Math.min(1, ((e.wx - x0) * (x1 - x0) + (e.y - y) * (y1 - y)) / ((x1 - x0) ** 2 + (y1 - y) ** 2)));
      if (Math.hypot(x0 + (x1 - x0) * t - e.wx, y + (y1 - y) * t - e.y) < e.h / 2 + 8) { zap(e, Math.round(d * (UNDEAD.test(e.type.label || '') ? 1.6 : 1)), '#fff0b0'); n++; } }
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 320; }, visualKind:'holy1',visualData(){return {x0,y,x1,y1};},draw(){drawBaseSoulVisual('holy1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
    flash('#332a00', .2);
    void n;
  },
  // 🌀 a rift opens on the nearest foe ahead, drags everything near it in, then bursts
  void(g, k) {
    const d = Math.round((30 + g.spellPow * 1.1) * k);
    const t = game.enemies.filter(e => !e.dead && (e.wx - player.x) * player.dir > -20 && Math.abs(e.wx - player.x) < 480).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const x = t ? t.wx : player.x + player.dir * 200, y = t ? t.y : player.y - 10;
    addFx({ t: 0, update(dt) { this.t += dt;
        for (const e of game.enemies) if (!e.dead && !e.isBoss && Math.hypot(e.wx - x, e.y - y) < 150) { e.vx += Math.sign(x - e.wx) * .6; if (e.type.flying) e.vy += Math.sign(y - e.y) * .4; }
        if (this.t >= 900 && !this.done) { this.done = true; burst(x, y, ['#8a2aff', '#2a0848', '#e0b0ff'], 22, 6); for (const e of game.enemies) if (!e.dead && Math.hypot(e.wx - x, e.y - y) < 110) zap(e, d, '#d0a0ff'); }
        return this.t < 1000; },
      visualKind:'void1',visualData(){return {x,y};},draw(){drawBaseSoulVisual('void1',this,this.visualData(),{ctx,player,worldToScreen,glow,drawBat,jagged,strokePts,random});} });
  },
};
}
