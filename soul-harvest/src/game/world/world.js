import {creditOrdinaryHunt} from '../partyCampaignHunts.js';
import {creditCampaignItems} from '../partyCampaignItems.js';
import {creditCampaignRescues,rescueOutbox} from '../partyCampaignRescues.js';
import {creditCampaignRelics,adventureRelicCount,relicOutbox} from '../partyCampaignRelics.js';
import {soulDropChance} from '../loot/soulDropRules.js';
import {equipmentDropChance} from '../loot/equipmentDropRules.js';
import {uniqueGear,selectGuardianUnique} from '../loot/uniqueGear.js';
import {rollRarity} from '../loot/items.js';
import {LOADOUT_LEVEL,readEquipmentLoadouts,planEquipmentSwitch,equipmentSets,equipmentMembership,planAlternateItem} from '../loot/equipmentLoadouts.js';
import {stashCapacity,transferStash,depositableItems} from '../loot/townStash.js';
import {settleDefeatedActor} from '../combat/sharedBossRules.js';
import {shouldDeferEquipment,equipmentInbox,removeBagItem,planSalvage,BACKPACK_CAP,backpackCount,isEquippedItem,canUnequipToBag} from '../loot/rewardInbox.js';
import {resumeMap,safeResumePosition} from './resumeLocation.js';
import {sharedCombatMap} from '../mapVisit.js';
import {replaceSharedActor} from '../combat/sharedEnemyRoster.js';
import {specialSlot,specialPlan,specialLast,specialMap} from '../combat/sharedSpecialRules.js';
import {towerSlot,towerPlan,towerReceiptProgress,towerLevel,towerHpMult,towerDamageMult,towerLootProfile,towerBossPattern,towerTempo,towerRewardGuardian,TOWER_BOSSES} from '../combat/sharedTowerRules.js';
import {trialSlot,TRIAL_TYPES} from '../combat/sharedTrialRules.js';
import {advanceMapVisit} from '../mapVisit.js';
import {MAX_BASE_ATTR,enforceAttributeCap,validateAttributeAllocation} from '../combat/attributeRules.js';
import {clampPlayerLevel,normalizePlayerXP} from '../combat/playerLevelRules.js';
import {EVOLUTIONS,applyEquippedInstances,applyPassiveSouls,applyEvolution,storyMaxHp,storyMaxMp} from '../combat/storyCharacterRules.js';
import {createBreakables,questCageDefinitions,addSeals,addSpiritBarriers,removeOpenedSeals,removeBreakablePiece,strikeBreakables,advanceBarrierShake,dashBreakables} from './barrierRules.js';
import {createIcicles,markIce,advanceIcicles,advanceBog} from './environmentSurfaceRules.js';
import {createPendulums,applyWindAndUpdrafts,advancePendulums} from './environmentForceRules.js';
import {createPhasePlatforms,createSinkingPads,advancePhasePlatforms,advanceSinkingPads} from './phasePlatformRules.js';
import {createMovingPlatforms,advanceMovingPlatforms} from './movingPlatformRules.js';
import {bossChallengePattern} from '../combat/eliteEnemyRules.js';
import {regionalEnemy,storySpawnPosition} from './encounterCatalogue.js';
import {sharedPreview,sharedRespawnBlocked,sharedBossBlocked} from '../sharedCombat.js';
import { encounterBalance, journeyBalance } from '../combat/difficulty.js';
import { transferSummons, bindSoulProgress } from '../combat/summons.js';
// The explorable world: loads one map at a time from world/maps.js, runs its spawn points, portals, waystones,
import { AP_PER_LEVEL, ATTRS, BASE_ATTR, hpBonus, totalAttr, lootMult, mpBonus, scalingText, summary, treasureChance } from '../combat/attrs.js';
import {normalizeClassProgress,classLevelAllowed,visibleClassIds} from '../combat/classCatalogue.js';
import { ART_MODE, ASCEND_LEVEL, CLASS_UNLOCK_LEVEL, CLASSES, NODE, SP_PER_LEVEL, applyTree, ascendWhy, bindTree, branchPts, canLearn, chooseClass, classFit, classSkillScale, learn, resetClassFx, scaleText, skillDmg, skillEntry, spentPts } from '../combat/classes.js';
import { DEFENSES, DEFENSE_IDS } from '../combat/defense.js';
import { MASTERY, applyMastery, bindMastery, gainMastery, levelOf, resetMasteryFx, unlocks } from '../combat/mastery.js';
import { wshots } from '../combat/ranged.js';
import { POTION_MAX, addFx, rankOf, rankForCount, SOUL_MAX_RANK, soulPassivePower } from '../combat/skills.js';
import { bindForms, formInfo, formOf, formText } from '../combat/soulforms.js';
import { PASSIVE, PASSIVE_SLOTS_AT, SOUL, SOULS } from '../combat/souls.js';
import { WEAPON_LABEL, artLine, weaponType } from '../combat/weaponarts.js';
import {pixelSprite} from '../core/pixelSprite.js';
import { S, VH, VW, cam, ctx, enemyShots, floatTexts, fxs, particles, projectiles, setWorld, shake, soulInv, soulOrbs } from '../core/state.js';
import { addPart, flash, floatTxt, notif, rectsOverlap, updateCam, worldToScreen } from '../core/util.js';
import { BOSSES, hazards, challengeType, distinctMiniBoss } from '../entities/bosses.js';
import { Enemy, glow } from '../entities/enemy.js';
import { dailyLairBoss, lairBossForDay, createLairBoss, LAIR_WAVES } from '../entities/lairBosses.js';
import { BOSS_SOULS, BOSS_TYPE, ET, REGION_FOES } from '../entities/enemyTypes.js';
import { PLAYER_BASE_HP, player, xpFor } from '../entities/player.js';
import { game } from '../game.js';
import { item, ITEMS, resolveLoadout, DEFAULT_LOADOUT } from '../gear.js';
import { LAB, LAB_FUNDS, labRankCount } from './lab.js';
import { admin } from './admin.js';
import { onKill } from '../loot/effects.js';
import { itemLook, elementBlade } from '../loot/itemLook.js';
import {guardianFromMarble,guardianBaseChance} from '../loot/guardianSouls.js';
import { AFFIXES, AMMO, ELEMENTS, EMPTY_BASES, FAMILY, GEMS, RARITY, SOUL_FX, WORLD_BASES, ammoCost, baseItem, craftCost, endgamePlan, endgameOptions, enchantItem, gemName, infuseCost, itemBonus, itemCard, itemColor, itemName, itemStats, normalizeItem, gearLevel, canEquipItem, equippedSets, regionalSetDrop, setFor, reforgeItem, rollGem, rollItem, salvageValue, slotOf, upgradeItem } from '../loot/items.js';
import { PAYLOAD_TXT, SHAPE_TXT, WSOUL_COL, wsoulCost, weaponSoulReady } from '../loot/soulweapon.js';
import { updateHP, updateMP, updatePotions, updateSkillBar, updateSoulPanel, updateSouls, updateXP } from '../ui/hud.js';
import { dropSources } from '../ui/skillsPanel.js';
import { level, platforms } from './level.js';
import { MAPS, MERCHANT, POTION_PRICE, QUESTS, REGIONS, SMITH, START, STARTER_GEAR, TRIALS, CURSED_DUNGEONS } from './maps.js';
import { SAVE_VERSION, loadSave, writeSave } from './save.js';
import { CHAPTERS, EPILOGUE, PROLOGUE, chapterNow, drawGuide, mainObjective, sideObjective, trialObjective } from './story.js';
import { campaignState, chapterCompletion } from './storyProgress.js';
import { selectedObjective } from './storyRoute.js';

// merchants, chests, secret walls and bosses, handles death/respawn, and saves progress.
// Only the current map exists in memory, and only enemies near the knight are simulated (see isActive).

let practice=null;
if(LAB)MAPS.soul_lab={name:'Soul Testing Lab',region:'haven',theme:'keep',w:1900,h:390,floor:350,lvl:15,foe:1,ground:[[0,350,1900,40]],plats:[[600,255,100]],portals:[],waystone:{id:'soul_lab',x:160,y:350,name:'Soul Testing Lab'},spawns:[]};
const WAYSTONE_MAP = Object.fromEntries(Object.entries(MAPS).filter(([, m]) => m.waystone).map(([id, m]) => [m.waystone.id, id]));
const PORTAL_W = 36;

export const world = {
  mapId: null, map: null,
  spawners: [], chests: [], breakables: [], movers: [], bogs: [], ice: [], icicles: [], phases: [], relics: [], qitems: [], sinkers: [], pendulums: [], winds: [], updrafts: [], npcs: [], portals: [], waystone: null,
  prog: null,                       // progress: gold, owned gear, waystones, flags, opened chests, broken walls…
  prompt: null, trans: null, banner: null, deadT: 0, saveT: 0, bossDone: null,
};

// ── progress ──────────────────────────────────────
function newProgress(equipped) {
  return { journey:0, gold: 0, owned: new Set([...STARTER_GEAR, ...equipped]), waystone: START.at, waystones: new Set([START.at]), visited: new Set(),
    track: null, defenses: ['dash'], defense: 'dash', flags: {}, chests: new Set(), broken: new Set(), abilities: new Set(), kills: {}, relics: new Set(), quests: {}, qkills: {}, qitems: new Set(), bonusHp: 0, bonusMp: 0, attrs: { str: 5, dex: 5, int: 5, luk: 5, vit: 5 }, ap: 0, cls: null, tree: {}, sp: 0, psouls: [null, null, null], mastery: {}, summonXP: {}, ...gearFrom([...STARTER_GEAR, ...equipped], equipped, () => 'common', 1) };
}
// items owned → item instances (new game / saves from before loot): starter & shop gear is common, found gear rare
const INV_CAP = BACKPACK_CAP;
const bagUsed=p=>backpackCount(p.inv,p.eq);
function gearFrom(ids, equipped, rar, lv) {
  const inv = [], eq = {};
  for (const id of new Set(ids)) {
    const slot = slotOf(id); if (!slot || Object.values(EMPTY_BASES).includes(id)) continue;
    const inst = rollItem(slot, id, lv, { rarity: rar(id) }); inv.push(inst);
    if (equipped.includes(id) && !eq[slot]) eq[slot] = inst.uid;
  }
  return { inv, eq, stash: [], gems: [], dust: 0 };
}
export function snapshot() {
  const p = world.prog;
  return { v: 1, journey:p.journey||0,achievements:[...(p.achievements||[])],title:p.title||null,essence:p.essence||0,evolution:p.evolution||null, ...(LAB?{lab:true}:{}), level: player.level, xp: player.xp, xpNext: player.xpNext, gold: p.gold, souls: player.souls, soulInv: { ...soulInv },
    equip: game.equip.map(x => (x ? x.id : null)), potions: { ...player.potions }, owned: [...p.owned], map: player.dead?(WAYSTONE_MAP[p.waystone]||START.map):world.mapId==='ascension_tower'&&!sharedPreview()?'echo_throne':world.mapId,
    position:player.dead?null:safeResumePosition(player.onGround?player:player.safe,world.map,platforms,player.w,player.h),
    waystone: p.waystone, waystones: [...p.waystones], visited: [...p.visited], flags: { ...p.flags }, chests: [...p.chests], broken: [...p.broken], abilities: [...p.abilities], kills: { ...p.kills }, relics: [...p.relics], quests: { ...p.quests }, qkills: { ...p.qkills }, qitems: [...p.qitems], bonusHp: p.bonusHp, bonusMp: p.bonusMp, attrs: { ...p.attrs }, ap: p.ap, inv: p.inv, eq: p.eq, equipmentLoadouts:readEquipmentLoadouts(p,player.level), stash:p.stash||[], gems: p.gems, dust: p.dust, cls: p.cls, tree: { ...p.tree }, sp: p.sp, psouls: [...p.psouls], mastery: { ...p.mastery }, summonXP: { ...p.summonXP }, summonForm: p.summonForm || null, summonMode:p.summonMode||'Follow', track: p.track || null, guide: p.guide !== false, defenses: [...(p.defenses || ['dash'])], defense: p.defense || 'dash', time: Date.now() };
}

const ACHIEVEMENTS=[
 ['first','First Awakening','Reach level 5','Soulbound',m=>m.level,5],
 ['evolved','Beyond Mortality','Choose an evolution','Ascendant',m=>m.evolved,1],
 ['veteran','Veteran','Reach level 25','Veteran of Haven',m=>m.level,25],
 ['explore','Wanderer','Discover 20 maps','Wanderer',m=>m.visited,20],
 ['explore50','Cartographer','Discover 50 maps','Cartographer',m=>m.visited,50],
 ['souls','Soul Collector','Collect 15 different souls','Soul Collector',m=>m.souls,15],
 ['eternal','Eternal Soul','Reach rank 13 with any soul','Eternal',m=>m.maxRank,13],
 ['fusion','Soul Alchemist','Create a fused soul','Soul Alchemist',m=>m.fused,1],
 ['master','Weapon Adept','Reach mastery level 10 with a weapon','Weapon Adept',m=>m.mastery,10],
 ['campaign','The Harvest Ends','Defeat the Soul Devourer','Abyssbreaker',m=>m.campaign,1],
 ['hunt','Legend Hunter','Complete nine legendary hunts','Legend Hunter',m=>m.hunts,9],
 ['lair','The Seven','Defeat seven daily Lair bosses','Lair Conqueror',m=>m.lair,7],
 ['curse','Cursebreaker','Complete all five Cursed Dungeons','Cursebreaker',m=>m.curses,5],
 ['secret','Hidden Truth','Defeat all three hidden bosses','Keeper of Secrets',m=>m.secrets,3],
 ['mythic','Mythic Legacy','Own Mythic equipment','Mythic',m=>m.mythic,1],
 ['ng1','Rebirth','Complete New Game+1','Reborn',m=>m.ng,1],
 ['ng7','Final Journey','Complete New Game+7','The Undying',m=>m.ng,7],
];
export function achievementProgress(m,earned=[]){const have=new Set(earned);return ACHIEVEMENTS.map(([id,name,desc,title,get,goal])=>{const current=Math.min(goal,Math.max(0,Number(get(m))||0));return {id,name,desc,title,current,goal,earned:have.has(id)||current>=goal};});}
function achievementMetrics(){
 const p=world.prog,f=p.flags,keys=Object.keys(f).filter(k=>f[k]);
 return {level:player.level,evolved:p.evolution?1:0,visited:p.visited.size,souls:SOULS.filter(s=>soulInv[s.id]>0).length,maxRank:Math.max(0,...SOULS.map(s=>rankOf(s.id))),fused:SOULS.some(s=>s.recipe&&soulInv[s.id]>0)?1:0,mastery:Math.max(0,...Object.keys(MASTERY).map(t=>levelOf(t).L)),campaign:f.devourer||keys.some(k=>/^journey_complete_/.test(k))?1:0,hunts:keys.filter(k=>/^legendary_(ash|blood|thorn|grave|rot|storm|rime|sun|void)$/.test(k)).length,lair:keys.filter(k=>/^lair_clear_\d+$/.test(k)).length,curses:new Set(keys.filter(k=>/^curse_(blood|hollow|citadel|night|abyss)_\d+$/.test(k)).map(k=>k.split('_')[1])).size,secrets:keys.filter(k=>/^secret_(echo|glass|star)$/.test(k)).length,mythic:[...p.inv,...(p.stash||[])].some(i=>i.rarity==='mythic')||keys.some(k=>k.startsWith('mythic_claim_'))?1:0,ng:Math.max(0,...keys.filter(k=>/^journey_complete_[1-7]$/.test(k)).map(k=>Number(k.split('_').pop())))};
}
function checkAchievements(announce=true){
 const p=world.prog;if(!p||LAB||practice)return false;
 p.achievements ||= new Set();let changed=false;
 for(const a of achievementProgress(achievementMetrics(),p.achievements)){if(a.earned&&!p.achievements.has(a.id)){p.achievements.add(a.id);changed=true;if(announce)notif('Achievement unlocked: '+a.name);}}
 return changed;
}
export function achievementInfo(){const p=world.prog;checkAchievements(false);return {lab:LAB,title:p.title||null,list:achievementProgress(LAB?{}:achievementMetrics(),p.achievements||[])};}
export function equipTitle(id){const p=world.prog;if(LAB)return false;checkAchievements(false);if(id!==null&&(!p.achievements.has(id)||!ACHIEVEMENTS.some(a=>a[0]===id)))return false;p.title=id;save();return true;}

export function applyPartyCampaignRelics(receipts){
 if(!sharedPreview()||!world.prog||world.frozen||practice||LAB||!Array.isArray(receipts)||!receipts.length)return false;
 const changes=creditCampaignRelics(world.prog,receipts);
 for(const r of changes){
  if(world.mapId===r.map){
   const rl=world.relics.find(x=>x.id===r.id);
   if(rl){world.relics=world.relics.filter(x=>x!==rl);addPart(rl.x,rl.y-16,'#ffe8a0',16,4);}
  }
  const s=trialProgress(r.region);
  notif(`✦ Party found a ${s.relic} (${s.found}/${s.relics}) — ${s.name}`);
 }
 if(changes.length){trackCache=null;checkTrials();}
 return save();
}
export function applyPartyCampaignRescues(receipts){
 if(!sharedPreview()||!world.prog||world.frozen||practice||LAB||!Array.isArray(receipts)||!receipts.length)return false;
 const changes=creditCampaignRescues(world.prog,receipts);
 for(const r of changes){
  if(world.mapId===r.map){
   const b=world.breakables.find(x=>x.id===r.id);
   if(b){removeBreakablePiece(platforms,b);world.breakables=world.breakables.filter(x=>x!==b);rubble(b,0);}
  }
  notif(`✦ Party freed ${QUESTS[r.quest].who} — return to claim your quest reward`);
 }
 if(changes.length)trackCache=null;
 return save();
}
export function applyPartyCampaignItems(receipts){
 if(!sharedPreview()||!world.prog||world.frozen||practice||LAB||!Array.isArray(receipts)||!receipts.length)return false;
 const ids=creditCampaignItems(world.prog,receipts);
 for(const id of ids)notif(`✦ Party found the ${QUESTS[id].item} — return to ${QUESTS[id].who}`);
 if(ids.length)trackCache=null;
 // Retry cloud persistence if the same owned receipt returns after a failed flush.
 return save();
}
export function save() { if (world.prog && !world.frozen && !practice) {checkAchievements(false);return writeSave(snapshot());}return false; }
// the save as a file you can keep, edit and load back (Armory → Controls → Save file)
export function exportSave() { if(practice)return JSON.stringify(practice.saved,null,2);save(); return JSON.stringify(snapshot(), null, 2); }
export function importSave(text) {
  if(practice)return 'Leave the Training Lab before importing a save.';
  let d; try { d = JSON.parse(text); } catch (e) { return 'That file is not a Soul Harvest save (not valid JSON).'; }
  if (!d || typeof d !== 'object' || d.v !== SAVE_VERSION) return 'That file is not a Soul Harvest save (wrong version).';
  if(Boolean(d.lab)!==LAB)return 'Test saves cannot be imported into story mode or vice versa.';
  if (!(d.level >= 1) || typeof d.map !== 'string' || !MAPS[d.map]) return 'That save looks damaged (missing level or map).';
  world.frozen = true;                                                // don't let the running game overwrite it before the reload
  if (!writeSave(d)) { world.frozen = false; return 'Could not write the save (browser storage is blocked).'; }
  return '';
}
export const levelHp = () => storyMaxHp(player.level,S.kit,world.prog?.bonusHp,hpBonus());
export const levelMp = () => storyMaxMp(player.level,S.kit,world.prog?.bonusMp,mpBonus());

