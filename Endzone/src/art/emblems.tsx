import React from 'react';
import {numberColor,type Branding,type EMBLEMS} from '../../shared/franchiseBranding';
/**
 * Team crests. Every emblem is an original drawing in one ink colour on a 96×96 shield, centred on (48,47): `d` is filled,
 * `cut` is painted back in the shield colour (eyes, seams), `line` is drawn as a stroke.
 */
type Emblem=typeof EMBLEMS[number];
type Glyph={en:string;fr:string;d?:string;cut?:string;line?:string;width?:number};
const spin=(n:number,f:(a:number)=>string)=>Array.from({length:n},(_,i)=>f(i*Math.PI*2/n)).join(' '),at=(a:number,r:number)=>`${(48+Math.sin(a)*r).toFixed(1)} ${(47-Math.cos(a)*r).toFixed(1)}`;
const disc=(x:number,y:number,r:number)=>`M${x-r} ${y}A${r} ${r} 0 1 0 ${x+r} ${y}A${r} ${r} 0 1 0 ${x-r} ${y}Z`;
export const GLYPHS:Record<Emblem,Glyph>={
 shield:{en:'Shield',fr:'Bouclier',d:'M48 23L67 31V49Q67 63 48 74Q29 63 29 49V31Z'},
 bolt:{en:'Bolt',fr:'Éclair',d:'M54 18L28 52H45L39 78 68 39H50Z'},
 star:{en:'Star',fr:'Étoile',d:'M48 19L57 39 79 42 63 57 67 79 48 68 29 79 33 57 17 42 39 39Z'},
 wing:{en:'Wing',fr:'Aile',d:'M20 30L75 20 58 40 77 37 55 57 67 53 44 77 31 57Z'},
 football:{en:'Football',fr:'Ballon',d:'M28 67Q22 38 44 26Q58 19 69 26Q74 54 53 67Q40 74 28 67Z',cut:'M37 58L60 35L62 37L39 60ZM41 48L49 56L47 58L39 50ZM47 42L55 50L53 52L45 44ZM53 36L61 44L59 46L51 38Z'},
 crown:{en:'Crown',fr:'Couronne',d:'M22 36L34 47 48 25 62 47 74 36 68 66H28ZM28 69H68V74H28Z'},
 flame:{en:'Flame',fr:'Flamme',d:'M50 18Q53 32 63 41Q72 50 68 62Q63 76 48 77Q32 76 28 62Q25 50 36 38Q37 46 42 48Q41 31 50 18Z',cut:'M49 50Q57 58 56 65Q54 72 48 72Q41 71 41 64Q41 58 49 50Z'},
 sun:{en:'Sun',fr:'Soleil',d:disc(48,47,14)+' '+spin(12,a=>`M${at(a-.13,18)}L${at(a,30)}L${at(a+.13,18)}Z`)},
 moon:{en:'Moon',fr:'Lune',d:'M57 20Q34 22 32 46Q33 70 58 74Q74 72 76 58Q66 64 57 60Q46 54 47 40Q48 28 57 20Z'},
 mountain:{en:'Mountain',fr:'Montagne',d:'M14 68L40 24 53 46 60 36 82 68Z',cut:'M40 31L48 45 43 43 39 48 35 43 32 45Z'},
 wave:{en:'Wave',fr:'Vague',d:'M18 66Q22 28 54 26Q72 26 74 42Q64 34 56 40Q50 46 56 54Q64 60 78 56V70H18Z'},
 anchor:{en:'Anchor',fr:'Ancre',line:'M48 32V74M34 41H62M24 56Q28 74 48 74Q68 74 72 56M19 61L24 54L31 59M77 61L72 54L65 59',width:6,d:disc(48,26,8),cut:disc(48,26,3.4)},
 swords:{en:'Swords',fr:'Épées',line:'M27 24L62 63M69 24L34 63M54 68L67 56M42 68L29 56M62 63L70 72M34 63L26 72',width:6},
 axe:{en:'Axe',fr:'Hache',d:'M46 24H52V78H46ZM52 28Q66 18 74 26Q78 40 72 52Q62 54 52 46ZM46 30Q38 28 34 32V42Q40 46 46 44Z'},
 hammer:{en:'Hammer',fr:'Marteau',d:'M26 24H62L72 32V44H26ZM44 44H53V78H44Z'},
 trident:{en:'Trident',fr:'Trident',line:'M48 24V78M28 32V42Q29 54 48 54Q67 54 68 42V32',width:6,d:'M48 14L56 28H40ZM28 22L35 35H21ZM68 22L75 35H61Z'},
 arrow:{en:'Arrowhead',fr:'Pointe de flèche',d:'M48 14L73 76 48 61 23 76Z'},
 target:{en:'Target',fr:'Cible',d:disc(48,47,29),cut:disc(48,47,22)+' ',line:'M48 32A15 15 0 1 0 48.1 32M48 10V30M48 64V84M11 47H31M65 47H85',width:5},
 diamond:{en:'Diamond',fr:'Diamant',d:'M32 24H64L78 42 48 76 18 42Z',cut:'M20 41H76V43.500H20ZM36 42L48 72 46 72 33 42ZM60 42L50 72 48 72 57.500 42Z'},
 spade:{en:'Spade',fr:'Pique',d:'M48 17Q54 32 68 42Q76 50 70 59Q62 66 52 59Q53 70 60 76H36Q43 70 44 59Q34 66 26 59Q20 50 28 42Q42 32 48 17Z'},
 clover:{en:'Clover',fr:'Trèfle',d:disc(48,31,12)+disc(34,49,12)+disc(62,49,12)+'M44 44H52Q51 64 60 76H36Q45 64 44 44Z'},
 gear:{en:'Gear',fr:'Engrenage',d:disc(48,47,21)+' '+spin(8,a=>`M${at(a-.22,19)}L${at(a-.16,30)}L${at(a+.16,30)}L${at(a+.22,19)}Z`),cut:disc(48,47,9)},
 rocket:{en:'Rocket',fr:'Fusée',d:'M48 13Q63 28 61 56H35Q33 28 48 13ZM34 42L24 62 35 59ZM62 42L72 62 61 59ZM41 59H55L48 80Z',cut:disc(48,36,6)},
 comet:{en:'Comet',fr:'Comète',d:disc(58,57,16)+'M44 48L18 20 50 41ZM40 60L16 40 43 52ZM58 40L40 14 66 42Z'},
 snowflake:{en:'Snowflake',fr:'Flocon',line:spin(6,a=>`M48 47L${at(a,30)}M${at(a-.42,21)}L${at(a,15)}L${at(a+.42,21)}`),width:5},
 tornado:{en:'Tornado',fr:'Tornade',line:'M22 25H74M27 36H70M34 47H66M40 58H60M45 68H55M48 77H51',width:7},
 compass:{en:'Compass',fr:'Boussole',d:'M48 12L55 40 83 47 55 54 48 82 41 54 13 47 41 40Z',cut:disc(48,47,4)},
 horseshoe:{en:'Horseshoe',fr:'Fer à cheval',line:'M34 73Q18 45 34 28Q48 17 62 28Q78 45 62 73M27 73H41M55 73H69',width:9},
 key:{en:'Key',fr:'Clé',d:disc(48,30,14)+'M44 40H52V78H44ZM52 60H64V66H52ZM52 70H60V76H52Z',cut:disc(48,30,6)},
 tree:{en:'Pine',fr:'Pin',d:'M48 14L63 34H56L69 51H60L74 68H22L36 51H27L40 34H33ZM44 68H52V79H44Z'},
 paw:{en:'Paw',fr:'Patte',d:'M48 46Q60 47 66 60Q69 73 58 73Q52 70 48 70Q44 70 38 73Q27 73 30 60Q36 47 48 46Z'+disc(26,45,7)+disc(39,31,7.500)+disc(57,31,7.500)+disc(70,45,7)},
 claw:{en:'Claw marks',fr:'Griffes',d:'M32 18Q38 46 24 74Q22 44 32 18ZM48 16Q55 46 40 78Q37 44 48 16ZM64 18Q71 46 57 74Q53 44 64 18ZM77 26Q82 46 71 64Q69 44 77 26Z'},
 bull:{en:'Bull',fr:'Taureau',d:'M14 22Q16 38 31 38Q48 32 65 38Q80 38 82 22Q88 46 67 49L60 68Q48 82 36 68L29 49Q8 46 14 22Z',cut:'M34 48L43 52 36 55ZM62 48L53 52 60 55Z'+disc(43,68,2.500)+disc(53,68,2.500)},
 ram:{en:'Ram',fr:'Bélier',d:'M38 34Q48 28 58 34L60 54 48 78 36 54Z',line:'M39 34Q22 20 17 38Q15 56 29 58Q37 54 31 45M57 34Q74 20 79 38Q81 56 67 58Q59 54 65 45',width:8,cut:'M40 46L46 49 41 51ZM56 46L50 49 55 51Z'},
 wolf:{en:'Wolf',fr:'Loup',d:'M22 16L40 31H56L74 16 73 46 66 58 55 64 48 79 41 64 30 58 23 46Z',cut:'M32 43L44 49 35 52ZM64 43L52 49 61 52ZM44 68H52L48 74Z'},
 bear:{en:'Bear',fr:'Ours',d:disc(28,29,10)+disc(68,29,10)+'M48 24Q74 25 73 49Q71 74 48 76Q25 74 23 49Q22 25 48 24Z',cut:disc(37,45,3.500)+disc(59,45,3.500)+'M48 54Q62 55 60 64Q56 71 48 71Q40 71 36 64Q34 55 48 54Z',line:''},
 cat:{en:'Big cat',fr:'Félin',d:'M23 20L38 28Q48 25 58 28L73 20 74 48Q71 66 48 77Q25 66 22 48Z',cut:'M31 44Q39 41 44 49Q36 52 31 44ZM65 44Q57 41 52 49Q60 52 65 44ZM43 58H53L48 64ZM24 58L38 60 24 62ZM72 58L58 60 72 62Z'},
 fox:{en:'Fox',fr:'Renard',d:'M16 18L38 32H58L80 18 76 48 48 78 20 48Z',cut:'M33 44L43 50 35 51ZM63 44L53 50 61 51ZM20 50L40 58 46 74ZM76 50L56 58 50 74Z'},
 shark:{en:'Shark fin',fr:'Aileron',d:'M22 60Q34 30 66 18Q56 38 68 60ZM14 66Q22 60 30 66T46 66T62 66T82 66V74Q70 70 62 74T46 74T30 74T14 74Z'},
 eagle:{en:'Eagle',fr:'Aigle',d:'M20 26Q42 14 62 26Q74 34 82 50Q68 47 62 52Q64 62 56 74Q54 64 44 62Q46 70 38 78Q38 62 26 56Q32 54 36 50Q22 46 18 36Q26 38 34 36Q24 32 20 26Z',cut:'M50 33L62 37 54 40Z'},
};
export function EmblemMark({emblem,ink,field}:{emblem:Emblem;ink:string;field:string}){
 const g=GLYPHS[emblem];
 return <>{g.d&&<path d={g.d} fill={ink}/>}{g.line&&<path d={g.line} fill="none" stroke={ink} strokeWidth={g.width??6} strokeLinejoin="round" strokeLinecap="round"/>}{g.cut&&<path d={g.cut} fill={field}/>}{emblem==='bear'&&<path d="M43 57H53L48 63Z" fill={ink}/>}</>;
}
/** `label` '' = decorative (the name is written next to it). */
export function Crest({b,label='Team crest'}:{b:Pick<Branding,'primary'|'secondary'|'emblem'>;label?:string}){
 const ink=numberColor(b.primary);
 return <svg viewBox="0 0 96 96" {...(label?{role:'img','aria-label':label}:{'aria-hidden':true})}><path d="M48 4L85 18V51Q85 76 48 92Q11 76 11 51V18Z" fill={b.primary} stroke={b.secondary} strokeWidth="4"/><g transform="translate(48 47) scale(.8) translate(-48 -47)"><EmblemMark emblem={b.emblem} ink={ink} field={b.primary}/></g></svg>;
}
