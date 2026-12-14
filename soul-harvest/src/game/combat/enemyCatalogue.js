// Original enemy data shared by browser story and server provisioning.
// Behaviour and rendering are attached separately; never accept client stats.
import {SOUL,SOULS} from './souls.js';
export const BASE_ENEMY_STATS={
 skeleton: {hp: 65, speed: 1.3, xp: 8, w: 20, h: 62, soul: SOULS[1], rest: 900,blade: { px: 0, py: -12, arm: 11, len: 24, rest: .9, raise: -2.3, follow: 1.35 },},
 bat: {hp: 38, speed: 2.2, xp: 6, w: 26, h: 22, soul: SOULS[0], flying: true, rest: 800,},
 ghost: {hp: 50, speed: 1.1, xp: 10, w: 22, h: 32, soul: SOULS[2], soul2: SOULS[4], flying: true, rest: 1100,},
 blood_knight: {hp: 130, speed: .9, xp: 18, w: 26, h: 56, soul: SOULS[3], armor: true, frontGuard: true, rest: 1100,blade: { px: 6, py: -12, arm: 10, len: 34, rest: 1.2, raise: -2.5, follow: 1.5 },},
 necromancer: {hp: 85, speed: .9, xp: 14, w: 22, h: 54, soul: SOULS[7], soul2: SOULS[8], rest: 1300, ranged: true,},
 gargoyle: {hp: 105, speed: 1.6, xp: 15, w: 28, h: 34, soul: SOULS[9], flying: true, rest: 1000,},
};
const LABELS={ skeleton: 'Skeleton', bat: 'Bat', ghost: 'Ghost', blood_knight: 'Blood Knight', necromancer: 'Necromancer', gargoyle: 'Gargoyle' };
for(const [id,t] of Object.entries(BASE_ENEMY_STATS)){t.label=LABELS[id]||id;t.hurtId=id;}
export const WARDEN_STATS={hp: 900, speed: 1.2, xp: 80, w: 44, h: 60, isBoss: true, soul: SOULS[8], armor: true, rest: 900,blade: { px: 14, py: -14, arm: 14, len: 56, r0: 12, hook: 30, rest: 1.45, raise: -2.6, follow: 1.6 },label:'Crimson Warden',hurtId:'warden'};
export const BOSS_STATS={
 roadwarden: {hp: 560, xp: 60, w: 34, h: 54, speed: .9, isBoss: true, armor: true, rest: 1000, soul: SOULS[3], label: 'Road Warden',blade: { px: 8, py: -16, arm: 12, len: 44, r0: 26, rest: 1.25, raise: -2.6, follow: 1.55 },},
 hollowstag: {hp: 650, xp: 70, w: 74, h: 58, speed: 1.1, isBoss: true, armor: true, rest: 900, soul: SOULS[2], label: 'Hollow Stag',},
 gravekeeper: {hp: 800, xp: 80, w: 32, h: 52, speed: .8, isBoss: true, armor: true, rest: 900, soul: SOULS[1], label: 'Grave Keeper',blade: { px: 8, py: -8, arm: 10, len: 42, r0: 8, rest: 1.1, raise: -2.5, follow: 1.45 },},
 toadking: {hp: 900, xp: 85, w: 70, h: 50, speed: .5, isBoss: true, armor: true, rest: 900, soul: SOULS[7], label: 'Toad King',},
 turret: {hp: 60, xp: 4, w: 24, h: 26, speed: 0, armor: true, rest: 2200, label: 'Turret', soul: SOULS[5],},
 artificer: {hp: 1000, xp: 95, w: 32, h: 50, speed: 1, isBoss: true, armor: true, rest: 850, soul: SOULS[5], label: 'Artificer',blade: { px: 8, py: -10, arm: 10, len: 36, r0: 20, rest: 1.2, raise: -2.6, follow: 1.5 },},
 rimetroll: {hp: 1100, xp: 105, w: 52, h: 70, speed: .8, isBoss: true, armor: true, rest: 950, soul: SOULS[6], label: 'Rime Troll',},
 mirrorknight: {hp: 1300, xp: 120, w: 32, h: 56, speed: 1.2, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'Mirror Knight',blade: { px: 8, py: -10, arm: 11, len: 40, rest: 1.2, raise: -2.4, follow: 1.5 },},
 thornwing: {hp: 900, xp: 90, w: 64, h: 40, flying: true, isBoss: true, armor: true, rest: 900, soul: SOULS[0], label: 'Thornwing',},
 colossus: {hp: 1100, xp: 100, w: 70, h: 110, speed: .55, isBoss: true, armor: true, rest: 1000, soul: SOULS[1], label: 'Bone Colossus',},
 bogmother: {hp: 1300, xp: 110, w: 60, h: 76, speed: .6, isBoss: true, armor: true, rest: 900, soul: SOULS[7], label: 'The Bog Mother',},
 clockwork: {hp: 1500, xp: 120, w: 46, h: 72, speed: 1, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'Clockwork Knight',blade: { px: 12, py: -8, arm: 12, len: 58, rest: .25, raise: -.35, follow: .45 },},
 frostwraith: {hp: 1700, xp: 130, w: 46, h: 84, flying: true, isBoss: true, armor: true, rest: 850, soul: SOULS[6], label: 'Frost Wraith',},
 seraph: {hp: 2400, xp: 150, w: 50, h: 76, flying: true, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'The Seraph',},
 devourer: {hp: 3600, xp: 250, w: 110, h: 100, flying: true, isBoss: true, armor: true, rest: 750, soul: SOULS[8], label: 'Soul Devourer',},
};
BOSS_STATS.archivist={...BOSS_STATS.gravekeeper,label:'The Nameless Archivist'};
BOSS_STATS.sovereign={...BOSS_STATS.devourer,label:'The Hollow Sovereign'};
for(const [id,t] of Object.entries(BOSS_STATS))t.hurtId=id;
// The same regional variant declarations are applied to either the full browser
// definitions or the headless stats, including soul references and palettes.
export function applyEnemyVariants(ET){
 const V=(id,base,label,o)=>{ET[id]={...ET[base],base,label,...o,hp:Math.round(ET[base].hp*(o.hpMul||1)),speed:ET[base].speed*(o.spdMul||1),soul:SOUL[o.souls[0]],soul2:o.souls[1]?SOUL[o.souls[1]]:undefined,hurtId:id};};
V('bramble_husk', 'skeleton', 'Bramble Husk', { souls: ['bramble', 'thorn'], elem: 'thorn', hpMul: 1.15, pal: { bone: '#8a7a42', eye: '#9aff5a', blade: '#5a8a3a' } });
V('forest_wisp', 'ghost', 'Forest Wisp', { souls: ['wisp', 'thorn'], elem: 'thorn', pal: { g0: 'rgba(170,255,160,.9)', g1: 'rgba(50,150,50,0)', eye: '#0a2a0a' } });
V('briar_bat', 'bat', 'Briar Bat', { souls: ['briar', 'thorn'], elem: 'thorn', pal: { wing: '#2a4a1a', body: '#1a3010', eye: '#b8ff5a' } });
V('crypt_ghoul', 'skeleton', 'Crypt Ghoul', { souls: ['ghoul', 'drain'], spdMul: 1.3, hpMul: 1.1, pal: { bone: '#9aa08a', eye: '#d8ff6a', blade: '#6a6a5a' } });
V('rot_walker', 'skeleton', 'Rot Walker', { souls: ['rot', 'venom'], elem: 'venom', hpMul: 1.2, spdMul: .9, pal: { bone: '#7a8a52', eye: '#aaff44', blade: '#5a7a2a' } });
V('plague_bat', 'bat', 'Plague Bat', { souls: ['plague', 'venom'], elem: 'venom', pal: { wing: '#2a4a14', body: '#1a300a', eye: '#ccff33' } });
V('bog_witch', 'necromancer', 'Bog Witch', { souls: ['hex', 'venom'], elem: 'venom', minion: 'rot_walker', pal: { robe: '#1a2a10', robe2: '#2a3a1a', eye: '#ccff66', staff: '#4a6a2a', orb: '#88ff33', orb2: '#c8ff7a' } });
V('bog_wisp', 'ghost', 'Bog Wisp', { souls: ['miasma', 'venom'], elem: 'venom', pal: { g0: 'rgba(190,255,120,.85)', g1: 'rgba(60,120,20,0)', eye: '#1a2a00' } });
V('brass_sentinel', 'blood_knight', 'Brass Sentinel', { souls: ['brass', 'gear'], elem: 'gear', hpMul: 1.2, pal: { leg: '#3a2810', armor: '#5a3a14', armor2: '#8a5a20', helm: '#4a3010', helm2: '#6a4818', visor: '#ffcc33', shield: '#7a5a20', trim: '#ffcc66', blade: '#d8b060', bladeGlow: '#ffaa33' } });
V('tesla_drone', 'gargoyle', 'Tesla Drone', { souls: ['tesla', 'lightning'], elem: 'lightning', pal: { body: '#6a4a2a', wing: '#4a3a20', head: '#8a6a3a', eye: '#66ccff', wave: '#88ddff' } });
V('spark_wisp', 'ghost', 'Spark Wisp', { souls: ['spark', 'lightning'], elem: 'lightning', pal: { g0: 'rgba(255,240,140,.9)', g1: 'rgba(200,160,40,0)', eye: '#442200' } });
V('tinker_bones', 'skeleton', 'Tinker Bones', { souls: ['tinker', 'gear'], elem: 'gear', pal: { bone: '#c8b088', eye: '#ffcc33', blade: '#d8b060' } });
V('brass_bat', 'bat', 'Brass Bat', { souls: ['gyro', 'gear'], elem: 'gear', pal: { wing: '#6a4a20', body: '#4a3010', eye: '#ffd27a' } });
V('frost_skeleton', 'skeleton', 'Frost Skeleton', { souls: ['rimespear', 'ice'], elem: 'ice', hpMul: 1.15, pal: { bone: '#cfe8ff', eye: '#66ccff', blade: '#9fe0ff' } });
V('frost_bat', 'bat', 'Frost Bat', { souls: ['frostwing', 'ice'], elem: 'ice', pal: { wing: '#2a4a6a', body: '#1a3050', eye: '#9fe0ff' } });
V('rime_wraith', 'ghost', 'Rime Wraith', { souls: ['rimeshroud', 'ice'], elem: 'ice', hpMul: 1.2, pal: { g0: 'rgba(225,245,255,.95)', g1: 'rgba(120,200,255,0)', eye: '#003355' } });
V('frostbound_knight', 'blood_knight', 'Frostbound Knight', { souls: ['glacier', 'ice'], elem: 'ice', pal: { leg: '#14202e', armor: '#1a2a3a', armor2: '#2a4a6a', helm: '#142230', helm2: '#22384e', visor: '#9fe0ff', shield: '#2a4a6a', trim: '#9fe0ff', blade: '#cfefff', bladeGlow: '#66ccff' } });
V('frost_gargoyle', 'gargoyle', 'Frost Gargoyle', { souls: ['avalanche', 'ice'], elem: 'ice', pal: { body: '#3a4a5a', wing: '#2a3a4a', head: '#5a6a7a', eye: '#9fe0ff', wave: '#bfeaff' } });
V('radiant_sentinel', 'blood_knight', 'Radiant Sentinel', { souls: ['aegis', 'holy'], elem: 'holy', hpMul: 1.25, pal: { leg: '#8a826a', armor: '#c8c0a8', armor2: '#e8e0c8', helm: '#b8b098', helm2: '#d8d0b8', visor: '#ffe08a', shield: '#e8d8a0', trim: '#ffd27a', blade: '#fff4d0', bladeGlow: '#ffe08a' } });
V('seraph_wisp', 'ghost', 'Seraph Wisp', { souls: ['seraph', 'holy'], elem: 'holy', pal: { g0: 'rgba(255,245,200,.95)', g1: 'rgba(255,210,120,0)', eye: '#5a4000' } });
V('marble_gargoyle', 'gargoyle', 'Marble Gargoyle', { souls: ['statue', 'holy'], elem: 'holy', hpMul: 1.2, pal: { body: '#c8c4bc', wing: '#a8a49c', head: '#e0dcd4', eye: '#ffe08a', wave: '#fff0b0' } });
V('void_wraith', 'ghost', 'Void Wraith', { souls: ['voidphase', 'void'], elem: 'void', hpMul: 1.3, pal: { g0: 'rgba(170,90,255,.9)', g1: 'rgba(40,0,80,0)', eye: '#ff44ff' } });
V('abyssal_knight', 'blood_knight', 'Abyssal Knight', { souls: ['abyssal', 'void'], elem: 'void', hpMul: 1.3, pal: { leg: '#0a0410', armor: '#120818', armor2: '#24102e', helm: '#0e0614', helm2: '#1a0a24', visor: '#cc44ff', shield: '#24102e', trim: '#8a2aff', blade: '#aa55ff', bladeGlow: '#8a2aff' } });
V('void_bat', 'bat', 'Void Bat', { souls: ['voidbat', 'void'], elem: 'void', pal: { wing: '#1a0a2a', body: '#0e0418', eye: '#cc44ff' } });
V('abyss_caller', 'necromancer', 'Abyss Caller', { souls: ['caller', 'void'], elem: 'void', minion: 'void_husk', pal: { robe: '#0a0410', robe2: '#1a0a24', eye: '#ff66ff', staff: '#4a1a6a', orb: '#8a2aff', orb2: '#d0a0ff' } });
V('void_husk', 'skeleton', 'Void Husk', { souls: ['husk', 'void'], elem: 'void', hpMul: 1.2, pal: { bone: '#5a4a6a', eye: '#ff44ff', blade: '#8a2aff' } });
V('echo_knight','blood_knight','Hollow Retainer',{souls:['echo_retainer','void'],elem:'void',hpMul:1.65,spdMul:1.15});
V('echo_wisp','ghost','Memory Shade',{souls:['echo_memory','ghost'],elem:'void',hpMul:1.5,spdMul:1.3});
V('echo_scribe','necromancer','Ash Scribe',{souls:['echo_scribe','skull'],elem:'void',hpMul:1.5,minion:'void_husk'});
 return ET;
}
export const STORY_ENEMY_STATS=Object.freeze({...applyEnemyVariants({...BASE_ENEMY_STATS}),...BOSS_STATS,warden:WARDEN_STATS});

export const BOSS_SOULS = {
  archivist:['skull','void'],sovereign:['void','holy'],
  roadwarden: ['blood', 'bone'], warden: ['blood', 'drain'], thornwing: ['thorn', 'bat'], hollowstag: ['thorn', 'ghost'], colossus: ['bone', 'skull'], gravekeeper: ['skull', 'drain'],
  bogmother: ['venom', 'drain'], toadking: ['venom'], clockwork: ['gear', 'lightning'], artificer: ['gear', 'fire'], frostwraith: ['ice', 'ghost'], rimetroll: ['ice', 'bone'],
  seraph: ['holy', 'lightning'], mirrorknight: ['holy', 'shadow'], devourer: ['void', 'drain'],
};
