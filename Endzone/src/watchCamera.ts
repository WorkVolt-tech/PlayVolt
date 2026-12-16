import type {Frame} from '../shared/simulation';
// Formation IDs are temporary offensive/defensive slots, not career athlete IDs.
// Include team and role so a turnover cannot silently switch to an opponent.
export function playerKey(player:Frame['players'][number]):string{return player.team+':'+player.role+':'+player.id;}
export function cameraTarget(frame:Frame,key?:string){return key?frame.players.find(p=>playerKey(p)===key):undefined;}
export function cameraCenter(frame:Frame,full:boolean,key?:string){return full?50:Math.max(21,Math.min(79,cameraTarget(frame,key)?.x??frame.ball.x));}
