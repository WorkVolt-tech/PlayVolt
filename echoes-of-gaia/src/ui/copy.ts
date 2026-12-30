// Every rule and control is worded once, here.
import type { Device } from '../client/input.ts'; import { SKILLS, skillAt, type Skill } from '../sim/skills.ts'; import { ATTRS, CLASSES, specialOf, type Special } from '../sim/classes.ts'; import type { Refusal } from '../sim/progress.ts'; import type { Status } from '../net/hosts.ts';
export const PITCH_LINE = 'Walk an island with no loading screens, alone or with three friends.';
export const CONTROLS: Record<Device, [action: string, how: string][]> = {
  keys: [['Move', 'WASD or arrow keys'], ['Attack', 'J or left click'], ['Charged attack', 'Hold attack, then let go'], ['Block', 'K, Shift or right click'], ['Dodge', 'Space'], ['Sprint', 'Keep holding dodge'], ['Next weapon', 'Q'], ['Cast spells', '1, 2 and 3'], ['Hero', 'T'], ['Use waystone or help a friend', 'E'], ['Map', 'M'], ['Menu', 'Esc']],
  touch: [['Move', 'Drag anywhere on the left side'], ['Attack', 'Attack button'], ['Charged attack', 'Hold Attack, then let go'], ['Block', 'Button left of Attack, higher up'], ['Dodge', 'Button left of Attack'], ['Sprint', 'Keep holding the dodge button'], ['Next weapon', 'Button with your weapon'], ['Cast spells', 'Round buttons above Block'], ['Use waystone or help a friend', 'Button appears when close'], ['Map and menu', 'Buttons at the top right']],
  pad: [['Move', 'Left stick or D-pad'], ['Attack', 'X / Square or right trigger'], ['Charged attack', 'Hold attack, then let go'], ['Block', 'Left shoulder'], ['Dodge', 'A / Cross'], ['Sprint', 'Keep holding dodge'], ['Cast spells', 'Hold right shoulder, then X, A or B'], ['Next weapon', 'Hold right shoulder, then Y'], ['Use waystone or help a friend', 'Y / Triangle'], ['Map', 'View / Share'], ['Menu', 'Menu / Options']],
};
/** What the dodge and block buttons are called for each class, on touch screens and in the list of controls. */
const LABELS: Record<Special, [dodge: string, block: string]> = { roll: ['Roll', 'Block'], parry: ['Dodge', 'Parry'], glide: ['Glide', 'Block'], step: ['Step', 'Block'], slide: ['Slide', 'Block'], brace: ['Dodge', 'Brace'] };
export const labelsOf = (cls: number) => { const s = specialOf(cls); return s ? LABELS[s] : ['Dodge', 'Block'] as const; };
/** Controls with the words this class uses. A Thornstrider keeps holding to glide first, and sprints after landing. */
export const controlsFor = (device: Device, cls: number) => { const [d, b] = labelsOf(cls); return CONTROLS[device].map(([a, how]) => [a === 'Dodge' ? d : a === 'Block' ? b : a, how] as const); };
export const HIT = { immune: 'Immune', resisted: 'Resisted', weak: 'Weak' };
export const RULES = [
  'Push against a cliff edge for a moment to hop down. Cliffs cannot be climbed, but every road is gentle.',
  'Touch a waystone to heal, set where you wake after a fall, and add it to your travel list. You can travel only while standing at one.',
  'Red shapes on the ground show where a hit will land. Step out, or dodge through it.',
  'Tap attack three times for a combo, or hold it and let go for a charged attack. Block just before a hit to parry.',
  'You carry three weapons: one that strikes, one of magic and one that shoots. A weapon gets better the more you use it, and learns a new technique at mastery 15, 20 and 30.',
  'Each class has its own defensive move and its own way to build a combo. Both are on the You page of the Hero menu.',
  'Every level gives one skill point for magic and one point for the tree. Defeat three creatures of a region to wake its magic.',
  'Every class has its own tree: its move, combo and magic in the middle, and a branch for each weapon. There are not enough points for all of it.',
  'In the tree, everything you take must touch something you already have. Points can be taken back at any waystone, free.',
  'Magic weapons carry the element of the last spell you cast.',
  'Mana returns by itself, and faster when you land weapon hits.',
  'Magic is a circle: Verdant beats Bogglows, Ember beats Sproutcaps, Rime beats Cinderbacks, Gloam beats Rimehares.',
  'A creature that glows all over is made of its element. That element does nothing to it, but the one that beats it always works.',
  'Iron bands turn blades, arrows and bullets, so those do half. Magic goes straight through.',
  'Creatures grow stronger further from Hearthhome. Their level is shown above them.',
  'Parrying dazes a creature, and dazed creatures take extra damage. A parried orb flies back.',
  'Blocking uses stamina. If it runs out, your guard breaks.',
  'Health returns slowly once you have been out of a fight for a while.',
  'In a room, stand beside a fallen friend and hold use to bring them back.',
  'In a room, open the Room page to go straight to a friend, as long as neither of you is in a fight.',
  'Five secrets are ringed with stone. You can slide under the log or glide over it. Nothing you need is inside.',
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
// ---- classes, attributes and the tree
export const ATTR_TEXT = ['Heavier blows. Creatures are dazed sooner.', 'A surer hand. More critical hits.', 'Stronger spells and more mana.', 'Critical hits do more. Spells are ready sooner.', 'More health, and less damage taken.'];
export const CREATE = { title: 'Choose your class', lead: 'Your class decides your three weapons, your defensive move and how you grow.', old: 'Heroes now have a class. You keep your level, magic and weapon mastery, and get all your tree points back.', fixed: 'The class stays with this hero. Headgear and colours can change at any waystone.', hair: 'Headgear', weapons: 'Weapons this class carries', move: 'Move', combo: 'Combo', colours: 'Colours', turn: 'Turn around' };
/** What a class is best at, from the numbers it grows by. */
export const expertIn = (cls: number) => { const g = CLASSES[cls].grow, top = Math.max(...g); return g.every(n => n === top) ? 'Balanced in every attribute.' : `Expert in ${ATTRS[g.indexOf(top)]}.`; };
export const beginAs = (name: string) => `Begin as ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
export const NODE_KIND = { gate: 'Beginning', step: 'Step', small: 'Node', notable: 'Notable', key: 'Turning point' };
export const TREE_TEXT = {
  none: 'You earn a tree point with every level after the first.', pick: 'Choose any node to see what it does. You can plan a way to one far off.', pruneAt: 'Stand at a waystone to give it back.', pruneHeld: 'Others beyond it depend on this one.',
  far: (n: number, have: number) => `${n} ${n === 1 ? 'point' : 'points'} away. You have ${have}.`, take: (n: number) => n === 1 ? 'Take' : `Take these ${n}`, left: (n: number) => n === 1 ? 'tree point to spend' : 'tree points to spend', found: (n: number) => n === 1 ? '1 node found' : `${n} nodes found`,
};
/** Order in which the swap button goes through the weapons. */
export const PLACES = ['First', 'Second', 'Third'] as const;
export const SECRET = (n: number, of: number) => n ? ` ${n} of ${of} secrets found.` : '';
export const HERO_LIMIT = 'You have six heroes here. Erase one to make room for another.';
