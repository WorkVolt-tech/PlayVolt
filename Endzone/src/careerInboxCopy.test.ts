import baseSql from '../database/career-notifications-staging.sql?raw';
import sponsorSql from '../database/career-notifications-sponsors-staging.sql?raw';
import leagueSql from '../database/league-notices-staging.sql?raw';
import talkSql from '../database/post-match-talks-staging.sql?raw';
import practiceSql from '../database/team-practice-staging.sql?raw';
import partWaysSql from '../database/part-ways-staging.sql?raw';
import draftSql from '../database/season-draft-staging.sql?raw';
import yearSql from '../database/game-year-staging.sql?raw';
import {describe,expect,it} from 'vitest';
import {NOTICE_KINDS,describeNotice,validInbox,type Notice} from './careerInboxCopy';

const notice=(kind:string,payload:Record<string,unknown>={}):Notice=>({id:'n',kind,payload,createdAt:'2026-12-18T00:00:00Z',readAt:null});

describe('career inbox copy',()=>{
 it('covers exactly the kinds the database may emit',()=>{
  const sql=baseSql+'\n'+sponsorSql+'\n'+leagueSql+'\n'+talkSql+'\n'+practiceSql+'\n'+partWaysSql+'\n'+draftSql+'\n'+yearSql;
  const last=[...sql.matchAll(/kind_check check\(kind in\(([^)]*)\)\)|kind text not null check\(kind in\(([^)]*)\)\)/g)].pop();
  const kinds=[...(last![1]??last![2]).matchAll(/'([a-z_]+)'/g)].map(m=>m[1]).sort();
  expect([...NOTICE_KINDS].sort()).toEqual(kinds);
 });
 it('has a specific title in both languages for every kind',()=>{
  for(const kind of NOTICE_KINDS)for(const lang of ['en','fr'] as const){
   const d=describeNotice(notice(kind),lang);
   expect(d.title,kind+' '+lang).not.toBe(lang==='fr'?'Événement de carrière':'Career event');
   expect(d.title.length).toBeGreaterThan(3);
  }
  expect(describeNotice(notice('gear_offer'),'en').title).not.toBe(describeNotice(notice('gear_offer'),'fr').title);
 });
 it('names gear, brands and the panel to respond in',()=>{
  const d=describeNotice(notice('gear_offer',{gearId:'ironfield-gloves',team:'Team B',name:'Player A',slot:1}),'en');
  expect(d.title).toBe('Team gear offer');
  expect(d.detail).toContain('Essential gloves');
  expect(d.detail).toContain('Team B');
  expect(d.detail).toContain('Team sponsor equipment');
  expect(describeNotice(notice('gear_offer_status',{gearId:'ironfield-gloves',status:'declined',name:'Player A'}),'fr').detail).toContain('Refusée');
  expect(describeNotice(notice('sponsor_bonus',{brand:'apex-crown',slot:0,amountCents:1250000}),'en').detail).toBe('Team · Apex Crown · US$12,500');
  expect(describeNotice(notice('sponsor_signed',{brand:'ironfield',slot:1,name:'Player A',cashCents:50000,giftId:'ironfield-helmet'}),'en').detail).toContain('Player A · Ironfield');
  expect(describeNotice(notice('sponsor_expired',{brand:'gridline',slot:1,name:'Player A',progress:1,target:3}),'en').detail).toContain('Objective 1/3');
 });
 it('names lifestyle gifts and season schedules',()=>{
  expect(describeNotice(notice('lifestyle_signed',{brand:'motori',name:'Player A',cashCents:100000,giftKind:'vehicle',giftId:'motori-city'}),'en').detail).toContain('Motori City');
  expect(describeNotice(notice('lifestyle_signed',{brand:'cedar-living',name:'Player A',cashCents:750000,giftKind:'property',giftId:'cedar-studio'}),'fr').detail).toContain('Studio Cedar');
  expect(describeNotice(notice('season_scheduled',{season:'Inbox season',fixtures:2}),'en').detail).toBe('Inbox season · 2 match(es)');
 });
 it('falls back safely for unknown kinds and rejects malformed pages',()=>{
  expect(describeNotice(notice('future_kind'),'en')).toEqual({title:'Career event',detail:''});
  expect(validInbox({items:[notice('gear_offer')],unreadCount:1,hasMore:false})).toBe(true);
  expect(validInbox({items:[{...notice('gear_offer'),readAt:3}],unreadCount:1,hasMore:false})).toBe(false);
  expect(validInbox({items:[],unreadCount:-1,hasMore:false})).toBe(false);
 });
});

