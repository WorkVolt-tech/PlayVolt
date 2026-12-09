// Soul Harvest — the hooded knight, drawn from his look + equipment.
// Local space: facing right (+x forward, +y down), body center at (0,0), feet at y = 19.

export const SHOULDER = { x: 2, y: -8 }, ARM = 9;
export const FAR_SHOULDER = { x: -3.5, y: -11 }, FAR_ARM = 8.6, OFF_DAGGER = 17;   // off hand (second dagger)
export const LIFT = 6;
const HEAD_S = .8;   // upper body sits higher (longer legs); head scaled to adult proportions

function shade(hex, f) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

// Layered cardstock: a narrow cut edge, matte faces and deterministic ink fibres.
// No per-frame allocations of image textures; preserves the original equipment palette.
function paperFill(ctx, edge = '#18121e', width = .65) {
  ctx.fill(); ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); ctx.restore();
}
function paperSegment(ctx, a, b, widthA, widthB, color) {
  const dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy);
  if (len < .05) return;
  const wa=widthA/2, wb=widthB/2;
  ctx.save(); ctx.translate(a[0],a[1]); ctx.rotate(Math.atan2(dy,dx));
  ctx.fillStyle='rgba(10,6,14,.4)'; ctx.beginPath();
  ctx.moveTo(-.2,-wa+.7); ctx.lineTo(len+.8,-wb+.7); ctx.lineTo(len+.8,wb+.8); ctx.lineTo(-.2,wa+.8); ctx.closePath(); ctx.fill();
  ctx.fillStyle=color; ctx.beginPath();
  ctx.moveTo(-.9,-wa*.65); ctx.lineTo(.5,-wa); ctx.lineTo(len-.5,-wb); ctx.lineTo(len+.8,-wb*.6);
  ctx.lineTo(len+.8,wb*.65); ctx.lineTo(len-.5,wb); ctx.lineTo(.5,wa); ctx.lineTo(-.9,wa*.65); ctx.closePath(); paperFill(ctx);
  ctx.strokeStyle='rgba(249,221,174,.24)'; ctx.lineWidth=.45; ctx.beginPath(); ctx.moveTo(.5,-wa+.55); ctx.lineTo(len-.5,-wb+.55); ctx.stroke();
  ctx.strokeStyle='rgba(13,9,17,.18)'; ctx.lineWidth=.35; ctx.beginPath(); ctx.moveTo(len*.22,.3); ctx.lineTo(len*.58,.5); ctx.stroke();
  ctx.restore();
}
function paperJoint(ctx, x, y, r, color) {
  ctx.save(); ctx.fillStyle=color; ctx.beginPath(); ctx.ellipse(x,y,r,r*.87,0,0,Math.PI*2); paperFill(ctx);
  ctx.strokeStyle='rgba(249,221,174,.24)'; ctx.lineWidth=.45; ctx.beginPath(); ctx.arc(x,y,r*.65,Math.PI*1.05,Math.PI*1.6); ctx.stroke(); ctx.restore();
}
function easePose(t) { t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); }
// Pose offsets are visual only; blade and off-hand contact positions remain engine-authored.
function paperPose(p) {
  const a=p.atk;
  if (p.plunging) return {x:0,tilt:.08,stance:0,load:0,strike:0};
  if (p.dashing) return {x:1.5,tilt:.18,stance:0,load:0,strike:0};
  if (!a) return {x:0,tilt:0,stance:0,load:0,strike:0};
  const d=a.def, t=a.t, heavy=d.heavy?1.25:1;
  const load=t<d.a0?easePose(t/Math.max(1,d.a0)):0;
  const active=t>=d.a0&&t<=d.a1;
  const impact=active?easePose((t-d.a0)/Math.max(1,(d.a1-d.a0)*.5)):t>d.a1?1-easePose((t-d.a1)/Math.max(1,d.dur-d.a1)):0;
  const release=active?1-easePose((t-d.a0)/Math.max(1,(d.a1-d.a0)*.42)):0;
  const wind=load+release;
  return {x:(-1.8*wind+2.4*impact)*heavy,tilt:(-.16*wind+.23*impact)*heavy,stance:impact*heavy,load:wind,strike:impact};
}
function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

