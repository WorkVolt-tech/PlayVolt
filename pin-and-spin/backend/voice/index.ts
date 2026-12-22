import { AccessToken, RoomServiceClient, TrackSource, TwirpError } from 'npm:livekit-server-sdk@2.21.0';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const permissions = (muted: boolean) => ({
  canSubscribe: true,
  canPublish: !muted,
  canPublishSources: [TrackSource.MICROPHONE],
  canPublishData: false,
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 2048) return reply({ error: 'Request too large.' }, 413);
    const body = JSON.parse(raw);
    const { action, code, token, puzzle, roster, target, muted } = body ?? {};
    if (!['join', 'moderate'].includes(action) || typeof code !== 'string' || !/^[A-F0-9]{6}$/i.test(code)
      || !Number.isSafeInteger(puzzle) || typeof roster !== 'string' || roster.length > 369
      || typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)
      || (action === 'moderate' && (typeof target !== 'string' || !uuid.test(target) || typeof muted !== 'boolean'))) {
      return reply({ error: 'Invalid voice request.' }, 400);
    }

    const dbUrl = Deno.env.get('SUPABASE_URL');
    const dbKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const voiceUrl = Deno.env.get('LIVEKIT_URL');
    const voiceKey = Deno.env.get('LIVEKIT_API_KEY');
    const voiceSecret = Deno.env.get('LIVEKIT_API_SECRET');
    if (!dbUrl || !dbKey || !voiceUrl || !voiceKey || !voiceSecret
      || !/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(voiceUrl)) {
      return reply({ error: 'Room voice is unavailable.' }, 503);
    }

    const auth = req.headers.get('authorization');
    const state = await fetch(`${dbUrl}/functions/v1/pin-and-spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
      body: JSON.stringify({ action: 'state', code, token }),
    });
    if (!state.ok) return reply({ error: 'Rejoin the game room to use voice.' }, 403);
    const game = await state.json();
    if (typeof game.me !== 'string' || !uuid.test(game.me) || !game.players?.some((p: { id: string; active: boolean }) => p.id === game.me && p.active)) {
      return reply({ error: 'Rejoin the game room to use voice.' }, 403);
    }
    if (action === 'moderate' && game.me !== game.hostId) return reply({ error: 'Only the host can mute players.' }, 403);

    const seat = await fetch(`${dbUrl}/rest/v1/rpc/pin_and_spin_voice_seat`, {
      method: 'POST',
      headers: { apikey: dbKey, Authorization: `Bearer ${dbKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_code: code.toUpperCase(),
        p_player: game.me,
        p_puzzle: puzzle,
        p_roster: roster,
        ...(action === 'moderate' ? { p_target: target, p_muted: muted } : {}),
      }),
    });
    if (!seat.ok) return reply({ error: 'Voice permissions are unavailable.' }, 503);
    const [player] = await seat.json();
    if (!player) return reply({ error: 'Your room or player has changed. Try again.' }, 403);
    // A fresh media room prevents audio from carrying into a new match or to a removed seat.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(roster));
    const rosterKey = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const room = `pin-and-spin-${player.room_id}-${puzzle}-${rosterKey}`;

    if (action === 'moderate') {
      const service = new RoomServiceClient(voiceUrl.replace(/^wss:/, 'https:'), voiceKey, voiceSecret);
      try {
        await service.updateParticipant(room, target, { permission: permissions(player.voice_muted) });
      } catch (error) {
        // The restriction is saved for players who join voice later.
        if (!(error instanceof TwirpError) || error.code !== 'not_found') throw error;
      }
      return reply({ muted: player.voice_muted });
    }

    const access = new AccessToken(voiceKey, voiceSecret, { identity: game.me, name: player.player_name, ttl: '60s' });
    access.addGrant({ room, roomJoin: true, ...permissions(player.voice_muted) });
    return reply({ url: voiceUrl, token: await access.toJwt() });
  } catch {
    return reply({ error: 'Unable to connect to room voice. Try again.' }, 502);
  }
});
