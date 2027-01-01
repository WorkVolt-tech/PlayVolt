// Every rule and control is worded once, here.
import type { Act, Kind } from '../client/binds.ts'; import { specialOf, type Special } from '../sim/styles.ts'; import type { Family, Way } from '../sim/weapons.ts'; import type { Status } from '../net/hosts.ts';
export const PITCH_LINE = 'Walk an island with no loading screens, alone or with three friends.';
/** Touch controls are where they are. Keys and buttons are up to the player. */
export const TOUCH: readonly [action: string, how: string][] = [['Move', 'Drag anywhere on the left side'], ['Attack', 'Attack button'], ['Charged attack', 'Hold Attack, then let go'], ['Block', 'Button left of Attack, higher up'], ['Dodge', 'Button left of Attack'], ['Sprint or gallop', 'Keep holding the dodge button'], ['Ride and get off', 'Your animal, under your health'], ['Next weapon', 'Button with your weapon'], ['Cast spells', 'Round buttons above Block'], ['Use waystone, forge or chest, or help a friend', 'Button appears when close'], ['Map and menu', 'Buttons at the top right']];
/** What each action is called on the controls page. */
export const ACTIONS: Record<Act, string> = { up: 'Move up', left: 'Move left', down: 'Move down', right: 'Move right', attack: 'Attack', block: 'Block', dodge: 'Dodge', use: 'Use or help a friend', swap: 'Next weapon', s1: 'Spell 1', s2: 'Spell 2', s3: 'Spell 3', ride: 'Ride and get off', map: 'Map', hero: 'Hero and gear', notes: 'Journal', shift: 'Hold for second buttons' };
/** A newer version is on the website. */
export const UPDATE = { ready: 'New version ready', go: 'Update', later: 'Later', keeps: 'The page loads again and you carry on from here. Your hero is saved first.', pad: 'See Info in the menu', version: (v: string) => `Version ${v}`,
  hold: { fight: 'Finish the fight first.', delve: 'Leave the Ringworks first, so you keep your place.', visit: 'It will be offered once you leave, because nothing here is saved.', unsaved: 'This browser is blocking storage, so loading the page again would lose this journey.' } };