// Two-segment leg: hip -> knee -> foot, knee always bends forward; footwear drawn by kind.
function leg(ctx, hip, foot, pants, feet, f, w) {
  const SEG = 9.3, dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const mx = hip[0] + dx / 2, my = hip[1] + dy / 2, h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2));
  const n=Math.hypot(dx,dy)||1;
  let px = -dy / n, py = dx / n; if (px < 0) { px = -px; py = -py; }
  const knee = [mx + px * h, my + py * h];
  paperSegment(ctx,hip,knee,w+1,w,pants);
  paperSegment(ctx,knee,foot,w,w*.82,pants);
  paperJoint(ctx,knee[0],knee[1],w*.44,pants);
  if (!feet) return;
  const col = shade(feet.color, f), dark = shade(feet.color, f * .6), lite = shade(feet.color, f * 1.45);
  const top = lerp2(knee, foot, feet.kind === 'greaves' ? .05 : feet.kind === 'swift' ? .2 : .4);
  // shaft along the shin
  paperSegment(ctx,top,[foot[0],foot[1]-.8],w+.9,w+.3,col);
  // foot: heel, instep and toe with a darker sole
  const fx = foot[0], fy = foot[1] + .8, toe = feet.kind === 'swift' ? 5.6 : 4.8;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - 2.4, fy - 3.4); ctx.lineTo(fx + 1.2, fy - 3.4);
  ctx.quadraticCurveTo(fx + toe, fy - 2.6, fx + toe, fy - .4); ctx.lineTo(fx - 2.6, fy - .4); ctx.closePath(); paperFill(ctx);
  ctx.fillStyle = dark; ctx.fillRect(fx - 2.6, fy - .9, toe + 2.6, 1);
  if (feet.kind === 'leather') {
    ctx.strokeStyle = dark; ctx.lineWidth = .7;                                    // turned-down top + lacing
    const a = lerp2(top, foot, .08); ctx.beginPath(); ctx.moveTo(a[0] - 2.4, a[1]); ctx.lineTo(a[0] + 2.4, a[1]); ctx.stroke();
  } else if (feet.kind === 'greaves') {
    ctx.strokeStyle = lite; ctx.lineWidth = .8;                                     // shin ridge highlight
    const a = lerp2(top, foot, .1), b = lerp2(top, foot, .85);
    ctx.beginPath(); ctx.moveTo(a[0] + 1.2, a[1]); ctx.lineTo(b[0] + 1.2, b[1]); ctx.stroke();
    ctx.fillStyle = lite; ctx.beginPath(); ctx.arc(knee[0] + .6, knee[1], 2.3, 0, Math.PI * 2); ctx.fill();   // knee cop
    ctx.strokeStyle = dark; ctx.lineWidth = .6;                                     // sabaton lames
    for (const k of [0, 1.6]) { ctx.beginPath(); ctx.moveTo(fx - .2 + k, fy - 3.3); ctx.lineTo(fx + .4 + k, fy - .6); ctx.stroke(); }
  } else if (feet.kind === 'swift') {
    ctx.strokeStyle = feet.trim || lite; ctx.lineWidth = 1.4;                       // folded cuff
    ctx.beginPath(); ctx.moveTo(top[0] - 2.6, top[1] + .6); ctx.lineTo(top[0] + 2.6, top[1] + .2); ctx.stroke();
  }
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
  torsoPath(ctx); ctx.fillStyle = chest.body; paperFill(ctx);
  ctx.clip();
  // Separate inset paper panel rather than a glossy 3-D gradient.
  ctx.fillStyle=chest.light; ctx.beginPath(); ctx.moveTo(-8,-14); ctx.lineTo(6,-14); ctx.lineTo(2,-5); ctx.lineTo(-4,8); ctx.lineTo(-8,5); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(13,8,20,.18)'; ctx.beginPath(); ctx.moveTo(5,-14); ctx.lineTo(10,-14); ctx.lineTo(9,11); ctx.lineTo(4,11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(243,219,179,.18)'; ctx.lineWidth=.35;
  for(let i=0;i<12;i++){const x=-6+(i*7%13),y=-12+(i*11%20);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.9,y+.25);ctx.stroke();}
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
  ctx.fillStyle = look.skin; ctx.beginPath(); ctx.ellipse(.6, -20.6, FEMALE ? 5.2 : 5.5, FEMALE ? 5.9 : 6.1, 0, 0, Math.PI * 2); paperFill(ctx,'rgba(34,18,22,.75)',.55);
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

