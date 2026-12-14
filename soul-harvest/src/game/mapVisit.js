// Map visits are separate epochs, including respawns and same-map fast travel.
// No dependency on renderer or network transport.
let visit=0;
export function advanceMapVisit(){return ++visit;}
export function mapVisit(){return visit;}
export function sameMapVisit(a,b){return (a?.map??null)===(b?.map??null)&&(a?.mapVisit??0)===(b?.mapVisit??0);}
export function shareableMap(map){return typeof map==='string'&&map!=='practice_lab'&&map!=='soul_lab'&&map!=='ascension_tower'&&map!=='boss_lair'&&!/^(curse_|lair_chamber_)/.test(map);}
export function peerVisible(p,map){return !!p&&!p.away&&p.map===map&&shareableMap(map)&&Number.isFinite(p.x)&&Number.isFinite(p.y);}
