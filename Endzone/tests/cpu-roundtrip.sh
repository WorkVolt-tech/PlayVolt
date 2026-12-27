#!/bin/sh
# Step 108d: computer-match round trip on the CI database — the database builds the snapshot, the server code plays
# the whole match (both sides AI-called), the database settles the result. Usage: PSQL="psql -h … -U … -d …" sh tests/cpu-roundtrip.sh
set -e
P="$PSQL -At -q -v ON_ERROR_STOP=1"
COACH=10000000-0000-4000-8000-000000000002
T=$($P -c "select team_id from endzone_private.endzone_cpu_teams where tier=4 order by name limit 1")
M=$($P <<SQL
set role authenticated;
select set_config('request.jwt.claim.sub','$COACH',false) \g /dev/null
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1) \g /dev/null
select public.endzone_challenge_cpu('$T','c8000000-0000-4000-8000-0000000000e2')->>'matchId';
SQL
)
$P -c "select public.endzone_runtime_prepare('$M','$COACH')" > server/fixtures/cpu-snapshot.json
$P -c "select public.endzone_runtime_ack('$M','$COACH')" >/dev/null
ENDZONE_PAYLOAD_OUT=/tmp/endzone-cpu-payload.json npx vitest run server/cpuSnapshot.test.ts
node -e "const p=require('/tmp/endzone-cpu-payload.json');const q=s=>JSON.stringify(s).replace(/'/g,\"''\");console.log(\"select public.endzone_runtime_settle('$M','\"+q(p.p_final)+\"'::jsonb,'\"+q(p.p_players)+\"'::jsonb);\")" > /tmp/endzone-cpu-settle.sql
test "$($P -f /tmp/endzone-cpu-settle.sql)" = "t"
test "$($P -c "select status from endzone_private.endzone_cpu_matches where match_id='$M'")" = "settled"
test "$($P -c "select count(*) from public.endzone_roster_players where user_id='$COACH' and xp>0")" -ge 22
echo "Computer match round trip passed"
