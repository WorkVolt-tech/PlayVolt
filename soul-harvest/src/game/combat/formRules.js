// Original class soul-form selection, cast state, scaling and after-effects.
import {BASE_ATTR} from './attributeRules.js';
export const FORMS = {
  heavy: { name: 'Heavy', col: '#ff5a3a', dark: '#5a1a10', scale: ['str', 'vit'] },
  swift: { name: 'Swift', col: '#b090ff', dark: '#2a1a4a', scale: ['dex', 'luk'] },
  spectral: { name: 'Spectral', col: '#6ae8ff', dark: '#0a3a4a', scale: ['int', 'luk'] },
};
const BY_CLASS = { gravewarden: 'heavy', duskrunner: 'swift', soulweaver: 'spectral', bloodsovereign: 'heavy', voidlord: 'spectral', soulreaver: 'reaver' };   // Soulreaver: all three, in turn

const REAVER=['heavy','swift','spectral'];
export const formInfo = cls => { const f = BY_CLASS[cls]; return f === 'reaver' ? { id: 'reaver', name: 'Reaver', col: '#e8d0ff' } : f ? { id: f, ...FORMS[f] } : null; };
export function createFormRules({classId=()=>null,totalAttr=()=>BASE_ATTR,fighter=()=>({}),quake=()=>{},shards=()=>{},echoRing=()=>{},later=()=>{},text=()=>{},ghost=()=>{}}={}){
let reaverForm=0;
const formOf = () => { const f = (BY_CLASS[classId()]) || null; return f === 'reaver' ? REAVER[reaverForm % 3] : f; };
const pts = k => Math.max(0, totalAttr(k) - BASE_ATTR);

// soul power for soul skills: the class's own attributes replace INT (3 per primary point, 1.5 per secondary)
function formSpellPow(level, spell, spellPct) {
  const f = formOf(); if (!f) return null;
  const [p, q] = FORMS[f].scale;
  return Math.round((level * 5 + spell + pts(p) * 3 + pts(q) * 1.5) * (1 + spellPct / 100));
}

// ── cast context: set while a soul skill is being cast (and inside timers it schedules) ──
const cast = { form: null, missiles: 0 };
function beginCast(isSoul) { if (isSoul && BY_CLASS[classId()] === 'reaver') reaverForm++; cast.form = isSoul ? formOf() : null; cast.missiles = 0; cast.n = 0; return cast.form; }
// Echoes retain the initiating form without advancing the Reaver cycle.
function beginEcho(form) { cast.form = form; cast.missiles = 0; cast.n = 0; return form; }
function endCast() { const f = cast.form, m = cast.missiles; cast.form = null; return { form: f, missiles: m }; }


// skills that are not projectiles get the class's after-effect when cast
function afterCast(form, power, redo) {
  if (!form) return;
  if (form === 'heavy') { quake(fighter().x, fighter().y, power * .45, 130); text(fighter().x, fighter().y - 70, 'GRAVE QUAKE', FORMS.heavy.col); }
  else if (form === 'swift') { swift.crits = 2; swift.haste = 1500; text(fighter().x, fighter().y - 70, 'AFTERIMAGE', FORMS.swift.col); for (let i = 0; i < 4; i++) ghost({ x: fighter().x - fighter().dir * i * 10, y: fighter().y, dir: fighter().dir, life: 12 }); }
  else if (form === 'spectral' && redo) later(700, () => { /* the echo: the same skill again at 35% */ echo.on = true; try { redo(); } finally { echo.on = false; } text(fighter().x, fighter().y - 70, 'ECHO', FORMS.spectral.col); });
}
const swift = { crits: 0, haste: 0 };
const echo = { on: false };
const formCrit = () => { if (swift.crits > 0) { swift.crits--; return true; } return false; };
const formHaste = () => (swift.haste > 0 ? .2 : 0);
function updateForms(dt) { if (swift.haste > 0) swift.haste -= dt; }

// ── soul-infused weapons: reshape the payload by class ──
function formPayload(run,x,y,e,D,f=formOf(),bonus=true) {
  if (!f) return run(x, y, e, D);
  if (f === 'heavy') { run(x, y, e, D * 1.25); if(bonus)quake(x,y,D*.3,55); return; }
  if (f === 'swift') { run(x, y, e, D * .65); if(bonus)shards(x,y,D*.4,2,e); return; }
  run(x,y,e,D*.7);if(bonus)later(450,()=>echoRing(x,y,D*.5,60));
}


return {formOf,formSpellPow,cast,beginCast,beginEcho,endCast,afterCast,swift,echo,formCrit,formHaste,updateForms,formPayload};
}
