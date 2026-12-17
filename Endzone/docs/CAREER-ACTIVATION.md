# Career persistence activation gate

Current status: base Endzone account/coach/franchise/athlete tables already exist in shared Games 4 Fun DB. Additional progression migrations tested only on disposable PostgreSQL; no live migration authorization yet. No separate login or paid project/branch may be created without owner approval.

## Before activation
- Confirm exact shared project and existing Endzone-only tables, column definitions, constraints, functions, triggers, RLS and grants. Check counts only, no account data in logs.
- Verify latest commit, all application, SQL and preview checks. Snapshot/backup the Endzone-owned schema/data and review a rollback plan. Test existing records/backfills, including a white team and existing athletes, on disposable PostgreSQL.
- Obtain explicit approval for an additive migration in the shared game DB, or for an isolated test environment with a compatible shared-identity approach. Do not modify auth.users, public.profiles, auth settings, or other games.
- Use reviewed migration order: existing career-staging schema is already installed (do not rerun); coach-progression-staging, coach-roster-staging, franchise-branding-staging, franchise-records-staging, athlete-progression-staging, athlete-profile-staging, athlete-skills-staging, athlete-training-staging, athlete-health-staging, career-settlement-staging, recruitment-staging, contract-offers-staging, contracts-staging, payroll-staging, contract-seasons-staging, contract-expiry-staging, contract-release-staging, contract-extensions-staging, trades-staging, trade-execution-staging, match-rosters-staging, registered-settlement-staging, match-invitations-staging. Run preflight and check every migration independently; stop on failure. All tables must be endzone_-prefixed, including private tables.
- Verify RLS/grants and advisors after migration. Test real authorized coach and athlete accounts using shared login; no invented signups or unauthorized data changes. Check browser refresh and concurrent stale requests. No production deployment/main merge without separate approval.
- Career settlement remains private and disconnected from guest/unranked exhibition; real career rewards require verified finished-match authority and tests before activation. Do not confuse schema activation with all phases complete.

## Outstanding P01–P09
The phase checklists in AGENTS.md remain open until full criteria are verified. P03 presentation/animations, P04 rules, P05 AI, P06 playbooks, P07 positive registered E2E/long-session/career watch, P08 persistent activation/roster-to-match/skill effects, P09 profile/skills/traits/training/match integration all require follow-through. Review the checklist before each phase and audit before release.
