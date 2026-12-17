// Local-space contact geometry. Only hands are adjusted; world coordinates remain authoritative.
export function tackleHands(distance:number,shoulderX:number,diving:boolean,progress:number){
 const d=Math.max(0,Math.min(2.1,distance));
 const t=Math.max(0,Math.min(1,progress));
 const x=Math.max(shoulderX-.15,Math.min(shoulderX+.92,d-.12));
 const y=(diving?.49:.62)*(1-.22*t);
 return {x,y,elbowX:Math.min(x+.12,shoulderX+.52),elbowY:y+.22};
}

 // Grounded contact uses a tiny visual-only offset for the defender's torso.
 // Keep the carrier and ball anchored. No effect on collision physics or replay coordinates.
 export function groundedTackler(distance:number,progress:number,diving:boolean){
 const t=Math.max(0,Math.min(1,progress));
 const blend=t*t*(3-2*t);
 const retreat=Math.max(0,Math.min(.55,1.25-distance))*blend;
 const turn=(diving?24:35)*blend;
 return {retreat,turn};
}
