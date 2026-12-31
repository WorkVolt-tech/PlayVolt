// The shared PlayVolt friends list (same as Dekabess). These are Dekabess's own database
// functions, called with the player's sign-in exactly as Dekabess does; Pin & Spin doesn't
// change them. Game invites go through the pin-and-spin server instead (migration 011).
import { accessToken, getSupabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../game/auth.js';
import { callGame } from '../game/api.js';

async function rpc(fn, args) {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error('Could not reach your friends list. Try again.');
  return data;
}
export async function myFriends(signal) {
  const token = await accessToken();
  if (!token) throw new Error('Your sign-in expired. Sign in again to load your friends.');

  // Use the current token for this request. The shared RPC can return an empty
  // array to anonymous callers, which would look like a successful load.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, 10000);
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/my_friends`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: controller.signal,
    });
    const rows = await response.json();
    if (!response.ok || !Array.isArray(rows)) throw new Error();
    return rows;
  } catch {
    throw new Error('Could not load your friends. Try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
export const myFriendCode = () => rpc('my_friend_code');
export const respondFriend = (id, accept) => rpc('friend_respond', { p_id: id, p_accept: accept });
// Dekabess's friend_request_* functions answer with a short phrase.
export const FRIEND_REPLIES = {
  sent: [true, 'Friend request sent! They’ll see it next time they open a PlayVolt game.'],
  'now friends': [true, 'You’re now friends! 🎉'],
  'already friends': [true, 'You’re already friends.'],
  'already sent': [true, 'Request already sent. Waiting for them to accept.'],
  'no such player': [false, 'No player has that friend code.'],
  "that's you": [false, 'That’s your own friend code!'],
  'sign in first': [false, 'Sign in first.'],
};
export async function addFriendByCode(code) {
  const reply = String(await rpc('friend_request_by_code', { p_code: code }) || '');
  const [ok, message] = FRIEND_REPLIES[reply] || [false, 'Could not send the request. Try again.'];
  return { ok, message };
}
// Account usernames are stored as profile nicknames in the shared PlayVolt system.
export async function addFriendByUsername(username, request = rpc) {
  const name = username.trim();
  if (!name) return { ok: false, message: 'Enter their username.' };
  const reply = String(await request('friend_request_by_nickname', { p_nickname: name }) || '');
  const [ok, message] = {
    ...FRIEND_REPLIES,
    'no such player': [false, 'No player has that username. Check the spelling and try again.'],
    "that's you": [false, 'That’s your own username!'],
  }[reply] || [false, 'Could not send the request. Try again.'];
  return { ok, message };
}
// "Online" = seen in a PlayVolt game in the last 3 minutes.
export const isOnline = (f) => Boolean(f.last_seen) && Date.now() - new Date(f.last_seen).getTime() < 3 * 60 * 1000;
export const friendLink = (code) => `${location.origin}/?friend=${encodeURIComponent(code)}`;

export const inviteFriend = (friend, code) => callGame('invite_friend', {}, { friend, code });
export const myInvites = () => callGame('my_invites', {}, {});
export const respondInvite = (id, accept) => callGame('invite_respond', {}, { id, accept });
