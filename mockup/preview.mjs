import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const files = new Map([
  ['/', 'index.html'],
  ['/about.html', 'about.html'],
  ['/nakaniwa/', 'nakaniwa/index.html'],
  ['/yoru-wo-hodoku-eki/', 'yoru-wo-hodoku-eki/index.html'],
]);
for (const file of [
  'assets/style.css',
  'assets/reader.js',
  'assets/station-cover.webp',
  'assets/station-illustration.webp',
  'yoru-wo-hodoku-eki/s01/ep01.html',
  'yoru-wo-hodoku-eki/s02/ep01.html',
  'yoru-wo-hodoku-eki/s02/ep03.html',
]) {
  files.set('/' + file, file);
}
for (const [route, file] of [...files]) {
  if (route.endsWith('/')) files.set(route + 'index.html', file);
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
};

const port = Number(process.argv[2] ?? 8765);
createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  const file = files.get(path);
  if (!file) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const data = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data);
  } catch {
    response.writeHead(500).end('Could not load the preview file');
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
