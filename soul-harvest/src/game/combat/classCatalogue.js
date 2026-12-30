// Shared normal-progression unlock thresholds. Isolated test fixtures may bypass them.
export const CLASS_UNLOCK_LEVEL=25;
export const ASCENDED_CLASS_UNLOCK_LEVEL=50;
export function classLevelAllowed(level,ascended=false,testMode=false){
 return testMode===true||(Number.isSafeInteger(level)&&level>=(ascended?ASCENDED_CLASS_UNLOCK_LEVEL:CLASS_UNLOCK_LEVEL));
}
// Repair premature class selections from older normal saves. All earned points
// can be allocated again when the player chooses a class at the correct level.
export function normalizeClassProgress(p,level,classes,testMode=false){
 const cls=p.cls&&Object.hasOwn(classes,p.cls)?classes[p.cls]:null;
 if((p.cls&&!cls)||(cls&&!classLevelAllowed(level,!!cls.ascended,testMode))||(!p.cls&&Object.keys(p.tree||{}).length)){
  p.cls=null;p.tree={};p.sp=0;
  if(cls&&!classLevelAllowed(level,!!cls.ascended,testMode)&&p.flags)delete p.flags.hadClass;
  return true;
 }
 if(cls&&!cls.ascended&&p.flags)p.flags.hadClass=true;
 return false;
}
export function visibleClassIds(level,progress,classes,testMode=false){
 if(!classLevelAllowed(level,false,testMode))return [];
 const current=classes[progress?.cls];
 const ascended=classLevelAllowed(level,true)&&!progress?.flags?.hadClass&&(!progress?.cls||current?.ascended);
 return Object.keys(classes).filter(id=>!classes[id].ascended||ascended||current?.ascended===true&&id===progress.cls);
}
// Original class definitions, with optional live UI description callbacks.
export function createClassCatalogue({dmgTxt=(id,r)=>String(r),treeRank=()=>0}={}){
const A = (id, name, icon, o) => ({ id, name, icon, kind: 'active', max: 5, need: 0, ...o });
const P = (id, name, o) => ({ id, name, kind: 'passive', max: 5, ...o });
const E = (id, name, o) => ({ id, name, kind: 'enhance', max: 3, need: 6, ...o });
const X = (id, name, o) => ({ id, name, kind: 'spec', max: 1, need: 10, ...o });

const CLASSES = {
  gravewarden: {
    name: 'Gravewarden', icon: '⚒️', col: '#d85a3a', attrs: 'STR · VIT', keys: ['str', 'vit'], aff: { fam: 'melee', stats: { dmgPct: 10, stagger: 15 }, text: 'Melee weapons: +10% damage, +15% stagger' },
    blurb: 'A heavy front-liner who hits like a falling tomb and refuses to fall.',
    branches: [
      { id: 'ruin', name: 'Ruin', role: 'Devastating attacks', nodes: [
        A('slam', 'Sundering Slam', '💥', { mp: 18, cd: 4000, base: 45, per: 12, scale: { str: 1, vit: .5 }, desc: r => `Smash the ground: a shockwave hits foes on both sides for ${dmgTxt('slam', r)} and stuns them.` }),
        P('brutality', 'Brutality', { need: 0, stats: r => ({ dmgPct: 4 * r }), desc: r => `+${4 * r}% physical damage.` }),
        P('weight', 'Crushing Weight', { need: 3, stats: r => ({ attr: { str: 2 * r } }), desc: r => `+${2 * r} STR.` }),
        E('aftershock', 'Aftershock', { req: 'slam', desc: r => `Sundering Slam sends 2 more shockwaves at ${[40, 60, 80][r - 1] || 40}% damage.` }),
        X('oath', "Executioner's Oath", { specials: ['executioner'], desc: () => '+50% damage to foes below 30% health; every kill restores 5 MP.' }),
      ] },
      { id: 'bulwark', name: 'Bulwark', role: 'Defense', nodes: [
        A('bastion', 'Iron Bastion', '🛡️', { mp: 20, cd: 12000, base: 40, per: 15, scale: { vit: 1, str: .5 }, desc: r => `A ward absorbs the next ${dmgTxt('bastion', r)} damage for 6 s.` }),
        P('stoneskin', 'Stoneskin', { need: 0, stats: r => ({ def: 2 * r }), desc: r => `+${2 * r} DEF.` }),
        P('stalwart', 'Stalwart', { need: 3, stats: r => ({ attr: { vit: 2 * r }, poise: .04 * r }), desc: r => `+${2 * r} VIT and ${4 * r}% poise.` }),
        E('retribution', 'Retribution', { req: 'bastion', desc: r => `While Iron Bastion holds, attackers take ${[50, 75, 100][r - 1] || 50}% of the damage it absorbs.` }),
        X('unbreakable', 'Unbreakable', { desc: () => 'A killing blow leaves you at 1 HP and untouchable for 2 s instead. Once every 90 s.' }),
      ] },
      { id: 'hunger', name: 'Hunger', role: 'Life stealing · blood (VIT)', nodes: [
        A('rend', 'Blood Rend', '🩸', { mp: 14, cd: 3000, base: 34, per: 9, scale: { str: 1 }, blood: true, desc: r => `A rending slash in front of you for ${dmgTxt('rend', r)}; heals you for ${25 + 5 * r}% of the damage.` }),
        P('leech', 'Leech', { need: 0, stats: r => ({ ls: r }), desc: r => `+${r}% life steal.` }),
        P('carrion', 'Carrion Feast', { need: 3, stats: r => ({ killHeal: 2 * r }), desc: r => `Kills heal ${2 * r}% of your max HP.` }),
        E('veins', 'Open Veins', { req: 'rend', desc: r => `Blood Rend makes foes bleed for another ${[40, 60, 80][r - 1] || 40}% over 3 s.` }),
        X('tide', 'Sanguine Tide', { desc: () => 'Below 50% health your life steal is doubled and you deal +20% damage.' }),
      ] },
    ],
  },
  duskrunner: {
    name: 'Duskrunner', icon: '🗡️', col: '#8a6aff', attrs: 'DEX · LUK', keys: ['dex', 'luk'], aff: { fam: 'firearm', stats: { dmgPct: 10, reload: 15, crit: 3 }, text: 'Firearms & bows: +10% damage, +15% reload speed, +3% crit chance' },
    blurb: 'Quick, precise and hard to pin down — wins with crits, poison and footwork.',
    branches: [
      { id: 'deadeye', name: 'Deadeye', role: 'Precision', nodes: [
        A('deadeye', 'Deadeye', '🎯', { mp: 16, cd: 9000, desc: r => `Your next ${3 + Math.floor(r / 2)} attacks are critical hits (within 8 s). Crit damage +${5 * r}% while it lasts.` }),
        P('keen', 'Keen Eye', { need: 0, stats: r => ({ crit: 1.5 * r }), desc: r => `+${1.5 * r}% critical chance.` }),
        P('lethal', 'Lethal Precision', { need: 3, stats: r => ({ critDmg: 6 * r, attr: { luk: r } }), desc: r => `+${6 * r}% critical damage and +${r} LUK.` }),
        E('focus', "Hunter's Focus", { req: 'deadeye', desc: r => `Deadeye also gives +${[20, 35, 50][r - 1] || 20}% attack speed while it lasts.` }),
        X('killshot', 'Killshot', { desc: () => 'Critical hits have a 15% chance to deal double their damage again.' }),
      ] },
      { id: 'venom', name: 'Venom', role: 'Poison', nodes: [
        A('fan', 'Venom Fan', '🔪', { mp: 12, cd: 2500, base: 12, per: 3, scale: { dex: 1, luk: .5 }, desc: r => `Throw 5 poisoned knives in a fan, ${dmgTxt('fan', r)} each, poisoning what they hit.` }),
        P('envenom', 'Envenom', { need: 0, stats: r => ({ elem: { poison: 2 * r } }), desc: r => `Your hits add ${2 * r} poison damage and poison foes.` }),
        P('agility', 'Agility', { need: 3, stats: r => ({ attr: { dex: 2 * r } }), desc: r => `+${2 * r} DEX.` }),
        E('lingering', 'Lingering Toxin', { req: 'fan', desc: r => `Venom Fan knives pass through ${r} more foe${r > 1 ? 's' : ''}.` }),
        X('plague', 'Plaguebringer', { desc: () => 'Poisoned foes burst when they die, poisoning everything near them.' }),
      ] },
      { id: 'phantom', name: 'Phantom', role: 'Evasion', nodes: [
        A('shade', 'Shade Dash', '🌫️', { mp: 10, cd: 1800, base: 20, per: 5, scale: { dex: 1, luk: .5 }, desc: r => `Blink up to 170 px forward through foes, cutting each for ${dmgTxt('shade', r)}. Untouchable while you pass.` }),
        P('fleet', 'Fleetfoot', { need: 0, stats: r => ({ dashPct: 6 * r }), desc: r => `Dash recovers ${6 * r}% faster.` }),
        P('quick', 'Quickstep', { need: 3, stats: r => ({ speed: .03 * r }), desc: r => `+${3 * r}% move speed.` }),
        E('afterimage', 'Afterimage', { req: 'shade', desc: r => `Shade Dash leaves a shade that bursts for ${[50, 75, 100][r - 1] || 50}% damage.` }),
        X('edge', 'Phantom Edge', { desc: () => 'After any dodge, your next hit deals double damage and you stay untouchable for 1 s.' }),
      ] },
    ],
  },
  soulweaver: {
    name: 'Soulweaver', icon: '🔮', col: '#4ac8ff', attrs: 'INT · LUK', keys: ['int', 'luk'], aff: { fam: 'magic', stats: { dmgPct: 10, manaCost: 15, castSpeed: 10 }, text: 'Staff & wand: +10% damage, −15% mana cost, +10% cast speed' },
    blurb: 'Bends the souls of the dead into fire, ice and restless spirits.',
    branches: [
      { id: 'pyre', name: 'Pyre', role: 'Burst damage', nodes: [
        A('comet', 'Cinder Comet', '☄️', { mp: 24, cd: 4500, base: 50, per: 14, scale: { int: 1, luk: .5 }, spell: true, desc: r => `A comet falls on the nearest foe ahead and explodes for ${dmgTxt('comet', r)}.` }),
        P('kindling', 'Kindling', { need: 0, stats: r => ({ spellPct: 5 * r }), desc: r => `+${5 * r}% skill damage (class skills and soul skills).` }),
        P('ember', 'Ember Heart', { need: 3, stats: r => ({ attr: { int: 2 * r } }), desc: r => `+${2 * r} INT.` }),
        E('firestorm', 'Firestorm', { req: 'comet', desc: r => `Cinder Comet leaves burning ground for ${r + 1} s.` }),
        X('inferno', 'Inferno Heart', { desc: () => 'Every 4th skill you cast costs no mana and deals +50% damage.' }),
      ] },
      { id: 'rime', name: 'Rime', role: 'Control', nodes: [
        A('prison', 'Glacial Prison', '🧊', { mp: 20, cd: 7000, base: 22, per: 6, scale: { int: 1, luk: .5 }, spell: true, desc: r => `Freeze every foe within 170 px for ${(1.5 + .25 * r).toFixed(2).replace(/0$/, '')} s and deal ${dmgTxt('prison', r)}.` }),
        P('deepcold', 'Deep Cold', { need: 0, stats: r => ({ frozenPct: 5 * r }), desc: r => `Frozen foes take +${5 * r}% more damage.` }),
        P('clarity', 'Clarity', { need: 3, stats: r => ({ mp: 12 * r }), desc: r => `+${12 * r} max MP.` }),
        E('permafrost', 'Permafrost', { req: 'prison', desc: r => `When Glacial Prison's ice breaks, it shatters for ${[40, 60, 80][r - 1] || 40}% damage.` }),
        X('shatter', 'Shatter', { desc: () => 'Killing a frozen foe shatters it, hurting foes around it for 60% of its max HP (up to 200).' }),
      ] },
      { id: 'grave', name: 'Grave', role: 'Spirits & drain', nodes: [
        A('spirits', 'Wailing Spirits', '👻', { mp: 22, cd: 10000, base: 12, per: 3, scale: { int: 1, luk: .5 }, spell: true, desc: r => `${3 + (r >= 3) + (r >= 5)} spirits circle you for 8 s, striking foes they touch for ${dmgTxt('spirits', r)}.` }),
        P('siphon', 'Soul Siphon', { need: 0, stats: r => ({ spellLs: 2 * r }), desc: r => `Skills heal you for ${2 * r}% of the damage they deal.` }),
        P('wisdom', 'Grave Wisdom', { need: 3, stats: r => ({ attr: { luk: 2 * r } }), desc: r => `+${2 * r} LUK.` }),
        E('restless', 'Restless Dead', { req: 'spirits', desc: r => `Wailing Spirits last ${2 * r} s longer.` }),
        X('lich', 'Lich Pact', { stats: () => ({ spellPct: 25 }), desc: () => '+25% skill damage. With too little mana, skills cost 1.5× their mana in HP instead.' }),
      ] },
    ],
  },
  // ── ascended classes: only for those who reach level 50 without choosing a class. Far stronger than the three
  //    above: an innate bonus, every weapon family favoured, and skills two to three times as strong.
  soulreaver: {
    name: 'Soulreaver', icon: '💀', col: '#e8d0ff', attrs: 'ALL', keys: ['str', 'dex', 'int'], ascended: true,
    innate: { stats: { dmgPct: 15, attr: { str: 5, dex: 5, int: 5, luk: 5, vit: 5 } }, text: '+15% damage and +5 to every attribute' },
    aff: { fam: 'any', stats: { dmgPct: 20, critDmg: 10 }, text: 'Every weapon: +20% damage, +10% critical damage' },
    blurb: 'Walked fifty levels alone and learned every way to kill. Masters every weapon, every soul.',
    branches: [
      { id: 'harvest', name: 'Harvest', role: 'Reaping', nodes: [
        A('reap', 'Soul Reap', '💀', { mp: 22, cd: 3500, base: 70, per: 18, scale: { str: .7, dex: .7, int: .7 }, desc: r => `A giant spectral scythe sweeps both sides for ${dmgTxt('reap', r)}. Each foe it cuts heals you 3% max HP and gives you a soul.` }),
        P('apex', 'Apex', { need: 0, stats: r => ({ dmgPct: 8 * r }), desc: r => `+${8 * r}% damage.` }),
        P('omni', 'Omnivore', { need: 3, stats: r => ({ attr: { str: 2 * r, dex: 2 * r, int: 2 * r } }), desc: r => `+${2 * r} STR, DEX and INT.` }),
        E('twinreap', 'Twin Reaping', { req: 'reap', desc: r => `Soul Reap sweeps a second time at ${[50, 75, 100][r - 1] || 50}% damage.` }),
        X('harvester', 'Harvester', { desc: () => 'Every kill: +1% damage for 20 s (stacks to 50) and heals 2% max HP.' }),
      ] },
      { id: 'eternity', name: 'Eternity', role: 'Immortality', nodes: [
        A('eternal', 'Eternal Guard', '🔱', { mp: 26, cd: 15000, base: 14, per: 4, scale: { vit: 1, str: .5 }, desc: r => `Untouchable for ${2 + .5 * r} s; foes near you burn for ${dmgTxt('eternal', r)} every 0.3 s.` }),
        P('ironsoul', 'Iron Soul', { need: 0, stats: r => ({ def: 4 * r, hp: 20 * r }), desc: r => `+${4 * r} DEF and +${20 * r} max HP.` }),
        P('endless', 'Endless', { need: 3, stats: r => ({ killHeal: 2 * r, attr: { vit: 2 * r } }), desc: r => `Kills heal ${2 * r}% max HP; +${2 * r} VIT.` }),
        E('radiance', 'Radiance', { req: 'eternal', desc: r => `Eternal Guard also heals ${[30, 45, 60][r - 1] || 30}% of your max HP over its duration.` }),
        X('undying', 'Undying', { desc: () => 'A killing blow brings you back at full health instead. Once every 120 s.' }),
      ] },
      { id: 'dominion', name: 'Dominion', role: 'Souls & skills', nodes: [
        A('storm', 'Soul Storm', '🌠', { mp: 30, cd: 6000, base: 26, per: 7, scale: { int: 1, luk: .5, dex: .5 }, spell: true, desc: r => `${10 + 4 * treeRank('tempest')} soul bolts rain on foes around you, ${dmgTxt('storm', r)} each.` }),
        P('dominance', 'Dominance', { need: 0, stats: r => ({ spellPct: 8 * r }), desc: r => `+${8 * r}% skill damage.` }),
        P('soulfont', 'Soulfont', { need: 3, stats: r => ({ mp: 20 * r, manaCost: 3 * r }), desc: r => `+${20 * r} max MP; skills cost ${3 * r}% less mana.` }),
        E('tempest', 'Tempest', { req: 'storm', desc: r => `Soul Storm calls ${4 * r} more bolts.` }),
        X('ascendant', 'Ascendant', { desc: () => 'Soul skills cost half their mana and deal +40% damage.' }),
      ] },
    ],
  },
  bloodsovereign: {
    name: 'Bloodsovereign', icon: '🩸', col: '#ff3a4a', attrs: 'VIT · STR', keys: ['vit', 'str'], ascended: true,
    innate: { stats: { ls: 3, hp: 80, attr: { vit: 10, str: 5 } }, text: '+3% life steal, +80 max HP, +10 VIT, +5 STR' },
    aff: { fam: 'melee', stats: { dmgPct: 20, stagger: 20 }, text: 'Melee weapons: +20% damage, +20% stagger' },
    blurb: 'Fifty levels of blood spilled and drunk. Heals faster than anything can hurt it.',
    branches: [
      { id: 'sanguine', name: 'Sanguine', role: 'Blood attacks', nodes: [
        A('crimson', 'Crimson Tide', '🌊', { mp: 20, cd: 3000, base: 60, per: 16, scale: { str: 1, vit: 1 }, blood: true, desc: r => `Your weapon's strike, then a wave of blood rolls forward through every foe for ${dmgTxt('crimson', r)}; heals you 20% of the damage.` }),
        P('thirst', 'Thirst', { need: 0, stats: r => ({ ls: 2 * r }), desc: r => `+${2 * r}% life steal.` }),
        P('vigor', 'Vigor', { need: 3, stats: r => ({ attr: { vit: 3 * r } }), desc: r => `+${3 * r} VIT.` }),
        E('torrent', 'Torrent', { req: 'crimson', desc: r => `Crimson Tide leaves blood pools for 3 s that hurt foes for ${[15, 25, 35][r - 1] || 15}% of its damage every 0.5 s.` }),
        X('sovereign', 'Sovereign', { desc: () => 'Life steal is doubled, and you deal +1% damage for every 2% health you are missing (up to +50%).' }),
      ] },
      { id: 'immortal', name: 'Immortal', role: 'Survival', nodes: [
        A('transfuse', 'Transfusion', '💉', { mp: 16, cd: 12000, desc: r => `Heal ${25 + 5 * r}% of your max HP and deal +40% damage for 6 s.` }),
        P('flesh', 'Living Flesh', { need: 0, stats: r => ({ hp: 30 * r }), desc: r => `+${30 * r} max HP.` }),
        P('clot', 'Clot', { need: 3, stats: r => ({ def: 3 * r, poise: .05 * r }), desc: r => `+${3 * r} DEF and ${5 * r}% poise.` }),
        E('overflow', 'Overflow', { req: 'transfuse', desc: r => `Healing past full from Transfusion becomes a ward of up to ${[30, 45, 60][r - 1] || 30}% max HP.` }),
        X('deathless', 'Deathless', { desc: () => 'A killing blow leaves you at 1 HP and untouchable for 4 s. Once every 60 s.' }),
      ] },
      { id: 'thrall', name: 'Thrall', role: 'Blood servants', nodes: [
        A('thralls', 'Blood Thralls', '🦇', { mp: 28, cd: 14000, base: 16, per: 4, scale: { vit: 1, str: .5 }, blood: true, desc: r => `${3 + treeRank('brood')} blood bats serve you for 12 s, biting the nearest foe for ${dmgTxt('thralls', r)} and healing you 1% max HP per bite.` }),
        P('kinship', 'Kinship', { need: 0, stats: r => ({ dmgPct: 5 * r }), desc: r => `+${5 * r}% damage.` }),
        P('hemomancy', 'Hemomancy', { need: 3, stats: r => ({ attr: { vit: 2 * r, str: 2 * r } }), desc: r => `+${2 * r} VIT and STR.` }),
        E('brood', 'Brood', { req: 'thralls', desc: r => `${r} more blood bat${r > 1 ? 's' : ''}.` }),
        X('bloodlord', 'Blood Lord', { desc: () => 'Blood Thralls never leave while you have more than half your health, and your thralls\' bites bleed foes.' }),
      ] },
    ],
  },
  voidlord: {
    name: 'Voidlord', icon: '🌀', col: '#a06aff', attrs: 'INT · LUK', keys: ['int', 'luk'], ascended: true,
    innate: { stats: { spellPct: 25, mp: 60, manaCost: 10, attr: { int: 10, luk: 5 } }, text: '+25% skill damage, +60 max MP, −10% mana cost, +10 INT, +5 LUK' },
    aff: { fam: 'magic', stats: { dmgPct: 20, manaCost: 20, castSpeed: 20 }, text: 'Staff & wand: +20% damage, −20% mana cost, +20% cast speed' },
    blurb: 'Stayed unbound for fifty levels and heard the void answer. Folds space, stops time.',
    branches: [
      { id: 'rift', name: 'Rift', role: 'Black holes', nodes: [
        A('singularity', 'Singularity', '⚫', { mp: 30, cd: 7000, base: 80, per: 22, scale: { int: 1, luk: .5 }, spell: true, desc: r => `A black hole drags in every foe near it for 2 s, then collapses for ${dmgTxt('singularity', r)}.` }),
        P('abyss', 'Abyssal Mind', { need: 0, stats: r => ({ spellPct: 6 * r }), desc: r => `+${6 * r}% skill damage.` }),
        P('mind', 'Vast Mind', { need: 3, stats: r => ({ attr: { int: 3 * r } }), desc: r => `+${3 * r} INT.` }),
        E('collapse', 'Collapse', { req: 'singularity', desc: r => `Singularity's collapse is ${40 * r} px wider and deals +${20 * r}% damage.` }),
        X('eventhorizon', 'Event Horizon', { desc: () => 'Foes killed by your void skills tear open a small rift that hits everything near them.' }),
      ] },
      { id: 'time', name: 'Time', role: 'Control', nodes: [
        A('timestop', 'Time Stop', '⏳', { mp: 35, cd: 25000, desc: r => `Everything on screen freezes for ${(2.5 + .25 * r).toFixed(2).replace(/0$/, '')} s (bosses are slowed).` }),
        P('haste', 'Haste', { need: 0, stats: r => ({ speed: .04 * r, castSpeed: 4 * r }), desc: r => `+${4 * r}% move speed and cast speed.` }),
        P('insight', 'Insight', { need: 3, stats: r => ({ attr: { luk: 2 * r }, crit: 2 * r }), desc: r => `+${2 * r} LUK and +${2 * r}% critical chance.` }),
        E('rewind', 'Rewind', { req: 'timestop', desc: r => `Time Stop also restores ${[15, 25, 35][r - 1] || 15}% of your HP and MP.` }),
        X('chrono', 'Chronomancer', { stats: () => ({ castSpeed: 30, dashPct: 30 }), desc: () => 'Skills come back 30% faster and your dash recovers 30% faster.' }),
      ] },
      { id: 'annihilation', name: 'Annihilation', role: 'Beams', nodes: [
        A('beam', 'Annihilation', '💠', { mp: 32, cd: 5000, base: 14, per: 4, scale: { int: 1, luk: .5 }, spell: true, desc: r => `A beam of void tears forward 600 px for 1.2 s, hitting everything in it for ${dmgTxt('beam', r)} ten times.` }),
        P('entropy', 'Entropy', { need: 0, stats: r => ({ critDmg: 5 * r }), desc: r => `+${5 * r}% critical damage.` }),
        P('wellspring', 'Wellspring', { need: 3, stats: r => ({ mp: 25 * r }), desc: r => `+${25 * r} max MP.` }),
        E('prism', 'Prism', { req: 'beam', desc: r => `Annihilation splits into two more angled beams at ${[50, 75, 100][r - 1] || 50}% damage.` }),
        X('oblivion', 'Oblivion', { desc: () => 'Every 5th skill you cast deals triple damage.' }),
      ] },
    ],
  },
};
const ASCEND_LEVEL = ASCENDED_CLASS_UNLOCK_LEVEL;
const NODE = {};
// which weapon art each active uses (weaponarts.js)
const ART_MODE = { slam: 'area', prison: 'area', bastion: 'area', rend: 'strike', fan: 'strike', comet: 'strike', shade: 'strike', deadeye: 'strike', spirits: 'strike', reap: 'area', crimson: 'strike' };
for (const [cid, c] of Object.entries(CLASSES)) for (const b of c.branches) for (const n of b.nodes) NODE[n.id] = { ...n, cls: cid, branch: b.id };

const SP_PER_LEVEL = 1;

return {CLASSES,ASCEND_LEVEL,NODE,ART_MODE,SP_PER_LEVEL};
}