// Two-segment arm; elbow bends to the side that keeps it below / behind the hand.
function armTo(ctx, sh, hand, sleeve, glove, w, bend = 1) {
  const SEG = 5.2, dx = hand[0] - sh[0], dy = hand[1] - sh[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2)), n = Math.hypot(dx, dy) || 1;
  const elbow = [sh[0] + dx / 2 - dy / n * h*bend, sh[1] + dy / 2 + dx / n * h*bend];
  paperSegment(ctx,sh,elbow,w+1,w,sleeve);
  paperJoint(ctx,elbow[0],elbow[1],w*.49,sleeve);
  paperSegment(ctx,elbow,hand,w,w*.78,sleeve);
  paperJoint(ctx,hand[0],hand[1],2.3,glove);
}

function weapon(ctx, w, ang, len, live, heavy) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const hx = SHOULDER.x + c * ARM, hy = SHOULDER.y + s * ARM;
  ctx.lineCap = 'round';
  if (w.type === 'scythe') {
    // shaft runs through the hand, curved blade at the far end bending back
    ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - c * 14, hy - s * 14); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke();
    const tx = hx + c * len, ty = hy + s * len, back = ang - Math.PI / 2;
    ctx.save();
    ctx.fillStyle = live ? '#f4fbff' : w.blade;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 18 + c * 6, ty + Math.sin(back) * 18 + s * 6, tx + Math.cos(back) * 24 - c * 14, ty + Math.sin(back) * 24 - s * 14);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 12 + c * 1, ty + Math.sin(back) * 12 + s * 1, tx - c * 3, ty - s * 3);
    ctx.closePath(); paperFill(ctx,'#342739',.8); ctx.restore();
    return { hx, hy };
  }
  ctx.save();
  if (live || w.glow) {           // glow as a wide faint stroke (shadowBlur is very slow on iPhones)
    ctx.strokeStyle = w.glow || '#ffaa00'; ctx.globalAlpha *= live ? .35 : .22; ctx.lineWidth = live ? 9 : 6;
    ctx.beginPath(); ctx.moveTo(hx + c * 3, hy + s * 3); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke(); ctx.globalAlpha /= live ? .35 : .22;
  }
  // Blade is a cut paper silhouette with a distinct folded bevel.
  const bw=heavy?2.6:w.type==='daggers'?1.7:2.1;
  ctx.translate(hx,hy); ctx.rotate(ang);
  ctx.fillStyle=live?'#fff4e0':w.blade; ctx.beginPath();
  ctx.moveTo(3,-bw); ctx.lineTo(len-5,-bw); ctx.lineTo(len,0); ctx.lineTo(len-5,bw); ctx.lineTo(3,bw); ctx.closePath(); paperFill(ctx,'#302638',.65);
  ctx.fillStyle='rgba(74,49,57,.28)'; ctx.beginPath(); ctx.moveTo(3,0); ctx.lineTo(len,0); ctx.lineTo(len-5,bw); ctx.lineTo(3,bw); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
  const gw = w.type === 'daggers' ? 3 : 5;
  ctx.beginPath(); ctx.moveTo(hx + c * 3 - s * gw, hy + s * 3 + c * gw); ctx.lineTo(hx + c * 3 + s * gw, hy + s * 3 - c * gw); ctx.stroke();
  ctx.strokeStyle = '#3a2a1a';
  ctx.beginPath(); ctx.moveTo(hx - c * 3, hy - s * 3); ctx.lineTo(hx + c * 2, hy + s * 2); ctx.stroke();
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
  ctx.save();
  ctx.globalAlpha *= .7 * fade; ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, start, ang, ccw); ctx.arc(SHOULDER.x, SHOULDER.y, rI, ang, start, !ccw); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .9 * fade; ctx.strokeStyle = core; ctx.lineWidth = 1.5;
  const tail = Math.abs(ang - start) > 1 ? ang - (ccw ? -1 : 1) : start;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, tail, ang, ccw); ctx.stroke();
  ctx.restore();
}

