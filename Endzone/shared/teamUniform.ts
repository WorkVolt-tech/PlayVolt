/**
 * Step 128: what each side wears in a match. The coach's own side wears the Team identity colours (primary at home, the
 * away colour on the road, the secondary colour as trim); the other side wears its own colour unless it could be
 * mistaken for the coach's side, then white or dark. Display only.
 */
import type {Team} from './football';
import type {Branding} from './franchiseBranding';
export type Uniform={jersey:string;helmet:string;pants:string;/** Stripes on shoulders and helmet. */trim:string;style:Branding['uniform'];/** Outline: light when the jersey is close to the turf. */edge:string};
export type Uniforms=Record<Team,Uniform>;
export type TeamLook=Pick<Branding,'primary'|'secondary'|'away'|'uniform'>;
const WHITE='#f4f7fa',DARK='#1b2433',TURF='#286d4b',INK='#0c1826',ON_TURF=130;
const rgb=(c:string)=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const valid=(c:unknown):c is string=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
/** Perceived difference of two colours, 0–765 (red-weighted RGB distance). */
export function colorDistance(a:string,b:string){
 const [r,g,x]=rgb(a),[s,h,y]=rgb(b),m=(r+s)/2;
 return Math.sqrt((2+m/256)*(r-s)**2+4*(g-h)**2+(2+(255-m)/256)*(x-y)**2);
}
export const CLEARLY_DIFFERENT=230;
const light=(c:string)=>{const [r,g,b]=rgb(c);return .299*r+.587*g+.114*b>170;};
function dress(jersey:string,helmet:string,trim:string,style:Uniform['style']):Uniform{
 return {jersey,helmet,pants:light(jersey)?(light(helmet)?DARK:helmet):'#e4e9ee',trim:colorDistance(trim,jersey)<120?(light(jersey)?DARK:WHITE):trim,style,edge:colorDistance(jersey,TURF)<ON_TURF?WHITE:INK};
}
export const DEFAULT_UNIFORMS:Uniforms={home:dress('#245dc6','#20334e',WHITE,'classic'),away:dress('#c52e3b','#5e1720',WHITE,'classic')};
/** `side`: the coach's side; `mine`: his Team identity (null = not known yet); `opponent`: the other team's colour. */
export function matchUniforms(side:Team,mine:TeamLook|null,opponent?:string|null):Uniforms{
 const other:Team=side==='home'?'away':'home';
 const own=mine&&[mine.primary,mine.secondary,mine.away].every(valid)?dress(side==='home'?mine.primary:mine.away,mine.primary,mine.secondary,mine.uniform):DEFAULT_UNIFORMS[side];
 const base=valid(opponent)?opponent:DEFAULT_UNIFORMS[other].jersey;
 const apart=(from:string,colors:string[])=>colors.find(c=>colorDistance(c,from)>=CLEARLY_DIFFERENT)??WHITE,all=[base,WHITE,DARK];
 // A green team would vanish on the turf: it plays in white (or dark) with its own helmet and trim.
 const theirs=dress(apart(own.jersey,all.filter(c=>colorDistance(c,TURF)>=ON_TURF)),apart(own.helmet,all),base,'classic');
 return {[side]:own,[other]:theirs} as Uniforms;
}
