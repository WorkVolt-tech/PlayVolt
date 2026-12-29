// From this weapon mastery level a glock or revolver is carried as a pair: every shot leaves both guns
// (two full bullets, two rounds) and the pair carries two magazines.
export const TWIN_LEVEL = 10;
export const TWIN_TYPES = new Set(['glock', 'revolver']);
// where the second gun sits from the first, along and across the aim; shared by the drawing and its bullets
export const TWIN_OFFSET = [6, -8];
export const twinStats = (type, stats) => stats?.mastery?.type === type && twinAt(type, stats.mastery.L);
export const twinAt = (type, level) => TWIN_TYPES.has(type) && level >= TWIN_LEVEL;
export function twinPistols(kit) {
  const w = kit?.gear?.weapon, m = kit?.stats?.mastery;
  return !!w && TWIN_TYPES.has(w.type) && (w.twin === true || (m?.type === w.type && twinAt(w.type, m.L)));
}
