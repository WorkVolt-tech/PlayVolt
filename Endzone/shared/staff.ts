// Provisional P13 balance. Virtual cents only; persistence and payroll are server-owned.
export const STAFF_ROLES=['medical','physical-trainer'] as const;
export type StaffRole=typeof STAFF_ROLES[number];
export const STAFF_MAX_LEVEL=20;
export type Staff={id:string;role:StaffRole;level:number;xp:number;potential:number;salaryCents:number;contractWeeks:number;lastActivity:number};
const rules={medical:{hire:25000000,salary:12000000},'physical-trainer':{hire:18000000,salary:9000000}} as const;
function integer(n:number,min:number,max:number){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
export function staffLevel(xp:number){
 if(!integer(xp,0,19000))throw Error('INVALID_STAFF_XP');
 return Math.min(20,1+Math.floor(Math.sqrt(xp/50)));
}
export function staffOffer(role:StaffRole,level=1,potential=70,weeks=12){
 if(!STAFF_ROLES.includes(role)||!integer(level,1,20)||!integer(potential,1,100)||!integer(weeks,1,52))throw Error('INVALID_STAFF_OFFER');
 const r=rules[role],salaryCents=r.salary+Math.floor(r.salary*(level-1)/10);
 return {role,level,potential,contractWeeks:weeks,salaryCents,hireCostCents:r.hire,commitmentCents:r.hire+salaryCents*weeks};
}
export function hireStaff(id:string,role:StaffRole,existing:readonly Staff[],availableOperatingCents:number,level=1,potential=70,weeks=12){
 const offer=staffOffer(role,level,potential,weeks);
 if(!id.trim()||existing.some(s=>s.id===id||s.role===role))throw Error('STAFF_SLOT_OCCUPIED');
 if(!integer(availableOperatingCents,0,Number.MAX_SAFE_INTEGER)||availableOperatingCents<offer.commitmentCents)throw Error('INSUFFICIENT_OPERATING_BUDGET');
 const staff:Staff={id,role,level,xp:50*(level-1)**2,potential,salaryCents:offer.salaryCents,contractWeeks:weeks,lastActivity:0};
 return {staff,hireCostCents:offer.hireCostCents,reservedSalaryCents:offer.salaryCents*weeks};
}
export function advanceStaff(s:Staff,event:{ordinal:number;kind:'match-medical'|'training';units:number}):Staff{
 if(!integer(event.ordinal,1,Number.MAX_SAFE_INTEGER)||!integer(event.units,1,10))throw Error('INVALID_STAFF_ACTIVITY');
 if(event.ordinal<=s.lastActivity)return s;
 if(event.ordinal!==s.lastActivity+1)throw Error('STAFF_ACTIVITY_GAP');
 if(event.kind!==(s.role==='medical'?'match-medical':'training'))throw Error('INVALID_STAFF_ROLE_ACTIVITY');
 const xp=Math.min(18050,s.xp+Math.round(event.units*25*(.75+s.potential/200)));
 return {...s,xp,level:staffLevel(xp),lastActivity:event.ordinal};
}
export type StaffSupport={medicalLevel:number;trainerLevel:number;
 /** Franchise facility levels frozen at roster capture (P13 Step 40); absent = level 1. */
 medicalCenter?:number;gym?:number;lockerRoom?:number};
export function staffSupport(staff:readonly Staff[]):StaffSupport{
 const level=(role:StaffRole)=>Math.max(1,...staff.filter(s=>s.role===role&&s.contractWeeks>0).map(s=>{if(!integer(s.level,1,20))throw Error('INVALID_STAFF_LEVEL');return s.level;}));
 return {medicalLevel:level('medical'),trainerLevel:level('physical-trainer')};
}
export function trainerStamina(stamina:number,level:number){
 if(!integer(level,1,20)||!Number.isFinite(stamina)||stamina<1||stamina>100)throw Error('INVALID_TRAINER_SUPPORT');
 return Math.min(100,stamina*(1+(level-1)*.005));
}
