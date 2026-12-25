# Bluff – Imposter fairness (December 25, 2026)

Repo: WorkVolt-tech/PlayVolt, game root `bluff/`, development branch `bluff-imposter-fairness`, based on main b13e87e3e394ce6723ca414a12511581ca5ce9dd.
Dedicated preview (branch alias): https://bluff-imposter-fairness.playvolt-bluff.pages.dev/.
Production: https://playvolt-bluff.pages.dev/. Production frontend must not be released until owner approval.
Shared Supabase Game DB project: `eybzbtyfafmqbkulyvog`.

## Change and verification
- 55 bilingual broad association groups cover all 300 current secrets; each group contains at least three words. Imposters receive only a private EN/FR hint immediately, not the secret or the candidate list. Practice shares the same mapping. Existing two first-round / one second-round peek limits are preserved.
- No per-player submission status is exposed to phones or TV; both still show aggregate counts, and each player sees their own submission confirmation. Current-round peek authors are anonymous until review.
- Online reviews use stable random UUID order, not submission time; practice uses independent pre-shuffled order. Chaos swap still swaps the original first two clues before display order is shuffled. Earlier unlocked clues can be consulted in round 2, without another peek.
- Applied migration `20261225234524_bluff_imposter_fairness.sql` to shared Game DB after owner requested the changes. Tested the exact migration in a rolled-back transaction, then reran the SQL assertions after applying. All four modes passed; 300 live hints; no related security advisor finding. Test rooms rolled back. The live database already hides named status; old client still lacks the private hint UI until frontend release.
- Unit suite: 73/73 pass. Updated legacy assertions to reflect already-existing flexible clue validation and instant peek quotas, without reintroducing blockers. Vite build passed. Browser regression `tests/imposter-fairness-browser.mjs` passed at 360×640, 390×844, 844×390, 1280×800, including bilingual private hint, submission, previous clue recall, no named progress, and aggregate-only TV at 1280×720. Tested with mock RPC responses; physical devices and real signed-in/guest multi-device play remain untested. In short landscape the existing sticky toolbar requires vertical scrolling; submit remains reachable.
- No changes to scoring, roles, timer defaults, TV pairing, or other games.

## Next
1. Verify branch Cloudflare deployment and CI checks. Review preview, including a real multiplayer session with the owner.
2. After explicit owner approval, merge the exact verified branch into main and verify the production Pages deployment.
3. Keep the live DB migration in source control. Do not reapply it needlessly.

Continuation prompt: "Continue Bluff imposter fairness in WorkVolt-tech/PlayVolt on bluff-imposter-fairness. Read root AGENTS.md and bluff/HANDOFF.md first. Inspect latest source and live DB, verify the preview deployment and checks, then await owner production approval."
