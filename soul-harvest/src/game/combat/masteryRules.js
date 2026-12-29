// Original mastery catalogue and per-fighter progression/combat state.
// Online callers supply server-approved mastery levels and explicit fighter/arena adapters.
import {TWIN_LEVEL,TWIN_TYPES} from './twinPistols.js';
import {createMomentum,registerRound,stepMomentum,clearMomentum} from './momentum.js';
export const MAX_MASTERY = 30;
export const mxpFor = L => Math.round(6 * Math.pow(L, 1.55));            // XP from level L to L+1
export const TIERS = [1, 5, 10, 15, 20, 25, 30];
const FAM = { sword: 'melee', greatsword: 'melee', scythe: 'melee', daggers: 'melee', spear: 'melee', axe: 'melee', gauntlets: 'melee', whip: 'melee',
  bow: 'bow', crossbow: 'bow', glock: 'gun', revolver: 'gun', machinegun: 'gun', rifle: 'gun', bazooka: 'gun', staff: 'magic', wand: 'magic' };
const L5 = { melee: ['Quick Hands', '+8% attack speed'], gun: ['Quick Reload', '+25% reload speed'], bow: ['Steady Draw', '+1 projectile pierce'], magic: ['Focused Mind', '−15% mana cost'] };

// name · basic · technique (15) · special (20) · ultimate (30)
export const MASTERY = {
  sword: { name: 'Sword', basic: 'Three-hit combo', t: ['Rising Slash', 'An upward slash that launches foes and hops you up'], s: ['Riposte', 'After a dodge, your next sword hit is a guaranteed crit'], u: ['Crimson Requiem', 'A storm of slashes all around you, then a crescent wave'] },
  greatsword: { name: 'Greatsword', basic: 'Heavy sweeps', t: ['Earthsplitter', 'An overhead slam that sends shockwaves both ways'], s: ['Juggernaut', 'No hit can interrupt your swings; +25% stagger'], u: ["Titan's Fall", 'A colossal slam with shockwaves three times as far'] },
  axe: { name: 'Axe', basic: 'Armor-biting chops', t: ['Whirlwind', 'Spin twice, hitting everything around you'], s: ['Rend', 'Axe hits make foes bleed'], u: ["Executioner's Arc", 'An enormous cleave; double damage to foes below half health'] },
  scythe: { name: 'Scythe', basic: 'Reaping combo', t: ["Reaper's Pull", 'A wide sweep that drags nearby foes to you'], s: ['Harvest', 'Kills with the scythe heal 3% of your max HP'], u: ["Death's Crescent", 'Two full spins with a giant blade'] },
  daggers: { name: 'Dual daggers', basic: 'Four-hit flurry', t: ['Shadow Rush', 'Dash through foes, cutting each one'], s: ['Assassin', 'Backstabs deal another +50%'], u: ['Thousand Cuts', 'Blink between up to 6 foes, striking each'] },
  spear: { name: 'Spear', basic: 'Long thrusts', t: ['Piercing Lunge', 'A charging thrust that passes through foes'], s: ['Long Reach', 'Thrusts reach 25% further'], u: ['Skewer Storm', 'Eight spears rain down ahead of you'] },
  gauntlets: { name: 'Gauntlets', basic: 'Five-punch combo', t: ['Dragon Uppercut', 'A rising uppercut that launches everything near you'], s: ['Combo Breaker', 'Every 10th punch releases a shockwave'], u: ['Hundred Fists', 'A blur of punches ending in a launcher'] },
  whip: { name: 'Whip', basic: 'Stunning lashes', t: ['Lash Spin', 'Five fast full rotations, repeatedly striking and stunning foes in reach'], s: ['Binding', 'Whip stuns last 50% longer'], u: ["Serpent's Coil", 'Lash up to 6 foes, drag them in and stun them'] },
  bow: { name: 'Bow', basic: 'Arrows and volleys', t: ['Charged Shot', 'An arrow that pierces everything for triple damage'], s: ['Split Arrows', 'Arrows split into two on hit'], u: ['Arrow Rain', 'A dozen arrows rain on the area ahead'] },
  crossbow: { name: 'Crossbow', basic: 'Piercing bolts', t: ['Bolt Volley', 'Three bolts at once'], s: ['Explosive Bolts', 'Bolts burst on impact'], u: ['Siege Bolt', 'A huge bolt that pierces everything and explodes'] },
  glock: { name: 'Glock', basic: 'Fast shooting', t: ['Double Tap', 'Two quick shots that always crit'], s: ['Hollow Point', 'Every 6th shot is a critical hit'], u: ['Bullet Ballet', 'Spin and fire 12 shots all around you'] },
  revolver: { name: 'Revolver', basic: 'Basic shooting', t: ['Fan the Hammer', 'Empty the cylinder in rapid fire'], s: ['Spectral Bullet', 'Every 3rd shot is spectral: through walls, plus soul damage'], u: ["Dead Man's Hand", 'Six automatic critical shots at the nearest foes'] },
  machinegun: { name: 'Machine gun', basic: 'Sustained fire', t: ['Overdrive', 'After 1.5 s of firing, +50% fire rate'], s: ['Belt-Fed', '+50% magazine capacity'], u: ['Lead Storm', 'Keep firing 3 s: 4 s of double damage without reloading'] },
  rifle: { name: 'Assault rifle', basic: 'Three-round bursts', t: ['Marksman Shot', 'One aimed shot: triple damage, pierces 5'], s: ['Steady Aim', 'The last round of each burst always crits'], u: ['Killzone', 'Five marksman shots, each at a different foe'] },
  bazooka: { name: 'Bazooka', basic: 'Rockets', t: ['Cluster Rocket', 'The rocket bursts into three bomblets'], s: ['Napalm', 'Explosions leave burning ground'], u: ['Doomsday', 'Five rockets fall from the sky ahead'] },
  staff: { name: 'Staff', basic: 'Soul bolts & soldiers', t: ['Soul Rally', 'Recall soldiers and strengthen their attacks for 4.5 seconds'], s: ['Soul Command', 'Staff mastery strengthens soldier damage'], u: ['Soul Legion', 'Recall and empower the army for 9 seconds'] },
  wand: { name: 'Wand', basic: 'Seeking sparks', t: ['Spark Storm', 'Six homing sparks at once'], s: ['Chain Spark', 'Sparks leap to a second foe'], u: ['Arcane Torrent', 'Two seconds of pouring sparks'] },
};