// Start the world: continue the saved game, or begin a new one at Haven.
export function startWorld(equippedIds = []) {
  game.onBossDefeat = recordBossDefeat;
  game.onEnemyDeath = onEnemyDeath;                      // (set here, not at import: game.js and this module import each other)
  const d = loadSave();
  if (d) {
    world.prog = { achievements:new Set(Array.isArray(d.achievements)?d.achievements:[]),title:typeof d.title==='string'?d.title:null,essence:Math.max(0,Math.floor(Number(d.essence)||0)), evolution:['light','dark','neutral'].includes(d.evolution)?d.evolution:null, journey:Math.max(0,Math.min(7,Math.floor(Number(d.journey)||0))), gold: d.gold || 0, owned: new Set([...STARTER_GEAR, ...(d.owned || [])]), waystone: d.waystone || START.at,
      waystones: new Set(d.waystones || [START.at]), visited: new Set(d.visited || []), flags: d.flags || {}, chests: new Set(d.chests || []), broken: new Set(d.broken || []),
      defenses: d.defenses && d.defenses.length ? d.defenses : ['dash'], defense: d.defense || 'dash', guide: d.guide !== false, track: d.track || null, abilities: new Set(d.abilities || []), kills: d.kills || {}, relics: new Set(d.relics || []), quests: d.quests || {}, qkills: d.qkills || {}, qitems: new Set(d.qitems || []), bonusHp: d.bonusHp || 0, bonusMp: d.bonusMp || 0,
      attrs: d.attrs || { str: 5, dex: 5, int: 5, luk: 5, vit: 5 }, ap: d.attrs ? d.ap || 0 : (clampPlayerLevel(d.level) - 1) * AP_PER_LEVEL,
      cls: d.cls || null, tree: d.tree || {}, sp: d.sp || 0, psouls: d.psouls || [null, null, null], mastery: d.mastery || {}, summonXP: d.summonXP || {}, summonForm: ['heavy','swift','spectral'].includes(d.summonForm)?d.summonForm:null, summonMode:['Attack','Follow','Defend'].includes(d.summonMode)?d.summonMode:'Follow',
      ...(d.inv ? { inv: d.inv.map(i=>normalizeItem(i.balanceV===2?i:(Object.values(d.eq||{}).includes(i.uid)?{...i,lv:Math.min(i.lv||1,d.level||1)}:i))), eq: d.eq || {}, equipmentLoadouts:d.equipmentLoadouts||null, stash:Array.isArray(d.stash)?d.stash.map(normalizeItem):[], gems: d.gems || [], dust: d.dust || 0 }
        : gearFrom([...STARTER_GEAR, ...(d.owned || []), ...equippedIds], equippedIds, id => (STARTER_GEAR.includes(id) || SMITH[id] || MERCHANT[id] ? 'common' : 'rare'), Math.min(8,d.level||1))) };   // older saves: AP for every level already gained
    Object.assign(player, normalizePlayerXP(d.level,d.xp), {souls:d.souls||0});
    world.prog.equipmentLoadouts=readEquipmentLoadouts(world.prog,player.level);
    enforceAttributeCap(world.prog);
    for (const s of SOULS) soulInv[s.id] = (d.soulInv && d.soulInv[s.id]) || 0;
    world.prog.psouls=world.prog.psouls.map(id=>id&&rankOf(id)>0?id:null);
    normalizeClassProgress(world.prog,player.level,CLASSES,LAB&&!CLASSES[world.prog.cls]?.ascended);
    bindTree(world.prog);
    game.equip = (d.equip || [null, null]).map(id => (id && SOUL[id] && rankOf(id)>0 ? SOUL[id] : id && id.startsWith('c_') && NODE[id.slice(2)]?.cls===world.prog.cls && world.prog.tree[id.slice(2)] ? skillEntry(id.slice(2)) : null));
    if (d.potions) player.potions = { hp: d.potions.hp | 0, mp: d.potions.mp | 0 };
  } else world.prog = newProgress(equippedIds);
  if(LAB){
    const p=world.prog;Object.assign(player,normalizePlayerXP(d?.level||15,player.xp));
    p.flags.prologue=true;p.waystone='soul_lab';p.waystones=new Set(['soul_lab']);p.guide=false;p.ap=Math.max(p.ap,100);p.sp=Math.max(p.sp,100);
    for(const base of ITEMS.weapon){if(!p.inv.some(i=>i.slot==='weapon'&&i.base===base.id)){p.inv.push(rollItem('weapon',base.id,1,{rarity:'common'}));p.owned.add(base.id);}}
    for(const s of SOULS)if(!d||!soulInv[s.id])soulInv[s.id]=300;
    refillLab();
  }
  bindTree(world.prog); resetClassFx(); bindMastery(world.prog); bindSoulProgress(world.prog,save); resetMasteryFx(); bindForms(world.prog);
  reconcileBossAbilities(world.prog,MAPS);
  for (const m of Object.values(MAPS)) {                            // saves from before defenses: already-earned moves
    if (m.boss && m.boss.defense && world.prog.flags[m.boss.flag] && !world.prog.defenses.includes(m.boss.defense)) world.prog.defenses.push(m.boss.defense);
    for (const c of m.chests || []) if (c.defense && world.prog.chests.has(c.id) && !world.prog.defenses.includes(c.defense)) world.prog.defenses.push(c.defense);
  }
  S.abilities = world.prog.abilities; S.defense = world.prog.defenses.includes(world.prog.defense) ? world.prog.defense : 'dash';
  setTimeout(defenseLabels, 0);
  for (const [r, t] of Object.entries(TRIALS)) if (world.prog.flags[t.boss]) world.prog.flags['trial_' + r] = true;   // saves from before trials: a slain boss counts
  S.onXP = () => checkTrials();
  S.onSoulRank = () => { if (world.prog.psouls.some(Boolean)||instById(world.prog.eq.weapon)?.soul) refreshStats(); };
  if (S.reapplyKit) S.reapplyKit();
  S.attrs = world.prog.attrs;
  S.onLevel = () => { world.prog.ap += AP_PER_LEVEL; if (world.prog.cls) world.prog.sp += SP_PER_LEVEL; markAP();
    if(!LAB&&player.level===LOADOUT_LEVEL)notif('✦ Equipment Set 2 and 100-slot town storage unlocked');
    if (!LAB&&!world.prog.cls && player.level === CLASS_UNLOCK_LEVEL) { notif('✦ CLASSES UNLOCKED — Armory → Combat → Class'); }
    if (!world.prog.cls && !world.prog.flags.hadClass && player.level === ASCEND_LEVEL) { notif('✦ ASCENSION — the ascended classes answer you'); flash('#e8d0ff', .4); }   // stayed classless to 50
    const i = PASSIVE_SLOTS_AT.indexOf(player.level); if (i > 0) notif(`✦ Passive soul slot ${i + 1} opened — Armory → Skills`); refreshStats(); refreshEncounterDamage(); };
  markAP();
  player.maxHp = levelHp(); player.hp = Math.min(player.hp, player.maxHp) || player.maxHp; player.maxMp = levelMp(); updateHP(); updateMP();
  player.maxHp = levelHp(); player.hp = player.maxHp; player.maxMp = levelMp(); player.mp = player.maxMp;
  updateHP(); updateMP(); updateXP(); updateSouls(); updateSoulPanel(); updateSkillBar(); updatePotions(); updateGold();
  const ws = world.prog.waystone;
  const destination=LAB?'soul_lab':resumeMap(d,MAPS,WAYSTONE_MAP[ws],START.map,sharedPreview());
  loadMap(destination,ws,!LAB&&d?.map===destination?d.position:null);
  if(LAB)labTargets('cluster');
  else checkTrials(); // recover already-earned adventure requirements on loaded saves
  if (!LAB&&!world.prog.flags.prologue && S.openWorldUI) setTimeout(() => S.openWorldUI({ kind: 'story', first: true }), 400);   // first thing: the story; class selection waits until level 25

}
export function updateGold() { const el = document.getElementById('gold-display'); if (el && world.prog) el.textContent = world.prog.gold; }
function addGold(n) { if(practice)return; world.prog.gold = Math.max(0, world.prog.gold + n); updateGold(); }

// ── loading a map ─────────────────────────────────
function refreshEncounterDamage(){const m=world.map;if(!m)return;if(S.mode==='tower'&&world.tower?.floor>0){const floor=world.tower.floor;S.regionLevel=towerLevel(floor);S.foeDmg=encounterBalance(S.regionLevel,player.level,1).damage*towerDamageMult(floor);return;}S.foeDmg=S.mode==='curse'?(S.curses.includes('damage')?1.5:1.15)*encounterBalance(m.lvl,player.level,1).damage:S.mode==='lair'?1.1+Math.min(1.2,player.level*.035):S.mode==='survival'?(m.foe||1):encounterBalance(m.lvl,player.level,m.foe||1).damage; if(S.mode==='world')S.foeDmg*=journeyBalance(S.journey).damage;}
export function loadMap(id, at, resumePosition=null) {
  const m = MAPS[id]; if (!m) return;
  if(m.dailyBoss && m.dailyBoss!==dailyLairBoss().id){loadMap('boss_lair',m.dailyBoss);return;}
  trackCache=null; world.mapId = id; S.onMapChange?.(); world.map = m; S.journey=world.prog.journey||0;
  world.curse=m.curse?{def:m.curse,wave:0,wait:1800,boss:null,done:false,week:Math.floor((Date.now()+3*86400000)/604800000),extra:['heal','mana','elite','damage'][Math.floor(Date.now()/86400000)%4]}:null;
  S.curses=world.curse?[...new Set([...m.curse.curses,world.curse.extra])]:[];
  world.tower=m.mode==='tower'?{floor:0,wait:1800,active:false,cleared:0}:null;
  world.lair = m.mode==='lair' ? {daily:dailyLairBoss(),wave:0,wait:1600,boss:null,done:false} : null;
  game.enemies = []; game.spawnQ = []; game.wave = 0; game.waveT = 1800; game.timers = [];
  particles.length = 0; floatTexts.length = 0; soulOrbs.length = 0; projectiles.length = 0; wshots.length = 0; enemyShots.length = 0; fxs.length = 0; hazards.length = 0; S.clash = null;
  document.getElementById('boss-bar').style.display = 'none';
  // terrain
  platforms.length = 0;
  for (const [x, y, w, h] of m.ground) platforms.push({ wx: x, y, w, h, kind: 'solid' });
  for (const [x, y, w] of m.plats) platforms.push({ wx: x, y, w, h: 14, kind: 'plat' });
  world.breakables=createBreakables(m.breakables,platforms,world.prog.broken);
  world.relics = (m.relics || []).map(([x, y], i) => ({ id: id + '#' + i, x, y })).filter(r => !world.prog.relics.has(r.id));
  addSeals(m.seals,platforms,world.prog.flags);
  world.qitems = (m.qitems || []).map(([x, y, qid]) => ({ x, y, qid }));
  world.bogs = m.bogs || []; world.ice = m.ice || [];
  world.icicles=createIcicles(m.icicles,platforms,m.floor);
  world.movers = createMovingPlatforms(m.movers,platforms);
  world.phases=createPhasePlatforms(m.phase,platforms);
  world.sinkers=createSinkingPads(m.sinkers,platforms);
  world.pendulums=createPendulums(m.pendulums);
  world.winds=m.winds||[]; world.updrafts=m.updrafts||[];
  world.clock = 0;
  addSpiritBarriers(m.spirit,platforms);
  setWorld(m.w, m.h, m.floor);
  level.theme = m.theme;
  S.mode=m.mode||'world'; S.regionLevel=S.mode==='lair'?Math.max(5,Math.min(35,player.level)):m.lvl||1; refreshEncounterDamage();
  world.portals = m.portals || []; world.waystone = m.waystone || null; world.npcs = (m.npcs || []).filter(n => !n.need || world.prog.quests[n.need] === 'done');
  world.breakables.push(...createBreakables(questCageDefinitions(world.npcs,QUESTS),platforms,world.prog.broken));
  world.chests = (m.chests || []).map(c => ({ ...c, open: world.prog.chests.has(c.id) }));
  level.markers = [...world.portals.map(p => ({ x: p.x, y: p.y, col: '#66ddff' })), ...(world.waystone ? [{ x: world.waystone.x, y: world.waystone.y, col: '#66ff99' }] : []),...world.npcs.filter(n=>n.kind==='stash').map(n=>({x:n.x,y:n.y,col:'#e8c870'}))];
  // enemies
  world.spawners = (m.spawns || []).map(sp => ({ sp, e: null, t: 0 }));
  for (const s of world.spawners) spawnFrom(s);
  world.bossDone = null; world.bossMissingT=0;
  if (m.boss) spawnBoss(m.boss);
  if(m.legendary&&(sharedPreview()||!world.prog.flags[m.legendary.flag+'_soul_'+Math.floor(Date.now()/86400000)]))spawnLegendary(m.legendary);
  // place the knight at the portal / waystone he arrives by
  const spot = world.portals.find(p => p.id === at) || (world.waystone && world.waystone.id === at ? world.waystone : null) || world.portals[0] || { x: 200, y: m.floor };
  Object.assign(player, { x: spot.x + (spot === world.waystone ? 30 : 0), y: spot.y - player.h / 2 - 1, vx: 0, vy: 0, onGround: false, atk: null, atkBox: null, dashing: false, plunging: false, dropPlat: null, hang: null, climb: null, gliding: false, stonePose: null });
  const savedPosition=safeResumePosition(resumePosition,m,platforms,player.w,player.h);
  if(savedPosition)Object.assign(player,savedPosition);
  player.safe = { x: player.x, y: player.y };
  transferSummons(player);
  updateCam(true);
  world.prog.visited.add(id);
  const reg = REGIONS[m.region] || { name: '' };
  document.getElementById('wave-display').textContent = S.mode === 'survival' ? 'WAVE 0' : (S.journey?'NG+'+S.journey+' · ':'')+(reg.name === m.name ? m.name : reg.name + ' · ' + m.name);
  world.banner = { t: 2600, title: m.name, sub: reg.name + (reg.lvl ? ' — ' + reg.lvl : '') };
  advanceMapVisit();
  save();
  if(world.lair){const l=world.lair;l.done=!!world.prog.flags['lair_clear_'+l.daily.day];notif(l.done?'Daily boss already defeated — return tomorrow for a new challenger.':'Lair of the Seven — three waves, then an unknown boss.');document.getElementById('wave-display').textContent=l.done?'DAILY LAIR · CLEARED':'DAILY LAIR · PREPARE';}
}
function spawnFrom(s) {
  const i=world.spawners.indexOf(s),t=ET[regionalEnemy(world.map.region,s.sp.t,i)];if(!t)return;
  const {y}=storySpawnPosition({x:s.sp.x,surfaceY:s.sp.y,elite:!!s.sp.elite},t);
  s.e = new Enemy(s.sp.elite ? challengeType(t, null, true) : t, s.sp.x, y, { lvl: world.map.lvl, elite: s.sp.elite });
  s.e.partyKey='s'+i; s.e.sharedHomeX=s.sp.x;s.e.sharedHomeY=y;s.e.sharedRespawnMs=s.sp.respawn||14000;game.enemies.push(s.e); s.t = 0;
}

// Server generations, not individual client timers, determine shared respawns.
export function restoreSharedSpawn(key,row){
 const i=Number(key.slice(1)),s=world.spawners?.[i];if(!s)return;
 const gen=Number.isInteger(row.generation)?row.generation:0,old=game.enemies.includes(s.e)?s.e:null;
 if(!replaceSharedActor(old,row))return;
 if(old){old.dead=true;old.deathT=0;game.enemies=game.enemies.filter(e=>e!==old);}
 spawnFrom(s);if(!s.e||s.e===old)return;
 Object.assign(s.e,{sharedGeneration:gen,sharedManaged:true,sharedBaseHp:s.e.maxHp,wx:row.x,y:row.y,hp:row.hp,maxHp:row.maxHp});
 addPart(s.e.wx,s.e.y,'#6a3a8a',10,3);
}
function spawnLegendary(h){
 const t=BOSSES[h.t],body=distinctMiniBoss(t,h.region),type=challengeType(body,({ash:'fire',blood:'fire',thorn:'roots',grave:'bones',rot:'poison',storm:'steam',rime:'nova',sun:'pillar',void:'tentacle'})[h.id]);
 const e=new Enemy(type,h.x,h.y-t.h/2-2,{lvl:world.map.lvl+2,hp:h.hp,name:h.name,boss:{...h,legendary:true}});
 e.partyKey='boss_'+h.flag;e.sharedHomeX=e.wx;e.sharedHomeY=e.y;
 e.legendaryHome=h.x;e.legendaryCol=h.col;e.cool=1100;game.enemies.push(e);world.legendaryEnemy=e;world.legendaryMissing=0;
}
function claimLegendary(h,manual=false){
 const p=world.prog,key=h.flag+'_reward';
 if(!p.flags[h.flag]||p.flags[key])return;
 p.flags[key]=true;
 (manual?addItem:deliverEquipment)(rollItem('weapon',h.reward,(Object.values(MAPS).find(m=>m.legendary?.flag===h.flag)?.lvl||world.map.lvl)+2,{rarity:'legendary',rollLuck:totalAttr('luk')}));
 save();
}
function completeLegendary(e){
 const h=e.bossDef,p=world.prog,day=Math.floor(Date.now()/86400000),key=h.flag+'_soul_'+day;if(p.flags[key]){e.bossRecorded=true;return;}
 e.bossRecorded=true;const first=!p.flags[h.flag];p.flags[h.flag]=true;p.flags[key]=true;
 // The exclusive soul is deposited directly, so it cannot disappear on leaving the map.
 for(let i=0;i<(first?5:10);i++)game.collectSoul(SOUL[h.soul]);addGold(250+world.map.lvl*25);save();if(first)claimLegendary(h);
 notif('Legendary hunt complete: '+h.name+(p.flags[h.flag+'_reward']?'':' — free a bag slot to claim your weapon.'));
}
function updateLegendary(dt){
 const h=world.map.legendary,p=world.prog;
 if(sharedPreview())return;
 if(p.flags[h.flag+'_soul_'+Math.floor(Date.now()/86400000)])return;
 const e=game.enemies.find(e=>e.bossDef?.flag===h.flag&&!e.dead);
 if(!e){world.legendaryMissing=(world.legendaryMissing||0)+dt;if(world.legendaryMissing>1200)spawnLegendary(h);return;}
 world.legendaryMissing=0;
 if(Math.abs(e.wx-h.x)>900||!Number.isFinite(e.y)||e.y>world.map.h+80){
   Object.assign(e,{wx:h.x,y:h.y-e.h/2-2,vx:0,vy:0,state:'chase',atk:null,hidden:false,alertT:0,cool:1000});
 }
 if(Math.abs(player.x-e.wx)<650&&Math.abs(player.y-e.y)<300&&!e.legendaryAnnounced){
   e.legendaryAnnounced=true;document.getElementById('boss-name').textContent='★ '+h.name+' ★';
   document.getElementById('boss-hp-fill').style.width=(100*e.hp/e.maxHp)+'%';notif('Legendary enemy nearby: '+h.name);
 }
}

function spawnBoss(b) {
  const first = !world.prog.flags[b.flag];
  const t = b.t === 'warden' ? BOSS_TYPE : BOSSES[b.t] || ET[b.t];
  const body = b.appearance ? distinctMiniBoss(t, b.appearance) : t;
  const e = new Enemy(challengeType(body, bossChallengePattern(b,world.map.region)), b.x, b.y - (t.h || 40) * (b.size || 1) / 2 - 2, { lvl: world.map.lvl, hp: b.hp, name: b.name, boss: b, size: b.size });
  e.partyKey='boss_'+b.flag;e.sharedHomeX=e.wx;e.sharedHomeY=e.y;
  e.uniqueDrop = first ? b.drop : null;
  game.enemies.push(e);
  document.getElementById('boss-name').textContent = '☩ ' + b.name + ' ☩'; document.getElementById('boss-hp-fill').style.width = '100%';
}

// Only a map's confirmed shared catalogue can create or restore actors.
export function createSharedSpecialEnemy(d){
 const base=d.boss?createLairBoss(d.type):ET[d.type];if(!base)return null;
 const daily=d.lair?lairBossForDay(d.period):null;
 const lv=d.level,elite=d.elite;
 const e=new Enemy(elite?challengeType(base,null,true):base,d.x,d.ground-base.h*(elite?1.2:1)/2-(base.flying?85:2),{lvl:lv,elite,...(d.boss?{hp:d.lair?450+lv*85:400+lv*90,name:d.lair?daily.name:'CURSED GUARDIAN',boss:{t:d.type,flag:d.key,lair:d.lair,cursed:!d.lair}}:{})});
 if(d.boss&&daily)e.hp=e.maxHp=Math.round((450+lv*85)*daily.hp);
 if(elite&&!d.lair&&S.curses.includes('elite')){e.hp=e.maxHp=Math.round(e.maxHp*1.25);e.dmgMul*=1.25;}
 e.alertT=30;e.cool=1000;
 Object.assign(e,{partyKey:d.key,sharedHomeX:e.wx,sharedHomeY:e.y,sharedSpecialType:d.type,sharedSpecialAnchor:d.anchor});
 return e;
}
export function restoreSharedSpecialEnemy(d,row){
 if(!row||row.hp<=0)return;
 const old=game.enemies.find(e=>e.partyKey===d.key);
 if(!replaceSharedActor(old,row))return;
 game.enemies=game.enemies.filter(e=>e.partyKey!==d.key);
 const e=createSharedSpecialEnemy(d);if(!e)return;
 Object.assign(e,{sharedManaged:true,sharedGeneration:row.generation,sharedBaseHp:e.maxHp,wx:row.x,y:row.y,hp:row.hp,maxHp:row.maxHp});
 game.enemies.push(e);
}
export function updateSharedSpecialStage(stage,cleared,period,day){
 const l=world.lair,c=world.curse,obj=l||c;if(!obj)return;
 if(c&&Number.isInteger(day)){c.week=period;c.extra=['heal','mana','elite','damage'][day%4];S.curses=[...new Set([...c.def.curses,c.extra])];refreshEncounterDamage();}
 if(l&&Number.isInteger(day))l.daily=lairBossForDay(day);
 const final=specialLast(world.mapId);obj.wave=Math.min(stage,final-1);obj.done=stage===final&&cleared;
 const bar=document.getElementById('wave-display');
 if(bar)bar.textContent=obj.done?(l?'DAILY LAIR · CLEARED':'CURSE BROKEN'):stage===final?(l?'LAIR · FINAL BOSS':'CURSED · GUARDIAN'):(l?'LAIR':'CURSED')+' · WAVE '+stage+'/'+(final-1);
 // Equipment is awarded by the individual victory receipt, not every state update.
}
export function createSharedTowerEnemy(d){
 const base=d.boss?BOSSES[d.type]:ET[d.type];if(!base)return null;
 const variant=d.boss||d.elite?challengeType(base,d.boss?towerBossPattern(d.type,d.floor):null,d.elite):base;
 const type={...variant,rest:Math.max(220,Math.round((variant.rest||700)*towerTempo(d.floor)))};
 const e=new Enemy(type,d.x,d.ground-base.h*(d.elite?1.2:1)/2-(base.flying?85:2),{lvl:d.level,elite:d.elite,...(d.boss?{hp:900+d.floor*180,name:'TOWER · '+base.label}:{})});
 e.hp=e.maxHp=Math.min(2000000,Math.round(e.maxHp*towerHpMult(d.floor)));e.alertT=30;e.cool=Math.max(300,Math.round(850*towerTempo(d.floor)));
 Object.assign(e,{partyKey:d.key,sharedHomeX:e.wx,sharedHomeY:e.y,sharedTowerType:d.type,sharedTowerAnchor:d.anchor,sharedTowerFloor:d.floor,sharedTowerRewardBearer:d.rewardBearer});
 return e;
}
export function restoreSharedTowerEnemy(d,row){
 if(!row||row.hp<=0)return;
 const old=game.enemies.find(e=>e.partyKey===d.key);
 if(!replaceSharedActor(old,row))return;
 game.enemies=game.enemies.filter(e=>e.partyKey!==d.key);
 const confirmed=d.boss&&TOWER_BOSSES.includes(row.pose?.towerType)?{...d,type:row.pose.towerType}:d;
 const e=createSharedTowerEnemy(confirmed);if(!e)return;
 Object.assign(e,{sharedManaged:true,sharedGeneration:row.generation,sharedBaseHp:e.maxHp,wx:row.x,y:row.y,hp:row.hp,maxHp:row.maxHp});
 game.enemies.push(e);
}
export function updateSharedTowerFloor(floor,cleared){
 const t=world.tower;if(!t)return;
 const changed=t.floor!==floor;t.floor=floor;t.active=!cleared&&floor>0;t.cleared=cleared?floor:Math.max(0,floor-1);
 if(floor>0){const lv=towerLevel(floor);S.regionLevel=lv;S.foeDmg=encounterBalance(lv,player.level,1).damage*towerDamageMult(floor);}
 const bar=document.getElementById('wave-display');
 if(bar)bar.textContent='TOWER · FLOOR '+floor+(cleared?' CLEARED':floor>0&&floor%5===0?' · BOSS':'')+' · BEST '+(world.prog.flags.tower_best||0);
 if(changed&&floor>0)notif('Tower floor '+floor+(floor%5===0?' — Guardian':''));
}
export function createSharedTrialEnemy(d){
 const t=d.type==='warden'?BOSS_TYPE:ET[d.type];if(!t)return null;
 const e=new Enemy(t,d.x,d.floor-t.h/2-2);
 Object.assign(e,{partyKey:d.key,sharedHomeX:e.wx,sharedHomeY:e.y,sharedTrialType:d.type,sharedTrialAnchor:d.anchor,sharedTrialView:d.view,sharedSpawnDelay:d.delay,hidden:d.delay>0});
 return e;
}
export function restoreSharedTrialEnemy(d,row){
 if(row.hp<=0)return;
 let e=game.enemies.find(e=>e.partyKey===d.key);
 if(!replaceSharedActor(e,row))return;
 game.enemies=game.enemies.filter(e=>e.partyKey!==d.key);
 e=createSharedTrialEnemy(d);if(!e)return;
 Object.assign(e,{sharedManaged:true,sharedGeneration:row.generation,sharedBaseHp:e.maxHp,wx:row.x,y:row.y,hp:row.hp,maxHp:row.maxHp,sharedSpawnDelay:Math.max(0,Number(row.pose?.spawnDelay)||0),hidden:!!row.pose?.hidden});
 game.enemies.push(e);
}
export function prepareSharedCandidate(key){
 let e=game.enemies.find(e=>e.partyKey===key&&!e.dead);
 if(e)return e;
 const m=world.map;if(!m)return null;
 if(/^s\d+$/.test(key)){
  const s=world.spawners[Number(key.slice(1))];if(!s)return null;
  if(s.e)game.enemies=game.enemies.filter(e=>e!==s.e);
  spawnFrom(s);return s.e;
 }
 const b=m.boss,h=m.legendary;
 if(b&&key==='boss_'+b.flag){game.enemies=game.enemies.filter(e=>e.partyKey!==key);spawnBoss(b);}
 else if(h&&key==='boss_'+h.flag){game.enemies=game.enemies.filter(e=>e.partyKey!==key);spawnLegendary(h);}
 return game.enemies.find(e=>e.partyKey===key&&!e.dead)||null;
}
export function restoreSharedEnemy(key,row){
 if(row.hp<=0)return;
 if(/^s\d+$/.test(key)){restoreSharedSpawn(key,row);return;}
 const old=game.enemies.find(e=>e.partyKey===key);
 if(!replaceSharedActor(old,row))return;
 game.enemies=game.enemies.filter(e=>e.partyKey!==key);
 const e=prepareSharedCandidate(key);if(e)Object.assign(e,{sharedManaged:true,sharedGeneration:row.generation,sharedBaseHp:e.maxHp,wx:row.x,y:row.y,hp:row.hp,maxHp:row.maxHp});
}
// Simulation budget: only enemies near the knight think and move (bosses always do).
export function isActive(e) { return (e.isBoss&&!e.bossDef?.legendary) || (Math.abs(e.wx - player.x) < 900 && Math.abs(e.y - player.y) < 520); }

