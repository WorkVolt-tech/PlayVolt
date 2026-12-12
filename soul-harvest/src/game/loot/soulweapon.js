// Soul-infused weapons. One soul per weapon. The weapon glows in the soul's colour, its swing trail / shots take
import { visualMix } from './dualWeaponVisuals.js';
import { lightningArc } from '../combat/elemFx.js';
import { slashGeometry, drawSoulSlash, drawSoulMelee, drawSoulImpact } from './weaponSoulVisuals.js';
import { createCreatureWeaponPayloads, CREATURE_WEAPON_TEXT } from './creatureWeapon.js';
import { contact, wallContact, enemyContact, visible, nextSoulShot, applySoulControl } from './soulCombatChecks.js';
import { platforms } from '../world/level.js';
import { bloodMult, meleeDamage } from '../combat/attrs.js';
import { MELEE_SOUL_SCALE, RANGED_SOUL_SCALE, releaseBudget, claimDamage, claimActivation, guardSoul } from './soulBalance.js';
import { addFx as enqueueFx, soulWeaponMultiplier } from '../combat/skills.js';
import { formPayload, formOf } from '../combat/soulforms.js';
import { CREATURE_SOULS, SOUL } from '../combat/souls.js';
import { S, ctx, shake, cam, VW, VH } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';

// that colour, and its signature moment becomes a soul attack:
//
//   WHAT happens is the soul's PAYLOAD (fire bursts, ice freezes, lightning chains, bats bite, bone spikes erupt,
//   blood heals, shadow echoes, skulls hunt, drain restores, the wraith passes through everything).
//   HOW it is delivered is the WEAPON's SHAPE (a sword throws a short crescent, a greatsword releases a large mid-range crescent,
//   an axe is thrown and comes back, a scythe reaps a full circle, daggers fan out, a spear fires a lance, gauntlets
//   raise a pillar, a whip lashes up to 3 foes; ranged weapons carry it on their shots, each in their own rhythm).
//
// 15 base souls and 26 creature variants × 17 weapon types. Creature variants
// have dedicated signature payloads, separate from marble parent effects.
// Damage runs through meleeDamage (weapon scaling, attributes, crits) and grows with the soul's rank.


export const WSOUL_COL = { venom: '#8ae03a', thorn: '#6acc4a', gear: '#e8b050', holy: '#fff0a0', void: '#a04aff', bat: '#a066dd', bone: '#e8d8b0', ghost: '#bfd8ff', blood: '#ff2a4a', shadow: '#6a5aaa', lightning: '#ffe04a', ice: '#9fe8ff', skull: '#7aff9a', drain: '#e070e0', fire: '#ff7a2a' };
export const PAYLOAD_TXT = {
  fire: 'bursts into flame around each foe it hits and sets them burning', ice: 'freezes the foes it hits', lightning: 'chains lightning to 3 more foes',
  bat: 'releases bats that bite nearby foes', bone: 'raises bone spikes that stun', blood: 'heals you for part of the damage',
  shadow: 'strikes again a moment later', skull: 'sends a skull hunting another foe', drain: 'restores HP and mana',
  ghost: 'passes through walls and armor, and makes you untouchable for an instant',
  venom: 'leaves a poison cloud that poisons every foe in it', thorn: 'raises thorns that root foes in place', gear: 'ricochets a cog through 2 more foes',
  holy: 'calls down a pillar of light (+60% vs undead)', void: 'opens a small rift that drags foes together and bursts',
};
export const SHAPE_TXT = {
  sword: 'Finisher throws a short-range blade-sized soul slash', greatsword: 'Finisher throws a large blade-sized mid-range soul slash', axe: 'Finisher throws a spinning soul axe that comes back',
  scythe: 'Finisher reaps a full circle', daggers: 'Finisher fans out 3 soul knives', spear: 'Finisher fires a piercing lance', gauntlets: 'Finisher raises a soul pillar under the nearest foe',
  whip: 'Finisher lashes up to 3 foes at once', bow: 'Volley arrows carry the soul', crossbow: 'Every bolt carries the soul', staff: 'Every third orb carries the soul',
  wand: 'Every third spark carries the soul', glock: 'Every 4th shot carries the soul', revolver: 'Every shot carries the soul', machinegun: 'Every 6th bullet carries the soul',
  rifle: 'The last round of each burst carries the soul', bazooka: 'Rockets carry the soul and its blast is doubled',
};
export const wsoulDesc = (type, soul) => `${SOUL[soul].icon} ${SOUL[soul].name} soul — ${SHAPE_TXT[type] || 'Finisher releases the soul'}, which ${PAYLOAD_TXT[soul]}.`;
export const wsoulCost = { souls: 40, dust: 20 };

