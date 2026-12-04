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
Bluff: lobby/discussion only; spectator read-only in discussion; hidden during private phases and final reveal. Messages are never forwarded to TV. Current retrieval is polling, not Realtime. Messages are ephemeral: server-side triggers physically delete the matching game/room rows immediately at match completion, last departure or room deletion. Final-result chat is closed; returning to the lobby starts fresh. The `playvolt-chat-cleanup` database job runs every five minutes and clears orphaned Bluff messages, abandoned matches whose phase deadline is over six minutes late, and lobby chat with no room/message activity for two hours. A shared 24-hour hard lifetime is the last-resort expiry for all game messages. New game adapters must implement their own immediate completion and empty-room cleanup using the private `playvolt_clear_room_messages` helper; never delete other games' messages or use TRUNCATE. No client may call cleanup directly. No cross-game lobby or direct messages. No new auth users/tables.

## Game-specific message filtering
Bluff applies a private server-side trigger to the shared message table, scoped to `game_key='bluff'`. The full fixed dictionary is censored before text is stored, not just the current answer. No other game is filtered by this trigger. Chat lifecycle deletion remains unchanged.
