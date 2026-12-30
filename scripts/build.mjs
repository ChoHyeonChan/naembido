// src/ 와 data/ 를 읽어 dist/ 에 정적 웹을 만든다. 쓰는 패키지는 없다.
//   SITE_URL=https://… node scripts/build.mjs        (하위 경로도 된다 : https://이름.github.io/naembido/)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { siteData, warehouse } from '../src/site.mjs';
import { NOTE, calendarFile } from '../src/lib/ics.js';
import { comingLunar, comingSolar, iso } from '../src/lib/lunar.js';
import { TURNS, turnPath } from '../src/lib/guess.js';
import { titleOf } from '../src/lib/people.js';
import { foundPage, howPage, missingPage } from '../src/pages/about.js';
import { birthdayPage, dayList, dayPage, nextDates, noteOf } from '../src/pages/days.js';
import { writePage } from '../src/pages/letter.js';
import { privacyPage } from '../src/pages/privacy.js';
import { readPage } from '../src/pages/read.js';
import { roomList, roomPage } from '../src/pages/rooms.js';
import { BRAND, LOGO } from '../src/pages/shell.js';
import { thingList, thingPage } from '../src/pages/things.js';
import { whoPage } from '../src/pages/who.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const src = (p) => path.join(ROOT, p);
const textOf = (p) => fs.readFileSync(src(p), 'utf8');
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export function build({ out = src('dist'), siteUrl = process.env.SITE_URL || (vercel ? `https://${vercel}/` : 'http://localhost:4173/'), dev = false } = {}) {
  if (!siteUrl.endsWith('/')) siteUrl += '/';
  // 한국 날짜로 오늘
  const today = iso(Date.now() + 9 * 3_600_000);
  const put = (p, body) => {
    const file = path.join(out, p);
    // 그대로인 파일은 다시 쓰지 않는다.
    if (fs.existsSync(file) && fs.readFileSync(file).equals(Buffer.from(body))) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  };
  const copy = (from, to) => put(to, fs.readFileSync(src(from)));
  const list = (dir, end) => fs.readdirSync(src(dir)).filter((f) => f.endsWith(end)).sort();

  // 브라우저가 받는 코드. 내용이 바뀌면 폴더 이름이 바뀌어 옛 코드와 섞이지 않는다.
  const fonts = JSON.parse(textOf('public/fonts/fonts.json'));
  const face = fonts.map((f) => `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-display:swap;src:url(../../fonts/${f.file}) format("woff2");unicode-range:${f.range}}`).join('\n');
  const css = `${face}\n${textOf('src/styles/site.css')}`;
  // 휴대폰 첫 화면의 꾸밈은 첫 HTML 에 넣는다. 나머지와 넓은 화면은 site.css 가 잇는다.
  const code = [...list('src/app', '.js').map((f) => `app/${f}`), ...list('src/lib', '.js').map((f) => `lib/${f}`)];
  const store = siteData({ siteUrl, today });
  // 첫 HTML 속 그림 주소는 쪽마다 깊이가 달라 뿌리부터 적는다. 지문은 그 뒤에 뜬다.
  const first = textOf('src/styles/first.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replaceAll('url(pots/', `url(${store.base}pots/`);
  const style = { text: first, seal: `sha256-${createHash('sha256').update(first).digest('base64')}` };
  const siteJson = JSON.stringify(warehouse(store));
  const hash = createHash('sha256').update(css).update(siteJson);
  code.forEach((f) => hash.update(textOf(`src/${f}`)));
  const v = dev ? 'dev' : hash.digest('hex').slice(0, 10);
  put(`a/${v}/site.css`, css);
  code.forEach((f) => put(`a/${v}/${f}`, textOf(`src/${f}`)));
  put('data/site.json', siteJson);

  const ctx = { ...store, v, style, repo: process.env.REPO_URL || '' };
  ctx.preload = fonts.filter((f) => f.first).map((f) => `<link rel="preload" href="${ctx.base}fonts/${f.file}" as="font" type="font/woff2" crossorigin>`).join('\n');

  // 물건 그림은 테두리 밖으로 조금 나가게 그렸다. 둘레를 8칸 넓혀 잘리지 않게 한다.
  for (const f of list('src/art', '.svg')) {
    const svg = textOf(`src/art/${f}`);
    put(`art/${f}`, svg.includes('viewBox="0 0 80 80"')
      ? svg.replace('viewBox="0 0 80 80"', 'width="480" height="480" viewBox="-8 -8 96 96"')
      : svg.replace('viewBox="0 0 184 128"', 'width="736" height="512" viewBox="0 0 184 128"'));
  }
  for (const f of list('src/pots', '.webp')) copy(`src/pots/${f}`, `pots/${f}`);
  for (const f of fonts) copy(`public/fonts/${f.file}`, `fonts/${f.file}`);
  copy('public/fonts/OFL.txt', 'fonts/OFL.txt');
  for (const f of list('public/og', '.png')) copy(`public/og/${f}`, `og/${f}`);
  for (const f of list('public/icons', '.png')) copy(`public/icons/${f}`, f);
  copy('public/qr.svg', 'qr.svg');
  put('favicon.svg', LOGO.replace('<svg viewBox="0 0 48 40" aria-hidden="true">', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -7 54 54"><rect x="-3" y="-7" width="54" height="54" rx="11" fill="#BDD3CA"/>'));
  put('site.webmanifest', JSON.stringify({
    name: BRAND, short_name: '냄비 칭찬', lang: 'ko', start_url: ctx.base, scope: ctx.base, display: 'minimal-ui', background_color: '#BDD3CA', theme_color: '#BDD3CA',
    icons: [{ src: `${ctx.base}icon-180.png`, sizes: '180x180', type: 'image/png' }, { src: `${ctx.base}icon-512.png`, sizes: '512x512', type: 'image/png' }],
  }));

  // 쪽
  const pages = new Map();
  const page = (p, html) => {
    if (pages.has(p)) throw new Error(`같은 주소가 두 번 : ${p}`);
    pages.set(p, html);
    put(p.endsWith('.html') ? p : `${p}index.html`, html);
  };
  page('', writePage(ctx, ctx.person('dad'), true));
  for (const p of ctx.people) {
    page(`to/${p.id}/`, writePage(ctx, p, false));
    page(`r/${p.id}/`, readPage(ctx, p));
  }
  page('thing/', thingList(ctx));
  for (const t of ctx.things) page(`thing/${t.id}/`, thingPage(ctx, t));
  page('room/', roomList(ctx));
  for (const r of ctx.rooms) page(`room/${r.id}/`, roomPage(ctx, r));
  page('when/', dayList(ctx));
  page('when/birthday/', birthdayPage(ctx));
  for (const d of ctx.days) page(`when/${d.id}/`, dayPage(ctx, d));
  for (const id of TURNS) page(turnPath(id), whoPage(ctx, id));
  page('found/', foundPage(ctx));
  page('how/', howPage(ctx));
  page('privacy/', privacyPage(ctx));
  page('404.html', missingPage(ctx));

  // 달력 파일. 생신은 월과 일마다 하나씩 미리 만들어 둔다. 아이폰 달력은 내려받은 진짜 파일이라야 바로 열린다.
  const two = (n) => String(n).padStart(2, '0');
  const calendar = (id, title, dates, more) => put(`cal/${id}.ics`, calendarFile({ id, title, note: NOTE, url: siteUrl, dates, stamp: today, ...more }));
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= 31; d++) {
      const day = `${two(m)}-${two(d)}`;
      if (d <= 30) calendar(`lunar-${day}`, '생일 추천서 쓰는 날', comingLunar(ctx.months, m, d, today, 5).map((x) => x.date));
      if (d <= new Date(Date.UTC(2028, m, 0)).getUTCDate()) calendar(`solar-${day}`, '생일 추천서 쓰는 날', comingSolar(m, d, today, 5).map((x) => x.date));
    }
  }
  for (const d of ctx.days.filter((x) => x.kind === 'fixed')) {
    for (const x of nextDates(ctx, d)) {
      calendar(`day-${x.date}`, `${x.name}, 추천서 쓰는 날`, [x.date], noteOf(ctx, d));
      // 보낸 뒤에 권하는 파일. 방금 보낸 분의 추천서가 적혀 있어야 해서 사람마다 하나씩 짓는다.
      for (const id of d.people) calendar(`day-${x.date}-${id}`, `${x.name}, ${titleOf(ctx.person(id))} 쓰는 날`, [x.date], noteOf(ctx, d, id));
    }
  }

  // 찾는 이를 위한 것
  const open = [...pages].filter(([, html]) => !html.includes('content="noindex"')).map(([p]) => p);
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${open.map((p) => `<url><loc>${new URL(p, siteUrl).href}</loc><lastmod>${ctx.week}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`);
  return { ctx, pages, v };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const began = performance.now();
  const { ctx, pages, v } = build({ dev: process.argv.includes('--dev') });
  console.log(`${ctx.siteUrl} : ${pages.size}쪽, 코드 ${v}, ${ctx.week} 주, ${Math.round(performance.now() - began)}ms`);
  if (!ctx.siteUrl.includes('//localhost') && !ctx.keeper.mail) console.warn('data/keeper.json 의 메일이 비어 있습니다. 처리방침에 적을 연락처라 올리기 전에 꼭 채워 주세요.');
  if (ctx.siteUrl.includes('//localhost') && !process.argv.includes('--dev')) console.warn('주소가 localhost 입니다. 올릴 것을 지을 때는 SITE_URL 을 주세요. 미리보기 그림과 달력 속 주소가 모두 이 주소로 들어갑니다.');
}
