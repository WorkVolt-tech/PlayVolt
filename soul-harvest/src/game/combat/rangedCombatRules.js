// Original ranged release, ammo, projectile and impact rules. No renderer required.
import {stepProjectiles} from './projectileRules.js';
import * as rules from './ammoRules.js';
import {twinStats,TWIN_OFFSET} from './twinPistols.js';
import {OVERDRIVE_TRACER,STORM_TRACER} from './momentum.js';
import {enemyAreaHit} from '../entities/enemyHurtboxes.js';
import {LIFT,SHOULDER,reachAt,bazookaMuzzle} from './heroCombatGeometry.js';
import {ARROW,ORB} from './rangedMoves.js';
import {AMMO,FAMILY} from '../loot/items.js';
const noop=()=>{};
export function createRangedCombat({player,kit,moves,targets,platforms,ammo=rules.createAmmo(),wshots=[],momentum,shotMarks,recordMachineRound,
 meleeDamage,critMult,bloodMult,spellPower,onWeaponHit,onMasteryHit,knock,staffCast,wandAttunement,soulShot=()=>null,shotPayload=noop,
 hitEnemy=(e,d)=>e.hit(d),setStatus=(e,k,s)=>{e[k]=s;},now=Date.now,random=Math.random,visualRandom=()=>.5,
 addFx,context=()=>null,worldToScreen=x=>x,addPart=noop,floatTxt=noop,impact=noop,hitStop=noop,updateHP=noop,updateMP=noop,reloadFx=noop,onShot=noop}){
 function syncAmmo(){rules.syncAmmo(ammo,moves(),kit()?.stats||{});}
 function canFire(){return rules.canFire(ammo,moves(),kit()?.stats||{},momentum.storm,reloadFx);}
function pushShot(x, y, vx, vy, sh, dmg, extra = {}) {
  const st = kit().stats;
  wshots.push({ ...sh, aoe: sh.aoe ? Math.round(sh.aoe * (1 + (st.radius || 0) / 100)) : 0, col: extra.spectral ? '#c8a0ff' : sh.col, x, y, x0: x, vx, vy, dmg: Math.round(dmg), kb: 4 * (1 + (st.stagger || 0) / 100),
    hit: new Set(), left: (sh.pierce || 1) + (sh.aoe ? 0 : (st.pierce || 0)), dir: Math.sign(vx) || player.dir, trail: [], ...extra });onShot(wshots.at(-1));
}
function fireShots(p, d) {
  if(d.shot?.kind==='summon'){staffCast(p,d);return;}
  const att=moves().type==='wand'&&d.shot?.kind==='spark'?wandAttunement():null;
  const sh = d.shot, dir = p.dir, upY = (p.crouchAmt || 0) * 11.5 - LIFT, reach0 = d.blade * (sh.muzzle || (sh.kind === 'orb' ? 1 : .6));
  syncAmmo();
  const mk = d.mark || shotMarks(d);                       // weapon mastery: special rounds, crits, Lead Storm
  if(!rules.consumeRound(ammo,moves(),kit().stats,d.free,mk.free,reloadFx))return;
  if(moves().type==='machinegun'&&!d.free)recordMachineRound();
  const st=kit().stats,{weak,spent}=rules.spendShotMana(p,moves(),st,d);
  if(spent)updateMP();
  if(weak&&(!p.fizzleT||p.fizzleT<now())){floatTxt(p.x,p.y-48,'NO MANA','#6a8aff');p.fizzleT=now()+1200;}
  const shoulderShot = moves().type === 'bazooka' ? bazookaMuzzle(d.aim) : null;
  const hot=moves().type==='machinegun'&&(momentum.overdrive||momentum.storm>0);
  const pellets = sh.n || 1, twin = twinStats(moves().type,st), n = pellets * (twin ? 2 : 1), col = sh.staffBolt ? sh.col : att ? att.col : (kit().gear.weapon.glow && (sh.kind === 'orb' || sh.kind === 'spark')) ? kit().gear.weapon.glow : sh.col;
  const volleySoul=!weak&&moves().type==='bow'?soulShot(d):null;
  for (let i = 0; i < n; i++) {
    const second = i >= pellets, aim = d.aim + (pellets > 1 ? (i % pellets - (pellets - 1) / 2) * sh.spread : 0) + (sh.jitter ? (random() - .5) * 2 * sh.jitter : 0), c = Math.cos(aim), s = Math.sin(aim), reach = reachAt(aim) + reach0;   // muzzle sits where the drawn hand + weapon put it
    const x = p.x + dir * (shoulderShot ? shoulderShot[0] : SHOULDER.x + c * reach + (second ? c * TWIN_OFFSET[0] - s * TWIN_OFFSET[1] : 0)),
      y = p.y + upY + (shoulderShot ? shoulderShot[1] : SHOULDER.y + s * reach + (second ? s * TWIN_OFFSET[0] + c * TWIN_OFFSET[1] : 0));
    const soul=weak?null:moves().type==='bow'?volleySoul:soulShot(d);
    const aoe = sh.aoe && !weak ? Math.round(sh.aoe * (1 + (st.radius || 0) / 100)) : 0;          // + explosion radius
    const am = FAMILY[moves().type] === 'firearm' && st.ammo && AMMO[st.ammo];
    const look = kit().gear.weapon.look, el = look && look.el, elCol = el && look.elCol;   // the weapon's element rides on its shots
    wshots.push({ ...sh, weapon:moves().type, momentumTracer:hot?(momentum.storm>0?STORM_TRACER:OVERDRIVE_TRACER):null, wandElement:att?.id, ammo: am ? st.ammo : null, aoe, r: weak ? sh.r * .6 : sh.r, col: sh.staffBolt ? col : att ? att.col : soul ? soul.col : am ? am.col : elCol && sh.kind !== 'orb' && sh.kind !== 'spark' ? elCol[0] : col, soul: weak ? null : soul, el, elCol, x, y, x0: x, ...(sh.staffBolt?{staffLaunch:{x:p.x,y:p.y-4},staffGround:d.id==='soulbolt'}:{}), vx: dir * c * sh.spd, vy: s * sh.spd, dmg: Math.max(1,Math.round(d.dmg * (weak ? .4 : 1) * (mk.dmgMul || 1))), crit: d.crit || mk.crit, spectral: mk.spectral, split: mk.split, burst: mk.burst, napalm: mk.napalm, field: mk.field, chain: mk.chain, cluster: sh.cluster, kb: (d.kb || (sh.kind === 'orb' ? 5 : 3)) * (1 + (st.stagger || 0) / 100), hit: new Set(), left: (sh.pierce || 1) + (sh.aoe ? 0 : (st.pierce || 0)), dir, trail: [] });onShot(wshots.at(-1));
  }
  if (d.recoil && p.onGround) p.vx = -dir * d.recoil;
  addPart(p.x + dir * (shoulderShot ? shoulderShot[0] : SHOULDER.x + reachAt(d.aim) + reach0),
    p.y + upY + (shoulderShot ? shoulderShot[1] : SHOULDER.y), col, sh.kind === 'arrow' ? 3 : 6, 3);
  if(hot)addPart(p.x+dir*(SHOULDER.x+reachAt(d.aim)+reach0),p.y+upY+SHOULDER.y,momentum.storm>0?STORM_TRACER:OVERDRIVE_TRACER,3,4);
  if (sh.kind === 'bolt' || sh.kind === 'bullet') impact(sh.kind === 'bullet' ? 1 : 3);
  if (sh.kind === 'rocket') { impact(7); addPart(p.x - dir * 14, p.y - 14, '#9a9a9a', 10, 4); }
  p.flashT = sh.kind === 'bullet' || sh.kind === 'rocket' ? 60 : 0;
}

const inSolid = (x, y) => platforms().some(q => q.kind === 'solid' && !q.off && !q.spirit && x > q.wx && x < q.wx + q.w && y > q.y && y < q.y + q.h);

function strike(s, e, scale = 1) {
  let base = s.dmg * scale;
  if (s.kind === 'arrow' && Math.abs(s.x - s.x0) > 260) base *= 1.3;              // precision at long range
  const roll = meleeDamage(base,e,s.weapon||moves().type);
  if (!roll.crit && s.crit) { roll.crit = true; roll.dmg = Math.round(roll.dmg * critMult()); }
  if (!roll.crit && s.critBonus && random() < s.critBonus) { roll.crit = true; roll.dmg = Math.round(roll.dmg * critMult()); }
  const dmg = roll.dmg;
  e.lastWeapon=s.weapon||moves().type;hitEnemy(e,dmg); floatTxt(e.wx, e.y - 32, '-' + dmg, roll.crit ? '#ffffff' : '#ffcc44');
  if (roll.crit) floatTxt(e.wx, e.y - 46, 'CRIT!', '#fff0a0');
  onWeaponHit(e, dmg, roll.crit);
  if (s.ammo) ammoHit(s, e, dmg);
  if(s.wandElement && !e.dead){
    if(s.wandElement==='fire')setStatus(e,'burn',{t:Math.max(1800,e.burn?.t||0),d:Math.max(1,e.burn?.d||0,Math.round(dmg*.12)),k:e.burn?.t>0?(e.burn.k||0):0});
    if(s.wandElement==='ice')e.slowT=Math.max(e.slowT||0,1200);
    if(s.wandElement==='earth'&&!e.isBoss)e.stun=Math.max(e.stun||0,250);
    if(s.wandElement==='lightning'&&!s.chain){const o=targets().find(o=>o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.wx-e.wx,o.y-e.y)<100);if(o){const v=Math.max(1,Math.round(dmg*.30));o.lastWeapon='wand';hitEnemy(o,v);floatTxt(o.wx,o.y-30,'-'+v,'#ffe884');addPart(o.wx,o.y,'#ffe884',5,2);}}
  }
  onMasteryHit(e, dmg);
  if (s.spectral && !e.dead) { const x = Math.round(6 + (spellPower() || 0) * .3); hitEnemy(e,x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#c8a0ff'); }
  if (s.split && !s.child) for (const a of [-.35, .35]) { const ang = Math.atan2(s.vy, s.vx) + a, sp = Math.hypot(s.vx, s.vy); pushShot(e.wx, e.y, Math.cos(ang) * sp, Math.sin(ang) * sp, { ...ARROW }, s.dmg * .5, { child: true, hit: new Set([e]) }); }
  if (s.burst) { addPart(e.wx, e.y, '#ffcc88', 10, 4); for (const o of targets()) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 55) { const v = Math.round(dmg * .5); hitEnemy(o,v); floatTxt(o.wx, o.y - 30, '-' + v, '#ffcc88'); } }
  if (s.chain) { const o = targets().filter(x => x !== e && !x.dead && !x.hidden && Math.hypot(x.wx - e.wx, x.y - e.y) < 150).sort((a, b) => Math.hypot(a.wx - e.wx, a.y - e.y) - Math.hypot(b.wx - e.wx, b.y - e.y))[0];
    if (o) { const v = Math.round(dmg * .6); hitEnemy(o,v); floatTxt(o.wx, o.y - 30, '-' + v, '#ffb060'); for (let i = 0; i <= 5; i++) addPart(e.wx + (o.wx - e.wx) * i / 5, e.y + (o.y - e.y) * i / 5, '#ffb060', 1, 1); } }
  if (s.soul && !s.soul.big && !s.aoe) shotPayload(s,e); // explosive shots release their soul once in orbBurst
  knock(e, Math.sign(e.wx - s.x) || s.dir, s.kb*(s.wandElement==='wind'?1.6:1));
  addPart(e.wx, e.y, s.col, 5, 5);
}

// special ammunition, on each enemy a round hits
function ammoHit(s, e, dmg) {
  if (e.dead && s.ammo !== 'vampiric') return;
  const t = s.ammo;
  if (t === 'incendiary') setStatus(e,'burn',{ t: 2500, d: Math.max(1, Math.round(dmg * .15)), k: 0 });
  else if (t === 'cryo') { e.slowT = 1500; if (!e.isBoss && random() < .15) { e.frozen = Math.max(e.frozen || 0, 900); floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); } }
  else if (t === 'venom') { const p = e.poison || { n: 0 }; setStatus(e,'poison',{ t: 3000, n: Math.min(4, p.n + 1), d: Math.max(1, Math.round(dmg * .1)), k: 0 }); }
  else if (t === 'spectral') { const x = Math.round(4 + ((spellPower() || 0) * .25)); hitEnemy(e,x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#c8a0ff'); }
  else if (t === 'vampiric') { const x = Math.round(dmg * (bloodMult() - 1)); if (x > 0 && !e.dead) { hitEnemy(e,x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#ff3a5a'); } const h = Math.max(1, Math.round(dmg * .04)); player.hp = Math.min(player.maxHp, player.hp + h); updateHP(); }
}
function orbBurst(s, enemies, direct=null) {
  if(s.boom||s.burstDone)return;
  s.burstDone=true;
  if (s.soul) shotPayload(s,s.staffBolt?direct:null);
  if (s.cluster) for (const a of [-2.4, -1.57, -.7]) pushShot(s.x, s.y - 4, Math.cos(a) * 5, Math.sin(a) * 5, { ...ORB, r: 5, aoe: 48, grav: .25, col: '#ff8a3a' }, s.dmg * .5, {});
  if (s.napalm || s.field) { const x = s.x, y = s.y, R = (s.aoe || 60) * .8, col = s.napalm ? '#ff6a1a' : '#b48aff', d = Math.max(1, Math.round(s.dmg * .15)); let t = 0, k = 0;
    addFx({ visualKind:'mastery_field',visualData:()=>({x,y,R,col,t,life:2000}),update(dt) { t += dt; if ((k += dt) >= 400) { k = 0; for (const e of targets()) if (!e.dead && Math.abs(e.wx - x) < R && Math.abs(e.y - y) < 60) { hitEnemy(e,d); floatTxt(e.wx, e.y - 24, '-' + d, col); } }
        if (visualRandom() < .5) addPart(x + (visualRandom() - .5) * R * 2, y + 8, col, 1, 1); return t < 2000; },
      draw() { context().save(); context().globalCompositeOperation = 'lighter'; context().globalAlpha = .25 * (1 - t / 2000) + .08; context().fillStyle = col; context().beginPath(); context().ellipse(worldToScreen(x), y + 10, R, 8, 0, 0, Math.PI * 2); context().fill(); context().restore(); } }); }
  addPart(s.x, s.y, s.col, s.kind === 'rocket' ? 26 : 14, s.kind === 'rocket' ? 9 : 6); addPart(s.x, s.y, '#ffffff', 6, 4); impact(s.kind === 'rocket' ? 10 : 4);
  if (s.kind === 'rocket') { addPart(s.x, s.y, '#5a5a5a', 14, 5); hitStop(40); }
  s.boom = 14;
  for (const e of enemies) if (!e.dead && !e.hidden && (e===direct||enemyAreaHit(e,s.x,s.y,s.aoe))) strike(s,e);
}

// Staff bolts can be released beyond a nearby enemy. Sweep from the body
// to the visible muzzle once, then along the normal projectile path.
// Only staff bolts use this path; other weapon collision stays unchanged.
function updateWeaponShots(dt,enemies){
  rules.stepAmmo(ammo,moves(),kit()?.stats||{},dt,reloadFx,()=>addPart(player.x+player.dir*12,player.y-6,'#ffe9a0',3,1.5));
  stepProjectiles(wshots,enemies,platforms(),{strike,orbBurst,addPart,visualRandom});
}


 return {ammo,wshots,canFire,fireShots,pushShot,ammoHit,updateWeaponShots};
}