const ws = () => (S.kit && S.kit.stats.wsoul) || null;
const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
const rankMul = (w=ws()) => soulWeaponMultiplier(w?.rank||1);
// Scope follows synchronous and delayed soul callbacks, not the currently equipped weapon.
let activeRelease=null;
function withRelease(release,fn){const prev=activeRelease;activeRelease=release;try{return fn();}finally{activeRelease=prev;}}
function addFx(f){const release=activeRelease;if(release&&f.update){const update=f.update;f.update=function(...args){return withRelease(release,()=>update.apply(this,args));};}return enqueueFx(f);}
function soulLater(ms,fn){const release=activeRelease;game.later(ms,()=>withRelease(release,fn));}
function hurt(e,base,col,spectral=false,weapon=activeRelease?.weapon||S.ATK.type){
  if(!e||e.dead||e.hidden||player.dead)return 0;
  const allowed=claimDamage(activeRelease?.budget,e,base);if(!allowed)return 0;
  const r=meleeDamage(allowed,e,weapon,{ignoreArmor:spectral});
  const d=r.dmg,before=e.hp;
  e.lastWeapon=weapon;e.hit(d); e.hitFlash = Math.max(e.hitFlash || 0, 90);
  floatTxt(e.wx, e.y - 34, '-' + d, r.crit ? '#ffffff' : col); if (r.crit) floatTxt(e.wx, e.y - 48, 'CRIT!', '#fff0a0');
  return Math.max(0,before-e.hp);
}
const near = (x, y, r, skip, n = 6) => foes().filter(e => !skip.has(e) && Math.hypot(e.wx - x, e.y - y) < r).sort((a, b) => Math.hypot(a.wx - x, a.y - y) - Math.hypot(b.wx - x, b.y - y)).slice(0, n);
function ring(x, y, col, R, ms = 320, flat = .5) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(worldToScreen(x), y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
function zapLine(a,b,col){
 const x=a.x,y=a.y,tx=b.x,ty=b.y;addFx({t:0,update(dt){this.t+=dt;return this.t<240;},draw(){lightningArc(ctx,worldToScreen(x),y,worldToScreen(tx),ty,this.t,1,1.25,1-this.t/240,col);}});
}
const heal = n => { if (n <= 0 || player.dead) return; player.hp = Math.min(player.maxHp, player.hp + n); if (S.updateHP) S.updateHP(); };

// ── payloads: what the soul does where the attack lands. e = foe hit (or null), D = base damage of the soul attack ──
const PAYLOAD = {
  fire(x, y, e, D) { ring(x, y, '#ff7a2a', 60); addPart(x, y, '#ff6600', 10, 5);
    for (const o of near(x, y, 65, new Set())) { hurt(o, D * (o === e ? 1 : .6), '#ffaa44'); if(!o.dead)o.burn={t:2000,d:Math.max(o.burn?.d||0,2,Math.round(D*.12)),k:o.burn?.t>0?(o.burn.k||0):0}; } },
  ice(x, y, e, D) { ring(x, y, '#bfeaff', 50, 300, .6); for (const o of e ? [e] : near(x, y, 50, new Set(), 2)) { hurt(o, D, '#bfeaff'); if (applySoulControl(o,'frozen',1400)) { floatTxt(o.wx, o.y - 56, 'FROZEN', '#9fe0ff'); } } },
  lightning(x, y, e, D) { const hit = new Set(e ? [e] : []); if (e) hurt(e, D, '#ffee66'); let from = { x, y };
    for (const o of near(x, y, 190, hit, 3)) { zapLine(from, { x: o.wx, y: o.y }, '#ffe04a'); hurt(o, D * .7, '#ffee66'); hit.add(o); from = { x: o.wx, y: o.y }; } },
  bat(x, y, e, D) { if (e) hurt(e, D * .6, '#c8a0ff');
    for (const o of near(x, y, 170, new Set(), 3)) addFx({ t: 0, o, sx: x, sy: y - 10, update(dt) { this.t += dt; if (this.t >= 260 && !this.done) { this.done = true; hurt(this.o, D * .45, '#c8a0ff'); addPart(this.o.wx, this.o.y, '#4a1460', 5, 3); } return this.t < 280; },
      draw() { const k = Math.min(1, this.t / 260), bx = worldToScreen(this.sx + (this.o.wx - this.sx) * k), by = this.sy + (this.o.y - this.sy) * k - Math.sin(k * Math.PI) * 30; glow(bx, by, '#8a3acc', 6, .6); ctx.fillStyle = '#2a0838'; ctx.fillRect(bx - 4, by - 1, 8, 2); } }); },
  bone(x, y, e, D) { for (const o of e ? [e, ...near(x, y, 60, new Set([e]), 2)] : near(x, y, 60, new Set(), 3)) { hurt(o, D * (o === e ? 1 : .6), '#e8d8b0'); if(applySoulControl(o,'stun',500)){knock(o,0,0);o.vy=Math.min(o.vy||0,-4);}
      addFx({ t: 0, x: o.wx, y: o.y + o.h / 2, update(dt) { this.t += dt; return this.t < 350; }, draw() { const k = this.t < 100 ? this.t / 100 : 1 - (this.t - 100) / 250, sx = worldToScreen(this.x); ctx.save(); ctx.globalAlpha = Math.max(0, k); ctx.fillStyle = '#e8e4d8';
        for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(sx + dx - 3, this.y); ctx.lineTo(sx + dx, this.y - 26 * k - (dx ? 0 : 8)); ctx.lineTo(sx + dx + 3, this.y); ctx.fill(); } ctx.restore(); } }); } },
  blood(x, y, e, D) { let got = 0; for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) got += hurt(o, D * bloodMult(), '#ff4466'); addPart(x, y, '#cc0033', 10, 4);
    const h = Math.max(1, Math.round(got * .35)); if (got) { heal(h); floatTxt(player.x, player.y - 50, '+' + h + ' HP', '#55ff99'); } },
  shadow(x, y, e, D) { const ts = e ? [e] : near(x, y, 60, new Set(), 2); for (const o of ts) hurt(o, D * .8, '#a89aff');
    soulLater(280, () => { for (const o of ts) if (!o.dead) { hurt(o, D * .8, '#a89aff'); addPart(o.wx, o.y, '#3a2a6a', 8, 4); } }); },
  skull(x, y, e, D) { if (e) hurt(e, D * .7, '#bbffbb'); const t = near(x, y, 320, new Set(e ? [e] : []), 1)[0];
    if (t) addFx({ t: 0, x, y, o: t, update(dt) { this.t += dt; const dx = this.o.wx - this.x, dy = this.o.y - this.y, d = Math.hypot(dx, dy); if (d < 12 || this.o.dead) { if (!this.o.dead) hurt(this.o, D, '#bbffbb'); addPart(this.x, this.y, '#88ff99', 8, 4); return false; } this.x += dx / d * 8; this.y += dy / d * 8; return this.t < 1500; },
      draw() { const sx = worldToScreen(this.x); glow(sx, this.y, '#33cc66', 9, .7); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(sx, this.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1a1010'; ctx.fillRect(sx - 3, this.y - 2, 2, 2); ctx.fillRect(sx + 1, this.y - 2, 2, 2); } }); },
  drain(x, y, e, D) { let got = 0; for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) got += hurt(o, D, '#e8a0e8');
    if (got) { heal(Math.round(got * .2)); player.mp = Math.min(player.maxMp, player.mp + Math.max(2, Math.round(got * .08))); if (S.updateMP) S.updateMP(); addPart(player.x, player.y, '#e070e0', 6, 2); } },
  venom(x, y, e, D) { ring(x, y, '#8ae03a', 55, 500, .4); for (const o of near(x, y, 60, new Set())) { hurt(o, D * (o === e ? .8 : .5), '#aaff66'); if(!o.dead)o.poison={t:3000,n:Math.max(3,o.poison?.n||0),d:Math.max(2,o.poison?.d||0,Math.round(D*.18)),k:o.poison?.t>0?(o.poison.k||0):0}; } },
  thorn(x, y, e, D) { for (const o of e ? [e, ...near(x, y, 55, new Set([e]), 2)] : near(x, y, 55, new Set(), 3)) { hurt(o, D * (o === e ? 1 : .6), '#9aff7a'); applySoulControl(o,'stun',1000); addPart(o.wx, o.y + o.h / 2, '#3a6a1a', 8, 4); } },
  gear(x, y, e, D) { const hit = new Set(e ? [e] : []); if (e) hurt(e, D, '#ffd27a'); let from = { x, y };
    for (const o of near(x, y, 220, hit, 2)) { zapLine(from, { x: o.wx, y: o.y }, '#e8b050'); hurt(o, D * .75, '#ffd27a'); hit.add(o); from = { x: o.wx, y: o.y }; addPart(o.wx, o.y, '#d8a040', 6, 3); } },
  holy(x, y, e, D) { for (const o of e ? [e] : near(x, y, 50, new Set(), 2)) { const und = /Skeleton|Ghost|Wraith|Ghoul|Husk|Wisp|Walker|Bones|Necromancer|Caller|Witch|Colossus|Grave/.test(o.type.label || ''); hurt(o, D * (und ? 1.6 : 1), '#fff0b0');
      addFx({ t: 0, x: o.wx, y: o.y, update(dt) { this.t += dt; return this.t < 300; }, draw() { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - this.t / 300; ctx.fillStyle = '#ffe08a'; ctx.fillRect(worldToScreen(this.x) - 6, this.y - 160, 12, 180); ctx.restore(); } }); } },
  void(x, y, e, D) { for (const o of near(x, y, 110, new Set())) { if (!o.isBoss) { o.vx += Math.sign(x - o.wx) * 5; } hurt(o, D * (o === e ? 1 : .6), '#d0a0ff'); } ring(x, y, '#a04aff', 70, 400, .8); addPart(x, y, '#8a2aff', 14, 5); },
  ghost(x, y, e, D) { for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) hurt(o, D * 1.1, '#cfe4ff', true);
    guardSoul(player,300); addPart(x, y, '#bfd8ff', 8, 3); },
};
// Canvas/player are live game bindings and are not initialized at module load.
let signatures=null,signatureContext=null;
function signature(id,...args){
  if(!signatures||signatureContext!==ctx){signatureContext=ctx;signatures=createCreatureWeaponPayloads({near,hurt,heal,ring,zapLine,addFx,ctx,worldToScreen,addPart,player,glow});}
  return signatures[id](...args);
}
for(const s of CREATURE_SOULS){
  PAYLOAD[s.id]=(...args)=>signature(s.id,...args);
  PAYLOAD_TXT[s.id]=CREATURE_WEAPON_TEXT[s.id];
  WSOUL_COL[s.id]=s.col;
}
for(const s of Object.values(SOUL).filter(s=>s.legendary)){PAYLOAD[s.id]=(...args)=>PAYLOAD[s.baseSkill](...args);PAYLOAD_TXT[s.id]=PAYLOAD_TXT[s.baseSkill];WSOUL_COL[s.id]=s.col;}
export function weaponSoulReady(type,id){return Object.prototype.hasOwnProperty.call(SHAPE_TXT,type)&&Object.prototype.hasOwnProperty.call(PAYLOAD,id)&&typeof PAYLOAD[id]==='function'&&!!PAYLOAD_TXT[id]&&!!WSOUL_COL[id];}
export const soulPassesWalls=id=>id==='ghost'||!!SOUL[id]?.parents?.includes('ghost');
function snapshotSoul(w=ws()){return activeRelease|| (w?{...w,weapon:S.ATK.type,form:formOf(),mix:S.kit?.gear?.weapon?.look?.mix||null}:null);}
function payload(x,y,e,D,w=snapshotSoul()){
 if(!w||!PAYLOAD[w.id]||player.dead)return;
 if(!w.budget)w.budget=releaseBudget(D);
 if(!claimActivation(w.budget))return;
 return withRelease(w,()=>{const form=w.budget.formUsed?null:(w.form===undefined?formOf():w.form);w.budget.formUsed=true;
  // Keep the form's damage multiplier on every contact; only the bonus quake/shards/echo fires once.
  formPayload(PAYLOAD[w.id],x,y,e,D,w.form===undefined?formOf():w.form,!!form);
 });
}   // the class reshapes it (soulforms.js)

// ── melee shapes: the finisher of the combo releases the soul in the weapon's own way ──
const fwd = () => player.dir;
function slash(type,D,col,blade){
  const geo=slashGeometry(type,blade),dir=fwd(),origin=player.x+dir*geo.launch,y=player.y-5,soul=snapshotSoul(),hit=new Set();
  addFx({t:0,x:origin,y,update(dt){if(player.dead)return false;const previous=this.x;this.t=Math.min(geo.ms,this.t+dt);const next=origin+dir*geo.range*this.t/geo.ms;
    const wall=soulPassesWalls(soul.id)?Infinity:wallContact(platforms,previous,y,next,y);
    this.x=Number.isFinite(wall)?previous+(next-previous)*wall:next;
    for(const e of foes()){if(hit.has(e))continue;const t=enemyContact(e,previous,y,next,y,geo.w*.65,geo.h);
      if(t<=1&&t<wall){hit.add(e);payload(e.wx,e.y,e,D,soul);soulImpact(type,soul,e.wx,e.y,geo.h*.8);}}
    if(Number.isFinite(wall)){soulImpact(type,soul,this.x,y,geo.h*.6);return false;}
    return this.t<geo.ms;},draw(){if(visible(this.x,y,cam,VW,VH,110))drawSoulSlash(ctx,worldToScreen(this.x),y,dir,geo,soul.id,col,this.t,soul.mix);}});
}
function soulImpact(type,soul,x,y,r){const ms=type==='bazooka'?540:320;addFx({t:0,update(dt){this.t+=dt;return this.t<ms;},draw(){if(!visible(x,y,cam,VW,VH,r+30))return;drawSoulImpact(ctx,type,soul.id,soul.col||WSOUL_COL[soul.id],worldToScreen(x),y,this.t,ms,r,soul.mix);}});}
function traveller(o) {          // a moving hitbox that applies the payload to each foe once
  o.t = 0; o.hit = new Set(); o.soul=snapshotSoul(); o.dir=fwd();
  o.update = function (dt) {
    if(player.dead)return false;
    const step=Math.max(0,Math.min(dt,this.life-this.t))/16.667,px=this.x,py=this.y;this.t+=dt;
    if(this.back&&this.t>this.back){this.vx+=Math.sign(player.x-this.x)*.9*step;this.vx=Math.max(-13,Math.min(13,this.vx));}
    const nx=px+this.vx*step,ny=py+(this.vy||0)*step;
    const wall=soulPassesWalls(this.soul.id)?Infinity:wallContact(platforms,px,py,nx,ny);
    this.x=Number.isFinite(wall)?px+(nx-px)*wall:nx;this.y=Number.isFinite(wall)?py+(ny-py)*wall:ny;
    for(const e of foes()){if(this.hit.has(e))continue;const t=enemyContact(e,px,py,nx,ny,this.r,this.r);if(t<=1&&t<wall){this.hit.add(e);payload(e.wx,e.y,e,this.D,this.soul);soulImpact(this.type,this.soul,e.wx,e.y,20);}}
    if(Number.isFinite(wall)){soulImpact(this.type,this.soul,this.x,this.y,18);return false;}
    if(this.back&&this.t>this.back+100&&Math.abs(player.x-this.x)<20)return false;
    if (visible(this.x,this.y,cam,VW,VH)&&Math.random() < .6) addPart(this.x, this.y, this.col, 1, 1.5);
    return this.t < this.life;
  };
  return addFx(o);
}
const SHAPES = {
  sword(D,col,def){slash('sword',D,col,def.blade||42);},
  greatsword(D,col,def){slash('greatsword',D,col,def.blade||58);shake.t=Math.max(shake.t,6);},
  axe(D, col) { traveller({ type:'axe', x: player.x + fwd() * 20, y: player.y - 8, vx: fwd() * 9, r: 14, D, col, life: 1100, back: 330,
    draw(){if(!visible(this.x,this.y,cam,VW,VH))return;drawSoulMelee(ctx,'axe',this.soul.id,col,worldToScreen(this.x),this.y,this.t,{dir:this.dir,life:this.life,mix:this.soul.mix});} }); },
  scythe(D,col){const x=player.x,y=player.y,id=ws().id,mix=snapshotSoul()?.mix;addFx({t:0,update(dt){this.t+=dt;return this.t<360;},draw(){drawSoulMelee(ctx,'scythe',id,col,worldToScreen(x),y,this.t,{life:360,mix});}});for(const e of near(x,y,115,new Set()))payload(e.wx,e.y,e,D);},
  daggers(D, col) { for (const a of [-.18, 0, .18]) traveller({ type:'daggers', x: player.x + fwd() * 14, y: player.y - 8, vx: fwd() * Math.cos(a) * 10, vy: Math.sin(a) * 10, r: 8, D: D * .35, col, life: 380,
    draw(){if(!visible(this.x,this.y,cam,VW,VH))return;drawSoulMelee(ctx,'daggers',this.soul.id,col,worldToScreen(this.x),this.y,this.t,{dir:this.dir,angle:a,life:this.life,mix:this.soul.mix});} }); },
  spear(D, col) { const dir=fwd(),id=ws().id,mix=snapshotSoul()?.mix,x0=player.x+dir*20,y=player.y-8,wall=soulPassesWalls(id)?Infinity:wallContact(platforms,x0,y,x0+dir*260,y),length=260*Math.min(1,wall),x1=x0+dir*length;
    for(const e of foes())if(enemyContact(e,x0,y,x1,y,0,10)<=1&&(wall===Infinity||(e.wx-x0)*dir<length))payload(e.wx,e.y,e,D);
    addFx({t:0,update(dt){this.t+=dt;return this.t<240;},draw(){drawSoulMelee(ctx,'spear',id,col,worldToScreen(x0),y,this.t,{dir,life:240,length:Math.max(1,length),mix});}}); },
  gauntlets(D, col) { const t = foes().filter(e => (e.wx - player.x) * fwd() > -10 && Math.abs(e.wx - player.x) < 150).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const id=ws().id,mix=snapshotSoul()?.mix,x=t?t.wx:player.x+fwd()*70,y=t?t.y:player.y; payload(x, y, t || null, D * .9);
    addFx({t:0,update(dt){this.t+=dt;return this.t<320;},draw(){drawSoulMelee(ctx,'gauntlets',id,col,worldToScreen(x),y,this.t,{life:320,mix});}}); },
  whip(D, col) { const ts = foes().filter(e => Math.hypot(e.wx - player.x, e.y - player.y) < 210).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x)).slice(0, 3);
    const x=player.x,y=player.y-6,id=ws().id,mix=snapshotSoul()?.mix;for(const e of ts){const dx=e.wx-x,dy=e.y-y;addFx({t:0,update(dt){this.t+=dt;return this.t<250;},draw(){drawSoulMelee(ctx,'whip',id,col,worldToScreen(x),y,this.t,{dx,dy,life:250,mix});}});payload(e.wx,e.y,e,D*.8);} },
};

