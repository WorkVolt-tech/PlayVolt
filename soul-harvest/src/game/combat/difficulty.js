// Story challenge uses region and character level, never unspent AP/SP or rarity.
// Early regions stay easy. Later regions have a stronger fixed floor plus
// bounded over-level pressure so grinding still makes the hero stronger.
export function encounterBalance(regionLevel,playerLevel,baseDamage=1){
  const lv=Math.max(1,Number(regionLevel)||1),pl=Math.max(1,Number(playerLevel)||1);
  const progress=Math.max(0,lv-3),late=Math.min(1,Math.max(0,(lv-5)/12));
  const excess=Math.min(20,Math.max(0,pl-lv-5))*late;
  return {
    enemyHp:(1+progress*.065)*(1+excess*.025),
    bossHp:(1+progress*.085)*(1+excess*.035),
    damage:baseDamage*(1+progress*.085)*(1+excess*.025)
  };
}

// Journey scaling is bounded and anchored to endgame strength, not early story levels.
export function journeyBalance(journey){const n=Math.max(0,Math.min(7,Math.floor(Number(journey)||0)));return {hp:n?3.2+1.15*n:1,bossHp:n?3.5+1.3*n:1,damage:n?1.5+.28*n:1,xp:n?1+.25*n:1};}
