import { formPose } from './combat/soulforms.js';
import { GUNS, drawRangedWeapon, isRanged } from './combat/ranged.js';
import { elemBit, lightningArc, drawTravellingSpark } from './combat/elemFx.js';
import { soulElement } from './loot/dualWeaponVisuals.js';
import { REST } from './gear.js';
// Soul Harvest — the hooded knight, drawn from his look + equipment.
// Local space: facing right (+x forward, +y down), body center at (0,0), feet at y = 19.

// Body plan (side view, about 7 heads tall in the same 50 px as before, so collisions don't change):
// head ~7 px, shoulders at y -21, hips at y -4, knees at y 7, feet at y 19. Hands hang to the hips.
export const SHOULDER = { x: 2.2, y: -10.6 }, ARM = 19;            // drawn arm: a relaxed hand hangs at the pants pocket
export const HIT_ARM = 15, HIT_FAR_ARM = 14.4;                       // reach used for attack hitboxes (kept as tuned)
// how far the hand sits from the shoulder for a given arm angle: the full length when hanging down (pocket),
// a little less pointing forward or up (a working arm keeps a slight bend instead of locking out straight)
export const reachAt = (a, base = HIT_ARM) => base + 4 * Math.max(0, Math.sin(a));
export const FAR_SHOULDER = { x: -3.6, y: -12.2 }, FAR_ARM = 18.4, OFF_DAGGER = 17;   // off hand (second dagger)
export const LIFT = 9;   // the upper body sits this far up from the old layout: longer legs
const HEAD_S = .66;  // a smaller head for adult (≈7-head) proportions

function shade(hex, f) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

// A tapered limb segment (thigh, calf, upper arm, forearm): wide at a, narrower at b, round joints, dark edge.
function seg(ctx, a, b, wa, wb, col, edge = true) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const path = (ea, eb) => {
    ctx.beginPath();
    ctx.moveTo(a[0] + nx * ea, a[1] + ny * ea); ctx.lineTo(b[0] + nx * eb, b[1] + ny * eb);
    ctx.arc(b[0], b[1], eb, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(a[0] - nx * ea, a[1] - ny * ea);
    ctx.arc(a[0], a[1], ea, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    ctx.closePath();
  };
  if (edge && !/rgba/.test(col)) { ctx.fillStyle = 'rgba(10,6,14,.6)'; path(wa / 2 + .7, wb / 2 + .7); ctx.fill(); }
  ctx.fillStyle = col; path(wa / 2, wb / 2); ctx.fill();
}
// Two-segment leg: hip -> knee -> foot, knee always bends forward; footwear drawn by kind.
function leg(ctx, hip, foot, pants, feet, f, w) {
  const SEG = 12.1, dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const mx = hip[0] + dx / 2, my = hip[1] + dy / 2, h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2));
  let px = -dy / (d || 1), py = dx / (d || 1); if (px < 0) { px = -px; py = -py; }
  const knee = [mx + px * h, my + py * h];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  seg(ctx, hip, knee, w * 1.18, w * .82, pants);                 // thigh, tapering to the knee
  seg(ctx, knee, foot, w * .86, w * .56, pants);                 // calf to a slim ankle
  if (!feet) return;
  const col = shade(feet.color, f), dark = shade(feet.color, f * .6), lite = shade(feet.color, f * 1.45);
  const top = lerp2(knee, foot, feet.kind === 'greaves' ? .05 : feet.kind === 'swift' ? .2 : .4);
  // shaft along the shin
  ctx.lineCap = 'butt'; ctx.strokeStyle = col; ctx.lineWidth = w + .6;
  ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(foot[0], foot[1] - .8); ctx.stroke();
  // foot: heel, instep and toe with a darker sole
  const fx = foot[0], fy = foot[1] + .8, toe = feet.kind === 'swift' ? 5.6 : 4.8;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - 2.4, fy - 3.4); ctx.lineTo(fx + 1.2, fy - 3.4);
  ctx.quadraticCurveTo(fx + toe, fy - 2.6, fx + toe, fy - .4); ctx.lineTo(fx - 2.6, fy - .4); ctx.closePath(); ctx.fill();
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
// Side-on torso: about a chest's depth wide (not a front-on width), flat back, chest forward, tapering waist.
function torsoPath(ctx) {
  // shoulders y -14, waist y ~0, hips y 6.2 (legs attach just above)
  ctx.beginPath();
  if (FEMALE) {
    ctx.moveTo(-4.4, -14); ctx.lineTo(3, -14);
    ctx.quadraticCurveTo(4.6, -12.8, 5.2, -10.6);               // collar into the chest
    ctx.quadraticCurveTo(8, -7.4, 5, -4.2);                     // bust
    ctx.quadraticCurveTo(2.8, -2.4, 3, .4);                     // narrow waist
    ctx.quadraticCurveTo(6.4, 3, 6, 6.2);                       // full hip
    ctx.lineTo(-6, 6.2); ctx.quadraticCurveTo(-6.8, 3, -3.8, .4);
    ctx.quadraticCurveTo(-3.2, -3.6, -4.6, -8); ctx.quadraticCurveTo(-5, -12, -4.4, -14);
  } else {
    ctx.moveTo(-5.6, -14.4); ctx.lineTo(3.4, -14.6);            // trapezius to the collarbone
    ctx.quadraticCurveTo(7.6, -12.8, 6.9, -8.2);                // pectoral
    ctx.quadraticCurveTo(6.6, -6.4, 5.2, -6);                   // under the pec
    ctx.quadraticCurveTo(5.6, -2.6, 4.2, .8);                   // abdomen tapering to the waist
    ctx.quadraticCurveTo(4.8, 3.6, 4.5, 6.2);                   // front of the hip
    ctx.lineTo(-4.7, 6.2);
    ctx.quadraticCurveTo(-6.2, 3.2, -4.4, -.6);                 // glute into the lower back
    ctx.quadraticCurveTo(-7, -5.8, -6.3, -11);                  // lats
    ctx.quadraticCurveTo(-6.2, -13.4, -5.6, -14.4);
  }
  ctx.closePath();
}