// Boss-only traversal rewards are proof of a victory in older saves.
export function reconcileBossAbilities(p,maps=MAPS){
  const bosses=Object.values(maps).map(m=>m.boss).filter(b=>b?.flag&&b.drop?.[0]==='ability');
  for(const b of bosses){
    const id=b.drop[1];
    if(p.flags[b.flag])p.abilities.add(id);
    else if(!p.journey&&bosses.filter(x=>x.drop[1]===id).length===1&&p.abilities.has(id))p.flags[b.flag]=true;
  }
}
// Present the same chapter transition in solo and shared combat.
function showChapterCompletion(flags,flag){
 const card=chapterCompletion(CHAPTERS,flags,flag);if(!card)return;
 if(card.final){world.chapterCard=null;world.ending={t:0,...card};flash('#ffffff',.8);notif('✦ Campaign complete — the Tower of Ascension awaits.');}
 else{world.ending=null;world.chapterCard={t:0,...card};}
}
// Save progression before optional loot/XP/mastery callbacks.
function recordBossDefeat(e){
  if(practice)return;
  const b=e.bossDef,p=world.prog;
  if(!p||!b?.flag||e.minion||!e.dead||e.hp!==0||e.fell||e.bossRecorded)return;
  if(b.lair){completeLair(e);return;}
  if(b.cursed){completeCurse(e);return;}
  if(b.legendary){completeLegendary(e);return;}
  if(b.secret){e.bossRecorded=true;p.flags[b.flag]=true;world.bossDone=2500;addGold(1800);save();notif('Hidden sanctum conquered — claim your Mythic reward in Haven.');return;}
  const firstKill=!p.flags[b.flag],ability=b.drop?.[0]==='ability'?b.drop[1]:null;
  const newAbility=ability&&!p.abilities.has(ability);
  p.flags[b.flag]=true;
  if(ability)p.abilities.add(ability);
  e.bossRecorded=true;world.bossDone=2500;trackCache=null;
  save();
  if(newAbility&&ABILITIES[ability]){const a=ABILITIES[ability];notif('✦ Ability learned: '+a.name+' — '+a.how);flash('#c8ffdd',.35);}
  if(b.ending&&firstKill&&p.journey){addGold(1000*p.journey);p.flags['journey_complete_'+p.journey]=true;save();}
  if(firstKill)showChapterCompletion(p.flags,b.flag);
  if(b.defense)learnDefense(b.defense);
  if(b.unseal)notif('✦ '+b.unseal);
  if(e.uniqueDrop&&!ability)soulOrbs.push({wx:e.wx+14,y:e.y-24,vy:-4,life:99999,pulse:0,gear:e.uniqueDrop});
}
// Never silently leave an unfinished story boss room empty. Recover the
// existing fight (HP unchanged), or respawn only if the encounter is absent.
export function repairBossEncounter(dt){
  const b=world.map?.boss,p=world.prog;
  if(b&&sharedBossBlocked(b.flag))return;
  if(!b||!p||p.flags[b.flag]){world.bossMissingT=0;return;}
  const current=game.enemies.filter(e=>e.bossDef?.flag===b.flag&&!e.minion);
  const defeated=current.find(e=>e.dead&&e.hp===0&&!e.fell);
  if(defeated){recordBossDefeat(defeated);world.bossMissingT=0;return;}
  const living=current.find(e=>!e.dead);
  if(living){
    world.bossMissingT=0;
    const invalid=!Number.isFinite(living.wx)||!Number.isFinite(living.y)||!Number.isFinite(living.vx)||!Number.isFinite(living.vy);
    const stranded=living.y>world.map.h+80||living.y< -100;
    if(invalid||stranded){
      Object.assign(living,{wx:b.x,y:b.y-living.h/2-2,vx:0,vy:0,hidden:false,state:'chase',stateT:0,atk:null,cool:650,broken:0});
      notif('☩ Boss encounter restored');
    }
    return;
  }
  world.bossMissingT=(world.bossMissingT||0)+dt;
  if(world.bossMissingT>=1000){
    world.bossMissingT=0;spawnBoss(b);notif('☩ Unfinished boss encounter restored');
  }
}
// enemy deaths: regular rewards and counters
function rollTowerEquipment(floor,boss,elite,luck,guaranteed=false,confirmedType=null){
 const guardian=boss?towerRewardGuardian(confirmedType||towerPlan(floor)[0]?.type,floor):null;
 const profile=towerLootProfile(floor,boss,elite,luck,guaranteed);
 if(!boss&&Math.random()>=profile.chance)return null;
 if(boss){
  const rarity=rollRarity({floor:profile.floor,luck}),named=selectGuardianUnique(guardian,rarity);
  if(named)return rollItem(named.slot,named.id,profile.level,{rarity,guardian,rollLuck:totalAttr('luk')});
  const set=regionalSetDrop('tower',profile.level,luck,profile.floor);
  const slots=Object.keys(WORLD_BASES),slot=set?.slot||slots[Math.floor(Math.random()*slots.length)],bases=WORLD_BASES[slot];
  return rollItem(slot,set?.base||bases[Math.floor(Math.random()*bases.length)],profile.level,{rarity,setId:set?.setId,luck,rollLuck:totalAttr('luk'),guardian});
 }
 const set=regionalSetDrop('tower',profile.level,luck,profile.floor);
 const slots=Object.keys(WORLD_BASES),slot=set?.slot||slots[Math.floor(Math.random()*slots.length)],bases=WORLD_BASES[slot];
 return rollItem(slot,set?.base||bases[Math.floor(Math.random()*bases.length)],profile.level,{floor:profile.floor,rarity:set?.rarity,setId:set?.setId,luck,rollLuck:totalAttr('luk'),guardian});
}
function onEnemyDeath(e) {
  if(practice)return;
  if (!world.prog || e.minion) return;
  if((world.lair&&e.bossDef?.lair)||e.bossDef?.cursed)return;
  for (const [qid, q] of Object.entries(QUESTS)) if (q.kind === 'hunt' && world.prog.quests[qid] === 'active' && (e.type === ET[q.type] || e.type.base === q.type || e.type.hurtId === q.type)) {
    const n = world.prog.qkills[qid] = Math.min(q.count, (world.prog.qkills[qid] || 0) + 1);
    notif(n >= q.count ? `✦ ${q.name}: done — return to ${q.who}` : `${q.name}: ${n}/${q.count}`);
  }
  const r = world.map && world.map.region, t = TRIALS[r];
  if (t && !e.isBoss && !world.prog.flags['trial_' + r]) {
    const n = world.prog.kills[r] = (world.prog.kills[r] || 0) + 1;
    if (n <= t.kills && (n === t.kills || n % 5 === 0)) notif(`${t.name}: ${n}/${t.kills} foes slain`);
    checkTrials();
  }
  const towerFloor=S.mode==='tower'?e.sharedTowerFloor||world.tower?.floor:0;
  const lv = towerFloor?towerLootProfile(towerFloor).level:world.map ? world.map.lvl : 5;
  let gold = Math.round((3 + lv * 1.6) * (e.elite ? 4 : 1) * (e.isBoss ? 12 : 1) * (.7 + Math.random() * .6) * lootMult());   // LUK: more gold
  if (!e.isBoss && Math.random() < treasureChance()) { gold *= 5; floatTxt(e.wx, e.y - 50, 'TREASURE!', '#ffd24a'); }   // LUK: treasure pouches
  gold = Math.round(gold * (1 + ((S.kit && S.kit.stats.gold) || 0) / 100));                   // gold find from gear
  soulOrbs.push({ wx: e.wx - 10, y: e.y - 18, vy: -3, life: 900, pulse: 0, gold });
  if (!e.minion) onKill(e);
  if (e.lastWeapon) gainMastery(e.lastWeapon, Math.max(1, Math.round((e.type.xp || 8) * (e.xpMul || 1) * (e.isBoss ? 3 : 1))));   // weapon mastery XP
  const L = lootMult();
  if(towerFloor){const item=rollTowerEquipment(towerFloor,e.isBoss,e.elite,L,e.sharedTowerRewardBearer,e.sharedTowerType);if(item){deliverEquipment(item);}}
  else if (!e.isBoss && Math.random() < equipmentDropChance({elite:e.elite,luck:L})) {                               // gear drops — LUK raises the odds and the rarity
    const setDrop=regionalSetDrop(r,lv,L,e.elite?'uncommon':'common'),slot=setDrop?.slot||Object.keys(WORLD_BASES)[Math.floor(Math.random()*6)],bases=WORLD_BASES[slot];
    soulOrbs.push({wx:e.wx+8,y:e.y-22,vy:-4,life:99999,pulse:0,item:rollItem(slot,setDrop?.base||bases[Math.floor(Math.random()*bases.length)],lv,setDrop?{rarity:setDrop.rarity,setId:setDrop.setId,rollLuck:totalAttr('luk')}:{floor:e.elite?'uncommon':'common',luck:L,rollLuck:totalAttr('luk')})});
  }
  if (Math.random() < (e.isBoss ? 1 : e.elite ? .25 : .015) * L) soulOrbs.push({ wx: e.wx - 4, y: e.y - 20, vy: -3.5, life: 2400, pulse: 0, gem: rollGem(lv) });
  if(e.bossDef)recordBossDefeat(e);
}
// loot orbs the world adds (gold, gear) — returns true when picked up
export function collectWorldOrb(o) {
  if(practice)return true;
  if (o.gold) { addGold(o.gold); floatTxt(player.x, player.y - 46, '+' + o.gold + ' g', '#ffd24a'); return true; }
  if (o.gear) { if (o.gear[0] === 'ability') learnAbility(o.gear[1]); else unlockGear(o.gear[0], o.gear[1], 'rare'); return true; }
  if (o.item) return addItem(o.item);
  if (o.gem) { world.prog.gems.push(o.gem); notif(`● ${gemName(o.gem)}`); save(); return true; }
  return false;
}

export const ABILITIES = {
  walljump: { name: 'Wall Jump', how: 'hold toward a wall in mid-air to slide down it. Jump while still holding toward it to kick up and grab it again higher — chain kicks to climb. Jump without holding toward it to kick across to the other wall' },
  breaker: { name: 'Breaker Dash', how: 'dash into rune-cracked stone to shatter it' },
  glide: { name: 'Soul Glide', how: 'hold Jump while falling to float across wide gaps' },
  ledge: { name: 'Ledge Grab', how: 'jump at an edge and hold toward it to hang, then Up or Jump to climb' },
};
// ── defense moves: one on the defense button at a time (Armory → Powers → Defense)
function learnDefense(id) {
  const p = world.prog; if (!DEFENSES[id] || p.defenses.includes(id)) return;
  p.defenses.push(id);
  const D = DEFENSES[id]; notif(`✦ Defense learned: ${D.icon} ${D.name} — equip it in the Armory (Powers → Defense)`);
  flash('#c8e8ff', .35); markAP(); save();
}
export function defenseInfo() {
  const p = world.prog;
  return DEFENSE_IDS.map(id => ({ id, ...DEFENSES[id], owned: p.defenses.includes(id), equipped: S.defense === id }));
}
export function setDefense(id) {
  const p = world.prog; if (!p.defenses.includes(id)) return false;
  p.defense = id; S.defense = id; player.guarding = false; defenseLabels(); save(); return true;
}
function defenseLabels() {                                          // the touch button and the key hint name the equipped move
  const n = DEFENSES[S.defense] ? DEFENSES[S.defense].name : 'Dash';
  for (const elId of ['def-btn-label', 'def-key-label']) { const el = document.getElementById(elId); if (el) el.textContent = n; }
}
function learnAbility(id) {
  if (world.prog.abilities.has(id)) return;
  world.prog.abilities.add(id);
  const a = ABILITIES[id]; notif('✦ Ability learned: ' + a.name + ' — ' + a.how);
  flash('#c8ffdd', .35); save();
}
function unlockGear(slot, id, floor = 'uncommon') {                // a signature item: rolled at a random rarity (never below floor)
  const lv = world.map ? world.map.lvl : 5;
  deliverEquipment(rollItem(slot, id, lv, { floor, luck: lootMult(), rollLuck:totalAttr('luk') }));
}
// Progression is awarded only from the player's own server-issued death receipt.
export function grantSharedProgress(claim,party=null){
 const p=world.prog,m=MAPS[claim.map],key='shared_progress_'+claim.id;
 if(!p||!m||practice)return false;
 if(p.flags[key])return true;
 const b=m.boss;
 const special=specialMap(claim.map)&&specialSlot(claim.enemy);
 if(special){
  const d=specialPlan(claim.map,special.period,special.stage,{boss:m.curse?.boss,level:m.lvl,width:m.w,ground:m.floor})[special.index];if(!d)return false;
  p.flags[key]=true;
  if(d.boss&&d.lair){const daily=lairBossForDay(d.period),flag='lair_clear_'+daily.day;if(!p.flags[flag]){p.flags[flag]=true;addGold(350+Math.min(35,player.level)*30);}claimLairReward(daily);}
  else if(d.boss){const c={def:m.curse,week:d.period};if(!p.flags[curseKey(c)]){p.flags[curseKey(c)]=true;addGold(400+c.def.lvl*35);}claimCurse(c);}
  else{const type=ET[d.type];for(const [qid,q] of Object.entries(QUESTS))if(q.kind==='hunt'&&p.quests[qid]==='active'&&(d.type===q.type||type?.base===q.type||type?.hurtId===q.type))p.qkills[qid]=Math.min(q.count,(p.qkills[qid]||0)+1);}
  trackCache=null;save();return true;
 }
 const tower=claim.map==='ascension_tower'&&towerSlot(claim.enemy);
 if(tower){
  const d=towerPlan(tower.floor)[tower.index];if(!d||!party)return false;
  p.flags[key]=true;
  if(!d.boss){const type=ET[d.type];for(const [qid,q] of Object.entries(QUESTS))if(q.kind==='hunt'&&p.quests[qid]==='active'&&(d.type===q.type||type?.base===q.type||type?.hurtId===q.type))p.qkills[qid]=Math.min(q.count,(p.qkills[qid]||0)+1);}
  if(towerReceiptProgress(p.flags,party,tower)){
   const best=Math.max(0,Number(p.flags.tower_best)||0);
   if(tower.floor>best){p.flags.tower_best=tower.floor;if(tower.floor%5===0){addGold(300+tower.floor*40);p.dust+=Math.min(100,10+tower.floor);notif('Tower milestone: +gold and soul dust');}}
  }
  trackCache=null;save();return true;
 }
 const trial=claim.map==='trial'&&trialSlot(claim.enemy),trialType=claim.loot?.type;
 if(trial){
  if(![...TRIAL_TYPES,'warden'].includes(trialType))return false;
  p.flags[key]=true;
  for(const [qid,q] of Object.entries(QUESTS))if(q.kind==='hunt'&&p.quests[qid]==='active'&&trialType===q.type)p.qkills[qid]=Math.min(q.count,(p.qkills[qid]||0)+1);
  trackCache=null;save();return true;
 }
 const match=/^s(\d+)$/.exec(claim.enemy||'');
 if(match){
  const credits=creditOrdinaryHunt(p,claim);if(!credits)return false;
  for(const q of credits){if(q.joined)notif('Party quest accepted: '+QUESTS[q.id].name);notif(QUESTS[q.id].name+': '+q.count+'/'+q.total);}
  const r=m.region;if(TRIALS[r]&&!p.flags['trial_'+r])p.kills[r]=(p.kills[r]||0)+1;
  trackCache=null;checkTrials();save();return true;
 }
 if(m.legendary&&claim.enemy==='boss_'+m.legendary.flag){completeLegendary({bossDef:m.legendary});p.flags[key]=true;save();return true;}
 if(!b?.flag||claim.enemy!=='boss_'+b.flag||b.lair||b.cursed||b.legendary)return false;
 // Resolve from the local map catalogue, never from arbitrary client loot metadata.
 const first=!p.flags[b.flag],ability=b.drop?.[0]==='ability'?b.drop[1]:null;
 if(first&&b.drop&&!ability&&!b.secret){
  const pending='shared_signature_'+(p.journey||0)+'_'+b.flag;
  if(!p.flags[pending]){p.flags[pending]=rollItem(b.drop[0],b.drop[1],m.lvl||5,{floor:'rare',luck:lootMult(),rollLuck:totalAttr('luk')});if(!shouldDeferEquipment(bagUsed(p),INV_CAP,S.armoryOpen)){const item=p.flags[pending];delete p.flags[pending];if(!addItem(item))p.flags[pending]=item;}}
 }
 p.flags[key]=true;p.flags[b.flag]=true;
 if(ability&&!p.abilities.has(ability)){p.abilities.add(ability);if(ABILITIES[ability])notif('✦ Ability learned: '+ABILITIES[ability].name);}
 if(b.defense)learnDefense(b.defense);
 if(first&&b.secret){addGold(1800);notif('Hidden sanctum conquered — claim your Mythic reward in Haven.');}
 if(first&&b.ending&&p.journey){addGold(1000*p.journey);p.flags['journey_complete_'+p.journey]=true;}
 if(first&&world.mapId===claim.map)showChapterCompletion(p.flags,b.flag);
 if(world.mapId===claim.map){
  world.bossDone=2500;
  for(const e of game.enemies)if(e.bossDef?.flag===b.flag){e.bossRecorded=true;settleDefeatedActor(e,e.dead?e.deathT:50);}
  document.getElementById('boss-bar').style.display='none';
 }
 removeOpenedSeals(platforms,p.flags);
 trackCache=null;checkTrials();save();
 if(first){notif('☩ Party victory: '+b.name);if(b.unseal)notif('✦ '+b.unseal);}
 return true;
}
// Private rewards are delivered to inventory, not contested ground pickups.
export function grantSharedLoot(claim){
 const p=world.prog,flag='shared_loot_'+claim.id;
 if(p.flags[flag])return true;
 const m=MAPS[claim.map],meta=claim.loot||{};
 if(!m||!claim.enemy)return false;
 const sp=/^s\d+$/.test(claim.enemy)?m.spawns?.[Number(claim.enemy.slice(1))]:null;
 const trial=claim.map==='trial'&&trialSlot(claim.enemy),trialType=trial&&[...TRIAL_TYPES,'warden'].includes(meta.type)?meta.type:null;
 const tower=claim.map==='ascension_tower'&&towerSlot(claim.enemy),planned=tower?towerPlan(tower.floor)[tower.index]:null,towerEnemy=planned?.boss&&TOWER_BOSSES.includes(meta.type)?{...planned,type:meta.type}:planned;
 const special=specialMap(claim.map)&&specialSlot(claim.enemy),specialEnemy=special?specialPlan(claim.map,special.period,special.stage,{boss:m.curse?.boss,level:m.lvl,width:m.w,ground:m.floor})[special.index]:null;
 const boss=!!m.boss&&claim.enemy==='boss_'+m.boss.flag||trialType==='warden'||!!towerEnemy?.boss||!!specialEnemy?.boss;
 if(m.legendary&&claim.enemy==='boss_'+m.legendary.flag){p.flags[flag]=true;save();return true;}
 if(!sp&&!boss&&!trialType&&!towerEnemy&&!specialEnemy)return false;
 const rf=REGION_FOES[m.region],idx=sp?Number(claim.enemy.slice(1)):0;
 const type=specialEnemy&&!specialEnemy.boss?ET[specialEnemy.type]:towerEnemy&&!towerEnemy.boss?ET[towerEnemy.type]:sp?ET[rf?.[sp.t]&&idx%3!==2?rf[sp.t]:sp.t]:trialType&&trialType!=='warden'?ET[trialType]:null;
 // Keep the rolled items in the save so a full bag never rerolls or loses a reward.
 const pending='shared_pending_'+claim.id;
 let r=p.flags[pending];const alreadyPending=!!r;
 if(!r){
  const lv=towerEnemy?towerLootProfile(towerEnemy.floor).level:m.lvl||5,elite=!!(sp?.elite||towerEnemy?.elite||specialEnemy?.elite),L=lootMult(),souls=[];
  if(boss){for(const id of BOSS_SOULS[towerEnemy?.type||m.boss?.t]||['blood','drain'])if(SOUL[id])souls.push(id,id);}
  else if(type){
   if(type.soul&&Math.random()<soulDropChance({elite,tower:!!towerEnemy,luck:totalAttr('luk')}))souls.push(type.soul.id);
   if(type.soul2&&Math.random()<soulDropChance({elite,tower:!!towerEnemy,luck:totalAttr('luk'),secondary:true}))souls.push(type.soul2.id);
  }
  let gold=Math.round((3+lv*1.6)*(elite?4:1)*(boss?12:1)*(.7+Math.random()*.6)*L*(1+((S.kit?.stats.gold)||0)/100));
  if(!boss&&Math.random()<treasureChance())gold*=5;
  let item=null;if(towerEnemy)item=rollTowerEquipment(towerEnemy.floor,boss,elite,L,towerEnemy.rewardBearer,towerEnemy.type);else if(!boss&&Math.random()<equipmentDropChance({elite,luck:L})){const set=regionalSetDrop(m.region,lv,L,elite?'uncommon':'common'),slot=set?.slot||Object.keys(WORLD_BASES)[Math.floor(Math.random()*6)],bases=WORLD_BASES[slot];item=rollItem(slot,set?.base||bases[Math.floor(Math.random()*bases.length)],lv,set?{rarity:set.rarity,setId:set.setId,rollLuck:totalAttr('luk')}:{floor:elite?'uncommon':'common',luck:L,rollLuck:totalAttr('luk')});}
  r={gold,souls,item,gem:Math.random()<(boss?1:elite?.25:.015)*L?rollGem(lv):null,hp:boss?2:Math.random()<.1*L?1:0,mp:boss?2:Math.random()<.13*L?1:0};
  p.flags[pending]=r;save();
 }
 return deliverSharedRoll(claim.id,r,!!p.flags[pending]&&alreadyPending);
}
function deliverSharedRoll(id,r,defer=false,manual=false){
 const p=world.prog,flag='shared_loot_'+id,pending='shared_pending_'+id;
 if(p.flags[flag])return true;
 // Mark before any helper that saves. All rewards are applied synchronously.
 p.flags[flag]=true;delete p.flags[pending];
 addGold(r.gold);
 for(const id of r.souls)if(SOUL[id])game.collectSoul(SOUL[id]);
 if(r.gem)p.gems.push(r.gem);
 for(const kind of ['hp','mp'])for(let i=0;i<r[kind];i++)game.collectPotion(kind);
 if(r.item){if(manual)addItem(r.item);else deliverEquipment(r.item,defer);}
 save();notif('Personal loot received · +'+r.gold+' gold');return true;
}
function addItem(inst) {
  const p = world.prog;
  if (bagUsed(p) >= INV_CAP) { notif('🎒 Your bag is full — salvage something in the Armory'); return false; }
  p.inv.push(inst); p.owned.add(inst.base);
  const r = RARITY[inst.rarity],set=setFor(inst); notif(`✦ ${set?'Set':r.name}: ${itemName(inst)}`); if (set||r.i >= 3) flash(itemColor(inst), .25);
  save(); return true;
}


