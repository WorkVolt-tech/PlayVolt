// Browser adapter for shared weapon arts.
import {ARTS,createWeaponArtRules} from './weaponArtRules.js';
export {ARTS};
import { ammoHit } from './ranged.js';
import { addFx, missile } from './skills.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { FAMILY } from '../loot/items.js';
import { classSoul } from '../loot/soulweapon.js';

//
// A class skill decides WHAT happens to the foes it reaches (Sundering Slam stuns, Blood Rend heals and bleeds,
// Venom Fan poisons, Glacial Prison freezes…). The weapon decides HOW the skill reaches them: Blood Rend is a
// sweeping cut with a sword, a long piercing thrust with a spear, a boomerang throw with an axe, a hail of arrows
// with a bow and a burst of rounds with a rifle. Each weapon has two arts:
//   strike — the skill aimed ahead of you (Rend, Fan, Comet, Shade Dash's finishing blow, Deadeye's marking shot, Spirits' volleys)
//   area   — the skill all around you (Slam, Glacial Prison, Iron Bastion's shove)
//
// Every art spends about the same damage budget on a single foe (arts that hit many foes hit each a little less),
// so no weapon is simply the best for a skill — it changes the shape, range and feel. Everything else still
// applies: attributes, tree ranks, the class's weapon-family bonus, crits, armor, Killshot, Sanguine Tide, skill
// life steal (all via skillHit), the weapon's radius / pierce / stagger affixes, loaded special ammo on firearms,
// the weapon's infused soul (once per cast), and kills count towards that weapon's mastery.


export const weaponType = () => (S.ATK && S.ATK.type) || (S.kit && S.kit.gear && S.kit.gear.weapon && S.kit.gear.weapon.type) || 'sword';
export const artName = mode => (ARTS[weaponType()] || ARTS.sword)[mode];
export const artReach = () => (ARTS[weaponType()] || ARTS.sword).reach;
// the knight's cast pose for a class skill, by weapon kind (melee hacks, ranged points, magic palms)
export function artPose(mode) {
  const f = FAMILY[weaponType()];
  if (f === 'magic') return 'fire';
  if (f === 'firearm' || weaponType() === 'bow' || weaponType() === 'crossbow') return 'lightning';
  return mode === 'area' ? 'ice' : 'bone';
}

function rules(){return createWeaponArtRules({player,weaponType,family:t=>FAMILY[t],ks:()=>S.kit?.stats||{},targets:()=>game.enemies,schedule:(ms,fn)=>game.later(ms,fn),addFx,missile,knock,ammoHit,classSoul,ctx,shake,addPart,floatTxt,worldToScreen,glow});}
export function hasTarget(mode,R){return rules().hasTarget(mode,R);}
export function art(o,run){return rules().art(o,run);}
export const artLine = (mode, t = weaponType()) => { const a = ARTS[t] || ARTS.sword; return `${a[mode]} — ${mode === 'area' ? a.aDesc : a.sDesc}`; };
export const WEAPON_LABEL = { sword: 'Sword', greatsword: 'Greatsword', scythe: 'Scythe', daggers: 'Daggers', spear: 'Spear', axe: 'Axe', gauntlets: 'Gauntlets', whip: 'Whip', bow: 'Bow', crossbow: 'Crossbow', glock: 'Glock', revolver: 'Revolver', machinegun: 'Machine gun', rifle: 'Assault rifle', bazooka: 'Bazooka', staff: 'Staff', wand: 'Wand' };
void glow;