function torso(ctx, chest, breath) {
  const k = chest.kind;
  // below the belt: robe skirt, mail hem or plate tassets
  if (k === 'robe') {
    const g = ctx.createLinearGradient(0, 2, 0, 22); g.addColorStop(0, chest.body); g.addColorStop(1, shade(chest.body, .6));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(5, 2); ctx.quadraticCurveTo(7.6, 12, 8.4, 21); ctx.lineTo(-8, 21); ctx.quadraticCurveTo(-7.2, 12, -5, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(chest.body, .5); ctx.lineWidth = .7;
    for (const x of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(x, 5); ctx.quadraticCurveTo(x + .8, 13, x * 1.5, 21); ctx.stroke(); }
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-8, 20.6); ctx.lineTo(8.4, 20.6); ctx.stroke();
  } else if (k === 'mail') {
    ctx.fillStyle = shade(chest.body, .85); ctx.beginPath(); ctx.moveTo(-4.8, 4); ctx.lineTo(4.8, 4); ctx.lineTo(5.4, 9.4);
    for (let x = 5.4; x > -5.4; x -= 1.7) ctx.lineTo(x - .85, 9.4 + ((x * 10 | 0) % 2 ? .7 : 0));
    ctx.lineTo(-5.4, 9.4); ctx.closePath(); ctx.fill();   // mail skirt over the hips
  } else if (k === 'plate') {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = shade(chest.light, 1 - r * .18); ctx.beginPath(); ctx.moveTo(-4.8 + r * .4, 4.4 + r * 2.2); ctx.lineTo(5, 4.4 + r * 2.2); ctx.lineTo(5.6, 6.8 + r * 2.2); ctx.lineTo(-4.4 + r * .4, 6.8 + r * 2.2); ctx.closePath(); ctx.fill();   // tassets
      ctx.strokeStyle = chest.trim; ctx.lineWidth = .6; ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(0, 6); ctx.scale(1 + breath * .025, 1 + breath * .03); ctx.translate(0, -6);   // chest swells on the in-breath
  const g = ctx.createLinearGradient(7, -12, -7, 8);
  g.addColorStop(0, chest.light); g.addColorStop(.5, chest.body); g.addColorStop(1, shade(chest.body, .6));
  torsoPath(ctx); ctx.strokeStyle = 'rgba(10,6,14,.5)'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  if (k === 'mail') {
    ctx.strokeStyle = 'rgba(15,16,22,.45)'; ctx.lineWidth = .45;
    for (let y = -13; y < 7; y += 1.5) for (let x = -6 + (Math.round(y / 1.5) % 2) * .8; x < 7; x += 1.6) { ctx.beginPath(); ctx.arc(x, y, .6, 0, Math.PI); ctx.stroke(); }
    ctx.fillStyle = chest.trim; ctx.fillRect(-5.4, -14.2, 10.4, 1.4);                      // leather collar
  } else if (k === 'plate') {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(3.4, -7, 1, 4, .15, 0, Math.PI * 2); ctx.fill();   // specular
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-5.4, -.8); ctx.quadraticCurveTo(0, 1, 4.8, -1.4); ctx.stroke();                                // breastplate edge
    ctx.beginPath(); ctx.moveTo(2.6, -13.8); ctx.quadraticCurveTo(6.2, -8.4, 4.4, -1.4); ctx.stroke();                            // keel over the chest
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(-5.4, 3.2); ctx.lineTo(4.6, 3.2); ctx.stroke();                 // fauld lame
    ctx.fillStyle = shade(chest.light, 1.15); ctx.fillRect(-4.2, -14.2, 8.4, 1.8);                                                   // gorget
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .5; ctx.strokeRect(-4.2, -14.2, 8.4, 1.8);
  } else if (k === 'robe') {
    ctx.strokeStyle = chest.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(3.6, -14); ctx.quadraticCurveTo(5.4, -5, 2.6, 6.2); ctx.stroke();      // wrap edge
    ctx.strokeStyle = shade(chest.body, .5); ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(-2, -12); ctx.quadraticCurveTo(-3, -3, -1.5, 5); ctx.stroke();
  } else {
    ctx.fillStyle = shade(chest.body, .6); ctx.beginPath(); ctx.moveTo(1, -14.2); ctx.lineTo(4.6, -14.2); ctx.lineTo(3.6, -10); ctx.closePath(); ctx.fill();   // V collar
    ctx.strokeStyle = shade(chest.trim, .9); ctx.lineWidth = .5; ctx.setLineDash([.9, .9]);
    ctx.beginPath(); ctx.moveTo(3.4, -12.5); ctx.quadraticCurveTo(5.6, -5, 3.6, 5.6); ctx.stroke(); ctx.setLineDash([]);                              // stitched seam
    if (!FEMALE) { ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(2, -6.6); ctx.quadraticCurveTo(4.8, -5.6, 6.2, -7); ctx.stroke(); }   // the cloth falls over the pec
  }
  ctx.restore();
  const beltCol = k === 'robe' ? chest.trim : k === 'plate' ? shade(chest.body, .55) : shade(chest.trim, .75);
  ctx.fillStyle = beltCol; ctx.fillRect(-4.6, 1.6, 9.4, 1.8);                             // belt / sash at the waist
  ctx.fillStyle = k === 'robe' ? shade(chest.trim, .7) : '#c8a040'; ctx.fillRect(2.6, 1.3, 1.8, 2.4);   // buckle
  if (k === 'robe') { ctx.fillStyle = chest.trim; ctx.beginPath(); ctx.moveTo(-3.6, 3.4); ctx.lineTo(-4.8, 9); ctx.lineTo(-3, 9); ctx.closePath(); ctx.fill(); }   // sash tail
  pauldron(ctx, chest, FEMALE ? -2.6 : -3, -12.6, FEMALE ? .7 : .8);                                                 // far shoulder
  if (FEMALE && chest.kind !== 'robe') {                    // A-line hem flaring over the hips
    const top = chest.kind === 'plate' ? chest.light : chest.body;
    ctx.fillStyle = shade(top, .9); ctx.beginPath(); ctx.moveTo(-5.8, 3.6); ctx.lineTo(5.8, 3.6); ctx.lineTo(8.6, 12); ctx.lineTo(-8.8, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(-8.8, 11.7); ctx.lineTo(8.6, 11.7); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .5;
    for (const x of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(x * .9, 4); ctx.lineTo(x * 1.5, 11.5); ctx.stroke(); }   // pleats
  }
}

// Shoulder protection by armour type: layered plate lames, mail-with-leather cap, leather pad, cloth.
// Shoulder protection by armour type, kept close to the shoulder: plate cop + one lame, leather/mail cap, none for robes.
function pauldron(ctx, chest, x, y, f) {
  const k = chest.kind;
  if (k === 'robe') return;
  if (k === 'plate') {
    ctx.fillStyle = shade(chest.pauldron, f * .85);
    ctx.beginPath(); ctx.ellipse(x - .2, y + 2.4, 2.9, 1.1, -.15, 0, Math.PI * 2); ctx.fill();              // lame
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .4; ctx.stroke();
    const g = ctx.createLinearGradient(x, y - 2, x, y + 2);
    g.addColorStop(0, shade(chest.pauldron, f * 1.6)); g.addColorStop(1, shade(chest.pauldron, f * .9));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 3.2, y + 1.2); ctx.quadraticCurveTo(x - 2.6, y - 2.4, x + .6, y - 2.2);
    ctx.quadraticCurveTo(x + 3.4, y - 1.8, x + 3.2, y + 1.4); ctx.closePath(); ctx.fill();                   // domed cop
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .45; ctx.stroke();
    return;
  }
  const g = ctx.createLinearGradient(x, y - 2, x, y + 2); g.addColorStop(0, shade(chest.pauldron, f * 1.35)); g.addColorStop(1, shade(chest.pauldron, f));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 3, y + 1.3); ctx.quadraticCurveTo(x - 2.4, y - 2, x + .4, y - 2);
  ctx.quadraticCurveTo(x + 3, y - 1.6, x + 2.9, y + 1.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(chest.pauldron, f * .55); ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(x - 2.6, y + 1); ctx.lineTo(x + 2.6, y + 1.1); ctx.stroke();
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
  if (FEMALE) { ctx.fillStyle = '#b8485a'; ctx.fillRect(4.6, -17.4, 1.9, .9); }          // lips
  if (FEMALE && !blink) {                                     // lashes flick out at the outer corners
    ctx.strokeStyle = 'rgba(20,12,10,.85)'; ctx.lineWidth = .5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6.1, -21.7); ctx.lineTo(7.1, -22.6); ctx.moveTo(2.2, -21.7); ctx.lineTo(1.5, -22.5); ctx.stroke();
  }
  ctx.restore();
}

