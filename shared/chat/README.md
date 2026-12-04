# PlayVolt shared room chat

One database table for every game: `playvolt_private.playvolt_messages`. The private schema is not a browser API. Call `public.playvolt_chat(game_key, room_code, seat_token, action, payload)` with the game's existing public API credential and registered seat JWT where applicable. Anonymous guests use existing verified game seat credentials.

- `game_key`: stable slug (e.g. bluff, dominoes, pin-and-spin, drop-and-block).
- `room_id`: immutable UUID resolved by the server from the room code and membership token.
- `match_id`: optional round UUID for context; current conversation is room-wide.
- Sender seat, nickname and avatar are derived server-side; never accept them from the browser. The response does not expose account IDs or credentials.
- `list`: returns enabled/canSend and the latest 100 messages ordered oldest to newest.
- `send`: payload {body, nonce, phase, matchId}; nonce is a client-generated UUID for idempotent retries. Body 1–400 characters; 5 sends per 10 seconds per seat.

## Adding another game
Add a private membership adapter returning roomId, matchId, seatId, name, avatar, phase, enabled, canSend. Validate the actual game's server-side room and guest/account credentials, then extend the explicit dispatch in the existing shared RPC. Do not grant clients direct table access, add dynamic SQL, or reuse a Bluff credential in another game. Lock the appropriate room during sends so phase/membership checks remain valid. Keep the same schema and add migration files under shared/supabase/migrations. Test wrong-room/game/token, departed seats, rate limit, retries and secret-phase policy. The reusable RoomChat component currently lives under bluff/src/chat and accepts a transport and phase policy. Move or reuse it when integrating a second game; only Bluff has a working adapter today.

## Current policy
Bluff: lobby/discussion/reveal; spectator read-only in discussion; hidden during private phases. Messages are never forwarded to TV. Current retrieval is polling, not Realtime. No automatic purge yet; add a shared retention/cleanup policy before widespread rollout. No cross-game lobby or direct messages. No new auth users/tables.
