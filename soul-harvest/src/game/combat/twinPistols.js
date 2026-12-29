// From this weapon mastery level a glock or revolver is carried as a pair. Looks only: shots, damage and ammo stay the same.
export const TWIN_LEVEL = 10;
export const TWIN_TYPES = new Set(['glock', 'revolver']);
export const twinAt = (type, level) => TWIN_TYPES.has(type) && level >= TWIN_LEVEL;
export function twinPistols(kit) {
  const w = kit?.gear?.weapon, m = kit?.stats?.mastery;
  return !!w && TWIN_TYPES.has(w.type) && (w.twin === true || (m?.type === w.type && twinAt(w.type, m.L)));
}