describe('league notices',()=>{
 it('names opponents, seeds, rounds and the outcome',()=>{
  expect(describeNotice(notice('league_replay',{league:'Summer',opponent:'Comets',home:false,replayNo:1,playoffRound:null}),'en')).toEqual({title:'Replay scheduled',detail:'Summer · @ Comets'});
  expect(describeNotice(notice('league_replay',{league:'Summer',opponent:'Comets',home:true,replayNo:2,playoffRound:2,rounds:3}),'en').detail).toBe('Summer · vs Comets · Semifinals · Replay 2');
  expect(describeNotice(notice('league_void',{league:'Été',opponent:'Comets'}),'fr')).toEqual({title:'Match annulé',detail:'Été · vs Comets · sans résultat'});
  expect(describeNotice(notice('playoff_berth',{league:'Summer',seed:1,opponent:'Eagles',opponentSeed:4,home:true}),'en').detail).toBe('Summer · Seed 1 · vs Eagles (4)');
  expect(describeNotice(notice('playoff_missed',{league:'Summer',field:4}),'en').detail).toBe('Summer · top 4 qualify');
  expect(describeNotice(notice('playoff_eliminated',{league:'Summer',by:'Bears',playoffRound:1,rounds:3}),'fr').detail).toBe('Summer · Quarts de finale · battu par Bears');
  expect(describeNotice(notice('playoff_eliminated',{league:'Summer',by:'Bears',playoffRound:2,rounds:2}),'en').detail).toBe('Summer · Final · lost to Bears');
  expect(describeNotice(notice('league_champion',{league:'Summer',champion:'Bears',won:true}),'en').title).toBe('League champions!');
  expect(describeNotice(notice('league_champion',{league:'Summer',champion:'Bears',won:false}),'fr')).toEqual({title:'Champion de la ligue couronné',detail:'Summer · Bears'});
 });
});

describe('athlete league notices',()=>{
 it('labels the athlete and their team, coach wording unchanged',()=>{
  expect(describeNotice(notice('playoff_berth',{league:'Summer',seed:1,opponent:'Eagles',opponentSeed:4,home:true,athlete:true,name:'Sam Rivers',team:'Bears'}),'en'))
   .toEqual({title:'Playoff berth clinched',detail:'Sam Rivers (Bears) · Summer · Seed 1 · vs Eagles (4)'});
  expect(describeNotice(notice('league_champion',{league:'Été',champion:'Bears',won:true,athlete:true,name:'Sam Rivers',team:'Bears'}),'fr'))
   .toEqual({title:'Champions de la ligue!',detail:'Sam Rivers (Bears) · Été · Bears'});
  expect(describeNotice(notice('league_void',{league:'Summer',opponent:'Comets'}),'en').detail).toBe('Summer · vs Comets · no result');
 });
 it('describes post-match talks and playing-time complaints (Step 51)',()=>{
  expect(describeNotice(notice('coach_talk',{name:'Rep Ath',topic:'conduct',reaction:'resistant'}),'en').detail).toBe('Rep Ath · conduct · pushed back');
  expect(describeNotice(notice('playing_time_complaint',{name:'J. Doe',position:'WR'}),'fr').title).toBe('Plainte sur le temps de jeu');
 });
 it('Step 110: ZoneBowl notices',()=>{
  expect(describeNotice(notice('new_year',{year:3,declining:['A B'],retiring:['C','D','E','F','G','H','I']}),'en')).toEqual({title:'New game year: 3',detail:'Every player is a year older · Starting to decline at 35: A B · Want to retire: C, D, E, F, G and 2 more'});
  expect(describeNotice(notice('new_year',{year:1,declining:[],retiring:[]}),'fr').detail).toBe('Une année dure 14 jours. Tous les joueurs vieillissent d’un an à la fin.');
  expect(describeNotice(notice('draft_open',{league:'Elite',pick:8}),'en')).toEqual({title:'Draft: you’re on the clock',detail:'Elite league · pick #8'});
  expect(describeNotice(notice('draft_open',{league:'Elite',pick:8}),'fr')).toEqual({title:'Repêchage : à vous de choisir',detail:'Ligue Elite · choix nº 8'});
  expect(describeNotice(notice('league_champion',{league:'ZoneBowl',zonebowl:true,champion:'Team B',won:true}),'en')).toEqual({title:'ZoneBowl champions! 🏆',detail:'Champion: Team B'});
  expect(describeNotice(notice('league_champion',{league:'ZoneBowl',zonebowl:true,champion:'Desert Vipers',won:false,athlete:true,name:'Sam'}),'fr')).toEqual({title:'Finale du ZoneBowl perdue',detail:'Champion : Desert Vipers · Sam'});
 });
});
