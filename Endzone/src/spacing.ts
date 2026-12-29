/**
 * Step 130 (owner: "the players are constantly over each other... when getting into position, they walk over each other"):
 * walks between plays bend around each other. Presentation only. Every walk is a list of positions at equal time steps;
 * overlapping bodies are pushed apart and the detours smoothed, so men swerve early instead of being bumped. The first and
 * last positions never change: the walk still starts where the play ended and ends on the exact line-up spot.
 */
export type Walk={x:number[];y:number[];/** false while he stands still (down, already set): others go around him. */moves:boolean[]};
/** Room between two men, center to center, in yards (bodies are drawn about 2 yd wide and 1 yd deep). */
export const BODY_ROOM=1.8;
const ROUNDS=140,GROW=.55;// a pile, or a line set shoulder to shoulder, may open and close by this much per step
export function spreadWalks(walks:readonly Walk[],room=BODY_ROOM):{x:number[];y:number[]}[]{
 const n=walks.length,last=(walks[0]?.x.length??1)-1,ox=walks.map(()=>new Float64Array(last+1)),oy=walks.map(()=>new Float64Array(last+1));
 const pairs:[number,number,number,number][]=[];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=walks[i],b=walks[j];pairs.push([i,j,Math.hypot(a.x[0]-b.x[0],a.y[0]-b.y[0]),Math.hypot(a.x[last]-b.x[last],a.y[last]-b.y[last])]);}
 for(let round=0;round<ROUNDS;round++){
  let pushed=false;
  for(const [i,j,d0,d1] of pairs){const a=walks[i],b=walks[j];
   for(let k=1;k<last;k++){
    if(!a.moves[k]&&!b.moves[k])continue;
    const gap=Math.min(room,d0+GROW*k,d1+GROW*(last-k));
    let dx=b.x[k]+ox[j][k]-a.x[k]-ox[i][k],dy=b.y[k]+oy[j][k]-a.y[k]-oy[i][k];
    if(Math.abs(dx)>=gap||Math.abs(dy)>=gap)continue;
    let len=Math.hypot(dx,dy);if(len>=gap-.01)continue;
    // Head-on: both keep to their own right, so they do not mirror each other.
    if(len<.35){const rx=b.x[k]-b.x[k-1]-a.x[k]+a.x[k-1],ry=b.y[k]-b.y[k-1]-a.y[k]+a.y[k-1],l=Math.hypot(rx,ry)||1;dx+=ry/l*.35;dy-=(l===1&&!rx&&!ry?1:rx/l)*.35;len=Math.hypot(dx,dy)||1;}
    const push=(gap-len)/len*(a.moves[k]&&b.moves[k]?.5:1);pushed=true;
    if(a.moves[k]){ox[i][k]-=dx*push;oy[i][k]-=dy*push;}
    if(b.moves[k]){ox[j][k]+=dx*push;oy[j][k]+=dy*push;}
   }}
  if(!pushed)break;
  // Smooth the detours, less and less, so the last rounds settle on enough room.
  const soft=.5*(1-round/ROUNDS)+.04;
  for(let i=0;i<n;i++)for(const o of [ox[i],oy[i]]){let before=o[0];
   for(let k=1;k<last;k++){const here=o[k];o[k]=walks[i].moves[k]?here+soft*((before+o[k+1])/2-here):0;before=here;}}
 }
 return walks.map((_,i)=>({x:Array.from(ox[i]),y:Array.from(oy[i])}));
}
