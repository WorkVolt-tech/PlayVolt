import {SOUL} from '../combat/souls.js';
export const WSOUL_COL = { venom: '#8ae03a', thorn: '#6acc4a', gear: '#e8b050', holy: '#fff0a0', void: '#a04aff', bat: '#a066dd', bone: '#e8d8b0', ghost: '#bfd8ff', blood: '#ff2a4a', shadow: '#6a5aaa', lightning: '#ffe04a', ice: '#9fe8ff', skull: '#7aff9a', drain: '#e070e0', fire: '#ff7a2a' };
export const PAYLOAD_TXT = {
  fire: 'bursts into flame around each foe it hits and sets them burning', ice: 'freezes the foes it hits', lightning: 'chains lightning to 3 more foes',
  bat: 'releases bats that bite nearby foes', bone: 'raises bone spikes that stun', blood: 'heals you for part of the damage',
  shadow: 'strikes again a moment later', skull: 'sends a skull hunting another foe', drain: 'restores HP and mana',
  ghost: 'passes through walls and armor, and makes you untouchable for an instant',
  venom: 'leaves a poison cloud that poisons every foe in it', thorn: 'raises thorns that root foes in place', gear: 'ricochets a cog through 2 more foes',
  holy: 'calls down a pillar of light (+60% vs undead)', void: 'opens a small rift that drags foes together and bursts',
};
export const SHAPE_TXT = {
  sword: 'Finisher throws a short-range blade-sized soul slash', greatsword: 'Finisher throws a large blade-sized mid-range soul slash', axe: 'Finisher throws a spinning soul axe that comes back',
  scythe: 'Finisher reaps a full circle', daggers: 'Finisher fans out 3 soul knives', spear: 'Finisher fires a piercing lance', gauntlets: 'Finisher raises a soul pillar under the nearest foe',
  whip: 'Finisher lashes up to 3 foes at once', bow: 'Volley arrows carry the soul', crossbow: 'Every bolt carries the soul', staff: 'Every third orb carries the soul',
  wand: 'Every third spark carries the soul', glock: 'Every 4th shot carries the soul', revolver: 'Every shot carries the soul', machinegun: 'Every 6th bullet carries the soul',
  rifle: 'The last round of each burst carries the soul', bazooka: 'Rockets carry the soul and its blast is doubled',
};
export const wsoulDesc = (type, soul) => `${SOUL[soul].icon} ${SOUL[soul].name} soul — ${SHAPE_TXT[type] || 'Finisher releases the soul'}, which ${PAYLOAD_TXT[soul]}.`;
