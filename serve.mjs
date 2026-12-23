// Runs Big Goldie on this PC: serves the app's files and the SEC number service at http://localhost:8793/.
// Only this PC can reach it. "Open Big Goldie.bat" starts it. Always the same port, because the browser files the
// saved companies under the address.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeSec } from './service/sec.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };

// The contact email the SEC asks for, if the owner has put one in service/contact.txt
function contact() { try { return fs.readFileSync(path.join(DIR, 'service', 'contact.txt'), 'utf8').trim(); } catch (e) { return ''; } }

// Starts the server; the checks pass their own port and a fake SEC
export function start({ port = 8793, sec = makeSec({ contact: contact() }) } = {}) {
  const server = http.createServer(async (req, res) => {
    const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(body); };
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'This PC only');
      const u = new URL(req.url, 'http://localhost');
      if (u.pathname === '/sec') { const a = await sec(u.searchParams); return send(a.status, 'application/json; charset=utf-8', JSON.stringify(a.body)); }
      const rel = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1)), file = path.resolve(DIR, rel);
      const type = TYPES[path.extname(file)];
      if (!type || !file.startsWith(DIR + path.sep) || !fs.existsSync(file)) return send(404, 'text/plain', 'Not found');
      send(200, type, fs.readFileSync(file));
    } catch (e) { send(500, 'text/plain', 'Problem: ' + e.message); }
  });
  return new Promise((ok, bad) => { server.on('error', bad); server.listen(port, '127.0.0.1', () => ok(server)); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const url = 'http://localhost:8793/';
  try { await start(); console.log(`Big Goldie is running at ${url}\nKeep this window open while you use it; close it to stop.`); }
  catch (e) { if (e.code !== 'EADDRINUSE') throw e; console.log('Big Goldie is already running.'); }
  if (process.argv.includes('--open')) exec(`start "" "${url}"`);
}
