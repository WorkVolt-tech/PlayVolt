// Original weapon soul payloads, release budgets, and weapon-specific delivery.
// Renderer hooks are optional and never run in authoritative simulation.
import {guardianSoul} from './guardianSouls.js';
import {visualMix} from './dualWeaponVisuals.js';
import {slashGeometry} from './soulDeliveryGeometry.js';
import {createCreatureWeaponPayloads,CREATURE_WEAPON_TEXT} from './creatureWeapon.js';
import {wallContact,enemyContact,nextSoulShot,applySoulControl} from './soulCombatChecks.js';
import {MELEE_SOUL_SCALE,RANGED_SOUL_SCALE,releaseBudget,claimDamage,claimActivation,guardSoul} from './soulBalance.js';
import {soulWeaponMultiplier} from '../combat/soulRankRules.js';
import {CREATURE_SOULS,SOUL} from '../combat/souls.js';
import {WSOUL_COL,PAYLOAD_TXT,SHAPE_TXT} from './soulWeaponCatalogue.js';
for(const s of CREATURE_SOULS){PAYLOAD_TXT[s.id]=CREATURE_WEAPON_TEXT[s.id];WSOUL_COL[s.id]=s.col;}
for(const s of Object.values(SOUL).filter(s=>s.legendary)){PAYLOAD_TXT[s.id]=PAYLOAD_TXT[s.baseSkill];WSOUL_COL[s.id]=s.col;}
export const soulPassesWalls=id=>id==='ghost'||!!SOUL[id]?.parents?.includes('ghost');
export const weaponSoulReady=(type,id)=>Object.hasOwn(SHAPE_TXT,type)&&Object.hasOwn(PAYLOAD_TXT,id)&&!!PAYLOAD_TXT[id]&&!!WSOUL_COL[id];
const noop=()=>{};
export function createWeaponSoulEngine({player,kit,moves,targets,platforms,meleeDamage,bloodMult,formOf,formPayload,enqueueFx,later,knock,
 hitEnemy=(e,d)=>e.hit(d),setStatus=(e,k,s)=>{e[k]=s;},isCurrent=()=>true,now=Date.now,context=()=>null,worldToScreen=x=>x,canSee=()=>false,visualRandom=()=>1,
 updateHP=noop,updateMP=noop,addPart=noop,floatTxt=noop,impact=noop,glow=noop,lightningArc=noop,drawSoulSlash=noop,drawSoulMelee=noop,drawSoulImpact=noop}){
 const control=(e,kind,duration)=>isCurrent(e)&&applySoulControl(e,kind,duration,now());
const ws = () => (kit() && kit().stats.wsoul) || null;
const foes = () => targets().filter(e => isCurrent(e)&&!e.dead&&!e.hidden);
const rankMul = (w=ws()) => soulWeaponMultiplier(w?.rank||1);
// Scope follows synchronous and delayed soul callbacks, not the currently equipped weapon.
let activeRelease=null;
function withRelease(release,fn){const prev=activeRelease;activeRelease=release;try{return fn();}finally{activeRelease=prev;}}
function addFx(f){const release=activeRelease;if(release&&f.update){const update=f.update;f.update=function(...args){return withRelease(release,()=>update.apply(this,args));};}return enqueueFx(f);}
function soulLater(ms,fn){const release=activeRelease;later(ms,()=>withRelease(release,fn));}
function hurt(e,base,col,spectral=false,weapon=activeRelease?.weapon||moves().type){
  if(!e||!isCurrent(e)||e.dead||e.hidden||player.dead)return 0;
  const allowed=claimDamage(activeRelease?.budget,e,base);if(!allowed)return 0;
  const r=meleeDamage(allowed,e,weapon,{ignoreArmor:spectral});
  const d=r.dmg,before=e.hp;
  e.lastWeapon=weapon;hitEnemy(e,d); e.hitFlash = Math.max(e.hitFlash || 0, 90);
  floatTxt(e.wx, e.y - 34, '-' + d, r.crit ? '#ffffff' : col); if (r.crit) floatTxt(e.wx, e.y - 48, 'CRIT!', '#fff0a0');
  return Math.max(0,before-e.hp);
}
const near = (x, y, r, skip, n = 6) => foes().filter(e => !skip.has(e) && Math.hypot(e.wx - x, e.y - y) < r).sort((a, b) => Math.hypot(a.wx - x, a.y - y) - Math.hypot(b.wx - x, b.y - y)).slice(0, n);
function ring(x, y, col, R, ms = 320, flat = .5) {
  addFx({ t: 0,visualKind:'weapon_ring',visualData:()=>({x,y,col,R,ms,flat}), update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms; context().save(); context().globalAlpha = 1 - k; context().strokeStyle = col; context().lineWidth = 4 * (1 - k) + 1; context().beginPath(); context().ellipse(worldToScreen(x), y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); context().stroke(); context().restore(); } });
}
function zapLine(a,b,col){
 const x=a.x,y=a.y,tx=b.x,ty=b.y;addFx({t:0,visualKind:'weapon_lightning',visualData:()=>({x,y,tx,ty,col}),update(dt){this.t+=dt;return this.t<240;},draw(){lightningArc(context(),worldToScreen(x),y,worldToScreen(tx),ty,this.t,1,1.25,1-this.t/240,col);}});
}
const heal = n => { if (n <= 0 || player.dead) return; player.hp = Math.min(player.maxHp, player.hp + n); updateHP(); };

