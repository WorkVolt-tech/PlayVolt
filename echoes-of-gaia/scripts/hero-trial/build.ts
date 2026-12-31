// Puts the hero preview page together in test-output/page: node scripts/hero-trial/build.ts. Needs the pictures from scripts/shots-heroes.ts.
import { build } from 'esbuild'; import { copyFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const at = (f: string) => new URL(f, import.meta.url).pathname, O = at('../../test-output/'); mkdirSync(O + 'page', { recursive: true });
await build({ entryPoints: [at('heroes.ts')], bundle: true, format: 'iife', outfile: O + 'page/heroes.js' }); copyFileSync(at('page.html'), O + 'page/index.html');
execFileSync('python3', ['-c', `from PIL import Image
for a,b in [('crowd','new'),('crowd-old','old'),('gear','gear'),('port','port'),('pad','pad'),('land','land')]: Image.open('${O}hg-'+a+'.png').convert('RGB').save('${O}page/'+b+'.jpg',quality=90,subsampling=0)`]);
