import {describe,it,expect} from 'vitest';
import {hireStaff,staffOffer,advanceStaff,staffSupport,trainerStamina,staffLevel} from './staff';
describe('staff development foundation',()=>{
 it('reserves full contract separately from hiring cost and rejects overspending or duplicate role',()=>{
  const offer=staffOffer('medical');
  expect(()=>hireStaff('a','medical',[],offer.commitmentCents-1)).toThrow('INSUFFICIENT_OPERATING_BUDGET');
  const h=hireStaff('a','medical',[],offer.commitmentCents);
  expect(h.hireCostCents+h.reservedSalaryCents).toBe(offer.commitmentCents);
  expect(()=>hireStaff('b','medical',[h.staff],1e10)).toThrow('STAFF_SLOT_OCCUPIED');
  expect(hireStaff('b','physical-trainer',[h.staff],1e10).staff.role).toBe('physical-trainer');
 });
 it('gains XP only from role-appropriate ordered activities, with idempotency and level cap',()=>{
  const {staff}=hireStaff('a','medical',[],1e10);
  const e={ordinal:1,kind:'match-medical' as const,units:4};
  const next=advanceStaff(staff,e);
  expect(next.level).toBeGreaterThan(1);expect(advanceStaff(next,e)).toEqual(next);
  expect(()=>advanceStaff(next,{...e,ordinal:3})).toThrow('STAFF_ACTIVITY_GAP');
  expect(()=>advanceStaff(next,{...e,ordinal:2,kind:'training'})).toThrow('INVALID_STAFF_ROLE_ACTIVITY');
  expect(advanceStaff({...staff,xp:18049,level:19},e).level).toBe(20);
  expect(staffLevel(18050)).toBe(20);
 });
 it('keeps bonuses bounded and ignores expired contracts',()=>{
  const medical=hireStaff('m','medical',[],1e10,20).staff;
  const trainer=hireStaff('t','physical-trainer',[medical],1e10,20).staff;
  expect(staffSupport([medical,trainer])).toEqual({medicalLevel:20,trainerLevel:20});
  expect(staffSupport([{...medical,contractWeeks:0}])).toEqual({medicalLevel:1,trainerLevel:1});
  expect(trainerStamina(50,20)).toBeCloseTo(54.75);
  expect(trainerStamina(100,20)).toBe(100);
 });
});
