const GUN_TYPES = new Set(['glock', 'revolver', 'machinegun', 'rifle', 'bazooka']);
// An element tints the weapon's own metal instead of repainting it, so steel still reads as steel and a gun as a gun.
export function elementBlade(base, col, type) {
  if (!/^#[0-9a-f]{6}$/i.test(base || '') || !/^#[0-9a-f]{6}$/i.test(col || '')) return base || col;
  const k = GUN_TYPES.has(type) ? .14 : .5, a = parseInt(base.slice(1), 16), b = parseInt(col.slice(1), 16), m = s => Math.round((a >> s & 255) * (1 - k) + (b >> s & 255) * k);
  return '#' + (1 << 24 | m(16) << 16 | m(8) << 8 | m(0)).toString(16).slice(1);
}
