// Progress saving. The game only talks to a "store" with load() and save(data), so the on-device store below

// can later be swapped for an online one (e.g. Supabase tables prefixed soul_harvest_, keyed by the shared
// PlayVolt account) without touching game code. Guests keep the on-device save.
//
// Save format (version 1):
//   { v, level, xp, xpNext, gold, souls, soulInv: {id: n}, equip: [id|null, id|null], potions: {hp, mp},
//     owned: [gearId…], map, waystone, waystones: [id…], visited: [mapId…], flags: {bossFlag: true},
//     chests: [id…], broken: [id…], time }
import { LAB, labKey } from './lab.js';
export const SAVE_VERSION = 1;
const KEY=labKey('soulHarvest.save.v1');

export const localStore = {
  load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); return d&&d.v===SAVE_VERSION&&Boolean(d.lab)===LAB?d:null; } catch (e) { return null; }
  },
  save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch (e) { /* storage unavailable */ } },
};

let store = localStore;
let appearance=null;
export function characterLook(){return appearance||store.load()?.appearance||null;}
export function lockAppearance(look){const old=characterLook();if(!['male','female'].includes(look?.body))return false;if(old&&old.body!==look.body)return false;appearance={...look};return true;}

export function useStore(s) { store = s; appearance=null; }            // e.g. an online store once accounts are wired up
export const loadSave = () => store.load();
export const writeSave=d=>Boolean(d.lab)===LAB&&store.save({...d,...(appearance?{appearance}: {})});
export const clearSave = () => store.clear && store.clear();
