import {EXTRA_WORD_DATA,EXTRA_CLUES} from './expandedWords.js';
export const WORD_DATA = [
  { word:'Piano',      variants:['Guitar','Violin','Keyboard'],      category:'objects' },
  { word:'Lighthouse', variants:['Watchtower','Beacon','Pier'],       category:'places'  },
  { word:'Compass',    variants:['Map','GPS','Sundial'],              category:'objects' },
  { word:'Telescope',  variants:['Binoculars','Microscope','Lens'],   category:'objects' },
  { word:'Submarine',  variants:['Boat','Ship','Torpedo'],            category:'vehicles'},
  { word:'Flamingo',   variants:['Pelican','Heron','Stork'],          category:'animals' },
  { word:'Croissant',  variants:['Baguette','Danish','Brioche'],      category:'food'    },
  { word:'Tornado',    variants:['Hurricane','Whirlpool','Vortex'],   category:'weather' },
  { word:'Hammock',    variants:['Swing','Chair','Bed'],              category:'objects' },
  { word:'Glacier',    variants:['Iceberg','Snowfield','Tundra'],     category:'geo'     },
  { word:'Espresso',   variants:['Cappuccino','Lungo','Ristretto'],   category:'drinks'  },
  { word:'Trampoline', variants:['Springboard','Mattress','Mat'],     category:'sports'  },
  { word:'Nostalgia',  variants:['Longing','Homesickness','Memory'],  category:'abstract'},
  { word:'Betrayal',   variants:['Deception','Backstab','Disloyalty'],category:'abstract'},
  { word:'Platypus',   variants:['Beaver','Otter','Echidna'],         category:'animals' },
  { word:'Maze',       variants:['Labyrinth','Puzzle','Grid'],        category:'concepts'},
  { word:'Coral Reef', variants:['Seabed','Kelp Forest','Tide Pool'], category:'places'  },
  { word:'Firefly',    variants:['Moth','Bioluminescence','Glowworm'],category:'animals' },
  { word:'Tiramisu',   variants:['Panna Cotta','Mousse','Cheesecake'],category:'food'    },
  { word:'Avalanche',  variants:['Landslide','Flood','Rockfall'],     category:'events'  },
  ...EXTRA_WORD_DATA,
];

export const CHAOS_EVENTS = [
 {type:'sudden_death',icon:'🔥',title:'Sudden Death',desc:'A tie for most votes triggers a second vote between tied suspects.',onlineOnly:true},
 {type:'mind_link',icon:'🔗',title:'Mind Link',desc:'Two innocent players can earn a bonus by voting for the same imposter.',onlineOnly:true},
 {type:'second_chance',icon:'🔍',title:'Second Chance',desc:'Imposters receive an extra reveal in Round 2.',onlineOnly:true},
 {type:'wildcard',icon:'🃏',title:'Wildcard',desc:'One player receives an additional private mission.',onlineOnly:true},
 {type:'under_pressure',icon:'🎯',title:'Under Pressure',desc:'One innocent player has 15 fewer seconds to submit each clue.',onlineOnly:true},
 {type:'immunity',icon:'🛡️',title:'Immunity',desc:'One innocent player cannot receive votes.',onlineOnly:true},
 {type:'extended_debate',icon:'⏳',title:'Extended Debate',desc:'Discussion lasts 30 seconds longer.',onlineOnly:true},
 {type:'double_reward',icon:'🎁',title:'Double Reward',desc:'Correct accusations earn double base points.',onlineOnly:true},
  { type:'swap_clues',          icon:'🔄', title:'Clue Swap!',       desc:'Two players swap their submitted clues.' },
  { type:'reveal_first_letter', icon:'🔍', title:'Letter Reveal!',   desc:'The first letter of the word is revealed to everyone.' },
  { type:'everyone_lies',       icon:'🃏', title:"Liar's Round!",    desc:'Everyone must give a misleading clue this round.' },
  { type:'quick_debate',        icon:'⏱️', title:'Quick Debate!',     desc:'Only 45 seconds to discuss before voting. Make every second count.' },
  { type:'double_votes',        icon:'⚡', title:'Double Votes!',     desc:"Legacy match: each vote counts twice.", legacy:true },
  { type:'mute_player',         icon:'🤫', title:'Silenced!',         desc:'One random player cannot submit a clue this round.' },
  { type:'blind_round',         icon:'🙈', title:'Blind Round!',      desc:"Clue authors are hidden — you don't know who said what." },
];

export const OBJECTIVES = [
  {type:'ghost',title:'Ghost',text:'Cast your vote and receive no votes',icon:'👻'},
  {type:'decoy',title:'Decoy',text:'Cast your vote and receive at least one vote',icon:'🎯'},
  {type:'field_agent',title:'Field Agent',text:'Submit both clues and cast your vote',icon:'🗂️'}
];
export const ACTIVE_CHAOS_EVENTS=CHAOS_EVENTS.filter(e=>!e.legacy&&!e.onlineOnly);


export const AVATARS=['🎭','🦊','🐙','🐺','🦁','🤖','👻','🦅','🐲','🕵️','🐯','🦈'];
export const MODES={Classic:{icon:'🎭',desc:'One secret word. One imposter.',chaos:false,roles:false,variants:false,objectives:false,wordAssist:true},Chaos:{icon:'⚡',desc:'One imposter, guaranteed twist, private +1 missions.',chaos:true,roles:true,variants:true,objectives:true,wordAssist:true},Undercover:{icon:'👁️',desc:'Related words and a Detective who can investigate.',chaos:false,roles:true,variants:true,objectives:false,wordAssist:true},Accomplice:{icon:'🐍',desc:"Find your hidden ally and protect them from votes. 5–10 players.",accomplice:true,chaos:false,roles:false,variants:false,objectives:false,wordAssist:true}};
export const BOTS=[['Alex','🦊'],['Sam','🐙'],['Jordan','🐺'],['Casey','🐸'],['Morgan','🎃'],['Taylor','👻'],['Riley','🤖'],['Drew','🦅'],['Jamie','🦁']];
export const CLUES={...EXTRA_CLUES,Piano:['keys','music','concert','Beethoven','black and white'],Lighthouse:['coast','beam','ships','rocky','keeper'],Compass:['north','direction','explorer','navigate','needle'],Telescope:['stars','lens','distance','observatory','focus'],Submarine:['deep','yellow','silent','depth','periscope'],Flamingo:['pink','one leg','tropical','wading','feathers'],Croissant:['buttery','flaky','Paris','breakfast','pastry'],Tornado:['funnel','Dorothy','Kansas','spin','shelter'],Hammock:['relax','swing','tropical','between trees','lazy'],Glacier:['ice','slow','mountains','melt','ancient'],Espresso:['coffee','strong','shot','morning','Italy'],Trampoline:['bounce','spring','jump','backyard','acrobat'],Nostalgia:['past','childhood','memory','old times','bittersweet'],Betrayal:['trust','secret','disloyal','friend','hurt'],Platypus:['bill','Australia','eggs','river','mammal'],Maze:['lost','turn','path','exit','walls'], 'Coral Reef':['ocean','colorful','fish','diving','tropical'],Firefly:['night','glow','summer','insect','light'],Tiramisu:['coffee','layers','cocoa','dessert','Italian'],Avalanche:['snow','mountain','slide','danger','slope']};
