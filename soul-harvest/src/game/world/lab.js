// Opt-in, preview-only isolated testing profile.
export function isLabLocation(loc){
 const allowed=['soul-harvest-crimson-keep-ph.playvolt-soul-harvest.pages.dev','localhost','127.0.0.1'].includes(loc?.hostname);
 return allowed&&/(?:^|[?&])lab=1(?:&|$)/.test(loc?.search||'');
}
export const LAB=typeof location!=='undefined'&&isLabLocation(location);
export const LAB_FUNDS=999999;
export const labKey=key=>LAB?key+'.lab':key;
export const labRankCount=rank=>[1,3,6,10,15,25,40,60,85,120,160,220,300][Math.max(0,Math.min(12,Math.trunc(Number(rank)||1)-1))];
