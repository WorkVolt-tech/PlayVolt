// Data and actions behind the Armory Skills tab.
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
    list: SOULS.map(x => ({ id: x.id, name: x.name, icon: x.icon, col: x.col, desc: x.desc, mp: x.mp, count: soulInv[x.id], rank: rankOf(x.id),
      next: RANK_AT[rankOf(x.id)] || null, from: dropSources(x.id) })),
  };
}
export function setEquip(slot, id) {
  const cur = game.equip.findIndex(x => x && x.id === id);
  if (id && cur >= 0) game.equip[cur] = game.equip[slot];          // swap if it was already equipped
  game.equip[slot] = id ? SOUL[id] : null;
  game.skillCD = [0, 0, 0, 0, 0];
  updateSkillBar(); updateMP();
}
export function dropSources(id) {
  const names = { skeleton: 'Skeletons', bat: 'Bats', ghost: 'Ghosts', blood_knight: 'Blood Knights', necromancer: 'Necromancers', gargoyle: 'Gargoyles' };
  const out = Object.entries(ET).filter(([, t]) => (t.soul && t.soul.id === id) || (t.soul2 && t.soul2.id === id)).map(([k]) => names[k] || k);
  if (id === 'drain') out.push('the Crimson Warden (boss)');
  return out.join(', ') || 'the boss';
}
