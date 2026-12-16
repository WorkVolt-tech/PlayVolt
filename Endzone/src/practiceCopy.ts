import type {Outcome} from '../shared/football';
import type {SimEvent} from '../shared/simulation';
export const practiceCopy={
 en:{title:'Practice field',enter:'Practice • no login',back:'Back',note:'Local scrimmage · no career rewards',offense:'Offense',defense:'Defense',run:'Inside run',pass:'Short pass',zone:'Zone',man:'Man coverage',snap:'Run play',next:'Next play',reset:'New scrimmage',seriesEnded:'Scrimmage ended · special teams not available yet.',pause:'Pause',resume:'Resume',replay:'Replay',follow:'Follow ball',full:'Full field',ready:'Choose a play',running:'Play in progress',down:'Down',toGo:'To go',ball:'Ball',yard:'yd',field:'Overhead football field with 22 athletes',error:'Practice could not start. Try again.',result:'Play result',home:'Home',away:'Away'},
 fr:{title:'Terrain d’entraînement',enter:'Entraînement • sans compte',back:'Retour',note:'Exercice local · aucune récompense',offense:'Attaque',defense:'Défense',run:'Course intérieure',pass:'Passe courte',zone:'Zone',man:'Individuelle',snap:'Lancer le jeu',next:'Jeu suivant',reset:'Nouvelle série',seriesEnded:'Série terminée · unités spéciales à venir.',pause:'Pause',resume:'Reprendre',replay:'Rejouer',follow:'Suivre le ballon',full:'Terrain entier',ready:'Choisissez un jeu',running:'Jeu en cours',down:'Essai',toGo:'À faire',ball:'Ballon',yard:'vg',field:'Terrain de football vu de dessus avec 22 athlètes',error:'Impossible de démarrer. Réessayez.',result:'Résultat du jeu',home:'Local',away:'Visiteur'}
} as const;
export const outcomeCopy:Record<'en'|'fr',Record<Outcome,string>>={
 en:{kickoff:'Kickoff','first-down':'First down','next-down':'Next down',turnover:'Turnover','turnover-on-downs':'Turnover on downs',touchdown:'Touchdown',safety:'Safety',punt:'Punt','field-goal':'Field goal','missed-field-goal':'Missed field goal',try:'Conversion',touchback:'Touchback'},
 fr:{kickoff:'Coup d’envoi','first-down':'Premier essai','next-down':'Essai suivant',turnover:'Revirement','turnover-on-downs':'Perte sur essais',touchdown:'Touché',safety:'Touché de sûreté',punt:'Dégagement','field-goal':'Placement','missed-field-goal':'Placement raté',try:'Transformation',touchback:'Touchback'}
};
export const eventCopy:Record<'en'|'fr',Record<SimEvent['kind'],string>>={
 en:{snap:'Snap',handoff:'Handoff',throw:'Pass thrown',catch:'Catch',interception:'Interception',incomplete:'Incomplete pass',tackle:'Tackle',sack:'Sack',touchdown:'Touchdown','out-of-bounds':'Out of bounds',safety:'Safety',whistle:'Whistle'},
 fr:{snap:'Mise en jeu',handoff:'Remise',throw:'Passe lancée',catch:'Réception',interception:'Interception',incomplete:'Passe incomplète',tackle:'Plaqué',sack:'Sac du quart',touchdown:'Touché','out-of-bounds':'Hors limites',safety:'Touché de sûreté',whistle:'Sifflet'}
};
