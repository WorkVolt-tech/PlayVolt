// The main story, and the "where do I go?" guide.
import { VW, cam, ctx } from '../core/state.js';
import { worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';
import { MAPS, QUESTS, REGIONS } from './maps.js';
import { campaignState } from './storyProgress.js';
import { findRoute } from './storyRoute.js';
import { ET, REGION_FOES } from '../entities/enemyTypes.js';

//
// Story: the Soul Devourer woke under the world and harvests the souls of the dead; its eight Wardens hold the
// harvest in place. The knight is Soulbound — able to carry the souls it frees — and Elder Maren in Haven sends it
// to break the Wardens one by one, open the Abyss and end the harvest. Each chapter = one region's great boss
// (their flags already exist); beating it plays a chapter card and points at the next.
// The Echoing Frontier extends the campaign beyond the original eight Wardens.
//
// Guide: for the main chapter and the tracked side quest, work out the map to reach, route there through the
// portals (respecting sealed doors), and say which door to take; an arrow in the world points at that door or
// at the goal itself once you are on its map.


export const PROLOGUE = [
  'Three winters ago, the bells of the Crimson Keep rang for the dead. But the dead did not rest. Beneath the world, an ancient hunger awakened: the Soul Devourer.',
  'The Devourer tears souls from the fallen and draws them into the Abyss. Its Wardens guard the seals that sustain the harvest. Kingdoms have fallen, and Haven is the last town where a light still burns.',
  'You awaken in Haven with a strange gift. You are Soulbound: instead of losing the souls you free to the Abyss, you can carry them, summon their powers, and infuse your equipment. Every battle can make you stronger.',
  'Elder Maren says the Devourer\'s harvest is held in place by its Wardens. Break them, one by one. Open the Abyss. End the harvest.',
  'Before leaving Haven, visit any Waystone to enter the Soul Training Lab. Practice your attacks, defenses and soul skills with your own equipment. Then return to the world and begin the hunt.',
];
export const CHAPTERS = [
  { n: 1, title: 'The Fallen Keep', flag: 'crimson_warden', goal: 'Defeat the Crimson Warden',
    lore: 'The Warden falls, and the Keep\'s dead sigh as their souls come loose. Maren was right — the Wardens anchor the harvest.' },
  { n: 2, title: 'Thorns in the Dark', flag: 'thornwing', goal: 'Defeat Thornwing',
    lore: 'Thornwing\'s nest crumbles. In its talons, the souls of the woodsfolk — and the strength to climb walls.' },
  { n: 3, title: 'Bones Beneath', flag: 'bone_colossus', goal: 'Defeat the Bone Colossus',
    lore: 'A thousand bones lie still at last. The Catacombs fall quiet for the first time in three winters.' },
  { n: 4, title: 'The Drowned Mother', flag: 'bog_mother', goal: 'Defeat the Bog Mother',
    lore: 'The swamp gives back what it drowned. With her power you can break the rune-sealed walls.' },
  { n: 5, title: 'The Clockwork Heart', flag: 'clockwork_knight', goal: 'Defeat the Clockwork Knight',
    lore: 'The great clock stops. The souls wound into its gears spill free — and the ledges are yours to climb.' },
  { n: 6, title: 'The Frozen Choir', flag: 'frost_wraith', goal: 'Defeat the Frost Wraith',
    lore: 'The wraith\'s song breaks. The frozen dead thaw into light, and the wind will carry you now.' },
  { n: 7, title: 'The Last Seal', flag: 'seraph', goal: 'Defeat the Seraph',
    lore: 'The Seraph guarded the seal for the Devourer, not against it. The way into the Abyss stands open.' },
  { n: 8, title: 'The Harvest Ends', flag: 'devourer', goal: 'Defeat the Soul Devourer',
    lore: 'The Devourer unravels. The harvested souls rise free, but unfamiliar voices echo beyond the Abyss. Follow them into the Echoing Frontier.' },
];
CHAPTERS.push(
  {n:9,title:'Names in the Ash',flag:'echo_archivist',goal:'Defeat the Nameless Archivist',lore:'The Archive cracks open. The stolen names return, but the Hollow Sovereign waits beyond its doors.'},
  {n:10,title:'The Empty Throne',flag:'echo_sovereign',goal:'Defeat the Hollow Sovereign',lore:'The empty throne shatters. No king may own the memories of the dead. Their names are their own again.'}
);
export const EPILOGUE = 'The harvest and the forgotten kingdom have fallen. The Tower of Ascension is now open. Explore every secret and master every weapon.';

// where each chapter's boss lives
const BOSS_MAP = {}; for (const [id, m] of Object.entries(MAPS)) if (m.boss && m.boss.flag) BOSS_MAP[m.boss.flag] = id;
export const chapterNow = flags => campaignState(CHAPTERS, flags).next;

// Use the same directed portal prerequisites as the world interaction.
const route=(from,to,flags,open=false)=>findRoute(MAPS,from,to,flags,open);
const mapsWithFoe=type=>Object.entries(MAPS).filter(([,m])=>(m.spawns||[]).some((s,i)=>{
  const rf=REGION_FOES[m.region],id=rf?.[s.t]&&i%3!==2?rf[s.t]:s.t,t=ET[id];
  return id===type||t?.base===type||t?.hurtId===type;
})).map(([id])=>id);
const giverMap = qid => Object.entries(MAPS).find(([, m]) => (m.npcs || []).some(n => n.kind === 'quest' && n.quest === qid));
const itemMap = qid => Object.entries(MAPS).find(([, m]) => (m.qitems || []).some(q => q[2] === qid));

// a target → where it is and how to get there from here
function guide(from, flags, toMap, spot) {
  if (!toMap || !MAPS[toMap]) return null;
  const m = MAPS[toMap], where = `${m.name} · ${(REGIONS[m.region] || {}).name || ''}`;
  const r = route(from,toMap,flags)||route(from,toMap,flags,true);
  if (!r) return { where, step: 'Find a way there', toMap };
  if (r.here) return { where, step: spot ? (spot.x > player.x ? 'It\'s here — ahead →' : 'It\'s here — ← behind you') : 'It\'s here', toMap, point: spot, here: true };
  const p = r.first;
  const label=p.label||MAPS[p.to].name;
  const blocked=r.blocked,atGate=blocked?.from===from&&blocked.portal===p;
  const why=blocked?.portal.sealMsg||(blocked?.portal.need?.startsWith('trial_')?'Complete the regional adventure first.':'Complete the required encounter first.');
  return {where,step:atGate?'Sealed — '+label+': '+why:(p.x>player.x?'→':'←')+' take the door to '+label+(r.hops>1?' ('+r.hops+' areas away)':'')+(blocked?' · later gate: '+(blocked.portal.label||MAPS[blocked.portal.to].name):''),toMap,point:{x:p.x,y:p.y-30},door:label,blocked:blocked?{map:blocked.from,need:blocked.portal.need}:null};
}

// the main chapter: { n, title, goal, where, step, point }
// trial(region) → { done, name, killed, kills, found, relics, relic, level, playerLevel } (world.trialProgress)
export function mainObjective(from, flags, trial) {
  const c = chapterNow(flags);
  if (!c) return { done: true, n: campaignState(CHAPTERS, flags).current, title: 'Epilogue', goal: 'Explore the Tower of Ascension and every secret', where: '', step: '' };
  const toMap = BOSS_MAP[c.flag], b = MAPS[toMap] && MAPS[toMap].boss;
  // The original road trial is a physical roof seal, not a portal requirement.
  const road=c.n===1&&!flags.road_warden&&!flags.trial_road&&trial?.('road');
  const region=road&&!road.done?'road':MAPS[toMap]?.region,t=road&&!road.done?road:trial&&region&&trial(region);
  if (t && !t.done) {                                                 // the boss room is sealed until its region's trial is done
    const gate = Object.entries(MAPS).find(([, m]) => (m.portals || []).some(p => p.need === 'trial_' + region));
    const door = gate && gate[1].portals.find(p => p.need === 'trial_' + region);
    const left = [t.killed < t.kills && `${t.killed}/${t.kills} foes slain`, t.found < t.relics && `${t.found}/${t.relics} ${t.relic}s`, t.playerLevel < t.level && `reach Lv ${t.level}`].filter(Boolean);
    const g = gate ? guide(from,flags,gate[0],door&&{x:door.x,y:door.y-40}) : region==='road'?guide(from,flags,'road1',null):null;
    const inRegion = MAPS[from] && MAPS[from].region === region;
    return { ...c, ...(g || {}), ...(inRegion?{point:null,door:null}:{}), trial: t.name, goal: `${c.goal} — first unseal the way: ${t.name}`, todo: left.join(' · ') || 'Trial requirements met — adventure unlock pending',
      step: inRegion ? `Hunt foes and find ${t.relic}s across ${(REGIONS[region] || {}).name}` : g && g.step, where: `${(REGIONS[region] || {}).name || ''}` };
  }
  return { ...c, ...guide(from, flags, toMap, b && { x: b.x, y: b.y - 40 }) };
}
// the tracked side quest: { id, name, progress, ready, where, step, point }
export function sideObjective(from, flags, prog, qid, info) {
  const q = QUESTS[qid]; if (!q) return null;
  const ready = info.state === 'ready';
  let target = null;
  if (ready || q.kind === 'free') { const g = giverMap(qid); if (g) { const n = g[1].npcs.find(x => x.quest === qid); target = [g[0], { x: n.x, y: n.y - 50 }]; } }
  else if (q.kind === 'find') { const g = itemMap(qid); if (g) { const it = g[1].qitems.find(x => x[2] === qid); target = [g[0], { x: it[0], y: it[1] - 20 }]; } }
  else if (q.kind === 'hunt') {                                                   // the nearest map where that foe lives
    const maps = mapsWithFoe(q.type); if (maps.includes(from)) target = [from, null];
    else { let best = null; for (const id of maps) { const r = route(from, id, flags); if (r && (!best || r.hops < best.h)) best = { id, h: r.hops }; } if (best) target = [best.id, null]; else if(maps.length)target=[maps[0],null]; }
  }
  const g = target ? guide(from, flags, target[0], target[1]) : null;
  return { id: qid, name: q.name, who: q.who, ready, progress: ready ? `Return to ${q.who}` : info.progress, ...(g || {}), step: g ? (q.kind === 'hunt' && !ready && g.here ? 'They roam this area — hunt them here' : g.step) : '' };
}

// arrows in the world: a bobbing marker over the door / goal when on screen, an edge arrow when off screen
export function drawGuide(objs) {
  const now = performance.now();
  objs.forEach((o, i) => {
    if (!o || !o.point) return;
    if (i > 0 && objs[0] && objs[0].point && objs[0].point.x === o.point.x && objs[0].point.y === o.point.y) return;   // same door: one marker
    const col = i === 0 ? '#ffd27a' : '#8affb8', sx = worldToScreen(o.point.x), y = o.point.y - cam.y, bob = Math.sin(now * .005 + i) * 3;
    ctx.save(); ctx.font = 'bold 9px "Cinzel",serif'; ctx.textAlign = 'center';
    if (sx > 16 && sx < VW - 16) {
      ctx.fillStyle = col; ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(sx - 6, y - 12 + bob); ctx.lineTo(sx + 6, y - 12 + bob); ctx.lineTo(sx, y - 4 + bob); ctx.fill();
      ctx.fillText(o.door ? o.door : i === 0 ? o.goal : o.name, sx, y - 16 + bob);
    } else {
      const left = sx <= 16, ex = left ? 14 : VW - 14, ey = Math.max(40, Math.min(330, player.y - cam.y - 20 - i * 18));
      ctx.fillStyle = col; ctx.globalAlpha = .85; ctx.beginPath();
      if (left) { ctx.moveTo(ex - 8, ey); ctx.lineTo(ex + 2, ey - 7); ctx.lineTo(ex + 2, ey + 7); } else { ctx.moveTo(ex + 8, ey); ctx.lineTo(ex - 2, ey - 7); ctx.lineTo(ex - 2, ey + 7); }
      ctx.fill(); ctx.textAlign = left ? 'left' : 'right'; ctx.fillText(o.door ? o.door : i === 0 ? 'Story' : o.name, left ? ex + 6 : ex - 6, ey + 3);
    }
    ctx.restore();
  });
}
