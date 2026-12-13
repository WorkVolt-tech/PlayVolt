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
    ai(e,dt) { enemyAI.skeleton(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const bone = pc(e, 'bone', '#d4c4a0'); ctx.strokeStyle = bone; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      const lean = e.state === 'windup' ? -.12 * e.prog : e.state === 'active' ? .18 : 0;
      legs(ctx, e, bone);
      ctx.save(); ctx.rotate(lean);
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 13); ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-9, -8 + i * 5); ctx.lineTo(9, -8 + i * 5); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-8, 1); ctx.stroke();                       // shield arm
      ctx.fillStyle = bone; ctx.beginPath(); ctx.ellipse(0, -22, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.state === 'windup' ? '#ff3333' : pc(e, 'eye', '#0a0005'); ctx.fillRect(-1, -25, 3, 4); ctx.fillRect(4, -25, 3, 4);
      const B = ET.skeleton.blade, ang = swingAngle(e, B.rest, B.raise, B.follow), hx = Math.cos(ang) * B.arm, hy = B.py + Math.sin(ang) * B.arm;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(hx, hy); ctx.stroke();                      // sword arm
      ctx.strokeStyle = e.state === 'active' ? '#ffffff' : pc(e, 'blade', '#9aaabb'); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 24, hy + Math.sin(ang) * 24); ctx.stroke();
      ctx.restore();
    },
    fx(e, sx) { slashFx(e, sx, 34, '#e8e0d0'); },
  },
  // Bat: circles above, then shakes and dives straight at you; climbs away after.
  bat: {
    ...BASE_ENEMY_STATS.bat,
    attacks:baseAttacks.groups.bat,
    ai(e,dt) { enemyAI.bat(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const diving = e.state === 'active', fl = diving ? .9 : Math.sin(e.animT * .35) * .45;
      if (diving) ctx.rotate(Math.atan2(e.vy, Math.abs(e.vx)) * .6);
      ctx.fillStyle = pc(e, 'wing', '#2e0040');
      ctx.save(); ctx.rotate(fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -16, -30, 5); ctx.quadraticCurveTo(-18, 2, 0, 6); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(-fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(22, -16, 30, 5); ctx.quadraticCurveTo(18, 2, 0, 6); ctx.fill(); ctx.restore();
      ctx.fillStyle = pc(e, 'body', '#1e0028'); ctx.beginPath(); ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.state === 'windup' || diving ? '#ff6666' : pc(e, 'eye', '#ff2222');
      ctx.beginPath(); ctx.arc(-3, -1, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(3, -1, 2.5, 0, Math.PI * 2); ctx.fill();
    },
  },
  // Ghost: drifts through walls and platforms, fades when idle, swells up and phases straight through you.
  ghost: {
    ...BASE_ENEMY_STATS.ghost,
    alpha: e => e.state === 'chase' ? .45 + Math.sin(e.animT * .05) * .15 : 1,
    attacks:baseAttacks.groups.ghost,
    ai(e,dt) { enemyAI.ghost(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const grow = e.state === 'windup' ? 1 + e.prog * .25 : 1, wv = Math.sin(e.animT * .09) * 3;
      ctx.scale(grow, grow);
      if (e.state === 'active') ctx.scale(1.25, .85);
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); gr.addColorStop(0, pc(e, 'g0', 'rgba(170,195,255,.9)')); gr.addColorStop(1, pc(e, 'g1', 'rgba(70,90,200,0)'));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-12, 8 + wv); ctx.quadraticCurveTo(-12, -18, 0, -20); ctx.quadraticCurveTo(12, -18, 12, 8 + wv); ctx.quadraticCurveTo(6, 4, 0, 8 + wv); ctx.quadraticCurveTo(-6, 4, -12, 8 + wv); ctx.fill();
      ctx.fillStyle = e.state === 'chase' ? pc(e, 'eye', '#001133') : '#ff3355';
      ctx.beginPath(); ctx.ellipse(-4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
    },
  },
  // Blood Knight: armored (keeps attacking when hit, shield blocks 40% from the front while advancing).
  // Big overhead cleave up close; from range it lowers its head and charges.
  blood_knight: {
    ...BASE_ENEMY_STATS.blood_knight,
    attacks:baseAttacks.groups.blood_knight,
    ai(e,dt) { enemyAI.blood_knight(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const charging = e.atk && e.atk.move && e.state !== 'recover';
      if (charging) ctx.rotate(.18);
      ctx.lineCap = 'round'; ctx.lineWidth = 4.5; legs(ctx, e, pc(e, 'leg', '#1a0006'), 16, 10);
      ctx.fillStyle = pc(e, 'armor', '#220008'); ctx.fillRect(-13, -22, 26, 34); ctx.fillStyle = pc(e, 'armor2', '#3e000e'); ctx.fillRect(-10, -20, 20, 28);
      ctx.fillStyle = pc(e, 'helm', '#160006'); ctx.fillRect(-13, -22, 26, 12); ctx.fillStyle = pc(e, 'helm2', '#2a000c'); ctx.fillRect(-10, -22, 20, 8);
      ctx.fillStyle = e.state === 'windup' ? '#ffdd44' : pc(e, 'visor', '#ff0022'); ctx.fillRect(-4, -18, 14, 3);
      ctx.fillStyle = pc(e, 'shield', '#4a0a14'); ctx.beginPath(); ctx.ellipse(-12, -2, 6, 11, 0, 0, Math.PI * 2); ctx.fill();   // shield
      ctx.strokeStyle = pc(e, 'trim', '#aa2233'); ctx.lineWidth = 1.2; ctx.stroke();
      const ang = charging ? .2 : swingAngle(e, 1.2, -2.5, 1.5), hx = 6 + Math.cos(ang) * 10, hy = -12 + Math.sin(ang) * 10;
      ctx.strokeStyle = pc(e, 'helm2', '#2a000c'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(hx, hy); ctx.stroke();
      const kp = () => { ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 34, hy + Math.sin(ang) * 34); };
      glowStroke(pc(e, 'bladeGlow', '#ff0044'), 4, kp);
      ctx.strokeStyle = e.state === 'active' && e.atk && e.atk.swing ? '#ffffff' : pc(e, 'blade', '#bb0033'); ctx.lineWidth = 4; ctx.beginPath(); kp(); ctx.stroke();
    },
    fx(e, sx) { slashFx(e, sx, 50, '#ff4455'); },
  },
  // Necromancer: keeps its distance and backs away, casts dark orbs that home in slowly (slash them or duck),
  // and every third cast raises a skeleton from the floor.
  necromancer: {
    ...BASE_ENEMY_STATS.necromancer,
    attacks:baseAttacks.groups.necromancer,
    ai(e,dt) { enemyAI.necromancer(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const casting = e.state === 'windup', glowR = casting ? 8 + e.prog * 14 : 8;
      ctx.lineCap = 'round'; ctx.lineWidth = 3; legs(ctx, e, pc(e, 'robe', '#0e0820'), 13, 10);
      ctx.fillStyle = pc(e, 'robe', '#0e0820'); ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(12, 16); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pc(e, 'robe2', '#1a1030'); ctx.fillRect(-7, -18, 14, 30);
      ctx.fillStyle = pc(e, 'robe', '#0e0820'); ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -34); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pc(e, 'eye', '#ccaaff'); ctx.fillRect(-1, -26, 3, 2); ctx.fillRect(4, -26, 3, 2);
      const sy = casting ? -30 - e.prog * 6 : -22;
      ctx.strokeStyle = pc(e, 'staff', '#6633aa'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(14, sy); ctx.lineTo(14, 20); ctx.stroke();
      glow(14, sy, pc(e, 'orb', '#cc00ff'), glowR / 1.6 + 3); ctx.fillStyle = pc(e, 'orb2', '#cc66ff'); ctx.beginPath(); ctx.arc(14, sy, casting ? 4 + e.prog * 3 : 4, 0, Math.PI * 2); ctx.fill();
    },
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
    ai(e,dt) { enemyAI.gargoyle(e,dt,player,aiDeps()); },
    draw(ctx, e) {
      const falling = e.state === 'active', wing = falling ? -.9 : e.state === 'windup' ? .6 : Math.sin(e.animT * .2) * .3;
      ctx.fillStyle = pc(e, 'body', '#222230'); ctx.fillRect(-14, -18, 28, 36);
      ctx.fillStyle = pc(e, 'wing', '#1a1a28'); ctx.save(); ctx.rotate(-wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-28, -20, -32, 10); ctx.quadraticCurveTo(-16, 4, 0, 0); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(28, -20, 32, 10); ctx.quadraticCurveTo(16, 4, 0, 0); ctx.fill(); ctx.restore();
      ctx.fillStyle = pc(e, 'head', '#3a3a48'); ctx.fillRect(-12, -18, 24, 12); ctx.fillStyle = e.state === 'chase' ? pc(e, 'eye', '#ff6600') : '#ffdd55'; ctx.fillRect(-1, -14, 3, 3); ctx.fillRect(5, -14, 3, 3);
      ctx.fillStyle = '#2a2a36'; ctx.fillRect(-12, 16, 6, 4); ctx.fillRect(6, 16, 6, 4);   // talons
    },
  },
};
for (const t of Object.values(ET)) if (t.fx) { const fx = t.fx; for (const a of Object.values(t.attacks)) a.drawFx = a.drawFx || fx; }

// The Crimson Warden: scythe sweep, leaping slam with shockwave, fan of blood bolts.
// Below half health it gets faster, fires more bolts and calls bats.
export const BOSS_TYPE = {
  ...WARDEN_STATS,
  attacks:baseAttacks.groups.warden,
  ai(e,dt) { enemyAI.warden(e,dt,player,aiDeps()); },
  draw(ctx, e) {
    const p2 = .8 + Math.sin(e.animT * .08) * .2;
    ctx.lineCap = 'round'; ctx.lineWidth = 6; legs(ctx, e, '#1a0025', 18, 22);
    ctx.fillStyle = '#1a0025'; ctx.beginPath(); ctx.moveTo(-22, -30); ctx.quadraticCurveTo(-32, 0, -24, 30); ctx.lineTo(24, 30); ctx.quadraticCurveTo(32, 0, 22, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a0010'; ctx.fillRect(-18, -28, 36, 50); ctx.fillStyle = '#440018'; ctx.fillRect(-14, -26, 28, 44);
    ctx.fillStyle = '#cc9900'; ctx.fillRect(-18, -32, 36, 6); for (let i = 0; i < 5; i++) ctx.fillRect(-16 + i * 8, -40, 5, 12);
    ctx.fillStyle = '#8a6050'; ctx.fillRect(-12, -28, 24, 18);
    const eye = e.phase2 ? '#ffaa00' : '#ff0033'; glow(-6, -20, eye, 6 * p2, .8); glow(6, -20, eye, 6 * p2, .8); ctx.fillStyle = eye; ctx.fillRect(-9, -22, 6, 4); ctx.fillRect(3, -22, 6, 4);
    const ang = swingAngle(e, 1.45, -2.6, 1.6), hx = 14 + Math.cos(ang) * 14, hy = -14 + Math.sin(ang) * 14;
    ctx.strokeStyle = '#2a0010'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(hx, hy); ctx.stroke();
    const tx = hx + Math.cos(ang) * 56, ty = hy + Math.sin(ang) * 56;
    ctx.strokeStyle = '#5a3a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 14, hy - Math.sin(ang) * 14); ctx.lineTo(tx, ty); ctx.stroke();
    const bl = ang - Math.PI / 2, blade = () => { ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(bl) * 22 + Math.cos(ang) * 8, ty + Math.sin(bl) * 22 + Math.sin(ang) * 8, tx + Math.cos(bl) * 30 - Math.cos(ang) * 14, ty + Math.sin(bl) * 30 - Math.sin(ang) * 14); };
    glowStroke('#ff0055', 4, blade);
    ctx.strokeStyle = e.state === 'active' && e.atk && e.atk.swing ? '#ffffff' : '#cc0044'; ctx.lineWidth = 4; ctx.beginPath(); blade(); ctx.stroke();
    glow(0, 0, '#ff0033', 25, .13 * p2);
  },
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
ET.echo_knight.ai=(e,dt)=>enemyAI.echo_knight(e,dt,player,aiDeps());
ET.echo_wisp.ai=(e,dt)=>enemyAI.echo_wisp(e,dt,player,aiDeps());
ET.echo_scribe.ai=(e,dt)=>enemyAI.echo_scribe(e,dt,player,aiDeps());
ET.echo_knight.draw=(c,e)=>{c.fillStyle='#302a38';c.beginPath();c.moveTo(-10,-24);c.lineTo(-25,24);c.lineTo(10,19);c.lineTo(10,-24);c.fill();c.lineWidth=4;legs(c,e,'#716675',16,10);c.fillStyle='#8f8074';c.fillRect(-12,-23,24,34);c.fillStyle='#1a1724';c.fillRect(-9,-28,18,15);c.fillStyle='#ffe1a0';c.fillRect(-2,-22,9,3);const a=swingAngle(e,1.2,-2.5,1.5);c.strokeStyle='#d9b87c';c.lineWidth=4;c.beginPath();c.moveTo(8,-9);c.lineTo(8+Math.cos(a)*42,-9+Math.sin(a)*42);c.stroke();};
ET.echo_wisp.draw=(c,e)=>{c.strokeStyle='#e9cb8b';c.lineWidth=2;for(let i=0;i<3;i++){const a=e.animT*.04+i*Math.PI*2/3;c.beginPath();c.ellipse(Math.cos(a)*5,Math.sin(a)*4,12,15,a,0,Math.PI*1.5);c.stroke();}c.fillStyle='#292238';c.beginPath();c.ellipse(0,0,8,12,0,0,Math.PI*2);c.fill();c.fillStyle='#fff2c2';c.fillRect(-3,-5,6,3);};
ET.echo_scribe.draw=(c,e)=>{c.fillStyle='#383044';c.beginPath();c.moveTo(-10,-24);c.lineTo(-15,25);c.lineTo(15,25);c.lineTo(10,-24);c.fill();c.fillStyle='#bd9d73';c.fillRect(-8,-27,16,13);c.fillStyle='#14101b';c.fillRect(-5,-23,10,4);c.save();c.translate(16,-10+Math.sin(e.animT*.08)*3);c.fillStyle='#ece0b8';c.fillRect(-8,-7,16,14);c.strokeStyle='#6f4c43';c.beginPath();c.moveTo(0,-7);c.lineTo(0,7);c.stroke();c.restore();};
for(const [id,type] of Object.entries(ET))type.hurtId=id;
applyBodies(ET);   // each variant gets its own silhouette (variantBodies.js)
applySignatures(ET);   // …and its own signature attack (variantAttacks.js)

// which variant replaces which base creature in each region (2 of every 3 spawn points; the rest stay as they are)
export {REGION_FOES} from '../world/encounterCatalogue.js';
// what each boss leaves behind (soul ids)
export const BOSS_SOULS = {
  archivist:['skull','void'],sovereign:['void','holy'],
  roadwarden: ['blood', 'bone'], warden: ['blood', 'drain'], thornwing: ['thorn', 'bat'], hollowstag: ['thorn', 'ghost'], colossus: ['bone', 'skull'], gravekeeper: ['skull', 'drain'],
  bogmother: ['venom', 'drain'], toadking: ['venom'], clockwork: ['gear', 'lightning'], artificer: ['gear', 'fire'], frostwraith: ['ice', 'ghost'], rimetroll: ['ice', 'bone'],
  seraph: ['holy', 'lightning'], mirrorknight: ['holy', 'shadow'], devourer: ['void', 'drain'],
};
BOSS_TYPE.label = 'Crimson Warden'; BOSS_TYPE.hurtId='warden';