// New guaranteed equipment can enter the bag only when there is room and no inventory editing.
function deliverEquipment(inst,forceDefer=false){
 const p=world.prog;
 if(!forceDefer&&!shouldDeferEquipment(bagUsed(p),INV_CAP,S.armoryOpen))return addItem(inst);
 p.flags['bag_pending_'+inst.uid]=inst;save();
 notif('Equipment saved in Pending rewards — claim it from the Armory.');
 return true;
}
function pendingRewardEntries(){
 const p=world.prog,f=p.flags,rows=equipmentInbox(f).map(({key,item})=>({key,name:baseItem(item.slot,item.base)?itemName(item):item.base}));
 for(const [key,r] of Object.entries(f))if(key.startsWith('shared_pending_')&&r?.item&&!f['shared_loot_'+key.slice(15)])rows.push({key,name:baseItem(r.item.slot,r.item.base)?itemName(r.item):r.item.base});
 for(const m of Object.values(MAPS))if(m.legendary&&f[m.legendary.flag]&&!f[m.legendary.flag+'_reward'])rows.push({key:'legacy:'+m.legendary.flag,name:m.legendary.name+' reward'});
 for(const key of Object.keys(f)){
  if(!f[key])continue;
  if(/^lair_clear_\d+$/.test(key)&&!f['lair_reward_'+key.slice(11)])rows.push({key:'legacy:'+key,name:'Daily Lair reward'});
  const curse=/^curse_([a-z]+)_(\d+)$/.exec(key);
  if(curse&&!f[key+'_reward']&&CURSED_DUNGEONS.some(d=>d.id===curse[1]))rows.push({key:'legacy:'+key,name:'Cursed Dungeon reward'});
  if(/^(journey_complete_[1-7]|curse_abyss_\d+|secret_(echo|glass|star))$/.test(key)&&!f['mythic_claim_'+key]&&!LAB)rows.push({key:'mythic:'+key,name:'Mythic reward'});
 }
 return rows;
}
export function claimPendingReward(key){
 const p=world.prog;
 if(practice||bagUsed(p)>=INV_CAP||!pendingRewardEntries().some(r=>r.key===key))return false;
 const existing=equipmentInbox(p.flags).find(r=>r.key===key);
 if(existing){delete p.flags[key];if(!addItem(existing.item)){p.flags[key]=existing.item;return false;}return true;}
 if(key.startsWith('shared_pending_'))return deliverSharedRoll(key.slice(15),p.flags[key],false,true);
 if(key.startsWith('mythic:'))return claimMythicRewards(key.slice(7));
 const flag=key.slice(7);
 if(flag.startsWith('legendary_')){const h=Object.values(MAPS).find(m=>m.legendary?.flag===flag)?.legendary;if(h)claimLegendary(h,true);return !!p.flags[flag+'_reward'];}
 if(flag.startsWith('lair_clear_')){const day=Number(flag.slice(11));claimLairReward(lairBossForDay(day),true);return !!p.flags['lair_reward_'+day];}
 const match=/^curse_([a-z]+)_(\d+)$/.exec(flag),def=match&&CURSED_DUNGEONS.find(d=>d.id===match[1]);
 if(def){claimCurse({def,week:Number(match[2])},true);return !!p.flags[flag+'_reward'];}
 return false;
}
function claimLairReward(daily,manual=false){
  const p=world.prog,key='lair_reward_'+daily.day;
  if(p.flags[key]||!p.flags['lair_clear_'+daily.day])return;
  const reward=rollItem('weapon',daily.reward,Math.max(5,Math.min(35,player.level)),{rarity:'epic',rollLuck:totalAttr('luk')});
  p.flags[key]=true; if(!(manual?addItem:deliverEquipment)(reward))delete p.flags[key];save();
}
function completeLair(e){
  const l=world.lair,p=world.prog;if(!l||e!==l.boss)return;
  e.bossRecorded=true;l.done=true;
  for(const m of game.enemies)if(m!==e&&m.minion){m.dead=true;m.deathT=0;}
  game.timers.length=0;enemyShots.length=0;hazards.length=0;
  const key='lair_clear_'+l.daily.day;
  if(!p.flags[key]){p.flags[key]=true;addGold(350+Math.min(35,player.level)*30);save();}
  claimLairReward(l.daily);
  document.getElementById('wave-display').textContent='DAILY LAIR · CLEARED';
  notif('Lair conquered! '+(p.flags['lair_reward_'+l.daily.day]?'Daily reward claimed.':'Free an inventory slot to claim your epic reward.'));
}
function updateTower(dt){
 const t=world.tower,p=world.prog;if(!t||player.dead||sharedPreview())return;
 if(t.active){
   if(game.enemies.some(e=>!e.dead))return;
   // Falling out of bounds must never count as a completed challenge.
   if(t.enemies.some(e=>e.fell||e.hp>0)){t.active=false;t.floor--;t.wait=1200;notif('Encounter reset — try this floor again.');return;}
   t.active=false;t.cleared=t.floor;t.wait=2600;
   const best=Math.max(0,Number(p.flags.tower_best)||0);
   if(t.floor>best){p.flags.tower_best=t.floor;
     if(t.floor%5===0){addGold(300+t.floor*40);p.dust+=Math.min(100,10+t.floor);notif('Milestone: +gold and soul dust');}
     save();
   }
   document.getElementById('wave-display').textContent='TOWER · FLOOR '+t.floor+' CLEARED · BEST '+Math.max(best,t.floor);
   return;
 }
 if((t.wait-=dt)>0)return;
 const floor=++t.floor,lv=towerLevel(floor),boss=floor%5===0;
 S.regionLevel=lv;S.foeDmg=encounterBalance(lv,player.level,1).damage*towerDamageMult(floor);
 t.enemies=towerPlan(floor,{x:player.x,width:world.map.w,ground:world.map.floor}).map(createSharedTowerEnemy).filter(Boolean);
 game.enemies.push(...t.enemies);
 t.active=true;document.getElementById('wave-display').textContent='TOWER · FLOOR '+floor+(boss?' · BOSS':'')+' · BEST '+(p.flags.tower_best||0);notif('Tower floor '+floor+(boss?' — Guardian':''));
}
function updateLair(dt){
  const l=world.lair;if(!l||sharedPreview())return;
  if(l.done)return;
  if(l.boss){
    if(l.boss.dead&&!l.boss.bossRecorded){if(l.boss.hp===0&&!l.boss.fell)completeLair(l.boss);else{l.boss=null;l.wait=1000;}}
    return;
  }
  if(game.enemies.some(e=>!e.dead))return;
  if((l.wait-=dt)>0)return;
  if(l.wave<LAIR_WAVES.length){
    const types=LAIR_WAVES[l.wave++].map((id,i)=>{const swaps={morph:['skeleton','ghost','bat'],beast:['blood_knight','gargoyle','skeleton'],speed:['bat','skeleton','gargoyle'],summon:['skeleton','necromancer','ghost'],magic:['necromancer','ghost','gargoyle'],ranged:['necromancer','blood_knight','gargoyle'],physical:['blood_knight','skeleton','blood_knight']};return (id.startsWith('elite:')?'elite:':'')+swaps[l.daily.id][i%3];}),lv=S.regionLevel;
    for(const [i,id] of types.entries()){
      const elite=id.startsWith('elite:'),t=ET[id.replace('elite:','')],type=elite?challengeType(t,null,true):t;
      const side=i%2?1:-1,dist=220+Math.floor(i/2)*85;
      const x=Math.max(90,Math.min(world.map.w-90,player.x+side*dist));
      const sz=elite?1.2:1;
      const y=world.map.floor-t.h*sz/2-(t.flying?75:2);
      const e=new Enemy(type,x,y,{lvl:lv,elite});e.alertT=30;game.enemies.push(e);
    }
    l.wait=2200;document.getElementById('wave-display').textContent='LAIR · WAVE '+l.wave+'/'+LAIR_WAVES.length;
    notif('Wave '+l.wave+' — survive');return;
  }
  const t=createLairBoss(l.daily.id), x=player.x<900?1250:550, lv=S.regionLevel;
  const e=new Enemy(t,x,world.map.floor-t.h/2-2,{lvl:lv,hp:450+lv*85,name:l.daily.name,boss:{t:l.daily.id,flag:'lair_clear_'+l.daily.day,lair:true}});
  e.hp=e.maxHp=Math.round((450+lv*85)*l.daily.hp);e.alertT=30;e.cool=1000;l.boss=e;game.enemies.push(e);
  document.getElementById('boss-name').textContent='☩ '+l.daily.name+' ☩';
  document.getElementById('boss-hp-fill').style.width='100%';
  document.getElementById('wave-display').textContent='LAIR · FINAL BOSS';
  notif('☩ '+l.daily.name+' approaches ☩');
}


const curseLabels={heal:'Health potions −60%',mana:'Mana potions −60%',elite:'Elite strength +25%',damage:'Enemy damage +30%'};
function curseKey(c){return 'curse_'+c.def.id+'_'+c.week;}
const MYTHIC_REWARDS=[{"slot":"head","base":"mythic_circlet","special":"immortal_resolve"},{"slot":"chest","base":"mythic_plate","special":"immortal_resolve"},{"slot":"cloak","base":"mythic_mantle","special":"phantom_veil"},{"slot":"hands","base":"mythic_grips","special":"astral_recovery"},{"slot":"feet","base":"mythic_steps","special":"astral_recovery"}];
function claimEternalEssence(){
 const p=world.prog;
 const keys=Object.keys(p.flags).filter(k=>p.flags[k]&&(/^(journey_complete_[1-7]|curse_abyss_\d+|secret_(echo|glass|star))$/.test(k))&&!p.flags['essence_claim_'+k]);
 if(!keys.length)return;
 for(const k of keys){p.flags['essence_claim_'+k]=true;p.essence=(p.essence||0)+(k.startsWith('secret_')?3:k.startsWith('journey_')?2:1);}
 save();notif('Eternal Essence received: '+p.essence+' available.');
}
function claimMythicRewards(selected){
 const p=world.prog;if(LAB||bagUsed(p)>=INV_CAP)return;
 // Claims persist across restarts and journeys, including a full inventory at the moment of victory.
 const pending=Object.keys(p.flags).filter(k=>p.flags[k]&&(/^journey_complete_[1-7]$/.test(k)||/^curse_abyss_\d+$/.test(k)||/^secret_(echo|glass|star)$/.test(k))&&!p.flags['mythic_claim_'+k]);
 if(!pending.includes(selected))return false;
 const k=selected,n=Number(k.split('_').pop()),r=k.startsWith('secret_')?MYTHIC_REWARDS.find(r=>r.base===({secret_echo:'mythic_circlet',secret_glass:'mythic_mantle',secret_star:'mythic_plate'}[k])):MYTHIC_REWARDS[(n-1+MYTHIC_REWARDS.length)%MYTHIC_REWARDS.length];
 const item=rollItem(r.slot,r.base,Math.max(1,Math.min(23,player.level)),{rarity:'mythic',rollLuck:totalAttr('luk')});item.special=r.special;
 p.flags['mythic_claim_'+k]=true;if(!addItem(item))delete p.flags['mythic_claim_'+k];save();return !!p.flags['mythic_claim_'+k];
}
function claimCurse(c,manual=false){
 const p=world.prog,k=curseKey(c)+'_reward';
 if(!p.flags[curseKey(c)]||p.flags[k])return;
 const reward=rollItem('weapon',c.def.reward,c.def.lvl,{rarity:c.def.id==='abyss'?'legendary':'epic',rollLuck:totalAttr('luk')});
 p.flags[k]=true;if(!(manual?addItem:deliverEquipment)(reward))delete p.flags[k];save();
}
function completeCurse(e){
 const c=world.curse,p=world.prog;if(!c||c.boss!==e)return;
 e.bossRecorded=true;c.done=true;for(const m of game.enemies)if(m.minion){m.dead=true;m.deathT=0;}
 hazards.length=0;enemyShots.length=0;game.timers.length=0;
 if(!p.flags[curseKey(c)]){p.flags[curseKey(c)]=true;addGold(400+c.def.lvl*35);save();}
 claimCurse(c);notif('Curse broken — '+c.def.name);document.getElementById('wave-display').textContent='CURSE BROKEN';
}
function updateCurse(dt){
 const c=world.curse;if(!c||sharedPreview())return;
 if(!c.announced){c.announced=true;notif('Active curses: '+S.curses.map(x=>curseLabels[x]).join(' · '));}
 if(c.done)return;
 if(c.boss){if(c.boss.dead&&!c.boss.bossRecorded){if(c.boss.hp===0&&!c.boss.fell)completeCurse(c.boss);else{c.boss=null;c.wait=1500;}}return;}
 if(game.enemies.some(e=>!e.dead))return;
 if((c.wait-=dt)>0)return;
 if(c.wave<4){
   const n=3+ ++c.wave,types=['skeleton','blood_knight','necromancer','ghost','gargoyle','bat'];
   for(let i=0;i<n;i++){
     const t=ET[types[Math.floor(Math.random()*types.length)]],elite=i>=n- Math.ceil(c.wave/2);
     const x=Math.max(90,Math.min(world.map.w-90,player.x+(i%2?1:-1)*(230+Math.floor(i/2)*100)));
     const e=new Enemy(elite?challengeType(t,null,true):t,x,world.map.floor-t.h*(elite?1.2:1)/2-(t.flying?85:2),{elite,lvl:c.def.lvl});
     if(elite&&S.curses.includes('elite')){e.hp=e.maxHp=Math.round(e.maxHp*1.25);e.dmgMul*=1.25;}
     e.alertT=30;game.enemies.push(e);
   }
   c.wait=2400;document.getElementById('wave-display').textContent='CURSED · WAVE '+c.wave+'/4';return;
 }
 const t=createLairBoss(c.def.boss),x=player.x<1150?1600:650;
 const e=new Enemy(t,x,world.map.floor-t.h/2-2,{lvl:c.def.lvl,hp:400+c.def.lvl*90,name:'CURSED GUARDIAN',boss:{t:c.def.boss,flag:curseKey(c),cursed:true}});
 e.alertT=30;c.boss=e;game.enemies.push(e);document.getElementById('boss-name').textContent='☩ CURSED GUARDIAN ☩';document.getElementById('boss-hp-fill').style.width='100%';document.getElementById('wave-display').textContent='CURSED · GUARDIAN';
}

// ── per-step world logic ──────────────────────────
export function updateWorld(dt) {
  if (!world.prog) return;
  if(practice&&labRefill&&!player.dead){player.hp=player.maxHp;player.mp=player.maxMp;updateHP();updateMP();}
  if(LAB){refillLab();if(labRefill&&!player.dead){if(player.hp!==player.maxHp){player.hp=player.maxHp;updateHP();}if(player.mp!==player.maxMp){player.mp=player.maxMp;updateMP();}}}
  if (world.banner && (world.banner.t -= dt) <= 0) world.banner = null;
  if (world.trans) { stepTransition(dt); return; }
  if (player.dead) { stepDeath(dt); return; }
  world.achievementT=(world.achievementT||0)+dt;if(world.achievementT>=2000){world.achievementT=0;if(checkAchievements())save();}
  // respawns: a dead spawn point refills after its timer, preferably out of sight
  for (const s of world.spawners) {
    if (sharedRespawnBlocked(s.e)||(s.e&&!s.e.dead)) continue;
    s.t += dt;
    const need = s.sp.respawn || 14000;
    const seen = Math.abs(s.sp.x - (cam.x + VW / 2)) < VW / 2 + 40 && Math.abs(s.sp.y - (cam.y + VH / 2)) < VH / 2 + 40;
    if (s.t >= need && (!seen || s.t >= need * 2)) { spawnFrom(s); addPart(s.sp.x, s.sp.y - 20, '#6a3a8a', 10, 3); }
  }
  repairBossEncounter(dt);
  if(world.map.legendary)updateLegendary(dt);
  if(world.lair) updateLair(dt);
  if(world.tower)updateTower(dt);
  if(world.curse) updateCurse(dt);
  if(world.map.safe)claimEternalEssence();
  if (world.bossDone !== null && (world.bossDone -= dt) <= 0) world.bossDone = null;
  // gear lifts move, carrying whoever stands on them
  world.clock += dt;
  // blizzard gusts: they come and go; while one blows it pushes you along
  world.gust=applyWindAndUpdrafts(world.winds,world.updrafts,world.clock,[player],world.gust);
  // lily pads: stand on one and it starts to sink; it comes back after a while
  advanceSinkingPads(world.sinkers,dt,[player],s=>addPart(s.p.wx+s.p.w/2,s.y0,'#7a9a3a',8,3));
  // pendulum blades: swing through the hall; touching the blade hurts
  advancePendulums(world.pendulums,world.clock,[player],(p,dmg,x)=>p.takeDmg(dmg,x));
  // phase platforms: two sets take turns being solid (PHASE_MS each); they flicker for the last 450 ms
  advancePhasePlatforms(world.phases,world.clock);
  advanceMovingPlatforms(world.movers,world.clock,[player],game.enemies);
  // boss bar: only while you are near a living boss
  const boss = game.enemies.find(e => (e.bossDef||S.mode==='tower'&&e.isBoss) && !e.dead && Math.abs(e.wx-player.x)<700 && Math.abs(e.y-player.y)<320), bar = document.getElementById('boss-bar');
  const showBar = !!boss && Math.abs(boss.wx - player.x) < 700 && Math.abs(boss.y - player.y) < 320;
  if (bar && (bar.style.display === 'block') !== showBar) bar.style.display = showBar ? 'block' : 'none';
  // secret walls: your weapon breaks cracked walls; rune-cracked stone (dash: true) only yields to a Breaker Dash
  strikeBreakables(world.breakables,player.atkBox,{
    onResist:b=>{addPart(b.x+b.w/2,player.y,'#8aa070',4,2);floatTxt(b.x+b.w/2,player.y-30,S.abilities.has('breaker')?'dash into it':'too solid','#b8d090');},
    onHit:b=>{rubble(b,5,player.y);addPart(b.x+b.w/2,player.y,'#8a7a6a',10,4);floatTxt(b.x+b.w/2,player.y-30,b.left>0?'crack':'CRUMBLES','#d8c8a8');},
    onBreak:breakWall
  });
  advanceBarrierShake(world.breakables,dt);
  // spirit barriers: tell the player what opens them
  if (world.hintT > 0) world.hintT -= dt;
  if (!player.wraith && !(world.hintT > 0)) for (const p of platforms) {
    if (!p.spirit || Math.abs(player.x - (p.wx + p.w / 2)) > p.w / 2 + player.w / 2 + 3 || player.y + player.h / 2 < p.y || player.y - player.h / 2 > p.y + p.h) continue;
    notif(soulInv.ghost > 0 ? 'Spirit barrier — cast Wraith Form 👻 to pass through' : 'Spirit barrier — only a Wraith can pass. Ghosts carry the Wraith Form soul 👻');
    world.hintT = 6000; break;
  }
  dashBreakables(world.breakables,player,S.abilities.has('breaker'),b=>{breakWall(b);shake.t=Math.max(shake.t,10);S.hitStop=Math.max(S.hitStop,70);});
  // lost quest items: only there once you've agreed to look
  for (const qi of world.qitems) {
    if (world.prog.quests[qi.qid] !== 'active' || world.prog.qitems.has(qi.qid)) continue;
    if (Math.abs(player.x - qi.x) < 20 && Math.abs(player.y - (qi.y - 16)) < 30) {
      world.prog.qitems.add(qi.qid); const q = QUESTS[qi.qid];
      notif(`✦ Found the ${q.item} — return to ${q.who}`); addPart(qi.x, qi.y - 16, '#9fe0ff', 16, 4); save();
    }
  }
  // trial relics: walk into them
  for (let i = world.relics.length - 1; i >= 0; i--) {
    const rl = world.relics[i];
    if (Math.abs(player.x - rl.x) < 20 && Math.abs(player.y - (rl.y - 16)) < 30) {
      world.relics.splice(i, 1); world.prog.relics.add(rl.id);
      const r = world.map.region, s = trialProgress(r);
      notif(`✦ Found a ${s.relic} (${s.found}/${s.relics}) — ${s.name}`); addPart(rl.x, rl.y - 16, '#ffe8a0', 16, 4); flash('#ffe8a0', .2);
      checkTrials(); const saved=save();
      if(saved&&sharedPreview()&&!practice&&!LAB)relicOutbox.queue(world.mapId,rl.id,world.prog.journey||0);
    }
  }
  // sealed barriers: say what opens them
  if (!(world.hintT > 0)) for (const p of platforms) {
    if (!p.seal || Math.abs(player.x - (p.wx + p.w / 2)) > p.w / 2 + player.w / 2 + 3 || player.y + player.h / 2 < p.y || player.y - player.h / 2 > p.y + p.h) continue;
    notif('🔒 Sealed — ' + sealText(p.seal)); world.hintT = 5000; break;
  }
  markIce(world.ice,[player]);
  advanceIcicles(world.icicles,dt,[player],(p,dmg,x)=>p.takeDmg(dmg,x),c=>{addPart(c.x,c.land-4,'#cfefff',10,3.5);addPart(c.x,c.land-4,'#ffffff',5,2);});
  world.rotT=advanceBog(world.bogs,dt,player,world.rotT,p=>{updateHP();floatTxt(p.x,p.y-38,'-3','#9acc55');});
  // waystones wake up as you pass them: checkpoint + full heal
  const ws = world.waystone;
  if (!practice && ws && Math.abs(player.x - ws.x) < 40 && Math.abs(player.y + player.h / 2 - ws.y) < 30 && world.prog.waystone !== ws.id) {
    const isNew = !world.prog.waystones.has(ws.id);
    world.prog.waystones.add(ws.id); world.prog.waystone = ws.id;
    player.hp = player.maxHp; player.mp = player.maxMp; updateHP(); updateMP();
    notif(isNew ? '✦ Waystone awakened: ' + ws.name + ' — checkpoint & fast travel' : 'Checkpoint: ' + ws.name);
    addPart(ws.x, ws.y - 30, '#66ff99', 16, 3); save();
  }
  // what can you interact with right here? (press Up)
  world.prompt = null;
  const feet = player.y + player.h / 2, near = (x, y, r) => Math.abs(player.x - x) < r && Math.abs(feet - y) < 24;
  const opts = [];
  for (const p of world.portals) if (near(p.x, p.y, PORTAL_W)) {
    const dailyLocked = p.dailyBoss && p.dailyBoss!==dailyLairBoss().id;
    const sealed = dailyLocked || (p.need && !world.prog.flags[p.need]);
    const barred = sealed && p.shortcut;
    opts.push({ x: p.x, y: p.y, label: (barred ? '⛓ ' : sealed ? '🔒 ' : '↑ ') + p.label, go: () => {
      if (sealed) { notif(dailyLocked?'This chamber opens on '+p.weekday+' (Eastern time).':(barred ? '⛓ ' : '🔒 ') + (p.sealMsg || sealText(p.need))); return; }
      if (p.opens && !world.prog.flags[p.opens]) { world.prog.flags[p.opens] = true; notif('⛓ Shortcut unbarred — this door now leads straight back here'); save(); }
      startTransition(p.to, p.at);
    } });
  }
  if(world.mapId==='haven'&&!LAB&&near(550,350,44))opts.push({x:550,y:350,label:world.prog.flags.devourer?'↑ Begin New Game+'+(world.prog.journey+1):'🔒 Gate of Rebirth',go:()=>requestNewJourney()});
  if (ws && near(ws.x, ws.y, 40)) opts.push({ x: ws.x, y: ws.y, label: practice?'↑ Training controls':'↑ Fast travel / Training Lab', go: () => S.openWorldUI && S.openWorldUI({ kind: practice?'practice':'travel' }) });
  for (const n of world.npcs) if (near(n.x, n.y, 44)) {
    if (n.kind === 'quest') { const q = QUESTS[n.quest]; opts.push({ x: n.x, y: n.y, label: '↑ Talk: ' + q.who, go: () => { questTalk(n.quest); S.openWorldUI && S.openWorldUI({ kind: 'npc', quest: n.quest, name: q.who }); } }); }
    else opts.push({ x: n.x, y: n.y, label: '↑ ' + n.name, go: () => S.openWorldUI && S.openWorldUI({ kind: n.kind, name: n.name }) });
  }
  for (const c of world.chests) if (!c.open && near(c.x, c.y, 34)) opts.push({ x: c.x, y: c.y, label: '↑ Open', go: () => openChest(c) });
  // standing on the planks over a stairwell
  if (!opts.length) for (const [hx, hw] of world.map.wells || []) if (hx && player.onGround && Math.abs(feet - world.map.floor) < 3 && player.x > hx && player.x < hx + hw) {
    const down = world.portals.find(p => p.y > feet && p.x > hx && p.x < hx + hw);
    if (down) opts.push({ x: hx + hw / 2, y: world.map.floor - 22, label: '↓ ↓ Climb down · ' + (down.destinationName || down.label), go: () => {} });
  }
  if (opts.length) {
    opts.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
    world.prompt = opts[0];
    if (S.interact) world.prompt.go();
  }
  S.interact = false;
  if (world.map.safe && player.hp < player.maxHp && (world.saveT % 500) < dt) { player.hp = Math.min(player.maxHp, player.hp + 2); updateHP(); }   // town: slow heal
  if ((world.saveT += dt) > 20000) { world.saveT = 0; save(); }
}
// ── adventures ──
export function trialProgress(r) {
  const t = TRIALS[r], p = world.prog;
  return { region: r, regionName: (REGIONS[r] || {}).name, ...t, done: !!p.flags['trial_' + r], killed: Math.min(t.kills, p.kills[r] || 0),
    found: adventureRelicCount(p.relics,r), playerLevel: player.level };
}
export function trialMissing(r) {                                     // what's still needed, in words
  const s = trialProgress(r), out = [];
  if (s.killed < s.kills) out.push(`slay ${s.kills - s.killed} more foes of the ${s.regionName}`);
  if (s.found < s.relics) out.push(`find ${s.relics - s.found} more ${s.relic}${s.relics - s.found > 1 ? 's' : ''}`);
  if (s.playerLevel < s.level) out.push(`reach level ${s.level}`);
  return out;
}
function checkTrials() {
  if(practice)return;
  if (!world.prog) return;
  for (const r of Object.keys(TRIALS)) {
    const flag = 'trial_' + r, seen = (world.map && world.map.region === r) || [...world.prog.visited].some(id => MAPS[id] && MAPS[id].region === r);
    if (world.prog.flags[flag] || !seen) continue;
    if (trialMissing(r).length) continue;
    const t = TRIALS[r]; world.prog.flags[flag] = true;
    const xp = Math.round(xpFor(t.level) * .6);
    notif(`✦ Adventure complete: ${t.name} — ${t.unlocks} is open! (+${xp} XP, +${t.gold} gold)`); flash('#ffe8a0', .35);
    addGold(t.gold); player.gainXP(xp);
    removeOpenedSeals(platforms,{[flag]:true},p=>addPart(p.wx+10,p.y+p.h/2,'#ffcc66',24,5));
    save();
  }
}
function sealText(need) {
  const r = need.startsWith('trial_') && need.slice(6);
  if (!r || !TRIALS[r]) return 'Sealed.';
  return `${TRIALS[r].name}: ${trialMissing(r).join(', ')} (see Adventures)`;
}
export function adventures() {                                        // trials of the regions you've set foot in
  const seenRegions = new Set([...world.prog.visited].map(id => MAPS[id] && MAPS[id].region));
  return Object.keys(TRIALS).filter(r => seenRegions.has(r)).map(trialProgress);
}
function breakWall(b) {
  removeBreakablePiece(platforms,b); world.breakables = world.breakables.filter(x => x !== b);
  world.prog.broken.add(b.id); notif('A hidden passage opens…');
  rubble(b, 0);                                                       // the whole wall comes apart in chunks
  for (let i = 0; i < 18; i++) addPart(b.x + Math.random() * b.w, b.y + Math.random() * b.h, i % 2 ? '#5a5048' : '#8a8070', 1, 2.5);   // dust
  shake.t = Math.max(shake.t, 8);
  const saved=save();
  if(saved&&sharedPreview()&&!practice&&!LAB)rescueOutbox.queue(world.mapId,b.id,world.prog.journey||0);
}
// stone chunks that fly off a wall, tumble, bounce on the floor and fade. n = 0: the whole wall; n > 0: a few chips at height y
function rubble(b, n, y) {
  const dir = Math.sign(b.x + b.w / 2 - player.x) || 1, floor = b.y + b.h, cols = b.dash ? ['#3a3a40', '#2a2a2e', '#4a4a52'] : ['#2e1c3a', '#3e2c48', '#4e3c56'];
  const bits = [];
  if (n) for (let i = 0; i < n; i++) bits.push({ x: b.x + (dir > 0 ? 2 : b.w - 2), y: y + (Math.random() - .5) * 20, s: 2 + Math.random() * 3 });
  else for (let yy = b.y; yy < floor; yy += 10) for (let xx = b.x; xx < b.x + b.w; xx += 8) bits.push({ x: xx + 4, y: yy + 5, s: 4 + Math.random() * 5 });
  for (const c of bits) Object.assign(c, { vx: (n ? -dir : dir) * (1 + Math.random() * (n ? 2 : 4.5)) + (Math.random() - .5) * 1.5, vy: -1 - Math.random() * (n ? 2.5 : 4.5), r: Math.random() * 3, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * 3) | 0] });
  const life = n ? 900 : 1700;
  addFx({ t: 0,
    update(dt) {
      this.t += dt;
      for (const c of bits) { c.vy += .35; c.x += c.vx; c.y += c.vy; c.r += c.vr; if (c.y > floor - c.s / 2) { c.y = floor - c.s / 2; c.vy *= -.3; c.vx *= .6; c.vr *= .5; } }
      return this.t < life;
    },
    draw() {
      ctx.save(); ctx.globalAlpha = Math.min(1, (life - this.t) / 400);
      for (const c of bits) { const sx = worldToScreen(c.x); if (sx < -10 || sx > VW + 10) continue; ctx.save(); ctx.translate(sx, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 2, c.s, c.s * .8); ctx.restore(); }
      ctx.restore();
    } });
}
function openChest(c) {
  if(c.gear&&c.gear[0]!=='ability'&&bagUsed(world.prog)>=INV_CAP){notif('Your bag is full — salvage an item first.');return;}
  c.open = true; world.prog.chests.add(c.id);
  addPart(c.x, c.y - 10, '#ffd24a', 20, 4);
  if (c.gold) { addGold(c.gold); floatTxt(c.x, c.y - 40, '+' + c.gold + ' g', '#ffd24a'); }
  if (c.defense) learnDefense(c.defense);
  if (c.gear) { if (c.gear[0] === 'ability') learnAbility(c.gear[1]); else unlockGear(c.gear[0], c.gear[1],c.rarity||'uncommon'); } else save();
}

