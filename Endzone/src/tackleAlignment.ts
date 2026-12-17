// Local-space contact geometry. Only hands are adjusted; world coordinates remain authoritative.
export function tackleHands(distance:number,shoulderX:number,diving:boolean,progress:number){
 const d=Math.max(0,Math.min(2.1,distance));
 const t=Math.max(0,Math.min(1,progress));
 const x=Math.max(shoulderX-.15,Math.min(shoulderX+.92,d-.12));
 const y=(diving?.49:.62)*(1-.22*t);
 return {x,y,elbowX:Math.min(x+.12,shoulderX+.52),elbowY:y+.22};
}
