import type {Outcome} from '../shared/football';
import type {SimEvent} from '../shared/simulation';
export const practiceCopy={
 en:{title:'Practice field',enter:'Practice • no login',back:'Back',note:'Local scrimmage · no career rewards',offense:'Offense',defense:'Defense',run:'Inside run',pass:'Short pass',zone:'Zone',man:'Man coverage',snap:'Run play',next:'Next play',reset:'New scrimmage',seriesEnded:'Regulation ended · overtime not available yet.',pause:'Pause',resume:'Resume',replay:'Replay',follow:'Follow ball',full:'Full field',ready:'Choose a play',running:'Play in progress',down:'Down',toGo:'To go',ball:'Ball',yard:'yd',field:'Overhead football field with 22 athletes',error:'Practice could not start. Try again.',result:'Play result',home:'Home',away:'Away'},
 fr:{title:'Terrain d’entraînement',enter:'Entraînement • sans compte',back:'Retour',note:'Exercice local · aucune récompense',offense:'Attaque',defense:'Défense',run:'Course intérieure',pass:'Passe courte',zone:'Zone',man:'Individuelle',snap:'Lancer le jeu',next:'Jeu suivant',reset:'Nouvelle série',seriesEnded:'Temps réglementaire terminé · prolongation à venir.',pause:'Pause',resume:'Reprendre',replay:'Rejouer',follow:'Suivre le ballon',full:'Terrain entier',ready:'Choisissez un jeu',running:'Jeu en cours',down:'Essai',toGo:'À faire',ball:'Ballon',yard:'vg',field:'Terrain de football vu de dessus avec 22 athlètes',error:'Impossible de démarrer. Réessayez.',result:'Résultat du jeu',home:'Local',away:'Visiteur'}
} as const;
export const outcomeCopy:Record<'en'|'fr',Record<Outcome,string>>={
 en:{offsetting:'Offsetting penalties — Replay the down',penalty:'Penalty',kickoff:'Kickoff','first-down':'First down','next-down':'Next down',turnover:'Turnover','turnover-on-downs':'Turnover on downs',touchdown:'Touchdown',safety:'Safety',punt:'Punt','field-goal':'Field goal','missed-field-goal':'Missed field goal',try:'Conversion',touchback:'Touchback'},
 fr:{offsetting:'Pénalités qui s’annulent — Reprise de l’essai',penalty:'Pénalité',kickoff:'Coup d’envoi','first-down':'Premier essai','next-down':'Essai suivant',turnover:'Revirement','turnover-on-downs':'Perte sur essais',touchdown:'Touché',safety:'Touché de sûreté',punt:'Dégagement','field-goal':'Placement','missed-field-goal':'Placement raté',try:'Transformation',touchback:'Touchback'}
};
export const eventCopy:Record<'en'|'fr',Record<SimEvent['kind'],string>>={
 en:{penalty:'Penalty flag',fumble:'Fumble',recovery:'Fumble recovery',snap:'Snap',handoff:'Handoff',throw:'Pass thrown',catch:'Catch',interception:'Interception',incomplete:'Incomplete pass',tackle:'Tackle',sack:'Sack',touchdown:'Touchdown','out-of-bounds':'Out of bounds',safety:'Safety',whistle:'Whistle',kick:'Kick',return:'Return','kick-made':'Kick good','kick-missed':'Kick missed',touchback:'Touchback'},
 fr:{penalty:'Mouchoir de pénalité',fumble:'Échappé',recovery:'Récupération du ballon',snap:'Mise en jeu',handoff:'Remise',throw:'Passe lancée',catch:'Réception',interception:'Interception',incomplete:'Passe incomplète',tackle:'Plaqué',sack:'Sac du quart',touchdown:'Touché','out-of-bounds':'Hors limites',safety:'Touché de sûreté',whistle:'Sifflet',kick:'Botté',return:'Retour','kick-made':'Botté réussi','kick-missed':'Botté raté',touchback:'Touchback'}
};

import type {Attack} from '../shared/specialTeams';
export const attackCopy:Record<'en'|'fr',Record<Attack,string>>={en:{'inside-run':'Inside run','short-pass':'Short pass',punt:'Punt','field-goal':'Field goal',kickoff:'Kickoff','extra-point':'Extra point','two-point':'Two-point try'},fr:{'inside-run':'Course intérieure','short-pass':'Passe courte',punt:'Dégagement','field-goal':'Placement',kickoff:'Coup d’envoi','extra-point':'Conversion à un point','two-point':'Conversion à deux points'}};

import type {Penalty,PenaltyCode} from '../shared/football';
const foulNames:Record<'en'|'fr',Record<PenaltyCode,string>>={
 en:{'false-start':'False start',offside:'Offside','offensive-holding':'Offensive holding','defensive-holding':'Defensive holding',facemask:'Facemask','unnecessary-roughness':'Unnecessary roughness','roughing-passer':'Roughing the passer',unsportsmanlike:'Unsportsmanlike conduct','late-hit':'Late hit','defensive-pass-interference':'Pass interference, defense','offensive-pass-interference':'Pass interference, offense','illegal-block':'Illegal block','roughing-kicker':'Roughing the kicker'},
 fr:{'false-start':'Faux départ',offside:'Hors-jeu','offensive-holding':'Retenue offensive','defensive-holding':'Retenue défensive',facemask:'Saisie de la grille','unnecessary-roughness':'Rudesse excessive','roughing-passer':'Rudesse envers le passeur',unsportsmanlike:'Conduite antisportive','late-hit':'Coup tardif','defensive-pass-interference':'Interférence de passe, défense','offensive-pass-interference':'Interférence de passe, attaque','illegal-block':'Bloc illégal','roughing-kicker':'Rudesse envers le botteur'}
};
export function penaltyAnnouncement(lang:'en'|'fr',f:Penalty){
 const team=f.team==='home'?practiceCopy[lang].home:practiceCopy[lang].away;
 const yards=f.code==='defensive-pass-interference'?(lang==='en'?'Spot foul':'Point de faute'):['false-start','offside','defensive-holding'].includes(f.code)?'5 '+practiceCopy[lang].yard:['offensive-holding','offensive-pass-interference','illegal-block'].includes(f.code)?'10 '+practiceCopy[lang].yard:'15 '+practiceCopy[lang].yard;
 return (lang==='en'?'FLAG':'MOUCHOIR')+' · '+foulNames[lang][f.code]+' · '+team+' · '+f.player+' · '+yards+(lang==='en'?' (nominal)':' (nominal)');
}
