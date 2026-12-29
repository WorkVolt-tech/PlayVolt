import {roundLabel} from './leagueView';
import {MANUFACTURERS,gearById} from '../shared/equipment';
import {LIFESTYLE_PROGRAMS} from '../shared/lifestyleSponsorship';
import {VEHICLES} from '../shared/vehicles';
import {PROPERTIES} from '../shared/properties';

export type Lang='en'|'fr';
export type Notice={id:string;kind:string;payload:Record<string,unknown>;createdAt:string;readAt:string|null};
export type Inbox={items:Notice[];unreadCount:number;hasMore:boolean};

/** Every kind the server may emit (career-notifications*.sql kind check). */
export const NOTICE_KINDS=['application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired',
 'gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled',
 'league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion','playing_time_complaint','coach_talk','practice_scheduled','part_ways_request','part_ways_status','draft_open','new_year'] as const;

const brandName=(v:unknown)=>{const b=String(v??'');return MANUFACTURERS.find(m=>m.id===b)?.name??LIFESTYLE_PROGRAMS.find(p=>p.brand===b)?.name??b;};
const gearName=(v:unknown)=>{const g=gearById(String(v??''));return g?g.name:String(v??'');};
function giftName(kind:unknown,id:unknown,fr:boolean){
 if(id==null)return '';
 if(kind==='vehicle'){const v=VEHICLES.find(x=>x.id===id);return v?v.brand+' '+v.model:String(id);}
 if(kind==='property'){const p=PROPERTIES.find(x=>x.id===id);return p?(fr?p.nameFr:p.name):String(id);}
 return gearName(id);
}

