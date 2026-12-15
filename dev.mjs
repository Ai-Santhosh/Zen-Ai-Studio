/* Run Zen-Ai-Studio with accounts and the dashboard on this computer: node dev.mjs [port]

   Serves the site, and also runs the server code in functions/api
   with a local database in .local/students.db, the way Cloudflare runs it.
   The teacher key comes from TEACHER_KEY in .dev.vars, or is "local-teacher-key". */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { local } from './lib/d1-local.mjs'; import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2]) || 4180;
const vars = fs.existsSync(path.join(root, '.dev.vars')) ? fs.readFileSync(path.join(root, '.dev.vars'), 'utf8') : '';
const key = process.env.TEACHER_KEY || (vars.match(/^TEACHER_KEY\s*=\s*"?([^"\n]+)"?/m) || [])[1] || 'local-teacher-key';
fs.mkdirSync(path.join(root, '.local'), { recursive: true });
const DB = local(process.env.ZEN_DB || path.join(root, '.local/students.db'));
const env = { DB, TEACHER_KEY: key };

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8' };

async function api(req, res, url) {
  const name = url.pathname.slice('/api/'.length);
  const src = path.join(root, 'functions/api', `${name}.js`);
  if (!/^[a-z-]+$/.test(name) || !fs.existsSync(src)) { res.writeHead(404).end(); return; }
  const mod = await import(pathToFileURL(src).href);
  const handler = mod[`onRequest${req.method.charAt(0)}${req.method.slice(1).toLowerCase()}`];
  if (!handler) { res.writeHead(405).end(); return; }
  const chunks = []; for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const out = await handler({ request, env });
  res.writeHead(out.status, Object.fromEntries(out.headers)).end(Buffer.from(await out.arrayBuffer()));
}

function page(res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  let f = path.join(root, path.normalize(rel));
  if (!f.startsWith(root + path.sep) || /[\\/]\.|[\\/](functions|lib)[\\/]/.test(f.slice(root.length))) { res.writeHead(404).end(); return; }
  if (!path.extname(f) && fs.existsSync(f + '.html')) f += '.html';   // /teacher is teacher.html, as on Cloudflare
  fs.readFile(f, (err, body) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) api(req, res, url).catch(e => { console.error(e); res.writeHead(500).end(); });
  else page(res, url);
}).listen(port, '127.0.0.1', () => {
  console.log(`Zen-Ai-Studio: http://localhost:${port}`);
  console.log(`Teacher dashboard: http://localhost:${port}/teacher  (key: ${process.env.TEACHER_KEY ? 'from TEACHER_KEY' : vars.includes('TEACHER_KEY') ? 'from .dev.vars' : key})`);
});
