/** Step 140 (owner: "it is not clear, even the specialty... if picks are final, shouldn't it be clear what we're picking
 * here?"). What each attribute, skill, evolution path and trait of a created player does IN THE GAME TODAY, and what does
 * nothing yet (`off`). Every line was read from the engine (shared/simulation.ts, specialTeams.ts, careerScrimmage.ts,
 * athleteHealth.ts) and server/registeredCareerRoster.ts: change it together with them. */
import type {Position} from '../shared/athleteProgress';
import {SPECIALIZATION_BOOSTS,type AthleteSkill} from '../shared/athleteSkills';
import type {Trait} from '../shared/athleteTraining';
export type PickText={text:[string,string];off?:true};
const on=(en:string,fr:string):PickText=>({text:[en,fr]}),off=(en:string,fr:string):PickText=>({text:[en,fr],off:true});
export const NOT_YET:[string,string]=['No effect in matches yet. Keep your points for something else.','Aucun effet en match pour l’instant. Gardez vos points pour autre chose.'];
const none=()=>off(...NOT_YET);
const universal:Record<string,PickText>={
 speed:on('Top running speed.','Vitesse de course maximale.'),
 strength:on('Wins blocks, breaks tackles when he carries the ball, brings runners down when he defends.','Gagne les blocages, casse les plaquages avec le ballon, fait tomber les porteurs en défense.'),
 stamina:on('Tires more slowly and recovers faster between plays. A tired player is slower, weaker and hurt more often.','Se fatigue moins vite et récupère mieux entre les jeux. Fatigué, un joueur est plus lent, plus faible et se blesse plus.'),
 durability:on('Fewer injuries, and he slows down later in his career.','Moins de blessures, et il décline plus tard dans sa carrière.'),
 discipline:off('No effect in matches yet: penalties follow his personality, not this number. Keep your points for something else.','Aucun effet en match pour l’instant : les pénalités suivent sa personnalité, pas ce chiffre. Gardez vos points pour autre chose.'),
 confidence:none(),intelligence:none(),
};
const byKey:Record<string,PickText>={
 throwAccuracy:on('Passes land closer to the receiver, and he finds the open man sooner. Half of his passing skill.','Passes plus près du receveur, et il trouve plus vite l’homme libre. La moitié de son talent de passeur.'),
 throwPower:on('Harder to bring down and to strip when he runs. It does not change his throws yet.','Plus dur à faire tomber et à dépouiller quand il court. Ne change pas encore ses passes.'),
 acceleration:on('Reaches full speed sooner and cuts more sharply.','Atteint sa pleine vitesse plus vite et change mieux de direction.'),
 agility:on('Sharper moves, and back on his feet faster after a fall.','Feintes plus vives, et il se relève plus vite après une chute.'),
 ballSecurity:on('Fewer fumbles, above all on moves and dives. Also helps him break tackles.','Moins d’échappés, surtout sur les feintes et les plongeons. L’aide aussi à casser les plaquages.'),
 elusiveness:on('Jukes and spins beat more defenders.','Ses feintes et ses vrilles battent plus de défenseurs.'),
 blocking:on('Holds his blocks longer.','Tient ses blocages plus longtemps.'),
 power:on('Runs over defenders more often when he carries the ball.','Renverse plus souvent les défenseurs avec le ballon.'),
 catching:on('Catches more passes, also with a defender on him.','Attrape plus de passes, même marqué de près.'),
 routes:on('Part of his overall skill: breaks more tackles and fumbles less after the catch.','Compte dans son talent général : casse plus de plaquages et échappe moins le ballon après l’attrapé.'),
 jumping:on('Goes higher for passes in the air.','Saute plus haut pour les passes en l’air.'),
 passBlocking:on('Holds his blocks longer. Counts the same as run blocking and footwork.','Tient ses blocages plus longtemps. Compte autant que le blocage de course et le jeu de pieds.'),
 runBlocking:on('Holds his blocks longer. Counts the same as pass blocking and footwork.','Tient ses blocages plus longtemps. Compte autant que le blocage de passe et le jeu de pieds.'),
 footwork:on('Holds his blocks longer and starts off the snap faster. The best pick for a lineman.','Tient ses blocages plus longtemps et part plus vite à la remise. Le meilleur choix pour un joueur de ligne.'),
 passRush:on('Gets off blocks sooner and tackles better. Counts the same as block shedding and tackling.','Se défait plus vite des blocages et plaque mieux. Compte autant que le dégagement et le plaquage.'),
 blockShedding:on('Gets off blocks sooner and tackles better. Counts the same as pass rush and tackling.','Se défait plus vite des blocages et plaque mieux. Compte autant que la pression et le plaquage.'),
 tackling:on('Brings more runners down and knocks the ball loose more often. Also helps him get off blocks.','Fait tomber plus de porteurs et provoque plus d’échappés. L’aide aussi à se défaire des blocages.'),
 pursuit:on('Picks a better angle: runs to where the ball carrier will be, not where he is.','Choisit un meilleur angle : court là où sera le porteur, pas là où il est.'),
 interception:on('Intercepts and knocks down more passes.','Intercepte et rabat plus de passes.'),
 consistency:on('Straighter kicks. Counts the same as accuracy and composure.','Bottés plus droits. Compte autant que la précision et le sang-froid.'),
 kickPower:on('Longer kicks.','Bottés plus longs.'),
 kickAccuracy:on('Straighter kicks. Counts the same as consistency and composure.','Bottés plus droits. Compte autant que la régularité et le sang-froid.'),
 placement:on('Punts land closer to the target. Counts the same as consistency and composure.','Dégagements plus près de la cible. Compte autant que la régularité et le sang-froid.'),
 composure:on('Straighter kicks. Counts a third of his kicking skill.','Bottés plus droits. Compte pour un tiers de son talent de botteur.'),
};
/** Keys that mean something else, or nothing, at one position. */
const special:Partial<Record<Position,Record<string,PickText>>>={
 QB:{strength:none(),awareness:on('Sees pressure coming and gets out of the pocket in time. Also half of his passing skill.','Voit venir la pression et sort de la pochette à temps. Aussi la moitié de son talent de passeur.')},
 K:{strength:none()},P:{strength:none()},
 OL:{awareness:none()},
 LB:{coverage:on('Stays closer to his receiver and sees fakes. Also helps him tackle.','Colle mieux son receveur et voit les feintes. L’aide aussi à plaquer.'),reaction:on('Starts and turns faster, breaks on passes sooner and tackles better.','Part et tourne plus vite, réagit plus tôt aux passes et plaque mieux.')},
 CB:{coverage:on('Stays closer to his receiver.','Colle mieux son receveur.'),reaction:on('Breaks on passes sooner and stays closer to his receiver.','Réagit plus tôt aux passes et colle mieux son receveur.')},
 S:{awareness:on('Better angle to the ball carrier, and he reads runs and fakes sooner.','Meilleur angle vers le porteur, et il lit plus tôt les courses et les feintes.'),coverage:on('Stays closer to his receiver.','Colle mieux son receveur.'),reaction:on('Starts and turns faster.','Part et tourne plus vite.')},
};
export function attributeText(position:Position,key:string):PickText{return special[position]?.[key]??byKey[key]??universal[key]??none();}
export const SKILL_TEXT:Record<AthleteSkill,PickText>={
 'Breakaway':on('+2.5% top speed per rank with nobody within 4 yards, unless he is worn out.','+2,5 % de vitesse par rang quand personne n’est à moins de 4 verges, sauf épuisé.'),
 'Iron Grip':on('About a fifth fewer fumbles when he is hit, per rank.','Environ un cinquième d’échappés en moins sous le choc, par rang.'),
 'Eagle Eye':on('Passes 4.5% closer to the target per rank, and he spots the open receiver sooner.','Passes 4,5 % plus près de la cible par rang, et il voit plus tôt le receveur libre.'),
 'Bulldozer':on('Blocks and holds his ground as if 3 points stronger per rank; about 2% harder to tackle per rank.','Bloque et résiste comme s’il avait 3 points de force de plus par rang; environ 2 % plus dur à plaquer par rang.'),
 'Sticky Hands':on('+3.5% per rank to win a ball both players reach for.','+3,5 % par rang de gagner un ballon disputé.'),
 'Pocket Escape':on('Runs out of a closing pocket sooner and more often, and finds the open side.','Sort plus tôt et plus souvent d’une pochette qui se ferme, et trouve le côté libre.'),
 'Lockdown':on('+1.5% per rank to knock down a pass near him.','+1,5 % par rang de rabattre une passe près de lui.'),
 'Second Wind':on('When very tired (65% or more), wins back a little extra energy every few plays.','Très fatigué (65 % ou plus), il récupère un peu plus d’énergie tous les quelques jeux.'),
 'Clutch Factor':on('Last two minutes of a close game: better throws, catches and kicks, and fewer penalties.','Deux dernières minutes d’un match serré : meilleurs lancers, attrapés et bottés, et moins de pénalités.'),
 'Field Commander':on('Quarterback: finds the open man sooner. Defender: falls for fewer fakes and starts 2.5% faster per rank at the snap.','Quart-arrière : trouve plus vite l’homme libre. Défenseur : mord moins aux feintes et part 2,5 % plus vite par rang à la remise.'),
 'Pass Protector':on('Holds pass blocks as if 3 points stronger per rank.','Tient ses blocages de passe comme s’il avait 3 points de force de plus par rang.'),
 'Gap Crusher':on('Fights off run blocks as if 3 points stronger per rank.','Se défait des blocages de course comme s’il avait 3 points de force de plus par rang.'),
 'Sure Tackle':on('+2.5% per rank to make each tackle.','+2,5 % par rang de réussir chaque plaquage.'),
 'Route Technician':on('Runs his routes 2.2% faster per rank.','Court ses tracés 2,2 % plus vite par rang.'),
 'Pinpoint Kick':on('Kicks about 6% closer to the target per rank.','Bottés environ 6 % plus près de la cible par rang.'),
 'Leg Drive':on('Kickoffs and punts 2.5% longer per rank, and about half a yard more on field goals.','Bottés d’envoi et dégagements 2,5 % plus longs par rang, et environ une demi-verge de plus sur les placements.'),
 'Quick Release':on('Gets the ball out a tenth of a second sooner per rank.','Lance un dixième de seconde plus tôt par rang.'),
 'Recovery Step':on('Gets up 0.2 seconds sooner per rank after a fall, and speeds up again faster after a block or a miss.','Se relève 0,2 seconde plus tôt par rang après une chute, et repart plus vite après un blocage ou un raté.'),
};
export const TRAIT_TEXT:Record<Trait,PickText>={
 'Late Bloomer':on('Gains more from workouts until age 26 and slows down 15% less after 34.','Progresse plus à l’entraînement jusqu’à 26 ans et décline 15 % moins vite après 34 ans.'),
 'Natural Leader':on('Listens better when the coach talks to him or benches him.','Réagit mieux quand l’entraîneur lui parle ou le met au banc.'),
 'Injury Prone':on('A handicap: 25% more injuries, and he ages faster.','Un handicap : 25 % de blessures en plus, et il vieillit plus vite.'),
 'Quick Learner':off('No effect yet.','Aucun effet pour l’instant.'),'Workhorse':off('No effect yet.','Aucun effet pour l’instant.'),
 'Clutch Performer':off('No effect yet.','Aucun effet pour l’instant.'),'Raw Talent':off('No effect yet.','Aucun effet pour l’instant.'),
};
const boost:Record<string,[string,string]>={
 speed:['top speed','vitesse'],acceleration:['acceleration','accélération'],strength:['strength (blocks and tackles)','force (blocages et plaquages)'],
 agility:['agility (moves, getting up)','agilité (feintes, se relever)'],elusiveness:['jukes and spins','feintes et vrilles'],power:['running over defenders with the ball','renverser les défenseurs avec le ballon'],
 ballSecurity:['holding on to the ball','protection du ballon'],jumping:['jumping for passes','saut sur les passes'],catching:['catching','attrapés'],interception:['interceptions','interceptions'],composure:['calm (fewer penalties)','calme (moins de pénalités)'],
};
const skillWord:Record<Position,[string,string]>={QB:['passing accuracy','précision des passes'],RB:['ball-carrying skill','talent de porteur'],FB:['blocking and ball-carrying skill','blocage et talent de porteur'],WR:['skill after the catch','talent après l’attrapé'],TE:['blocking and skill after the catch','blocage et talent après l’attrapé'],
 OL:['blocking technique','technique de blocage'],DL:['getting off blocks and tackling','dégagement et plaquage'],LB:['tackling and coverage','plaquage et couverture'],CB:['coverage and reading passes','couverture et lecture des passes'],S:['coverage and tackling','couverture et plaquage'],K:['kick accuracy','précision des bottés'],P:['punt accuracy','précision des dégagements']};
/** What one evolution path raises, in words, with the +2 per stage the match applies (SPECIALIZATION_BOOSTS). */
export function pathText(position:Position,path:number):[string,string]{
 const word=(k:string,i:0|1)=>k==='skill'?skillWord[position][i]:k==='strength'&&position==='QB'?(i?'résistance aux plaquages':'staying up when tackled'):k==='strength'&&(position==='K'||position==='P')?(i?'distance des bottés':'kick distance'):boost[k][i];
 const list=(i:0|1)=>SPECIALIZATION_BOOSTS[position][path].map(k=>word(k,i)).join(i?' et ':' and ');
 return ['+2 per stage in matches: '+list(0)+'.','+2 par étape en match : '+list(1)+'.'];
}
