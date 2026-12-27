import {defineConfig} from 'vitest/config';

// The Cloudflare Pages build (CF_PAGES=1) runs `npm run test` before building the preview. On its shared builders the
// vitest runner itself sometimes reports `[vitest-worker]: Timeout calling "onTaskUpdate"` (a 60 s RPC timeout) as an
// unhandled error after every test has passed — no test blocks anywhere near that long (longest ~4 s locally). There,
// and only there, such runner errors outside any test don't fail the build: failing tests still do, and GitHub CI runs
// the same suite on the same commit with the strict default. Seen on 957ea76, 2384bd6 and 242e1c6 (Step 99).
export default defineConfig({test:{dangerouslyIgnoreUnhandledErrors:globalThis.process?.env.CF_PAGES==='1'}});