// Identical bone lengths for both arms, regardless of visual depth.
const ARM_SEG = 11.6, ARM_REACH = ARM_SEG * 2 - .02;
function reachableHand(sh, hand) {
  const dx=hand[0]-sh[0], dy=hand[1]-sh[1], d=Math.hypot(dx,dy);
  return d<=ARM_REACH ? hand : [sh[0]+dx*ARM_REACH/d,sh[1]+dy*ARM_REACH/d];
}
// Slide an overextended support grip along its existing grip line. If
// no separate reachable grip exists, use the normal free-arm pose.
function reachableSupport(sh, near, far) {
  const dist=p=>Math.hypot(p[0]-sh[0],p[1]-sh[1]);
  if(dist(far)<=ARM_REACH) return far;
  const dx=near[0]-far[0],dy=near[1]-far[1],d=Math.hypot(dx,dy);
  if(d<=4)return null;
  const ux=dx/d,uy=dy/d;
  const at=t=>[far[0]+ux*t,far[1]+uy*t];
  let lo=0,hi=Math.max(0,Math.min(d-4,(sh[0]-far[0])*ux+(sh[1]-far[1])*uy));
  if(dist(at(hi))>ARM_REACH)return null;
  for(let i=0;i<24;i++){const mid=(lo+hi)*.5;if(dist(at(mid))<=ARM_REACH)hi=mid;else lo=mid;}
  return at(hi);
}
// Two-segment arm; elbow bends to the side that keeps it below / behind the hand.
function armTo(ctx, sh, hand, sleeve, glove, w, long = false, elbowOverride = null) {
  hand=reachableHand(sh,hand);
  const dx=hand[0]-sh[0],dy=hand[1]-sh[1],d=Math.hypot(dx,dy);
  const h=Math.sqrt(Math.max(0,ARM_SEG*ARM_SEG-d*d*.25));
  const elbow=elbowOverride || (d<1e-9 ? [sh[0],sh[1]+ARM_SEG] : [sh[0]+dx/2-dy/d*h,sh[1]+dy/2+dx/d*h]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  seg(ctx, sh, elbow, w * 1.15, w * .8, sleeve);                 // upper arm (biceps) to the elbow
  seg(ctx, elbow, hand, w * .86, w * .62, sleeve);               // forearm to the wrist
  if (!/rgba/.test(sleeve)) { ctx.fillStyle = shade(sleeve, 1.12); ctx.beginPath(); ctx.ellipse(sh[0] + .2, sh[1] + .6, w * .72, w * .62, 0, 0, Math.PI * 2); ctx.fill(); }   // deltoid
  if (HAND_BIG) {                                                  // gauntlets: a wide metal cuff on the forearm and a bigger fist
    const ex = elbow[0] - hand[0], ey = elbow[1] - hand[1], el = Math.hypot(ex, ey) || 1;
    ctx.strokeStyle = glove; ctx.lineWidth = w + 2.2; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(hand[0] + ex / el * 1.5, hand[1] + ey / el * 1.5); ctx.lineTo(hand[0] + ex / el * 5.5, hand[1] + ey / el * 5.5); ctx.stroke(); ctx.lineCap = 'round';
  }
  ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(hand[0], hand[1], HAND_BIG ? 3.3 : 2.3, 0, Math.PI * 2); ctx.fill();
}
let HAND_BIG = false;   // combat gauntlet weapons only; wearable gloves never enlarge the hands

let EDGE = 1;
let FLAT = 1;   // < 1 while the scythe spins horizontally: its blade lies flat, so from the side it's a thin sliver   // which side the axe bit / scythe blade faces: the way the current swing turns, so the edge strikes first
function weapon(ctx, w, ang, len, live, heavy, pull = 0, lash = null) {
  const r = weaponBase(ctx, w, ang, len, live, heavy, pull, lash);
  if (w.look) weaponExtras(ctx, w, ang, len, r.hx, r.hy, r.curve);
  return r;
}
// the item's own details on the weapon in your hand (loot/itemLook.js): crossguard style, pommel and guard gems,
// glowing runes along the blade, and its element (or infused soul) animating along it
const BLADED = new Set(['sword', 'greatsword', 'daggers', 'axe', 'scythe', 'spear']);
// where a weapon's element shows: the part that does the damage. u: 0→1 across that part.
const GUN_LEN = { glock: 11, revolver: 15, machinegun: 25, rifle: 26, bazooka: 26 };
function zone(w, ang, len, hx, hy) {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c, L = (a, b = 0) => [hx + c * a + px * b, hy + s * a + py * b];
  const quad = (A, B, C, u) => [(1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * B[0] + u * u * C[0], (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * B[1] + u * u * C[1]];
  switch (w.type) {
    case 'axe': return u => L(len - 3 + (u - .5) * 14, EDGE * (3 + 7 * Math.sin(u * Math.PI)));                                     // the bit
    case 'spear': return u => L(len - 9 + u * 11, (u - .5) * 3);                                                                    // the head
    case 'scythe': return u => L(len - u * 14, EDGE * (3 + u * 18) * (1 - u * .3));                                                  // along the curved blade
    case 'gauntlets': return u => L(1.5 + Math.cos(u * 6.28) * 3, Math.sin(u * 6.28) * 3);                                          // around the fist
    case 'staff': return u => L(43 + Math.cos(u * 6.28) * 3, Math.sin(u * 6.28) * 3);                                               // the stone
    case 'wand': return u => L(16 + (u - .5) * 3, (u - .5) * 2);                                                                     // the tip
    case 'bow': { const A = L(-3, 15), B = L(6, 0), C = L(-3, -15); return u => quad(A, B, C, u < .5 ? u * .7 : .3 + u * .7); }      // the limbs, not the grip
    case 'crossbow': { const A = L(7, 10), B = L(13, 0), C = L(7, -10); return u => quad(A, B, C, u); }                              // the prod
    default:
      if (GUNS.has(w.type)) return u => L(1 + u * (GUN_LEN[w.type] - 1), -.8);                                                       // along the body
      return u => L(len * (.3 + u * .65));                                                                                           // blades: sword, greatsword, daggers, whip
  }
}
// Electrical path uses the actual held weapon geometry rather than fixed
// particles at the damage zone. Staff/wand run up the shaft; whip follows links.
function electricPath(w,ang,len,hx,hy,curve){
 if(curve)return curve;
 const c=Math.cos(ang),s=Math.sin(ang),L=(a,b=0)=>[hx+c*a-s*b,hy+s*a+c*b];
 switch(w.type){
 case 'staff':return u=>L(-12+55*u);
 case 'wand':return u=>L(2+14*u);
 case 'spear':return u=>L(3+(len-1)*u);
 case 'sword':case 'greatsword':case 'daggers':return u=>L(5+Math.max(1,len-5)*u);
 default:return zone(w,ang,len,hx,hy);
 }
}
function weaponExtras(ctx, w, ang, len, hx, hy, curve = null) {
  const L = w.look, c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c, t = performance.now();
  const ranged = isRanged(w.type), chain=w.type==='whip'&&curve, Z = curve ? u => curve(.45 + .55 * u) : zone(w, ang, len, hx, hy);
  ctx.save(); ctx.lineCap = 'round';
  // Crossguards belong to swords and daggers, not an axe haft.
  if (w.type === 'sword' || w.type === 'greatsword' || w.type === 'daggers') {
    ctx.strokeStyle = w.guard; ctx.lineWidth = 1.6;                                              // crossguard style
    if (L.style === 1) { for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + c * 3 + px * 5 * k, hy + s * 3 + py * 5 * k); ctx.lineTo(hx + c * 6 + px * 7 * k, hy + s * 6 + py * 7 * k); ctx.stroke(); } }
    else if (L.style === 2) { ctx.fillStyle = w.guard; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + c * 3 + px * 4 * k, hy + s * 3 + py * 4 * k); ctx.lineTo(hx + px * 8 * k, hy + py * 8 * k); ctx.lineTo(hx + c * 1 + px * 4 * k, hy + s * 1 + py * 4 * k); ctx.fill(); } }
    ctx.fillStyle = L.gem; ctx.beginPath(); ctx.arc(hx - c * 4, hy - s * 4, 1.8, 0, Math.PI * 2); ctx.fill();   // pommel gem
    if (L.tier >= 2) { ctx.fillStyle = L.socketGem; ctx.beginPath(); ctx.arc(hx + c * 3, hy + s * 3, 1.6, 0, Math.PI * 2); ctx.fill(); }
  } else if (w.type === 'axe') {
    // A small flush inlay on the axe head's eye, not a floating pommel
    // or a sword-shaped guard near the hands.
    ctx.fillStyle = L.socketGem || L.gem;
    ctx.beginPath(); ctx.arc(hx + c * (len - 3), hy + s * (len - 3), .95, 0, Math.PI * 2); ctx.fill();
  } else { ctx.fillStyle = L.socketGem || L.gem; ctx.beginPath(); ctx.arc(hx + c * 4, hy + s * 4, w.type === 'wand' ? .9 : 1.3, 0, Math.PI * 2); ctx.fill(); }
  if (L.runes && !chain) {                                                                        // glowing runes on the damaging part
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = L.runeCol;
    for (let i = 0; i < L.runes; i++) { const [x, y] = Z((i + .5) / L.runes); ctx.globalAlpha = .55 + .45 * Math.sin(t * .004 + i); ctx.fillRect(x - .9, y - .9, 1.8, 1.8); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if(chain&&L.runes){const [x,y]=curve(1);ctx.fillStyle=L.runeCol;ctx.beginPath();ctx.arc(x,y,.8,0,Math.PI*2);ctx.fill();}
  const layers=[];
  if(L.el)layers.push({fx:L.el,col:L.elCol,sc:L.mix?.element||1});
  if(L.soul)layers.push({fx:soulElement(L.soulId),col:[L.soul,'#ffffff'],sc:L.mix?.soul||1});
  layers.sort((a,b)=>b.sc-a.sc);
  for(let j=0;j<layers.length;j++){const {fx,col,sc}=layers[j],n=chain?1:ranged?4:5;
    if(fx==='lightning'){
      // One compact pulse at a time, moving from the grip toward the tip.
      // Separate phases preserve dual-element strength without a dense corona.
      drawTravellingSpark(ctx,electricPath(w,ang,len,hx,hy,curve),t,sc,j+1,col[0]);continue;
    }
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let i=0;i<n;i++){const ph=(t*.002+i*.37+j*.43)%1,[x,y]=chain?curve(1):Z((i+.5)/n);
      const side=layers.length>1?(j===0?-1:1):0,off=side*(chain?1.4:2.4);
      elemBit(ctx,fx,col,x+px*off,y+py*off,ph,i+j*7,t,px,py,(chain?.65:1)*sc);}
    ctx.restore();
  }
  ctx.restore();
}
// two-handed weapons and where the second hand sits along the weapon from the main hand (negative: toward the butt)
// Two-handed grips use real handle bounds, measured from the unchanged weapon origin.
// Near hand leads; far hand supports closer to the butt. Both remain on the shaft.
const TWO_HAND = {
  spear:      { min: -16, max: 18, near: 0, far: -10, gap: 8 },
  scythe:     { min: -12.5, max: 16, near: 0, far: -9, gap: 7 },
  axe:        { min: -4, max: 20, near: 7, far: -4, gap: 7 },
  greatsword: { min: -6, max: 2, near: 1, far: -5.5, gap: 5 },
};
const clampGrip = (v, a, b) => Math.max(a, Math.min(b, v));
function twoHandPose(type, hx, hy, ang, len, nearSh, farSh, headY, carry) {
  const g = TWO_HAND[type], c = Math.cos(ang), sn = Math.sin(ang);
  const hi = Math.max(g.min + g.gap, Math.min(g.max, type === 'greatsword' ? 2 : len - 13));
  // The axe rests over the shoulder; keep its lead grip low in that stance.
  const n0 = type === 'axe' && carry ? 3 : g.near;
  const cy = -14 + (-20.6 + headY + 14) * HEAD_S;
  const project = sh => (sh[0] - hx) * c + (sh[1] - hy) * sn;
  const point = t => [hx + c * t, hy + sn * t];
  const reachCost = (p, sh) => Math.max(0, Math.hypot(p[0]-sh[0], p[1]-sh[1])-22.8)**2;
  let best = Infinity, near, far;
  for (const t of [n0, g.min + g.gap, hi, project(nearSh)]) {
    const n = clampGrip(t, g.min + g.gap, hi), a = point(n);
    for (const f0 of [g.far, g.min, n-g.gap, project(farSh)]) {
      const f = clampGrip(f0, g.min, n-g.gap), b = point(f);
      const face = Math.max(0, 6 - Math.hypot(a[0]-.6, a[1]-cy));
      const cost = 12*(reachCost(a,nearSh)+reachCost(b,farSh))+10*face*face+.8*(n-n0)**2+.5*(f-g.far)**2;
      if (cost < best) { best=cost; near=a; far=b; }
    }
  }
  return { near, far };
}
// The two possible elbow bends share the same hand anchor. Choose the tucked,
// down/back bend rather than forcing an arm upward across the face.
function tuckedElbow(sh, hand, near, headY) {
  hand=reachableHand(sh,hand);
  const dx=hand[0]-sh[0],dy=hand[1]-sh[1],d=Math.hypot(dx,dy);
  if(d<1e-9)return [sh[0],sh[1]+ARM_SEG];
  const h=Math.sqrt(Math.max(0,ARM_SEG*ARM_SEG-d*d*.25)), mx=(sh[0]+hand[0])*.5, my=(sh[1]+hand[1])*.5;
  const a=[mx-dy/d*h,my+dx/d*h], b=[mx+dy/d*h,my-dx/d*h];
  const cy=-14+(-20.6+headY+14)*HEAD_S;
  const cost=e=>{
    let face=0;
    if(near) for(let i=1;i<=4;i++){
      const t=i/4;
      for(const [v,u] of [[sh,e],[e,hand]]) face+=Math.max(0,5.5-Math.hypot(v[0]+(u[0]-v[0])*t-.6,v[1]+(u[1]-v[1])*t-cy));
    }
    return face*12+Math.max(0,sh[1]-e[1])*3-e[1]*.25+(near?-.06:.3)*e[0];
  };
  return cost(a)<=cost(b)?a:b;
}
// Ranged sprite anchors: all coordinates refer to the existing illustrated
// weapon, never to its projectile or attack calculation. The free arm stays
// free for one-handed weapons and the resting bow.
// Fictional launcher sprite origin: its underside crosses the shoulder
// pivot instead of following the extended hand. Shared by shot rendering.
export function bazookaMount(ang) {
  const c=Math.cos(ang), s=Math.sin(ang);
  return [1.6+6*c+3.6*s, -14.6+6*s-3.6*c];
}
export function bazookaMuzzle(ang) {
  const [x,y]=bazookaMount(ang);
  return [x+29*Math.cos(ang),y+29*Math.sin(ang)];
}
function rangedGripPose(type, hx, hy, ang, pull, attacking) {
  const c = Math.cos(ang), sn = Math.sin(ang);
  const at = (a,b=0) => [hx+c*a-sn*b,hy+sn*a+c*b];
  switch(type) {
    case 'bow':
      return attacking && pull > 0 ? { near: at(0), far: at(-2-pull*11) } : null;
    case 'crossbow':
      return { near: at(0,1), far: at(8,1) };
    case 'glock':
      return attacking ? { near: at(0,2), far: at(2,4) } : null;
    case 'machinegun':
      return { near: at(0,3), far: at(11,1.8) };
    case 'rifle':
      return { near: at(0,3), far: at(12,1.4) };
    case 'bazooka':
      return { near: at(10,3.4), far: at(1,5.5) };
    default: return null;
  }
}
function nearGripArm(ctx, sh, hand, sleeve, glove, headY) {
  const elbow=tuckedElbow(sh,hand,true,headY);
  const cy=-14+(-20.6+headY+14)*HEAD_S;
  // Only mask the near arm if its silhouette actually crosses the face.
  // The rear arm needs no mask: its whole layer is behind torso and head.
  let overlap=false;
  for(const [a,b] of [[sh,elbow],[elbow,hand]]) for(let i=0;i<=4;i++){
    const t=i/4;
    if(Math.hypot(a[0]+(b[0]-a[0])*t-.6,a[1]+(b[1]-a[1])*t-cy)<6) overlap=true;
  }
  if(overlap){ctx.save();ctx.beginPath();ctx.rect(-120,-120,240,240);ctx.ellipse(.6,cy,5.5*HEAD_S+.3,6.1*HEAD_S+.3,0,0,Math.PI*2);ctx.clip('evenodd');}
  armTo(ctx,sh,hand,sleeve,glove,3.8,false,elbow);
  if(overlap)ctx.restore();
}
// resting grip for two-handers: where the main hand sits (in front of the chest/waist) and the weapon's angle
// all three ride over the shoulder: main hand in front of the chest, the weapon lying back over the shoulder; g2 = second hand along it
const HOLD = { greatsword: { hand: [7.2, -8.6], ang: -2.3, g2: -5 }, scythe: { hand: [7.6, -8.2], ang: -2.25, g2: -8 }, axe: { hand: [7.6, -8.2], ang: -2.3, g2: -7 },
  // spear and staff stand upright beside you, hand at chest height (the spear only at rest: running, it trails low)
  spear: { hand: [8, -5.5], ang: -1.42, g2: -9, idleOnly: true }, staff: { hand: [8, -5.5], ang: -1.45 } };
