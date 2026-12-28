import {describe,expect,it} from 'vitest';
import {amountProblem,dollarsToCents,partWaysActions,partWaysFor,partWaysLine,partWaysReason,type PartWaysRequest} from './partWaysView';

const req=(o:Partial<PartWaysRequest>={}):PartWaysRequest=>({requestId:'r',contractId:'c1',side:'coach',athlete:'Player A',team:'Team B',offerCents:100000000,counterCents:null,agreedCents:null,note:null,status:'open',fullCents:360000000,createdAt:'2026-12-27T00:00:00Z',expiresAt:'2026-12-30T00:00:00Z',...o});
const money=(c:number)=>'$'+c/100;

describe('part ways view',()=>{
 it('finds the open request and the latest finished one for the contract',()=>{
  const list=[req({requestId:'b',status:'countered'}),req({requestId:'a',status:'declined'}),req({requestId:'x',contractId:'c2'})];
  expect(partWaysFor(list,'c1')).toEqual({open:list[0],last:list[1]});
  expect(partWaysFor(list,'c3')).toEqual({open:null,last:null});
 });
 it('reads whole dollars only',()=>{
  expect(dollarsToCents('1000000')).toBe(100000000);expect(dollarsToCents(' 0 ')).toBe(0);
  for(const bad of ['','-1','1.5','1e6','abc'])expect(dollarsToCents(bad)).toBeNull();
 });
 it('limits amounts like the database',()=>{
  expect(amountProblem(0,360000000,null,'en')).toBeNull();
  expect(amountProblem(360000000,360000000,null,'en')).toBeNull();
  expect(amountProblem(360000100,360000000,null,'en')).toMatch(/At most/);
  expect(amountProblem(100000000,360000000,100000000,'en')).toMatch(/More than/);
  expect(amountProblem(100000100,360000000,100000000,'en')).toBeNull();
  expect(amountProblem(null,360000000,null,'fr')).toMatch(/dollars entiers/);
 });
 it('gives each side only its own moves',()=>{
  expect(partWaysActions(req({side:'athlete'}))).toEqual(['accept','counter','decline']);
  expect(partWaysActions(req())).toEqual(['withdraw']);
  expect(partWaysActions(req({status:'countered',counterCents:200000000}))).toEqual(['accept','withdraw']);
  expect(partWaysActions(req({side:'athlete',status:'countered'}))).toEqual([]);
  for(const status of ['accepted','declined','withdrawn','expired'] as const)expect(partWaysActions(req({status}))).toEqual([]);
 });
 it('describes every status for both sides in both languages',()=>{
  for(const status of ['open','countered','accepted','declined','withdrawn','expired'] as const)for(const side of ['coach','athlete'] as const)for(const lang of ['en','fr'] as const)
   expect(partWaysLine(req({status,side,counterCents:200000000,agreedCents:200000000}),lang,money).length).toBeGreaterThan(10);
  expect(partWaysLine(req({status:'countered',counterCents:200000000}),'en',money)).toBe('Player A asks for $2000000 (your offer: $1000000).');
  expect(partWaysLine(req({status:'accepted',agreedCents:200000000}),'en',money)).toBe('Parted ways: $2000000 paid.');
 });
 it('explains database refusals',()=>{
  expect(partWaysReason('ROSTER_LOCKED','en')).toBe('Not possible during a match.');
  expect(partWaysReason('REQUEST_OPEN','fr')).toMatch(/déjà ouverte/);
  expect(partWaysReason('SOMETHING','en')).toMatch(/try again/);
 });
});
