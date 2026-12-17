import {describe,it,expect} from 'vitest';
import {aiSponsorOffers,type AiSponsorProfile,type AiSponsorProgram} from './aiSponsorship';
const profile:AiSponsorProfile={position:'QB',rating:95,matches:15,activeUntil:null,previousBrands:[]};
const programs:AiSponsorProgram[]=[{brand:'apex-crown',minLevel:60,minMatches:15,days:90,cashCents:1000000,giftIds:['apex-command','arcstrike-k'],remainingCents:3000000},{brand:'ironfield',minLevel:1,minMatches:0,days:30,cashCents:50000,giftIds:['ironfield-gloves'],remainingCents:100000}];
describe('individual AI sponsorship offers',()=>{
 it('requires rating and experience independently',()=>{
  expect(aiSponsorOffers(profile,programs,0)[0].eligible).toBe(true);
  expect(aiSponsorOffers({...profile,matches:14},programs,0)[0].eligible).toBe(false);
  expect(aiSponsorOffers({...profile,rating:89},programs,0)[0].eligible).toBe(false);
  expect(aiSponsorOffers({...profile,rating:50,matches:0},programs,0)[1].eligible).toBe(true);
 });
 it('uses compatible manufacturer gifts within funding',()=>{
  expect(aiSponsorOffers(profile,programs,0)[0].giftId).toBe('apex-command');
  const limited={...programs[0],remainingCents:1000000};
  expect(aiSponsorOffers(profile,[limited],0)[0]).toMatchObject({eligible:true,giftId:null});
  expect(aiSponsorOffers(profile,[{...limited,remainingCents:999999}],0)[0].eligible).toBe(false);
 });
 it('blocks active terms and identifies expired renewal',()=>{
  const p={...profile,activeUntil:100,previousBrands:['apex-crown'] as const};
  expect(aiSponsorOffers({...p,previousBrands:[...p.previousBrands]},programs,99).every(x=>!x.eligible)).toBe(true);
  expect(aiSponsorOffers({...p,previousBrands:[...p.previousBrands]},programs,100)[0]).toMatchObject({eligible:true,renewal:true});
 });
});
