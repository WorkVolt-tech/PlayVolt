import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const version=createHash('sha256').update(html).digest('hex');
await writeFile(new URL('../dist/version.json',import.meta.url),JSON.stringify({version}));
await writeFile(new URL('../dist/index.html',import.meta.url),html.replace('</head>', '<meta name="endzone-version" content="'+version+'"></head>'));
