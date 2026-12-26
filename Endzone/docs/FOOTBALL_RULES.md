# Football rules slice (P04)
The pure TypeScript settlement engine accepts only trusted terminal events from a future server simulation. No outcome is randomly fabricated. Coordinates are fixed to teams (home attacks toward 100; away toward 0); rendering may mirror the field each period. Ball spots are continuous yards in [0,100]. The scrimmage spot must be strictly inside the field.
- Opening kickoff and halftime kickoff by opposite teams, 25-yard kickoff/free-kick touchback (preview tuning), 20-yard punt/turnover touchback.
- Four downs, 10 yards or goal line, direction-aware line to gain, turnover on downs.
- TD 6, try 0/1/2, field goal 3, safety 2, endzone return TD, missed FG spot/20-yard floor.
- Four configurable quarters, live-play elapsed time, 3 timeouts per half, untimed try at period end; tied regulation goes to overtime (below).
- A terminal event currently encodes a final spot rather than the preceding contact/recovery/return history. Endzone spot interpretation assumes a legal dead-ball/return outcome; the future simulation must distinguish impetus, fumble recovery, possession, blocked kicks, touchbacks and safeties as necessary.
- Not implemented: actual 11v11 simulation, run/pass physics, kickoff/return simulation, separate game-clock stoppage/runoff between plays, play-clock penalties, general penalty enforcement, defensive try returns, rules for unusual kicks and special situations. These are not complete league rules. The preview server remains one-play/disabled until real simulation settlement and lifecycle tests are wired. No XP, reward or DB changes.

## Overtime (Step 91, 2026-12-26)
Exhibition games (practice and online) follow the 2025 NFL regular-season rule (`overtimePeriod` in `shared/football.ts`):
- A tie after four quarters starts one overtime period, two thirds of a quarter long (the NFL's 10 of 15 minutes; 120 s at the default 180 s quarter). Timeouts reset to 2 each. The team that kicked off the game receives.
- Both teams get a possession. Only a defensive score (safety, return touchdown) ends the first one.
- During the second team's first possession it wins as soon as it leads; the game ends when that possession ends with either team ahead. A level score afterwards is sudden death: the next score wins.
- A touchdown that decides the game ends it with no try; otherwise the try is played.
- A return touchdown counts as the scoring team's possession even without a snap.
- When the period's clock runs out the game ends, tied or not (an untimed try is still played). A tie has no winner (`winner()` is null).
- Career matches keep their separate opt-in provisional sudden-death rule (`careerOvertime`).