export function levelOfXP(xp=0) {
  let L = 1, need = mxpFor(1);
  while (L < MAX_MASTERY && xp >= need) { xp -= need; L++; need = mxpFor(L); }
  return { L, into: xp, need: L < MAX_MASTERY ? need : 0 };
}
export function unlocks(type) {
  const m = MASTERY[type], f = L5[FAM[type]];
  const twin=TWIN_TYPES.has(type);
  return [[1, m.basic, ''], [5, f[0], f[1]], [TWIN_LEVEL, twin?'Twin '+(type==='glock'?'Glocks':'Revolvers'):'Honed', '+15% critical damage'+(twin?' · a second gun: two bullets per shot and a double magazine':'')], [15, m.t[0], m.t[1] + (type==='machinegun'?' (sustained live fire)':' (hold Attack, release)')], [20, m.s[0], m.s[1]],
    [25, 'Mastery', '+10% damage, +10% stagger, +5% crit chance'], [30, m.u[0], m.u[1] + (type==='machinegun'?' (sustained live fire · 20 s cooldown)':' (hold Attack longer, release · 20 s cooldown)')]];
}
export function applyMasteryLevel(kit,L) {
  const st = kit.stats, t = kit.gear.weapon.type; if (!MASTERY[t]) return kit;
  st.mastery = { type: t, L };
  st.dmgPct = (st.dmgPct || 0) + (L - 1);
  if (L >= 5) { const f = FAM[t]; if (f === 'melee') st.as = (st.as || 0) + 8; else if (f === 'gun') st.reload = (st.reload || 0) + 25; else if (f === 'bow') st.pierce = (st.pierce || 0) + 1; else st.manaCost = (st.manaCost || 0) + 15; }
  if (L >= 10) st.critDmg = (st.critDmg || 0) + 15;
  if (L >= 20) { if (t === 'greatsword') st.stagger = (st.stagger || 0) + 25; if (t === 'machinegun') st.mag = (st.mag || 0) + 50; }
  if (L >= 25) { st.dmgPct += 10; st.stagger = (st.stagger || 0) + 10; st.crit = (st.crit || 0) + 5; }
  return kit;
}


