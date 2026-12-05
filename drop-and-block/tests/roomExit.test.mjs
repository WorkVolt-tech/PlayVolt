import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldRestoreRoom,otherRoomMemberships} from '../src/roomExit.js';

test('explicit leave stays in the lobby even if old memberships remain',()=>{
 assert.equal(shouldRestoreRoom({userId:'a',manualLobbyId:'a'}),false);
 assert.equal(shouldRestoreRoom({userId:'a',storedLobbyId:'a'}),false);
});
test('ordinary reload and reconnect still recover the room',()=>{
 assert.equal(shouldRestoreRoom({userId:'a'}),true);
 assert.equal(shouldRestoreRoom({userId:'a',storedLobbyId:'b'}),true);
 assert.equal(shouldRestoreRoom({userId:'a',roomCode:'ABC123'}),false);
 assert.equal(shouldRestoreRoom({}),false);
});
test('new room creation resolves all previous memberships; join preserves its target',()=>{
 const rooms=[{code:'ABC123',status:'lobby'},{code:'DEF456',status:'playing'}];
 assert.deepEqual(otherRoomMemberships(rooms),rooms);
 assert.deepEqual(otherRoomMemberships(rooms,'abc123'),[rooms[1]]);
 assert.deepEqual(otherRoomMemberships([], 'ABC123'),[]);
});
