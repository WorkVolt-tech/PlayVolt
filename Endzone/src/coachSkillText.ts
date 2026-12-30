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
 // Step 140: the other skills that already work (values match shared/coachDiscipline, ai-scouting, season-draft, franchise-records).
 'Motivator':['Encouraging a player gives +2 more morale per rank.','Encourager un joueur donne +2 de moral de plus par rang.'],
 'Team Builder':['Encouraging or reinstating a player gives +1 more morale per rank.','Encourager ou ramener un joueur donne +1 de moral de plus par rang.'],
 'Discipline Master':['Warnings, reprimands and benchings land better (+3 per rank) and leave players more focused.','Avertissements, réprimandes et mises au banc mieux reçus (+3 par rang), et des joueurs plus concentrés.'],
 'Pressure Manager':['Calming a player removes 2 more frustration per rank and lands better.','Calmer un joueur retire 2 de frustration de plus par rang et passe mieux.'],
 'Locker Room Leader':['Every talk lands better (+2 per rank) and good talks build trust.','Chaque discussion passe mieux (+2 par rang) et les bonnes renforcent la confiance.'],
 'Salary Architect':['Salary cap +2% per rank (10 ranks).','Plafond salarial +2 % par rang (10 rangs).'],
 'Talent Spotter':['Better odds of rare prospects, like 8 points of Scouting per rank.','Plus de chances d’espoirs rares, comme 8 points de Dépistage par rang.'],
 'Potential Reader':['Shows how much a scouted player can still grow. One rank is enough to see it.','Montre combien un joueur dépisté peut encore progresser. Un rang suffit pour le voir.'],
 'Hidden Gem':['Some ordinary prospects turn out to have top growth; more ranks, more of them.','Certains espoirs ordinaires ont une croissance maximale; plus de rangs, plus souvent.'],
 'International Scout':['More prospects to choose from each week.','Plus d’espoirs au choix chaque semaine.'],
 'Draft Master':['Shows growth in the draft room. One rank is enough.','Montre la croissance dans la salle du repêchage. Un rang suffit.'],
 'Culture Architect':['Each loss costs 1 less morale per rank.','Chaque défaite coûte 1 point de moral de moins par rang.'],
};

/** Step 119: what an attribute does, shown under it. */
export const ATTRIBUTE_EFFECTS:Partial<Record<string,[string,string]>>={
 leadership:['Players take your talks, warnings and benchings better.','Les joueurs acceptent mieux vos discussions, avertissements et mises au banc.'],
 scouting:['Above 50: better odds of rare prospects.','Au-dessus de 50 : plus de chances d’espoirs rares.'],
 development:['Your computer players bank +0.4% growth XP per point above 50.','Vos joueurs IA accumulent +0,4 % d’XP de croissance par point au-dessus de 50.'],
};
/** Step 140: shown for every coach attribute, skill and specialty the game does not use yet. */
export const COACH_NOT_YET:[string,string]=['No effect in the game yet. Keep your points for something else.','Aucun effet dans le jeu pour l’instant. Gardez vos points pour autre chose.'];
export const SPECIALTY_TEXT:[string,string]=['A title only for now: none of the three specialties gives a bonus yet, and your choice is final. You lose nothing by waiting.','Un titre seulement pour l’instant : aucune des trois spécialités ne donne encore de bonus, et votre choix est définitif. Vous ne perdez rien à attendre.'];