export function describeNotice(n:Notice,lang:Lang):{title:string;detail:string}{
 const fr=lang==='fr',p=n.payload;
 const name=String(p.name??(fr?'Joueur':'Player'));
 const money=(v:unknown)=>typeof v==='number'?new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v/100):'—';
 const statusLabels:Record<string,string>={pending:fr?'En attente':'Pending',agreed:fr?'Accord':'Agreed',accepted:fr?'Acceptée':'Accepted',declined:fr?'Refusée':'Declined',rejected:fr?'Refusée':'Rejected',withdrawn:fr?'Retirée':'Withdrawn',expired:fr?'Expirée':'Expired',activated:fr?'Activée':'Activated',lapsed:fr?'Non activée':'Lapsed',closed:fr?'Terminée':'Closed',countered:fr?'Contre-offre':'Countered'};
 const status=statusLabels[String(p.status)]??(fr?'Mise à jour':'Updated');
 const salary=money(p.salaryCents),seasons=typeof p.seasons==='number'?' · '+p.seasons+' '+(fr?'saison(s)':'season(s)'):'';
 const terms=name+' · '+salary+seasons;
 const matchup=String(p.team??'')+' vs '+String(p.opponent??'');
 // Sponsor subject: slot 0 is the franchise, 1–3 an athlete.
 const subject=p.slot===0?(fr?'Équipe':'Team'):name;
 // League notices: league name, home/away against the opponent, playoff round name.
 // Athletes get their team's league notices, labelled with the athlete and team.
 const league=(p.athlete===true?String(p.name??'')+' ('+String(p.team??'')+') · ':'')+String(p.league??(fr?'Ligue':'League'));
 const vsAt=' · '+(p.home===false?'@ ':'vs ')+String(p.opponent??'');
 const roundName=typeof p.playoffRound==='number'?roundLabel(0,p.playoffRound,typeof p.rounds==='number'?p.rounds:p.playoffRound,lang):'';
 switch(n.kind){
  case 'application':return {title:fr?'Nouvelle candidature':'New team application',detail:terms};
  case 'application_status':return {title:fr?'Candidature mise à jour':'Application updated',detail:name+' · '+status};
  case 'contract_offer':return {title:fr?'Nouvelle offre de contrat':'New contract offer',detail:terms};
  case 'offer_status':return {title:fr?'Offre de contrat mise à jour':'Contract offer updated',detail:terms+' · '+status};
  case 'contract_signed':return {title:fr?'Contrat signé':'Contract signed',detail:terms};
  case 'contract_closed':return {title:fr?'Contrat terminé':'Contract closed',detail:name};
  case 'salary_paid':return {title:p.installment===0?(fr?'Prime de signature versée':'Signing bonus paid'):(fr?'Salaire versé':'Salary paid'),detail:name+' · '+money(p.amountCents)};
  case 'release_paid':return {title:fr?'Indemnité de libération versée':'Release payment settled',detail:name+' · '+money(p.amountCents)};
  case 'match_invitation':return {title:fr?'Invitation à un match':'Match invitation',detail:matchup};
  case 'invitation_status':return {title:fr?'Invitation mise à jour':'Match invitation updated',detail:matchup+' · '+status};
  case 'match_result':return {title:p.noContest?(fr?'Match sans résultat officiel':'Match — no contest'):(fr?'Résultat du match':'Match result'),detail:String(p.myScore??'—')+' – '+String(p.opponentScore??'—')+' · '+String(p.opponent??'')};
  case 'playing_time_complaint':return {title:fr?'Plainte sur le temps de jeu':'Playing-time complaint',detail:name+' · '+String(p.position??'')+' · '+(fr?'veut plus de temps de jeu après deux matchs sur le banc':'wants more snaps after two matches on the bench')};
  case 'part_ways_request':return {title:fr?'Demande de séparation':'Request to part ways',detail:String(p.team??'')+' · '+money(p.amountCents)+(p.note?' · “'+String(p.note)+'”':'')};
  case 'draft_open':return {title:fr?'Repêchage : à vous de choisir':'Draft: you’re on the clock',detail:(fr?'Ligue ':'')+String(p.league??'')+(fr?' · choix nº ':' league · pick #')+String(p.pick??'')};
  case 'new_year':{const names=(v:unknown)=>{const l=Array.isArray(v)?v.map(String):[];return l.slice(0,5).join(', ')+(l.length>5?(fr?' et ':' and ')+(l.length-5)+(fr?' autres':' more'):'');},d=names(p.declining),r=names(p.retiring);
   return {title:(fr?'Nouvelle année de jeu':'New game year')+(typeof p.year==='number'?(fr?' : ':': ')+p.year:''),detail:[
    p.year===1?(fr?'Une année dure 14 jours. Tous les joueurs vieillissent d’un an à la fin.':'A year lasts 14 days. Every player gets a year older when it ends.'):(fr?'Tous les joueurs ont un an de plus':'Every player is a year older'),
    d&&(fr?'Début du déclin à 35 ans : ':'Starting to decline at 35: ')+d,r&&(fr?'Veulent prendre leur retraite : ':'Want to retire: ')+r].filter(Boolean).join(' · ')};}
  case 'part_ways_status':return {title:fr?'Demande de séparation mise à jour':'Part-ways request updated',detail:String(p.athlete??name)+' · '+status+' · '+money(p.amountCents)};
  case 'practice_scheduled':return {title:fr?'Entraînement planifié':'Practice scheduled',detail:name+' · '+String(p.team??'')+' · '+(typeof p.startsAt==='string'?new Date(p.startsAt).toLocaleString(fr?'fr-CA':'en-CA',{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'')};
  case 'coach_talk':return {title:fr?'Discussion avec l’entraîneur':'Talk with your coach',detail:name+' · '+(p.topic==='praise'?(fr?'félicitations':'praise'):p.topic==='conduct'?(fr?'discipline':'conduct'):p.topic==='playing-time'?(fr?'temps de jeu':'playing time'):(fr?'après la défaite':'after the defeat'))+' · '+(p.reaction==='receptive'?(fr?'bien reçu':'taken well'):p.reaction==='resistant'?(fr?'mal reçu':'pushed back'):(fr?'écouté':'listened'))};
  case 'athlete_match':return {title:fr?'Rapport de participation':'Match participation',detail:name+' · '+String(p.plays??0)+' '+(fr?'jeux':'plays')+' · +'+String(p.xp??0)+' XP'+(p.injury?(fr?' · Blessure à vérifier':' · Check injury status'):'')};
  case 'renewal_offer':return {title:fr?'Offre de renouvellement':'Renewal offer',detail:terms};
  case 'renewal_status':return {title:fr?'Renouvellement mis à jour':'Renewal updated',detail:terms+' · '+status};
  case 'trade_completed':return {title:fr?'Transfert réalisé':'Trade completed',detail:name+' · '+String(p.team??'')+' → '+String(p.opponent??'')};
  case 'ai_payroll':return {title:fr?'Salaires IA versés':'AI payroll settled',detail:money(p.amountCents)};
  case 'ai_renewal':return {title:fr?'Renouvellement IA':'AI renewal',detail:terms+' · '+status};
  case 'ai_offer':return {title:fr?'Contre-offre d’un agent libre IA':'AI free-agent counteroffer',detail:name+' · '+money(p.askingCents)};
  case 'ai_signed':return {title:fr?'Agent libre IA signé':'AI free agent signed',detail:terms};
  case 'athlete_retired':return {title:fr?'Carrière terminée':'Athlete retired',detail:name};
  case 'ai_retired':return {title:fr?'Retraite d’un joueur IA':'AI player retired',detail:name};
  case 'gear_offer':return {title:fr?'Offre d’équipement de l’équipe':'Team gear offer',detail:name+' · '+gearName(p.gearId)+' · '+String(p.team??'')+' · '+(fr?'Répondez dans Équipement de commandite':'Respond in Team sponsor equipment')};
  case 'gear_offer_status':return {title:fr?'Offre d’équipement mise à jour':'Gear offer answered',detail:name+' · '+gearName(p.gearId)+' · '+status};
  case 'sponsor_signed':return {title:fr?'Commandite signée':'Sponsorship signed',detail:subject+' · '+brandName(p.brand)+' · '+money(p.cashCents)+(p.giftId?' · '+gearName(p.giftId):'')};
  case 'sponsor_bonus':return {title:fr?'Prime de commandite versée':'Sponsor bonus paid',detail:subject+' · '+brandName(p.brand)+' · '+money(p.amountCents)};
  case 'sponsor_expired':return {title:fr?'Commandite expirée':'Sponsorship expired',detail:subject+' · '+brandName(p.brand)+' · '+(fr?'Objectif ':'Objective ')+String(p.progress??0)+'/'+String(p.target??0)};
  case 'lifestyle_signed':return {title:fr?'Commandite style de vie signée':'Lifestyle sponsorship signed',detail:name+' · '+brandName(p.brand)+' · '+money(p.cashCents)+(p.giftId?' · '+giftName(p.giftKind,p.giftId,fr):'')};
  case 'season_scheduled':return {title:fr?'Calendrier de saison publié':'Season schedule published',detail:String(p.season??'')+(typeof p.fixtures==='number'?' · '+p.fixtures+' '+(fr?'match(s)':'match(es)'):'')};
  case 'league_replay':return {title:fr?'Reprise prévue':'Replay scheduled',detail:league+vsAt+(typeof p.playoffRound==='number'?' · '+roundName:'')+(typeof p.replayNo==='number'&&p.replayNo>1?' · '+(fr?'Reprise ':'Replay ')+p.replayNo:'')};
  case 'league_void':return {title:fr?'Match annulé':'Game voided',detail:league+' · vs '+String(p.opponent??'')+(fr?' · sans résultat':' · no result')};
  case 'playoff_berth':return {title:fr?'Qualifié pour les séries':'Playoff berth clinched',detail:league+' · '+(fr?'Tête de série ':'Seed ')+String(p.seed??'?')+vsAt+(p.opponentSeed!=null?' ('+String(p.opponentSeed)+')':'')};
  case 'playoff_missed':return {title:fr?'Exclu des séries':'Missed the playoffs',detail:league+(typeof p.field==='number'?' · '+(fr?'top ':'top ')+p.field+(fr?' qualifiés':' qualify'):'')};
  case 'playoff_eliminated':return {title:fr?'Éliminé des séries':'Eliminated from the playoffs',detail:league+(typeof p.playoffRound==='number'?' · '+roundName:'')+' · '+(fr?'battu par ':'lost to ')+String(p.by??'')};
  case 'league_champion':if(p.zonebowl===true)return {title:p.won===true?(fr?'Champions du ZoneBowl! 🏆':'ZoneBowl champions! 🏆'):(fr?'Finale du ZoneBowl perdue':'ZoneBowl final lost'),detail:(fr?'Champion : ':'Champion: ')+String(p.champion??'')+(p.athlete===true?' · '+String(p.name??''):'')};
   return {title:p.won===true?(fr?'Champions de la ligue!':'League champions!'):(fr?'Champion de la ligue couronné':'League champion crowned'),detail:league+' · '+String(p.champion??'')};
  default:return {title:fr?'Événement de carrière':'Career event',detail:''};
 }
}

export function validInbox(data:unknown):data is Inbox{
 if(!data||typeof data!=='object')return false;
 const d=data as Inbox;
 return Array.isArray(d.items)&&Number.isSafeInteger(d.unreadCount)&&d.unreadCount>=0&&typeof d.hasMore==='boolean'&&d.items.every(n=>n&&typeof n.id==='string'&&typeof n.kind==='string'&&n.payload&&typeof n.payload==='object'&&typeof n.createdAt==='string'&&(n.readAt===null||typeof n.readAt==='string'));
}
