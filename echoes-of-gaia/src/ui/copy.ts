// Every rule and control is worded once, here.
import type { Device } from '../client/input.ts'; import { SKILLS, skillAt, type Skill } from '../sim/skills.ts'; import type { Refusal } from '../sim/progress.ts'; import type { Status } from '../net/hosts.ts';
export const PITCH_LINE = 'Walk an island with no loading screens, alone or with three friends.';
export const CONTROLS: Record<Device, [action: string, how: string][]> = {
  keys: [['Move', 'WASD or arrow keys'], ['Attack', 'J or left click'], ['Charged attack', 'Hold attack, then let go'], ['Block', 'K, Shift or right click'], ['Dodge', 'Space'], ['Sprint', 'Keep holding dodge'], ['Swap weapon', 'Q'], ['Cast spells', '1, 2 and 3'], ['Hero', 'T'], ['Use waystone or help a friend', 'E'], ['Map', 'M'], ['Menu', 'Esc']],
  touch: [['Move', 'Drag anywhere on the left side'], ['Attack', 'Attack button'], ['Charged attack', 'Hold Attack, then let go'], ['Block', 'Block button'], ['Dodge', 'Dodge button'], ['Sprint', 'Keep holding Dodge'], ['Swap weapon', 'Button with your weapon'], ['Cast spells', 'Round buttons above Block'], ['Use waystone or help a friend', 'Button appears when close'], ['Map and menu', 'Buttons at the top right']],
  pad: [['Move', 'Left stick or D-pad'], ['Attack', 'X / Square or right trigger'], ['Charged attack', 'Hold attack, then let go'], ['Block', 'Left shoulder'], ['Dodge', 'A / Cross'], ['Sprint', 'Keep holding dodge'], ['Cast spells', 'Hold right shoulder, then X, A or B'], ['Swap weapon', 'Hold right shoulder, then Y'], ['Use waystone or help a friend', 'Y / Triangle'], ['Map', 'View / Share'], ['Menu', 'Menu / Options']],
};
export const RULES = [
  'Push against a cliff edge for a moment to hop down. Cliffs cannot be climbed, but every road is gentle.',
  'Touch a waystone to heal, set where you wake after a fall, and add it to your travel list. You can travel only while standing at one.',
  'Red shapes on the ground show where a hit will land. Step out, or dodge through it.',
  'Tap attack three times for a combo, or hold it and let go for a charged attack. Block just before a hit to parry.',
  'You carry two weapons. Each one gets better the more you use it, and learns a new technique at mastery 15, 20 and 30.',
  'Every level gives one skill point. Defeat three creatures of a region to wake its magic.',
  'Mana returns by itself, and faster when you land weapon hits.',
  'Magic is a circle: Verdant beats Bogglows, Ember beats Sproutcaps, Rime beats Cinderbacks, Gloam beats Rimehares.',
  'Creatures grow stronger further from Hearthhome. Their level is shown above them.',
  'Parrying dazes a creature, and dazed creatures take extra damage. A parried orb flies back.',
  'Blocking uses stamina. If it runs out, your guard breaks.',
  'Health returns slowly once you have been out of a fight for a while.',
  'In a room, stand beside a fallen friend and hold use to bring them back.',
  'In a room, open the Room page to go straight to a friend, as long as neither of you is in a fight.',
  'Creatures never enter towns, camps, shrines, ruins or towers.',
];
export const WEAK: [title: string, detail: string] = ['Weak connection', 'Waiting for the room to answer.'];
export const COOP_KEPT = 'Your co-op hero is kept for this browser until you stay away for 90 days. No account needed.';
export const placeHeld = (code: string) => `You still have a place in room ${code}. A hero can be in one room at a time.`;
export const COOP_ERROR = { busy: 'Too many new rooms from this connection. Wait a minute and try again.', offline: 'Could not reach the co-op server. Check your connection and try again.' };
export const cannotMeet = (name: string) => `You cannot go to ${name} right now. Wait until neither of you is in a fight.`;
export const STATUS: Partial<Record<Status, [title: string, detail: string]>> = {
  connecting: ['Joining the room', 'This usually takes a second or two.'],
  reconnecting: ['Reconnecting', 'Your seat is saved. Trying again automatically.'],
  lost: ['Connection lost', 'We could not reach the room. Your hero is safe. Try again when you are back online.'],
  full: ['Room is full', 'Four players are already in this room.'],
  missing: ['Room not found', 'Check the code. A room closes when everyone has left it, or after half an hour with nobody connected.'],
  replaced: ['Playing somewhere else', 'Your hero was opened in another tab or room.'],
  idle: ['You were away a while', 'Your hero left the island so nothing could happen to them. Nothing is lost.'],
  old: ['There is a newer version', 'Reload the page to keep playing with your friends.'],
};
/** Why a skill cannot be raised yet. short: points still missing in that element. */
export const refusalText = (why: Refusal, s: Skill, short: number) => ({ full: 'Highest rank', asleep: 'Asleep', depth: `${short} more ${short === 1 ? 'point' : 'points'} here first`, first: s.req ? `Learn ${SKILLS[skillAt(s.req)].name} first` : '', points: 'No points left' })[why];
