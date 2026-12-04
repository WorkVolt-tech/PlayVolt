import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
for (const [edition, legacy] of [['family','whos-the-worst'],['adult','whos-the-worst-adult']]) {
  test(edition + ' original game engine preserved apart from startup/session and six display functions', () => {
    const html = read('../../' + legacy + '/index.html');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc=/.test(m[1])).map(m => m[2]);
    assert.equal(scripts.length, 4);
    scripts[0] = scripts[0].replace(/window\.addEventListener\('DOMContentLoaded', \(\) => \{([\s\S]*?)\n\s*\}\);/, '(() => {$1\n    })();').replace('window.onload = function()', 'window.__wtwStart = function()').replaceAll("'wtw_session'", "'wtw_" + edition + "_session'");
    const runtime = read('../public/runtime/' + edition + '-1.js');
    // The six display functions were migrated; all other original code is byte-identical.
    const removeViews = source => source
      .replace(/function showScreen\(screenId\) \{[\s\S]*?\n\}\n(?=\n    function showToast)/, '')
      .replace(/function updateConnectionStatus\(connected\) \{[\s\S]*?\n    \}(?=\n\n    \/\/ Prevent zoom)/, '')
      .replace(/function updateLobby\(\) \{[\s\S]*?(?=\n    \/\/ ==========================================)/, '')
      .replace(/function updateScoreboard\(\) \{[\s\S]*?(?=\n    function updateGameView)/, '')
      .replace(/function updateVotingStatus\(\) \{[\s\S]*?(?=\n    (?:\/\/ Tracks|function updateVoteOptions))/, '')
      .replace(/function updateVoteOptions\(\) \{[\s\S]*?(?=\n    function updatePokerCard)/, '');
    assert.equal(removeViews(runtime), removeViews(scripts[0]));
    scripts.slice(1).forEach((script,i) => assert.equal(read('../public/runtime/' + edition + '-' + (i+2) + '.js'), script));
  });
  test(edition + ' React screens retain original DOM IDs', () => {
    const html = read('../../' + legacy + '/index.html').match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)[1].replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const react = read('../src/' + edition + '/Game.jsx');
    const shared = read('../src/reactViews.jsx');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    for (const id of ids) assert.ok(react.includes('id={' + JSON.stringify(id) + '}') || shared.includes('id=' + JSON.stringify(id)), 'Missing ' + id);
  });
}
