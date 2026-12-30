export const RANK_AT = [1,3,6,10,15,25,40,60,85,120,160,220,300];
export const soulEvolution=rank=>rank>=13?'Eternal':rank>=12?'Transcendent':rank>=11?'Ascended':rank>=10?'Awakened':null;
export const SOUL_MAX_RANK=RANK_AT.length;
export const soulSkillBonus=rank=>10*Math.max(0,Math.min(10,rank)-1)+15*Math.max(0,Math.min(SOUL_MAX_RANK,rank)-10);
// Preserve the old approximate passive/summon/weapon power ceiling while extending progression.
export const soulPassivePower=rank=>rank>0?1+.5*(Math.min(SOUL_MAX_RANK,rank)-1):0;
export const soulWeaponMultiplier=rank=>1+.06*Math.max(0,Math.min(SOUL_MAX_RANK,rank)-1);
export const rankForCount = count => RANK_AT.filter(n=>count>=n).length;
