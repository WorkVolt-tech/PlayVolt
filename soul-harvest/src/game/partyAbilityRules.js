// Client-supplied visual state only. Closed renderer dispatch, bounded payload,
// no callbacks, target references, inventory or gameplay state.
export const SOUL_VISUALS=new Set('fusion_eclipse1 fusion_tempest1 fusion_storm1 bat1 bone1 ghost1 blood1 blood2 blood3 shadow1 shadow2 shadow3 lightning1 ice1 skull1 drain1 drain2 fire1 fire2 venom1 venom2 thorn1 gear1 holy1 void1 creature_ring creature_line creature_spike creature_guardCog creature_wisp1 creature_ghoul1 creature_rot1 creature_rot2 creature_miasma1 creature_spark1 creature_gyro1 creature_rimespear1 creature_glacier1 creature_avalanche1 creature_seraph1 creature_abyssal1 creature_voidbat1 creature_echo_retainer1 creature_aura_bramble creature_aura_plague creature_aura_hex creature_aura_brass creature_aura_tesla creature_aura_tinker creature_aura_rimeshroud creature_aura_aegis creature_aura_caller creature_fly'.split(' '));
export const CLASS_VISUALS=new Set('class_afterimage class_firestorm class_storm class_reap class_crimson class_pool class_beam class_timestop class_singularity class_form_quake class_form_echo class_ascended_ring class_reload_mag'.split(' '));
export const WEAPON_VISUALS=new Set('weapon_slash weapon_carrier weapon_impact weapon_ring weapon_lightning weapon_bat weapon_bone weapon_skull weapon_holy weapon_glyph weapon_glyph_fly weapon_gyro weapon_glyph_pulse weapon_element_arc'.split(' '));
const LEGENDARY=new Set('grave rot storm rime sun void ash blood thorn'.split(' ').map(s=>'legendary_soul_'+s));
const BUFFS=new Set(['ward','deadeye','spirits','eternal','thralls']);
const TYPES=new Set('sword greatsword scythe daggers spear axe gauntlets whip bow crossbow glock revolver machinegun rifle bazooka staff wand'.split(' '));
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const bounded=(v,a,b)=>Math.max(a,Math.min(b,v));
function clean(v,key='',depth=0,budget={left:320}){
 if(--budget.left<0||depth>6)return null;
 if(v===null||typeof v==='boolean')return v;
 if(typeof v==='number'){if(!Number.isFinite(v))return null;if(key==='visualId')return Number.isSafeInteger(v)&&v>0?v:null;if(key==='scale')return bounded(v,0,4);if(key==='flat')return bounded(v,0,2);if(['n','count','tier','index'].includes(key))return Math.round(bounded(v,0,key==='tier'?3:16));if(['R','r','radius','length','h','height','w'].includes(key))return bounded(v,0,1000);return Math.round(bounded(v,-100000,100000)*100)/100;}
 if(typeof v==='string')return v.length<=64?v:null;
 if(Array.isArray(v))return v.slice(0,32).map(n=>clean(n,'',depth+1,budget));
 if(!plain(v))return null;
 return Object.fromEntries(Object.entries(v).slice(0,32).filter(([k])=>/^[A-Za-z0-9_]{1,32}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)).map(([k,n])=>[k,clean(n,k,depth+1,budget)]));
}
const length=o=>JSON.stringify(o).length;
export function sanitizeAbilityFX(raw,maxChars=3600){
 if(!plain(raw))return {};
 const result={};let used=2,count=0;
 const push=(key,o)=>{const row=clean(o);if(!row||length(row)>2000||used+length(row)+32>maxChars||count>=18)return; (result[key]??=[]).push(row);used+=length(row)+32;count++;};
 for(const [key,cap,ok] of [
  ['shots',10,o=>['arrow','bolt','bullet','rocket','orb','spark'].includes(o.kind)&&Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.vx)&&Number.isFinite(o.vy)&&Number.isFinite(o.r)&&o.r>0&&Array.isArray(o.trail)],
  ['classBuffs',5,o=>BUFFS.has(o.key)&&Number.isFinite(o.t)],
  ['summons',6,o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.h)&&o.h>0&&['spirit','rise','body','dissolve'].includes(o.phase)&&Array.isArray(o.trail)],
  ['legendary',3,o=>LEGENDARY.has(o.id)&&plain(o.state)],
  ['specialClass',5,o=>CLASS_VISUALS.has(o.visualKind)&&plain(o.data)],
  ['weaponEffects',6,o=>WEAPON_VISUALS.has(o.visualKind)&&plain(o.data)],
  ['soulEffects',8,o=>SOUL_VISUALS.has(o.visualKind)&&plain(o.data)],
  ['masteryWaves',4,o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.height)],
  ['rangedFields',4,o=>o.visualKind==='mastery_field'&&plain(o.data)]
 ])for(const o of Array.isArray(raw[key])?raw[key].slice(0,cap):[])if(plain(o)&&ok(o))push(key,o);
 const charge=raw.masteryCharge;
 if(plain(charge)&&TYPES.has(charge.type)&&Number.isFinite(charge.level)&&Number.isFinite(charge.hold)&&used+350<maxChars){const c=clean(charge);if(c&&length(c)<350)result.masteryCharge=c;}
 return result;
}
// Reserve the existing RPC (12 KiB JSONB) and WebSocket (14,000 chars)
// ceilings. Favor movement, weapon appearance and attack events over extras.
export function boundPartyPose(p,maxChars=8500){
 const size=()=>JSON.stringify(p).length;
 for(const key of ['abilityFX','fx','arts','fxEvents','visualEvents']){if(size()<=maxChars)break;
  if(key==='abilityFX'){p.abilityFX=sanitizeAbilityFX(p.abilityFX,Math.max(0,Math.min(3600,maxChars-(size()-JSON.stringify(p.abilityFX||{}).length))));continue;}
  while(size()>maxChars&&Array.isArray(p[key])&&p[key].length){if(key==='visualEvents'){const i=p[key].findIndex(e=>e[1]==='particle');if(i<0)break;p[key].splice(i,1);}else p[key].shift();}
 }
 return p;
}
