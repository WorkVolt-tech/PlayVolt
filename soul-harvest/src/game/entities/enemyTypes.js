import {echoKnight,echoScribe,echoWisp} from './gothicBosses.js';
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
ET.echo_knight.draw=(c,e)=>echoKnight(c,e,swingAngle(e,1.2,-2.5,1.5));
ET.echo_wisp.draw=(c,e)=>echoWisp(c,e);
ET.echo_scribe.draw=(c,e)=>echoScribe(c,e);
for(const [id,type] of Object.entries(ET))type.hurtId=id;
applyBodies(ET);   // each variant gets its own silhouette (variantBodies.js)
applySignatures(ET);   // …and its own signature attack (variantAttacks.js)

// which variant replaces which base creature in each region (2 of every 3 spawn points; the rest stay as they are)
export {REGION_FOES} from '../world/encounterCatalogue.js';
// what each boss leaves behind (soul ids)
export {BOSS_SOULS} from '../combat/enemyCatalogue.js';
BOSS_TYPE.label = 'Crimson Warden'; BOSS_TYPE.hurtId='warden';
