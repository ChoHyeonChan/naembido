// dist/ 를 배포한 것처럼 띄운다.  node scripts/serve.mjs [포트] [--watch]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { still } from '../api/still.js';

const port = Number(process.argv.find((a) => /^\d+$/.test(a))) || 4173;
const siteUrl = `http://localhost:${port}/`;
const OUT = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', ics: 'text/calendar; charset=utf-8', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8' };
const headers = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers;

// 쪽을 만드는 코드도 고칠 수 있게 빌드는 늘 새 프로세스에서 한다.
const build = () => spawnSync(process.execPath, [fileURLToPath(new URL('build.mjs', import.meta.url)), '--dev'], { env: { ...process.env, SITE_URL: siteUrl }, stdio: 'inherit' }).status === 0;
if (!build()) process.exit(1);
if (process.argv.includes('--watch')) {
  let timer;
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(build, 120);
  };
  for (const dir of ['src', 'data', 'public']) fs.watch(new URL(`../${dir}`, import.meta.url), { recursive: true }, again);
}

http.createServer(async (req, res) => {
  for (const h of headers) res.setHeader(h.key, h.value);
  let p;
  try {
    p = decodeURIComponent(new URL(req.url, siteUrl).pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  // 올린 곳에서는 Vercel 함수가 받는다. 키가 없으면 「답하지 않습니다」가 뜬다.
  if (p === '/api/still/') {
    const answer = await still(new Request(new URL(req.url, siteUrl), { method: req.method }));
    res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
    return;
  }
  const file = path.join(OUT, p.endsWith('/') ? `${p}index.html` : p);
  if (!file.startsWith(OUT)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': TYPE.html }).end(fs.readFileSync(path.join(OUT, '404.html')));
    return;
  }
  if (fs.statSync(file).isDirectory()) {
    res.writeHead(308, { Location: encodeURI(`${p}/`) }).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPE[file.split('.').at(-1)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(fs.readFileSync(file));
}).on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`${port} 번을 다른 프로그램이 쓰고 있습니다. npm run dev -- ${port + 1} 처럼 다른 번호를 주세요.`);
  process.exit(1);
}).listen(port, '127.0.0.1', () => console.log(siteUrl));