export const BINDS = {
  tabs: { keys: 'Keyboard', pad: 'Controller', touch: 'Touch' }, how: { keys: 'Choose a key to change it. Mouse buttons work too.', pad: 'Choose a button to change it. The left stick always moves you.' },
  hold: 'Hold attack and let go for a charged attack. Keep holding the dodge key to sprint or gallop.', fixed: { keys: 'Esc always opens the menu.', pad: (n: string) => `${n} always opens the menu. In menus, the bottom button chooses and the right one goes back.` },
  wait: (kind: Kind, what: string, old: string | null) => `Press a ${kind === 'keys' ? 'key or mouse button' : 'button'} for ${what}.${old ? ` Press ${old} again to remove it.` : ''}`, cancel: (kind: Kind, menu: string) => kind === 'keys' ? 'Cancel (Esc)' : `Cancel (${menu})`, add: 'Add',
  set: (what: string, key: string, from?: string, got?: string) => `${what} is now on ${key}.${from ? got ? ` ${from} moved to ${got}.` : ` ${from} no longer uses it.` : ''}`, removed: (what: string, key: string) => `${key} removed from ${what}.`, same: 'Nothing changed.',
  no: { reserved: 'That key is needed by the browser or the menu. Choose another one.', last: (who: string) => `That is the only one ${who} has. Give ${who} another first.`, shift: 'That button is held to reach the second buttons. Change it in its own row.' },
  reset: { keys: 'Reset keyboard', pad: 'Reset controller' }, sure: 'All of your own choices here will be replaced.', keep: 'Keep mine', done: 'Back to the original controls.', saved: 'Saved on this device.', unsaved: 'This browser is blocking storage, so your choices last until you close the page.',
};
/** What the dodge and block buttons are called for each defensive move, on touch screens and in the list of controls. */
const LABELS: Record<Special, [dodge: string, block: string]> = { roll: ['Roll', 'Block'], parry: ['Dodge', 'Parry'], glide: ['Glide', 'Block'], step: ['Step', 'Block'], slide: ['Slide', 'Block'], brace: ['Dodge', 'Brace'], long: ['Roll', 'Block'] };
/** On touch screens the block button says what blocking does with the weapon in hand. */
export const guardLabel = (cls: number, way: Way) => way === 'magic' ? 'Field' : way === 'shot' ? 'Counter' : labelsOf(cls)[1];
/** How each kind of weapon blocks. */
export const GUARD: Record<Way, string> = {
  strike: 'Blocking stops hits from the front and costs stamina. Block just before a hit to parry it and daze the attacker.',
  magic: 'Blocking raises a force field all around you. Hits cost mana and a little health. Without mana, your health pays. Raise it just before a hit and the hit costs nothing and bursts back.',
  shot: 'Blocking shoots back at whatever hits you from the front, up to three times before you have to reload. Heavy attacks take two shots. Raise it just before a hit to daze the attacker, and your next shot does double damage.',
};
export const loadsText = (n: number) => `${n} of 3 counter shots ready`;
export const labelsOf = (cls: number) => { const s = specialOf(cls); return s ? LABELS[s] : ['Dodge', 'Block'] as const; };
/** Controls with the words for the move in use. With Windborne you keep holding to glide first, and sprint after landing. */
export const controlsFor = (cls: number) => { const [d, b] = labelsOf(cls); return TOUCH.map(([a, how]) => [a === 'Dodge' ? d : a === 'Block' ? b : a, how] as const); };
export const HIT = { immune: 'Immune', resisted: 'Resisted', weak: 'Weak' };
/** What the journal says once the last verse is over, for each ending. */
export const ENDING = [['Gaia sings', 'The song is back in the ground, the trees and the kettle. The sea takes one step a year, and the island keeps count with her.'], ['Gaia rests', 'She sleeps, and the shore stays where it is. People speak a little more softly now, and look after the quiet for her.'], ['Everyone carries the song', 'Forty voices, a little each, every day. It is flat, and late, and it has not stopped once.']] as const;
/** Notice boards. */
export const BOARD = { of: (n: string) => `Notices at ${n}`, short: 'Read', long: 'Read the notices', room: (n: number) => n ? `You can take ${n} more` : 'You carry three jobs already', take: 'Take the job', on: 'Taken', done: 'Done today', drop: 'Give up', kind: 'Job', fine: 'There are three new jobs here every day. You are paid the moment a job is done, wherever you are. A job you have taken stays yours after the day ends.' };
export const RULES = [
  'Push against a cliff edge for a moment to hop down. Cliffs cannot be climbed, except on a giant hare, but every road is gentle and every hollow has a path out.',
  'Touch a waystone to heal, set where you wake after a fall, and add it to your travel list. You can travel only while standing at one.',
  'Red shapes on the ground show where a hit will land. Step out, or dodge through it.',
  'Iron that glows shrugs off most of a blow. Lead whoever wears it through cold water and the iron cracks.',
  'Your journal shows what to do next. The gold arrow at the edge of the screen points to the quest you follow, and people with something to say have a gold mark over their name.',
  'Echoes are rings of light on the ground. Step into one and listen.',
  'Villages and camps have a notice board with three small jobs a day. You are paid as soon as a job is done.',
  'Elders are the large creatures of the story. They cannot be interrupted at first, stamp when you stay close, and call others as they weaken.',
  'With friends, everyone has their own story. Fights and places count for everyone nearby who is at that step. Conversations are yours alone.',
  'Tap attack three times for a combo, or hold it and let go for a charged attack. Block just before a hit to parry.',
  'Each kind of weapon blocks in its own way: striking weapons guard, magic raises a force field and shooting weapons shoot back. Swap weapons to change how you block.',
  'Every hero can use every weapon. You carry three, in any mix you like. A weapon gets better the more you use it, and learns a new technique at mastery 15, 20 and 30.',
  'A weapon that lags behind your best one is learned up to three times as fast, and faster still if you know another of its family.',
  'Attacks never cost stamina. A light weapon makes dodging cheaper. A heavy one guards better, but gives stamina back more slowly while you attack.',
  'You use one defensive move and one combo at a time, in any mix. You begin with a roll and Weaving. Change them on the You page, any time you are not in a fight.',
  'Every other move can be learned in two ways: with a point in the tree, or from somebody in Hearthhome who asks to see it once you are level 5. Combos are learned in the tree.',
  'Every level gives two points, and the end of each chapter one more. They all go into one tree, which holds magic, weapon skills and everything else. Defeat three creatures of a region to wake its magic.',
  'The tree is one web for every hero. Six branches lead out from the middle: Magic, Might, Agility, Finesse, Survival and Defense. Between them lie mixed paths, such as Spellblade or Druid. Nobody has points for more than a fifth of it, or for more than two keystones.',
  'Small nodes, spells and lasting skills can be raised with more points. A node can also make others stronger, even far across the tree. Choose one to see lines to everything it works with.',
  'In the tree, everything you take must touch something you already have. Points can be taken back at any waystone. Below level 10 that is free, and once more after that. Later it costs scraps.',
  'Magic weapons carry the element of the last spell you cast.',
  'Mana returns by itself, and faster when you land weapon hits.',
  'Magic is a circle: Verdant beats Bogglows, Ember beats Sproutcaps, Rime beats Cinderbacks, Gloam beats Rimehares.',
  'A creature that glows all over is made of its element. That element does nothing to it, but the one that beats it always works.',
  'Iron bands turn blades, arrows and bullets, so those do half. Magic goes straight through.',
  'Creatures grow stronger further from Hearthhome. Their level is shown above them.',
  'Dazed creatures take extra damage. A parried orb flies back.',
  'Guarding uses stamina, and your guard breaks when it runs out. A force field uses mana, which does not return while it is up. Counter shots reload one at a time while you are not blocking.',
  'Health returns slowly once you have been out of a fight for a while.',
  'In a room, stand beside a fallen friend and hold use to bring them back.',
  'In a room, open the Room page to go straight to a friend, as long as neither of you is in a fight.',
  'Defeated creatures sometimes leave gear and materials. Walk over them to pick them up. In a room, everyone finds their own.',
  'Gear shows on your hero. Six rarities, from common to mythic: the better ones have more bonuses, and legendary ones a power.',
  'Salvage what you do not need for materials. Use them at the forge in Hearthhome to make, improve and renew gear, and to set gems.',
  'The chest in Hearthhome keeps what does not fit in your bag. It belongs to this hero alone.',
  'A creature with a glowing heart can be tamed. Beat it, then use a charm while it kneels. You start with one charm and can make more at the forge.',
  'A companion fights beside you and grows with you. If it falls you have a minute to help it up, and then it is gone forever.',
  'Wild animals can be tamed and ridden once you have a charm and a saddle. Each is faster than sprinting and has a trick of its own. Fights are always on foot.',
  'Five secrets are ringed with stone. Slide under the log with Underneath, or glide over it with Windborne. Anyone can learn either. Nothing you need is inside.',
  'Creatures never enter towns, camps, shrines, ruins or towers.',
];
/** Found in the world. */
export const FOUND = { full: 'Your bag is full', fullSub: (n: number) => `It holds ${n} pieces. What you leave stays for three minutes` };
export const SPOT = { forge: 'Forge', chest: 'Chest', stable: 'Stable' } as const, SPOT_LONG = { forge: 'Use the forge', chest: 'Open your chest', stable: 'Visit the stable' } as const;
/** The Ringworks, and whatever lies under other places later. */
export const DELVE = {
  look: 'New: look at the Ringworks', pick: 'You are a level 16 adventurer beside the hatch, with the key. Every weapon is in your bag and all your points are unspent, so build whatever you like. Nothing from this visit is saved.', alone: 'Alone', friends: 'With friends', company: 'Who is coming', opens: 'This opens a room where everyone is a level 16 adventurer. Share its code from the menu, under Room.', guest: (code: string) => `Room ${code} is a visit to the Ringworks. Everyone is a level 16 adventurer with every weapon, and builds their own way.`, back: (code: string) => `Return to your visit in room ${code}`, visit: 'This is a visit with a ready-made hero. Nothing here is saved, and your own journey is untouched.', enter: 'Go to the hatch',
  use: { hatch: ['Go down', 'Climb down into the Ringworks'], stair: ['Climb out', 'Climb up to Hearthhome'], lift: ['Ride up', 'Ride the chains up to Hearthhome'], lever: ['Pull', 'Pull the lever'], coffer: ['Open', 'Open the chest'], lamp: ['Rest', 'Rest at the lamp'] } as const,
  shut: ['The hatch is locked', 'Oda in Hearthhome has the key. Finish the main story first, then talk about the ring that hums'] as const, kept: 'Guarded',
  levers: [['The bellows breathe', 'One of two locks on the Ring Hall'], ['The trough runs', 'One of two locks on the Ring Hall'], ['The slag drains', 'One of two locks on the Proving Hall'], ['The loft wakes', 'One of two locks on the Proving Hall'], ['A short way back', 'The stair and the Ring Hall are now joined']] as const, both: 'The gate to the next hall is open',
  lamp: ['Lamp lit', 'You wake here if you fall. Rest here to heal'] as const, rested: 'Rested', open: ['The lift is free', 'Ride the chains up, or stay and look around', 'The way opens'] as const,
  crack: 'Cracked', reheat: 'She glows again', hot: ['Too hot to bite', 'Lead it through cold water to crack the iron'] as const, boss: 'The first ladle, still hot', change: 'She burns hotter', secret: 'Hidden room',
  map: 'Nobody drew a map of this place. You are making one as you walk.', home: (lit: boolean) => lit ? 'Return to the lamp' : 'Return to the stair', fell: (lit: boolean) => lit ? 'by the lamp' : 'by the stair', sum: (n: number, of: number) => `${n} of ${of} hidden rooms found.`,
};
/** Kindred and companions. */
export const KIN = {
  kneels: ['It kneels before you', 'Stand beside it and use a charm to tame it'] as [string, string], shy: ['It ran away', 'The charm is used up. Better charms fail less often'] as [string, string],
  tamed: (n: string, here: boolean): [string, string] => [n, here ? 'Your new companion' : 'Tamed. Waiting for you in the stable in Hearthhome'],
  felled: (n: string): [string, string] => [`${n} has fallen`, 'You have a minute. Stand beside it and hold use'], lost: (n: string): [string, string] => [`${n} is gone`, 'You could not help it in time'],
  use: (charm: string, chance: number) => `Use a ${charm}, ${chance}% chance`, needs: (charm: string) => `You need a ${charm} for this one. Make it at the forge`, fullStable: 'Your stable is full. Set one free in Hearthhome first',
  none: 'You have no companion yet.', most: (lv: number) => `Works up to level ${lv}`, capped: 'As experienced as you are. It grows when you do.', fallen: (n: string, s: number) => `${n} has fallen. ${s} seconds left to help it up.`, away: 'Go to Hearthhome to change companions.', fight: 'Not during a fight.',
  how: ['About one creature in fifteen carries a glowing heart. Only those can be tamed.', 'Beat it, and it kneels for ten seconds instead of falling.', 'Stand beside it and use a charm. If it fails, the charm is gone and the creature runs away.', 'One companion walks at your side. Five more can wait in the stable in Hearthhome.', 'It learns from fights beside you, up to your own level.', 'If it falls, stand beside it and hold use within a minute. After that it is gone forever.'],
};
/** Animals to ride. */
export const HERDS = {
  tamed: (saddle: boolean, /** Empty on touch screens. */ key: string) => saddle ? `Yours to ride. ${key ? `Press ${key}` : 'Tap its picture under your health'} to get on` : 'Yours to ride, once you have made a saddle at the forge',
  use: (animal: string, charm: string, chance: number) => `${animal}: use a ${charm}, ${chance}% chance`, needs: (animal: string, charm: string) => `${animal}: you need a ${charm}. Make it at the forge`, full: 'You have no room for another animal. Set one free first',
  none: 'You have no animal to ride yet.', noSaddle: 'You need a saddle. Make one at the forge in Hearthhome.', saddle: 'One saddle fits every animal, and you keep it.', got: 'You have one. It fits every animal.', fight: 'Not during a fight.',
  how: ['Wild animals graze all over the island. They run from anyone who sprints or fights nearby.', 'Walk up to one and use a charm. If it fails, the charm is gone and so is the animal, for ten minutes.', 'Make a saddle at the forge once. It fits every animal.', 'Hold dodge to gallop. That costs no stamina.', 'Attacking, blocking or casting gets you off. A heavy hit throws you.'],
};
export const GEAR = {
  kinds: ['headgear', 'chest piece', 'cloak', 'gloves', 'boots'],
  away: { forge: 'Go to the forge in Hearthhome to make things.', work: 'Go to the forge in Hearthhome to work on your gear.', chest: 'Go to the chest in Hearthhome to move things.', beasts: '' },
  empty: 'Nothing here yet. Creatures leave gear when they fall, and you can make your own at the forge in Hearthhome.', pick: 'Choose a piece to see what it does.', pickWork: 'Choose a piece to work on.', fight: 'You cannot change gear during a fight.',
  clear: (n: number, scraps: number) => n ? `${n} ${n === 1 ? 'piece' : 'pieces'} for ${scraps} scraps or more. Anything kept safe stays, and set gems come back.` : 'Nothing of this kind to salvage.', full: 'Your bag is full.', short: 'You need more materials. Salvage gear to get them.', level: (n: number) => `It will be level ${n}, like you.`,
  noGems: 'No gems yet. Creatures sometimes leave them.', setGem: 'Set a gem', chest: 'Your chest is empty.',
};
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
  behind: ['The co-op server is being updated', 'Your hero is safe. Try again in a minute or two. Solo play works in the meantime.'],
  newer: ['The co-op server is being updated', 'Your hero was last played in a newer version than this server runs, so it is left exactly as it is. Try again in a few minutes.'],
  visit: ['A visit to the Ringworks', 'Everyone in this room plays a ready-made hero. Go back and join with the code.'],
};
/** What differs in a visit, where no hero is kept. */
export const TRIP_STATUS: Partial<Record<Status, [title: string, detail: string]>> = {
  lost: ['Connection lost', 'We could not reach the room. Your place is held for five minutes. Try again when you are back online.'],
  idle: ['You were away a while', 'Your place in the visit is held for five minutes.'],
  missing: ['This visit is over', 'A visit ends when everyone has left it, or after half an hour with nobody connected.'],
};
/** Why a skill cannot be raised yet. short: points still missing in that element. */
// ---- moves, combos, attributes and the tree
export const ATTR_TEXT = ['Heavier blows. Creatures are dazed sooner.', 'A surer hand. More critical hits.', 'Stronger spells and more mana.', 'Critical hits do more. Spells are ready sooner.', 'More health, and less damage taken.'];
/** Shown once to a hero from an older version. */
export const BACK = { title: 'Welcome back', free: 'There are no classes any more. Every hero is an adventurer who can learn anything, and yours has kept what it earned.', later: 'Moves, combos and the skill tree have changed. Your hero has kept what it earned.', one: 'The skill tree has a new shape. Your hero has kept every node.', news: ['There are twelve classes now. Each is a tree of its own, on its own page, and ends in a signature power. A hero can hold two.', 'Six attribute branches now offer four weapons each. Eight elements have their own magic paths and belong to no class.'], ranks: 'Small nodes can now be raised up to three times, and nodes make other nodes stronger.', left: (n: number) => `You have ${n} ${n === 1 ? 'point' : 'points'} to spend.`,
  kept: (lv: number) => `Level ${lv}, weapon mastery, magic, gear, companions and quests are as you left them.`, fights: (move: string, combo: string) => `You still know ${move} and ${combo}, and can now learn all the others.`, points: (n: number) => `The skill tree is a new one, shared by everybody. What you had put into the old one is yours to spend again: ${n} ${n === 1 ? 'point' : 'points'} in all.`, look: 'There are new faces, hair and clothes. You can change yours once for free, under Hero, You.', spend: 'Open the tree', on: 'Play on' };
