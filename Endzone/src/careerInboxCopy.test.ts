import baseSql from '../database/career-notifications-staging.sql?raw';
import sponsorSql from '../database/career-notifications-sponsors-staging.sql?raw';
import {describe,expect,it} from 'vitest';
import {NOTICE_KINDS,describeNotice,validInbox,type Notice} from './careerInboxCopy';

const notice=(kind:string,payload:Record<string,unknown>={}):Notice=>({id:'n',kind,payload,createdAt:'2026-12-18T00:00:00Z',readAt:null});

describe('career inbox copy',()=>{
 it('covers exactly the kinds the database may emit',()=>{
  const sql=baseSql+'\n'+sponsorSql;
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
