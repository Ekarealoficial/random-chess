import { readdir, writeFile, rename, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
await rename('dist/app.html', 'dist/index.html')
const all = await readdir('dist', { recursive: true, withFileTypes: true })
const files = all
  .filter((d) => d.isFile())
  .map((d) => './' + (d.parentPath + '/' + d.name).replace(/^dist\//, ''))
  .filter((p) => !p.includes('/engine/'))
const hash = createHash('sha256')
for (const f of [...files].sort())
  hash.update(await readFile('dist/' + f.slice(2)))
const name = 'random-chess-' + hash.digest('hex').slice(0, 12)
await writeFile(
  'dist/sw.js',
  `
const CACHE=${JSON.stringify(name)}, base=new URL('.',self.location).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('random-chess-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(base))return;
e.respondWith(caches.open(CACHE).then(async c=>{if(e.request.mode==='navigate'){try{const net=await fetch(e.request);if(net.ok)return net;}catch{}return await c.match(base+'index.html')||Response.error()}const hit=await c.match(e.request,{ignoreVary:true});if(hit)return hit;const r=await fetch(e.request);if(r.ok&&e.request.url.startsWith(base+'engine/'))await c.put(e.request,r.clone());return r;}));});
`,
)
