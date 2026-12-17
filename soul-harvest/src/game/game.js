import {soulDropChance} from './loot/soulDropRules.js';
import {withPlayerVisuals,drawLocalMovement} from './combat/visualEvents.js';
import {compactAlive,inView} from './core/visualBudget.js';
import {emitPartyFx} from './partyFx.js';
import {glacierLocked,clearGlacierInputs} from './combat/glacierChargeRules.js';
import {skillCastPower,skillCastCooldown} from './combat/skillCastRules.js';
import {resolveMeleeContacts} from './combat/meleeRules.js';
import {separateGroundEnemies} from './combat/enemyMovementRules.js';
import {stepEnemyShots} from './combat/enemyProjectileRules.js';
import {sharedFollower,pruneSharedEnemies,sharedWorld,sharedEnemyVisible} from './sharedCombat.js';
import { enemyRectHit, enemyBladeHit } from './entities/enemyHurtboxes.js';
import { enemyContact } from './loot/soulCombatChecks.js';
// Game state: waves, spawning, the per-step update of every system, loot and drawing the world.
import { lootMult, meleeDamage, spellBonus, totalAttr } from './combat/attrs.js';
import { ptsHitRect, ptsNearPoint } from './combat/blade.js';
import { tryClash } from './combat/clash.js';
import {activeClash,clashEnemyLocked} from './combat/clashRules.js';
import { ART_MODE, castPlan, drawClass, updateClass } from './combat/classes.js';
import { updateCreatureGuard } from './combat/creatureSkills.js';
import { backstabBonus, drawCharge, onMasteryHit, stunBonus } from './combat/mastery.js';
import { drawAmmo, drawWeaponShots, updateWeaponShots } from './combat/ranged.js';
import { POTION_MAX, rankOf, soulSkillBonus, soulEvolution } from './combat/skills.js';
import { FORMS, afterCast, beginCast, cast, drawCastMark, endCast, formSpellPow, updateForms } from './combat/soulforms.js';
import { SOUL } from './combat/souls.js';
import { updateSummons, drawSummons, clearSummons, combatTargets, damageSoldier, summonEnemyActive } from './combat/summons.js';
import { artPose } from './combat/weaponarts.js';
import { held } from './core/input.js';
import { GROUND, MAP_H, S, VH, VW, WORLD_W, cam, ctx, enemyShots, floatTexts, fxs, particles, projectiles, shake, soulInv, soulOrbs } from './core/state.js';
import { addPart, flash, floatTxt, notif, rectsOverlap, worldToScreen } from './core/util.js';
import { drawHazards, updateHazards } from './entities/bosses.js';
import { Enemy, glow, playerBox } from './entities/enemy.js';
import { BOSS_SOULS, BOSS_TYPE, ET } from './entities/enemyTypes.js';
import { knock, player } from './entities/player.js';
import { CAST_MS } from './hero.js';
import { onWeaponHit, updateEffects } from './loot/effects.js';
import { GEMS, RARITY, SLOT_ICON, itemColor } from './loot/items.js';
import { updateHP, updateMP, updatePotions, updateSkillBar, updateSoulPanel, updateSouls } from './ui/hud.js';
import { drawBg, drawMinimap, drawPlatform, platforms, resolveGroundCollision, surfaceAt } from './world/level.js';
import { collectWorldOrb, drawWorldBack, drawWorldFront, isActive } from './world/world.js';

// a soul marble: glass sphere, coloured swirl turning inside, rim shade and a hard glint
function drawMarble(x, y, r, g, t) {
  const m = GEMS[g.t];
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + r + 3, r * .9, 2, 0, 0, Math.PI * 2); ctx.fill();
  const gr = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(.25, m.col); gr.addColorStop(1, m.dk);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r - .5, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;                    // the swirl
  for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(x, y, r * .75, r * .3, t * .6 + k * Math.PI / 2, -1.2, 1.6); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x - r * .4, y - r * .4, Math.max(1, r * .22), 0, Math.PI * 2); ctx.fill();
  if (g.tier === 2) { ctx.strokeStyle = m.col; ctx.globalAlpha = .5 + .3 * Math.sin(t * 2); ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
}