// class skills performed with this weapon release its soul once per cast (weaponarts.js)
export function classSoul(e,D){const w=snapshotSoul();if(!w||!e)return;const power=D*rankMul(w);w.budget=releaseBudget(power);payload(e.wx,e.y,e,power,w);}
// called when a melee combo finisher starts cutting
export function onFinisher(def) {
  const w = ws(); if (!w || !def.heavy || def.shot) return;
  const sh = SHAPES[S.ATK.type]; if (!sh) return;
  const power=Math.max(1,Math.round(def.dmg*(MELEE_SOUL_SCALE[S.ATK.type]||.32)*rankMul(w))),release=snapshotSoul(w);release.budget=releaseBudget(power);release.mix=visualMix(S.kit?.gear?.weapon?.look,S.ATK.type,def.dmg,w.rank);
  withRelease(release,()=>sh(power,WSOUL_COL[w.id],def));
  floatTxt(player.x, player.y - 58, SOUL[w.id].icon, WSOUL_COL[w.id]);
}
// ranged: which shots carry the soul (each weapon has its own rhythm)
const EVERY = { staff: 3, wand: 3, glock: 4, machinegun: 6 };
const shotCounters=Object.create(null);
export function resetSoulShots(){for(const k of Object.keys(shotCounters))delete shotCounters[k];}
export function soulShot(def) {
  const w = ws(); if (!w) return null;
  const t = S.ATK.type;
  let carry = false;
  if (t === 'bow') carry = !!def.heavy;                        // the 3-arrow volley
  else if (t === 'crossbow' || t === 'revolver' || t === 'bazooka') carry = true;
  else if (t === 'rifle') carry = !!(def.fires && player.atk && player.atk.fired === def.fires.length);   // last round of the burst
  else if (EVERY[t]) carry = nextSoulShot(shotCounters,t,EVERY[t]);
  return carry ? { id:w.id, rank:w.rank, weapon:t, form:formOf(), mix:visualMix(S.kit?.gear?.weapon?.look,t,def.dmg,w.rank), col:WSOUL_COL[w.id], big:t==='bazooka', spectral:soulPassesWalls(w.id) } : null;
}
export function shotPayload(s, e) {
  const D=Math.max(1,Math.round(s.dmg*(RANGED_SOUL_SCALE[s.soul.weapon]||.4)*rankMul(s.soul)));
  // Every projectile in a bow volley shares the same release budget; piercing shots reuse theirs.
  if(!s.soul.budget)s.soul.budget=releaseBudget(D*(s.soul.big?2:s.soul.weapon==='bow'?3:1));
  soulImpact(s.soul.weapon||S.ATK.type,s.soul,e?e.wx:s.x,e?e.y:s.y,s.soul.big?100:s.soul.weapon==='staff'?42:s.soul.weapon==='revolver'?29:22);
  if (s.soul.big) { ring(s.x, s.y, s.soul.col, 130, 420, .6); const t = e || near(s.x, s.y, 130, new Set(), 1)[0] || null; payload(t ? t.wx : s.x, t ? t.y : s.y, t, D*2,s.soul); }   // doubled blast
  else payload(e ? e.wx : s.x,e ? e.y : s.y,e,D,s.soul);
}