// Reference-based ready poses. These change only visual resting/running
// transforms, not the attack angles, collision reach or weapon geometry.
// Coordinate units match the existing hero rig (+x forward, +y downward).
const READY_HOLD = {
  sword:   { hand:[6,-1.2], ang:-.82, runAng:-.60 }, // fist near hip, blade up and forward
  daggers: { hand:[9,-6.8], ang:-.38, runAng:-.25, offHand:[6.2,-2.8], offAng:.16 },
  whip:    { hand:[5.5,3.4], ang:1.48, runAng:1.64 }, // handle hangs at the hip
  staff:   { hand:[8,-5.2], ang:-1.12, runAng:-1.18 },
  wand:    { hand:[8.8,-7.2], ang:-.76, runAng:-.58 },
};
// Whip uses a linear backward draw followed by a forward drive, not
// the circular angle interpolation used for swords. Keep normal strikes low.
const whip01 = n => Math.max(0,Math.min(1,n));
const whipSmooth = n => {n=whip01(n);return n*n*(3-2*n);};
const whipMix = (a,b,k) => a+(b-a)*k;
const whipHandMix=(a,b,k)=>[whipMix(a[0],b[0],k),whipMix(a[1],b[1],k)];
function whipHandMotion(atk,ang,ext,len,runPhase=0,running=false) {
  // The weapon arm counter-swings against the free arm, with a lagging wrist.
  const stride=running?Math.sin(runPhase):0;
  const idleHand=running?[3.2-9*stride,2.8-3*Math.abs(stride)]:[5.5,3.4];
  const idleAngle=running?1.64+.36*Math.sin(runPhase-.65):1.48;
  const idle={hand:idleHand,angle:idleAngle,extension:0,draw:0,bend:0,snap:0,sway:running?Math.sin(runPhase-.9)*5:0,drag:running?5:0,active:false};
  if(!atk||atk.def.id==='plunge')return idle;
  const d=atk.def,t=atk.t;
  const style=d.whipStyle || (d.id==='air'?'helicopter':d.id==='tech'&&Math.abs(d.to-d.from)>5.5?'spin':'underhand');
  if(style==='spin'){
    const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)),a=d.from+(d.to-d.from)*k;
    const extension=t<d.a0?whipSmooth(t/d.a0):t<=d.a1?1:1-whipSmooth((t-d.a1)/Math.max(1,d.dur-d.a1));
    return {hand:whipHandMix(idleHand,[5+Math.cos(a)*6,-8+Math.sin(a)*5],extension),angle:whipMix(idleAngle,a,extension),extension,draw:0,sway:0,snap:.5,active:t>=d.a0&&t<=d.a1,style};
  }
  if(style==='overhand'||style==='helicopter'){
    const air=style==='helicopter', raised=air?[6,-28]:[-4,-28], front=air?raised:[16.8,-7.6];
    const startAngle=air?0:-2.65, endAngle=air?Math.PI*2:.12;
    const make=(hand,angle,extension,draw,snap,active,flat=1)=>({hand,angle,extension,draw,bend:0,snap,sway:0,active,flat,style});
    if(t<d.a0){
      const k=whip01(t/Math.max(1,d.a0)), lift=whipSmooth(k/.55), drive=whipSmooth((k-.55)/.45);
      // Raise the actual fist above the hood, then drive it forward.
      // The air strike holds the fist high while the cord circles it.
      const hand=k<.55?whipHandMix(idleHand,raised,lift):whipHandMix(raised,front,drive);
      const angle=k<.55?whipMix(idleAngle,startAngle,lift):whipMix(startAngle,air?0:endAngle,drive);
      return make(hand,angle,whipSmooth((k-.66)/.34),lift*(1-drive),0,false,air?whipMix(1,.24,lift):1);
    }
    if(t<=d.a1){
      const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)),settle=whipSmooth(k);
      if(air)return make([raised[0]+Math.sin(k*2*Math.PI)*1.6,raised[1]+(1-Math.cos(k*2*Math.PI))*.9],k*2*Math.PI,1,0,.65,true,.24);
      return make([front[0]-1.2*settle,front[1]+.6*settle],endAngle+.045*settle,1,0,1-settle,true);
    }
    const k=whip01((t-d.a1)/Math.max(1,(d.dur||d.a1+120)-d.a1)),rel=whipSmooth(k);
    return make(whipHandMix(air?raised:[front[0]-1.2,front[1]+.6],idleHand,rel),
      whipMix(air?endAngle:endAngle+.045,air?idleAngle+Math.PI*2:idleAngle,rel),1-rel,0,0,false,air?whipMix(.24,1,rel):1);
  }
  // Directional moves still have their distinct targets. Normal combo
  // strikes never swing over the head.
  const aimedUp=d.id==='up', aimedDown=d.id==='crouch';
  const target=aimedUp?-.88:aimedDown?.17:.035;
  const back=[-9,-4.2],backAngle=2.65;
  const front=[16.8,aimedUp?-11.5:aimedDown?-3.4:-7.6];
  if(t<d.a0){
    const k=whip01(t/Math.max(1,d.a0)),draw=whipSmooth(k/.48),drive=whipSmooth((k-.48)/.52);
    const hand=whipHandMix(whipHandMix(idleHand,back,draw),front,drive);
    const angle=whipMix(whipMix(idleAngle,backAngle,draw),target,drive);
    return {hand,angle,extension:whipSmooth((k-.63)/.37),draw:draw*(1-drive),bend:0,snap:0,sway:0,active:false};
  }
  if(t<=d.a1){
    const k=whip01((t-d.a0)/Math.max(1,d.a1-d.a0)), settle=whipSmooth(k);
    return {hand:[front[0]-1.2*settle,front[1]+.6*settle],angle:target+.045*settle,
      extension:1,draw:0,bend:0,snap:1-settle,sway:0,active:true};
  }
  const k=whip01((t-d.a1)/Math.max(1,(d.dur||d.a1+120)-d.a1)),rel=whipSmooth(k);
  return {hand:whipHandMix([front[0]-1.2,front[1]+.6],idleHand,rel),
    angle:whipMix(target+.045,idleAngle,rel),extension:1-rel,draw:0,bend:0,snap:0,sway:0,active:false};
}
// The hand leads; each successive joint follows an earlier wrist direction.
// No underlying Bezier cord: this articulated polyline is the weapon itself.
export function whipMotion(atk,ang,ext,len,runPhase=0,running=false){
  return {...whipHandMotion(atk,ang,ext,len,runPhase,running),
    def:atk?.def||null,time:atk?.t||0,runPhase,running};
}
const WHIP_JOINTS=20;
export function whipChain(hx,hy,ang,len,motion){
  const m=motion||{extension:0,draw:0,sway:0};
  const flat=m.flat||1,extension=whip01(m.extension||0),span=Math.max(0,len-4),step=m.def?span/WHIP_JOINTS:Math.min(4,span);
  const A=[hx+Math.cos(ang)*4,hy+Math.sin(ang)*4*flat],nodes=[A];
  // At rest the extra chain is gathered at the grip; feed it out as the wrist
  // drives. Every exposed link has its own orientation and a bounded length.
  const exposed=whipMix(Math.min(span,18),span,extension);
  const air=m.style==='helicopter',spin=m.style==='spin',over=m.style==='overhand';
  for(let i=0;i<WHIP_JOINTS;i++){
    const u=(i+.5)/WHIP_JOINTS;
    const lag=(air||spin?58:over?48:44)*u;
    const delayed=m.def?whipHandMotion({def:m.def,t:Math.max(0,m.time-lag)},0,0,len):m;
    // At the end of the windup, the proximal links snap forward before the tip.
    // During recovery the tip keeps moving after the hand starts to relax.
    const slack=1-whip01(delayed.extension||0);
    const phase=m.running?(m.runPhase||0)-u*2.3:0;
    const hang=1.58+(m.running?.36+.29*Math.sin(phase):.12)+.19*Math.sin(u*Math.PI);
    const drawAngle=delayed.angle??ang;
    let a=m.def?whipMix(hang,drawAngle,1-slack*.78):whipMix(hang,drawAngle,extension);
    if(m.def&&delayed.draw>0){
      // Load the tail behind the hand before the forward crack.
      const back=over?-2.55:2.62;
      a=whipMix(a,back,whip01(delayed.draw)*(.35+.55*u));
    }
    if(m.def&&extension>0){
      const t=m.time-m.def.a0,travel=t/Math.max(1,m.def.a1-m.def.a0);
      const envelope=Math.max(0,1-Math.abs(travel-.25)/.8);
      const wave=Math.sin((travel*1.4-u)*Math.PI*2)*.20*u*envelope;
      a+=wave;
    }
    const l=Math.max(0,Math.min(step,exposed-i*step)),last=nodes[nodes.length-1];
    nodes.push([last[0]+Math.cos(a)*l,last[1]+Math.sin(a)*l*flat]);
  }
  const D=nodes[nodes.length-1];
  const point=u=>{
    const n=whip01(u)*Math.min(WHIP_JOINTS,step>0?exposed/step:0),j=Math.min(WHIP_JOINTS-1,Math.floor(n));
    return whipHandMix(nodes[j],nodes[j+1],n-j);
  };
  return {A,D,nodes,point};
}
// World-space chain follows the same fitted grip and body transforms as drawHero.
export function whipWorldPose(p,d,time,len){
  const m=whipMotion({def:d,t:time},0,0,len),ext=p.moveExt?p.moveExt(d,time):0;
  const [hx,hy]=reachableHand([SHOULDER.x-1+ext*.3,SHOULDER.y-3.5],m.hand);
  const curve=whipChain(hx,hy,m.angle,len,m),angle=(p.lean||0)+(p.flip>0?(1-p.flip)*Math.PI*2:0);
  const c=Math.cos(angle),s=Math.sin(angle),sq=p.squash||0,upY=(p.crouchAmt||0)*11.5-LIFT;
  const points=[];
  for(let i=0;i<=WHIP_JOINTS*2;i++){
    const j=Math.min(WHIP_JOINTS-1,Math.floor(i/2)),[x,y0]=whipHandMix(curve.nodes[j],curve.nodes[j+1],i/2-j),y=y0+upY;
    const rx=(c*x-s*y)*(1+sq*.22),ry=19+(s*x+c*y-19)*(1-sq*.22);
    points.push(p.x+p.dir*rx,p.y+ry);
  }
  return {x:p.x,y:p.y,a:m.angle+angle,time,points};
}
let CARRY = null;   // actual visual weapon origin for the current draw
function weaponBase(ctx, w, ang, len, live, heavy, pull = 0, lash = null) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const R = reachAt(ang), hx = CARRY ? CARRY[0] : SHOULDER.x + c * R, hy = CARRY ? CARRY[1] : SHOULDER.y + s * R;
  if (isRanged(w.type)) { drawRangedWeapon(ctx, w, ang, hx, hy, pull, live); return { hx, hy }; }
  ctx.lineCap = 'round';
  if (MELEE_DRAW[w.type]) { const curve = MELEE_DRAW[w.type](ctx, w, c, s, hx, hy, len, live, heavy, lash); return { hx, hy, curve }; }
  if (w.type === 'scythe') {
    // shaft runs through the hand, curved blade at the far end bending back
    ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - c * 14, hy - s * 14); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke();
    const tx = hx + c * len, ty = hy + s * len, back = ang + EDGE * Math.PI / 2;
    ctx.save();
    if (FLAT < 1) { ctx.translate(tx, ty); ctx.rotate(ang); ctx.scale(1, FLAT); ctx.rotate(-ang); ctx.translate(-tx, -ty); }   // blade lying flat (spinning): seen edge-on
    ctx.fillStyle = live ? '#f4fbff' : w.blade;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 18 + c * 6, ty + Math.sin(back) * 18 + s * 6, tx + Math.cos(back) * 24 - c * 14, ty + Math.sin(back) * 24 - s * 14);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 12 + c * 1, ty + Math.sin(back) * 12 + s * 1, tx - c * 3, ty - s * 3);
    ctx.closePath(); ctx.fill(); ctx.restore();
    return { hx, hy };
  }
  ctx.save();
  if (live || w.glow) {           // glow as a wide faint stroke (shadowBlur is very slow on iPhones)
    ctx.strokeStyle = w.glow || '#ffaa00'; ctx.globalAlpha *= live ? .35 : .22; ctx.lineWidth = live ? 9 : 6;
    ctx.beginPath(); ctx.moveTo(hx + c * 3, hy + s * 3); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke(); ctx.globalAlpha /= live ? .35 : .22;
  }
  ctx.strokeStyle = live ? '#fff4e0' : w.blade; ctx.lineWidth = heavy ? 4 : w.type === 'daggers' ? 2.6 : 3;
  ctx.beginPath(); ctx.moveTo(hx + c * 3, hy + s * 3); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
  const gw = w.type === 'daggers' ? 3 : 5;
  ctx.beginPath(); ctx.moveTo(hx + c * 3 - s * gw, hy + s * 3 + c * gw); ctx.lineTo(hx + c * 3 + s * gw, hy + s * 3 - c * gw); ctx.stroke();
  ctx.strokeStyle = '#3a2a1a';
  ctx.beginPath(); ctx.moveTo(hx - c * 3, hy - s * 3); ctx.lineTo(hx + c * 2, hy + s * 2); ctx.stroke();
  return { hx, hy };
}