// ── GAME ──────────────────────────────────────────
export const game = {
  enemies: [], wave: 0, waveT: 2500, spawnQ: [],
  equip: [null, null],          // two skill slots; the rest of your souls wait in the swap picker
  skillCD: [0, 0],
  aimUp: false,
  spellPow: 0,
  get player() { return player; },
  timers: [],
  later(ms, fn) { const f = cast.form; this.timers.push({ t: ms, fn: f ? () => { const p = cast.form; cast.form = f; try{withPlayerVisuals(fn);}finally{cast.form = p;} } : ()=>withPlayerVisuals(fn) }); },   // scheduled parts of a cast keep its soul form

  useSkill(i) {
    const sk = this.equip[i]; if (!sk || player.dead || glacierLocked(player) || (!sk.cls&&!rankOf(sk.id)) || (player.stonePose&&!player.stonePose.done)) return;
    if (this.skillCD[i] > 0) return;
    const plan = castPlan(sk);                 // mana (or HP with Lich Pact; free 4th cast with Inferno Heart)
    if (!plan.ok) { notif('Not enough mana — ' + sk.mp + ' MP'); return; }
    const k = skillCastPower(sk,rankOf(sk.id),plan,S.kit.stats);
    this.aimUp = !!held.up;                   // hold Up to aim projectile skills upward
    const form = beginCast(!sk.cls);           // soul skills take the class's form (heavy / swift / spectral)
    const ok = withPlayerVisuals(()=>sk.use(this, player.x, player.y, player.dir, k)) !== false, cr = endCast();
    if (!ok) { notif('No enemies in sight'); return; }
    if (form && !cr.missiles) afterCast(form, (30 + this.spellPow) * k, () => { beginCast(true); sk.use(this, player.x, player.y, player.dir, k * .35); endCast(); });
    plan.pay(); updateMP(); player.castT = CAST_MS; player.castSeq=(player.castSeq||0)+1; player.castCol = form ? FORMS[form].col : sk.col; player.castId = sk.cls ? artPose(ART_MODE[sk.node]) : sk.id; player.castForm = form;emitPartyFx('cast',player.x,player.y+15,player.castCol,42,CAST_MS);
    this.skillCD[i] = skillCastCooldown(sk,S.kit.stats);   // casting speed shortens cooldowns
    floatTxt(player.x, player.y - 55, sk.icon + ' ' + sk.name, sk.col);
    for (const el of document.querySelectorAll(`[data-sl="${i}"]`)) { el.classList.add('active'); setTimeout(() => el.classList.remove('active'), 280); }
  },

  // Loot is a chance, not a given: an enemy's own soul ~40%, a second soul type for some, potions sometimes.
  dropLoot(e) {
    if(S.mode==='practice')return;
    const at = (dx, item) => soulOrbs.push({ wx: e.wx + dx, y: e.y - 18, vy: -2.5 - Math.random() * 1.5, life: 600, pulse: 0, ...item });
    if (e.isBoss) {
      if(e.bossDef?.legendary||e.bossDef?.cursed)return;
      const ids = (e.bossDef && BOSS_SOULS[e.bossDef.t]) || ['blood', 'drain'];          // a boss leaves the souls of what it is
      ids.forEach((id, i) => { at(-8 + i * 24, { soul: SOUL[id] }); at(4 + i * 24, { soul: SOUL[id] }); });
      at(-20, { potion: 'hp' }); at(-36, { potion: 'hp' }); at(38, { potion: 'mp' }); at(52, { potion: 'mp' });
      return;
    }
    let dx = 0;
    const L = lootMult();
    // souls match the creature: its own soul, and (rolled separately) its second soul — a Frost Skeleton can drop Bone, Frost, or both
    if (e.type.soul && Math.random() < soulDropChance({elite:e.elite,tower:S.mode==='tower',luck:totalAttr('luk')})) { at(dx, { soul: e.type.soul }); dx += 18; }
    if (e.type.soul2 && Math.random() < soulDropChance({elite:e.elite,tower:S.mode==='tower',luck:totalAttr('luk'),secondary:true})) { at(dx, { soul: e.type.soul2 }); dx += 18; }
    if (Math.random() < .1 * L) { at(dx, { potion: 'hp' }); dx += 18; }
    if (Math.random() < .13 * L) at(dx, { potion: 'mp' });
  },

  collectSoul(soul) {
    if(S.mode==='practice')return;
    const before = rankOf(soul.id);
    player.souls += 1; updateSouls();
    soulInv[soul.id]++; updateSoulPanel();
    player.gainXP(soul.xp || 5);
    const after = rankOf(soul.id);
    if (before === 0) {
      const slot = this.equip.findIndex(x => x === null);
      if (slot >= 0) { this.equip[slot] = soul; notif('✦ New skill: ' + soul.icon + ' ' + soul.name + ' — slot ' + (slot + 1)); }
      else notif('✦ New skill: ' + soul.icon + ' ' + soul.name + ' — tap ⇄ on a skill slot to swap it in');
      updateSkillBar();
    } else if (after > before) { notif('✦ ' + soul.icon + ' ' + soul.name + ' reached rank ' + after + (soulEvolution(after)?' · '+soulEvolution(after):'') + ' (+' + soulSkillBonus(after) + '% dmg)'); updateSkillBar(); }
    if (after > before && S.onSoulRank) S.onSoulRank();        // a stronger soul makes its passive stronger too
    else notif(soul.icon + ' ' + soul.name + ' soul +1');
  },

  collectPotion(kind) {
    if (player.potions[kind] < POTION_MAX) { player.potions[kind]++; notif(kind === 'hp' ? '🧪 Health potion' : '🧪 Mana potion'); updatePotions(); return true; }
    // bag full: drink it on the spot if it helps, otherwise leave it on the floor
    if (kind === 'hp' && player.hp < player.maxHp) { const a = Math.min(player.maxHp - player.hp, Math.round(player.maxHp * .4*(S.curses?.includes('heal')?.4:1))); player.hp += a; floatTxt(player.x, player.y - 44, '+' + a + ' HP', '#55ff88'); updateHP(); return true; }
    if (kind === 'mp' && player.mp < player.maxMp) { const a = Math.min(player.maxMp - player.mp, Math.round(player.maxMp * .5*(S.curses?.includes('mana')?.4:1))); player.mp += a; floatTxt(player.x, player.y - 44, '+' + a + ' MP', '#66aaff'); updateMP(); return true; }
    return false;
  },

  spawnWave() {
    this.wave++;
    document.getElementById('wave-display').textContent = 'WAVE ' + this.wave;
    const types = [ET.skeleton, ET.bat, ET.ghost, ET.blood_knight, ET.necromancer, ET.gargoyle];
    const count = 2 + this.wave;
    for (let i = 0; i < count; i++) {
      const t = types[Math.floor(Math.random() * Math.min(types.length, 1 + Math.floor(this.wave / 2)))];
      const sx = Math.random() > .5 ? player.x + VW / 2 + 80 : player.x - VW / 2 - 80;
      const clampedX = Math.max(t.w / 2, Math.min(WORLD_W - t.w / 2, sx));
      this.spawnQ.push({ t, wx: clampedX, delay: i * 450 });
    }
    if (this.wave % 5 === 0) {
      const bx = player.x + VW * .5;
      this.spawnQ.push({ t: BOSS_TYPE, wx: Math.min(WORLD_W - 60, bx), delay: (count + 1) * 450 });
      setTimeout(() => {
        document.getElementById('boss-bar').style.display = 'block';
        document.getElementById('boss-name').textContent = '☩ THE CRIMSON WARDEN ☩';
        flash('#330000', .6, 10); notif('☩ A POWERFUL ENEMY APPROACHES ☩');
      }, (count + 1) * 450 + 600);
    }
    this.waveT = 0;
  },

  update(dt) {
    if (player.dead) { clearSummons(); updateSummons(dt,player,this.enemies); return; }
    pruneSharedEnemies();
    const online=sharedWorld();
    if(!(online&&activeClash(S.clash)))withPlayerVisuals(()=>player.update(dt));
    if (player.atkBox) for (const e of this.enemies) if (!sharedFollower(e)&&tryClash(e)){if(!online)return;break;}
    this.waveT += dt;
    this.spellPow = formSpellPow(player.level, S.kit.stats.spell, S.kit.stats.spellPct || 0) ?? Math.round((player.level * 5 + S.kit.stats.spell + spellBonus()) * (1 + (S.kit.stats.spellPct || 0) / 100));   // a class's soul form changes which attributes power soul skills
    for (const s of this.spawnQ) { s.delay -= dt; if (s.delay <= 0) { this.enemies.push(new Enemy(s.t, s.wx, GROUND - s.t.h / 2 - 2)); s.done = true; } }
    this.spawnQ = this.spawnQ.filter(s => !s.done);
    if (S.mode === 'survival'&&!sharedWorld()) {                                // waves only run in the Trial; regions use spawn points
      const alive = this.enemies.filter(e => !e.dead);
      if (alive.length === 0 && this.spawnQ.length === 0 && this.waveT > 2200) this.spawnWave();
    }
    withPlayerVisuals(()=>updateSummons(dt,player,this.enemies));
    for (const e of this.enemies) if (!(online&&clashEnemyLocked(S.clash,e))&&(e.dead || e.sharedSpawnDelay>0 || isActive(e)||summonEnemyActive(e)||sharedFollower(e))) e.update(dt);      // far-away enemies sleep
    pruneSharedEnemies(); // No client-only reinforcements or unregistered enemies in a shared encounter.
    updateHazards(dt); withPlayerVisuals(()=>{updateEffects(dt); updateClass(dt); updateForms(dt); updateCreatureGuard(dt);});
    // Preserve original local ownership and activity filtering.
    separateGroundEnemies(this.enemies.filter(e=>!e.dead&&!e.type.flying&&isActive(e)&&!sharedFollower(e)&&!(online&&clashEnemyLocked(S.clash,e))));
    // Shared original enemy projectile travel and contact resolution.
    stepEnemyShots(enemyShots,{
      target:()=>player,contacts:o=>[{player,atkBox:player.atkBox,box:playerBox()},...combatTargets().map(s=>({soldier:s,box:s}))].sort((a,b)=>Math.hypot(a.box.x-o.wx,a.box.y-o.y)-Math.hypot(b.box.x-o.wx,b.box.y-o.y)),
      surfaceAt,ground:GROUND,width:WORLD_W,
      onCut:o=>{addPart(o.wx,o.y,o.col,10,4);floatTxt(o.wx,o.y-12,'CUT','#ffe2a0');},
      onHit:(o,c)=>{addPart(o.wx,o.y,o.col,8,3);if(c.soldier){damageSoldier(c.soldier,o.dmg);return;}const h0=player.hp;player.takeDmg(o.dmg,o.wx-o.vx*4);if(player.hp<h0&&o.elem)player.afflict(o.elem);}
    });
    // Last chance to register a true kill before removing its corpse.
    for(const e of this.enemies)if(e.bossDef&&e.dead&&e.hp===0&&!e.fell&&!e.bossRecorded)this.onBossDefeat?.(e);
    this.enemies = this.enemies.filter(e => !e.dead || e.deathT > 0);

    // Original blade contact rules; presentation stays in the browser.
    withPlayerVisuals(()=>resolveMeleeContacts(player,this.enemies,{moves:S.ATK,stats:S.kit.stats,meleeDamage,backstabBonus,stunBonus,hitEnemy:(e,d)=>e.hit(d),onWeaponHit,onMasteryHit,
      onHit:(e,d,crit,back,ab)=>{floatTxt(e.wx,e.y-32,'-'+d,crit?'#ffffff':back?'#ff66aa':ab.heavy?'#ff8844':'#ffcc44');if(crit)floatTxt(e.wx,e.y-46,'CRIT!','#fff0a0');},
      onBackstab:e=>floatTxt(e.wx,e.y-46,'BACKSTAB','#ff88cc'),onStun:e=>floatTxt(e.wx,e.y-58,'STUN','#c89aff'),
      onContact:(e,ab)=>{addPart(e.wx-player.dir*6,e.y,'#ffffff',5,7);addPart(e.wx,e.y,ab.heavy?'#ff8833':'#ffcc66',ab.heavy?10:5,6);},
      onLanded:(ab,first)=>{if(first)S.hitStop=Math.max(S.hitStop,ab.stop);shake.t=Math.max(shake.t,ab.shake);if(ab.heavy)flash('#331100',.18);if(ab.plunge)shake.t=Math.max(shake.t,6);}
    }));

    withPlayerVisuals(()=>updateWeaponShots(dt, this.enemies));                // arrows, bolts, orbs and sparks from ranged weapons

    // projectiles
    for (const p of projectiles) {
      const px=p.wx,py=p.y;
      if (!p.isLightning && !p.isDrain) { p.wx += p.vx; p.y += p.vy; if (p.fire) p.vy += .12; }
      p.life--;
      if (p.trail) { p.trail.push({ wx: p.wx, y: p.y }); if (p.trail.length > 6) p.trail.shift(); }
      if (!p.isLightning && !p.isDrain) {
        for (const e of this.enemies) {
          if(e.dead||e.hidden)continue;
          if(enemyContact(e,px,py,p.wx,p.y,p.r,p.r)<=1){
            e.hit(p.dmg); floatTxt(e.wx, e.y - 30, '-' + p.dmg, '#cc88ff'); p.life = 0;
          }
        }
      }
      if (p.y > MAP_H + 20) p.life = 0;
    }

    // skill effects
    for (let i = fxs.length - 1; i >= 0; i--) if (!withPlayerVisuals(()=>fxs[i].update(dt))) fxs.splice(i, 1);

    // soul orbs
    for (const o of soulOrbs) {
      o.vy += .15; o.y += o.vy; o.life--; o.pulse += .1;
      if (o.vy > 0) { const r = resolveGroundCollision(o.wx, o.y, 10, 24, o.vy); if (r.onGround) { o.y = r.y; o.vy = Math.abs(o.vy) > 1.5 ? -o.vy * .45 : 0; } }
      if (o.y > MAP_H) o.life = 0;
      if (Math.abs(player.x - o.wx) < 34 && Math.abs(player.y - o.y) < 40) {
        if (o.gold || o.gear || o.item || o.gem) { if (collectWorldOrb(o)) { o.life = 0; addPart(o.wx, o.y, '#ffd24a', 8, 3); } }
        else if (o.soul) { this.collectSoul(o.soul); o.life = 0; addPart(o.wx, o.y, o.soul.col, 12, 4); }
        else if (this.collectPotion(o.potion)) { o.life = 0; addPart(o.wx, o.y, o.potion === 'hp' ? '#ff5566' : '#5588ff', 10, 3); }
      }
    }

    // cleanup
    compactAlive(particles,p=>{if(--p.life<=0)return false;p.wx+=p.vx;p.y+=p.vy;p.vy+=.08;return true;});
    compactAlive(floatTexts,f=>{f.y+=f.vy;return --f.life>0;});
    for (let i = soulOrbs.length - 1; i >= 0; i--) if (soulOrbs[i].life <= 0) soulOrbs.splice(i, 1);
    for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].life <= 0) projectiles.splice(i, 1);
    if (S.flashAlpha > 0) S.flashAlpha -= .03;
    if (shake.t > 0) { shake.t--; shake.x = (Math.random() - .5) * shake.t * .35; shake.y = (Math.random() - .5) * shake.t * .35; }
  },

  draw() {
    ctx.save();
    if (shake.t > 0) ctx.translate(shake.x, shake.y);
    drawBg();
    ctx.save(); ctx.translate(0, -Math.round(cam.y));             // world space: maps can be taller than the view
    for (const p of platforms) drawPlatform(p);
    drawWorldBack();

    // soul orbs
    for (const o of soulOrbs) {
      const sx = worldToScreen(o.wx); if (sx < -20 || sx > VW + 20) continue;
      if (o.life < 120 && Math.floor(o.life / 8) % 2) continue;                       // blink before vanishing
      const pu = Math.sin(o.pulse) * (o.gold ? 1.5 : 4), col = o.gold ? '#ffaa22' : o.gear ? '#ffe0a0' : o.item ? itemColor(o.item) : o.gem ? GEMS[o.gem.t].col : o.soul ? o.soul.col : o.potion === 'hp' ? '#ff3355' : '#3377ff';
      const rr = (o.gold ? 7 : o.gem ? 9 : 16) + pu, gr = ctx.createRadialGradient(sx, o.y, 0, sx, o.y, rr); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, o.y, rr, 0, Math.PI * 2); ctx.fill();
      if (o.gold) { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(sx, o.y, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff3b0'; ctx.fillRect(sx - 1.5, o.y - 2.5, 2, 2); continue; }
      if (o.gear) { ctx.font = '15px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🗡️', sx, o.y); continue; }
      if (o.item) {                                                       // dropped gear: a beam of its rarity's colour
        const c = itemColor(o.item), bh = 40 + RARITY[o.item.rarity].i * 14, g = ctx.createLinearGradient(0, o.y - bh, 0, o.y);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, c); ctx.globalAlpha = .55; ctx.fillStyle = g; ctx.fillRect(sx - 2, o.y - bh, 4, bh); ctx.globalAlpha = 1;
        ctx.font = '13px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SLOT_ICON[o.item.slot] || '✦', sx, o.y); continue;
      }
      if (o.gem) { drawMarble(sx, o.y, 6 + o.gem.tier, o.gem, o.pulse); continue; }
      if (o.soul) { ctx.font = '15px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.soul.icon, sx, o.y); }
      else {                                                                            // little round-bottom flask
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, o.y + 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(sx - 2, o.y - 6, 4, 5);
        ctx.fillStyle = '#d8c8a8'; ctx.fillRect(sx - 2.5, o.y - 8, 5, 2.5);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(sx - 3, o.y, 1.6, 3);
      }
    }

    drawWeaponShots();
    // projectiles
    for (const p of projectiles) {
      const sx = worldToScreen(p.wx); if (sx < -20 || sx > VW + 20) continue;
      ctx.save();
      if (p.isLightning) {
        const ex = worldToScreen(p.ex);
        ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.globalAlpha = Math.min(1, p.life / 12);
        ctx.beginPath(); ctx.moveTo(sx, p.y);
        const mx = (sx + ex) * .5 + (Math.random() - .5) * 30, my = (p.y + p.ey) * .5 + (Math.random() - .5) * 30;
        ctx.quadraticCurveTo(mx, my, ex, p.ey); ctx.stroke(); ctx.globalAlpha *= .3; ctx.lineWidth = 6; ctx.stroke();
      } else if (p.isDrain) {
        const ex = worldToScreen(p.ex);
        ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.globalAlpha = p.life / 16;
        ctx.beginPath(); ctx.moveTo(sx, p.y); ctx.lineTo(ex, p.ey); ctx.stroke();
      } else {
        ctx.fillStyle = p.col; glow(sx, p.y, p.col.length === 7 ? p.col : '#ffffff', p.r * 1.3, .6);
        if (p.trail) for (let ti = 0; ti < p.trail.length; ti++) { ctx.globalAlpha = (ti / p.trail.length) * .4; ctx.beginPath(); ctx.arc(worldToScreen(p.trail[ti].wx), p.trail[ti].y, p.r * .5, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
        if (p.isskull) { ctx.font = (p.r * 2) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', sx, p.y); }
        else { ctx.beginPath(); ctx.arc(sx, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }

    drawHazards();
    for (const e of this.enemies) if(sharedEnemyVisible(e))e.draw();
    for (const o of enemyShots) {
      const sx = worldToScreen(o.wx); if (sx < -20 || sx > VW + 20) continue;
      if (o.draw) { o.draw(o, sx); continue; }                       // custom shapes: thorns, sawblades, feathers…
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, o.y, o.col, o.r * 1.6, .8); ctx.fillStyle = o.col;
      ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(sx - o.vx * 2, o.y - o.vy * 2, o.r * .8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, o.y, o.r * .4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    drawLocalMovement(ctx,performance.now(),cam.x,0); drawSummons(); drawCastMark(); player.draw(); drawAmmo(); drawClass(); drawCharge();
    for (const f of fxs) f.draw();

    // particles
    for (const p of particles) { const sx = worldToScreen(p.wx); if (!inView(p.wx,p.y,cam,VW,VH,10)) continue; ctx.save(); ctx.globalAlpha = Math.min(1,p.life / 30); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(sx, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    // float texts
    for (const f of floatTexts) { const sx = worldToScreen(f.wx); if (!inView(f.wx,f.y,cam,VW,VH,60)) continue; ctx.save(); ctx.globalAlpha = Math.min(1, f.life / 40); ctx.fillStyle = f.col; ctx.font = 'bold 13px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.t, sx, f.y); ctx.restore(); }

    drawWorldFront();
    ctx.restore();                                                // back to screen space
    if (S.flashAlpha > 0) { ctx.save(); ctx.globalAlpha = S.flashAlpha; ctx.fillStyle = S.flashColor; ctx.fillRect(-20, -20, VW + 40, VH + 40); ctx.restore(); }
    ctx.restore();

    // combo text (screen space)
    if (player.combo > 1 && player.comboT > 0) { ctx.save(); ctx.font = 'bold 10px "Cinzel",serif'; ctx.fillStyle = '#ffcc44'; ctx.textAlign = 'left'; ctx.fillText(player.combo === 3 ? '⚡ HEAVY!' : 'COMBO x' + player.combo, worldToScreen(player.x) - 18, player.y - cam.y - 52); ctx.restore(); }

    drawMinimap();
  }
};
