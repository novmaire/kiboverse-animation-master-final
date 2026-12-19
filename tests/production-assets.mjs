// Run after npm run build and npm start. Checks the actual default production origin.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

async function get(path, status = 200) {
  const response = await fetch('http://127.0.0.1:3000' + path, { redirect: 'error' });
  assert.equal(response.status, status, path);
  return response;
}

const html = await (await get('/')).text();
for (const [ext, type] of [['js', /javascript/], ['css', /text\/css/]]) {
  const entry = html.match(new RegExp('"(\\/assets/[^"]+\\.' + ext + ')"'))?.[1];
  assert.ok(entry, 'Missing entry for ' + ext);
  assert.match((await get(entry)).headers.get('content-type'), type);
  console.log(entry, 'OK');
}

const files = await readdir('dist/assets', { recursive: true, withFileTypes: true });
let count = 0;
for (const file of files.filter(f => f.isFile())) {
  const path = file.parentPath + '/' + file.name;
  const url = path.slice(4).split('/').map(encodeURIComponent).join('/');
  const served = Buffer.from(await (await get(url)).arrayBuffer());
  assert.ok(served.equals(await readFile(path)), url);
  count++;
}
console.log(count, 'static files identical');

const urls = new Set();
for (const name of ['permanentLibrary', 'permanentCharacters']) {
  JSON.parse(await readFile('src/studio/' + name + '.json', 'utf8'), (_, value) => {
    if (typeof value === 'string' && value.startsWith('/assets/')) urls.add(value);
    return value;
  });
}
for (const url of urls) {
  const response = await get(url);
  if (url.endsWith('.json')) await response.json();
  else {
    const body = Buffer.from(await response.arrayBuffer());
    if (url.endsWith('.glb')) assert.equal(body.toString('ascii', 0, 4), 'glTF', url);
    if (url.endsWith('.png')) assert.equal(body.toString('ascii', 1, 4), 'PNG', url);
  }
}
console.log(urls.size, 'registry URLs OK');
for (const path of ['/assets/missing.js', '/assets/hair/missing.glb', '/api/missing']) {
  assert.equal((await (await get(path, 404)).json()).ok, false);
}
assert.equal((await (await get('/api/storage-capabilities')).json()).filePersistenceSupported, false);
console.log('404 handling and production mode OK');
