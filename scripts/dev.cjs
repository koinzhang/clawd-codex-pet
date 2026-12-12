const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./layout.cjs');
const { renderViewer } = require('./viewer.cjs');
const { build } = require('../build.cjs');

const clients = new Set();
let html, error, timer, building = false, changed = false;
let revision = 0;

function notify(client) {
  client.write('data: ' + JSON.stringify({ revision, error }) + '\n\n');
}

async function refresh() {
  if (building) {
    changed = true;
    return;
  }
  building = true;
  try {
    html = await renderViewer(async plan => (await build(plan)).website);
    revision++;
    error = null;
    console.log('Updated V2 and V3');
  } catch (err) {
    error = err.message;
    console.error(error);
  } finally {
    building = false;
    for (const client of clients) notify(client);
    if (changed) {
      changed = false;
      schedule();
    }
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(refresh, 150);
}

const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    clients.add(res);
    res.on('close', () => clients.delete(res));
    notify(res);
  } else if (req.url === '/live.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    fs.createReadStream(path.join(root, 'viewer', 'live.js')).pipe(res);
  } else if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const page = html ?? '<!doctype html><meta charset="utf-8"><body><pre id="error"></pre></body>';
    res.end(page.replace('</body>', `<script src="/live.js" data-revision="${revision}"></script></body>`));
  } else {
    res.writeHead(404).end();
  }
});

for (const dir of ['svg', 'config', 'viewer', 'package']) {
  fs.watch(path.join(root, dir), { recursive: true }, (_event, file) => {
    if (!file || /\.(svg|json|css|html|js)$/.test(file)) schedule();
  });
}

refresh().then(() => {
  server.once('error', err => {
    if (err.code !== 'EADDRINUSE' || process.env.PORT !== undefined) throw err;
    console.log('Port 4173 is in use. Selecting an available port.');
    server.listen(0, '127.0.0.1');
  });
  server.once('listening', () => {
    console.log('Clawd  http://127.0.0.1:' + server.address().port + '/');
  });
  server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1');
});
