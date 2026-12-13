// Original common skill power and cooldown formulas, shared with solo.
import {soulSkillBonus} from './soulRankRules.js';
export const skillCastPower=(skill,rank,plan,stats)=>(skill.cls?1:1+soulSkillBonus(rank)/100)*plan.mult*(1+Math.min(.5,Math.max(0,stats.skillPct||0)/100));
export const skillCastCooldown=(skill,stats)=>Math.round(skill.cd/(1+(stats.castSpeed||0)/100));
