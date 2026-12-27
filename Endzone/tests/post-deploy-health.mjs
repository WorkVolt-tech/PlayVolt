// Run by the CI deploy job right after `wrangler deploy`: the live room Worker must answer /health with the
// preview and Career switched on, accounts available and protocol 2. Retries for up to ~60 s while the new
// version propagates. Exit code 1 makes the job roll the room Worker back to the version before this deploy.
const BASE = process.env.ENDZONE_ROOM_API || 'https://playvolt-endzone-room-preview.ancmarx.workers.dev';
const want = { service: 'endzone-preview', protocol: 2, enabled: true, accounts: true, career: true };
let last = 'no answer';
for (let attempt = 1; attempt <= 12; attempt++) {
  try {
    const res = await fetch(BASE + '/health', { headers: { Origin: 'https://playvolt-endzone-preview.pages.dev' } });
    const body = await res.json();
    const h = body && typeof body === 'object' && 'data' in body ? body.data : body;
    const wrong = Object.entries(want).filter(([k, v]) => h?.[k] !== v).map(([k, v]) => `${k}=${JSON.stringify(h?.[k])} (want ${JSON.stringify(v)})`);
    if (res.ok && wrong.length === 0) {
      console.log(`Post-deploy health passed on attempt ${attempt}:`, JSON.stringify(h));
      process.exit(0);
    }
    last = `HTTP ${res.status}; ${wrong.join(', ') || 'unexpected body'}`;
  } catch (error) {
    last = String(error);
  }
  console.log(`Health attempt ${attempt} not ready: ${last}`);
  await new Promise((r) => setTimeout(r, 5000));
}
console.error('Post-deploy health failed:', last);
process.exit(1);
