import {DEFENSES,isDefensePackage,isOffenseFormation,type Defense,type DefensePackage,type OffenseFormation} from './simulation';
// Server-only room state; clients receive projectRoom(), never the stored state.
// The transport must authenticate principals and serialize transitions.
export const plays = { offense: ['inside-run','short-pass','play-action','rpo','read-option','counter-run','reverse','end-around','jet-sweep','flea-flicker','halfback-pass','double-pass','hook-lateral','wildcat','statue-of-liberty','fake-punt','fake-field-goal','punt','field-goal','kickoff','onside-kick','extra-point','two-point'], defense: DEFENSES } as const;
export type Side = keyof typeof plays;
export type Play = typeof plays[Side][number];
type Picks = Partial<Record<Side,Play>>;
export type Room = {
  version: number; round: number; phase: 'selection'|'locked';
  deadline: number; seats: Record<Side,string>; picks: Picks;
  receipts: Record<Side,string|undefined>;
  offenseOptions?: readonly Play[];
  defenseOptions?: readonly Defense[];
  timeoutChoices?: Readonly<Record<Side,Play>>;
  /** Step 102: the defensive coach's personnel package; absent = the situational one. */
  defensePackage?: DefensePackage;
  /** Step 115: the offensive coach's formation; absent = Auto (situational). */
  offenseFormation?: OffenseFormation;
  /** Step 117: the offensive coach turned QB audibles off for this call (default on). */
  audiblesOff?: true;
};
export type Command = { round: number; requestId: string; play: string; defensePackage?: string; offenseFormation?: string; audibles?: boolean };
const sides: Side[] = ['offense','defense'];
const fallback: Record<Side,Play> = {offense:'inside-run',defense:'zone'};
export function openRoom(seats: Record<Side,string>, now: number, duration = 20000, round = 1): Room {
  if (!seats.offense || !seats.defense || seats.offense === seats.defense) throw new Error('INVALID_SEATS');
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(duration) || duration < 1000 || duration > 120000 || !Number.isSafeInteger(now+duration) || !Number.isSafeInteger(round) || round < 1) throw new Error('INVALID_CLOCK');
  return {version:0,round,phase:'selection',deadline:now+duration,seats:{...seats},picks:{},receipts:{offense:undefined,defense:undefined}};
}
function getSide(room: Room, principal: string): Side | undefined {
  return sides.find(side => room.seats[side] === principal);
}
export function expireRoom(room: Room, now: number): Room {
  if (room.phase !== 'selection' || !Number.isSafeInteger(now) || now < room.deadline) return room;
  return {...room,version:room.version+1,phase:'locked',picks:{offense:room.picks.offense??room.timeoutChoices?.offense??room.offenseOptions?.[0]??fallback.offense,defense:room.picks.defense??room.timeoutChoices?.defense??fallback.defense}};
}
export function choosePlay(room: Room, principal: string, command: Command, now: number): Room {
  const side=getSide(room,principal);
  if (!side) throw new Error('NOT_SEATED');
  if (!command || command.round !== room.round) throw new Error('STALE_ROUND');
  if (typeof command.requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(command.requestId)) throw new Error('INVALID_REQUEST');
  if (!((side==='offense'?(room.offenseOptions??plays.offense.slice(0,2)):(room.defenseOptions??plays.defense)) as readonly string[]).includes(command.play)) throw new Error('INVALID_PLAY');
  if (command.defensePackage !== undefined && (side !== 'defense' || !isDefensePackage(command.defensePackage))) throw new Error('INVALID_PACKAGE');
  if (command.offenseFormation !== undefined && (side !== 'offense' || !isOffenseFormation(command.offenseFormation))) throw new Error('INVALID_FORMATION');
  if (command.audibles !== undefined && (side !== 'offense' || typeof command.audibles !== 'boolean')) throw new Error('INVALID_AUDIBLES');
  if (room.receipts[side] === command.requestId) {
    if(room.picks[side] !== command.play || side==='defense' && room.defensePackage !== command.defensePackage || side==='offense' && (room.offenseFormation !== command.offenseFormation || (room.audiblesOff===true) !== (command.audibles===false))) throw new Error('REQUEST_CONFLICT');
    return room;
  }
  if (!Number.isSafeInteger(now) || now >= room.deadline || room.phase !== 'selection') throw new Error('SELECTION_CLOSED');
  if (room.picks[side]) throw new Error('ALREADY_LOCKED');
  const picks={...room.picks,[side]:command.play as Play};
  const pkg=side==='defense'&&command.defensePackage!==undefined?{defensePackage:command.defensePackage as DefensePackage}:{};
  const form=side==='offense'&&command.offenseFormation!==undefined?{offenseFormation:command.offenseFormation as OffenseFormation}:{};
  const aud=side==='offense'&&command.audibles===false?{audiblesOff:true as const}:{};
  return {...room,...pkg,...form,...aud,version:room.version+1,picks,receipts:{...room.receipts,[side]:command.requestId},phase:picks.offense&&picks.defense?'locked':'selection'};
}
export function projectRoom(room: Room, principal?: string) {
  const side=principal===undefined?undefined:getSide(room,principal);
  return {
    version:room.version,round:room.round,phase:room.phase,deadline:room.deadline,
    side:side??null, ready:{offense:Boolean(room.picks.offense),defense:Boolean(room.picks.defense)},
    ownPlay:side?room.picks[side]??null:null,
    ownPackage:side==='defense'?room.defensePackage??null:null,
    ownFormation:side==='offense'?room.offenseFormation??null:null,
    options:side==='offense'?(room.offenseOptions??plays.offense.slice(0,2)):side==='defense'?(room.defenseOptions??plays.defense):[],
    revealed:room.phase==='locked'?{...room.picks}:null,
    revealedPackage:room.phase==='locked'?room.defensePackage??null:null,
    revealedFormation:room.phase==='locked'?room.offenseFormation??null:null
  };
}
// Only the server simulation/settlement adapter may invoke this after processing a locked play.
// A new round retains monotonic room version and rejects old round commands.
export function nextRound(room:Room,now:number,duration=20000):Room {
  if(room.phase!=='locked') throw new Error('ROUND_NOT_LOCKED');
  return {...openRoom(room.seats,now,duration,room.round+1),version:room.version+1};
}