// ── payloads: what the soul does where the attack lands. e = foe hit (or null), D = base damage of the soul attack ──
const PAYLOAD = {
  fire(x, y, e, D) { ring(x, y, '#ff7a2a', 60); addPart(x, y, '#ff6600', 10, 5);
    for (const o of near(x, y, 65, new Set())) { hurt(o, D * (o === e ? 1 : .6), '#ffaa44'); if(!o.dead)setStatus(o,'burn',{t:2000,d:Math.max(o.burn?.d||0,2,Math.round(D*.12)),k:o.burn?.t>0?(o.burn.k||0):0}); } },
  ice(x, y, e, D) { ring(x, y, '#bfeaff', 50, 300, .6); for (const o of e ? [e] : near(x, y, 50, new Set(), 2)) { hurt(o, D, '#bfeaff'); if (control(o,'frozen',1400)) { floatTxt(o.wx, o.y - 56, 'FROZEN', '#9fe0ff'); } } },
  lightning(x, y, e, D) { const hit = new Set(e ? [e] : []); if (e) hurt(e, D, '#ffee66'); let from = { x, y };
    for (const o of near(x, y, 190, hit, 3)) { zapLine(from, { x: o.wx, y: o.y }, '#ffe04a'); hurt(o, D * .7, '#ffee66'); hit.add(o); from = { x: o.wx, y: o.y }; } },
  bat(x, y, e, D) { if (e) hurt(e, D * .6, '#c8a0ff');
    for (const o of near(x, y, 170, new Set(), 3)) addFx({ t: 0,visualKind:'weapon_bat',visualData(){return {x0:this.sx,y0:this.sy,x1:this.o.wx,y1:this.o.y};}, o, sx: x, sy: y - 10, update(dt) { this.t += dt; if (this.t >= 260 && !this.done) { this.done = true; hurt(this.o, D * .45, '#c8a0ff'); addPart(this.o.wx, this.o.y, '#4a1460', 5, 3); } return this.t < 280; },
      draw() { const k = Math.min(1, this.t / 260), bx = worldToScreen(this.sx + (this.o.wx - this.sx) * k), by = this.sy + (this.o.y - this.sy) * k - Math.sin(k * Math.PI) * 30; glow(bx, by, '#8a3acc', 6, .6); context().fillStyle = '#2a0838'; context().fillRect(bx - 4, by - 1, 8, 2); } }); },
  bone(x, y, e, D) { for (const o of e ? [e, ...near(x, y, 60, new Set([e]), 2)] : near(x, y, 60, new Set(), 3)) { hurt(o, D * (o === e ? 1 : .6), '#e8d8b0'); if(control(o,'stun',500)){knock(o,0,0);o.vy=Math.min(o.vy||0,-4);}
      addFx({ t: 0,visualKind:'weapon_bone',visualData:()=>({}), x: o.wx, y: o.y + o.h / 2, update(dt) { this.t += dt; return this.t < 350; }, draw() { const k = this.t < 100 ? this.t / 100 : 1 - (this.t - 100) / 250, sx = worldToScreen(this.x); context().save(); context().globalAlpha = Math.max(0, k); context().fillStyle = '#e8e4d8';
        for (const dx of [-7, 0, 7]) { context().beginPath(); context().moveTo(sx + dx - 3, this.y); context().lineTo(sx + dx, this.y - 26 * k - (dx ? 0 : 8)); context().lineTo(sx + dx + 3, this.y); context().fill(); } context().restore(); } }); } },
  blood(x, y, e, D) { let got = 0; for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) got += hurt(o, D * bloodMult(), '#ff4466'); addPart(x, y, '#cc0033', 10, 4);
    const h = Math.max(1, Math.round(got * .35)); if (got) { heal(h); floatTxt(player.x, player.y - 50, '+' + h + ' HP', '#55ff99'); } },
  shadow(x, y, e, D) { const ts = e ? [e] : near(x, y, 60, new Set(), 2); for (const o of ts) hurt(o, D * .8, '#a89aff');
    soulLater(280, () => { for (const o of ts) if (!o.dead) { hurt(o, D * .8, '#a89aff'); addPart(o.wx, o.y, '#3a2a6a', 8, 4); } }); },
  skull(x, y, e, D) { if (e) hurt(e, D * .7, '#bbffbb'); const t = near(x, y, 320, new Set(e ? [e] : []), 1)[0];
    if (t) addFx({ t: 0,visualKind:'weapon_skull',visualData:()=>({}), x, y, o: t, update(dt) { this.t += dt; const dx = this.o.wx - this.x, dy = this.o.y - this.y, d = Math.hypot(dx, dy); if (d < 12 || this.o.dead) { if (!this.o.dead) hurt(this.o, D, '#bbffbb'); addPart(this.x, this.y, '#88ff99', 8, 4); return false; } this.x += dx / d * 8; this.y += dy / d * 8; return this.t < 1500; },
      draw() { const sx = worldToScreen(this.x); glow(sx, this.y, '#33cc66', 9, .7); context().fillStyle = '#e8e4d8'; context().beginPath(); context().arc(sx, this.y, 5, 0, Math.PI * 2); context().fill(); context().fillStyle = '#1a1010'; context().fillRect(sx - 3, this.y - 2, 2, 2); context().fillRect(sx + 1, this.y - 2, 2, 2); } }); },
  drain(x, y, e, D) { let got = 0; for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) got += hurt(o, D, '#e8a0e8');
    if (got) { heal(Math.round(got * .2)); player.mp = Math.min(player.maxMp, player.mp + Math.max(2, Math.round(got * .08))); updateMP(); addPart(player.x, player.y, '#e070e0', 6, 2); } },
  venom(x, y, e, D) { ring(x, y, '#8ae03a', 55, 500, .4); for (const o of near(x, y, 60, new Set())) { hurt(o, D * (o === e ? .8 : .5), '#aaff66'); if(!o.dead)setStatus(o,'poison',{t:3000,n:Math.max(3,o.poison?.n||0),d:Math.max(2,o.poison?.d||0,Math.round(D*.18)),k:o.poison?.t>0?(o.poison.k||0):0}); } },
  thorn(x, y, e, D) { for (const o of e ? [e, ...near(x, y, 55, new Set([e]), 2)] : near(x, y, 55, new Set(), 3)) { hurt(o, D * (o === e ? 1 : .6), '#9aff7a'); control(o,'stun',1000); addPart(o.wx, o.y + o.h / 2, '#3a6a1a', 8, 4); } },
  gear(x, y, e, D) { const hit = new Set(e ? [e] : []); if (e) hurt(e, D, '#ffd27a'); let from = { x, y };
    for (const o of near(x, y, 220, hit, 2)) { zapLine(from, { x: o.wx, y: o.y }, '#e8b050'); hurt(o, D * .75, '#ffd27a'); hit.add(o); from = { x: o.wx, y: o.y }; addPart(o.wx, o.y, '#d8a040', 6, 3); } },
  holy(x, y, e, D) { for (const o of e ? [e] : near(x, y, 50, new Set(), 2)) { const und = /Skeleton|Ghost|Wraith|Ghoul|Husk|Wisp|Walker|Bones|Necromancer|Caller|Witch|Colossus|Grave/.test(o.type.label || ''); hurt(o, D * (und ? 1.6 : 1), '#fff0b0');
      addFx({ t: 0,visualKind:'weapon_holy',visualData:()=>({}), x: o.wx, y: o.y, update(dt) { this.t += dt; return this.t < 300; }, draw() { context().save(); context().globalCompositeOperation = 'lighter'; context().globalAlpha = 1 - this.t / 300; context().fillStyle = '#ffe08a'; context().fillRect(worldToScreen(this.x) - 6, this.y - 160, 12, 180); context().restore(); } }); } },
  void(x, y, e, D) { for (const o of near(x, y, 110, new Set())) { if (!o.isBoss) { o.vx += Math.sign(x - o.wx) * 5; } hurt(o, D * (o === e ? 1 : .6), '#d0a0ff'); } ring(x, y, '#a04aff', 70, 400, .8); addPart(x, y, '#8a2aff', 14, 5); },
  ghost(x, y, e, D) { for (const o of e ? [e] : near(x, y, 60, new Set(), 2)) hurt(o, D * 1.1, '#cfe4ff', true);
    guardSoul(player,300,now()); addPart(x, y, '#bfd8ff', 8, 3); },
};
// Canvas/player are live game bindings and are not initialized at module load.
let signatures=null,signatureContext=null;
function signature(id,...args){
  if(!signatures||signatureContext!==context()){signatureContext=context();signatures=createCreatureWeaponPayloads({near,hurt,heal,ring,zapLine,addFx,ctx:signatureContext,worldToScreen,addPart,player,glow,now,isCurrent,setStatus});}
  return signatures[id](...args);
}
for(const s of CREATURE_SOULS)PAYLOAD[s.id]=(...args)=>signature(s.id,...args);
for(const s of Object.values(SOUL).filter(s=>s.legendary))PAYLOAD[s.id]=(...args)=>PAYLOAD[s.baseSkill](...args);
// Each guardian has its own combat pattern. Reuse the existing release
// budget, hit validation, and replicated ring/arc visual events.
function guardianPayload(id,x,y,e,D){
 const g=guardianSoul(id);if(!g)return;
 const ts=()=>near(x,y,id==='sovereign'?150:110,new Set(),5);
 ring(x,y,g.col,120,420,.7);
 if(id==='archivist'){for(const o of ts())hurt(o,D*.7,g.col);soulLater(360,()=>{ring(x,y,g.col,140,300);for(const o of ts())hurt(o,D*.9,g.col);});}
 else if(id==='mirrorknight'){const o=e||ts()[0];if(o){hurt(o,D*.8,g.col,true);soulLater(240,()=>{ring(x,y,g.col,80);hurt(o,D*.8,g.col,true);});}guardSoul(player,500,now());}
 else if(id==='sovereign'){for(const o of ts()){if(!o.isBoss)o.vx+=(Math.sign(x-o.wx)||0)*6;hurt(o,D*.55,g.col);}soulLater(300,()=>{ring(x,y,g.col,150,420);for(const o of ts())hurt(o,D*1.05,g.col);});}
 else if(id==='clockwork'){let from={x,y};for(const o of (e?[e,...near(x,y,220,new Set([e]),3)]:near(x,y,220,new Set(),4))){zapLine(from,{x:o.wx,y:o.y},g.col);hurt(o,D*1.35,g.col);from={x:o.wx,y:o.y};}}
 else if(id==='frostwraith'){for(const o of ts()){hurt(o,D*.6,g.col);control(o,'frozen',1500);}soulLater(350,()=>{ring(x,y,g.col,130,420);for(const o of ts())hurt(o,D,g.col);});}
}
function snapshotSoul(w=ws()){return activeRelease|| (w?{...w,weapon:moves().type,form:formOf(),mix:kit()?.gear?.weapon?.look?.mix||null}:null);}
function payload(x,y,e,D,w=snapshotSoul()){
 if(!w||!PAYLOAD[w.id]||player.dead||(e&&!isCurrent(e)))return;
 if(!w.budget)w.budget=releaseBudget(D);
 if(!claimActivation(w.budget))return;
 return withRelease(w,()=>{const form=w.budget.formUsed?null:(w.form===undefined?formOf():w.form);w.budget.formUsed=true;
  // Keep the form's damage multiplier on every contact; only the bonus quake/shards/echo fires once.
  const special=guardianSoul(w.guardian);if(special&&!w.budget.guardianUsed){w.budget.guardianUsed=true;formPayload((...args)=>guardianPayload(w.guardian,...args),x,y,e,D,w.form===undefined?formOf():w.form,!!form);}else if(!special)formPayload(PAYLOAD[w.id],x,y,e,D,w.form===undefined?formOf():w.form,!!form);
 });
}   // the class reshapes it (soulforms.js)

