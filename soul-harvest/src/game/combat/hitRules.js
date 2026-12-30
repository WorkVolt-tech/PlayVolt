import {glacierLocked,clearGlacierInputs} from './glacierChargeRules.js';
// Original player damage, defensive hit order and elemental status state.
// Environment supplies existing class, soul and equipment effects and presentation hooks.
const noop=()=>{};
const no=()=>false;
export function takeDamage(f,d,fromX,{
 scaleIncoming=d=>Math.max(1,Math.round(d)),onDodge=noop,guardBlock=()=>-1,soulPhase=no,creatureGuard=no,
 damageTaken=d=>d,guardHit=d=>d,wardAbsorb=d=>d,summonGuard=(p,d,x)=>d,cheatDeath=no,poise=()=>0,unstoppable=no,hasArmor=no,
 particle=noop,text=noop,flashFx=noop,updateMP=noop,updateHP=noop,impact=noop,showMsg=noop
}={}){

    if (f.dead) return;
    if (fromX !== undefined) d = scaleIncoming(d);   // enemies hit harder in higher-level regions
    if (f.dodgeT > 0) {                                   // dash = dodge: attacks during it (and just after) miss
      if (!f.dodged) {
        f.dodged = true; onDodge(); particle(f.x, f.y, '#9fd4ff', 6, 3);
        if (f.stepT > 0) { f.dashCD = 0; f.mp = Math.min(f.maxMp, f.mp + 5); updateMP(); text(f.x, f.y - 40, 'PERFECT', '#bfffe0'); }   // sidestep
        else text(f.x, f.y - 40, 'DODGE', '#9fd4ff');
      }
      return;
    }
    let blocked=false;
    if (fromX !== undefined && f.guarding) { const g = guardBlock(f, d, fromX); if (g === 0) { updateMP(); return; } if (g > 0) { d = g; blocked=true; fromX = undefined; } }   // Guard
    if (f.wraith || f.iframes > 0 || glacierLocked(f)) return;
    if (soulPhase()) { f.iframes = 500; return; }                        // Wraith-infused marble
    if (creatureGuard(fromX)) { f.iframes = 500; return; }                // Brass Bulwark blocks; Radiant Aegis smites
    if(fromX!==undefined)d=summonGuard(f,d,fromX);
    d = wardAbsorb(guardHit(damageTaken(d)), fromX);                           // armor DEF blocks a flat part, then VIT a percentage; Iron Bastion soaks the rest
    if (d <= 0) { f.iframes = 400; return; }
    if (f.hp - d <= 0 && cheatDeath()) return;                              // Unbreakable
    f.hp = Math.max(0, f.hp - d);
    f.iframes = blocked ? 300 : 800;
    if (fromX !== undefined) {                                  // knocked back, swing interrupted
      f.hang = null; f.climb = null; f.grabCD = 400;
      const s = f.x === fromX ? -f.dir : Math.sign(f.x - fromX), po = poise();
      f.vx = s * 5.5 * (1 - po); f.vy = Math.min(f.vy, -3.5 * (1 - po)); if (po < .5) f.onGround = false;   // poise: knocked back less
      const armored = (f.atk && f.atk.def.id === 'tech') || (unstoppable() && f.atk && !f.atk.def.shot) || (hasArmor() && f.atk && !f.atk.def.shot && f.atk.t < f.atk.def.a1 && d < f.maxHp * .35);   // greatsword: the swing keeps going
      const tank = armored || (po >= .3 && d < f.maxHp * .2);        // with enough poise a light hit doesn't break your swing
      if (!tank) { f.atk = null; f.atkBox = null; f.plunging = false; f.ghoulRakeEpoch=(f.ghoulRakeEpoch||0)+1; } else text(f.x, f.y - 52, 'POISE', '#c8d8e8');
      f.squash = .5 * (1 - po);
      impact(60,6);
    }
    text(f.x, f.y - 38, '-' + d, '#ff4444');
    particle(f.x, f.y, '#cc2222', 8); flashFx('#330000', .45, 5);
    updateHP();
    if (f.hp <= 0) { f.hp = 0; f.dead = true; showMsg('YOU DIED'); }
}
export function afflict(f,el,{text=noop,updateMP=noop}={}){

    if (f.dead) return;
    const tick = Math.max(1, Math.round(f.maxHp * .012));
    if (el === 'ice') { f.chillT = 1500; text(f.x, f.y - 56, 'CHILLED', '#9fe0ff'); }
    else if (el === 'venom') { f.dot = { t: 3000, d: tick, k: 0, col: '#aaff66' }; text(f.x, f.y - 56, 'POISONED', '#aaff66'); }
    else if (el === 'fire') f.dot = { t: 2000, d: tick, k: 0, col: '#ffaa44' };
    else if (el === 'lightning') { f.stunT = Math.max(f.stunT, 250); text(f.x, f.y - 56, 'SHOCKED', '#ffee66'); }
    else if (el === 'void') { const m = Math.min(f.mp, 8); f.mp -= m; updateMP(); if (m) text(f.x, f.y - 56, '-' + m + ' MP', '#c080ff'); }
    else if (el === 'thorn') { f.chillT = Math.max(f.chillT || 0, 700); text(f.x, f.y - 56, 'SNARED', '#9aff7a'); }
}
export function stepStatus(f,dt,{clearInput=noop,particle=noop,text=noop,updateHP=noop,visualRandom=()=>.5}={}){
    if (f.stunT > 0) { f.stunT -= dt; clearInput(); }
    if (f.chillT > 0) { f.chillT -= dt; if (visualRandom() < .2) particle(f.x + (visualRandom() - .5) * 16, f.y, '#cfefff', 1, .6); }
    if (f.dot && (f.dot.t -= dt) > 0) { if ((!f.stonePose||f.stonePose.done) && (f.dot.k += dt) >= 600) { f.dot.k = 0; f.hp = Math.max(1, f.hp - f.dot.d); text(f.x, f.y - 40, '-' + f.dot.d, f.dot.col); updateHP(); } } else f.dot = null;
}
export function tickDefenseTimers(f,dt){
    if (f.dashCD > 0) f.dashCD -= dt;
    if (f.iframes > 0) f.iframes -= dt;
    if (f.dodgeT > 0) f.dodgeT -= dt;
}
export function tickResources(f,dt,{ghost=noop,updateMP=noop}={}){
    if (f.potionCD > 0) f.potionCD -= dt;
    if (f.castT > 0) f.castT -= dt;
    if (f.wraith && f.animT % 4 === 0) ghost({ x: f.x, y: f.y, dir: f.dir, life: 10 });
    if (f.wraithT > 0) { f.wraithT -= dt; f.iframes = Math.max(f.iframes, 50); if (f.wraithT <= 0) f.wraith = false; }
    if (f.mp < f.maxMp) { f.mp = Math.min(f.maxMp, f.mp + dt * .006); updateMP(); }   // 6 MP / second
}
