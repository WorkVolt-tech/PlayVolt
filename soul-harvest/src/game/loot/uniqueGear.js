// Fixed identity; level and affix rolls remain random.
export const UNIQUE_GEAR=Object.freeze(Object.fromEntries([
  {
    "id": "eternitys_edge",
    "name": "Eternity's Edge",
    "slot": "weapon",
    "template": "knight_sword",
    "guardian": "mirrorknight",
    "rarity": "mythic",
    "special": "echo_blade",
    "element": "holy",
    "accent": "#dffaff",
    "dark": "#456baf"
  },
  {
    "id": "deaths_embrace",
    "name": "Death's Embrace",
    "slot": "weapon",
    "template": "reaper_scythe",
    "guardian": "sovereign",
    "rarity": "mythic",
    "special": "devourers_hunger",
    "element": "dark",
    "accent": "#aa70e8",
    "dark": "#231337"
  },
  {
    "id": "worldbreaker",
    "name": "Worldbreaker",
    "slot": "weapon",
    "template": "iron_greatsword",
    "guardian": "sovereign",
    "rarity": "legendary",
    "special": "executioner",
    "element": "fire",
    "accent": "#ff704a",
    "dark": "#402530"
  },
  {
    "id": "serpents_judgment",
    "name": "Serpent's Judgment",
    "slot": "weapon",
    "template": "thorn_whip",
    "guardian": "frostwraith",
    "rarity": "legendary",
    "special": "frost_step",
    "element": "ice",
    "accent": "#8ce7e8",
    "dark": "#22445c"
  },
  {
    "id": "heavens_piercer",
    "name": "Heaven's Piercer",
    "slot": "weapon",
    "template": "hunter_bow",
    "guardian": "archivist",
    "rarity": "legendary",
    "special": "thunderstrike",
    "element": "holy",
    "accent": "#ffe4a1",
    "dark": "#5c3d8c"
  },
  {
    "id": "midnight_requiem",
    "name": "Midnight Requiem",
    "slot": "weapon",
    "template": "twin_daggers",
    "guardian": "mirrorknight",
    "rarity": "legendary",
    "special": "shadow_strike",
    "element": "dark",
    "accent": "#9784f2",
    "dark": "#201838"
  },
  {
    "id": "gods_last_bullet",
    "name": "God's Last Bullet",
    "slot": "weapon",
    "template": "old_revolver",
    "guardian": "clockwork",
    "rarity": "legendary",
    "special": "executioner",
    "element": "lightning",
    "accent": "#fff1ae",
    "dark": "#78512c"
  },
  {
    "id": "oblivions_roar",
    "name": "Oblivion's Roar",
    "slot": "weapon",
    "template": "rattler_mg",
    "guardian": "clockwork",
    "rarity": "mythic",
    "special": "echo_blade",
    "element": "lightning",
    "accent": "#faad43",
    "dark": "#40313a"
  },
  {
    "id": "fallen_king_soul",
    "name": "Soul of the Fallen King",
    "slot": "weapon",
    "template": "gnarled_staff",
    "guardian": "archivist",
    "rarity": "mythic",
    "special": "soul_resonance",
    "element": "dark",
    "accent": "#c8aaff",
    "dark": "#513469"
  },
  {
    "id": "frostweaver",
    "name": "Frostweaver",
    "slot": "weapon",
    "template": "ember_wand",
    "guardian": "frostwraith",
    "rarity": "mythic",
    "special": "soul_resonance",
    "element": "ice",
    "accent": "#c3f5ff",
    "dark": "#42658f"
  },
  {
    "id": "heart_sovereign",
    "name": "Heart of the Sovereign",
    "slot": "chest",
    "template": "crimson_plate",
    "guardian": "sovereign",
    "rarity": "mythic",
    "special": "immortal_resolve",
    "element": null,
    "accent": "#b27aff",
    "dark": "#221231"
  },
  {
    "id": "crown_eternity",
    "name": "Crown of Eternity",
    "slot": "head",
    "template": "halo_circlet",
    "guardian": "archivist",
    "rarity": "mythic",
    "special": "astral_recovery",
    "element": null,
    "accent": "#f5dc9e",
    "dark": "#544071"
  },
  {
    "id": "wings_abyss",
    "name": "Wings of the Abyss",
    "slot": "cloak",
    "template": "ghost_shroud",
    "guardian": "frostwraith",
    "rarity": "mythic",
    "special": "phantom_veil",
    "element": null,
    "accent": "#87c4ff",
    "dark": "#172645"
  },
  {
    "id": "hands_judgment",
    "name": "Hands of Judgment",
    "slot": "hands",
    "template": "gilded_gauntlets",
    "guardian": "clockwork",
    "rarity": "mythic",
    "special": "devourers_hunger",
    "element": null,
    "accent": "#f9a941",
    "dark": "#492b24"
  },
  {
    "id": "steps_phantom",
    "name": "Steps of the Phantom",
    "slot": "feet",
    "template": "swift_boots",
    "guardian": "mirrorknight",
    "rarity": "mythic",
    "special": "phantom_veil",
    "element": null,
    "accent": "#c4e9ff",
    "dark": "#444773"
  },
  {"id":"aegis_of_the_fallen","name":"Aegis of the Fallen","slot":"chest","template":"crimson_plate","guardian":"sovereign","special":"guardian","accent":"#ef9b5b","dark":"#512b35","rarity":"legendary","element":null},
  {"id":"crown_of_the_archivist","name":"Crown of the Archivist","slot":"head","template":"halo_circlet","guardian":"archivist","special":"second_wind","accent":"#f3d08a","dark":"#635032","rarity":"legendary","element":null},
  {"id":"winterveil_mantle","name":"Winterveil Mantle","slot":"cloak","template":"ghost_shroud","guardian":"frostwraith","special":"frost_step","accent":"#91d9ee","dark":"#26485f","rarity":"legendary","element":null},
  {"id":"clockwork_grasp","name":"Clockwork Grasp","slot":"hands","template":"gilded_gauntlets","guardian":"clockwork","special":"guardian","accent":"#f5a54c","dark":"#543c30","rarity":"legendary","element":null},
  {"id":"mirrorwalk_boots","name":"Mirrorwalk Boots","slot":"feet","template":"swift_boots","guardian":"mirrorknight","special":"fleet_foot","accent":"#c9b8ff","dark":"#423660","rarity":"legendary","element":null}
].map(d=>[d.id,Object.freeze(d)])));
export const uniqueGear=id=>Object.hasOwn(UNIQUE_GEAR,id||'')?UNIQUE_GEAR[id]:null;
export const UNIQUE_DROP_SHARE=.30;
export function selectGuardianUnique(guardian,rarity,random=Math.random){
 const pool=Object.values(UNIQUE_GEAR).filter(d=>d.guardian===guardian&&d.rarity===rarity);
 if(!pool.length||random()>=UNIQUE_DROP_SHARE)return null;
 return pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
}
export function registerUniqueGear(items){
 for(const d of Object.values(UNIQUE_GEAR)){
  const base=items[d.slot].find(i=>i.id===d.template);
  if(!base)throw new Error('Missing named gear template '+d.template);
  const art=d.slot==='weapon'?{blade:d.accent,guard:d.dark,glow:d.accent,trail:[d.accent,'#ffffff']}:
   d.slot==='chest'?{body:d.dark,light:d.accent,trim:d.accent,pauldron:d.dark}:
   {color:d.dark,trim:d.accent,lining:d.accent,...(d.slot==='hands'?{color:d.accent}:{}),...(d.slot==='feet'?{pants:d.dark}:{}),...(d.slot==='cloak'?{alpha:1}: {})};
  items[d.slot].push({...base,...art,id:d.id,name:d.name,stats:{...base.stats}});
 }
}