// ── melee shapes: the finisher of the combo releases the soul in the weapon's own way ──
const fwd = () => player.dir;
function slash(type,D,col,blade){
  const geo=slashGeometry(type,blade),dir=fwd(),origin=player.x+dir*geo.launch,y=player.y-5,soul=snapshotSoul(),hit=new Set();
  addFx({t:0,x:origin,y,visualKind:'weapon_slash',visualData:()=>({dir,geo,id:soul.id,col,mix:soul.mix}),update(dt){if(player.dead)return false;const previous=this.x;this.t=Math.min(geo.ms,this.t+dt);const next=origin+dir*geo.range*this.t/geo.ms;
    const wall=soulPassesWalls(soul.id)?Infinity:wallContact(platforms(),previous,y,next,y);
    this.x=Number.isFinite(wall)?previous+(next-previous)*wall:next;
    for(const e of foes()){if(hit.has(e))continue;const t=enemyContact(e,previous,y,next,y,geo.w*.65,geo.h);
      if(t<=1&&t<wall){hit.add(e);payload(e.wx,e.y,e,D,soul);soulImpact(type,soul,e.wx,e.y,geo.h*.8);}}
    if(Number.isFinite(wall)){soulImpact(type,soul,this.x,y,geo.h*.6);return false;}
    return this.t<geo.ms;},draw(){if(canSee(this.x,y,110))drawSoulSlash(context(),worldToScreen(this.x),y,dir,geo,soul.id,col,this.t,soul.mix);}});
}
function soulImpact(type,soul,x,y,r){const ms=type==='bazooka'?540:320;addFx({t:0,visualKind:'weapon_impact',visualData:()=>({type,id:soul.id,col:soul.col||WSOUL_COL[soul.id],x,y,ms,r,mix:soul.mix}),update(dt){this.t+=dt;return this.t<ms;},draw(){if(!canSee(x,y,r+30))return;drawSoulImpact(context(),type,soul.id,soul.col||WSOUL_COL[soul.id],worldToScreen(x),y,this.t,ms,r,soul.mix);}});}
function traveller(o) {          // a moving hitbox that applies the payload to each foe once
  o.t = 0; o.hit = new Set(); o.soul=snapshotSoul(); o.dir=fwd();o.visualKind='weapon_carrier';o.visualData=()=>({type:o.type,id:o.soul.id,col:o.col,opts:{dir:o.dir,life:o.life,angle:o.angle||0,mix:o.soul.mix}});
  o.update = function (dt) {
    if(player.dead)return false;
    const step=Math.max(0,Math.min(dt,this.life-this.t))/16.667,px=this.x,py=this.y;this.t+=dt;
    if(this.back&&this.t>this.back){this.vx+=Math.sign(player.x-this.x)*.9*step;this.vx=Math.max(-13,Math.min(13,this.vx));}
    const nx=px+this.vx*step,ny=py+(this.vy||0)*step;
    const wall=soulPassesWalls(this.soul.id)?Infinity:wallContact(platforms(),px,py,nx,ny);
    this.x=Number.isFinite(wall)?px+(nx-px)*wall:nx;this.y=Number.isFinite(wall)?py+(ny-py)*wall:ny;
    for(const e of foes()){if(this.hit.has(e))continue;const t=enemyContact(e,px,py,nx,ny,this.r,this.r);if(t<=1&&t<wall){this.hit.add(e);payload(e.wx,e.y,e,this.D,this.soul);soulImpact(this.type,this.soul,e.wx,e.y,20);}}
    if(Number.isFinite(wall)){soulImpact(this.type,this.soul,this.x,this.y,18);return false;}
    if(this.back&&this.t>this.back+100&&Math.abs(player.x-this.x)<20)return false;
    if (canSee(this.x,this.y)&&visualRandom() < .6) addPart(this.x, this.y, this.col, 1, 1.5);
    return this.t < this.life;
  };
  return addFx(o);
}
const SHAPES = {
  sword(D,col,def){slash('sword',D,col,def.blade||42);},
  greatsword(D,col,def){slash('greatsword',D,col,def.blade||58);impact(6);},
  axe(D, col) { traveller({ type:'axe', x: player.x + fwd() * 20, y: player.y - 8, vx: fwd() * 9, r: 14, D, col, life: 1100, back: 330,
    draw(){if(!canSee(this.x,this.y))return;drawSoulMelee(context(),'axe',this.soul.id,col,worldToScreen(this.x),this.y,this.t,{dir:this.dir,life:this.life,mix:this.soul.mix});} }); },
  scythe(D,col){const x=player.x,y=player.y,id=ws().id,mix=snapshotSoul()?.mix;addFx({t:0,x,y,visualKind:'weapon_carrier',visualData:()=>({type:'scythe',id,col,opts:{life:360,mix}}),update(dt){this.t+=dt;return this.t<360;},draw(){drawSoulMelee(context(),'scythe',id,col,worldToScreen(x),y,this.t,{life:360,mix});}});for(const e of near(x,y,115,new Set()))payload(e.wx,e.y,e,D);},
  daggers(D, col) { for (const a of [-.18, 0, .18]) traveller({ type:'daggers',angle:a, x: player.x + fwd() * 14, y: player.y - 8, vx: fwd() * Math.cos(a) * 10, vy: Math.sin(a) * 10, r: 8, D: D * .35, col, life: 380,
    draw(){if(!canSee(this.x,this.y))return;drawSoulMelee(context(),'daggers',this.soul.id,col,worldToScreen(this.x),this.y,this.t,{dir:this.dir,angle:a,life:this.life,mix:this.soul.mix});} }); },
  spear(D, col) { const dir=fwd(),id=ws().id,mix=snapshotSoul()?.mix,x0=player.x+dir*20,y=player.y-8,wall=soulPassesWalls(id)?Infinity:wallContact(platforms(),x0,y,x0+dir*260,y),length=260*Math.min(1,wall),x1=x0+dir*length;
    for(const e of foes())if(enemyContact(e,x0,y,x1,y,0,10)<=1&&(wall===Infinity||(e.wx-x0)*dir<length))payload(e.wx,e.y,e,D);
    addFx({t:0,x:x0,y,visualKind:'weapon_carrier',visualData:()=>({type:'spear',id,col,opts:{dir,life:240,length:Math.max(1,length),mix}}),update(dt){this.t+=dt;return this.t<240;},draw(){drawSoulMelee(context(),'spear',id,col,worldToScreen(x0),y,this.t,{dir,life:240,length:Math.max(1,length),mix});}}); },
  gauntlets(D, col) { const t = foes().filter(e => (e.wx - player.x) * fwd() > -10 && Math.abs(e.wx - player.x) < 150).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const id=ws().id,mix=snapshotSoul()?.mix,x=t?t.wx:player.x+fwd()*70,y=t?t.y:player.y; payload(x, y, t || null, D * .9);
    addFx({t:0,x,y,visualKind:'weapon_carrier',visualData:()=>({type:'gauntlets',id,col,opts:{life:320,mix}}),update(dt){this.t+=dt;return this.t<320;},draw(){drawSoulMelee(context(),'gauntlets',id,col,worldToScreen(x),y,this.t,{life:320,mix});}}); },
  whip(D, col) { const ts = foes().filter(e => Math.hypot(e.wx - player.x, e.y - player.y) < 210).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x)).slice(0, 3);
    const x=player.x,y=player.y-6,id=ws().id,mix=snapshotSoul()?.mix;for(const e of ts){const dx=e.wx-x,dy=e.y-y;addFx({t:0,x,y,visualKind:'weapon_carrier',visualData:()=>({type:'whip',id,col,opts:{dx,dy,life:250,mix}}),update(dt){this.t+=dt;return this.t<250;},draw(){drawSoulMelee(context(),'whip',id,col,worldToScreen(x),y,this.t,{dx,dy,life:250,mix});}});payload(e.wx,e.y,e,D*.8);} },
};

