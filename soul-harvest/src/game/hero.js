// Soul Harvest — the hooded knight as a paper puppet, drawn from his look + equipment.
// Local space: facing right (+x forward, +y down), body center at (0,0), feet at y = 19.
//
// Paper puppet / cutout style: every body part is a separate flat cutout (head, torso, upper arm, forearm,
// hand, thigh, shin, foot, weapon, cape, hood) joined with brass split pins. Each part casts a drop shadow
// onto the layer behind it, shows a pale cut edge and carries paper grain. Motion is pose-to-pose: poses are
// held for a few frames (limited animation) with exaggerated keys — anticipation, impact, follow-through.

export const SHOULDER = { x: 2, y: -8 }, ARM = 9;
export const FAR_SHOULDER = { x: -3.5, y: -11 }, FAR_ARM = 8.6, OFF_DAGGER = 17;   // off hand (second dagger)
export const LIFT = 6;
export const HIP_Y = 8;            // upper-body pivot (pelvis) in upper-body space
const HEAD_S = .8;   // upper body sits higher (longer legs); head scaled to adult proportions

// ── paper layering ────────────────────────────────
// layer(ctx, fn) draws a part four times: shadow (offset, dark), cut edge (offset up-left, pale), the part,
// then a grain pass. The extra passes reuse the part's own drawing code through a context proxy that swaps
// every fill/stroke colour, so all gear art gets the paper treatment without being written twice.
const PAPER = { shadow: 'rgba(8,2,10,.5)', edge: 'rgba(255,238,210,.55)', sx: .9, sy: 1.3, ex: -.4, ey: -.45, grain: .2 };
const proxyCache = new WeakMap();
function grainPattern(ctx) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 48;
  const g = cv.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {                 // mottled pulp + a few fibres
    g.fillStyle = rnd() < .3 ? 'rgba(0,0,0,.3)' : 'rgba(255,245,225,.55)';
    g.fillRect(rnd() * 48, rnd() * 48, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
  }
  g.strokeStyle = 'rgba(255,245,225,.5)'; g.lineWidth = .5;
  for (let i = 0; i < 14; i++) { const x = rnd() * 48, y = rnd() * 48, a = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke(); }
  return ctx.createPattern(cv, 'repeat');
}
function makeProxy(ctx, paint) {
  const fns = {};
  return new Proxy(ctx, {
    get(t, k) { const v = t[k]; return typeof v === 'function' ? (fns[k] || (fns[k] = v.bind(t))) : v; },
    set(t, k, v) { if (k === 'fillStyle' || k === 'strokeStyle') t[k] = paint; else t[k] = v; return true; },
  });
}
function proxies(ctx) {
  let p = proxyCache.get(ctx);
  if (!p) { p = { shadow: makeProxy(ctx, PAPER.shadow), edge: makeProxy(ctx, PAPER.edge), grain: makeProxy(ctx, grainPattern(ctx)) }; proxyCache.set(ctx, p); }
  return p;
}
let PAPER_ON = true;
function layer(ctx, fn) {
  if (!PAPER_ON) { fn(ctx); return; }
  const P = proxies(ctx);
  ctx.save(); ctx.translate(PAPER.sx, PAPER.sy); fn(P.shadow); ctx.restore();
  ctx.save(); ctx.translate(PAPER.ex, PAPER.ey); fn(P.edge); ctx.restore();
  fn(ctx);
  ctx.save(); ctx.globalAlpha *= PAPER.grain; fn(P.grain); ctx.restore();
}
// brass split pin holding two cutouts together
function pin(ctx, x, y, r = .85) {
  ctx.fillStyle = '#5a4416'; ctx.beginPath(); ctx.arc(x + .25, y + .3, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b25a'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff0b8'; ctx.fillRect(x - r * .45, y - r * .5, r * .5, r * .4);
}
// a rigid tapered cutout from a to b with clipped (scissor-cut) ends
function seg(ctx, a, b, w0, w1, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const h0 = w0 / 2, h1 = w1 / 2;
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(a[0] - ux * h0 * .7, a[1] - uy * h0 * .7);
  ctx.lineTo(a[0] + nx * h0 - ux * h0 * .25, a[1] + ny * h0 - uy * h0 * .25);
  ctx.lineTo(b[0] + nx * h1 + ux * h1 * .25, b[1] + ny * h1 + uy * h1 * .25);
  ctx.lineTo(b[0] + ux * h1 * .7, b[1] + uy * h1 * .7);
  ctx.lineTo(b[0] - nx * h1 + ux * h1 * .25, b[1] - ny * h1 + uy * h1 * .25);
  ctx.lineTo(a[0] - nx * h0 - ux * h0 * .25, a[1] - ny * h0 - uy * h0 * .25);
  ctx.closePath(); ctx.fill();
}

// Upper-body tilt through an attack: lean back in anticipation, snap forward into the impact, hold, settle.
// Shared with the hit tracer (entities/player.js) so the blade's cutting path matches what is drawn.
export function attackTilt(d, t) {
  if (!d || d.id === 'plunge') return 0;
  const spin = Math.abs(d.to - d.from) > 4;
  const impact = d.thrust ? .26 : spin ? .06 : d.to > d.from ? .2 : -.1;
  const back = -impact * .7;
  if (t < d.a0) { const k = t / d.a0; return back * (1 - (1 - k) * (1 - k)); }
  if (t <= d.a1) { const k = Math.min(1, (t - d.a0) / Math.max(1, (d.a1 - d.a0) * .5)); return back + (impact - back) * k; }
  const hold = t - d.a1;
  if (hold < 70) return impact;                                  // impact frame held
  return impact * Math.max(0, 1 - (hold - 70) / Math.max(60, d.dur - d.a1 - 70));
}
// rotate an upper-body point (x, y) about the pelvis by tilt
export function tiltPoint(x, y, tilt) {
  const c = Math.cos(tilt), s = Math.sin(tilt), dy = y - HIP_Y;
  return [x * c - dy * s, HIP_Y + x * s + dy * c];
}

function shade(hex, f) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

// Leg as three rigid cutouts (thigh, shin, foot) pinned at hip and knee; the knee bends forward.
function legParts(hip, foot) {
  const SEG = 9.3, dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const mx = hip[0] + dx / 2, my = hip[1] + dy / 2, h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2));
  let px = -dy / (d || 1), py = dx / (d || 1); if (px < 0) { px = -px; py = -py; }
  return [mx + px * h, my + py * h];
}
function leg(ctx, hip, foot, pants, feet, f, w) {
  const knee = legParts(hip, foot);
  seg(ctx, hip, knee, w + .8, w, pants);                                     // thigh
  seg(ctx, knee, [foot[0], foot[1] - 1.2], w, w - .6, shade(pants, .92));     // shin
  if (!feet) return knee;
  const col = shade(feet.color, f), dark = shade(feet.color, f * .6), lite = shade(feet.color, f * 1.45);
  const top = lerp2(knee, foot, feet.kind === 'greaves' ? .02 : feet.kind === 'swift' ? .22 : .4);
  seg(ctx, top, [foot[0], foot[1] - 1], w + .9, w + .5, col);                 // boot shaft
  // foot: a flat cut shape with a separate darker sole strip
  const fx = foot[0], fy = foot[1] + .8, toe = feet.kind === 'swift' ? 5.8 : 5;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - 2.6, fy - 3.6); ctx.lineTo(fx + 1, fy - 3.6);
  ctx.lineTo(fx + toe - 1, fy - 2.6); ctx.lineTo(fx + toe, fy - .6); ctx.lineTo(fx - 2.8, fy - .6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(fx - 2.8, fy - 1.1, toe + 2.8, 1.1);
  if (feet.kind === 'leather') {
    ctx.fillStyle = dark; const a = lerp2(top, foot, .05); ctx.fillRect(a[0] - 2.6, a[1] - .4, 5.2, 1.1);   // turned-down cuff
  } else if (feet.kind === 'greaves') {
    ctx.fillStyle = lite; const a = lerp2(top, foot, .12), b = lerp2(top, foot, .85);
    seg(ctx, [a[0] + 1, a[1]], [b[0] + 1, b[1]], 1, .8, lite);                                  // shin ridge
    ctx.beginPath(); ctx.moveTo(knee[0] - 2, knee[1] - 1); ctx.lineTo(knee[0] + 2.6, knee[1] - 1.8); ctx.lineTo(knee[0] + 2.4, knee[1] + 1.8); ctx.lineTo(knee[0] - 1.6, knee[1] + 1.6); ctx.closePath(); ctx.fill();   // knee cop
    ctx.fillStyle = dark; for (const k of [0, 1.7]) ctx.fillRect(fx + k - .2, fy - 3.3, .6, 2.6);   // sabaton lames
  } else if (feet.kind === 'swift') {
    ctx.fillStyle = feet.trim || lite; ctx.beginPath(); ctx.moveTo(top[0] - 2.8, top[1] + .2); ctx.lineTo(top[0] + 2.8, top[1] - .3); ctx.lineTo(top[0] + 2.4, top[1] + 1.4); ctx.lineTo(top[0] - 2.6, top[1] + 1.6); ctx.closePath(); ctx.fill();   // folded cuff
  }
  return knee;
}

