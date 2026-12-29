// Original defense state, explicit terrain and callbacks. No renderer or singleton dependencies.
const noop=()=>{};
// blink: the farthest point up to `dist` ahead that doesn't end inside a wall
export function blinkTarget(p, platforms, dist) {
  let x = p.x;
  for (let s = 6; s <= dist; s += 6) {
    const nx = p.x + p.dir * s, l = nx - p.w / 2, r = nx + p.w / 2, t = p.y - p.h / 2 + 2, b = p.y + p.h / 2 - 2;
    if (platforms.some(q => q.kind === 'solid' && !q.off && l < q.wx + q.w && r > q.wx && t < q.y + q.h && b > q.y)) break;
    x = nx;
  }
  return x;
}

// guard: a hit from the front while guarding. Returns the damage still taken (0 on a parry), or -1 if not blocked.
export function guardBlock(p, d, fromX, onParry=noop, particle=noop, text=noop) {
  if (!p.guarding || fromX === undefined) return -1;
  const side = fromX === p.x ? p.dir : Math.sign(fromX - p.x);
  if (side !== p.dir) return -1;                                       // hit from behind: the guard doesn't help
  if (p.clock - p.guardStart < 170) {                                  // parry
    onParry(p,fromX);
    p.mp = Math.min(p.maxMp, p.mp + 6);
    text(p.x, p.y - 44, 'PARRY', '#ffe8a0'); particle(p.x + p.dir * 16, p.y - 4, '#ffe8a0', 14, 4);
    p.iframes = 250; p.guardStart = -1e9;
    return 0;
  }
  text(p.x, p.y - 40, 'BLOCK', '#c8d8e8'); particle(p.x + p.dir * 16, p.y - 4, '#c8d8e8', 6, 3);
  p.vx = -p.dir * 2.5;
  return Math.max(1, Math.round(d * .2));
}

// Slide: slower and longer than a dash, hugs the ground, and the weapon stays usable the whole way.
export const SLIDE_MS=420;
export function stepDefense(f,dt,dmove,dashCD,cdMult,ok,dashHeld,dashTap,left,right,platforms,particle=noop,flashFx=noop,ghost=noop,visual=noop){
    // the defense button (combat/defense.js): Dash by default; Guard / Slide / Sidestep / Blink once found
    const cdOf = base => Math.max(base * .4, (base + dashCD) * cdMult);
    f.guarding = dmove === 'guard' && ok && dashHeld && !f.atk && !f.hang && !f.climb && !f.dead;
    if (f.guarding && !f.wasGuarding) { f.guardStart = f.clock; particle(f.x + f.dir * 14, f.y - 4, '#c8d8e8', 4, 2); }
    f.wasGuarding = f.guarding;
    if (f.stepT > 0) f.stepT -= dt;
    if (dashTap && dmove !== 'guard' && f.dashCD <= 0 && !f.plunging && (f.onGround || f.airDash)) {
      const grounded = f.onGround, facing = f.dir, swing = f.atk;
      if (!grounded) f.airDash = false;
      if (left && !right) f.dir = -1; else if (right && !left) f.dir = 1;
      f.atk = null; f.atkBox = null; f.dodged = false; f.cling = 0;
      if (dmove === 'sidestep') {                            // hop back, keep facing
        f.vx = -f.dir * 5.2; f.vy = grounded ? -3.2 : Math.min(f.vy, -2); f.onGround = false; f.wallKick = 170;
        f.stepT = 300; f.dodgeT = 300; f.dashCD = cdOf(380);
        for (let i = 0; i < 3; i++) ghost({ x: f.x + f.dir * i * 6, y: f.y, dir: f.dir, life: 10 - i * 2 });
        particle(f.x, f.y + 14, '#bfffe0', 6, 2);visual('sidestep',f.x,f.y,'#bfffe0',1,1,-f.dir);
      } else if (dmove === 'blink') {                        // teleport ahead through enemies
        const tx = blinkTarget(f,platforms,130);
        for (let i = 0; i < 5; i++) ghost({ x: f.x + (tx - f.x) * i / 5, y: f.y, dir: f.dir, life: 14 - i });
        particle(f.x, f.y, '#d8b8ff', 12, 3);visual('blink',f.x,f.y,'#d8b8ff',1,1,f.dir); f.x = tx; particle(f.x, f.y, '#d8b8ff', 14, 4);visual('blink',f.x,f.y,'#d8b8ff',1,1,f.dir);
        f.vx = f.dir * 2; f.vy = Math.min(f.vy, 0); f.dodgeT = 260; f.dashCD = cdOf(950); flashFx('#1a0a2a', .14);
      } else if (dmove === 'slide' && grounded) {           // long, low, untouchable
        if (f.dir === facing) f.atk = swing;                 // sliding out of a swing keeps the swing going
        f.dashing = true; f.sliding = true; f.dashDir = f.dir; f.dashT = SLIDE_MS; f.dashCD = Math.max(SLIDE_MS + 150, cdOf(900));   // never back to back
        f.dodgeT = SLIDE_MS; f.squash = .4; f.crouching = true;
        particle(f.x, f.y + 16, '#8a7a6a', 10, 3);visual('slide',f.x,f.y+16,'#8a7a6a',1,1,f.dir);
      } else {                                               // dash (and Slide in the air: a short air dash)
        const short = dmove === 'slide';
        f.dashing = true; f.sliding = false; f.dashDir = f.dir; f.dashT = short ? 110 : 150; f.dashCD = cdOf(short ? 700 : 600);
        f.dodgeT = short ? 220 : 300;                     // whole dash + a short grace after it
        particle(f.x, f.y + 14, '#556688', 8, 3);visual('dash',f.x-f.dir*8,f.y,'#a8c5ff',1,1,f.dir); flashFx('#001122', .12);
      }
    }

}
export function stepDash(f,dt,particle=noop,ghost=noop){

      f.dashT -= dt;
      if (f.sliding) {                                   // slide: hugs the ground, eases out
        if (!f.onGround) { f.dashing = false; f.sliding = false; return; }      // off a ledge or a leaping strike: fall / rise with the speed it has
        f.vx = f.dashDir * (3.7 + 4.3 * Math.max(0, f.dashT) / SLIDE_MS); f.squash = Math.max(f.squash, .3); f.crouching = true;
        if (f.animT % 2 === 0) particle(f.x + f.dashDir * 14, f.y + 18, f.animT % 6 === 0 ? '#ffd9a0' : '#8a7a6a', 1, 2);
      } else f.vx = f.dashDir * (6 + 7 * Math.max(0, f.dashT) / 150), f.vy = 0;
      if (!f.sliding && f.animT % 2 === 0) ghost({ x: f.x, y: f.y, dir: f.dir, life: 12 });
      if (f.dashT <= 0) { f.dashing = false; f.sliding = false; f.vx = f.dashDir * 3.6; }
}

export function staggerParriedEnemy(p,fromX,targets){
    let best = null, bd = 140;
    for (const e of targets) { if (e.dead) continue; const dd = Math.abs(e.wx - fromX) + Math.abs(e.y - p.y) * .5; if (dd < bd) { bd = dd; best = e; } }
    if (best && !best.isBoss) { best.stun = Math.max(best.stun || 0, 900); best.atk = null; best.state = 'chase'; best.cool = Math.max(best.cool || 0, 900); best.vx = p.dir * 4; }
    else if (best) { best.stun = Math.max(best.stun || 0, 350); }
}
