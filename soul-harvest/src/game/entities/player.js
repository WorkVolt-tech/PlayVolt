import {protectOwner} from '../combat/summons.js';
import {emitVisual} from '../combat/visualEvents.js';
import {drawPlungeShock,PLUNGE_VISUAL_MS} from '../combat/plungeVisual.js';
import {glacierLocked,clearGlacierInputs} from '../combat/glacierChargeRules.js';
import {stepWeaponAttack,stepCombatBodyPose} from '../combat/weaponAttackFrame.js';
import {knock,resolvePlungeLanding} from '../combat/meleeRules.js';
export {knock} from '../combat/meleeRules.js';
import {consumePotion} from '../combat/potionRules.js';
import {stepPlayerMotion} from '../combat/playerMotionRules.js';
import {moveAngle,moveExt,blades,traceAttack,refreshWhip} from '../combat/bladeRules.js';
import {takeDamage,afflict,stepStatus,tickDefenseTimers,tickResources} from '../combat/hitRules.js';
import {sharedDamageMultiplier} from '../sharedCombat.js';
import { tickCombo, tickAttackBuffer, bufferAttack, beginAttack, finishAttack, continueAttack, stepPlunge, endPlunge, advanceAttackTime, releaseDueShots } from '../combat/attackRules.js';
// The knight: movement, jumping, dashing, crouching, melee timeline, damage, levelling; and the melee move sets.
import { damageTaken, poise } from '../combat/attrs.js';
import { bbox, sweep } from '../combat/blade.js';
import { dizzy,cancelOnlineClash } from '../combat/clash.js';
import { cheatDeath, wardAbsorb } from '../combat/classes.js';
import { creatureGuard } from '../combat/creatureSkills.js';
import { defenseNow, guardBlock } from '../combat/defense.js';
import {stepDefense,stepDash} from '../combat/defenseRules.js';
import { chargeUpdate, fireRateBonus, reachBonus, unstoppable } from '../combat/mastery.js';
import { autoFire, canFire, fireShots, reloadPose, reloadTap } from '../combat/ranged.js';
import { formHaste } from '../combat/soulforms.js';
import { held, taps } from '../core/input.js';
import {pixelSprite,HERO_BOX} from '../core/pixelSprite.js';
import { GROUND, MAP_H, S, WORLD_W, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, notif, updateCam, worldToScreen } from '../core/util.js';
import { game } from '../game.js';
import { restAngle } from '../gear.js';
import { FAR_SHOULDER, HIT_ARM, HIT_FAR_ARM, LIFT, OFF_DAGGER, SHOULDER, drawHero, whipWorldPose } from '../hero.js';
import { dashCDMult, gearAttackSpeed, guardHit, onDodge, soulPhase } from '../loot/effects.js';
import { onFinisher } from '../loot/soulweapon.js';
import { levelUpBanner, showMsg, updateHP, updateMP, updatePotions, updateSkillCD, updateXP } from '../ui/hud.js';
import { platforms } from '../world/level.js';
import {drawGroundShadow} from '../world/groundShadow.js';
import {stepRun,stepJump,stepGravity,integrateMovement,finishLanding,preparePlatformDrop,stepLedge,detectWallAndLedge,wallBeside,ledgeNear} from '../combat/movementRules.js';

// ── PLAYER ────────────────────────────────────────
import {awardPlayerXP} from '../combat/playerLevelRules.js';
import {PLAYER_BASE_HP,xpFor} from '../combat/storyCharacterRules.js';
export {PLAYER_BASE_HP,xpFor} from '../combat/storyCharacterRules.js';
// Whip strikes need time for the cord to load and settle. Keep the crack
// itself fast, while making both ground swings and the air spin readable.
// XP to go from level L to L+1: grows gently so levels keep pace with the regions (rather than 1.4x per level)

