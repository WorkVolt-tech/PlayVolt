#!/bin/sh
# Every check, in parallel where the machine allows. Logs land in test-output/.
cd "$(dirname "$0")/.." && mkdir -p test-output && npm run -s build >test-output/build.log 2>&1 && npm run -s build:server >>test-output/build.log 2>&1 || exit 1
VITE_WILDREACH_TEST=1 VITE_WILDREACH_TRIAL=1 VITE_WILDREACH_SERVER=http://127.0.0.1:8799 npx vite build --outDir test-output/dist --logLevel error || exit 1
run() { n=$1; shift; if "$@" > "test-output/$n.log" 2>&1; then echo "ok   $n"; else echo "FAIL $n"; echo "$n" >> test-output/failed; fi; }
rm -f test-output/failed
if [ $# -eq 0 ]; then set -- unit server lifetime pad keys net skills coop looks magictouch trip mounts revive hero gear beasts folk quests works admin touch stream travel fight hole guard rebind update upgrade rooms phone; fi   # pairs run together: net, coop, looks, trip and revive share a port, so never pair them
one() { case $1 in unit) run unit node --test tests/*.test.ts;; server) run server node tests/server.integration.ts;; lifetime) run lifetime node tests/lifetime.integration.ts;; rooms) run rooms node tests/upgrade.integration.ts;; *) run "$1" node tests/browser.integration.ts "$1";; esac; }
while [ $# -gt 0 ]; do one "$1" & [ -n "$2" ] && one "$2" & wait; shift; [ $# -gt 0 ] && shift; done
if [ -f test-output/failed ]; then for n in $(cat test-output/failed); do echo "--- $n"; grep -E "^FAIL|^not ok|Error" "test-output/$n.log"; done; exit 1; fi
echo "all passed"