// portals: a short fade, then the next map
export function startTransition(to, at) { if(sharedPreview()&&!sharedCombatMap(to)){notif('This area is not available in the shared encounter service.');return false;} if (!world.trans) world.trans = { t: 0, to, at, loaded: false };return true; }
export function finishLoadedTransition(dt){if(world.trans?.loaded){world.trans.t+=dt;if(world.trans.t>=440)world.trans=null;}}
export function leaveUnavailableLair(){if(!world.map?.dailyBoss)return false;const at=world.map.dailyBoss;world.trans=null;loadMap('boss_lair',at);notif('Daily chamber unavailable — returned to Hall of the Seven. Check today’s open door.');return true;}
function stepTransition(dt) {
  const tr = world.trans; tr.t += dt;
  if (!tr.loaded && tr.t >= 220) { tr.loaded = true; loadMap(tr.to, tr.at); }
  if (tr.t >= 440) world.trans = null;
}

export function practiceInfo(){return practice?{active:true,target:labTargetMode,refill:labRefill}:null;}
export function enterPractice(){
 if(LAB||practice||player.dead||world.trans||!world.waystone)return false;
 const ws=world.waystone;if(Math.abs(player.x-ws.x)>55||Math.abs(player.y+player.h/2-ws.y)>45)return false;
 save();
 practice={saved:structuredClone(snapshot()),map:world.mapId,at:ws.id,prog:structuredClone(world.prog),hp:player.hp,mp:player.mp,potions:{...player.potions},level:player.level,xp:player.xp,xpNext:player.xpNext,souls:player.souls,soulInv:{...soulInv},equip:[...game.equip],skillCD:[...game.skillCD]};
 MAPS.practice_lab={name:'Soul Training Lab',region:'haven',theme:'keep',w:1900,h:390,floor:350,lvl:player.level,foe:1,mode:'practice',ground:[[0,350,1900,40]],plats:[[600,255,100]],portals:[],waystone:{id:'practice_lab',x:160,y:350,name:'Return Waystone'},spawns:[]};
 labRefill=true;loadMap('practice_lab','practice_lab');labTargets('single');notif('Training only — no progress or rewards.');return true;
}
export function exitPractice(){
 if(!practice)return false;
 const p=practice;world.prog=p.prog;Object.assign(player,{level:p.level,xp:p.xp,xpNext:p.xpNext,souls:p.souls,dead:false,potions:p.potions,hp:p.hp,mp:p.mp,iframes:1200});Object.assign(soulInv,p.soulInv);game.equip=p.equip;game.skillCD=p.skillCD;
 bindTree(world.prog);bindMastery(world.prog);bindSoulProgress(world.prog,save);bindForms(world.prog);S.attrs=world.prog.attrs;S.abilities=world.prog.abilities;resetClassFx();resetMasteryFx();
 S.reapplyKit?.();player.maxHp=levelHp();player.maxMp=levelMp();player.hp=Math.min(p.hp,player.maxHp);player.mp=Math.min(p.mp,player.maxMp);
 document.getElementById('msg').style.display='none';loadMap(p.map,p.at);practice=null;delete MAPS.practice_lab;trackCache=null;updateHP();updateMP();updateXP();updateSouls();updateSoulPanel();updateSkillBar();updatePotions();updateGold();save();return true;
}

export function travelTo(waystoneId) {
  if(practice)return false;
  if (!world.prog.waystones.has(waystoneId)) return false;
  if(!startTransition(WAYSTONE_MAP[waystoneId],waystoneId))return false;
  world.prog.waystone = waystoneId; return true;
}

// death: back to your last waystone (the Trial sends you home to Haven)
function stepDeath(dt) {
  world.deadT += dt;
  if (world.deadT < 2200) return;
  world.deadT = 0;
  if(practice){player.dead=false;document.getElementById('msg').style.display='none';loadMap('practice_lab','practice_lab');labTargets(labTargetMode);return;}
  const tower=S.mode==='tower';const cursed=S.mode==='curse',curseSource=world.curse?.def.source;const lair = S.mode==='lair'; const survival = S.mode === 'survival';
  let lost = 0;
  if (!survival && !lair && !cursed && !tower) { lost = Math.floor(world.prog.gold * .1); addGold(-lost); }
  respawn();
  notif(survival ? 'The Trial ends at wave ' + game.wave : 'You wake at the waystone' + (lost ? ' — dropped ' + lost + ' g' : ''));
  if (survival) loadMap('haven', 'trial');
  if(cursed&&curseSource){loadMap(curseSource,'curse');notif('Curse trial failed — try again.');}
  if(tower){loadMap('echo_throne','tower');notif('Tower attempt ended — best floor '+(world.prog.flags.tower_best||0));}
  if(lair){loadMap('boss_lair','west');notif('Lair attempt ended — return to today’s chamber.');}
}
export function respawn() {
  player.dead = false; player.maxHp = levelHp(); player.hp = player.maxHp; player.maxMp = levelMp(); player.mp = player.maxMp; player.iframes = 1200;
  document.getElementById('msg').style.display = 'none';
  updateHP(); updateMP();
  const ws = world.prog.waystone;
  loadMap(WAYSTONE_MAP[ws] || START.map, ws);
}

// ── inventory (Armory) ──
const instById = uid => world.prog.inv.find(i => i.uid === uid);
// add the equipped items' bonuses to a freshly resolved kit (called from keep.applyLoadout)


export function evolutionInfo(){return {level:player.level,current:world.prog.evolution||null,choices:Object.entries(EVOLUTIONS).map(([id,v])=>({id,...v}))};}
export function chooseEvolution(id){const p=world.prog;if(player.level<15||p.evolution||!EVOLUTIONS[id])return false;p.evolution=id;refreshStats();save();return true;}
export function applyKit(kit) {
 // Saved inventory instance IDs are the authoritative equipment selection, not device-local appearance settings.
 const p=world.prog;
 if(p?.eq&&Array.isArray(p.inv)){const gear={...DEFAULT_LOADOUT.gear,...EMPTY_BASES};for(const [slot,uid] of Object.entries(p.eq)){const inst=p.inv.find(i=>i.uid===uid&&i.slot===slot);if(canEquipItem(inst,player.level)&&baseItem(slot,inst.base))gear[slot]=inst.base;}kit=resolveLoadout({look:kit.look,gear});}
 kit.cls=p?.cls||null;   // look only: the class back piece
 return applyEvolution(applyMastery(applyPassiveSouls(applyTree(applyInstances(kit)),world.prog,player.level,rankOf)),world.prog?.evolution);}
// equipped passive souls → kit stats (strength = the soul's rank)
export function masteryInfo() {
  return { equipped: S.ATK && S.ATK.type, list: Object.entries(MASTERY).map(([t, m]) => { const l = levelOf(t); return { type: t, name: m.name, L: l.L, into: l.into, need: l.need, unlocks: unlocks(t) }; }) };
}

export function fusionInfo(){
 return SOULS.filter(s=>s.recipe).map(s=>({id:s.id,name:s.name,desc:s.desc,col:s.col,count:soulInv[s.id]||0,dust:20,parents:s.recipe.map(id=>({id,name:SOUL[id].name,count:soulInv[id]||0,need:10})),ready:player.level>=15&&world.prog.dust>=20&&s.recipe.every(id=>(soulInv[id]||0)>=11)}));
}
export function fuseSoul(id){
 const s=SOUL[id],p=world.prog;if(!s?.recipe)return 'Unknown recipe';
 if(player.level<15)return 'Requires level 15';
 if(p.dust<20)return 'Requires 20 soul dust';
 if(!s.recipe.every(id=>(soulInv[id]||0)>=11))return 'Requires 10 copies of each parent plus one retained copy';
 for(const id of s.recipe)soulInv[id]-=10;
 p.dust-=20;for(let i=0;i<3;i++)game.collectSoul(s);
 refreshStats();save();return '';
}

export function passiveInfo() {
  const p = world.prog;
  return { level: player.level, slots: PASSIVE_SLOTS_AT.map((lv, i) => ({ open: player.level >= lv, at: lv, id: p.psouls[i] || null })),
    souls: SOULS.filter(s => soulInv[s.id] > 0).map(s => ({ id: s.id, icon: s.icon, col: s.col, soul: s.name, name: PASSIVE[s.id].name, rank: rankOf(s.id),
      now: PASSIVE[s.id].desc(soulPassivePower(rankOf(s.id))), next: rankOf(s.id) < SOUL_MAX_RANK ? PASSIVE[s.id].desc(soulPassivePower(rankOf(s.id)+1)) : '', slot: p.psouls.indexOf(s.id) })) };
}
export function setPassive(slot, id) {
  const p = world.prog; if (slot < 0 || slot > 2 || player.level < PASSIVE_SLOTS_AT[slot]) return false;
  if (id && !soulInv[id]) return false;
  const cur = id ? p.psouls.indexOf(id) : -1; if (cur >= 0) p.psouls[cur] = p.psouls[slot] || null;   // already in another slot: swap
  p.psouls[slot] = id || null;
  refreshStats(); save(); return true;
}
// after anything that changes the kit: re-sum and lift / clamp HP and MP
export function refreshStats() {
  if (S.reapplyKit) S.reapplyKit();
  const hp = levelHp() - player.maxHp, mp = levelMp() - player.maxMp;
  player.maxHp += hp; player.hp = Math.min(player.maxHp, player.hp + Math.max(0, hp)); player.maxMp += mp; player.mp = Math.min(player.maxMp, player.mp + Math.max(0, mp)); updateHP(); updateMP();
}
export function applyInstances(kit) {
 return applyEquippedInstances(kit,world.prog,player.level,rankOf,(kit,inst,soulOnly)=>{
    if (!soulOnly) {                                                   // the held weapon shows its element / rarity / special (itemArt.js draws the same)
      const el = (inst.elem && WEAPON_LOOK[inst.elem.t]) || WEAPON_LOOK[SPECIAL_LOOK[inst.special]], ri = RARITY[inst.rarity].i, w0 = kit.gear.weapon;
      kit.gear = { ...kit.gear, weapon: { ...w0, look: itemLook(inst,inst.soul?Math.max(1,rankOf(inst.soul)):1), ...(el || ri >= 3 ? { blade: el ? elementBlade(w0.blade, el[0], w0.type) : w0.blade, glow: el ? el[1] : (w0.glow || RARITY[inst.rarity].col), trail: el ? [el[1], '#ffffff'] : w0.trail } : {}) } };   // its own details, drawn in the hand (hero.js weaponExtras)
    }
    else {const col=WSOUL_COL[inst.soul],w=kit.gear.weapon,L=w.look,dominant=L?.mix&&L.mix.element>L.mix.soul?L.elCol[0]:col;kit.gear={...kit.gear,weapon:{...w,glow:dominant,trail:[dominant,'#ffffff']}};

    }
 });
}

