// Attributes (MapleStory-style AP): 5 points every level, spent by hand.
import { classCritDmg, forcedCrit, killshot } from './classes.js';
import { masteryCrit } from './mastery.js';
import { formCrit } from './soulforms.js';
import { S } from '../core/state.js';
import { gearCrit, gearDamageMult } from '../loot/effects.js';
import { summonAttributeScale } from './summons.js';

//   STR  physical damage (by weapon scaling) and armor penetration
//   DEX  critical chance, and finesse (dagger) damage
//   INT  soul-ability power and maximum mana
//   LUK  critical damage, soul / potion / gold drops and loot quality (treasure pouches)
//   VIT  maximum health and physical defense
// Every attribute starts at 5; bonuses count the points above that, so a fresh knight plays exactly as before.
// No weapon is locked to a build — each just scales better with some attributes (grades shown in the Armory).

import {createAttributeRules} from './attributeRules.js';
export {ATTRS,BASE_ATTR,AP_PER_LEVEL,ATTR_INFO,SCALING,TOUGH} from './attributeRules.js';

// Solo supplies its existing live state and class/gear/mastery hooks.
export const {scalingText,totalAttr,physMult,armorPen,critChance,critMult,spellBonus,mpBonus,lootMult,treasureChance,hpBonus,bloodMult,defense,poise,armorDef,damageTaken,meleeDamage,summary}=createAttributeRules({get attrs(){return S.attrs;},get kit(){return S.kit;}},{classCritDmg:()=>classCritDmg(),forcedCrit:()=>forcedCrit(),killshot:d=>killshot(d),masteryCrit:()=>masteryCrit(),formCrit:()=>formCrit(),gearCrit:()=>gearCrit(),gearDamageMult:e=>gearDamageMult(e),summonAttributeScale:()=>summonAttributeScale()});
