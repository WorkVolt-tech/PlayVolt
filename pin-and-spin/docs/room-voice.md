# Room voice deployment

Pin & Spin uses a LiveKit Cloud project for audio and the shared Game DB for room membership and host mute state. Voice is opt-in on the controller. Each match or change to the active player list reconnects listeners to a fresh audio room with all microphones off. Every player must turn their own microphone back on. TV displays do not join voice.

1. Configure the dedicated Pin & Spin voice project's `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in the shared Game DB's Edge Function secrets. Only the server uses the key and secret.
2. Apply `backend/migrations/035_room_voice.sql` through the normal Game DB migration workflow. Deploy `backend/voice/index.ts` as `pin-and-spin-voice` with gateway JWT verification disabled so guests can reach it. The function verifies every request against the existing game session and checks the current match and seat roster in the database before granting media access.
3. Set `VITE_PIN_AND_SPIN_VOICE_API` to the HTTPS URL of the voice function on the Pin & Spin Cloudflare Pages preview build. The frontend omits voice when the setting is absent.
4. In a preview room on two different networks, verify guest and account audio in both directions, iPhone audio playback, host mute and allow, reconnect, leaving the game, and removal by the host. Start a match and a rematch while a mic is open. Check that both players reconnect muted and that previously host-muted seats stay restricted.
5. After those checks pass, use the same frontend setting in the production Pages build and verify a production room with two devices. For a frontend rollback, remove the build setting and redeploy. Do not share provider secrets in client builds.
