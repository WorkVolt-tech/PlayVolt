// Original heavy/swift/spectral missile mutations and impacts, per cast context.
export function shapeSoulMissiles(o,{cast,quake,critChance,critMult,random=Math.random,hitEnemy,setPoison,critText=()=>{},later,echoRing,decorate=()=>{}}) {
  const f = cast.form; if (!f) return [o];
  cast.missiles++; cast.n = (cast.n || 0) + 1;
  const baseDraw = o.draw, baseImpact = o.impact;
  if (f === 'heavy') {
    if (cast.n % 3 === 0) return [];                                       // every third one is folded into the others
    Object.assign(o, { r: o.r * 1.5, vx: o.vx * .8, vy: o.vy * .9, dmg: Math.round(o.dmg * 1.35), heavyForm: true });
    o.impact = function (m, e) { if (baseImpact) baseImpact.call(this, m, e); quake(m.wx, Math.min(m.y, 9999), m.dmg * .3, 70); };
    decorate(o,'heavy',baseDraw);
    return [o];
  }
  if (f === 'swift') {
    const mk = a => { const sp = Math.hypot(o.vx, o.vy), ang = Math.atan2(o.vy, o.vx) + a;
      const m = { ...o, r: o.r * .7, vx: Math.cos(ang) * sp * 1.45, vy: Math.sin(ang) * sp * 1.45, dmg: Math.round(o.dmg * .45), homing: Math.max(o.homing || 0, .08), gravity: (o.gravity || 0) * .5 };
      m.impact = function (mm, e) { if (baseImpact) baseImpact.call(this, mm, e); if (e && !e.dead) { if (random() < critChance()) { const x = Math.round(mm.dmg * (critMult() - 1)); hitEnemy(e,x); critText(e,x); } setPoison(e,{ t: 2500, n: Math.min(3, ((e.poison && e.poison.n) || 0) + 1), d: Math.max(1, Math.round(mm.dmg * .12)), k: 0 }); } };
      decorate(m,'swift',baseDraw);
      return m; };
    return [mk(-.1), mk(.1)];
  }
  // spectral: slower, homing, passes through, then pulses again where it hit
  Object.assign(o, { vx: o.vx * .75, vy: o.vy * .75, r: o.r * 1.2, homing: Math.max(o.homing || 0, .06), pierce: true, passes: 2, dmg: Math.round(o.dmg * .65), gravity: (o.gravity || 0) * .3, life: (o.life || 1400) * 1.3 });
  o.impact = function (m, e) {                                         // passes through one foe, stops at the second; echoes once
    if (baseImpact) baseImpact.call(this, m, e);
    if (!m.echoed) { m.echoed = true; const x = m.wx, y = m.y, d = m.dmg * .3; later(400, () => { echoRing(x, y, d, 55); }); }
    if (e && --m.passes <= 0) m.life = 0; };
  decorate(o,'spectral',baseDraw);
  return [o];
}

