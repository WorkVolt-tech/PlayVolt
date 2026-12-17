// Blade-traced hit detection. Instead of a rectangle in front of the attacker, each simulation step

// samples points along the blade as it travels from where it was last step to where it is now
// (angle, hand position and thrust all interpolated), so a hit lands only where the weapon actually passes.
//
// A blade pose: { x, y } = pivot (shoulder) in world space, a = angle in the attacker's facing space
// (0 forward, -π/2 up, π/2 down), ext = forward thrust of the hand in px.
// Shape: { dir, arm, r0, r1, hook } — arm = shoulder→hand, r0..r1 = the cutting part measured from the hand,
// hook = scythe-style blade curving back from the tip (length in px).

const ANG_STEP = .10, RAD_STEP = 4;

export function sweep(prev, cur, shape, out = []) {
  const p = prev || cur;
  if(shape.chain&&cur.points){
    const old=p.points||cur.points,now=cur.points;
    let displacement=0;
    for(let j=0;j<now.length;j+=2)displacement=Math.max(displacement,Math.hypot(now[j]-old[j],now[j+1]-old[j+1]));
    const steps=Math.min(40,Math.max(1,Math.ceil(displacement/3)));
    for(let k=0;k<=steps;k++){
      const f=k/steps;
      for(let j=0;j<now.length;j+=2)out.push(old[j]+(now[j]-old[j])*f,old[j+1]+(now[j+1]-old[j+1])*f);
    }
    return out;
  }
  const da = cur.a - p.a, dm = Math.hypot(cur.x - p.x, cur.y - p.y);
  const n = Math.min(96,Math.max(1, Math.ceil(Math.abs(da) / ANG_STEP), Math.ceil(dm / RAD_STEP),Math.ceil(Math.abs((cur.ext||0)-(p.ext||0))/RAD_STEP)));
  const { dir, arm, r0, r1, hook } = shape, flat = shape.flat || 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = p.a + da * t, ext = (p.ext || 0) + ((cur.ext || 0) - (p.ext || 0)) * t;
    const px = p.x + (cur.x - p.x) * t + dir * ext, py = p.y + (cur.y - p.y) * t;
    const c = Math.cos(a), s = Math.sin(a);
    for (let r = arm + r0; ; r += RAD_STEP) {
      const rr = Math.min(r, arm + r1);
      out.push(px + dir * c * rr, py + s * rr * flat);
      if (rr >= arm + r1) break;
    }
    if (hook) {                                   // curved blade bending back from the tip
      const tx = px + dir * c * (arm + r1), ty = py + s * (arm + r1), b = a - Math.PI / 2, cb = Math.cos(b), sb = Math.sin(b);
      for (let k = 8; k <= hook; k += 8) out.push(tx + dir * (cb * k - c * k * .45), ty + sb * k - s * k * .45);
    }
  }
  return out;
}

// pts is a flat [x0, y0, x1, y1, …] list; rect is centre-based like the rest of the game
export function ptsHitRect(pts, cx, cy, w, h, pad = 3) {
  const x0 = cx - w / 2 - pad, x1 = cx + w / 2 + pad, y0 = cy - h / 2 - pad, y1 = cy + h / 2 + pad;
  for (let i = 0; i < pts.length; i += 2) if (pts[i] >= x0 && pts[i] <= x1 && pts[i + 1] >= y0 && pts[i + 1] <= y1) return true;
  return false;
}
export function ptsNearPoint(pts, x, y, r) {
  const r2 = r * r;
  for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - x, dy = pts[i + 1] - y; if (dx * dx + dy * dy <= r2) return true; }
  return false;
}
// two blades touch (used for the blade lock)
export function ptsMeet(a, b, r = 9) {
  const ba = bbox(a, r), bb = bbox(b, 0);
  if (!ba || !bb || ba.x1 < bb.x0 || bb.x1 < ba.x0 || ba.y1 < bb.y0 || bb.y1 < ba.y0) return false;
  const r2 = r * r;
  for (let i = 0; i < a.length; i += 2) for (let j = 0; j < b.length; j += 2) {
    const dx = a[i] - b[j], dy = a[i + 1] - b[j + 1]; if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}
export function bbox(pts, pad = 0) {
  if (!pts || !pts.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) { const x = pts[i], y = pts[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

// Debug view (?hitbox): the swept points of every live blade.
export function drawPts(ctx, pts, camX, col) {
  ctx.fillStyle = col;
  for (let i = 0; i < pts.length; i += 2) ctx.fillRect(pts[i] - camX - 1, pts[i + 1] - 1, 2, 2);
}
