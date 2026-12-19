-- People Management skill tree (Step 48). After evolving-traits-staging. Staged only.
-- Adds the seventh tree to the server's skill catalog (same tier rules: levels 1/5/10/15/25/35,
-- each skill needs the previous one, max rank 3). Effects live in the trusted runtime and in
-- the morale/evolving-trait triggers, which read ranks frozen in the match snapshot:
-- Authority, Anger Management, Mediator (interventions), Mental Preparation (+1 team composure
-- per rank), Mentor (hothead heat cools faster), Culture Architect (losses cost less morale).
begin;
create or replace function endzone_private.endzone_coach_skill_catalog() returns text[] language sql immutable set search_path='' as $$select array[
 'Play Architect','Audible Master','Route Genius','Clock Commander','Offensive Vision','Unpredictable',
 'Blitz Master','Defensive Reader','Coverage Architect','Iron Defense','Counter Strategist','Goal Line Guardian',
 'Budget Planner','Salary Architect','Business Mind','Investment Expert','Contract Specialist','Financial Empire',
 'Talent Spotter','Potential Reader','Negotiator','Hidden Gem','International Scout','Draft Master',
 'Training Specialist','Rookie Developer','Recovery Expert','Position Mentor','Skill Instructor','Superstar Maker',
 'Motivator','Team Builder','Discipline Master','Pressure Manager','Locker Room Leader','Championship Mentality',
 'Authority','Anger Management','Mediator','Mental Preparation','Mentor','Culture Architect']$$;
revoke all on function endzone_private.endzone_coach_skill_catalog() from public,anon,authenticated;
commit;