const WEAPON_LOOK = { fire: ['#ffb080', '#ff7a2a'], ice: ['#cfeeff', '#7fd4ff'], lightning: ['#fff4a0', '#ffe04a'], poison: ['#b8f080', '#7acc2a'], holy: ['#fff4d0', '#ffe08a'], dark: ['#c8a0ff', '#9a4aff'], blood: ['#ff5a6a', '#ff2a3a'] };
const SPECIAL_LOOK = { blood_harvest: 'blood', soul_feast: 'blood', thunderstrike: 'lightning', frost_step: 'ice', shadow_strike: 'dark' };
const stashAvailable=()=>world.mapId==='haven'&&!LAB&&!practice&&!world.frozen&&!player.dead&&world.npcs.some(n=>n.kind==='stash'&&Math.abs(player.x-n.x)<65&&Math.abs(player.y+player.h/2-n.y)<35);
export function stashInfo(){
 const p=world.prog;
 const describe=i=>({...i,loadoutSets:equipmentMembership(p,player.level,i.uid),equipped:isEquippedItem(i,p.eq),reserved:Object.values(p.equipmentLoadouts?.alternate||{}).includes(i.uid),card:baseItem(i.slot,i.base)?itemCard(i):{name:i.base||'Unknown item',sub:'Older equipment',col:'#aaa',lines:[]}});
 return {available:stashAvailable(),cap:stashCapacity(player.level),level:player.level,used:(p.stash||[]).length,bagUsed:bagUsed(p),bagCap:INV_CAP,bag:depositableItems(p).map(describe),stored:(p.stash||[]).map(describe)};
}
export function moveStash(uid,direction){
 if(!stashAvailable())return 'Visit the storage chest in Haven.';
 const p=world.prog;p.stash??=[];
 const beforeInv=[...p.inv],beforeStash=[...p.stash],error=transferStash(p,uid,direction,player.level);
 if(error)return error;
 if(!save()){p.inv=beforeInv;p.stash=beforeStash;return 'Could not save the transfer. No items moved.';}
 return '';
}
export function equipmentSetInfo(){return world.prog?equipmentSets(world.prog,player.level):{active:0,unlocked:false,sets:[null,null]};}
export function assignOtherEquipmentSet(uid){
 const p=world.prog;if(!p||practice||world.frozen||player.dead)return {error:'Equipment sets unavailable.'};
 const plan=planAlternateItem(p,player.level,uid,canEquipItem);if(plan.error)return plan;
 const old=p.equipmentLoadouts;p.equipmentLoadouts=plan;
 if(!save()){p.equipmentLoadouts=old;return {error:'Could not save equipment set.'};}
 return {target:2-plan.active};
}
export function switchEquipmentSet(target){
 const p=world.prog;
 if(!p||practice||world.frozen||player.dead||S.clash&&!S.clash.result)return {error:'Finish the current encounter or action first.'};
 const plan=planEquipmentSwitch(p,player.level,target,canEquipItem);
 if(plan.error||plan.unchanged)return plan;
 const oldEq=p.eq,oldSets=p.equipmentLoadouts,hp=player.hp,mp=player.mp;
 p.eq=plan.eq;p.equipmentLoadouts=plan.equipmentLoadouts;
 refreshStats();player.hp=Math.min(hp,player.maxHp);player.mp=Math.min(mp,player.maxMp);updateHP();updateMP();
 if(!save()){p.eq=oldEq;p.equipmentLoadouts=oldSets;refreshStats();player.hp=Math.min(hp,player.maxHp);player.mp=Math.min(mp,player.maxMp);updateHP();updateMP();return {error:'Could not save equipment set. Nothing changed.'};}
 const gear={...DEFAULT_LOADOUT.gear,...EMPTY_BASES};
 for(const [slot,uid] of Object.entries(p.eq)){const i=instById(uid);if(i)gear[slot]=i.base;}
 return {gear,missing:plan.missing};
}
export function inventory() {
  const p = world.prog, gemCount = {};
  for (const g of p.gems) { const k = g.t + ':' + g.tier + ':' + (g.soul || '')+':'+(guardianFromMarble(g.soul)?guardianBaseChance(g.procChance):''); gemCount[k] = (gemCount[k] || 0) + 1; }
  return { level:player.level, loadouts:equipmentSets(p,player.level), sets:equippedSets(p.inv.filter(i=>p.eq[i.slot]===i.uid&&canEquipItem(i,player.level))), items: p.inv.filter(i => baseItem(i.slot, i.base)).map(i => ({ ...i, loadoutSets:equipmentMembership(p,player.level,i.uid),reserved:Object.values(p.equipmentLoadouts?.alternate||{}).includes(i.uid),salvage:salvageValue(i),canEquip:canEquipItem(i,player.level), set:setFor(i), card: itemCard(i), stats: itemStats(i), family: i.slot === 'weapon' ? FAMILY[baseItem('weapon', i.base).type] : null, equipped: isEquippedItem(i,p.eq), scale: i.slot === 'weapon' ? scalingText(baseItem('weapon', i.base).type) : '' })),
    gems: Object.entries(gemCount).map(([k, n]) => { const [t, tier, soul,rate] = k.split(':'); const g = { t, tier: +tier, soul: soul || null,...(rate?{procChance:Number(rate)}:{}) };
      return { ...g, n, name: gemName(g), col: GEMS[t].col, dk: GEMS[t].dk, scol: soul ? SOUL_FX[soul].col : null, what: GEMS[t].fmt(GEMS[t].vals[tier]) + (soul ? ' · ' + SOUL_FX[soul].desc(+tier + 1,g.procChance) : ''), cost: soul ? null : infuseCost(+tier) }; }),
    souls: player.souls, infusable: SOULS.filter(s => soulInv[s.id] > 0 && SOUL_FX[s.id]).map(s => ({ id:s.id, icon:s.icon,col:s.col,name:SOUL_FX[s.id].of,skill:s.name,creature:s.from||dropSources(s.id),n:soulInv[s.id],rank:rankOf(s.id),effects:[1,2,3].map(p=>SOUL_FX[s.id].desc(p)),parents:s.parents||null })),
    dust: p.dust, used: bagUsed(p), equippedCount:p.inv.filter(i=>isEquippedItem(i,p.eq)).length, pending: pendingRewardEntries(), cap: INV_CAP, gold: p.gold };
}
export function equipItem(uid) { const inst = instById(uid); if (!canEquipItem(inst,player.level)) return null; world.prog.eq[inst.slot] = uid; refreshStats(); save(); return { slot: inst.slot, base: inst.base }; }
export function unequipSlot(slot) { const p=world.prog;if (!EMPTY_BASES[slot]) return null; if(!canUnequipToBag(p.inv,p.eq,slot,INV_CAP)){notif('Your backpack is full — free a slot before unequipping.');return null;} delete p.eq[slot]; refreshStats(); save(); return { slot, base: EMPTY_BASES[slot] }; }
export function salvageItems(uids){
 const p=world.prog;if(!p||world.frozen||practice)return {error:'Salvage unavailable here.'};
 const plan=planSalvage(p,uids,salvageValue);if(plan.error)return plan;
 const old={inv:p.inv,gems:p.gems,dust:p.dust,gold:p.gold};
 p.inv=p.inv.filter(i=>!plan.ids.has(i.uid));p.gems=[...p.gems,...plan.gems];p.dust+=plan.dust;p.gold+=plan.gold;updateGold();
 if(!save()){Object.assign(p,old);updateGold();return {error:'Could not save salvage. Items retained.'};}
 notif('Salvaged '+plan.count+' item(s): +'+plan.dust+' soul dust, +'+plan.gold+' g');
 return {count:plan.count,dust:plan.dust,gold:plan.gold};
}
export function salvageItem(uid){return !salvageItems([uid]).error;}
// what an item would become with this marble set in it — nothing changes until socketGem
export function previewSocket(uid, t, tier, soul = null, procChance) {
  const inst = instById(uid); if (!inst || !inst.sockets.includes(null)) return null;
  const copy = { ...inst, sockets: [...inst.sockets] }; copy.sockets[copy.sockets.indexOf(null)] = { t, tier, soul: soul || null,...(guardianFromMarble(soul)?{procChance:guardianBaseChance(procChance)}:{}) };
  const g = GEMS[t], have = soul ? ((S.kit && S.kit.stats.soulFx && S.kit.stats.soulFx[soul]) || 0) : 0, add = soul ? +tier + 1 : 0;
  const worn = Object.values(world.prog.eq).includes(uid);
  return {
    card: itemCard(copy), stats: itemStats(copy), now: itemStats(inst),
    stat: g.fmt(g.vals[tier]),
    soul: soul ? { name: SOUL_FX[soul].of, col: SOUL_FX[soul].col, desc: SOUL_FX[soul].desc(Math.min(5, (worn ? have : 0) + add),procChance), from: worn ? have : 0, to: Math.min(5, (worn ? have : 0) + add) } : null,
  };
}
export function socketGem(uid, t, tier, soul = null, procChance) {
  const p = world.prog, inst = instById(uid); if (!inst) return false;
  const si = inst.sockets.indexOf(null), gi = p.gems.findIndex(g => g.t === t && g.tier === tier && (g.soul || null) === (soul || null)&&(!guardianFromMarble(soul)||guardianBaseChance(g.procChance)===guardianBaseChance(procChance))); if (si < 0 || gi < 0) return false;
  inst.sockets[si] = p.gems.splice(gi, 1)[0]; save(); if (S.reapplyKit) S.reapplyKit(); return true;
}
// infuse a weapon with a soul (replaces any soul it had)
// the Weapon Soul tab: your equipped weapon and every soul — what it would do on this weapon, owned or not
const FORM_PAYLOAD = { heavy: 'Gravewarden: the soul hits harder and cracks the ground around the foe', swift: 'Duskrunner: the soul splits — shards also hit 2 nearby foes', spectral: 'Soulweaver: the soul strikes, then pulses again a moment later' };
export function weaponSoulInfo(uid=world.prog.eq.weapon) {
  const p=world.prog, found=uid&&instById(uid),inst=found?.slot==='weapon'?found:null;
  const base = inst ? baseItem('weapon', inst.base) : null, type = base ? base.type : null, c = wsoulCost;
  const f = formOf();
  return {
    uid: inst ? uid : null, name: inst ? itemName(inst) : null, type, shape: type ? SHAPE_TXT[type] : '',
    form: f ? FORM_PAYLOAD[f] : '', cur: inst && inst.soul ? inst.soul : null, cost: LAB?{souls:0,dust:0}:c, lab:LAB, souls: player.souls, dust: p.dust,
    options: SOULS.map(s => ({ id: s.id, icon: s.icon, name: s.name.replace(/^the /i, ''), col: WSOUL_COL[s.id] || s.col, n: soulInv[s.id] || 0, rank: rankOf(s.id), afterCount: Math.max(0,(soulInv[s.id]||0)-(LAB?0:c.souls)), afterRank:rankForCount(Math.max(0,(soulInv[s.id]||0)-(LAB?0:c.souls))),
      does: PAYLOAD_TXT[s.id], from: dropSources(s.id), creature:s.from||null, parents:s.parents||null, ready:weaponSoulReady(type,s.id) })),
  };
}
export function infuseWeapon(uid, soul) {
  const inst = instById(uid), c = wsoulCost; if (!inst || inst.slot !== 'weapon') return 'Only weapons';
  if(inst.guardian)return 'This Mythic weapon holds a permanent guardian soul.';
  if (!SOUL[soul] || !soulInv[soul]) return 'Collect that soul first';
  if(!weaponSoulReady(baseItem('weapon',inst.base)?.type,soul))return 'This soul is not compatible with the weapon';
  if (inst.soul === soul) return 'Already holds that soul';
  if (!LAB&&(soulInv[soul]||0) < c.souls) return `Needs ${c.souls} ${SOUL[soul].name} creature souls`;
  if (!LAB&&world.prog.dust < c.dust) return `Needs ${c.dust} soul dust`;
  // Pay from the selected creature's collection, not general soul currency.
  if(!LAB){soulInv[soul]-=c.souls;world.prog.dust-=c.dust;}inst.soul=soul;
  if(rankOf(soul)===0){
    game.equip=game.equip.map(sk=>sk?.id===soul?null:sk);
    world.prog.psouls=world.prog.psouls.map(id=>id===soul?null:id);
  }
  notif(`✦ ${SOUL[soul].icon} ${itemName(inst)} now holds a ${SOUL[soul].name} soul`); flash(WSOUL_COL[soul], .3);
  refreshStats(); updateSoulPanel(); updateSkillBar(); save(); return '';
}
// load special ammunition into a firearm (bows / crossbows included)
export function loadAmmo(uid, kind) {
  const inst = instById(uid); if (!inst || inst.slot !== 'weapon' || FAMILY[(baseItem('weapon', inst.base) || {}).type] !== 'firearm') return 'Only firearms';
  if (kind && !AMMO[kind]) return 'Unknown ammo';
  if (inst.ammo === kind) return '';
  if (kind) { const why = pay(ammoCost); if (why) return why; }
  inst.ammo = kind || null; notif(kind ? `✦ ${itemName(inst)}: ${AMMO[kind].name} rounds loaded` : `${itemName(inst)}: standard rounds`);
  if (world.prog.eq.weapon === uid) refreshStats(); save(); return '';
}
// infuse a plain marble with a soul you have collected: costs souls (the 🔮 counter) and soul dust
export function infuseGem(t, tier, soul) {
  const p = world.prog, c = infuseCost(tier), gi = p.gems.findIndex(g => g.t === t && g.tier === tier && !g.soul);
  if (gi < 0 || !SOUL_FX[soul] || !soulInv[soul]) return 'Not available';
  if (player.souls < c.souls) return `Needs ${c.souls} souls`;
  if (p.dust < c.dust) return `Needs ${c.dust} soul dust`;
  player.souls -= c.souls; p.dust -= c.dust; updateSouls();
  p.gems[gi] = { ...p.gems[gi], soul }; notif(`✦ ${gemName(p.gems[gi])}`); flash(SOUL_FX[soul].col, .25); save(); return '';
}
// ── crafting (Armory → Equipment) ──
function pay(c) {
  const p = world.prog; if (!c) return 'Not possible';
  if (p.dust < c.dust) return `Needs ${c.dust} soul dust`;
  if (p.gold < c.gold) return `Needs ${c.gold} gold`;
  p.dust -= c.dust; if (c.gold) addGold(-c.gold); return '';
}
function crafted(inst, what) { notif(`⚒ ${what}: ${itemName(inst)}`); if (world.prog.eq[inst.slot] === inst.uid && S.reapplyKit) refreshStats(); save(); }
export function craftInfo(uid) {
  const inst = instById(uid), p = world.prog; if (!inst) return null;
  return { dust: p.dust, gold: p.gold, essence:LAB?LAB_FUNDS:(p.essence||0), endgame:endgameOptions(inst,player.level), reforge: craftCost.reforge(inst), enchant: craftCost.enchant(inst), upgrade: craftCost.upgrade(inst), socket: craftCost.socket(inst),
    lines: [...inst.affixes.map((a, i) => ({ line: i, t: AFFIXES[a.k].fmt(a.v) })), ...(inst.elem ? [{ line: 'elem', t: `+${inst.elem.v} ${ELEMENTS[inst.elem.t].name} damage` }] : [])],
    forge: craftCost.forge(player.level), bases: Object.fromEntries(Object.entries(WORLD_BASES).map(([s, ids]) => [s, ids.filter(id => p.owned.has(id)).map(id => ({ id, name: baseItem(s, id).name }))])) };
}
export function craftItem(uid, op, line) {
  const inst = instById(uid); if (!inst) return 'No item';
  if(['perfect','refine','ascend','mythicReforge'].includes(op)){
    const p=world.prog,plan=endgamePlan(inst,op,line,player.level);if(!plan)return 'This operation is not available';
    const c=plan.cost;if(!LAB&&(p.essence||0)<c.essence)return 'Needs '+c.essence+' Eternal Essence';
    if(!LAB){if(p.dust<c.dust||p.gold<c.gold)return 'Not enough gold or soul dust';p.dust-=c.dust;p.gold-=c.gold;p.essence-=c.essence;updateGold();}
    Object.assign(inst,plan.patch);crafted(inst,'Endgame refinement');return '';
  }
  const c = craftCost[op] && craftCost[op](inst); if (!c) return op === 'upgrade' ? (setFor(inst)?'Set items cap at Epic':'Already Legendary — Mythic gear only drops') : op === 'socket' ? 'Already has 3 sockets' : 'Not possible';
  const why = pay(c); if (why) return why;
  if (op === 'reforge') reforgeItem(inst);
  else if (op === 'enchant') { if (!enchantItem(inst, line)) { world.prog.dust += c.dust; return 'Pick a bonus line'; } }
  else if (op === 'upgrade') upgradeItem(inst);
  else if (op === 'socket') inst.sockets.push(null);
  crafted(inst, { reforge: 'Reforged', enchant: 'Enchanted', upgrade: 'Upgraded', socket: 'Socket added' }[op]); return '';
}
export function fuseGems(t, tier) {
  const p = world.prog, idx = []; p.gems.forEach((g, i) => { if (g.t === t && g.tier === tier && !g.soul && idx.length < 3) idx.push(i); });
  if (idx.length < 3) return 'Needs 3 plain marbles of the same kind and grade';
  const why = pay(craftCost.fuse(tier)); if (why) return why;
  p.gems = p.gems.filter((_, i) => !idx.includes(i)); const g = { t, tier: tier + 1 }; p.gems.push(g); notif(`⚒ Fused: ${gemName(g)}`); save(); return '';
}
export function forgeItem(slot, base) {
  const p = world.prog; if (!WORLD_BASES[slot] || !WORLD_BASES[slot].includes(base) || !p.owned.has(base)) return 'You must find one first';
  if (bagUsed(p) >= INV_CAP) return 'Bag full';
  const why = pay(craftCost.forge(player.level)); if (why) return why;
  addItem(rollItem(slot, base, player.level, { floor: 'uncommon', luck: lootMult() })); return '';
}
export const unsocketCost = g => 40 * (g.tier + 1);
export function unsocketGem(uid, si) {
  const p = world.prog, inst = instById(uid), g = inst && inst.sockets[si]; if (!g || p.gold < unsocketCost(g)) return false;
  addGold(-unsocketCost(g)); p.gems.push(g); inst.sockets[si] = null; save(); if (S.reapplyKit) S.reapplyKit(); return true;
}

// ── side quests ──
const questMet = (qid) => {
  const q = QUESTS[qid], p = world.prog;
  if (q.kind === 'find') return p.qitems.has(qid);
  if (q.kind === 'hunt') return (p.qkills[qid] || 0) >= q.count;
  return p.broken.has('cage_' + qid);
};
function questTalk(qid) { if (QUESTS[qid].kind === 'free' && !world.prog.quests[qid]) { world.prog.quests[qid] = 'active'; save(); } }   // you agree to help the moment you speak to them
export function questState(qid) { const s = world.prog.quests[qid]; return s === 'done' ? 'done' : s === 'active' ? (questMet(qid) ? 'ready' : 'active') : 'offer'; }
export function questInfo(qid) {
  const q = QUESTS[qid], st = questState(qid), p = world.prog;
  const progress = q.kind === 'hunt' ? `${p.qkills[qid] || 0}/${q.count} ${ET[q.type].label || q.type}s slain` : q.kind === 'find' ? (p.qitems.has(qid) ? `${q.item} found` : `Find the ${q.item} ${q.where}`) : (questMet(qid) ? 'Freed' : `Break the ${q.cage === 'ice' ? 'ice' : 'cage'}`);
  const r = q.reward, rw = [r.gold && `${r.gold} gold`, r.xp && `${r.xp} XP`, r.gear && item(r.gear[0], r.gear[1]).name, r.maxHp && `+${r.maxHp} max HP`, r.maxMp && `+${r.maxMp} max MP`, r.unlock && 'a new shop in Haven'].filter(Boolean);
  const cage = q.kind === 'free' && world.breakables.find(b => b.id === 'cage_' + qid);
  const untouched = cage && cage.left === cage.hp;                   // a prisoner introduces themselves until you start on the bars
  return { id: qid, ...q, state: st, text: q[st === 'offer' || (st === 'active' && untouched) ? 'intro' : st], progress, rewards: rw.join(' · ') };
}
export function questAccept(qid) { if (!Object.hasOwn(QUESTS,qid)||questState(qid) !== 'offer') return false; world.prog.quests[qid] = 'active'; trackCache=null; notif(`Quest accepted: ${QUESTS[qid].name}`); save(); return true; }
export function questTurnIn(qid) {
  if (!Object.hasOwn(QUESTS,qid)||questState(qid) !== 'ready') return false;
  const q = QUESTS[qid], r = q.reward; world.prog.quests[qid] = 'done';
  if (r.gold) addGold(r.gold);
  if (r.gear) unlockGear(r.gear[0], r.gear[1], 'rare');
  if (r.maxHp) { world.prog.bonusHp += r.maxHp; player.maxHp += r.maxHp; player.hp += r.maxHp; updateHP(); }
  if (r.maxMp) { world.prog.bonusMp += r.maxMp; player.maxMp += r.maxMp; player.mp += r.maxMp; updateMP(); }
  notif(`✦ Quest complete: ${q.name}`); flash('#ffe8a0', .3);
  if (r.xp) player.gainXP(r.xp);
  save(); return true;
}
// ── the story and the quest tracker (world/story.js) ──

export function newJourneyState(p){
 checkAchievements(false);
 const journey=(p.journey||0)+1;
 // Retain permanent challenge/reward history, but reset story gates and map exploration.
 const flags=Object.fromEntries(Object.entries(p.flags).filter(([k])=>/^(lair_clear_|lair_reward_|curse_|legendary_|journey_complete_|mythic_claim_|secret_|essence_claim_|shared_|bag_pending_|tower_pending_)/.test(k)));
 flags.prologue=true;
 return {...p,journey,flags,waystone:START.at,waystones:new Set([START.at]),visited:new Set(),chests:new Set(),broken:new Set(),kills:{},relics:new Set(),quests:{},qkills:{},qitems:new Set(),track:null};
}
function requestNewJourney(){
 const p=world.prog;if(LAB||!p.flags.devourer){notif('Defeat the Soul Devourer to unlock New Game+.');return;}
 if((p.journey||0)>=7){notif('You have reached New Game+7, the final difficulty.');return;}
 const remaining=campaignState(CHAPTERS,p.flags).next;
 const warning=remaining?' You have not completed Chapter '+remaining.n+' — '+remaining.title+'. Starting over will reset the remaining story route.':'';
 if(!window.confirm('Begin New Game+'+((p.journey||0)+1)+'? Keep your character, inventory, souls, abilities and currency. Reset story bosses, quests, chests, waystones and map access. This cannot be undone without a backup save.'+warning))return;
 // Preserve an independently recoverable pre-transition snapshot before modifying progress.
 const before=snapshot();
 try{localStorage.setItem('soulHarvest.preJourneyBackup.v1',JSON.stringify(before));}catch(err){notif('Could not back up your save. New Game+ cancelled.');return;}
 world.prog=newJourneyState(p);trackCache=null;world.ending=null;world.chapterCard=null;world.trans=null;
 player.hp=player.maxHp;player.mp=player.maxMp;player.iframes=1200;
 loadMap(START.map,START.at);updateHP();updateMP();save();
 notif('New Game+'+world.prog.journey+' — a harder journey begins.');
}

export function storyInfo() {
  const f = world.prog.flags, state = campaignState(CHAPTERS,f);
  return { journey:world.prog.journey||0, prologue: PROLOGUE, epilogue: EPILOGUE, current: state.current, complete:state.done, completed:state.completed,total:state.total, seen: !!f.prologue,
    chapters: CHAPTERS.map(c => ({ n: c.n, title: c.title, goal: c.goal, done: !!f[c.flag], lore: f[c.flag] ? c.lore : '' })) };
}
export function storySeen() { const f = world.prog.flags, first = !f.prologue; f.prologue = true; save(); return false; }   // never force open the class menu after the story
let trackCache = null, trackAt = 0;
export function trackInfo(force) {
  const now = performance.now(); if (!force && trackCache && now - trackAt < 400) return trackCache;
  const p = world.prog, f = p.flags, main = mainObjective(world.mapId, f, r => (TRIALS[r] ? trialProgress(r) : null),p);
  const selected=selectedObjective(QUESTS,p.quests,TRIALS,p.track);
  const qid=Object.hasOwn(QUESTS,selected)?selected:null;
  const side=qid?sideObjective(world.mapId,f,p,qid,questInfo(qid)):null;
  const adventure=selected.startsWith('trial:')?trialObjective(world.mapId,f,trialProgress(selected.slice(6)),p):null;
  const objective=selected==='none'?null:side||adventure||main;
  trackCache = { main, side, adventure, objective, selected, tracked: qid }; trackAt = now; return trackCache;
}
export function setTrack(qid) {
 const p=world.prog, next=qid===null?'none':qid;
 if(next!=='story'&&next!=='none'&&selectedObjective(QUESTS,p.quests,TRIALS,next)!==next)return false;
 p.track=next;trackCache=null;save();return true;
}
export function questList() { return Object.keys(QUESTS).filter(id => world.prog.quests[id]).map(questInfo); }

// ── attributes (Armory) ──
function markAP() { for (const b of document.querySelectorAll('.armory-btn:not(.map-btn)')) b.classList.toggle('has-ap', world.prog.ap > 0 || world.prog.sp > 0 || (!world.prog.cls&&classLevelAllowed(player.level,false,LAB))); }