export const TECH_HOLD=450,ULT_HOLD=1250;
export function createMasteryState(){return { staffCommandHold: false, hold: 0, techCD: 0, ultCD: 0, riposte: 0, punches: 0, shots: 0, storm: 0, overdrive: false };}
export function createMasteryRules({fx=createMasteryState(),momentum=createMomentum(),type=()=>null,lvl=()=>1,fighter=()=>({}),magazine=()=>({}),announce=()=>{},message=()=>{},technique=()=>{},ultimate=()=>{},wave=()=>{},bloodMult=()=>1,updateHP=()=>{},setStatus=(e,k,s)=>{e[k]=s;}}={}){
function recordMachineRound(){if(type()==='machinegun')registerRound(momentum);}
function chargeUpdate(dt,held,staffCommand=false,blocked=false) {
  if (fx.techCD > 0) fx.techCD -= dt;
  if (fx.ultCD > 0 && (fx.ultCD -= dt) <= 0 && lvl(type()) >= 30) message('ULTIMATE READY','#ffd27a');
  if (fx.riposte > 0) fx.riposte -= dt;
  if(type()!=='machinegun')momentum.cooldown=Math.max(0,momentum.cooldown-dt);
  const t = type(); if (!t || fighter().dead) { cancelCharge(); return; }
  if(fx.chargeType!==t){cancelCharge();fx.chargeType=t;}
  if(blocked||fighter().dashing||fighter().plunging){cancelCharge();fx.chargeType=t;return;}
  if((fighter().hang||fighter().climb)&&t!=='machinegun'){if(!held)cancelCharge();return;}   // on a ledge the charge waits; letting go drops it
  if(t==='staff'){
    if(held&&staffCommand)fx.staffCommandHold=true;
    if(fx.staffCommandHold){fx.hold=0;if(!held)fx.staffCommandHold=false;return;}
  }else fx.staffCommandHold=false;
  const L = lvl(t);
  if (t === 'machinegun') {                                         // the machine gun charges by firing
    const was=momentum.overdrive;
    const activated=stepMomentum(momentum,dt,{level:L,held,reloading:magazine().type===t&&magazine().reloadT>0,reloadGrace:magazine().reloadT>0?Math.max(0,650-((magazine().reloadMax||0)-magazine().reloadT)):0});
    fx.hold=momentum.charge;fx.overdrive=momentum.overdrive;fx.storm=momentum.storm;
    if(!was&&fx.overdrive)announce(MASTERY.machinegun.t[0]);
    if(activated){magazine().reloadT=0;magazine().idleT=0;announce(MASTERY.machinegun.u[0]);}

    return;
  }
  if (held) { fx.hold += dt; return; }
  const h = fx.hold; fx.hold = 0;
  if (h >= ULT_HOLD && L >= 30 && fx.ultCD <= 0) { fx.ultCD = 20000; announce(MASTERY[t].u[0]); ultimate(t); }
  else if (h >= TECH_HOLD && L >= 15 && fx.techCD <= 0) { fx.techCD = 2500; announce(MASTERY[t].t[0]); technique(t); }
  else if(h>=TECH_HOLD&&L>=15)message('TECHNIQUE COOLING DOWN','#c89a90');
}

const mHas = t => type() === t && lvl(t)>=20;
function onMasteryDodge() { if (mHas('sword')) fx.riposte = 1500; }
function masteryCrit() { if (fx.riposte > 0 && type() === 'sword') { fx.riposte = 0; return true; } return false; }
const backstabBonus = () => (mHas('daggers') ? 1.5 : 1);
const stunBonus = () => (mHas('whip') ? 1.5 : 1);
const reachBonus = () => (mHas('spear') ? 1.25 : 1);
const unstoppable = () => mHas('greatsword');
function onMasteryHit(e, dmg) {                         // weapon hit landed
  const t = type(); e.lastWeapon = t;
  if (mHas('axe') && !e.dead) setStatus(e,'bleed',{ left: Math.round(dmg * .4 * bloodMult()), t: 3000, k: 0 });
  if (mHas('gauntlets') && ++fx.punches % 10 === 0) { wave(1, 150, dmg * 1.2, '#ffd27a'); wave(-1, 150, dmg * 1.2, '#ffd27a'); }
}
function onMasteryKill(e) { if (e && e.lastWeapon === 'scythe' && mHas('scythe')) { const h = Math.round(fighter().maxHp * .03); fighter().hp = Math.min(fighter().maxHp, fighter().hp + h); updateHP(); } }
// per-shot marks for ranged specials
function shotMarks(d) {
  const t = type(), out = {};
  if (mHas('glock') && ++fx.shots % 6 === 0) out.crit = true;
  if (mHas('revolver') && ++fx.shots % 3 === 0) out.spectral = true;
  if (mHas('rifle') && d.fires && fighter().atk && fighter().atk.fired === d.fires.length) out.crit = true;
  if (mHas('bow')) out.split = true;
  if (mHas('crossbow')) out.burst = true;
  if (mHas('bazooka')) out.napalm = true;
  // Staff mastery now empowers soul soldiers, not orb fields.
  if (mHas('wand')) out.chain = true;
  if (t === 'machinegun' && fx.storm > 0) { out.dmgMul = 2; out.free = true; }
  return out;
}
const fireRateBonus = () => (type() === 'machinegun' && (fx.overdrive || fx.storm > 0) ? .5 : 0);
function cancelCharge(){fx.hold=0;fx.staffCommandHold=false;fx.overdrive=false;fx.storm=0;clearMomentum(momentum);}
function resetMasteryFx() { cancelCharge(); fx.storm = 0; fx.overdrive = false; }

return {fx,momentum,recordMachineRound,chargeUpdate,onMasteryDodge,masteryCrit,backstabBonus,stunBonus,reachBonus,unstoppable,onMasteryHit,onMasteryKill,shotMarks,fireRateBonus,cancelCharge,resetMasteryFx};
}
