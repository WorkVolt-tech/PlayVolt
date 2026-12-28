import {drawBat,drawGargoyle,drawGhost,drawKnight,drawNecromancer,drawSkeleton,drawWarden} from './gothicBodies.js';
import {createBaseEnemyAttacks} from '../combat/baseEnemyAttacks.js';
import {BASE_ENEMY_STATS,WARDEN_STATS,applyEnemyVariants} from '../combat/enemyCatalogue.js';
import {enemyAI} from '../combat/enemyAIRules.js';
// Enemy and boss definitions: stats, behaviour (ai) and attacks, and how each one is drawn.
import { SOUL, SOULS } from '../combat/souls.js';
import { GROUND, ctx, shake } from '../core/state.js';
import { addPart } from '../core/util.js';
import { Enemy, climb, glow, glowStroke, legs, shockwave, shoot, slashFx, swingAngle } from './enemy.js';
import { player } from './player.js';
import { applySignatures } from './variantAttacks.js';
import { applyBodies } from './variantBodies.js';
import { game } from '../game.js';
import { platforms } from '../world/level.js';

// ── ENEMY TYPES ───────────────────────────────────
// colours come from the type's palette (pal) so regional variants can reuse a body: pc(e, key, default)
const pc = (e, k, d) => (e.type.pal && e.type.pal[k]) || d;
const aiDeps=()=>({types:ET,wardenAttacks:BOSS_TYPE.attacks,echoRush,echoVolley,climb,random:Math.random,minionCount:()=>game.enemies.filter(m=>m.minion&&!m.dead).length});
const baseAttacks=createBaseEnemyAttacks({
 target:()=>player,platforms:()=>platforms,ground:()=>GROUND,shoot,shockwave,addPart,
 shake:n=>{shake.t=Math.max(shake.t,n);},
 minionCount:()=>game.enemies.filter(m=>m.minion&&!m.dead).length,
 type:id=>ET[id],
 spawnMinion:(id,x,y,opts)=>{
  const mt=ET[id],m=new Enemy(opts.hpOverride===undefined?mt:{...mt,hp:opts.hpOverride},x,y,{minion:true});
  const {hpOverride,...state}=opts;Object.assign(m,state);game.enemies.push(m);
 }
});
export const ET = {
  // Sword skeleton: walks up, raises its blade and slashes; sometimes lunges. Follows you up onto platforms.
  skeleton: {
    ...BASE_ENEMY_STATS.skeleton,
    attacks:baseAttacks.groups.skeleton,
    ai(e,dt) { enemyAI.skeleton(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawSkeleton(ctx, e, ET.skeleton.blade); },
    fx(e, sx) { slashFx(e, sx, 34, '#e8e0d0'); },
  },
  // Bat: circles above, then shakes and dives straight at you; climbs away after.
  bat: {
    ...BASE_ENEMY_STATS.bat,
    attacks:baseAttacks.groups.bat,
    ai(e,dt) { enemyAI.bat(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawBat(ctx, e); },
  },
  // Ghost: drifts through walls and platforms, fades when idle, swells up and phases straight through you.
  ghost: {
    ...BASE_ENEMY_STATS.ghost,
    alpha: e => e.state === 'chase' ? .45 + Math.sin(e.animT * .05) * .15 : 1,
    attacks:baseAttacks.groups.ghost,
    ai(e,dt) { enemyAI.ghost(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawGhost(ctx, e); },
  },
  // Blood Knight: armored (keeps attacking when hit, shield blocks 40% from the front while advancing).
  // Big overhead cleave up close; from range it lowers its head and charges.
  blood_knight: {
    ...BASE_ENEMY_STATS.blood_knight,
    attacks:baseAttacks.groups.blood_knight,
    ai(e,dt) { enemyAI.blood_knight(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawKnight(ctx, e); },
    fx(e, sx) { slashFx(e, sx, 50, '#ff4455'); },
  },
  // Necromancer: keeps its distance and backs away, casts dark orbs that home in slowly (slash them or duck),
  // and every third cast raises a skeleton from the floor.
  necromancer: {
    ...BASE_ENEMY_STATS.necromancer,
    attacks:baseAttacks.groups.necromancer,
    ai(e,dt) { enemyAI.necromancer(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawNecromancer(ctx, e); },
    fx(e, sx) {
      if (e.state !== 'windup') return;                      // casting circle on the floor
      ctx.save(); ctx.globalAlpha = .6 * e.prog; ctx.strokeStyle = e.atk.heavy ? '#ff55aa' : '#aa55ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, e.y + e.h / 2, 18 + e.prog * 10, 5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    },
  },
  // Gargoyle: hovers high above, shudders, then drops like a stone; the slam sends a shockwave along the floor
  // (jump over it). It takes a moment to lift off again — that's your opening.
  gargoyle: {
    ...BASE_ENEMY_STATS.gargoyle,
    attacks:baseAttacks.groups.gargoyle,
    ai(e,dt) { enemyAI.gargoyle(e,dt,e.combatTarget(),aiDeps()); },
    draw(ctx, e) { drawGargoyle(ctx, e); },
  },
};
for (const t of Object.values(ET)) if (t.fx) { const fx = t.fx; for (const a of Object.values(t.attacks)) a.drawFx = a.drawFx || fx; }

// The Crimson Warden: scythe sweep, leaping slam with shockwave, fan of blood bolts.
// Below half health it gets faster, fires more bolts and calls bats.
export const BOSS_TYPE = {
  ...WARDEN_STATS,
  attacks:baseAttacks.groups.warden,
  ai(e,dt) { enemyAI.warden(e,dt,e.combatTarget(),aiDeps()); },
  draw(ctx, e) { drawWarden(ctx, e); },
};
for (const a of Object.values(BOSS_TYPE.attacks)) a.drawFx = (e, sx) => slashFx(e, sx, 70, '#ff3355');

// display names (elite tags, boss bar)

// ── regional variants ─────────────────────────────
// Built on a base creature (its moves stay readable), each with its own body (variantBodies.js), its own signature
// attack (variantAttacks.js), an element (their hits chill, poison, shock… see player.afflict) and its own soul:
// a Frost Skeleton drops its Rime Spears soul and/or a Frost soul.
applyEnemyVariants(ET);

const echoVolley=baseAttacks.groups.frontier.volley;
const echoRush=baseAttacks.groups.frontier.rush;
ET.echo_knight.ai=(e,dt)=>enemyAI.echo_knight(e,dt,e.combatTarget(),aiDeps());
ET.echo_wisp.ai=(e,dt)=>enemyAI.echo_wisp(e,dt,e.combatTarget(),aiDeps());
ET.echo_scribe.ai=(e,dt)=>enemyAI.echo_scribe(e,dt,e.combatTarget(),aiDeps());
ET.echo_knight.draw=(c,e)=>{c.fillStyle='#302a38';c.beginPath();c.moveTo(-10,-24);c.lineTo(-25,24);c.lineTo(10,19);c.lineTo(10,-24);c.fill();c.lineWidth=4;legs(c,e,'#716675',16,10);c.fillStyle='#8f8074';c.fillRect(-12,-23,24,34);c.fillStyle='#1a1724';c.fillRect(-9,-28,18,15);c.fillStyle='#ffe1a0';c.fillRect(-2,-22,9,3);const a=swingAngle(e,1.2,-2.5,1.5);c.strokeStyle='#d9b87c';c.lineWidth=4;c.beginPath();c.moveTo(8,-9);c.lineTo(8+Math.cos(a)*42,-9+Math.sin(a)*42);c.stroke();};
ET.echo_wisp.draw=(c,e)=>{c.strokeStyle='#e9cb8b';c.lineWidth=2;for(let i=0;i<3;i++){const a=e.animT*.04+i*Math.PI*2/3;c.beginPath();c.ellipse(Math.cos(a)*5,Math.sin(a)*4,12,15,a,0,Math.PI*1.5);c.stroke();}c.fillStyle='#292238';c.beginPath();c.ellipse(0,0,8,12,0,0,Math.PI*2);c.fill();c.fillStyle='#fff2c2';c.fillRect(-3,-5,6,3);};
ET.echo_scribe.draw=(c,e)=>{c.fillStyle='#383044';c.beginPath();c.moveTo(-10,-24);c.lineTo(-15,25);c.lineTo(15,25);c.lineTo(10,-24);c.fill();c.fillStyle='#bd9d73';c.fillRect(-8,-27,16,13);c.fillStyle='#14101b';c.fillRect(-5,-23,10,4);c.save();c.translate(16,-10+Math.sin(e.animT*.08)*3);c.fillStyle='#ece0b8';c.fillRect(-8,-7,16,14);c.strokeStyle='#6f4c43';c.beginPath();c.moveTo(0,-7);c.lineTo(0,7);c.stroke();c.restore();};
for(const [id,type] of Object.entries(ET))type.hurtId=id;
applyBodies(ET);   // each variant gets its own silhouette (variantBodies.js)
applySignatures(ET);   // …and its own signature attack (variantAttacks.js)

// which variant replaces which base creature in each region (2 of every 3 spawn points; the rest stay as they are)
export {REGION_FOES} from '../world/encounterCatalogue.js';
// what each boss leaves behind (soul ids)
export {BOSS_SOULS} from '../combat/enemyCatalogue.js';
BOSS_TYPE.label = 'Crimson Warden'; BOSS_TYPE.hurtId='warden';