function slashTrail(ctx, p, w, ang, len, piv = SHOULDER, arm = ARM, ext = 0) {
  const a = p.atk; if (!a || a.def.id === 'plunge' || a.def.shot || a.t < a.def.a0) return;
  const d = a.def, sg = Math.sign(d.to - d.from), start = d.from - sg * .4;
  const fade = a.t <= d.a1 ? 1 : Math.max(0, 1 - (a.t - d.a1) / 120);
  if (fade <= 0) return;
  if (w.type === 'gauntlets') { punchTrail(ctx, w, ang, piv, arm, ext, fade, d); return; }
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
  if(w.look?.mix){const L=w.look;for(const [j,fx,col,scale] of [[0,L.el,L.elCol,L.mix.element],[1,soulElement(L.soulId),[L.soul,'#fff'],L.mix.soul]]){const rr=rO-3-j*5;for(let i=0;i<5;i++){const b=tail+(ang-tail)*i/4;elemBit(ctx,fx,col,SHOULDER.x+Math.cos(b)*rr,SHOULDER.y+Math.sin(b)*rr,(i*.21+performance.now()*.002)%1,i+j*5,performance.now(),Math.cos(b),Math.sin(b),scale);}}}
  ctx.restore();
}

// ── spell casting ─────────────────────────────────
// Each skill has its own arm motion (wind-up → release) and hand shape. k runs 0 → 1 over the cast.
export const CAST_MS = 420;
const ease = t => 1 - (1 - t) * (1 - t);
function castPose(id, k) {
  const wind = Math.min(1, k / .3), rel = ease(Math.max(0, Math.min(1, (k - .3) / .25)));   // 0..30% wind-up, then snap out
  const mix = (a, b) => a + (b - a) * rel;
  const glow = k < .3 ? wind * .5 : 1 - Math.max(0, (k - .7) / .3);
  switch (id) {
    case 'fire':      return { a: mix(.9, -.05), reach: mix(6, 12), hand: rel > .5 ? 'palm' : 'fist', glow };          // palm thrust
    case 'bone':
    case 'skull':     return { a: mix(-2.5, -.15), reach: 12, hand: rel > .6 ? 'palm' : 'fist', glow: glow * .6 };     // overhand throw
    case 'lightning': return { a: mix(.6, -.4), reach: mix(7, 12), hand: 'point', glow };                               // point the finger
    case 'ice':       return { a: mix(-1.5, .9), reach: 12, hand: 'palm', glow };                                        // slam the palm down
    case 'blood':     return { a: mix(.8, -1.5), reach: mix(7, 12), hand: 'fist', glow };                               // fist raised high
    case 'bat':       return { a: mix(.6, -.85), reach: 12, hand: 'claw', glow };                                        // sweep up and out
    case 'drain':     return { a: -.08, reach: k < .55 ? mix(7, 12) : 12 - (k - .55) * 9, hand: 'claw', glow };         // grasp, then pull back
    case 'ghost':     return { a: mix(.7, -1.05), reach: mix(7, 8), hand: 'palm', glow: glow * .7 };                    // hand before the face
    case 'shadow':    return { a: mix(2.4, -.3), reach: 12, hand: 'palm', glow: glow * .5 };                            // cloak sweep
    default:          return { a: mix(.6, -.1), reach: 12, hand: 'palm', glow };
  }
}
function gesture(ctx, h, pose, col) {
  const c = Math.cos(pose.a), s = Math.sin(pose.a), nx = -s, ny = c;
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  const finger = (o, l, bend = 0) => {
    const bx = h[0] + c * 1.6 + nx * o, by = h[1] + s * 1.6 + ny * o, ca = Math.cos(pose.a + bend), sa = Math.sin(pose.a + bend);
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + ca * l, by + sa * l); ctx.stroke();
  };
  if (pose.hand === 'fist') { ctx.beginPath(); ctx.arc(h[0] + c * .6, h[1] + s * .6, 2.6, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.beginPath(); ctx.arc(h[0], h[1], 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = .9;
  if (pose.hand === 'palm') { finger(-1.2, 2.8, -.25); finger(-.4, 3.2); finger(.4, 3.1); finger(1.2, 2.6, .25); finger(-1.8, 1.8, -1.1); }   // spread hand + thumb
  else if (pose.hand === 'point') { finger(-.3, 4.2); ctx.beginPath(); ctx.arc(h[0] + c * 1.4 + nx * .8, h[1] + s * 1.4 + ny * .8, 1.3, 0, Math.PI * 2); ctx.fill(); }   // index out, rest curled
  else if (pose.hand === 'claw') { for (const o of [-1.2, -.2, .8]) finger(o, 2.6, .7); finger(-1.8, 1.8, -.9); }   // fingers hooked
}

// p: hero state, including the transient Stone Saint pose.
// kit: resolved loadout { look, gear }
// A horizontal spin seen slightly from the side: a flat ring around the body at blade height. The blade's path so
// far is a bright sweep with a fading tail; the half of the ring behind the body is drawn first, the near half after.
function spinRing(ctx, sx, y, w, k, atk, front, dir) {
  // the blade points 'forward' while the body turns: on screen it sits at x = cos(2πk), so the ring angle is 2πk
  const live = atk.t >= atk.def.a0 * .7, rx = 50, ry = 9, cy = y - 7, head = k * Math.PI * 2, tail = Math.min(Math.PI * 1.6, k * Math.PI * 2 + .4);
  if (!live) return;
  const col0 = (w.trail && w.trail[0]) || '#cfe8ff', col1 = (w.trail && w.trail[1]) || '#ffffff';
  ctx.save(); ctx.translate(sx, 0); ctx.scale(dir, 1); ctx.translate(-sx, 0); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const N = 26;
  for (let i = 0; i < N; i++) {                                   // the swept band, brightest at the blade
    const a0 = head - tail * (i + 1) / N, a1 = head - tail * i / N, mid = (a0 + a1) / 2;
    if ((Math.sin(mid) > 0) !== front) continue;                  // sin > 0: the half nearer the viewer
    const f = 1 - i / N;
    ctx.globalAlpha = .65 * f * (front ? 1 : .55); ctx.strokeStyle = i < 3 ? col1 : col0; ctx.lineWidth = 2 + 5 * f;
    ctx.beginPath(); ctx.ellipse(sx, cy, rx, ry, 0, a0, a1); ctx.stroke();
  }
  ctx.globalAlpha = front ? .18 : .1; ctx.strokeStyle = col0; ctx.lineWidth = 1;   // the full circle the blade will cover, faint
  ctx.beginPath(); ctx.ellipse(sx, cy, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Render existing body parts in a tucked pose, not a solid overlay.
export function stoneCurl(t){
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  return {curl:t<1180?smooth(t/240):1-smooth((t-1180)/250),stone:t<1180?smooth(t/330):1-smooth((t-1180)/180)};
}
function stoneColor(v,k){
  if(typeof v!=='string'||!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v))return v;
  const s=v.length===4?v.slice(1).split('').map(x=>x+x).join(''):v.slice(1),rgb=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));
  const gray=Math.min(234,76+(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114)*.68);
  return '#'+rgb.map((n,i)=>Math.max(0,Math.min(255,Math.round(n+(gray+[6,3,-3][i]-n)*k))).toString(16).padStart(2,'0')).join('');
}
const stonePalette=(o,k)=>Object.fromEntries(Object.entries(o).map(([key,v])=>[key,stoneColor(v,k)]));
function drawStoneHero(ctx,sx,y,p,kit,shadow){
  const {curl:q,stone:k}=stoneCurl(p.stonePose.t),mix=(a,b)=>a+(b-a)*q,look=stonePalette(kit.look,k),gear=kit.gear;
  const chest=stonePalette(gear.chest,k),boots=stonePalette(gear.feet,k),head=stonePalette(gear.head,k),gloves=stonePalette(gear.hands,k),cloak=stonePalette(gear.cloak,k);
  FEMALE=look.body==='female';HAND_BIG=false;
  ctx.save();
  if(shadow){ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(sx,y+20,12+q*2,3,0,0,Math.PI*2);ctx.fill();}
  ctx.translate(sx,y);ctx.scale(p.dir,1);
  const hipY=mix(4.6-LIFT,12),bodyY=mix(-LIFT,6);
  if(cloak.color){ctx.fillStyle=cloak.color;ctx.beginPath();ctx.moveTo(-5,bodyY-14);ctx.quadraticCurveTo(-18,bodyY+5,-11,19);ctx.lineTo(2,19);ctx.lineTo(6,bodyY-10);ctx.closePath();ctx.fill();}
  armTo(ctx,[-4,bodyY-10],[mix(-4,6),mix(5,10)],shade(chest.body,.7),shade(gloves.color,.8),3.4,false,[mix(-7,-2),mix(1,14)]);
  leg(ctx,[-2.6,hipY],[mix(-4,-4),19],shade(boots.pants,.75),boots,.7,3.9);
  ctx.save();ctx.translate(mix(0,-2),bodyY);ctx.rotate(mix(0,.65));torso(ctx,chest,0);
  ctx.save();ctx.translate(mix(0,2),mix(0,4));ctx.rotate(mix(0,.36));ctx.translate(.6,-14);ctx.scale(HEAD_S,HEAD_S);ctx.translate(-.6,14);
  hairBack(ctx,look,head.kind);face(ctx,look,20,0,head.kind==='hood');
  if(head.kind==='crown'){hairFront(ctx,look,head.kind);headGear(ctx,head,false);}else{headGear(ctx,head,false);hairFront(ctx,look,head.kind);}
  if(head.kind==='hood')hairOverHood(ctx,look);
  ctx.restore();ctx.restore();
  leg(ctx,[2.6,hipY],[mix(4,2),19],boots.pants,boots,1,4.1);
  armTo(ctx,[mix(2,4),bodyY-10],[mix(5,10),mix(7,8)],shade(chest.body,1.15),gloves.color,3.8,false,[mix(5,12),mix(0,1)]);
  if(k>.02){ctx.save();ctx.globalAlpha=k*.6;ctx.strokeStyle='#675e58';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(-3,bodyY-2);ctx.lineTo(0,bodyY+1);ctx.lineTo(-2,bodyY+4);ctx.moveTo(9,10);ctx.lineTo(7,13);ctx.lineTo(9,16);ctx.stroke();ctx.restore();}
  ctx.restore();
}
export function drawHero(ctx, sx, y, p, kit, { shadow = true } = {}) {
  if(kit?.evolution){const {id,col}=kit.evolution;ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(sx,y+23,17,4,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.7;
  if(id==='light'){ctx.beginPath();ctx.ellipse(sx,y-28,10,3,0,0,Math.PI*2);ctx.stroke();}
  else if(id==='dark'){for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(sx+side*8,y-20);ctx.lineTo(sx+side*17,y-30);ctx.lineTo(sx+side*13,y-10);ctx.stroke();}}
  else{ctx.beginPath();ctx.arc(sx,y-26,5,0,Math.PI*2);ctx.stroke();}
  ctx.restore();}
  if(p.stonePose){drawStoneHero(ctx,sx,y,p,kit,shadow);return;}
  const { look, gear } = kit, W = p.wraith;
  FEMALE = look.body === 'female';
  HAND_BIG = gear.weapon?.type === 'gauntlets';
  const w = gear.weapon, chest = gear.chest, cloak = gear.cloak, head = gear.head;
  ctx.save();
  ctx.globalAlpha = W ? (.5 + Math.sin(p.animT * .4) * .3) : 1;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, y + 20, 12 + p.squash * 4, 3, 0, 0, Math.PI * 2); ctx.fill(); }
  // a full-circle sweep (scythe finisher / air spin): the whole body turns around once with the blade held out
  const sp = p.atk && w.type === 'scythe' && p.atk.def.to - p.atk.def.from > 5.5 ? p.atk : null;
  const spinK = sp ? Math.min(1, Math.max(0, (sp.t - sp.def.a0 * .7) / (sp.def.a1 - sp.def.a0 * .7))) : 0;
  if (sp) spinRing(ctx, sx, y, w, spinK, sp, false, p.dir);              // back half of the ring, behind the body
  ctx.translate(sx, y); ctx.scale(p.dir * (sp ? Math.cos(spinK * Math.PI * 2) || .01 : 1), 1);
  const sq = p.squash; ctx.translate(0, 19); ctx.scale(1 + sq * .22, 1 - sq * .22); ctx.translate(0, -19);
  if (p.flip > 0) ctx.rotate((1 - p.flip) * Math.PI * 2);
  ctx.rotate(p.lean);
  if (p.hang) ctx.translate(0, 17.5);                           // hanging: the body drops below the ledge so the hands grip its edge

  const run = p.onGround && Math.abs(p.vx) > .8 && !p.atk, ph = p.runPhase;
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
  else if (p.atk) { f1 = [-8, 19]; f2 = [8, 19]; }
  else { f1 = [-4, 19]; f2 = [4, 19]; }
  if (cr > .01 && p.onGround && !run) { f1 = [f1[0] + (8 - f1[0]) * cr, 19]; f2 = [f2[0] + (-6.5 - f2[0]) * cr, 19]; }   // wide, low stance
  const pants = W ? 'rgba(80,110,200,.5)' : gear.feet.pants, boots = W ? 'rgba(80,110,200,.5)' : gear.feet.color;
  const sleeve = W ? 'rgba(80,110,200,.5)' : chest.body, glove = W ? 'rgba(120,150,230,.6)' : gear.hands.color;
  let ang = sp ? .25 : p.swordAngle();   // spinning: the scythe stays out in front while the body turns
  const offAng = p.offAngle ? p.offAngle() : null, offExt = p.offExt ? p.offExt() : 0, ext = p.mainExt ? p.mainExt() : 0;
  const offLive = p.atk && p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1;
  const len = p.atk ? p.atk.def.blade : (REST[w.type] || REST.sword).len;
  const upper = fn => { ctx.save(); ctx.translate(0, upY - LIFT); fn(); ctx.restore(); };
  const headSpace = fn => { ctx.save(); ctx.translate(.6, -14); ctx.scale(HEAD_S, HEAD_S); ctx.translate(-.6, 14); fn(); ctx.restore(); };

  // Compute the unchanged weapon transform before drawing the far arm.
  const casting = p.castT > 0 || !!p.hang;
  const ready = !p.atk && !p.dashing && !p.plunging && !casting && !p.hang && !p.cling
    && !p.climb && !p.guarding && !p.crouching && p.onGround ? READY_HOLD[w.type] : null;
  const hold = ready || (!p.atk && !p.dashing && !p.plunging && !casting && !p.hang && !p.cling && HOLD[w.type] && !(HOLD[w.type].idleOnly && (run || !p.onGround)) ? HOLD[w.type] : null);
  const carry = !!hold;
  if (hold) ang = (run && hold.runAng !== undefined ? hold.runAng : hold.ang) + (run ? Math.sin(ph) * .06 : breath * .02);
  const c = Math.cos(ang), sn = Math.sin(ang);
  const RA=reachAt(ang);
  let hx=carry?hold.hand[0]:SHOULDER.x+c*RA+ext, hy=carry?hold.hand[1]+(p.onGround?0:-.6):SHOULDER.y+sn*RA;
  const mounted = w.type==='bazooka' && !casting && !p.hang && !p.cling && !p.climb && !p.dashing && !p.plunging;
  if(mounted) [hx,hy]=bazookaMount(ang);
  const lash = w.type==='whip' && !casting && !p.hang && !p.cling && !p.dashing && !p.plunging
    ? whipMotion(p.atk,ang,ext,len,ph,run) : null;
  if(lash && (p.atk || ready)){
    ang=lash.angle+(p.atk?0:run?Math.sin(ph)*.06:breath*.02);
    hx=lash.hand[0];hy=lash.hand[1];
  }
  const twoHand = TWO_HAND[w.type] !== undefined && !casting && !p.hang && !p.cling;
  const nearSh = [SHOULDER.x - 1 + ext * .3, SHOULDER.y - 3.5];
  const farSh = [FAR_SHOULDER.x, FAR_SHOULDER.y];
  const pull = p.atk && p.atk.def.shot ? (p.atk.t < p.atk.def.a0 ? Math.min(1, p.atk.t / p.atk.def.a0) : 0) : 0;
  let grip = twoHand ? twoHandPose(w.type, hx, hy, ang, len, nearSh, farSh, headY, carry)
    : !casting && !p.hang && !p.cling && !p.dashing && !p.plunging
      ? rangedGripPose(w.type, hx, hy, ang, pull, !!p.atk) : null;
  // Preserve the original weapon position unless its lead grip exceeds
  // anatomical reach. In that case translate the visual weapon minimally.
  const lead=grip?grip.near:[hx,hy], fitted=reachableHand(nearSh,lead);
  const adjustX=fitted[0]-lead[0],adjustY=fitted[1]-lead[1];
  hx+=adjustX;hy+=adjustY;
  if(grip)grip={near:fitted,far:reachableSupport(farSh,fitted,[grip.far[0]+adjustX,grip.far[1]+adjustY])};

  // cloak hangs from the shoulders and reacts to speed and falling
  if (cloak.color) upper(() => {
    const drag = Math.min(14, Math.abs(p.vx) * 2.6 + (p.dashing ? 8 : 0));
    const capeY = (p.gliding ? -6 : 21) + LIFT - upY - Math.max(0, Math.min(10, p.vy)) * 1.3 + Math.sin(p.animT * .18) * 1.2 + (idle ? breath * .6 : 0);
    ctx.save(); if (cloak.alpha) ctx.globalAlpha *= cloak.alpha;
    ctx.fillStyle = W ? 'rgba(100,150,255,.35)' : cloak.color;
    ctx.beginPath(); ctx.moveTo(7, -15); ctx.lineTo(8, 14 + LIFT);
    ctx.quadraticCurveTo(-2, 23, -13 - drag + Math.sin(p.animT * .2) * 2, capeY);
    ctx.quadraticCurveTo(-19 - drag * .6, 2, -9, -15); ctx.closePath(); ctx.fill();
    if (cloak.lining) { ctx.strokeStyle = cloak.lining; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.restore();
  });

  // far arm swings opposite the near leg; holds the second dagger
  const offFront = w.type === 'gauntlets' && p.atk && p.atk.def.off;     // a cross / rear uppercut comes across the front of the body
  // boxer's guard: with gauntlets and nothing else going on, both fists come up to the chin
  const boxGuard = w.type === 'gauntlets' && !p.atk && !p.dashing && !p.plunging && !casting && !p.guarding && !p.climb && !p.cling;
  const bob = boxGuard ? Math.sin(p.animT * .09) * .6 : 0;
  const farArm = (front, grip) => upper(() => {
    let a;
    if (p.dashing) a = 2.6; else if (p.plunging) a = .4; else if (!p.onGround) a = p.vy < 0 ? .5 : 1.0;
    else if (offAng !== null) a = offAng;
    else if (p.atk) a = 2.3; else if (run) a = 1.57 - Math.sin(ph) * .75; else a = 1.66 + breath * .05;
    const sh=[FAR_SHOULDER.x,FAR_SHOULDER.y], root=front?[sh[0]+2.5,sh[1]+.6]:sh;
    const restOff=ready && w.type==='daggers' ? [ready.offHand[0],ready.offHand[1]+(run?Math.sin(ph)*.55:breath*.2)] : null;
    const hand=reachableHand(root,grip||(boxGuard?[5.5,-9.5+bob]:restOff||[sh[0]+Math.cos(a)*reachAt(a,HIT_FAR_ARM)+offExt,sh[1]+Math.sin(a)*reachAt(a,HIT_FAR_ARM)+.5]));
    const darkSleeve = W ? sleeve : shade(chest.body, grip ? .9 : front ? 1.15 : .65);
    armTo(ctx, root, hand, darkSleeve, W ? glove : shade(gear.hands.color, front ? 1 : .7), front ? 3.7 : 3.4,
      false, (restOff || boxGuard) ? tuckedElbow(root,hand,false,headY) : null);
    if (w.type === 'gauntlets') fist(ctx, w, hand[0], hand[1], offAng !== null && offLive, boxGuard ? -.55 : Math.atan2(hand[1] - sh[1], hand[0] - sh[0]));
    if (w.type === 'daggers') {
      const oa = offAng !== null ? offAng : restOff ? ready.offAng+(run?Math.sin(ph)*.06:0) : ang + (p.atk ? .9 : .5), c = Math.cos(oa), s = Math.sin(oa);
      ctx.strokeStyle = offAng !== null && offLive ? '#fff4e0' : w.blade; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hand[0] + c * 2, hand[1] + s * 2); ctx.lineTo(hand[0] + c * OFF_DAGGER, hand[1] + s * OFF_DAGGER); ctx.stroke();
    }
  });
  // BACK LAYER: the support arm is physically behind the body and head.
  // Do not draw it again in the foreground. Mirroring the sprite preserves depth.
  if (grip && grip.far) upper(() => {
    armTo(ctx, farSh, grip.far, W ? sleeve : shade(chest.body, .65),
      W ? glove : shade(gear.hands.color, .7), 3.4, false, tuckedElbow(farSh, grip.far, false, headY));
  });
  else if (!casting && !offFront) farArm(false);

  leg(ctx, [FEMALE ? -2.6 : -2, 4.6 - LIFT + cr * 11.5], [f2[0] - 1, f2[1]], W ? pants : shade(pants, .55), W ? null : gear.feet, .6, FEMALE ? 3.7 : 3.9);
  leg(ctx, [FEMALE ? 2.6 : 2, 4.6 - LIFT + cr * 11.5], [f1[0] + 1, f1[1]], W ? pants : shade(pants, 1.35), W ? null : gear.feet, 1, FEMALE ? 3.9 : 4.1);

  ctx.save(); ctx.translate(0, upY - LIFT);
  torso(ctx, W ? { ...chest, body: sleeve, light: sleeve } : chest, breath);
  // Shoulder-mounted tube is above the armor but behind the head.
  if(mounted){
    if(!W) pauldron(ctx,chest,FEMALE?1.2:1.6,-12.2,1);
    CARRY=[hx,hy];
    const firing=p.atk && !p.atk.def.off && p.atk.t>=p.atk.def.a0 && p.atk.t<=p.atk.def.a1;
    ctx.save();weapon(ctx,w,ang,len,firing,p.atk&&p.atk.def.heavy,pull);ctx.restore();
    CARRY=null;
  }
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

  // spell arm: the off hand swings to the front of the body, reaches out fully and makes the skill's gesture
  if (casting) {
    const pose = p.hang ? { a: -1.05, reach: 13, hand: 'claw', glow: 0 } : (p.castForm ? formPose(p.castForm, 1 - Math.max(0, p.castT) / CAST_MS, ease) : castPose(p.castId, 1 - Math.max(0, p.castT) / CAST_MS));   // hanging: the off hand grips the ledge
    const sh = [.5, -11.6], hand = [sh[0] + Math.cos(pose.a) * pose.reach, sh[1] + Math.sin(pose.a) * pose.reach];
    (() => { armTo(ctx, sh, hand, W ? sleeve : shade(chest.body, 1.45), W ? glove : gear.hands.color, 3.6, true); gesture(ctx, hand, pose, W ? glove : gear.hands.color); })();
    if (!W) (() => {                                                          // spell light in the hand
      const k = pose.glow, r = 3 + k * 5, col = p.castCol || '#ffffff', gx = hand[0] + Math.cos(pose.a) * 2.5, gy = hand[1] + Math.sin(pose.a) * 2.5;
      if (k <= 0) return;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r * 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    })();
  }

  if (!(p.atk && p.atk.def.off) && !sp && w.type !== 'whip') slashTrail(ctx, p, w, ang, len, SHOULDER, reachAt(ang), ext);   // a spin draws its own ring
  if (offAng !== null) slashTrail(ctx, p, w, offAng, OFF_DAGGER, FAR_SHOULDER, reachAt(offAng, HIT_FAR_ARM), offExt);
  if (p.plunging) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,200,100,.6)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -30); ctx.lineTo(i * 8, -52 - Math.random() * 12); ctx.stroke(); }
    ctx.restore();
  }
  // Shoulder armor belongs to the body layer, below held weapons. Keep the
  // existing gauntlet-only shoulder overlay for punch poses.
  if (!W && !mounted && w.type !== 'gauntlets') pauldron(ctx, chest, FEMALE ? 1.2 : 1.6, -12.2, 1);
  // weapon arm (upper arm + forearm), weapon and foreground grip
  // two-handers at rest: the hands stay in front of the body and the weapon is set at its own angle (arm and weapon
  // point different ways, so the long arm doesn't fling the hands over the head).
  //   greatsword: on the shoulder · scythe: diagonal, blade up and forward · axe: low across the body, head down
  CARRY = [hx, hy];
  const live = p.atk && !p.atk.def.off && ((p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1) || p.plunging);
  EDGE = p.atk && p.atk.def.to !== p.atk.def.from ? Math.sign(p.atk.def.to - p.atk.def.from) : 1;
  if (boxGuard) {                                                            // lead fist up at the chin, elbow tucked
    CARRY = null;
    const gh = [9.6, -10.6 - bob], sh=[SHOULDER.x-1,SHOULDER.y-3.5];
    armTo(ctx, sh, gh, W ? sleeve : shade(sleeve, 1.25), glove, 3.8,false,tuckedElbow(sh,gh,true,headY));
    fist(ctx, w, gh[0], gh[1], false, -.5);
  } else {
    FLAT = sp ? .14 : 1;
    if(!mounted){ctx.save(); weapon(ctx, w, ang, len, live, p.atk && p.atk.def.heavy, pull, lash); ctx.restore();} CARRY = null; FLAT = 1;
    if (grip) nearGripArm(ctx, nearSh, grip.near, W ? sleeve : shade(sleeve, 1.25), glove, headY);
    else if(lash && (lash.style==='overhand'||lash.style==='helicopter')) nearGripArm(ctx,nearSh,[hx,hy],W?sleeve:shade(sleeve,1.25),glove,headY);
    else if ((ready && w.type === 'sword') || (lash && (ready || p.atk))) {
      // Keep the sword arm bent at the side rather than thrust out like a
      // fencing stance. The fist stays centered on the existing hilt.
      armTo(ctx,nearSh,[hx,hy],W?sleeve:shade(sleeve,1.25),glove,3.8,false,tuckedElbow(nearSh,[hx,hy],true,headY));
    } else armTo(ctx, nearSh, [hx, hy], W ? sleeve : shade(sleeve, 1.25), glove, 3.8);
  }
  if (!casting && offFront) farArm(true);
  if (!W && w.type === 'gauntlets') pauldron(ctx, chest, FEMALE ? 1.2 : 1.6, -12.2, 1);
  if (!W && head.kind === 'hood') headSpace(() => { ctx.translate(0, headY); hairOverHood(ctx, look); });
  ctx.restore();
  ctx.restore();
  if (sp) spinRing(ctx, sx, y, w, spinK, sp, true, p.dir);               // front half of the ring, over the body
}

