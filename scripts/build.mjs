import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const path = (...args) => resolve(root,...args);
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.json':'application/json', '.txt':'text/plain', '.md':'text/markdown', '.png':'image/png', '.webp':'image/webp', '.ico':'image/x-icon', '.jpg':'image/jpeg', '.woff':'font/woff', '.woff2':'font/woff2', '.m4a':'audio/mp4', '.mp3':'audio/mpeg', '.ogg':'audio/ogg'};
const {version} = JSON.parse(await readFile(path('package.json'),'utf8'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('ゲームのバージョンを確認してください');
const assets = {};
async function collect(folder = '') {
  for (const item of (await readdir(path('public', folder), {withFileTypes:true})).sort((a,b) => a.name.localeCompare(b.name))) {
    const file = folder ? folder + '/' + item.name : item.name;
    if (item.isDirectory()) { await collect(file); continue; }
    if (!item.isFile() || item.name.startsWith('.')) continue;
    let data = await readFile(path('public',file));
    if(extname(file)==='.html'){
      data=Buffer.from(data.toString('utf8').replace('</head>',`<meta name="rush-game-version" content="${version}"></head>`));
    }
    const mime = types[extname(file)] ?? 'application/octet-stream';
    const text = mime.startsWith('text/') || ['image/svg+xml','application/json'].includes(mime);
    const tag = '"' + createHash('sha256').update(data).digest('hex').slice(0,24) + '"';
    assets['/' + file] = [mime + (text ? '; charset=utf-8' : ''), tag, text ? 'utf8':'base64', data.toString(text ? 'utf8':'base64')];
  }
}
await collect();
if (!assets['/index.html']) throw Error('public/index.html がありません');
await rm(path('dist'),{recursive:true,force:true});
await mkdir(path('dist','server'),{recursive:true});
await cp(path('.openai'),path('dist','.openai'),{recursive:true});
await cp(path('drizzle'),path('dist','.openai','drizzle'),{recursive:true});
const worker = await readFile(path('worker','index.js'),'utf8');
await writeFile(path('dist','server','index.js'),'const GAME_VERSION = '+JSON.stringify(version)+';\nconst ASSETS = ' + JSON.stringify(assets) + ';\n' + worker);
const {default:server} = await import(path('dist','server','index.js'));
for (const [file, [mime,,encoding,content]] of Object.entries(assets)) {
  const response = await server.fetch(new Request('https://example.test'+file),{});
  if (!response.ok || response.headers.get('Content-Type') !== mime || !(Buffer.from(await response.arrayBuffer()).equals(Buffer.from(content,encoding)))) throw Error('配信検証エラー ' + file);
}
console.log(Object.keys(assets).length + ' assets embedded and verified');