// ── Hair. Head-space coords: skull centre (0.6,-20.6), top y -26.7, back x -4.9, face x 6.1.
// Each style has its own silhouette so they read apart at game size, with and without headgear.
function hairStroke(ctx, look) { ctx.strokeStyle = shade(look.hairColor, 1.9); ctx.lineWidth = .55; ctx.lineCap = 'round'; }

function braidChain(ctx, look, pts) {
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], r = 1.9 - i * .12;
    ctx.fillStyle = look.hairColor; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.25, .3, 0, Math.PI * 2); ctx.fill();
    hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(x - r * .7, y - r * .4); ctx.lineTo(x + r * .6, y + r * .5); ctx.stroke();
  }
  const [lx, ly] = pts[pts.length - 1];
  ctx.fillStyle = '#c8a040'; ctx.fillRect(lx - 1, ly + 1.6, 2, 1);                  // tie
  ctx.fillStyle = look.hairColor; ctx.beginPath(); ctx.moveTo(lx - 1.2, ly + 2.6); ctx.lineTo(lx + 1.2, ly + 2.6); ctx.lineTo(lx, ly + 5); ctx.closePath(); ctx.fill();
}

// Behind the head and shoulders (drawn before the torso).
function hairBack(ctx, look, headKind) {
  const st = look.hairStyle;
  if (headKind === 'hood' || (st !== 'long' && st !== 'braid')) return;
  if (st === 'long') {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath(); ctx.moveTo(-1.5, -26.5); ctx.bezierCurveTo(-8.5, -26, -11, -16, -11.4, -1);
    ctx.quadraticCurveTo(-8.4, .6, -5.4, -1.2); ctx.quadraticCurveTo(-5.6, -14, -.5, -20); ctx.closePath(); ctx.fill();
    hairStroke(ctx, look);
    for (const o of [0, 2]) { ctx.beginPath(); ctx.moveTo(-4 - o, -23); ctx.quadraticCurveTo(-7.5 - o * .4, -15, -7 - o * .6, -4); ctx.stroke(); }
  } else {
    braidChain(ctx, look, [[-5.8, -17], [-7, -13.6], [-8, -10.2], [-8.6, -6.8], [-9, -3.4]]);
  }
}

