import {describe,it,expect,vi,afterEach} from 'vitest';
import {endpoint,validSeat,roomPath,roomRequest,RoomError,isExpired} from './roomApi';
const seat={roomId:'a'.repeat(64),roomCode:'123456',seatToken:'b'.repeat(64)};
afterEach(()=>vi.unstubAllGlobals());
describe('online room API',()=>{
 it('accepts only HTTPS configuration without credentials and validates seat session',()=>{expect(endpoint('https://example.com/')).toBe('https://example.com');expect(endpoint('http://example.com')).toBeNull();expect(endpoint('https://x:y@example.com')).toBeNull();expect(validSeat(seat)).toBe(true);expect(validSeat({...seat,seatToken:'bad'})).toBe(false);});
 it('sends the seat token in authorization, never the URL, with no credentials or redirects',async()=>{const f=vi.fn(async()=>Response.json({state:{}}));vi.stubGlobal('fetch',f);await roomRequest('https://example.com',roomPath(seat,'choose'),{seat,body:{round:1,play:'inside-run'}});expect(f).toHaveBeenCalledWith('https://example.com/rooms/'+seat.roomId+'/choose',expect.objectContaining({headers:expect.objectContaining({Authorization:'Bearer '+seat.seatToken}),credentials:'omit',redirect:'error',method:'POST'}));});
 it('maps closed rooms to a recoverable error',async()=>{vi.stubGlobal('fetch',vi.fn(async()=>Response.json({error:'ROOM_NOT_FOUND'},{status:404})));await expect(roomRequest('https://example.com',roomPath(seat,'state'),{seat})).rejects.toBeInstanceOf(RoomError);expect(isExpired(new RoomError('ROOM_NOT_FOUND',404))).toBe(true);});
});