export const OLDER_LOOK = 'Open a hero from version 0.19.0';
export const AHEAD = (n: number) => `${n === 1 ? 'A hero' : `${n} heroes`} on this device ${n === 1 ? 'was' : 'were'} saved by a newer version of the game. ${n === 1 ? 'It is' : 'They are'} safe. Load this page again to play ${n === 1 ? 'it' : 'them'}.`;
export const CREATE = { looks: 'Who are you?', lead: 'Looks only. None of these choices makes a hero stronger or weaker, and all can be changed at any waystone.', title: 'Choose your first weapon', what: 'You set out as an adventurer. How you fight is yours to find out: every weapon, every move and the whole tree are open to every hero.', old: 'You keep your level, magic and weapon mastery.', first: 'This one comes to hand first. You carry the other two as well, and find, buy or forge the rest.', then: 'As you grow', grows: ['Learn new moves and combos, from the tree or from people: parry, glide, slide, step back, brace or roll further.', 'Get better with a weapon by using it.', 'Wake two kinds of magic in each region.'], ready: 'Verdant magic is awake from the start.', turn: 'Turn around', next: 'Next: your weapon', back: 'Back to looks', doing: { stand: 'Stand', run: 'Run', strike: 'Strike' } } as const;
/** Everything about how a hero looks. */
export const LOOKS = { label: 'Looks', parts: ['Body', 'Hair', 'Face', 'Clothes'], rows: { sex: 'Body', build: 'Build', skin: 'Skin', hair: 'Hairstyle', tint: 'Hair colour', eyes: 'Eyes', mark: 'Marks', beard: 'Beard', outfit: 'Clothes', dye: 'Colours', extra: 'Something of your own' },
  skins: ['Porcelain', 'Fair', 'Golden', 'Tan', 'Brown', 'Deep'], tints: ['Black', 'Brown', 'Chestnut', 'Gold', 'Pale blond', 'Red', 'Silver', 'Blue', 'Violet'], eyes: ['Blue', 'Green', 'Brown', 'Amber', 'Violet'],
  any: 'Surprise me', undo: 'Undo', keep: 'Keep this look', once: 'Heroes have been redrawn, and yours was matched as closely as we could. You can change everything here once, wherever you are.', away: 'Looks can be changed at any waystone.', news: ['Your hero has a new look', 'Change it once for free: Hero menu, You'], under: 'Clothes show wherever you wear no gear.' } as const;