export const player = {
  x: 200, y: GROUND - 40, w: 22, h: 36,
  vx: 0, vy: 0, dir: 1, onGround: false,
  hp: PLAYER_BASE_HP, maxHp: PLAYER_BASE_HP,
  atkCD: 0, dashCD: 0, dashing: false, dashDir: 1, dashT: 0,
  iframes: 0, wraith: false,
  atkBox: null, atkT: 0, combo: 0, comboT: 0,
  animT: 0, level: 1, xp: 0, xpNext: xpFor(1), souls: 0,
  dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,

  takeDmg(d,fromX){
    const hpBefore=this.hp;
    takeDamage(this,d,fromX,{
      scaleIncoming:d=>Math.max(1,Math.round(d*S.foeDmg*sharedDamageMultiplier())),onDodge,guardBlock,soulPhase,creatureGuard,
      damageTaken,guardHit,wardAbsorb,summonGuard:protectOwner,cheatDeath,poise,unstoppable,hasArmor:()=>S.ATK.trait.armor,
      particle:addPart,text:floatTxt,flashFx:flash,updateMP,updateHP,
      impact:(stop,sh)=>{S.hitStop=Math.max(S.hitStop,stop);shake.t=Math.max(shake.t,sh);},showMsg
    });
    if(this.hp<hpBefore)cancelOnlineClash();
  },

  drinkPotion(kind) {
    const r=consumePotion(this,kind,S.curses);
    if(!r.ok){if(r.reason)notif(r.reason);return;}
    if(kind==='hp'){floatTxt(this.x,this.y-44,'+'+r.amount+' HP','#55ff88');addPart(this.x,this.y,'#ff5566',14,3);}
    else {floatTxt(this.x,this.y-44,'+'+r.amount+' MP','#66aaff');addPart(this.x,this.y,'#5588ff',14,3);}
    updateHP();updateMP();updatePotions();
  },

  gainXP(amount) {
    if(S.mode==='practice')return;
    awardPlayerXP(this,amount,()=>{
      // World refreshStats already computes the new HP/MP caps from level.
      if(S.onLevel){S.onLevel();this.hp=Math.min(this.maxHp,this.hp+5);}
      else {this.maxHp+=15;this.maxMp+=6;this.hp=Math.min(this.maxHp,this.hp+20);}
      this.mp=this.maxMp;updateHP();updateMP();levelUpBanner();
    });
    updateXP();
    if (S.onXP) S.onXP();                                         // adventures check level requirements
  },

  // motion + combat state
  atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true,
  crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, clock: 0, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0, chillT: 0, dot: null,
  ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null,

  tickClashVitals(dt){tickDefenseTimers(this,dt);tickResources(this,dt,{ghost:g=>this.ghosts.push(g),updateMP});stepStatus(this,dt,{clearInput:clearTaps,particle:addPart,text:floatTxt,updateHP,visualRandom:Math.random});this.clock+=dt;},

  update(dt) {
    if (this.dead) return;
    let whipFrame=null;
    this.animT++;
    tickDefenseTimers(this,dt);
    tickCombo(this,dt);
    tickResources(this,dt,{ghost:g=>this.ghosts.push(g),updateMP});
    if (this.coyote > 0) this.coyote -= dt;
    if (this.jumpBuf > 0) this.jumpBuf -= dt;
    tickAttackBuffer(this,dt);
    this.clock += dt;
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt / 380);
    if (this.shock) { this.shock.life -= dt; if (this.shock.life <= 0) this.shock = null; }
    for (let i = 0; i < game.skillCD.length; i++) if (game.skillCD[i] > 0) { game.skillCD[i] -= dt; updateSkillCD(i); }
    for (let i = game.timers.length - 1; i >= 0; i--) { const tm = game.timers[i]; tm.t -= dt; if (tm.t <= 0) { game.timers.splice(i, 1); tm.fn(); } }
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (--this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    this.squash *= .78;

    stepStatus(this,dt,{clearInput:clearTaps,particle:addPart,text:floatTxt,updateHP,visualRandom:Math.random});
    const petrified=!!this.stonePose&&!this.stonePose.done;
    if(petrified){this.vx=0;this.atk=null;this.atkBox=null;this.buffer=0;this.queued=0;this.jumpBuf=0;this.guarding=false;this.coyote=0;clearTaps();}
    const charging=glacierLocked(this);if(charging){clearGlacierInputs(this);clearTaps();}
    const ok = !(this.stunT > 0)&&!petrified&&!charging;
    chargeUpdate(dt, !!held.attack, S.ATK.type==='staff' && (!!held.up || !!held.down || this.atk?.def.shot?.kind==='summon'), !ok||!!taps.dash||!!taps.jump);                                    // weapon mastery: hold Attack for techniques
    const left = ok && held.left, right = ok && held.right, down = ok && held.down, jumpHeld = ok && held.jump;
    if (taps.jump) this.jumpBuf = 130;
    // a press during a swing is held until the next hit can chain, so slow weapons don't drop the combo
    if(taps.attack)bufferAttack(this);
    const dashTap = taps.dash, downTap = taps.down, upTap = taps.up, attackTap = taps.attack;
    clearTaps();
    reloadTap({up:!!upTap,attack:!!attackTap,ok});

    if(!stepPlayerMotion(this,dt,{kit:S.kit,moves:S.ATK,abilities:S.abilities,defense:defenseNow(),cdMult:dashCDMult(),haste:formHaste(),platforms,width:WORLD_W,height:MAP_H,ground:GROUND,ok,left,right,down,jumpHeld,dashHeld:held.dash,dashTap,downTap,upTap,particle:addPart,flashFx:flash,ghost:g=>this.ghosts.push(g),visual:emitVisual,visualRandom:Math.random,onPit:d=>{this.takeDmg(d);updateCam(true);},onPlungeLand:()=>this.plungeLand(),attackFrame:()=>{
      whipFrame=stepWeaponAttack(this,dt,{speed:1+gearAttackSpeed()+fireRateBonus()+(S.ATK.trait.mana?(S.kit.stats.castSpeed||0)/100:0),down,ok,attackHeld:held.attack,autoFire,start:()=>this.startAttack(down),fireShot:fireShots,onFinisher,getBlades:()=>this.blades(),particle:addPart,impact:n=>{shake.t=Math.max(shake.t,n);}})||whipFrame;
    }}))return;

    stepCombatBodyPose(this);
    refreshWhip(this,whipFrame,whipWorldPose);
  },

  startAttack(down) {
    const result=beginAttack(this,S.ATK,held,down,canFire);
    if(result==='plunge')addPart(this.x,this.y,'#ffcc66',8,4);
  },

  // elemental enemies leave something behind when they hit you
  afflict(el){afflict(this,el,{text:floatTxt,updateMP});},

  plungeLand() {
    endPlunge(this);
    shake.t = Math.max(shake.t, 12); S.hitStop = Math.max(S.hitStop, 70); flash('#221100', .25);
    this.shock = { x: this.x, y: this.y + 18, life: PLUNGE_VISUAL_MS };
    for (let i = 0; i < 2; i++) { addPart(this.x - 20, this.y + 16, '#8a7a6a', 8, 5); addPart(this.x + 20, this.y + 16, '#ffaa44', 6, 5); }
    resolvePlungeLanding(this,game.enemies,S.kit.stats,game.spellPow,(e,d)=>e.hit(d),(e,d)=>floatTxt(e.wx,e.y-32,'-'+d,'#ff8844'));
  },

  moveAngle(d,t){return moveAngle(d,t);},
  moveExt(d,t){return moveExt(d,t);},
  offAngle() {                              // off-hand dagger, when it is the one striking (or both are)
    const a = this.atk; if (!a || !(a.def.off || a.def.both)) return null;
    return this.moveAngle(a.def, a.t) + (a.def.both ? .35 : 0);
  },
  mainExt() { const a = this.atk; return a && !a.def.off ? this.moveExt(a.def, a.t) : 0; },
  offExt() { const a = this.atk; return a && (a.def.off || a.def.both) ? this.moveExt(a.def, a.t) : 0; },
  blades(){return blades(this,S.kit.gear.weapon.type,reachBonus,{LIFT,HIT_ARM,HIT_FAR_ARM,OFF_DAGGER,SHOULDER,FAR_SHOULDER},whipWorldPose);},

  // a solid wall right against your side (side = 1 right, -1 left), covering most of your body
  wallBeside(side){return wallBeside(this,platforms,side);},
  ledgeNear(){return ledgeNear(this,platforms,S.abilities);},

  swordAngle() {
    if (this.plunging) return 1.57;
    if (S.clash && !S.clash.result) return -.55 + Math.sin(this.animT * .9) * .04;     // blade raised, pressing into the lock
    if (this.hang) return -1.3;                                   // both hands up on the ledge
    const a = this.atk;
    const rp = !a && reloadPose(); if (rp !== null && rp !== false) return rp;            // gun reload animation
    if (a && a.def.shot) return a.def.aim;                        // ranged: point the weapon where the shot goes
    if (a) return a.def.off ? 1.15 : this.moveAngle(a.def, a.t);
    if (this.dashing && !this.sliding) return 2.75;
    if (this.guarding) return -.25;                               // blade held across the body
    if (this.crouching) return .45 + Math.sin(this.animT * .05) * .04;
    if (!this.onGround) return this.vy < 0 ? -1.0 : .4;
    const moving = Math.abs(this.vx) > .8;
    return restAngle(S.kit.gear.weapon.type, moving, moving ? this.runPhase : this.animT * .05);
  },

  draw() {
    // dash / plunge afterimages
    for (const g of this.ghosts) {
      ctx.save(); ctx.globalAlpha = g.life / 12 * .35; ctx.translate(worldToScreen(g.x), g.y); ctx.scale(g.dir, 1);
      ctx.fillStyle = '#4a6acc';
      ctx.beginPath(); ctx.moveTo(-10, -16); ctx.quadraticCurveTo(-20, 4, -14, 20); ctx.lineTo(10, 20); ctx.quadraticCurveTo(14, 4, 10, -16); ctx.closePath(); ctx.fill();
      ctx.fillRect(-6, -26, 12, 12);
      ctx.restore();
    }
    // plunge shockwave
    if (this.shock) {
      drawPlungeShock(ctx,worldToScreen(this.shock.x),this.shock.y,this.shock.life);
    }
    const flicker = this.iframes > 0 && !this.dashing && Math.floor(this.iframes / 80) % 2 === 0 && !this.wraith && !this.stonePose;
    if (flicker) return;
    const sx=worldToScreen(this.x);
    drawGroundShadow(ctx,platforms,this.x,this.y+this.h/2,sx,0,{wraith:this.wraith,skip:pl=>pl===this.dropPlat||this.dropHold});
    pixelSprite(ctx,sx,this.y,HERO_BOX,(c,trail)=>drawHero(c,0,0,this,S.kit,{shadow:false,trail}),{owner:this});
    if (this.guarding) {                                          // a pale ward in front; bright in the parry window
      const sx = worldToScreen(this.x) + this.dir * 16, fresh = this.clock - this.guardStart < 170;
      ctx.save(); ctx.globalAlpha = fresh ? .85 : .45; ctx.strokeStyle = fresh ? '#ffe8a0' : '#c8d8e8'; ctx.lineWidth = fresh ? 3 : 2;
      ctx.beginPath(); ctx.arc(sx - this.dir * 10, this.y - 2, 24, this.dir > 0 ? -1.1 : Math.PI - 1.1 + 0, this.dir > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke(); ctx.restore();
    }
    if (this.stunT > 0) dizzy(worldToScreen(this.x), this.y - 40, this.animT);
  }
};

export function clearTaps() { for (const k in taps) delete taps[k]; }