// On top of the head / out of the hood (drawn after the headgear).
function hairFront(ctx, look, headKind) {
  const st = look.hairStyle;
  if (headKind === 'helm') return;
  ctx.fillStyle = look.hairColor;
  if (headKind === 'hood') {
    if (st === 'short' || st === 'long' || st === 'braid') {   // spiky fringe poking out under the brim
      ctx.beginPath(); ctx.moveTo(1, -24.5); ctx.quadraticCurveTo(4.6, -26, 7.8, -24);
      ctx.lineTo(7, -22.2); ctx.lineTo(5.8, -23.4); ctx.lineTo(4.8, -21.8); ctx.lineTo(3.8, -23.3); ctx.lineTo(2.6, -22); ctx.lineTo(1.8, -23.4); ctx.closePath(); ctx.fill();
      hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(2, -24.3); ctx.quadraticCurveTo(4.6, -25.3, 7.2, -23.8); ctx.stroke();
    } else if (st === 'swept') {                // long bang sweeping out past the brim and over the eye
      ctx.beginPath(); ctx.moveTo(1, -24.8); ctx.quadraticCurveTo(7, -27.4, 11, -23); ctx.quadraticCurveTo(10.2, -20, 7.2, -18.8); ctx.quadraticCurveTo(7, -21.8, 4.4, -22.4); ctx.quadraticCurveTo(2.6, -22.6, 1.6, -23.2); ctx.closePath(); ctx.fill();
      hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(2.4, -24.3); ctx.quadraticCurveTo(7.4, -25.6, 10, -22.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4, -23.4); ctx.quadraticCurveTo(7.6, -23.6, 8.4, -20); ctx.stroke();
    }
    return;
  }
  // bare head or crown: the whole hairstyle shows
  if (st === 'none') {                          // shaved: faint stubble shadow
    ctx.save(); ctx.globalAlpha = .45; ctx.beginPath(); ctx.ellipse(.2, -22.6, 5.4, 4.4, 0, Math.PI * .95, Math.PI * 2.05); ctx.fill(); ctx.restore();
    return;
  }
  if (st === 'short') {                         // close crop with a textured top and side
    ctx.beginPath(); ctx.moveTo(-4.9, -18.4); ctx.quadraticCurveTo(-6.4, -27.6, .6, -27.6); ctx.quadraticCurveTo(5.8, -27.6, 6.4, -23.8);
    ctx.lineTo(4.4, -24.4); ctx.lineTo(.4, -23.6); ctx.lineTo(-.6, -19.2); ctx.closePath(); ctx.fill();
    for (const x of [-3, -.6, 1.8, 4.2]) { ctx.beginPath(); ctx.moveTo(x - 1, -27.2); ctx.lineTo(x, -28.6); ctx.lineTo(x + 1, -27.2); ctx.closePath(); ctx.fill(); }
  } else if (st === 'swept') {                  // tall pompadour swept forward over the brow
    ctx.beginPath(); ctx.moveTo(-5.2, -18); ctx.quadraticCurveTo(-7, -27, -1.4, -29.6); ctx.bezierCurveTo(4.6, -32, 10.4, -28, 9.4, -23.4);
    ctx.quadraticCurveTo(7.4, -24.6, 5.6, -24.2); ctx.quadraticCurveTo(2, -24.6, .2, -23.4); ctx.lineTo(-.8, -19); ctx.closePath(); ctx.fill();
    hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(-3.4, -26.6); ctx.bezierCurveTo(1, -30.4, 6.6, -29.4, 8.6, -24.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1.6, -25.4); ctx.quadraticCurveTo(3, -28.2, 6.4, -25.2); ctx.stroke();
  } else if (st === 'long') {                   // parted hair with a lock framing the face
    ctx.beginPath(); ctx.moveTo(-5.2, -17.6); ctx.quadraticCurveTo(-6.8, -27.8, .6, -27.8); ctx.quadraticCurveTo(6.4, -27.8, 6.8, -23.2);
    ctx.lineTo(4.8, -24.6); ctx.lineTo(1.2, -24); ctx.quadraticCurveTo(-.4, -20, .8, -13.4); ctx.lineTo(-1.6, -13.6); ctx.quadraticCurveTo(-2.6, -18, -1.4, -21); ctx.lineTo(-2.6, -17); ctx.closePath(); ctx.fill();
    hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(.4, -27.4); ctx.quadraticCurveTo(3.6, -27, 5.6, -24.6); ctx.stroke();
  } else if (st === 'braid') {                  // pulled back tight, braid hangs behind
    ctx.beginPath(); ctx.moveTo(-5, -18.6); ctx.quadraticCurveTo(-6.4, -27.4, .6, -27.4); ctx.quadraticCurveTo(5.6, -27.4, 6.2, -24);
    ctx.lineTo(.8, -24.2); ctx.lineTo(-1, -19); ctx.closePath(); ctx.fill();
    hairStroke(ctx, look); for (const o of [0, 1.6]) { ctx.beginPath(); ctx.moveTo(5 - o, -25); ctx.quadraticCurveTo(0, -27.4 + o * .3, -4.4, -21 + o); ctx.stroke(); }
    ctx.fillStyle = '#c8a040'; ctx.beginPath(); ctx.arc(-4.8, -19.6, .8, 0, Math.PI * 2); ctx.fill();
  }
}

// Hood + long hair or braid: locks come out of the hood and lie over the near shoulder and chest.
function hairOverHood(ctx, look) {
  const st = look.hairStyle;
  ctx.fillStyle = look.hairColor;
  if (st === 'long') {                 // locks falling out of the hood over the chest
      ctx.beginPath(); ctx.moveTo(1.2, -24.2); ctx.quadraticCurveTo(5, -25.6, 7, -23.4); ctx.lineTo(5, -22.6);
      ctx.quadraticCurveTo(4.2, -15, 6.8, 1); ctx.quadraticCurveTo(3.6, 2.4, 1, .4); ctx.quadraticCurveTo(-1, -15, 1.2, -24.2); ctx.closePath(); ctx.fill();
      hairStroke(ctx, look); ctx.beginPath(); ctx.moveTo(2.4, -20); ctx.quadraticCurveTo(2, -12, 3, -4); ctx.stroke();
    } else if (st === 'braid') {                // braid pulled forward over the shoulder
      braidChain(ctx, look, [[2.6, -14.6], [3.6, -11.2], [4.4, -7.8], [5, -4.4], [5.4, -1]]);
    }
}

