// Shared terrain collision; original story formulas with explicit geometry.
// Landing on top of any piece. `skip` lets the knight drop through the one-way ledge under his feet.
export function resolveGroundCollision(platforms, wx, y, w, h, vy, skip = null) {
  let newY = y, newVY = vy, onGround = false;
  for (const p of platforms) {
    if (p.off || (skip && p.kind === 'plat' && skip(p))) continue;   // off: a phase platform that has faded out
    const el = wx - w / 2, er = wx + w / 2, eb = y + h / 2;
    if (er > p.wx && el < p.wx + p.w && vy >= 0 && eb >= p.y && eb - vy <= p.y + 4) {
      newY = p.y - h / 2; newVY = 0; onGround = true; break;
    }
  }
  return { y: newY, vy: newVY, onGround };
}
// Solid pieces also block from the sides and from below. o has {x or wx, y, w, h, vx, vy}; returns which sides hit.
// Anything found overlapping a solid is pushed out the shortest way (up, down, left or right) — so a bat that dips
// into the floor pops back up instead of being shoved sideways to the far end of the floor.
export function pushOutSolids(platforms, o, xKey = 'x', passesSpirit = false) {
  const hit = { wall: 0, ceil: false, floor: false };
  for (const p of platforms) {
    if (p.kind !== 'solid' || (p.spirit && passesSpirit)) continue;   // Wraith Form passes spirit barriers
    const x = o[xKey], l = x - o.w / 2, r = x + o.w / 2, t = o.y - o.h / 2, b = o.y + o.h / 2;
    if (r <= p.wx || l >= p.wx + p.w || b <= p.y + 1 || t >= p.y + p.h) continue;
    const up = b - p.y, down = p.y + p.h - t, left = r - p.wx, right = p.wx + p.w - l;
    const m = Math.min(up, down, left, right);
    if (m === up) { o.y = p.y - o.h / 2; if (o.vy > 0) o.vy = 0; hit.floor = true; }
    else if (m === down) { o.y = p.y + p.h + o.h / 2; if (o.vy < 0) o.vy = 0; hit.ceil = true; }
    else if (m === left) { o[xKey] = p.wx - o.w / 2; hit.wall = 1; if (o.vx > 0) o.vx = 0; }
    else { o[xKey] = p.wx + p.w + o.w / 2; hit.wall = -1; if (o.vx < 0) o.vx = 0; }
  }
  return hit;
}
// Is there something to stand on at x, at foot height footY? (ledge check for walking enemies)
export function groundAt(platforms, x, footY) {
  return platforms.some(p => !p.off && x >= p.wx && x <= p.wx + p.w && Math.abs(footY - p.y) < 4);
}
// The surface you'd land on falling straight down at x from height y (the map floor if nothing else).
export function surfaceAt(platforms, ground, x, y) {
  let best = y > ground + 2 ? Infinity : ground;   // stairwells reach below the room's main floor
  for (const p of platforms) if (!p.off && x >= p.wx && x <= p.wx + p.w && p.y >= y - 2 && p.y < best) best = p.y;
  return best === Infinity ? ground : best;
}
// Is there solid footing under (x, y)? Used to keep the knight's last safe spot for pit falls.
export function solidUnder(platforms, x, footY) {
  return platforms.some(p => !p.off && !p.phase && !p.pad && !p.mover && x > p.wx + 4 && x < p.wx + p.w - 4 && Math.abs(footY - p.y) < 2);
}