// ── class & skill tree (Armory → Class) ──
export function treeInfo() {
  const p = world.prog;
  const node = n => ({ id: n.id, name: n.name, kind: n.kind, icon: n.icon || '', max: n.max, need: n.need, req: n.req || null, rank: p.tree[n.id] || 0,
    art: ART_MODE[n.id] ? `With your ${WEAPON_LABEL[weaponType()]}: ${artLine(ART_MODE[n.id])}` : '', now: (p.tree[n.id] || 0) ? n.desc(p.tree[n.id]) : '', next: (p.tree[n.id] || 0) < n.max ? n.desc((p.tree[n.id] || 0) + 1) : '', why: canLearn(n.id),
    mp: n.mp || 0, cd: n.cd || 0, scale: n.scale ? scaleText(n.scale, n.blood) : '', dmg: n.base ? skillDmg(n.id, Math.max(1, p.tree[n.id] || 0)) : 0 });
  return { cls: p.cls, sp: p.sp, level: player.level, gold: p.gold, respec: respecCost(), spent: spentPts(),
    classUnlockLevel: CLASS_UNLOCK_LEVEL, canChooseClass: admin.on || classLevelAllowed(player.level,false,LAB), admin: admin.on, ascendLevel: ASCEND_LEVEL, canAscend: player.level >= ASCEND_LEVEL && !(p.cls && !CLASSES[p.cls].ascended) && !p.flags.hadClass,
    classes: (admin.on?Object.keys(CLASSES):visibleClassIds(player.level,p,CLASSES,LAB)).map(id=>[id,CLASSES[id]]).map(([id, c]) => ({ id, name: c.name, icon: c.icon, col: c.col, attrs: c.attrs, blurb: c.blurb, fit: classFit(id), aff: c.aff && c.aff.text, ascended: !!c.ascended, innate: c.innate && c.innate.text, locked: ascendWhy(id, p.cls), form: formText(id), formCol: (formInfo(id) || {}).col,
      branches: c.branches.map(b => ({ id: b.id, name: b.name, role: b.role, pts: branchPts(b.id), nodes: b.nodes.map(node) })) })) };
}
// ── admin tools (world/admin.js): only when the server confirmed this account is an admin ──
export function adminInfo() {
  if (!admin.on) return null;
  const p = world.prog;
  return { cls: p.cls, sp: p.sp, ap: p.ap, attrs: { ...p.attrs }, cap: MAX_BASE_ATTR,
    classes: Object.entries(CLASSES).map(([id, c]) => ({ id, name: c.name, icon: c.icon, col: c.col, ascended: !!c.ascended })) };
}
function adminRefresh() {
  markAP(); if (S.reapplyKit) S.reapplyKit(); refreshStats();
  player.maxHp = levelHp(); player.hp = Math.min(Math.max(player.hp, 1), player.maxHp); player.maxMp = levelMp(); player.mp = Math.min(player.mp, player.maxMp);
  updateHP(); updateMP(); updateSkillBar(); save();
}
// switch to any class (regular or ascended) at any level, free; the skill tree starts fresh with full points
export function adminSetClass(cid) {
  if (!admin.on || !CLASSES[cid]) return false;
  const p = world.prog; p.cls = cid; p.tree = {}; p.sp = player.level * SP_PER_LEVEL;
  game.equip = game.equip.map(x => (x && x.cls ? null : x)); resetClassFx(); adminRefresh(); return true;
}
export function adminResetTree() { if (!admin.on || !world.prog.cls) return false; world.prog.tree = {}; world.prog.sp = player.level * SP_PER_LEVEL; game.equip = game.equip.map(x => (x && x.cls ? null : x)); resetClassFx(); adminRefresh(); return true; }
export function adminGiveSP(n) { if (!admin.on || !Number.isSafeInteger(n)) return false; world.prog.sp = Math.max(0, world.prog.sp + n); adminRefresh(); return true; }
// add or remove points on one attribute directly (no AP needed), between 1 and the attribute cap
export function adminSetAttr(k, delta) {
  if (!admin.on || !ATTRS.includes(k) || !Number.isSafeInteger(delta)) return false;
  const p = world.prog; p.attrs[k] = Math.max(1, Math.min(MAX_BASE_ATTR, p.attrs[k] + delta)); adminRefresh(); return true;
}
export function adminGiveAP(n) { if (!admin.on || !Number.isSafeInteger(n)) return false; world.prog.ap = Math.max(0, world.prog.ap + n); adminRefresh(); return true; }
// every attribute back to its starting value, all points refunded as AP, no gold cost
export function adminResetAttrs() {
  if (!admin.on) return false; const p = world.prog; let back = 0;
  for (const k of ATTRS) { back += p.attrs[k] - BASE_ATTR; p.attrs[k] = BASE_ATTR; } p.ap = Math.max(0, p.ap + back); adminRefresh(); return true;
}
export function pickClass(cid) { if (world.prog.cls) return false; const ok = chooseClass(cid); if (ok) { markAP(); if (S.reapplyKit) S.reapplyKit(); save(); } return ok; }
export function learnNode(id) {
  const why = learn(id); if (why) return why;
  markAP(); if (S.reapplyKit) S.reapplyKit();
  const hp = levelHp() - player.maxHp, mp = levelMp() - player.maxMp;
  player.maxHp += hp; player.hp += Math.max(0, hp); player.maxMp += mp; player.mp += Math.max(0, mp); updateHP(); updateMP(); updateSkillBar();
  save(); return '';
}
// respec: refund every point (and optionally switch class) for gold
export function resetTree(newCls) {
  const p = world.prog, cost = respecCost(); if (!p.cls || !classLevelAllowed(player.level,!!CLASSES[p.cls]?.ascended,LAB&&!CLASSES[p.cls]?.ascended) || p.gold < cost) return false;
  if (newCls && CLASSES[newCls] && (ascendWhy(newCls, p.cls) || (p.cls && CLASSES[p.cls].ascended && !CLASSES[newCls].ascended))) return false;   // ascended stay ascended
  addGold(-cost); p.tree = {}; p.sp = player.level * SP_PER_LEVEL; if (newCls && CLASSES[newCls]) p.cls = newCls;
  game.equip = game.equip.map(x => (x && x.cls ? null : x)); resetClassFx();
  markAP(); if (S.reapplyKit) S.reapplyKit();
  player.maxHp = levelHp(); player.hp = Math.min(player.hp, player.maxHp); player.maxMp = levelMp(); player.mp = Math.min(player.mp, player.maxMp); updateHP(); updateMP(); updateSkillBar();
  save(); return true;
}
// A draft is local UI state, never saved or applied until a single validated commit.
export function validateAllocation(draft,available,attrs=world.prog?.attrs||{}){return validateAttributeAllocation(draft,available,attrs);}
export function attrInfo(draft={}){
  const p=world.prog,valid=validateAllocation(draft,p.ap)||{values:{},total:0};
  const projected={...p.attrs};for(const [k,n] of Object.entries(valid.values))projected[k]+=n;
  // Synchronous read-only projection for existing derived-stat formulas; the
  // live attributes reference is restored even if a calculation throws.
  const original=S.attrs;let derived,cls;
  try{S.attrs=projected;derived=summary(S.ATK.type);cls=p.cls?{name:CLASSES[p.cls].name,attrs:CLASSES[p.cls].attrs,fit:classFit(p.cls),skill:classSkillScale(p.cls),aff:CLASSES[p.cls].aff.text}:null;}
  finally{S.attrs=original;}
  return {cls,attrCap:MAX_BASE_ATTR,attrs:{...p.attrs},previewAttrs:projected,ap:p.ap-valid.total,pending:valid.total,level:player.level,resetCost:respecCost(),gold:p.gold,...derived};
}
const respecCost=()=>40*player.level;
export function allocateAP(draft){
  const p=world.prog,valid=validateAllocation(draft,p.ap);
  if(!valid||!valid.total)return false;
  for(const [k,n] of Object.entries(valid.values))p.attrs[k]+=n;
  p.ap-=valid.total;markAP();refreshStats();save();return true;
}
// Retained for older callers; current Armory submits the whole draft at once.
export function spendAP(k,n=1){
  if(!Number.isSafeInteger(n)||n<=0||!ATTRS.includes(k))return false;
  return allocateAP({[k]:Math.max(0,Math.min(n,world.prog.ap,MAX_BASE_ATTR-world.prog.attrs[k]))});
}
export function resetAP() {
  const p = world.prog, cost = respecCost(); if (p.gold < cost) return false;
  addGold(-cost); let back = 0; for (const k of ATTRS) { back += p.attrs[k] - BASE_ATTR; p.attrs[k] = BASE_ATTR; } p.ap += back; markAP();
  player.maxHp = levelHp(); player.hp = Math.min(player.hp, player.maxHp); player.maxMp = levelMp(); player.mp = Math.min(player.mp, player.maxMp); updateHP(); updateMP();
  save(); return true;
}

// ── shops and travel (called from the React panels) ──
export function shopInfo(kind) {
  if (kind === 'potions') return { gold: world.prog.gold, items: ['hp', 'mp'].map(k => ({ id: k, name: k === 'hp' ? 'Health potion' : 'Mana potion', price: POTION_PRICE[k], have: player.potions[k], max: POTION_MAX })) };
  const slots = ['weapon', 'head', 'chest', 'cloak', 'hands', 'feet'];
  const items = [];
  for (const [id, price] of Object.entries(kind === 'merchant' ? MERCHANT : SMITH)) { const slot = slots.find(s => { try { return item(s, id).id === id; } catch (e) { return false; } }); if (slot) items.push({ id, slot, name: item(slot, id).name, price, owned: world.prog.owned.has(id) }); }
  const order = slots.reduce((o, s, i) => ({ ...o, [s]: i }), {});
  items.sort((a, b) => (order[a.slot] - order[b.slot]) || (a.price - b.price));   // grouped by slot, cheapest first
  return { gold: world.prog.gold, items };
}
export function buy(kind, id) {
  const p = world.prog;
  if (kind === 'potions') {
    const price = POTION_PRICE[id]; if (p.gold < price || player.potions[id] >= POTION_MAX) return false;
    addGold(-price); player.potions[id]++; updatePotions(); save(); return true;
  }
  const price = (kind === 'merchant' ? MERCHANT : SMITH)[id]; if (!price || p.owned.has(id) || p.gold < price) return false;
  if(bagUsed(p)>=INV_CAP){notif('Your bag is full — free a slot before buying equipment.');return false;}
  addGold(-price); const slot = slotOf(id); addItem(rollItem(slot, id, world.map ? world.map.lvl : 1, { rarity: 'common' })); return true;
}
export function travelInfo() {
  return Object.entries(WAYSTONE_MAP).map(([id, mapId]) => ({ id, name: MAPS[mapId].waystone.name, mapName:MAPS[mapId].name, region: (REGIONS[MAPS[mapId].region] || {}).name, unlocked: world.prog.waystones.has(id), here: world.mapId === mapId }));
}
// Everything the world map shows: which maps you've seen (and the ones next to them), links, waystones, bosses, chests.
export function mapInfo() {
  const p = world.prog, seen = id => p.visited.has(id) || world.mapId === id;
  const state = campaignState(CHAPTERS,p.flags);
  const objective = trackInfo(true).objective;
  const bossMap = state.next ? Object.keys(MAPS).find(id=>MAPS[id].boss?.flag===state.next.flag) : null;
  const targetMap = objective?.toMap || null;
  const chapterByFlag = Object.fromEntries(CHAPTERS.map(c=>[c.flag,c.n]));
  const today = dailyLairBoss().id;
  const near = new Set(); for (const [id,m] of Object.entries(MAPS)) if(seen(id)) for(const q of m.portals||[])near.add(q.to);
  const maps = Object.entries(MAPS).map(([id,m])=>({
    id,name:m.name,width:m.w,floor:m.floor,region:(REGIONS[m.region]||{}).name,visited:seen(id),here:world.mapId===id,near:!seen(id)&&near.has(id),
    chapter:chapterByFlag[m.boss?.flag]||null,
    waystone:m.waystone?(p.waystones.has(m.waystone.id)?'on':'off'):null,
    boss:m.boss?{name:m.boss.name,done:!!p.flags[m.boss.flag],mini:!!m.boss.mini}:null,
    chests:(m.chests||[]).length,opened:(m.chests||[]).filter(c=>p.chests.has(c.id)).length,
    links:(m.portals||[]).map(q=>({id:q.id,to:q.to,label:q.label,destination:MAPS[q.to]?.name,shortcut:!!q.shortcut,dir:q.dir||null,dailyBoss:q.dailyBoss||null,weekday:q.weekday||null,x:q.x,y:q.y,reason:q.dailyBoss&&q.dailyBoss!==today?'Opens '+q.weekday+' (Eastern time)':q.need&&!p.flags[q.need]?(q.sealMsg||sealText(q.need)):null,sealed:!!((q.need&&!p.flags[q.need])||(q.dailyBoss&&q.dailyBoss!==today))})),
  }));
  const bosses=maps.filter(m=>m.boss),chests=maps.reduce((s,m)=>s+m.chests,0);
  return {maps,story:{...state,targetMap,bossMap,selected:trackInfo().selected,objectiveName:objective?.name||objective?.title,goal:objective?.goal||objective?.progress,where:objective?.where,step:objective?.step,todo:objective?.todo},abilities:[...p.abilities].map(a=>ABILITIES[a]?ABILITIES[a].name:a),
    stats:{visited:maps.filter(m=>m.visited).length,total:maps.length,bosses:bosses.filter(m=>m.boss.done).length,bossTotal:bosses.length,chests:maps.reduce((s,m)=>s+m.opened,0),chestTotal:chests}};
}
export function ownedGear() { return world.prog ? [...world.prog.owned] : []; }
export function gearSource(id) {
  const named=uniqueGear(id);if(named)return 'Tower of Ascension · '+({archivist:'Archivist',mirrorknight:'Mirror Knight',sovereign:'Hollow Sovereign',clockwork:'Clockwork Guardian',frostwraith:'Frost Wraith'}[named.guardian])+' · '+named.rarity+' unique drop';
  if(MYTHIC_REWARDS.some(r=>r.base===id))return 'Mythic reward: weekly Forgotten Abyss or New Game+ completion; claim in Haven';
  if (SMITH[id]) return 'Sold by Gorran in Haven · ' + SMITH[id] + ' g';
  for (const m of Object.values(MAPS)) {
    if (m.boss && m.boss.drop && m.boss.drop[0] !== 'ability' && m.boss.drop[1] === id) return 'Dropped by ' + m.boss.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) + ' (' + m.name + ')';
    if ((m.chests || []).some(c => c.gear && c.gear[1] === id)) return 'Hidden somewhere in ' + m.name;
  }
  return 'Not found yet';
}