/** Defensive moves and combos. */
export const ART = { title: { move: 'Defensive move', combo: 'Combo' }, start: 'Where everyone begins', gift: 'Gift', hero: 'Adventurer', use: 'Use it', now: 'In use', fight: 'You cannot change this during a fight.', needs: (move: string) => `It only builds while you use ${move}.`, teaches: (name: string, text: string) => `You learn ${name}: ${text[0].toLowerCase()}${text.slice(1)}. No point needed.`, taught: 'Learned, and in use. Change it under Hero, You',
  learn: (branch: string, far: number, have: number, by: string | undefined, lv: number) => `Learn it in the ${branch} branch of the tree, ${far} ${far === 1 ? 'point' : 'points'} away. You have ${have}.${by ? ` Or let ${by} teach you, from level ${lv}.` : ''}`,
  better: (name: string, on: boolean) => on ? `Makes ${name} better, which you are using.` : `Works while you use ${name}.` } as const;
export const BEGIN = 'Begin the adventure';
export const NODE_KIND = { gate: 'Move', step: 'Step', small: 'Node', notable: 'Notable', key: 'Keystone', spell: 'Spell', feat: 'Signature power' };
export const TREE_TEXT = {
  none: 'You earn two points with every level, and one at the end of each chapter.', ends: 'Ends in', hits: (n: number) => n ? '' : 'Nothing in the tree fits that.', start: 'Start', of: (one: string, i: number, n: number) => `${one} ${i} of ${n}`, zones: [{ name: 'Classes', one: 'Class', text: 'Each class is a tree of its own. Open one to see it. You can follow one or mix several: nothing locks you in.' }, { name: 'Attributes', one: 'Attribute', text: 'What your body and your weapons can do. They belong to no class.' }, { name: 'Magic', one: 'Element', text: 'Magic belongs to everyone. No element is tied to a class.' }],
  back: { sure: (n: number) => n ? `All your points come back, for ${n} scraps. You can spend them again at once.` : 'All your points come back, and this time it is free. You can spend them again at once.', all: (n: number) => n ? `Take all points back for ${n} scraps` : 'Take all points back', one: (n: number) => n ? `Give back for ${n} scraps` : 'Give back', poor: (n: number) => `You have ${n} scraps.`, at: (n: number) => n ? 'Stand at a waystone to do this.' : 'Stand at a waystone to do this. It is free.', once: 'Below level 10 it is always free. After that the first time is free.' }, pick: 'Choose any node to see what it does. You can plan a way to one far off.', pruneAt: 'Stand at a waystone to give it back.', pruneHeld: 'Others beyond it depend on this one.',
  far: (n: number, have: number) => `${n} ${n === 1 ? 'point' : 'points'} away. You have ${have}.`, full: { key: 'You have two keystones, the most a hero can hold. Give one back first.', feat: 'You have two signature powers, the most a hero can hold. Give one back first.' }, learn: (n: number) => `Learn for ${n} ${n === 1 ? 'point' : 'points'}`, take: (n: number) => n === 1 ? 'Take' : `Take these ${n}`, raise: 'Raise', top: 'Highest rank', rank: (r: number, of: number) => `Rank ${r} of ${of}`, next: 'Next rank:',
  magic: 'Magic belongs to everyone. It lies around the start and is tied to no class. Choose a spell to learn it and put it in a quick slot. Each further point makes it stronger. Choosing it also shows which other nodes strengthen it.', asleep: (el: string, n: number, where: string) => `${el} magic is asleep. Defeat ${n} more in ${where} to wake it.`, short: (what: string, n: number) => `Put ${n} more ${n === 1 ? 'point' : 'points'} into ${what} first.`, grown: (n: number, of: number) => `${n} of ${of} points taken here.`, spell: (mp: number, s: number) => `${mp} mana, ready again in ${s} ${s === 1 ? 'second' : 'seconds'}.`, beats: (el: string, foe: string) => `${el} is strong against ${foe}.`,
  from: 'Made stronger by', to: 'Makes stronger', each: (by: string, r: number) => `+${by} a point${r ? ', active' : ''}`, strong: (k: string) => `${k} stronger through other nodes`, slots: 'Cast it with', left: (n: number) => n === 1 ? 'point to spend' : 'points to spend', found: (n: number) => n === 1 ? '1 node found' : `${n} nodes found`,
};
/** Order in which the swap button goes through the weapons. */
export const CARRY = { have: 'Choose where to carry it.', none: 'You do not have one. Find, buy or forge it.', order: 'Your swap button goes through the three in this order.', where: 'Carry it as your' } as const;
/** What the weight of a weapon means in a fight. The second line only for striking weapons, which guard with stamina. */
export const WEIGHT_TEXT = [['Dodging costs 15% less stamina.', 'Blocked blows cost 10% more.'], ['Dodging and blocking cost the usual stamina.', ''], ['Dodging costs 5% more stamina, and it returns a quarter slower while you attack.', 'Blocked blows cost 20% less.']] as const;
/** Families under the name players see: 'Heavy' would read like the weight. */
export const FAMILY: Record<Family, string> = { Blades: 'Blades', Heavy: 'Great arms', Reach: 'Long arms', Bows: 'Bows', Firearms: 'Firearms', Channels: 'Channels' };
export const ARMS = { from: 'Where its strength comes from', parts: ['Attributes', 'Mastery', 'Tree', 'Gear'], plenty: 'The tree adds more than 100% here. Everything beyond that counts half.', held: 'Carried', bag: 'In your bag', rest: 'Others', gold: 'At mastery 30 your finishing blows also leave an edge of gold that others can see.' } as const;
export const PLACES = ['First', 'Second', 'Third'] as const;
export const SECRET = (n: number, of: number) => n ? ` ${n} of ${of} secrets found.` : '';
export const HERO_LIMIT = 'You have six heroes here. Erase one to make room for another.';
/** Villagers. */
export const TALK = { next: 'Next', skip: 'Skip', bye: 'Goodbye', to: (n: string) => 'Talk to ' + n, short: 'Talk', listen: 'Listen to the echo', hear: 'Listen', on: 'Go on', yes: "I'll help", no: 'Not now' };
/** Those who speak without standing there. */
export const VOICE = { gaia: ['Gaia', 'The voice of the island'], tell: ['An echo', ''], past: 'Long ago' } as const;
export const JOURNAL = { chapter: (n: number) => `Chapter ${n}`, kind: (ch: number) => ch > 0 ? 'Main story' : ch < 0 ? 'Lesson' : 'Side quest', follow: 'Follow', following: 'Following', none: 'Nothing is waiting for you. People around the island may know something.', past: (n: number) => n ? `Behind you (${n})` : 'Behind you', start: 'What you finish is written down here.', night: 'Wait for nightfall', rest: 'The island, for now', wait: 'The story has come as far as it goes for now.', practice: 'Practice has no story. Your own hero has a journal.' };
export const SHOP = { of: (n: string) => n.split(' ')[0] + "'s stall", today: 'Only today', always: 'Always here', sold: 'Sold', same: 'No change in your numbers', empty: 'If you wear it', against: (n: string) => `Instead of ${n}`, have: (n: number) => `You have ${n}.`, charm: (lv: number) => `For wild creatures up to level ${lv}.`, stuff: ['For forging and trade.', 'For better forging.', 'For the best pieces.'] };
// ---- the PlayVolt login and the editor
export const ACCOUNT = { open: 'Sign in with PlayVolt', title: 'PlayVolt login', why: 'The same login as your other PlayVolt games. You can play without one.', in: 'You are signed in. Heroes are still kept on this device only.', admin: 'You are signed in as an admin. Open the menu while playing and choose Admin.', sent: 'We sent you a link. Open it to confirm your account, then sign in here.', notHere: 'This private preview cannot reach the PlayVolt login. It will work once the game has its own web address.' } as const;
/** What went wrong with a login, in words that say what to do. */
export function accountError(e: unknown): string {
  const x = (e && typeof e === 'object' ? e : {}) as { code?: string; status?: number }; const known: Record<string, string> = { invalid_credentials: 'That email and password do not match. Try again.', email_not_confirmed: 'Confirm your account first, with the link in the email we sent.', user_already_exists: 'There is already an account with this email. Sign in instead.', weak_password: 'Choose a longer password.', email_address_invalid: 'Check the email address.', over_email_send_rate_limit: 'Too many emails were sent just now. Try again in an hour.' };
  return known[x.code ?? ''] ?? (x.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'The login did not answer. Check your connection and try again.');
}
export const ADMIN = { kept: 'Changes apply at once and are saved with this hero.', fleeting: 'Changes apply at once. Nothing from this visit is saved.', arts: 'Learned if needed, without a point.', free: 'Without limits, any node can be taken in any order, with no points.', limited: 'Limits are back. Anything without enough points was removed.', full: 'The bag is full. Remove something first.', beasts: 'Set a companion free on the Hero page, under Gear.', story: 'Finishing a quest also finishes the ones before it. Rewards are not given.' } as const;

