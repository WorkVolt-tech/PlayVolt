// Every rule and control is worded once, here.
import type { Device } from '../client/input.ts'; import type { Status } from '../net/hosts.ts';
export const PITCH_LINE = 'Walk an island with no loading screens, alone or with three friends.';
export const CONTROLS: Record<Device, [action: string, how: string][]> = {
  keys: [['Move', 'WASD or arrow keys'], ['Attack', 'J or left click'], ['Block', 'K, Shift or right click'], ['Dodge', 'Space'], ['Sprint', 'Keep holding dodge'], ['Use waystone', 'E'], ['Map', 'M'], ['Menu', 'Esc']],
  touch: [['Move', 'Drag anywhere on the left side'], ['Attack', 'Attack button'], ['Block', 'Block button'], ['Dodge', 'Dodge button'], ['Sprint', 'Keep holding Dodge'], ['Use waystone', 'Button appears beside one'], ['Map and menu', 'Buttons at the top right']],
  pad: [['Move', 'Left stick or D-pad'], ['Attack', 'X / Square or right trigger'], ['Block', 'Left shoulder'], ['Dodge', 'A / Cross'], ['Sprint', 'Keep holding dodge'], ['Use waystone', 'Y / Triangle'], ['Map', 'View / Share'], ['Menu', 'Menu / Options']],
};
export const RULES = [
  'Push against a cliff edge for a moment to hop down. Cliffs cannot be climbed, but every road is gentle.',
  'Touch a waystone to heal, set where you wake after a fall, and add it to your travel list. You can travel only while standing at one.',
  'Tap attack three times for a combo, or hold it and let go to spin. Block just before a hit to parry.',
  'Creatures never enter towns, camps, shrines, ruins or towers.',
];
export const STATUS: Partial<Record<Status, [title: string, detail: string]>> = {
  connecting: ['Joining the room', 'This usually takes a second or two.'],
  reconnecting: ['Reconnecting', 'Your seat is saved. Trying again automatically.'],
  lost: ['Connection lost', 'We could not reach the room. Your seat is kept for five minutes.'],
  full: ['Room is full', 'Four players are already in this room.'],
  missing: ['Room not found', 'Check the code. Rooms close five minutes after everyone leaves.'],
  replaced: ['Playing somewhere else', 'This seat was opened in another tab or device.'],
};
