// Cosmetic-only network data; no stats, inventory identifiers or reward authority.
import {classBackOf} from './entities/classBack.js';
import {resolveLoadout,DEFAULT_LOADOUT,HAIR_STYLES} from './gear.js';
const slots=['weapon','head','chest','cloak','hands','feet'];
const color=(v,fallback=null)=>typeof v==='string'?(/^#[0-9a-f]{6}$/i.test(v)?v:/^#[0-9a-f]{3}$/i.test(v)?'#'+v.slice(1).split('').map(c=>c+c).join(''):fallback):fallback;
const num=(v,min,max,fallback=0)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(c=>color(c))?v.map(c=>color(c)):null;
const elements=new Set(['fire','ice','lightning','poison','holy','dark','blood']);
export function weaponVisual(w){
 if(!w)return null;
 const L=w.look;
 const out={blade:color(w.blade),glow:color(w.glow),trail:pair(w.trail)};
 if(typeof w.twin==='boolean')out.twin=w.twin;                // second pistol
 if(!L||typeof L!=='object')return out;
 const el=elements.has(L.el)&&pair(L.elCol)?L.el:null;
 const soul=color(L.soul);
 const soulId=soul&&typeof L.soulId==='string'&&/^[a-z0-9_]{1,48}$/.test(L.soulId)?L.soulId:null;
 out.look={style:Math.floor(num(L.style,0,2)),gem:color(L.gem,'#ffffff'),socketGem:color(L.socketGem,'#ffffff'),
  runes:Math.floor(num(L.runes,0,10)),runeCol:color(L.runeCol,'#ffffff'),tier:Math.floor(num(L.tier,0,8)),rarCol:color(L.rarCol,'#ffffff'),
  el,elCol:el?pair(L.elCol):null,soul:soulId?soul:null,soulId,elemPower:num(L.elemPower,0,100000),
  mix:el&&soulId&&L.mix?{element:num(L.mix.element,.55,1.2,1),soul:num(L.mix.soul,.55,1.2,1)}:null};
 return out;
}
export function appearanceKey(p){
 return JSON.stringify([p.body,p.skin,p.hairStyle,p.hairColor,p.eyes,...slots.map(k=>p[k]),p.evolution,classBackOf(p.cls),weaponVisual(p.weaponVisual)]);
}
export function resolvePeerKit(p){
 const d=DEFAULT_LOADOUT.look;
 const kit=resolveLoadout({look:{body:p.body==='female'?'female':'male',skin:color(p.skin,d.skin),hairStyle:HAIR_STYLES.some(h=>h.id===p.hairStyle)?p.hairStyle:d.hairStyle,hairColor:color(p.hairColor,d.hairColor),eyes:color(p.eyes,d.eyes)},gear:Object.fromEntries(slots.map(k=>[k,p[k]||DEFAULT_LOADOUT.gear[k]]))});
 const v=weaponVisual(p.weaponVisual),w=kit.gear.weapon;
 if(v){kit.gear={...kit.gear,weapon:{...w,blade:v.blade||w.blade,glow:v.glow||w.glow,trail:v.trail||w.trail,...(v.twin!==undefined?{twin:v.twin}:{}),...(v.look?{look:v.look}:{})}};}
 const col=({light:'#ffe6a0',dark:'#ce8cff',neutral:'#9ae6dd'})[p.evolution];
 if(col)kit.evolution={id:p.evolution,col};
 kit.cls=classBackOf(p.cls);
 return kit;
}
