// Original Gravewarden active effects, shared by solo and authoritative story.
export const GRAVEWARDEN_ACTIVE_IDS=Object.freeze(['slam','bastion','rend']);
const noop=()=>{};
export function createGravewardenActives({player,fx,treeRank,skillDmg,skillHit,art,hasTarget,later,heal,bloodMult,setStatus=(e,k,s)=>{e[k]=s;},impact=noop,hitStop=noop,flash=noop,addPart=noop,floatTxt=noop}){
 const run=(id,col)=>(e,dmg)=>skillHit(e,dmg,id,col);
 return {
  slam(r, k) {
    const d = skillDmg('slam', r) * k, wave = (mult, delay) => later(delay, () => {
      impact(8); addPart(player.x, player.y + 16, '#8a7a6a', 10, 5);
      art({ mode: 'area', R: 155, D: d * mult, col: '#ff9a55', label: delay === 0, onHit: e => { if (!e.dead) e.stun = Math.max(e.stun || 0, 600); } }, run('slam', '#ff9a55'));
    });
    wave(1, 0);
    const a = treeRank('aftershock'); if (a) { const m = [.4, .6, .8][a - 1]; wave(m, 380); wave(m, 760); }
    hitStop(60); flash('#331100', .2);
  },
  bastion(r, k) {
    fx.ward = { hp: Math.round(skillDmg('bastion', r) * k), max: Math.round(skillDmg('bastion', r) * k), t: 6000, reflect: treeRank('retribution') ? [.5, .75, 1][treeRank('retribution') - 1] : 0 };
    floatTxt(player.x, player.y - 60, 'WARD ' + fx.ward.hp, '#ffd27a'); addPart(player.x, player.y, '#ffd27a', 12, 3);
    art({ mode: 'area', R: 120, D: fx.ward.hp * .25, col: '#ffd27a', label: false }, run('bastion', '#ffd27a'));   // the ward goes up with a shove in your weapon's style
  },
  rend(r, k) {
    if (!hasTarget('strike')) return false;
    const d = skillDmg('rend', r) * k, v = treeRank('veins'), pct = (25 + 5 * r) / 100; let healed = 0;
    art({ mode: 'strike', D: d, col: '#ff3355', onHit(e, got) { if (!got) return; const h = Math.round(got * pct); healed += h; heal(h); addPart(player.x, player.y - 10, '#55ff99', 2, 2);
      if (v && !e.dead) setStatus(e,'bleed',{ left: Math.round(got * [.4, .6, .8][v - 1] * bloodMult()), t: 3000, k: 0 }); } }, run('rend', '#ff3355'));
    later(700, () => { if (healed) floatTxt(player.x, player.y - 52, '+' + healed + ' HP', '#55ff99'); });
  },

 };
}