// the new melee weapons, drawn along the swing angle from the hand
// a plate gauntlet on the hand, pointing along the forearm (ang): flared cuff, armoured fist, knuckle spikes
function fist(ctx, w, x, y, live, ang = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = w.guard; ctx.beginPath(); ctx.moveTo(-9, -4.6); ctx.lineTo(-2, -3.8); ctx.lineTo(-2, 3.8); ctx.lineTo(-9, 4.6); ctx.closePath(); ctx.fill();   // cuff
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-8.5, -4, 6, 1);
  ctx.fillStyle = live ? '#fff4e0' : w.blade; ctx.beginPath(); ctx.roundRect(-3, -4.2, 8.6, 8.4, 2.4); ctx.fill();   // the fist
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(1.4, -4); ctx.lineTo(1.4, 4); ctx.moveTo(3.6, -4); ctx.lineTo(3.6, 4); ctx.stroke();   // finger plates
  ctx.fillStyle = '#e8e8ec'; for (const k of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(5.4, k - 1.1); ctx.lineTo(7.8, k); ctx.lineTo(5.4, k + 1.1); ctx.closePath(); ctx.fill(); }   // knuckle spikes
  ctx.restore();
}
// punches: fist afterimages along the jab and a burst where it lands (instead of a blade streak)
function punchTrail(ctx, w, ang, piv, arm, ext, fade, d) {
  const c = Math.cos(ang), s = Math.sin(ang), r = arm + ext + 4, tx = piv.x + c * r, ty = piv.y + s * r;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (d.from - d.to > 1.5) {                                                         // uppercut: a rising crescent
    const st = d.from, rr = r + 2, ccw = true;
    ctx.globalAlpha = .55 * fade; ctx.fillStyle = w.trail[0];
    ctx.beginPath(); ctx.arc(piv.x, piv.y, rr, st, ang, ccw); ctx.arc(piv.x, piv.y, rr - 9, ang, st, !ccw); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .9 * fade; ctx.strokeStyle = w.trail[1]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(piv.x, piv.y, rr, Math.max(ang, st - 1.2) + 0, ang, ccw); ctx.stroke();
  }
  if (d.rise) {                                                                      // Rising Dragon: a column of fire under the fist
    const t = performance.now();
    for (let i = 0; i < 7; i++) {
      const k = i / 7, yy = ty + 6 + k * 46, wob = Math.sin(t * .02 + i * 1.7) * 3 * (1 - k);
      ctx.globalAlpha = .55 * fade * (1 - k); ctx.fillStyle = i % 2 ? '#ffb040' : '#ffe8a0';
      ctx.beginPath(); ctx.ellipse(tx + wob, yy, 6 - k * 3, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 1; i <= 3; i++) {                                                     // speed ghosts behind the fist
    const k = r - i * 5.5; ctx.globalAlpha = .28 * fade * (1 - i / 4); ctx.fillStyle = w.trail[0];
    ctx.beginPath(); ctx.arc(piv.x + c * k, piv.y + s * k, 4.6 - i * .6, 0, Math.PI * 2); ctx.fill();
  }
  const R = (d.heavy ? 11 : 7) * (1.25 - fade * .5);                                 // impact burst
  ctx.globalAlpha = .75 * fade; ctx.strokeStyle = w.trail[1]; ctx.lineWidth = d.heavy ? 2.4 : 1.6;
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = ang + (i - 3.5) * .42, r0 = R * .45, r1 = R * (i % 2 ? .8 : 1.15); ctx.moveTo(tx + c * 3 + Math.cos(a) * r0, ty + s * 3 + Math.sin(a) * r0); ctx.lineTo(tx + c * 3 + Math.cos(a) * r1, ty + s * 3 + Math.sin(a) * r1); } ctx.stroke();
  ctx.globalAlpha = .45 * fade; ctx.fillStyle = w.trail[0]; ctx.beginPath(); ctx.arc(tx + c * 3, ty + s * 3, R * .5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
const MELEE_DRAW = {
  greatsword(ctx, w, c, s, hx, hy, len, live, heavy) {
    if (live) { ctx.save(); ctx.strokeStyle = '#ffaa44'; ctx.globalAlpha *= .3; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(hx + c * 6, hy + s * 6); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = live ? '#fff4e0' : w.blade;
    const px = -s, py = c, W = 3.4;
    ctx.beginPath(); ctx.moveTo(hx + c * 5 + px * W, hy + s * 5 + py * W); ctx.lineTo(hx + c * (len - 6) + px * W, hy + s * (len - 6) + py * W); ctx.lineTo(hx + c * len, hy + s * len);
    ctx.lineTo(hx + c * (len - 6) - px * W, hy + s * (len - 6) - py * W); ctx.lineTo(hx + c * 5 - px * W, hy + s * 5 - py * W); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(hx + c * 7, hy + s * 7); ctx.lineTo(hx + c * (len - 7), hy + s * (len - 7)); ctx.stroke();
    ctx.strokeStyle = w.guard; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(hx + c * 4 - px * 8, hy + s * 4 - py * 8); ctx.lineTo(hx + c * 4 + px * 8, hy + s * 4 + py * 8); ctx.stroke();
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx - c * 7, hy - s * 7); ctx.lineTo(hx + c * 3, hy + s * 3); ctx.stroke();
    if (heavy && live) { ctx.fillStyle = '#ffcc66'; ctx.beginPath(); ctx.arc(hx + c * len, hy + s * len, 2.5, 0, Math.PI * 2); ctx.fill(); }
  },
  spear(ctx, w, c, s, hx, hy, len, live) {
    ctx.strokeStyle = w.guard; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx - c * 18, hy - s * 18); ctx.lineTo(hx + c * (len - 8), hy + s * (len - 8)); ctx.stroke();
    const px = -s, py = c, tx = hx + c * len, ty = hy + s * len;
    ctx.fillStyle = live ? '#fff4e0' : w.blade;
    ctx.beginPath(); ctx.moveTo(tx + c * 3, ty + s * 3); ctx.lineTo(tx - c * 7 + px * 3.4, ty - s * 7 + py * 3.4); ctx.lineTo(tx - c * 12, ty - s * 12); ctx.lineTo(tx - c * 7 - px * 3.4, ty - s * 7 - py * 3.4); ctx.fill();
    ctx.fillStyle = '#8a2a2a'; ctx.fillRect(tx - c * 13 - 1.2, ty - s * 13 - 1.2, 2.4, 2.4);           // a red tassel knot
  },
  axe(ctx, w, c, s, hx, hy, len, live) {
    // a bearded axe: haft through the eye, a narrow neck flaring into a curved bit (edge side), a short poll behind
    ctx.strokeStyle = w.guard; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx - c * 5, hy - s * 5); ctx.lineTo(hx + c * (len + 3), hy + s * (len + 3)); ctx.stroke();
    const px = -s * EDGE, py = c * EDGE, T = [hx + c * (len - 3), hy + s * (len - 3)];
    const P = (a, b) => [T[0] + c * a + px * b, T[1] + s * a + py * b];                 // a: along the haft, b: out to the edge side
    const blade = live ? '#fff4e0' : w.blade;
    ctx.fillStyle = shadeCol(w.blade);                                                    // eye + poll
    ctx.beginPath(); [P(3.5, -1.5), P(3, -4.5), P(-2.5, -4.5), P(-3, -1.5)].forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.fillStyle = blade; ctx.beginPath();
    let q = P(3, 1.5); ctx.moveTo(q[0], q[1]); q = P(7, 6.5); ctx.lineTo(q[0], q[1]);            // neck → upper horn
    const cp = P(1, 13.5), lo = P(-10, 7.5); ctx.quadraticCurveTo(cp[0], cp[1], lo[0], lo[1]);   // the curved cutting edge → beard
    q = P(-3, 1.5); ctx.quadraticCurveTo(...P(-5, 3), q[0], q[1]); ctx.closePath(); ctx.fill();   // beard sweeps back to the neck
    ctx.strokeStyle = live ? '#ffffff' : 'rgba(255,255,255,.55)'; ctx.lineWidth = .9;          // bright edge
    q = P(7, 6.5); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.quadraticCurveTo(cp[0], cp[1], lo[0], lo[1]); ctx.stroke();
  },
  gauntlets(ctx, w, c, s, hx, hy, len, live) { fist(ctx, w, hx + c * 1.5, hy + s * 1.5, live, Math.atan2(s, c)); },
  whip(ctx, w, c, s, hx, hy, len, live, heavy, lash) {
    const ang=Math.atan2(s,c), curve=whipChain(hx,hy,ang,len,lash||(live?{extension:1,angle:ang}:null));
    ctx.strokeStyle=w.guard;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(hx-(curve.A[0]-hx)*.75,hy-(curve.A[1]-hy)*.75);ctx.lineTo(...curve.A);ctx.stroke();
    // Articulated, alternating broad and edge-on links instead of a solid rope.
    const links=curve.nodes;
    ctx.lineCap='round';
    for(let i=1;i<links.length;i++){
      const [ax,ay]=links[i-1],[bx,by]=links[i],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy);
      if(l<.01)continue;
      ctx.save();ctx.translate((ax+bx)/2,(ay+by)/2);ctx.rotate(Math.atan2(dy,dx));
      // One physical link, one material color, in every attack phase.
      ctx.strokeStyle=w.blade;ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(0,0,l*.49,i%2?.65:1.02,0,0,Math.PI*2);ctx.stroke();
      if(i%2===0&&l>2){ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(-l*.27,-.85);ctx.lineTo(l*.27,-.85);ctx.stroke();}
      ctx.restore();
    }
    if(live && lash){
      const k=lash.snap||0;
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.65+.35*k;ctx.fillStyle=(w.trail&&w.trail[0])||'#c89aff';
      ctx.beginPath();ctx.arc(...curve.D,1.1+k*.85,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    return curve.point;
  },
};
const shadeCol = h => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.round(v * .7)); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); };