// p: hero state (dir, squash, flip, lean, vx, vy, onGround, dashing, plunging, atk, runPhase, animT, wraith, swordAngle())
// kit: resolved loadout { look, gear }
export function drawHero(ctx, sx, y, p, kit, { shadow = true } = {}) {
  const { look, gear } = kit, W = p.wraith;
  FEMALE = look.body === 'female';
  const w = gear.weapon, chest = gear.chest, cloak = gear.cloak, head = gear.head;
  ctx.save();
  ctx.globalAlpha = W ? (.5 + Math.sin(p.animT * .4) * .3) : 1;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, y + 20, 12 + p.squash * 4, 3, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(sx, y); ctx.scale(p.dir, 1);
  const sq = p.squash; ctx.translate(0, 19); ctx.scale(1 + sq * .22, 1 - sq * .22); ctx.translate(0, -19);
  if (p.flip > 0) ctx.rotate((1 - p.flip) * Math.PI * 2);
  ctx.rotate(p.lean);

  const run = p.onGround && Math.abs(p.vx) > .8 && !p.atk, ph = p.runPhase;
  const pose = paperPose(p);
  const bodyTransform = () => { ctx.translate(pose.x,8); ctx.rotate(pose.tilt); ctx.translate(0,-8); };
  const bodyPoint = (x,y) => [pose.x+x*Math.cos(pose.tilt)-(y-8)*Math.sin(pose.tilt),8+x*Math.sin(pose.tilt)+(y-8)*Math.cos(pose.tilt)];
  const idle = p.onGround && !run && !p.atk && !p.dashing;
  // breathing (idle) and stride bob (running) lift the upper body; legs stay planted
  const breath = idle ? (Math.sin(p.animT * .045) + 1) / 2 : run ? .4 : 0;
  const cr = p.crouchAmt || 0;                                  // 0 standing … 1 fully crouched
  const upY = (idle ? -breath * .9 * (1 - cr * .6) : run ? -Math.abs(Math.sin(ph)) * 1.5 : 0) + cr * 11.5;
  const headY = idle ? -breath * .25 + Math.sin(p.animT * .045 - .6) * .15 : 0;
  let f1, f2;
  if (p.dashing) { f1 = [-10, 17]; f2 = [5, 19]; }
  else if (!p.onGround) { f1 = [-6, 14]; f2 = [5, 12]; }
  else if (run) { f1 = [Math.sin(ph) * 11, 19 - Math.max(0, Math.cos(ph)) * 7]; f2 = [-Math.sin(ph) * 11, 19 - Math.max(0, -Math.cos(ph)) * 7]; }
  else if (p.atk) { f1 = [-7-pose.load*2, 19]; f2 = [7+pose.stance*3, 19]; }
  else { f1 = [-4, 19]; f2 = [4, 19]; }
  if (cr > .01 && p.onGround && !run) { f1 = [f1[0] + (8 - f1[0]) * cr, 19]; f2 = [f2[0] + (-6.5 - f2[0]) * cr, 19]; }   // wide, low stance
  const pants = W ? 'rgba(80,110,200,.5)' : gear.feet.pants, boots = W ? 'rgba(80,110,200,.5)' : gear.feet.color;
  const sleeve = W ? 'rgba(80,110,200,.5)' : chest.body, glove = W ? 'rgba(120,150,230,.6)' : gear.hands.color;
  const ang = p.swordAngle();
  const offAng = p.offAngle ? p.offAngle() : null, offExt = p.offExt ? p.offExt() : 0, ext = p.mainExt ? p.mainExt() : 0;
  const offLive = p.atk && p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1;
  const len = p.atk ? p.atk.def.blade : (w.type === 'scythe' ? 40 : w.type === 'daggers' ? 20 : 32);
  const upper = fn => { ctx.save(); ctx.translate(0, upY - LIFT); fn(); ctx.restore(); };
  const headSpace = fn => { ctx.save(); ctx.translate(.6, -14); ctx.scale(HEAD_S, HEAD_S); ctx.translate(-.6, 14); fn(); ctx.restore(); };

  // cloak hangs from the shoulders and reacts to speed and falling
  if (cloak.color) upper(() => {
    bodyTransform();
    const drag = Math.min(18, Math.abs(p.vx) * 2.6 + (p.dashing ? 8 : 0) + pose.strike*6);
    const capeY = 21 + LIFT - upY - Math.max(0, Math.min(10, p.vy)) * 1.3 + Math.sin(p.animT * .18) * 1.2 + (idle ? breath * .6 : 0);
    ctx.save(); if (cloak.alpha) ctx.globalAlpha *= cloak.alpha;
    ctx.fillStyle = W ? 'rgba(100,150,255,.35)' : cloak.color;
    ctx.beginPath(); ctx.moveTo(7, -15); ctx.lineTo(8, 14 + LIFT);
    const tip=-13-drag+Math.sin(p.animT*.2)*2;
    ctx.lineTo(0,22); ctx.lineTo(-5,20); ctx.lineTo(tip+4,capeY+1); ctx.lineTo(tip,capeY-2);
    ctx.quadraticCurveTo(-19-drag*.6,2,-9,-15); ctx.closePath(); paperFill(ctx);
    ctx.fillStyle='rgba(239,205,169,.12)'; ctx.beginPath();ctx.moveTo(-5,-14);ctx.lineTo(-3,7);ctx.lineTo(tip+4,capeY-1);ctx.lineTo(-12-drag*.5,4);ctx.closePath();ctx.fill();
    if (cloak.lining) { ctx.strokeStyle = cloak.lining; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.restore();
  });

  // far arm swings opposite the near leg; holds the second dagger
  upper(() => {
    let a;
    const casting = p.castT > 0;
    if (casting) a = -.25 + Math.sin(p.animT * .5) * .05;                      // casting: free hand thrust forward
    else if (p.dashing) a = 2.6; else if (p.plunging) a = .4; else if (!p.onGround) a = p.vy < 0 ? .5 : 1.0;
    else if (offAng !== null) a = offAng;
    else if (p.atk) a = 2.3 - pose.load*.45 + pose.strike*.55; else if (run) a = 1.57 - Math.sin(ph) * .75; else a = 1.66 + breath * .05;
    const sh = [FAR_SHOULDER.x, FAR_SHOULDER.y], hand = [sh[0] + Math.cos(a) * FAR_ARM + offExt, sh[1] + Math.sin(a) * FAR_ARM + .5];
    const darkSleeve = W ? sleeve : shade(chest.body, .65);
    armTo(ctx, bodyPoint(sh[0],sh[1]), hand, darkSleeve, W ? glove : shade(gear.hands.color, .7), 3.4);
    if (casting) {                                                                   // spell light in the palm
      const k = Math.min(1, p.castT / 320), r = 4 + (1 - k) * 5, col = p.castCol || '#ffffff';
      const g = ctx.createRadialGradient(hand[0], hand[1], 0, hand[0], hand[1], r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hand[0], hand[1], r * 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (w.type === 'daggers') {
      const oa = offAng !== null ? offAng : ang + (p.atk ? .9 : .5), c = Math.cos(oa), s = Math.sin(oa);
      ctx.strokeStyle = offAng !== null && offLive ? '#fff4e0' : w.blade; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hand[0] + c * 2, hand[1] + s * 2); ctx.lineTo(hand[0] + c * OFF_DAGGER, hand[1] + s * OFF_DAGGER); ctx.stroke();
    }
  });

  leg(ctx, [pose.x*.6+(FEMALE ? -2.6 : -2), 8 - LIFT + cr * 11.5], [f2[0] - 1, f2[1]], W ? pants : shade(pants, .55), W ? null : gear.feet, .6, FEMALE ? 3.9 : 4.2);
  leg(ctx, [pose.x*.6+(FEMALE ? 2.6 : 2), 8 - LIFT + cr * 11.5], [f1[0] + 1, f1[1]], W ? pants : shade(pants, 1.35), W ? null : gear.feet, 1, FEMALE ? 4.1 : 4.5);

  ctx.save(); ctx.translate(0, upY - LIFT);
  ctx.save(); bodyTransform();
  torso(ctx, W ? { ...chest, body: sleeve, light: sleeve } : chest, breath);
  headSpace(() => {
    if (!W) hairBack(ctx, look, head.kind);
    face(ctx, look, p.animT, headY, head.kind === 'hood');
    ctx.save(); ctx.translate(0, headY);
    // the crown sits on top of the hair; hoods and helms go over it
    if (head.kind === 'crown') { hairFront(ctx, look, head.kind); headGear(ctx, head, W); }
    else { headGear(ctx, head, W); hairFront(ctx, look, head.kind); }
    if (head.kind === 'helm') { ctx.save(); ctx.fillStyle = look.eyes; ctx.fillRect(2, -21.3, 1.8, 1.3); ctx.fillRect(4.8, -21.3, 1.8, 1.3); ctx.restore(); }
    ctx.restore();
  });

  ctx.restore(); // body transform ends; trails and weapon retain original gameplay coordinates
  if (!(p.atk && p.atk.def.off)) slashTrail(ctx, p, w, ang, len, SHOULDER, ARM, ext);
  if (offAng !== null) slashTrail(ctx, p, w, offAng, OFF_DAGGER, FAR_SHOULDER, FAR_ARM, offExt);
  if (p.plunging) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,200,100,.6)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -30); ctx.lineTo(i * 8, -52 - Math.random() * 12); ctx.stroke(); }
    ctx.restore();
  }
  // weapon arm (upper arm + forearm), weapon, then the near shoulder plate over it
  const c = Math.cos(ang), sn = Math.sin(ang), hx = SHOULDER.x + c * ARM + ext, hy = SHOULDER.y + sn * ARM;
  const live = p.atk && !p.atk.def.off && ((p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1) || p.plunging);
  ctx.save(); ctx.translate(ext, 0); weapon(ctx, w, ang, len, live, p.atk && p.atk.def.heavy); ctx.restore();
  armTo(ctx, bodyPoint(SHOULDER.x - 1 + ext * .3,SHOULDER.y - 3.5), [hx, hy], sleeve, glove, 3.8);
  ctx.save(); bodyTransform();
  if (!W) pauldron(ctx, chest, FEMALE ? 1.8 : 3, -12, 1);
  if (!W && head.kind === 'hood') headSpace(() => { ctx.translate(0, headY); hairOverHood(ctx, look); });
  ctx.restore();
  ctx.restore();
  ctx.restore();
}
