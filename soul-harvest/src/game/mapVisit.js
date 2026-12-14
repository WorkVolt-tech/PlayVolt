// Each map load is a separate epoch, including same-map fast travel and respawn.
let visit=0;
const listeners=new Set();
export function advanceMapVisit(){visit++;for(const fn of [...listeners])fn(visit);return visit;}
export function mapVisit(){return visit;}
export function onMapVisit(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
export function sameMapVisit(a,b){return (a?.map??null)===(b?.map??null)&&(a?.mapVisit??0)===(b?.mapVisit??0);}
export function shareableMap(map){return typeof map==='string'&&map!=='practice_lab'&&map!=='soul_lab';}
export function sharedCombatMap(map){return shareableMap(map)&&map!=='trial'&&map!=='ascension_tower'&&map!=='boss_lair'&&!/^(curse_|lair_chamber_)/.test(map);}
export function peerVisible(p,map){return !!p&&!p.away&&p.map===map&&shareableMap(map)&&Number.isFinite(p.x)&&Number.isFinite(p.y);}