function headGear(ctx, head, wraith) {
  if (head.kind === 'hood') {
    const g = ctx.createLinearGradient(5, -31, -6, -14);
    g.addColorStop(0, wraith ? 'rgba(120,150,240,.5)' : shade(head.color, 1.6));
    g.addColorStop(.55, wraith ? 'rgba(90,120,220,.5)' : head.color);
    g.addColorStop(1, wraith ? 'rgba(60,80,180,.5)' : shade(head.color, .6));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(7.8, -23.6);
    ctx.bezierCurveTo(8.2, -29.8, 2, -32.6, -2.6, -31);        // peak of the cowl
    ctx.bezierCurveTo(-7.8, -29.4, -9, -21.5, -8.2, -15.5);     // back of the head
    ctx.quadraticCurveTo(-8.6, -12.5, -6.5, -11.6);             // drape onto the shoulders
    ctx.lineTo(2.4, -12.2);
    ctx.quadraticCurveTo(-1.6, -17.5, 1, -24.2);                // inner edge of the opening, behind the cheek
    ctx.quadraticCurveTo(4.2, -26.4, 7.8, -23.6);               // brim over the brow
    ctx.closePath(); ctx.fill();
    if (wraith) return;
    ctx.strokeStyle = shade(head.color, .45); ctx.lineWidth = .7;     // folds
    ctx.beginPath(); ctx.moveTo(-1.5, -30.5); ctx.quadraticCurveTo(-5.5, -24, -5.2, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2.4, -12.2); ctx.quadraticCurveTo(-1.6, -17.5, 1, -24.2); ctx.stroke();
    ctx.strokeStyle = head.trim || shade(head.color, 1.5); ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(1, -24.2); ctx.quadraticCurveTo(4.2, -26.4, 7.8, -23.6); ctx.stroke();
  } else if (head.kind === 'helm') {
    const g = ctx.createLinearGradient(4, -31, -4, -13);
    g.addColorStop(0, shade(head.color, 2)); g.addColorStop(.45, head.color); g.addColorStop(1, shade(head.color, .5));
    ctx.fillStyle = '#4a4e56';                                   // mail aventail at the nape
    ctx.beginPath(); ctx.moveTo(-6.8, -15); ctx.lineTo(-8.4, -11); ctx.lineTo(-.5, -11.2); ctx.lineTo(-.5, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,22,28,.6)'; for (let y = -14; y < -11; y += 1.3) for (let x = -7.6; x < -.6; x += 1.3) ctx.fillRect(x, y, .6, .6);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-6.8, -14.2); ctx.lineTo(-7, -22);
    ctx.bezierCurveTo(-7, -30, 4.5, -33, 7.6, -24.6);            // dome
    ctx.lineTo(7.9, -16.8); ctx.quadraticCurveTo(7.2, -13.8, 3.8, -13.4); ctx.lineTo(-1, -13.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(head.color, 2.2); ctx.lineWidth = .8;  // central ridge + rim
    ctx.beginPath(); ctx.moveTo(-1.5, -30.4); ctx.quadraticCurveTo(5, -30, 7.6, -24.6); ctx.lineTo(7.9, -16.8); ctx.stroke();
    ctx.fillStyle = '#07080c'; ctx.beginPath(); ctx.moveTo(.6, -23); ctx.lineTo(7.9, -23.2); ctx.lineTo(7.9, -21.6); ctx.lineTo(.8, -21.4); ctx.closePath(); ctx.fill();   // eye slit
    ctx.fillStyle = '#15171d'; for (const [x, y] of [[5.4, -18.2], [6.6, -18.2], [5.4, -16.8], [6.6, -16.8]]) ctx.fillRect(x, y, .7, .7);                         // breaths
    ctx.fillStyle = head.trim; for (const x of [-5.6, -3, -.4]) { ctx.beginPath(); ctx.arc(x, -19.5, .55, 0, Math.PI * 2); ctx.fill(); }                          // rivets
  } else if (head.kind === 'crown') {
    ctx.save(); ctx.translate(0, 2.4);   // band sits on the brow, around the head
    ctx.fillStyle = shade(head.color, .7);
    ctx.beginPath(); ctx.moveTo(-5.6, -25.2); ctx.quadraticCurveTo(.5, -24, 6.4, -25.6); ctx.lineTo(6.4, -27.4); ctx.quadraticCurveTo(.5, -26, -5.6, -27.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = head.color;
    for (const [x, hgt, lean] of [[-4.6, 3.4, -.6], [-1.6, 4.6, -.3], [1.4, 5.6, 0], [4.2, 4.4, .4], [6, 3, .6]]) {
      ctx.beginPath(); ctx.moveTo(x - 1, -26.8); ctx.quadraticCurveTo(x + lean * .5, -26.8 - hgt * .6, x + lean, -26.8 - hgt); ctx.quadraticCurveTo(x + .4, -26.8 - hgt * .5, x + 1, -26.9); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = head.trim; ctx.beginPath(); ctx.arc(2, -26.4, .9, 0, Math.PI * 2); ctx.fill();   // gem
    ctx.restore();
  }
}

// Body build, set per draw from look.body. Male: broad shoulders tapering to the waist.
// Female: narrower shoulders, a chest curve, a defined waist and wider hips.
let FEMALE = false;
function torsoPath(ctx) {
  ctx.beginPath();
  if (FEMALE) {
    ctx.moveTo(-5.8, -14); ctx.lineTo(4.8, -14);
    ctx.quadraticCurveTo(6.4, -12, 7, -9);                     // shoulder into the chest
    ctx.quadraticCurveTo(9.2, -5.2, 6, -3);                    // bust
    ctx.quadraticCurveTo(4.3, -1, 4.6, 2.2);                   // narrow waist
    ctx.quadraticCurveTo(8.4, 5.6, 7.9, 10);                   // hip
    ctx.lineTo(-7.7, 10); ctx.quadraticCurveTo(-8.2, 5.4, -4.8, 2.2);
    ctx.quadraticCurveTo(-4.4, -2, -5.9, -7); ctx.quadraticCurveTo(-6.5, -11.5, -5.8, -14);
  } else {
    ctx.moveTo(-8.8, -14.4); ctx.lineTo(8, -14.4);             // broad, square shoulders
    ctx.quadraticCurveTo(10.6, -7, 6.6, 1); ctx.lineTo(6.6, 10); ctx.lineTo(-6.4, 10); ctx.lineTo(-6.2, 1);
    ctx.quadraticCurveTo(-9.8, -6, -8.8, -14.4);
  }
  ctx.closePath();
}

function torso(ctx, chest, breath) {
  const k = chest.kind;
  // below the belt: robe skirt, mail hem or plate tassets
  if (k === 'robe') {
    const g = ctx.createLinearGradient(0, 6, 0, 22); g.addColorStop(0, chest.body); g.addColorStop(1, shade(chest.body, .6));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.quadraticCurveTo(10, 14, 10.5, 22); ctx.lineTo(-10, 22); ctx.quadraticCurveTo(-9.5, 14, -7, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(chest.body, .5); ctx.lineWidth = .7;
    for (const x of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(x, 9); ctx.quadraticCurveTo(x + 1, 15, x * 1.3, 22); ctx.stroke(); }
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(-10, 21.6); ctx.lineTo(10.5, 21.6); ctx.stroke();
  } else if (k === 'mail') {
    ctx.fillStyle = shade(chest.body, .85); ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(7, 8); ctx.lineTo(7.6, 14);
    for (let x = 7.6; x > -7.6; x -= 1.9) ctx.lineTo(x - .95, 14 + ((x * 10 | 0) % 2 ? .9 : 0));
    ctx.lineTo(-7.6, 14); ctx.closePath(); ctx.fill();
  } else if (k === 'plate') {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = shade(chest.light, 1 - r * .18); ctx.beginPath(); ctx.moveTo(-6.8, 8 + r * 2.6); ctx.lineTo(7.2, 8 + r * 2.6); ctx.lineTo(7.8, 11 + r * 2.6); ctx.lineTo(-7.2, 11 + r * 2.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = chest.trim; ctx.lineWidth = .6; ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(0, 10); ctx.scale(1 + breath * .025, 1 + breath * .03); ctx.translate(0, -10);   // chest swells on the in-breath
  const g = ctx.createLinearGradient(7, -12, -7, 8);
  g.addColorStop(0, chest.light); g.addColorStop(.5, chest.body); g.addColorStop(1, shade(chest.body, .6));
  torsoPath(ctx); ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  if (k === 'mail') {
    ctx.strokeStyle = 'rgba(15,16,22,.45)'; ctx.lineWidth = .45;
    for (let y = -13; y < 10; y += 1.5) for (let x = -8 + (Math.round(y / 1.5) % 2) * .8; x < 9; x += 1.6) { ctx.beginPath(); ctx.arc(x, y, .6, 0, Math.PI); ctx.stroke(); }
    ctx.fillStyle = chest.trim; ctx.fillRect(-8, -14, 16, 1.6);                         // leather collar
  } else if (k === 'plate') {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(4.6, -6, 1.4, 5, .15, 0, Math.PI * 2); ctx.fill();   // specular
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-7, 3); ctx.quadraticCurveTo(0, 5.5, 7, 2.6); ctx.stroke();                                    // breastplate edge
    ctx.beginPath(); ctx.moveTo(3, -13.5); ctx.quadraticCurveTo(6.6, -6, 4.4, 3); ctx.stroke();                                  // keel
    ctx.fillStyle = shade(chest.light, 1.15); ctx.fillRect(-6, -14, 12, 2.2);                                                    // gorget
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .5; ctx.strokeRect(-6, -14, 12, 2.2);
  } else if (k === 'robe') {
    ctx.strokeStyle = chest.trim; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(5.2, -14); ctx.quadraticCurveTo(6, -4, 3, 10); ctx.stroke();      // wrap edge
    ctx.strokeStyle = shade(chest.body, .5); ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(-2, -12); ctx.quadraticCurveTo(-3, -2, -1.5, 8); ctx.stroke();
  } else {
    ctx.fillStyle = shade(chest.body, .6); ctx.beginPath(); ctx.moveTo(1.5, -14); ctx.lineTo(7, -14); ctx.lineTo(5, -9); ctx.closePath(); ctx.fill();   // V collar
    ctx.strokeStyle = shade(chest.trim, .9); ctx.lineWidth = .5; ctx.setLineDash([.9, .9]);
    ctx.beginPath(); ctx.moveTo(4.6, -12.5); ctx.quadraticCurveTo(6.4, -5, 4.4, 6); ctx.stroke(); ctx.setLineDash([]);                                // stitched seam
  }
  ctx.restore();
  const beltCol = k === 'robe' ? chest.trim : k === 'plate' ? shade(chest.body, .55) : shade(chest.trim, .75);
  ctx.fillStyle = beltCol; ctx.fillRect(-6.8, 6, 13.8, 2.4);                            // belt / sash
  ctx.fillStyle = k === 'robe' ? shade(chest.trim, .7) : '#c8a040'; ctx.fillRect(3.6, 5.7, 2.6, 3);   // buckle
  if (k === 'robe') { ctx.fillStyle = chest.trim; ctx.beginPath(); ctx.moveTo(-5, 8.4); ctx.lineTo(-6.4, 14); ctx.lineTo(-4.4, 14); ctx.closePath(); ctx.fill(); }   // sash tail
  pauldron(ctx, chest, FEMALE ? -3.4 : -5, -12.5, FEMALE ? .7 : .8);                                                 // far shoulder
}

// Shoulder protection by armour type: layered plate lames, mail-with-leather cap, leather pad, cloth.
function pauldron(ctx, chest, x, y, f) {
  const k = chest.kind;
  if (k === 'robe') return;
  if (k === 'plate') {
    // two narrow lames under a rounded cop, like a real spaulder
    for (let i = 2; i >= 1; i--) {
      ctx.fillStyle = shade(chest.pauldron, f * (1 - i * .12));
      ctx.beginPath(); ctx.ellipse(x - .4, y + 1.3 + i * 1.5, 4.4 - i * .5, 1.5, -.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = chest.trim; ctx.lineWidth = .45; ctx.beginPath(); ctx.ellipse(x - .4, y + 1.3 + i * 1.5, 4.4 - i * .5, 1.5, -.12, .1, Math.PI - .1); ctx.stroke();
    }
    const g = ctx.createRadialGradient(x + 1.2, y - 1.4, .3, x, y, 4.6);
    g.addColorStop(0, shade(chest.pauldron, f * 1.8)); g.addColorStop(1, shade(chest.pauldron, f * .85));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 4.4, 3.2, -.12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .5; ctx.stroke();
    return;
  }
  const c = shade(chest.pauldron, f);
  const g = ctx.createLinearGradient(x, y - 3, x, y + 3); g.addColorStop(0, shade(chest.pauldron, f * 1.4)); g.addColorStop(1, c);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 4.2, 3, -.12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade(chest.pauldron, f * .55); ctx.lineWidth = .6; ctx.beginPath(); ctx.ellipse(x, y + .4, 3, 1.9, -.12, 0, Math.PI); ctx.stroke();
}

function face(ctx, look, t, headY, brim) {
  ctx.save(); ctx.translate(0, headY);
  ctx.fillStyle = shade(look.skin, .78); ctx.fillRect(-1.6, -15.5, 4.2, 3.5);                         // neck
  ctx.fillStyle = look.skin; ctx.beginPath(); ctx.ellipse(.6, -20.6, FEMALE ? 5.2 : 5.5, FEMALE ? 5.9 : 6.1, 0, 0, Math.PI * 2); ctx.fill();
  if (brim) { ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(3, -23.4, 5.2, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }   // brim shadow
  const blink = (t % 230) < 7;
  ctx.save(); ctx.fillStyle = look.eyes; ctx.globalAlpha *= .35; ctx.fillRect(1.6, -22.2, 5.4, 2.6); ctx.globalAlpha /= .35;   // soft eye glow without shadowBlur
  if (blink) { ctx.fillRect(2.2, -20.9, 1.3, .45); ctx.fillRect(4.6, -20.9, 1.5, .45); }
  else { ctx.fillRect(2.2, -21.6, 1.3, 1.4); ctx.fillRect(4.6, -21.6, 1.5, 1.5); }
  ctx.restore();
  if (FEMALE && !blink) {                                     // lashes flick out at the outer corners
    ctx.strokeStyle = 'rgba(20,12,10,.85)'; ctx.lineWidth = .5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6.1, -21.7); ctx.lineTo(7.1, -22.6); ctx.moveTo(2.2, -21.7); ctx.lineTo(1.5, -22.5); ctx.stroke();
  }
  ctx.restore();
}

// Arm as rigid cutouts: upper arm, forearm, hand; elbow solved so the hand reaches its target.
function elbowOf(sh, hand) {
  const SEG = 5.2, dx = hand[0] - sh[0], dy = hand[1] - sh[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2)), n = Math.hypot(dx, dy) || 1;
  return [sh[0] + dx / 2 - dy / n * h, sh[1] + dy / 2 + dx / n * h];
}
function armTo(ctx, sh, hand, sleeve, glove, w) {
  const elbow = elbowOf(sh, hand);
  seg(ctx, sh, elbow, w + .6, w, sleeve);
  seg(ctx, elbow, hand, w, w - .4, shade(sleeve, .9));
  ctx.fillStyle = glove; ctx.beginPath();                                   // mitten-shaped hand
  ctx.moveTo(hand[0] - 2, hand[1] - 1.8); ctx.lineTo(hand[0] + 1.6, hand[1] - 2.2); ctx.lineTo(hand[0] + 2.5, hand[1] + .2);
  ctx.lineTo(hand[0] + 1.2, hand[1] + 2.2); ctx.lineTo(hand[0] - 1.9, hand[1] + 1.8); ctx.closePath(); ctx.fill();
  return elbow;
}

function weapon(ctx, w, ang, len, live, heavy) {
  const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
  const hx = SHOULDER.x + c * ARM, hy = SHOULDER.y + s * ARM;
  const P = (r, o = 0) => [hx + c * r + nx * o, hy + s * r + ny * o];
  const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); };
  if (w.type === 'scythe') {
    poly([P(-14, -1.3), P(len, -1.3), P(len + 1, 0), P(len, 1.3), P(-14, 1.3), P(-15, 0)], w.guard);           // shaft
    for (const r of [-4, 6]) poly([P(r, -1.7), P(r + 2, -1.7), P(r + 2, 1.7), P(r, 1.7)], shade(w.guard, .6));  // grip wraps
    const tx = hx + c * len, ty = hy + s * len, back = ang - Math.PI / 2, bc = Math.cos(back), bs = Math.sin(back);
    const Q = (k, along) => [tx + bc * k + c * along, ty + bs * k + s * along];
    poly([Q(0, 2), Q(7, 5), Q(15, 4), Q(21, -2), Q(25, -13), Q(19, -6), Q(12, -1), Q(4, -2)], live ? '#f4fbff' : w.blade);   // faceted blade
    poly([Q(1, -1), Q(3, 3), Q(-1, 3), Q(-2, -1)], shade(w.guard, .7));                                       // collar
    return { hx, hy };
  }
  const bw = heavy ? 1.9 : w.type === 'daggers' ? 1.3 : 1.6;
  poly([P(3, -bw), P(len - 4, -bw), P(len, 0), P(len - 4, bw), P(3, bw)], live ? '#fff4e0' : w.blade);        // blade
  poly([P(4, -bw * .25), P(len - 5, -bw * .25), P(len - 5, bw * .1), P(4, bw * .1)], live ? '#ffffff' : shade(w.blade, 1.25));   // fuller highlight
  const gw = w.type === 'daggers' ? 3 : 5;
  poly([P(1.6, -gw), P(3.4, -gw), P(3.4, gw), P(1.6, gw)], w.guard);                                         // crossguard
  poly([P(-3.4, -1.1), P(1.6, -1.1), P(1.6, 1.1), P(-3.4, 1.1)], '#3a2a1a');                                  // grip
  poly([P(-4.8, -1.6), P(-3.2, -1.6), P(-3.2, 1.6), P(-4.8, 1.6)], w.guard);                                  // pommel
  return { hx, hy };
}

function slashTrail(ctx, p, w, ang, len, piv = SHOULDER, arm = ARM, ext = 0) {
  const a = p.atk; if (!a || a.def.id === 'plunge' || a.t < a.def.a0) return;
  const d = a.def, sg = Math.sign(d.to - d.from), start = d.from - sg * .4;
  const fade = a.t <= d.a1 ? 1 : Math.max(0, 1 - (a.t - d.a1) / 120);
  if (fade <= 0) return;
  if (d.thrust) {                                       // stab: a straight streak along the blade
    const c = Math.cos(ang), s = Math.sin(ang), r1 = arm + ext + len + 6, r0 = Math.max(arm, r1 - 26 - ext * 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.globalAlpha = .5 * fade; ctx.strokeStyle = w.trail[0]; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(piv.x + c * r0, piv.y + s * r0); ctx.lineTo(piv.x + c * r1, piv.y + s * r1); ctx.stroke();
    ctx.globalAlpha = .95 * fade; ctx.strokeStyle = w.trail[1]; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
    return;
  }
  const SHOULDER = piv;
  const rO = arm + len + 5, rI = rO - (d.heavy ? 28 : w.type === 'daggers' ? 12 : 18), ccw = ang < start;
  const [glow, core] = d.heavy && w.type === 'sword' && !w.glow ? ['#ff9a3a', '#fff1c9'] : w.trail;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = .6 * fade; ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, start, ang, ccw); ctx.arc(SHOULDER.x, SHOULDER.y, rI, ang, start, !ccw); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .95 * fade; ctx.strokeStyle = core; ctx.lineWidth = 2.5;
  const tail = Math.abs(ang - start) > 1 ? ang - (ccw ? -1 : 1) : start;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, tail, ang, ccw); ctx.stroke();
  ctx.restore();
}

// ── key poses ─────────────────────────────────────
// Run: six held keys (contact, down, passing — then mirrored), each with its own foot targets and body height.
const RUN_KEYS = [
  { near: [11, 19], far: [-10, 17.6], up: 0,    arm: 2.2,  tilt: .05 },   // contact
  { near: [6, 19],  far: [-8, 13.6],  up: 1.8,  arm: 1.9,  tilt: .08 },   // down
  { near: [-1, 19], far: [3, 11.5],   up: -2.2, arm: 1.5,  tilt: .03 },   // passing / up
];
const HOLD = 4;                       // simulation steps each drawn pose is held (≈15 poses a second)
const ATK_FRAME = 1000 / 24;          // attacks are drawn on 24 fps keys; smears fill the gaps

// p: hero state (dir, squash, flip, lean, vx, vy, onGround, dashing, plunging, atk, runPhase, animT, wraith, swordAngle())
// kit: resolved loadout { look, gear }
export function drawHero(ctx, sx, y, p, kit, { shadow = true } = {}) {
  const { look, gear } = kit, W = p.wraith;
  FEMALE = look.body === 'female';
  PAPER_ON = !W;
  const w = gear.weapon, chest = gear.chest, cloak = gear.cloak, head = gear.head;

  // Limited animation: a stand-in for the hero whose clocks only advance on held keys.
  const q = Object.create(p);
  q.animT = Math.floor((p.animT || 0) / HOLD) * HOLD;
  const runKey = Math.floor(((p.runPhase || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 3)) % 6;
  q.runPhase = runKey * Math.PI / 3 + Math.PI / 6;
  if (p.atk) q.atk = { ...p.atk, t: Math.floor(p.atk.t / ATK_FRAME) * ATK_FRAME + (p.atk.t >= p.atk.def.a1 && p.atk.t < p.atk.def.a1 + ATK_FRAME ? ATK_FRAME : 0) };
  const A = q.atk, D = A && A.def;

  ctx.save();
  ctx.globalAlpha = W ? (.5 + Math.sin(q.animT * .4) * .3) : 1;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sx, y + 20, 12 + p.squash * 4, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(sx, y); ctx.scale(p.dir, 1);
  const sq = p.squash; ctx.translate(0, 19); ctx.scale(1 + sq * .16, 1 - sq * .16); ctx.translate(0, -19);
  if (p.flip > 0) ctx.rotate(Math.round((1 - p.flip) * 8) / 8 * Math.PI * 2);     // the flip snaps through 8 keys
  ctx.rotate(Math.round(p.lean * 20) / 20);

  const run = p.onGround && Math.abs(p.vx) > .8 && !p.atk, rk = RUN_KEYS[runKey % 3], mirror = runKey >= 3;
  const idle = p.onGround && !run && !p.atk && !p.dashing;
  const breath = idle ? (Math.sin(q.animT * .045) + 1) / 2 : 0;
  const cr = p.crouchAmt || 0;                                  // 0 standing … 1 fully crouched
  const upY = (idle ? -breath * 1.1 * (1 - cr * .6) : run ? rk.up : 0) + cr * 11.5;
  const tilt = A ? attackTilt(D, A.t) : run ? rk.tilt : p.dashing ? .1 : 0;
  const headTilt = idle ? (breath - .5) * .06 : run ? .08 : !p.onGround ? (p.vy < 0 ? -.1 : .1) : A ? -tilt * .5 : 0;

  // foot targets per key pose
  let f1, f2;
  if (p.dashing) { f1 = [-13, 17.5]; f2 = [8, 19]; }
  else if (!p.onGround) {
    if (p.vy < -3) { f1 = [5, 12.5]; f2 = [-6, 18]; }            // rising: lead knee up
    else if (p.vy < 3) { f1 = [3, 11.5]; f2 = [-3, 12.5]; }      // apex: tucked
    else { f1 = [3, 18.5]; f2 = [-7, 16]; }                      // falling: legs reach for the floor
  } else if (run) { f1 = mirror ? rk.far : rk.near; f2 = mirror ? rk.near : rk.far; }
  else if (A) { const k = D.a0 ? Math.min(1, A.t / D.a0) : 1; f1 = [-7 - k * 3, 19]; f2 = [8 + k * 3, 19]; }   // stance widens into the strike
  else { f1 = [-4, 19]; f2 = [4, 19]; }
  if (cr > .01 && p.onGround && !run) { f1 = [f1[0] + (8 - f1[0]) * cr, 19]; f2 = [f2[0] + (-6.5 - f2[0]) * cr, 19]; }   // wide, low stance

  const pants = W ? 'rgba(80,110,200,.5)' : gear.feet.pants;
  const sleeve = W ? 'rgba(80,110,200,.5)' : chest.body, glove = W ? 'rgba(120,150,230,.6)' : gear.hands.color;
  let ang = q.swordAngle();
  // follow-through: after the impact frame the blade carries past its end angle, then settles
  if (A && !D.off && D.id !== 'plunge' && A.t > D.a1 + 70) {
    const k = Math.min(1, (A.t - D.a1 - 70) / 90), back = Math.max(0, (A.t - D.a1 - 160) / 160);
    ang += (Math.sign(D.to - D.from) || 1) * .22 * k * Math.max(0, 1 - back);
  }
  const offAng = q.offAngle ? q.offAngle() : null, offExt = q.offExt ? q.offExt() : 0, ext = q.mainExt ? q.mainExt() : 0;
  const offLive = A && A.t >= D.a0 && A.t <= D.a1;
  const len = A ? D.blade : (w.type === 'scythe' ? 40 : w.type === 'daggers' ? 20 : 32);
  // upper body: lifted, bobbed, and tilted about the pelvis for anticipation / impact
  const upper = (c, fn) => { c.save(); c.translate(0, upY - LIFT); c.translate(0, HIP_Y); c.rotate(tilt); c.translate(0, -HIP_Y); fn(c); c.restore(); };
  const headSpace = (c, fn) => { c.save(); c.translate(.6, -14); c.rotate(headTilt); c.scale(HEAD_S, HEAD_S); c.translate(-.6, 14); fn(c); c.restore(); };

  // cape: two stiff cutout panels hinged at the shoulders; the lower panel swings on held keys
  if (cloak.color) layer(ctx, c => upper(c, () => {
    const drag = Math.min(14, Math.abs(p.vx) * 2.6 + (p.dashing ? 9 : 0));
    const fall = Math.max(-6, Math.min(10, p.vy));
    const sway = Math.round(Math.sin(q.animT * .18) * 2) / 2;
    c.save(); if (cloak.alpha) c.globalAlpha *= cloak.alpha;
    c.fillStyle = W ? 'rgba(100,150,255,.35)' : cloak.color;
    const hemY = 21 + LIFT - upY - fall * 1.3 + (idle ? breath * .6 : 0), hemX = -13 - drag + sway;
    c.beginPath(); c.moveTo(6.5, -15); c.lineTo(7.5, 4); c.lineTo(-9.5, 4); c.lineTo(-9, -15); c.closePath(); c.fill();   // upper panel
    c.beginPath(); c.moveTo(7.5, 3); c.lineTo(8, 14 + LIFT);
    if (cloak.lining === undefined && /tatter/i.test(cloak.name || '')) {
      for (let i = 0; i <= 5; i++) { const t = i / 5; c.lineTo(8 + (hemX - 8) * t + (i % 2 ? 1.5 : -1), 14 + LIFT + (hemY - 14 - LIFT) * t + (i % 2 ? -3 : 0)); }   // ragged hem
    } else { c.lineTo(hemX + 2, hemY + 1); c.lineTo(hemX, hemY); }
    c.lineTo(-9.5 - drag * .5, 3); c.closePath(); c.fill();                                                                    // lower panel
    if (cloak.lining) { c.fillStyle = cloak.lining; c.beginPath(); c.moveTo(-9.5 - drag * .5, 3); c.lineTo(hemX, hemY); c.lineTo(hemX + 1.6, hemY - .2); c.lineTo(-8.2 - drag * .5, 3.4); c.closePath(); c.fill(); }
    c.restore();
  }));

  // far arm (behind the body) — holds the second dagger
  let a;
  const casting = p.castT > 0;
  if (casting) a = -.25;                                                          // free hand thrust forward
  else if (p.dashing) a = 2.8; else if (p.plunging) a = .4;
  else if (!p.onGround) a = p.vy < -3 ? -.5 : p.vy < 3 ? .4 : -2.1;
  else if (offAng !== null) a = offAng;
  else if (A) a = 2.3; else if (run) a = mirror ? 3.14 - rk.arm + .6 : rk.arm; else a = 1.66 + breath * .06;
  const farSh = [FAR_SHOULDER.x, FAR_SHOULDER.y], farHand = [farSh[0] + Math.cos(a) * FAR_ARM + offExt, farSh[1] + Math.sin(a) * FAR_ARM + .5];
  layer(ctx, c => upper(c, () => {
    armTo(c, farSh, farHand, W ? sleeve : shade(chest.body, .65), W ? glove : shade(gear.hands.color, .7), 3.4);
    if (w.type === 'daggers') {
      const oa = offAng !== null ? offAng : ang + (A ? .9 : .5), co = Math.cos(oa), so = Math.sin(oa), nx = -so, ny = co, hx = farHand[0], hy = farHand[1];
      c.fillStyle = offAng !== null && offLive ? '#fff4e0' : w.blade; c.beginPath();
      c.moveTo(hx + co * 2 + nx * 1.1, hy + so * 2 + ny * 1.1); c.lineTo(hx + co * (OFF_DAGGER - 3) + nx * 1.1, hy + so * (OFF_DAGGER - 3) + ny * 1.1);
      c.lineTo(hx + co * OFF_DAGGER, hy + so * OFF_DAGGER); c.lineTo(hx + co * (OFF_DAGGER - 3) - nx * 1.1, hy + so * (OFF_DAGGER - 3) - ny * 1.1);
      c.lineTo(hx + co * 2 - nx * 1.1, hy + so * 2 - ny * 1.1); c.closePath(); c.fill();
    }
  }));
  if (casting) upper(ctx, () => {                                                // spell light in the palm
    const k = Math.min(1, p.castT / 320), r = 4 + (1 - k) * 5, col = p.castCol || '#ffffff';
    const g = ctx.createRadialGradient(farHand[0], farHand[1], 0, farHand[0], farHand[1], r * 2.2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(farHand[0], farHand[1], r * 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });

  // legs: far, then near — each a stack of cutouts pinned at hip and knee
  const hipY = 8 - LIFT + cr * 11.5 + (run ? rk.up * .6 : 0);
  const hipF = [FEMALE ? -2.6 : -2, hipY], hipN = [FEMALE ? 2.6 : 2, hipY];
  let kneeF, kneeN;
  layer(ctx, c => { kneeF = leg(c, hipF, [f2[0] - 1, f2[1]], W ? pants : shade(pants, .55), W ? null : gear.feet, .6, FEMALE ? 3.9 : 4.2); });
  if (!W) pin(ctx, kneeF[0], kneeF[1], .7);
  layer(ctx, c => { kneeN = leg(c, hipN, [f1[0] + 1, f1[1]], W ? pants : shade(pants, 1.35), W ? null : gear.feet, 1, FEMALE ? 4.1 : 4.5); });
  if (!W) pin(ctx, kneeN[0], kneeN[1]);

  // torso, then head (its own cutout, pinned at the neck)
  layer(ctx, c => upper(c, () => torso(c, W ? { ...chest, body: sleeve, light: sleeve } : chest, breath)));
  if (!W) upper(ctx, () => pin(ctx, hipN[0] * .8, HIP_Y - .5, .8));
  layer(ctx, c => upper(c, () => headSpace(c, () => {
    if (!W) hairBack(c, look, head.kind);
    face(c, look, q.animT, 0, head.kind === 'hood');
    if (head.kind === 'crown') { hairFront(c, look, head.kind); headGear(c, head, W); }
    else { headGear(c, head, W); hairFront(c, look, head.kind); }
    if (head.kind === 'helm') { c.save(); c.fillStyle = look.eyes; c.fillRect(2, -21.3, 1.8, 1.3); c.fillRect(4.8, -21.3, 1.8, 1.3); c.restore(); }
  })));

  // smears (flat paper swooshes drawn between key frames)
  upper(ctx, () => {
    if (!(A && D.off)) slashTrail(ctx, q, w, ang, len, SHOULDER, ARM, ext);
    if (offAng !== null) slashTrail(ctx, q, w, offAng, OFF_DAGGER, FAR_SHOULDER, FAR_ARM, offExt);
  });
  if (p.plunging) {
    ctx.save(); ctx.fillStyle = 'rgba(255,214,140,.75)';
    for (let i = -1; i <= 1; i++) { const h = 16 + ((q.animT / HOLD + i) % 3) * 5; ctx.beginPath(); ctx.moveTo(i * 8 - 1, -30); ctx.lineTo(i * 8 + 1, -30); ctx.lineTo(i * 8, -30 - h); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  // weapon, near arm over it, then the near shoulder plate and hood locks on top
  const c0 = Math.cos(ang), s0 = Math.sin(ang), hx = SHOULDER.x + c0 * ARM + ext, hy = SHOULDER.y + s0 * ARM;
  const live = A && !D.off && ((A.t >= D.a0 && A.t <= D.a1) || p.plunging);
  if (w.glow && !W) upper(ctx, () => {                                           // enchanted blades: a faint painted halo
    ctx.save(); ctx.strokeStyle = w.glow; ctx.globalAlpha *= .25; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx + c0 * 3, hy + s0 * 3); ctx.lineTo(hx + c0 * (len - 2), hy + s0 * (len - 2)); ctx.stroke(); ctx.restore();
  });
  layer(ctx, c => upper(c, () => { c.save(); c.translate(ext, 0); weapon(c, w, ang, len, live, D && D.heavy); c.restore(); }));
  let elbow;
  const sh = [SHOULDER.x - 1 + ext * .3, SHOULDER.y - 3.5];
  layer(ctx, c => upper(c, () => { elbow = armTo(c, sh, [hx, hy], sleeve, glove, 3.8); }));
  if (!W) upper(ctx, () => pin(ctx, elbow[0], elbow[1], .7));
  if (!W) layer(ctx, c => upper(c, () => pauldron(c, chest, FEMALE ? 1.8 : 3, -12, 1)));
  if (!W) upper(ctx, () => pin(ctx, sh[0] + .4, sh[1] + .6));
  if (!W && head.kind === 'hood') layer(ctx, c => upper(c, () => headSpace(c, () => hairOverHood(c, look))));
  ctx.restore();
  ctx.restore();
}
