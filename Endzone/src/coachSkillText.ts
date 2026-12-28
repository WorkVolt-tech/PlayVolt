import type {Tree,Skill} from '../shared/coachProgress';
export const TREE_LABELS:Record<Tree,[string,string]>={offense:['Offense','Attaque'],defense:['Defense','Défense'],finance:['Finance','Finances'],recruitment:['Recruitment','Recrutement'],development:['Development','Développement'],leadership:['Leadership','Leadership'],people:['People management','Gestion humaine']};
/** Per-rank effect lines for the People Management tree (Step 48); values match shared/coachDiscipline, morale and evolvingTraits. */
export const SKILL_EFFECTS:Partial<Record<Skill,[string,string]>>={
 'Authority':['Warnings and reprimands land better (+3 reception per rank).','Avertissements et réprimandes mieux reçus (+3 par rang).'],
 'Anger Management':['Calming a player removes 3 more frustration per rank; resistant reprimands flare up less.','Calmer un joueur retire 3 de frustration de plus par rang; les réprimandes mal reçues dégénèrent moins.'],
 'Mediator':['Benching and reinstating go down better (+3 per rank); reprimands cost less trust.','Mises au banc et retours mieux acceptés (+3 par rang); les réprimandes coûtent moins de confiance.'],
 'Mental Preparation':['Your whole team starts every match with +1 composure per rank.','Toute l’équipe commence chaque match avec +1 de sang-froid par rang.'],
 'Mentor':['Hotheads cool down faster between matches.','Les têtes brûlées se calment plus vite entre les matchs.'],
 // Step 119: growth of your computer players (values match database/coach-growth-skills-staging.sql).
 'Training Specialist':['Your computer players bank +5% growth XP per rank.','Vos joueurs IA accumulent +5 % d’XP de croissance par rang.'],
 'Rookie Developer':['Computer players aged 23 or younger: +15% growth XP per rank.','Joueurs IA de 23 ans ou moins : +15 % d’XP de croissance par rang.'],
 'Superstar Maker':['Computer players rated 80+: +10% growth XP per rank.','Joueurs IA notés 80 et plus : +10 % d’XP de croissance par rang.'],
 'Culture Architect':['Each loss costs 1 less morale per rank.','Chaque défaite coûte 1 point de moral de moins par rang.'],
};

/** Step 119: what an attribute does, shown under it. */
export const ATTRIBUTE_EFFECTS:Partial<Record<string,[string,string]>>={
 development:['Your computer players bank +0.4% growth XP per point above 50.','Vos joueurs IA accumulent +0,4 % d’XP de croissance par point au-dessus de 50.'],
};