// ── drawing (world space: the caller has shifted by cam.y) ──
export function drawWorldBack() {
  if (!world.map) return;
  if(world.mapId==='haven'&&!LAB){const x=worldToScreen(550),y=350;ctx.save();const unlocked=world.prog.flags.devourer;glow(x,y-35,unlocked?'#c8a0ff':'#55516a',32,.55);ctx.strokeStyle=unlocked?'#c8a0ff':'#55516a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-19,y);ctx.lineTo(x-19,y-32);ctx.arc(x,y-32,19,Math.PI,0);ctx.lineTo(x+19,y);ctx.stroke();ctx.fillStyle=unlocked?'#e4caff':'#aaa0b0';ctx.font='11px Cinzel,serif';ctx.textAlign='center';ctx.fillText('Gate of Rebirth',x,y-60);ctx.restore();}
  const now = Date.now();
  for (const p of world.portals) {
    const sx = worldToScreen(p.x); if (sx < -40 || sx > VW + 40) continue;
    ctx.save();
    const sealed = (p.dailyBoss && p.dailyBoss!==dailyLairBoss().id) || (p.need && !world.prog.flags[p.need]);
    glow(sx, p.y - 26, sealed ? (p.need?.startsWith('sc_') ? '#8a8a9a' : '#ff4466') : '#66ddff', 26, .45 + Math.sin(now * .004) * .1);
    ctx.strokeStyle = '#3a6a8a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 15, p.y); ctx.lineTo(sx - 15, p.y - 34); ctx.arc(sx, p.y - 34, 15, Math.PI, 0); ctx.lineTo(sx + 15, p.y); ctx.stroke();
    ctx.fillStyle = 'rgba(120,220,255,.22)'; ctx.beginPath(); ctx.moveTo(sx - 13, p.y); ctx.lineTo(sx - 13, p.y - 34); ctx.arc(sx, p.y - 34, 13, Math.PI, 0); ctx.lineTo(sx + 13, p.y); ctx.fill();
    for (let k = 0; k < 4; k++) { const a = now * .003 + k * 1.57; ctx.fillStyle = '#bff4ff'; ctx.fillRect(sx + Math.cos(a) * 8 - 1, p.y - 24 + Math.sin(a) * 12, 2, 2); }
    if (sealed && p.need?.startsWith('sc_')) {                         // barred from the other side: iron bars and a chain
      ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 3;
      for (const bx of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.moveTo(sx + bx, p.y); ctx.lineTo(sx + bx, p.y - 42 + Math.abs(bx) * .5); ctx.stroke(); }
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx - 14, p.y - 18); ctx.lineTo(sx + 14, p.y - 18); ctx.stroke();
      ctx.strokeStyle = '#6a6a72'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(sx - 10 + k * 7, p.y - 24 + (k % 2) * 3, 3.5, 2.2, 0, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.font = '10px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(190,240,255,.95)';
    const words=(p.destinationName||p.label).split(' '),lines=[];let line='';
    for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>150){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
    if(p.dir==='up'||p.dir==='down')lines[0]=(p.dir==='up'?'▲ ':'▼ ')+lines[0];
    const note=p.destinationName&&p.label.slice(p.destinationName.length).replace(/^ · /,'');
    if(note)lines.push(note);
    ctx.strokeStyle='rgba(5,3,10,.9)';ctx.lineWidth=3;
    lines.forEach((text,i)=>{const y=p.y-54-(lines.length-1-i)*12;ctx.strokeText(text,sx,y);ctx.fillText(text,sx,y);});
    ctx.restore();
  }
  // wooden signposts at floor level for doors reached by climbing up or down
  for (const [x, y, dir, name] of world.map.signs || []) {
    const sx = worldToScreen(x); if (sx < -90 || sx > VW + 90) continue;
    ctx.save(); ctx.fillStyle = '#3a2614'; ctx.fillRect(sx - 2, y - 34, 4, 34);
    ctx.fillStyle = '#5a3c20'; ctx.fillRect(sx - 11, y - 46, 22, 17); ctx.fillStyle = '#7a5630'; ctx.fillRect(sx - 11, y - 46, 22, 2);
    const s = dir === 'up' ? 1 : -1, cy = y - 37;
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.moveTo(sx, cy - 6 * s); ctx.lineTo(sx + 6, cy + s); ctx.lineTo(sx + 2, cy + s); ctx.lineTo(sx + 2, cy + 6 * s); ctx.lineTo(sx - 2, cy + 6 * s); ctx.lineTo(sx - 2, cy + s); ctx.lineTo(sx - 6, cy + s); ctx.fill();
    ctx.font = '9px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,3,10,.9)'; ctx.fillStyle = '#ffe2a0';
    ctx.strokeText(name, sx, y - 51); ctx.fillText(name, sx, y - 51); ctx.restore();
  }
  const ws = world.waystone;
  if (ws) {
    const sx = worldToScreen(ws.x), on = world.prog.waystones.has(ws.id);
    if (sx > -40 && sx < VW + 40) {
      if (on) glow(sx, ws.y - 22, '#66ff99', 22, .35 + Math.sin(now * .003) * .1);
      ctx.fillStyle = '#2a2a34'; ctx.beginPath(); ctx.moveTo(sx - 9, ws.y); ctx.lineTo(sx - 6, ws.y - 40); ctx.lineTo(sx, ws.y - 48); ctx.lineTo(sx + 6, ws.y - 40); ctx.lineTo(sx + 9, ws.y); ctx.fill();
      ctx.fillStyle = on ? '#8affb8' : '#4a5a52'; ctx.fillRect(sx - 2, ws.y - 34, 4, 18); ctx.fillRect(sx - 5, ws.y - 28, 10, 3);
    }
  }
  for (const n of world.npcs) drawNpc(n, now);
  for (const c of world.chests) {
    const sx = worldToScreen(c.x); if (sx < -30 || sx > VW + 30) continue;
    ctx.fillStyle = '#4a2a14'; ctx.fillRect(sx - 11, c.y - 13, 22, 13);
    ctx.fillStyle = '#c8a040'; ctx.fillRect(sx - 11, c.y - 8, 22, 2); ctx.fillRect(sx - 2, c.y - 10, 4, 5);
    if (c.open) { ctx.fillStyle = '#2a160a'; ctx.fillRect(sx - 11, c.y - 20, 22, 6); }
    else { ctx.fillStyle = '#5a3418'; ctx.fillRect(sx - 12, c.y - 17, 24, 5); glow(sx, c.y - 8, '#ffcc55', 12, .25 + Math.sin(now * .005) * .1); }
  }
  for (const b of world.breakables) {
    const sx = worldToScreen(b.x) + (b.shakeT > 0 ? Math.sin(b.shakeT * .25) * 2 : 0); if (sx + b.w < 0 || sx > VW) continue;
    if (b.style === 'cage' || b.style === 'ice') {                  // a quest giver's prison
      const dmg = b.hp - b.left;
      if (b.style === 'ice') { ctx.fillStyle = 'rgba(190,230,255,.45)'; ctx.fillRect(sx, b.y, b.w, b.h); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(sx + .5, b.y + .5, b.w - 1, b.h - 1);
        ctx.beginPath(); for (let k = 0; k < dmg * 2; k++) { const cx = sx + ((k * 17) % b.w), cy = b.y + ((k * 23) % b.h); ctx.moveTo(cx, cy); ctx.lineTo(cx + 8, cy + 10); ctx.lineTo(cx + 3, cy + 18); } ctx.stroke(); }
      else { ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 3; for (let bx = 4; bx < b.w; bx += 8) { ctx.beginPath(); ctx.moveTo(sx + bx, b.y + 4); ctx.lineTo(sx + bx + (dmg > 2 && bx % 16 ? 3 : 0), b.y + b.h); ctx.stroke(); }
        ctx.fillStyle = '#3a3a42'; ctx.fillRect(sx, b.y, b.w, 5); ctx.fillRect(sx, b.y + b.h - 4, b.w, 4); }
      continue;
    }
    if (b.dash) {                                                   // rune-cracked stone: heavy, with a faint green seam
      ctx.fillStyle = '#2a2a2e'; ctx.fillRect(sx, b.y, b.w, b.h);
      ctx.fillStyle = '#3a3a40'; for (let y = b.y; y < b.y + b.h; y += 16) ctx.fillRect(sx + ((y / 16) % 2) * 6, y, b.w - 6, 7);
      ctx.save(); ctx.globalAlpha = .45 + Math.sin(now * .003) * .2; ctx.strokeStyle = '#9adf6a'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(sx + b.w / 2, b.y + 4); ctx.lineTo(sx + b.w / 2 - 5, b.y + b.h * .35); ctx.lineTo(sx + b.w / 2 + 4, b.y + b.h * .6); ctx.lineTo(sx + b.w / 2 - 2, b.y + b.h - 4); ctx.stroke();
      ctx.fillStyle = '#9adf6a'; ctx.fillRect(sx + b.w / 2 - 2, b.y + b.h * .45, 4, 4); ctx.restore();
      continue;
    }
    ctx.fillStyle = '#241430'; ctx.fillRect(sx, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(200,180,150,.35)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let y = b.y + 12; y < b.y + b.h; y += 22) { ctx.moveTo(sx + 4, y); ctx.lineTo(sx + b.w / 2, y + 7); ctx.lineTo(sx + b.w - 5, y + 2); }
    ctx.stroke();
    const dmg = (b.hp || 1) - b.left;                                 // each hit opens more cracks
    if (dmg > 0) {
      ctx.strokeStyle = 'rgba(255,230,190,.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = 0; k < dmg * 2; k++) { const cy = b.y + ((k * 37) % b.h), cx = sx + ((k * 13) % b.w); ctx.moveTo(cx, cy); ctx.lineTo(cx + ((k % 2) ? 6 : -5), cy + 9); ctx.lineTo(cx + ((k % 3) - 1) * 4, cy + 18); }
      ctx.stroke();
      if (dmg >= (b.hp || 1) - 1) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(sx + b.w / 2 - 3, b.y + b.h * .3, 6, b.h * .3); }   // about to give: a dark hole shows
    }
  }
  for (const p of platforms) {
    if (!p.spirit) continue;
    const sx = worldToScreen(p.wx); if (sx + p.w < 0 || sx > VW) continue;
    ctx.save(); ctx.globalAlpha = player.wraith ? .25 : .55 + Math.sin(now * .004) * .15;
    const g = ctx.createLinearGradient(sx, 0, sx + p.w, 0); g.addColorStop(0, 'rgba(120,170,255,0)'); g.addColorStop(.5, 'rgba(170,210,255,.9)'); g.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx, p.y, p.w, p.h);
    ctx.fillStyle = '#e8f2ff'; for (let y = p.y + ((now * .05) % 30); y < p.y + p.h; y += 30) ctx.fillRect(sx + p.w / 2 - 1, y, 2, 8);
    ctx.globalAlpha = player.wraith ? .3 : .85; ctx.font = '14px serif'; ctx.textAlign = 'center'; ctx.fillText('👻', sx + p.w / 2, Math.max(p.y + 20, Math.min(p.y + p.h - 10, player.y)));   // the seal's sigil, at your eye level
    ctx.restore();
  }
}
const LOOKS = {
  pilgrim: { robe: '#5a4a3a', hood: '#4a3a2a', skin: '#d8a880', staff: true },
  knight: { robe: '#7a7f8a', hood: '#5a5f6a', skin: '#d8a880', helm: true, wound: true, sit: true },
  merchant: { robe: '#6a4a2a', hood: '#2a1a10', skin: '#e0b890', hat: true, pack: true },
  witch: { robe: '#4a5a32', hood: '#2a3a1e', skin: '#9aa080', pointy: true, cauldron: true },
  apprentice: { robe: '#5a3a1e', hood: '#8a6a3a', skin: '#e0b890', goggles: true, small: true },
  elder: { robe: '#3a3a5a', hood: '#26264a', skin: '#d8b8a0', staff: true },
  scout: { robe: '#8a6a4a', hood: '#6a4a2a', skin: '#d8a880' },
  soul: { robe: 'rgba(190,230,255,.45)', hood: 'rgba(190,230,255,.35)', skin: 'rgba(230,245,255,.6)', ghost: true },
};
function drawPerson(sx, y, L, bob, now) { pixelSprite(ctx, sx, y, [34, 48, 72, 8], () => paintPerson(0, 0, L, bob, now), { owner: L, key: Math.round(bob * 4) + ':' + (L.ghost ? Math.floor(now / 66) : 0) }); }
function paintPerson(sx, y, L, bob, now) {
  const k = L.small ? .82 : 1, ty = y - (L.sit ? 8 : 0);
  ctx.save(); ctx.translate(sx, ty); ctx.scale(k, k);
  if (L.ghost) { glow(0, -24, '#bfe6ff', 22, .35 + Math.sin(now * .003) * .1); ctx.translate(0, Math.sin(now * .003) * 3 - 4); }
  if (L.cauldron) { ctx.fillStyle = '#1a1a1e'; ctx.beginPath(); ctx.ellipse(22, -8, 13, 9, 0, 0, Math.PI * 2); ctx.fill(); glow(22, -16, '#9aff4a', 10, .5); ctx.fillStyle = '#7ab83a'; ctx.fillRect(12, -17, 20, 3); }
  if (L.pack) { ctx.fillStyle = '#4a3420'; ctx.fillRect(-16, -30 + bob, 12, 20); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-18, -34 + bob, 16, 5); }
  ctx.fillStyle = L.robe; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-7, -27 + bob); ctx.lineTo(7, -27 + bob); ctx.lineTo(9, 0); ctx.fill();
  if (L.wound) { ctx.fillStyle = '#e8e0d0'; ctx.fillRect(-7, -6, 14, 3); ctx.fillStyle = '#aa2a2a'; ctx.fillRect(-2, -6, 4, 3); }
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0, -32 + bob, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = L.hood;
  if (L.helm) { ctx.fillRect(-6, -39 + bob, 12, 8); ctx.fillStyle = '#2a2a30'; ctx.fillRect(-2, -35 + bob, 6, 2); }
  else if (L.hat) { ctx.beginPath(); ctx.ellipse(0, -37 + bob, 11, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-5, -43 + bob, 10, 6); }
  else if (L.pointy) { ctx.beginPath(); ctx.moveTo(-9, -35 + bob); ctx.lineTo(3, -54 + bob); ctx.lineTo(9, -35 + bob); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(0, -33 + bob, 7, Math.PI, 0); ctx.fill(); }
  if (L.goggles) { ctx.fillStyle = '#66ddff'; ctx.beginPath(); ctx.arc(-2, -33 + bob, 2, 0, 7); ctx.arc(3, -33 + bob, 2, 0, 7); ctx.fill(); }
  if (L.staff) { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(12, -44); ctx.stroke(); }
  ctx.restore();
}
function drawNpc(n, now) {
  const sx = worldToScreen(n.x); if (sx < -60 || sx > VW + 60) return;
  const y = n.y, bob = Math.sin(now * .002 + n.x) * .6;
  if(n.kind==='stash'){
    ctx.save();glow(sx,y-17,'#e8c870',24,.20);
    ctx.fillStyle='#39251b';ctx.fillRect(sx-21,y-20,42,20);
    ctx.fillStyle='#795030';ctx.fillRect(sx-23,y-27,46,9);
    ctx.fillStyle='#c6a35a';ctx.fillRect(sx-22,y-18,44,3);ctx.fillRect(sx-16,y-26,3,26);ctx.fillRect(sx+13,y-26,3,26);ctx.fillRect(sx-4,y-20,8,9);
    ctx.fillStyle='#21160f';ctx.fillRect(sx-1,y-17,2,4);
    ctx.font='10px "Cinzel",serif';ctx.textAlign='center';ctx.fillStyle='#e8c870';ctx.fillText('Personal storage',sx,y-37);ctx.restore();return;
  }
  if (n.kind === 'quest') {
    const q = QUESTS[n.quest], st = questState(n.quest);
    drawPerson(sx, y, LOOKS[q.look] || LOOKS.pilgrim, bob, now);
    if (st === 'offer' || st === 'ready') {                         // ! = a quest to offer, ? = come back to me
      const my = y - 66 + Math.sin(now * .005) * 2; glow(sx, my, '#ffe8a0', 10, .6);
      ctx.font = 'bold 15px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = st === 'ready' ? '#8affb8' : '#ffe070'; ctx.fillText(st === 'ready' ? '?' : '!', sx, my + 5);
    }
    ctx.font = '8px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8c870'; ctx.fillText(q.who, sx, y - 50);
    return;
  }
  if (n.kind === 'merchant') { drawPerson(sx, y, LOOKS.merchant, bob, now); ctx.fillStyle = '#5a3a22'; ctx.fillRect(sx + 14, y - 18, 30, 18); ctx.fillStyle = '#c8a050'; ctx.fillRect(sx + 18, y - 24, 6, 6); ctx.fillStyle = '#8a8aa0'; ctx.fillRect(sx + 28, y - 26, 10, 8);
    ctx.font = '8px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8c870'; ctx.fillText(n.name, sx, y - 50); return; }
  if (n.kind === 'elder') {                                    // Elder Maren: the story, and what to do next
    drawPerson(sx, y, LOOKS.elder, bob, now);
    if (chapterNow(world.prog.flags)) { const my = y - 66 + Math.sin(now * .005) * 2; glow(sx, my, '#ffd27a', 8, .5); ctx.font = 'bold 13px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd27a'; ctx.fillText('✦', sx, my + 5); }
    ctx.font = '8px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8c870'; ctx.fillText(n.name, sx, y - 50); return;
  }
  if (n.kind === 'adventures') {                                // a notice board pinned with bounties
    ctx.fillStyle = '#3a2418'; ctx.fillRect(sx - 3, y - 40, 4, 40); ctx.fillRect(sx + 25, y - 40, 4, 40);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(sx - 8, y - 52, 42, 30); ctx.fillStyle = '#2a1a10'; ctx.fillRect(sx - 8, y - 54, 42, 3);
    for (const [px, py, r] of [[-4, -49, -.1], [8, -47, .08], [20, -50, -.05], [2, -37, .06], [16, -36, -.08]]) { ctx.save(); ctx.translate(sx + px + 5, y + py + 6); ctx.rotate(r); ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-5, -6, 10, 12); ctx.fillStyle = '#aa3333'; ctx.fillRect(-1, -6, 2, 2); ctx.restore(); }
    glow(sx + 13, y - 38, '#ffe8a0', 20, .15 + Math.sin(now * .003) * .05);
  } else if (n.kind === 'potions') {                                   // stall with bottles
    ctx.fillStyle = '#3a2418'; ctx.fillRect(sx - 34, y - 26, 68, 26); ctx.fillStyle = '#6a1a2a'; ctx.fillRect(sx - 38, y - 44, 76, 8);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? '#3377ff' : '#ff3355'; ctx.fillRect(sx - 28 + k * 12, y - 34, 6, 8); }
  } else {                                                      // anvil and forge glow
    glow(sx + 30, y - 12, '#ff7722', 16, .5 + Math.sin(now * .01) * .1);
    ctx.fillStyle = '#2a2a30'; ctx.fillRect(sx + 18, y - 14, 26, 6); ctx.fillRect(sx + 26, y - 8, 10, 8);
  }
  // the keeper: robed figure with a hood or apron
  pixelSprite(ctx, sx, y, [20, 20, 50, 6], () => {
  ctx.fillStyle = n.kind === 'potions' ? '#5a3a6a' : '#4a3a2a';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-6, -26 + bob); ctx.lineTo(6, -26 + bob); ctx.lineTo(8, 0); ctx.fill();
  ctx.fillStyle = '#d8a880'; ctx.beginPath(); ctx.arc(0, -31 + bob, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = n.kind === 'potions' ? '#3a2448' : '#6a5a4a'; ctx.fillRect(-6, -37 + bob, 12, 4);
  }, { owner: n, key: Math.round(bob * 4) + '' });
  ctx.font = '8px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8c870'; ctx.fillText(n.name, sx, y - 46);
}
export function drawWorldFront() {
  const now = Date.now();
  for (const [x, w, dir, , period, phase = 0] of world.winds) {     // gust streaks
    const g = Math.max(0, Math.sin((world.clock / period + phase) * Math.PI * 2)); if (g < .2) continue;
    ctx.strokeStyle = `rgba(230,240,255,${g * .45})`; ctx.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) { const ly = cam.y + ((i * 53.7) % 380) + 20, lx = x + (((i * 137 + now * .6 * dir) % w) + w) % w, sx = worldToScreen(lx); if (sx < -30 || sx > VW + 30) continue; ctx.beginPath(); ctx.moveTo(sx, ly); ctx.lineTo(sx - dir * (18 + g * 20), ly + 1); ctx.stroke(); }
  }
  for (const [x, y, w, h] of world.updrafts) {                     // updraft: a column of rising light
    const sx = worldToScreen(x); if (sx + w < 0 || sx > VW) continue;
    const g = ctx.createLinearGradient(sx, 0, sx + w, 0); g.addColorStop(0, 'rgba(255,236,170,0)'); g.addColorStop(.5, 'rgba(255,236,170,.14)'); g.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = g; ctx.fillRect(sx, y, w, h);
    ctx.fillStyle = 'rgba(255,240,190,.7)'; for (let i = 0; i < 10; i++) { const my = y + h - ((i * 97 + now * .12) % h); ctx.fillRect(sx + ((i * 31) % w), my, 2, 4); }
  }
  for (const pd of world.pendulums) {                             // pendulums: rod from the pivot, a crescent blade at the end
    const sx = worldToScreen(pd.x), bx = worldToScreen(pd.bx); if (Math.max(sx, bx) < -60 || Math.min(sx, bx) > VW + 60) continue;
    ctx.strokeStyle = '#6a4a1e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx, pd.y); ctx.lineTo(bx, pd.by); ctx.stroke();
    ctx.fillStyle = '#8a6a2a'; ctx.beginPath(); ctx.arc(sx, pd.y, 7, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(bx, pd.by); ctx.rotate(-pd.a);
    ctx.fillStyle = '#c8c8d0'; ctx.beginPath(); ctx.moveTo(-28, -6); ctx.quadraticCurveTo(0, 30, 28, -6); ctx.quadraticCurveTo(0, 12, -28, -6); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-26, -4); ctx.quadraticCurveTo(0, 28, 26, -4); ctx.stroke();
    ctx.fillStyle = '#a8783a'; ctx.fillRect(-5, -10, 10, 8); ctx.restore();
  }
  for (const qi of world.qitems) {                                // a lost quest item, once you're looking for it
    if (world.prog.quests[qi.qid] !== 'active' || world.prog.qitems.has(qi.qid)) continue;
    const sx = worldToScreen(qi.x); if (sx < -20 || sx > VW + 20) continue;
    const y = qi.y - 16 + Math.sin(now * .005 + qi.x) * 3; glow(sx, y, '#9fe0ff', 14, .6);
    ctx.fillStyle = '#d8f4ff'; ctx.beginPath(); ctx.arc(sx, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#5aa8d8'; ctx.fillRect(sx - 1, y - 8, 2, 4);
  }
  for (const rl of world.relics) {                                // trial relics: a floating, glowing keepsake
    const sx = worldToScreen(rl.x); if (sx < -20 || sx > VW + 20) continue;
    const y = rl.y - 18 + Math.sin(now * .004 + rl.x) * 3;
    glow(sx, y, '#ffe8a0', 14, .55 + Math.sin(now * .006) * .15);
    ctx.save(); ctx.translate(sx, y); ctx.rotate(Math.sin(now * .002) * .3); ctx.fillStyle = '#ffe8a0';
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-1, -3, 2, 6); ctx.restore();
  }
  for (const p of platforms) {                                     // trial seals: a wall of runes until the region's trial is done
    if (!p.seal) continue; const sx = worldToScreen(p.wx); if (sx + p.w < 0 || sx > VW) continue;
    ctx.save(); ctx.globalAlpha = .55 + Math.sin(now * .004) * .15;
    const g = ctx.createLinearGradient(sx, 0, sx + p.w, 0); g.addColorStop(0, 'rgba(255,180,80,0)'); g.addColorStop(.5, 'rgba(255,200,110,.9)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 4, p.y, p.w + 8, p.h); ctx.globalAlpha = .9; ctx.font = '12px serif'; ctx.textAlign = 'center';
    ctx.fillText('🔒', sx + p.w / 2, Math.max(p.y + 16, Math.min(p.y + p.h - 6, player.y))); ctx.restore();
  }
  for (const g of world.ice) {                                    // ice sheen on the floor
    const sx = worldToScreen(g[0]); if (sx + g[2] < 0 || sx > VW) continue;
    ctx.fillStyle = 'rgba(190,230,255,.35)'; ctx.fillRect(sx, g[1], g[2], 5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(sx, g[1], g[2], 1.5);
    for (let i = 20; i < g[2]; i += 47) ctx.fillRect(sx + i, g[1] + 2, 10, 1);
  }
  for (const c of world.icicles) {
    if (c.state === 'gone') continue;
    const sx = worldToScreen(c.x) + (c.state === 'shake' ? Math.sin(c.t * .2) * 1.5 : 0); if (sx < -20 || sx > VW + 20) continue;
    const grow = c.state === 'hang' && c.t < 0 ? Math.max(.2, 1 + c.t / 400) : 1;
    ctx.fillStyle = '#d8f0ff'; ctx.beginPath(); ctx.moveTo(sx - 6, c.y); ctx.lineTo(sx, c.y + 24 * grow); ctx.lineTo(sx + 6, c.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,180,220,.8)'; ctx.beginPath(); ctx.moveTo(sx + 1, c.y); ctx.lineTo(sx, c.y + 20 * grow); ctx.lineTo(sx + 5, c.y); ctx.closePath(); ctx.fill();
  }
  for (const g of world.bogs) {                                   // murky water over the ground, with rising bubbles
    const sx = worldToScreen(g[0]); if (sx + g[2] < 0 || sx > VW) continue;
    ctx.fillStyle = 'rgba(40,58,26,.78)'; ctx.fillRect(sx, g[1] - 12, g[2], 12);
    ctx.fillStyle = 'rgba(150,190,80,.6)'; ctx.fillRect(sx, g[1] - 12, g[2], 2);
    for (let i = 0; i < g[2] / 40; i++) { const ph = (now * .0012 + i * .37) % 1, bx = sx + ((i * 53) % g[2]); ctx.fillStyle = `rgba(160,200,90,${.6 * (1 - ph)})`; ctx.fillRect(bx, g[1] - 4 - ph * 16, 2, 2); }
  }
  const pr = world.prompt;
  if (pr && !player.dead) {
    const sx = worldToScreen(player.x), y = player.y - player.h / 2 - 16;
    ctx.save(); ctx.font = 'bold 10px "Cinzel",serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(pr.label).width + 12;
    ctx.fillStyle = 'rgba(10,0,14,.75)'; ctx.fillRect(sx - w / 2, y - 11, w, 15);
    ctx.fillStyle = '#e8c870'; ctx.fillText(pr.label, sx, y); ctx.restore();
  }
}
// screen-space overlays: map title on arrival, transition fade
function wrapText(txt, x, y, w, lh) {
  let line = '', yy = y;
  for (const word of txt.split(' ')) { const t = line ? line + ' ' + word : word; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, yy); line = word; yy += lh; } else line = t; }
  if (line) ctx.fillText(line, x, yy);
}
export function drawWorldOverlay() {
  const title=ACHIEVEMENTS.find(a=>a[0]===world.prog?.title&&world.prog?.achievements?.has(a[0]));if(title&&!player.dead&&!world.ending){ctx.save();ctx.textAlign='center';ctx.font='bold 10px Cinzel,serif';ctx.strokeStyle='#191323';ctx.lineWidth=3;const x=worldToScreen(player.x),y=player.y-cam.y-52;ctx.strokeText(title[3],x,y);ctx.fillStyle='#f4d89a';ctx.fillText(title[3],x,y);ctx.restore();}
  if(practice){ctx.save();ctx.textAlign='center';ctx.font='bold 10px sans-serif';ctx.fillStyle='#e8c870';ctx.fillText('TRAINING · No rewards · Return Waystone to change targets or exit',VW/2,24);ctx.restore();}
  if (world.map && world.map.dark && !player.dead) {                  // the Abyss: you only see what your soul-light reaches
    const sx = worldToScreen(player.x), sy = player.y - cam.y, r = world.map.dark;
    const g = ctx.createRadialGradient(sx, sy, r * .35, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,0,4,.94)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  }
  if (world.ending) {                                                 // closing card after the final boss
    const t = (world.ending.t += 16.7), a = Math.min(1, t / 1500) * Math.min(1, Math.max(0, (9000 - t) / 1500));
    if (t > 9000) world.ending = null;
    else {
      ctx.save(); ctx.globalAlpha = a * .75; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.fillStyle = '#f4e2a0'; ctx.font = 'bold 26px "Cinzel",serif'; ctx.fillText(world.ending.title, VW / 2, VH / 2 - 20);
      ctx.fillStyle = '#c8b8d8'; ctx.font = '12px "Cinzel",serif'; wrapText(world.ending.lore, VW / 2, VH / 2 + 8, Math.min(VW - 36, 620), 15);
      ctx.fillStyle = '#8a7a9a'; ctx.font = '10px "Cinzel",serif'; wrapText(world.ending.next, VW / 2, VH / 2 + 40, Math.min(VW - 36, 620), 14);
      ctx.restore();
    }
  }
  if (!practice && !world.trans && !world.ending && world.prog.flags.prologue && world.prog.guide !== false) { const t = trackInfo(); drawGuide(t.selected==='story'?[t.main]:[null,t.objective]); }
  if (world.chapterCard) {                                            // a chapter of the story closes
    const c = world.chapterCard, t = (c.t += 16.7), a = Math.min(1, t / 900) * Math.min(1, Math.max(0, (7000 - t) / 900));
    if (t > 7000) world.chapterCard = null;
    else {
      ctx.save(); ctx.globalAlpha = a * .6; ctx.fillStyle = '#000'; ctx.fillRect(0, VH / 2 - 60, VW, 110); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.fillStyle = '#f4e2a0'; ctx.font = 'bold 18px "Cinzel",serif'; ctx.fillText(c.title, VW / 2, VH / 2 - 28);
      ctx.fillStyle = '#d0c0e0'; ctx.font = '11px "Cinzel",serif'; wrapText(c.lore, VW / 2, VH / 2 - 6, Math.min(VW - 40, 620), 15);
      if (c.next) { ctx.fillStyle = '#8affb8'; ctx.font = 'bold 11px "Cinzel",serif'; ctx.fillText(c.next, VW / 2, VH / 2 + 38); }
      ctx.restore();
    }
  }
  const b = world.banner;
  if (b) {
    const a = Math.min(1, b.t / 500, (2600 - b.t) / 300);
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center';
    ctx.fillStyle = '#e8c870'; ctx.font = 'bold 20px "Cinzel",serif'; ctx.fillText(b.title, VW / 2, 64);
    ctx.fillStyle = '#b8a0c8'; ctx.font = '11px "Cinzel",serif'; ctx.fillText(b.sub, VW / 2, 82); ctx.restore();
  }
  if (world.trans) {
    const t = world.trans.t, a = t < 220 ? t / 220 : 1 - (t - 220) / 220;
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(1, a))})`; ctx.fillRect(0, 0, VW, VH);
  }
}

let labRefill=true,labTargetMode='cluster';
function refillLab(){
 if(!LAB||!world.prog)return;
 const p=world.prog,changed=player.souls!==LAB_FUNDS||p.gold!==LAB_FUNDS||p.dust!==LAB_FUNDS;
 player.souls=LAB_FUNDS;p.gold=LAB_FUNDS;p.dust=LAB_FUNDS;
 if(changed){updateSouls();updateGold();}
}
export function labInfo(){
 if(!LAB||!world.prog)return null;
 const p=world.prog,inst=instById(p.eq.weapon);
 return {weapons:p.inv.filter(i=>i.slot==='weapon').map(i=>({uid:i.uid,base:i.base,name:baseItem('weapon',i.base)?.name||i.base,type:baseItem('weapon',i.base)?.type})),souls:SOULS.map(s=>({id:s.id,name:s.name,rank:rankOf(s.id)})),uid:inst?.uid||null,soul:inst?.soul||'',rank:inst?.soul?rankOf(inst.soul):10,target:labTargetMode,refill:labRefill};
}
export function labEquip(uid,id,rank){
 if(!LAB||!world.prog)return null;
 const inst=instById(uid);if(!inst||inst.slot!=='weapon'||(id&&!weaponSoulReady(baseItem('weapon',inst.base)?.type,id)))return null;
 if(id)soulInv[id]=labRankCount(rank);
 inst.soul=id||null;world.prog.eq.weapon=uid;refillLab();refreshStats();updateSoulPanel();updateSkillBar();save();
 return {slot:'weapon',base:inst.base};
}
export function labTargets(mode='cluster'){
 if((!LAB&&!practice)||!['soul_lab','practice_lab'].includes(world.mapId)||!['single','cluster','live','air','boss'].includes(mode))return false;
 labTargetMode=mode;game.enemies=[];game.spawnQ=[];game.timers=[];fxs.length=0;wshots.length=0;projectiles.length=0;enemyShots.length=0;hazards.length=0;
 const add=(type,x,y,hp,stationary=false)=>{
  const t=stationary?{...type,ai(e){e.vx=0;},speed:0,attacks:{},rest:100000}:type;
  const e=new Enemy(t,x,y,{lvl:15,hp,name:stationary?'Training target':null});e.hp=e.maxHp=hp;game.enemies.push(e);
 };
 const dir=player.x<1450?1:-1,start=Math.max(100,Math.min(1750,player.x+dir*125));
 if(mode==='single')add(ET.skeleton,start,330,20000,true);
 else if(mode==='cluster'){for(let i=0;i<5;i++)add(ET.skeleton,start+dir*i*37,330,10000,true);}
 else if(mode==='air'){add(ET.skeleton,start,330,10000,true);add(ET.bat||ET.skeleton,start+dir*65,245,10000,true);}
 else if(mode==='boss'){const t=BOSS_TYPE;add(t,start+dir*60,350-(t.h||50)/2,25000,false);}
 else {for(let i=0;i<3;i++)add(ET.skeleton,start+dir*i*65,330,1500,false);}
 player.dir=dir;player.hp=player.maxHp;player.mp=player.maxMp;player.iframes=0;updateHP();updateMP();return true;
}
export function labToggleProtection(){if(!LAB&&!practice)return false;labRefill=!labRefill;return labRefill;}
