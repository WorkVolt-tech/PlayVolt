// Data and actions behind the Armory Skills tab.
import { classSkills } from '../combat/classes.js';
import { RANK_AT, rankOf } from '../combat/skills.js';
import { SOUL, SOULS } from '../combat/souls.js';
import { soulInv } from '../core/state.js';
import { ET } from '../entities/enemyTypes.js';
import { game } from '../game.js';
import { updateMP, updateSkillBar } from './hud.js';

// Skills panel in the Armory
export function getSkills() {
  return {
    equip: game.equip.map(x => (x ? x.id : null)),
    list: [...classSkills().map(x => ({ id: x.id, cls: true, name: x.name, icon: x.icon, col: x.col, desc: x.desc, mp: x.mp, cd: x.cd, count: 1, rank: x.rank, next: null, from: '' })),
      ...SOULS.map(x => ({ id: x.id, name: x.name, icon: x.icon, col: x.col, desc: x.desc, mp: x.mp, cd: x.cd, count: soulInv[x.id], rank: rankOf(x.id),
        next: RANK_AT[rankOf(x.id)] || null, from: dropSources(x.id) }))],
  };
}
export function setEquip(slot, id) {
  if (game.equip[slot] && game.equip[slot].id === id) return;
  const cur = game.equip.findIndex(x => x && x.id === id);
  if (id && cur >= 0) {                                              // already in the other slot: the two swap, cooldowns too
    game.equip[cur] = game.equip[slot]; [game.skillCD[cur], game.skillCD[slot]] = [game.skillCD[slot], game.skillCD[cur]];
  } else game.skillCD[slot] = Math.max(game.skillCD[slot], 500);    // swapping mid-fight: a short ready-up, so it can't reset cooldowns
  game.equip[slot] = id ? (SOUL[id] || (id.startsWith('c_') ? classSkills().find(x => x.id === id) : null) || null) : null;
  updateSkillBar(); updateMP();
}
// Mouse wheel on a slot: step to the next / previous owned skill (skipping the one in the other slot).
export function cycleEquip(slot, dir) {
  const owned = [...classSkills(), ...SOULS.filter(x => soulInv[x.id] > 0)].filter(x => !(game.equip[1 - slot] && game.equip[1 - slot].id === x.id));
  if (!owned.length) return;
  const i = owned.findIndex(x => game.equip[slot] && x.id === game.equip[slot].id);
  setEquip(slot, owned[(i + dir + owned.length) % owned.length].id);
}
export function dropSources(id) {
  const names = { skeleton: 'Skeletons', bat: 'Bats', ghost: 'Ghosts', blood_knight: 'Blood Knights', necromancer: 'Necromancers', gargoyle: 'Gargoyles' };
  const out = Object.entries(ET).filter(([, t]) => (t.soul && t.soul.id === id) || (t.soul2 && t.soul2.id === id)).map(([k]) => names[k] || k);
  if (id === 'drain') out.push('the Crimson Warden (boss)');
  return out.join(', ') || 'the boss';
}