// class skills performed with this weapon release its soul once per cast (weaponarts.js)
function classSoul(e,D){const w=snapshotSoul();if(!w||!e)return;const power=D*rankMul(w);w.budget=releaseBudget(power);payload(e.wx,e.y,e,power,w);}
// called when a melee combo finisher starts cutting
function onFinisher(def) {
  const w = ws(); if (!w || !def.heavy || def.shot) return;
  const sh = SHAPES[moves().type]; if (!sh) return;
  const power=Math.max(1,Math.round(def.dmg*(MELEE_SOUL_SCALE[moves().type]||.32)*rankMul(w))),release=snapshotSoul(w);release.budget=releaseBudget(power);release.mix=visualMix(kit()?.gear?.weapon?.look,moves().type,def.dmg,w.rank);
  withRelease(release,()=>sh(power,WSOUL_COL[w.id],def));
  floatTxt(player.x, player.y - 58, SOUL[w.id].icon, WSOUL_COL[w.id]);
}
// ranged: which shots carry the soul (each weapon has its own rhythm)
const EVERY = { staff: 3, wand: 3, glock: 4, machinegun: 6 };
const shotCounters=Object.create(null);
function resetSoulShots(){for(const k of Object.keys(shotCounters))delete shotCounters[k];}
function soulShot(def) {
  const w = ws(); if (!w) return null;
  const t = moves().type;
  let carry = false;
  if (t === 'bow') carry = !!def.heavy;                        // the 3-arrow volley
  else if (t === 'crossbow' || t === 'revolver' || t === 'bazooka') carry = true;
  else if (t === 'rifle') carry = !!(def.fires && player.atk && player.atk.fired === def.fires.length);   // last round of the burst
  else if (EVERY[t]) carry = nextSoulShot(shotCounters,t,EVERY[t]);
  return carry ? { id:w.id, rank:w.rank, ...(w.guardian?{guardian:w.guardian}:{}), weapon:t, form:formOf(), mix:visualMix(kit()?.gear?.weapon?.look,t,def.dmg,w.rank), col:WSOUL_COL[w.id], big:t==='bazooka', spectral:soulPassesWalls(w.id) } : null;
}
function shotPayload(s, e) {
  const D=Math.max(1,Math.round(s.dmg*(RANGED_SOUL_SCALE[s.soul.weapon]||.4)*rankMul(s.soul)));
  // Every projectile in a bow volley shares the same release budget; piercing shots reuse theirs.
  if(!s.soul.budget)s.soul.budget=releaseBudget(D*(s.soul.big?2:s.soul.weapon==='bow'?3:1));
  soulImpact(s.soul.weapon||moves().type,s.soul,e?e.wx:s.x,e?e.y:s.y,s.soul.big?100:s.soul.weapon==='staff'?42:s.soul.weapon==='revolver'?29:22);
  if (s.soul.big) { ring(s.x, s.y, s.soul.col, 130, 420, .6); const t = e || near(s.x, s.y, 130, new Set(), 1)[0] || null; payload(t ? t.wx : s.x, t ? t.y : s.y, t, D*2,s.soul); }   // doubled blast
  else payload(e ? e.wx : s.x,e ? e.y : s.y,e,D,s.soul);
}

 return {classSoul,onFinisher,resetSoulShots,soulShot,shotPayload};
}
