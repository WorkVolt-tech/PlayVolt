import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
for (const [edition, legacy] of [['family','whos-the-worst'],['adult','whos-the-worst-adult']]) {
  test(edition + ' original scripts preserved apart from explicit startup/session changes', () => {
    const html = read('../../' + legacy + '/index.html');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc=/.test(m[1])).map(m => m[2]);
    assert.equal(scripts.length, 4);
    scripts[0] = scripts[0].replace(/window\.addEventListener\('DOMContentLoaded', \(\) => \{([\s\S]*?)\n\s*\}\);/, '(() => {$1\n    })();').replace('window.onload = function()', 'window.__wtwStart = function()').replaceAll("'wtw_session'", "'wtw_" + edition + "_session'");
    scripts.forEach((script,i) => assert.equal(read('../public/runtime/' + edition + '-' + (i+1) + '.js'), script));
  });
  test(edition + ' React screens retain original DOM IDs', () => {
    const html = read('../../' + legacy + '/index.html').match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)[1].replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const react = read('../src/' + edition + '/Game.jsx');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    for (const id of ids) assert.ok(react.includes('id={' + JSON.stringify(id) + '}'), 'Missing ' + id);
  });
}
