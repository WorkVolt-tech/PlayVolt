// Step 106: display helpers for the weekly scouting list (kept pure for tests).
export type Rarity='common'|'rare'|'epic'|'legendary';
export type Prospect={id:string;position:string;name:string;skinTone:string;age:number;rating:number;rarity:Rarity;stats:{speed:number;acceleration:number;strength:number;skill:number};growth:'C'|'B'|'A'|'S'|null;askingCents:number;signed:boolean;signedSlot:number|null};
export type ScoutingProfile={scouting:number;level:number;talentSpotter:number;potentialReader:number;hiddenGem:number;internationalScout:number;department:number;academy:number;count:number;seesGrowth:boolean;legendaryUnlocked:boolean;odds:{rare:number;epic:number;legendary:number};ageRange:[number,number]};
export type ScoutingReport={week:string;nextWeek:string;profile:ScoutingProfile;prospects:Prospect[]};
export const rarityCopy:Record<'en'|'fr',Record<Rarity,string>>={en:{common:'Common',rare:'Rare',epic:'Epic',legendary:'Legendary'},fr:{common:'Commun',rare:'Rare',epic:'Épique',legendary:'Légendaire'}};
export const rarityColor:Record<Rarity,string>={common:'#b8c4d6',rare:'#59b7ff',epic:'#c88bff',legendary:'#ffc64d'};
export function growthLine(lang:'en'|'fr',g:Prospect['growth']){
 const fr=lang==='fr';
 if(g===null)return fr?'Croissance : ? (Lecteur de potentiel ou département de dépistage niveau 10)':'Growth: ? (Potential Reader or Scouting Department level 10)';
 const label={S:fr?'exceptionnelle':'exceptional',A:fr?'rapide':'fast',B:fr?'bonne':'good',C:fr?'normale':'normal'}[g];
 return (fr?'Croissance : ':'Growth: ')+g+' · '+label;
}
export function statsLine(lang:'en'|'fr',s:Prospect['stats']){
 const fr=lang==='fr';
 return (fr?'Vitesse ':'Speed ')+s.speed+' · '+(fr?'Accélération ':'Acceleration ')+s.acceleration+' · '+(fr?'Force ':'Strength ')+s.strength+' · '+(fr?'Habileté ':'Skill ')+s.skill;
}
/** One line per thing that shapes the list, so the coach sees what to improve. */
export function oddsLines(lang:'en'|'fr',p:ScoutingProfile){
 const fr=lang==='fr',pct=(n:number)=>(Math.round(n*10)/10).toLocaleString(fr?'fr-CA':'en-CA')+' %';
 return [
  (fr?'Chances : Rare ':'Odds: Rare ')+pct(p.odds.rare)+' · '+(fr?'Épique ':'Epic ')+pct(p.odds.epic)+' · '+(fr?'Légendaire ':'Legendary ')+(p.legendaryUnlocked?pct(p.odds.legendary):(fr?'niveau d’entraîneur 20 requis':'coach level 20 required')),
  (fr?'Dépistage ':'Scouting ')+p.scouting+' · '+(fr?'Dénicheur de talents ':'Talent Spotter ')+p.talentSpotter+'/3 · '+(fr?'Département de dépistage niv. ':'Scouting Department lv ')+p.department,
  (fr?'Joueurs par semaine : ':'Players per week: ')+p.count+' · '+(fr?'Âge ':'Age ')+p.ageRange[0]+'–'+p.ageRange[1]+(p.hiddenGem?' · '+(fr?'Perle cachée ':'Hidden Gem ')+p.hiddenGem+'/3':'')
 ];
}
