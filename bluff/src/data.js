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
  { type:'swap_clues',          icon:'🔄', title:'Clue Swap!',       desc:'Two players swap their submitted clues.' },
  { type:'reveal_first_letter', icon:'🔍', title:'Letter Reveal!',   desc:'The first letter of the word is revealed to everyone.' },
  { type:'everyone_lies',       icon:'🃏', title:"Liar's Round!",    desc:'Everyone must give a misleading clue this round.' },
  { type:'double_votes',        icon:'⚡', title:'Double Votes!',     desc:"Each player's vote counts twice this round." },
  { type:'mute_player',         icon:'🤫', title:'Silenced!',         desc:'One random player cannot submit a clue this round.' },
  { type:'blind_round',         icon:'🙈', title:'Blind Round!',      desc:"Clue authors are hidden — you don't know who said what." },
];

export const OBJECTIVES = [
  { type:'be_suspicious',   text:'Act suspicious without getting voted out',    icon:'🎭' },
  { type:'accuse_specific', text:'Convince others to vote out the host',         icon:'🫵' },
  { type:'misleading_clue', text:'Give a clue that points away from the word',   icon:'🎯' },
  { type:'stay_quiet',      text:'Say as little as possible — stay invisible',   icon:'🤫' },
  { type:'first_accuser',   text:'Be the first person to accuse someone',        icon:'🚨' },
];


export const AVATARS=['🎭','🦊','🐙','🐺','🦁','🤖','👻','🦅','🐲','🕵️','🐯','🦈'];
export const MODES={Classic:{icon:'🎭',desc:'One secret word. One imposter.',chaos:false,roles:false,variants:false,objectives:false,wordAssist:true},Chaos:{icon:'⚡',desc:'Wild twists and hidden missions.',chaos:true,roles:true,variants:true,objectives:true,wordAssist:true},Undercover:{icon:'👁️',desc:'Related words and a Detective who can investigate.',chaos:false,roles:true,variants:true,objectives:false,wordAssist:true}};
export const BOTS=[['Alex','🦊'],['Sam','🐙'],['Jordan','🐺'],['Casey','🐸'],['Morgan','🎃'],['Taylor','👻'],['Riley','🤖'],['Drew','🦅'],['Jamie','🦁']];
export const CLUES={...EXTRA_CLUES,Piano:['keys','music','concert','Beethoven','black and white'],Lighthouse:['coast','beam','ships','rocky','keeper'],Compass:['north','direction','explorer','navigate','needle'],Telescope:['stars','lens','distance','observatory','focus'],Submarine:['deep','yellow','silent','depth','periscope'],Flamingo:['pink','one leg','tropical','wading','feathers'],Croissant:['buttery','flaky','Paris','breakfast','pastry'],Tornado:['funnel','Dorothy','Kansas','spin','shelter'],Hammock:['relax','swing','tropical','between trees','lazy'],Glacier:['ice','slow','mountains','melt','ancient'],Espresso:['coffee','strong','shot','morning','Italy'],Trampoline:['bounce','spring','jump','backyard','acrobat'],Nostalgia:['past','childhood','memory','old times','bittersweet'],Betrayal:['trust','secret','disloyal','friend','hurt'],Platypus:['bill','Australia','eggs','river','mammal'],Maze:['lost','turn','path','exit','walls'], 'Coral Reef':['ocean','colorful','fish','diving','tropical'],Firefly:['night','glow','summer','insect','light'],Tiramisu:['coffee','layers','cocoa','dessert','Italian'],Avalanche:['snow','mountain','slide','danger','slope']};
