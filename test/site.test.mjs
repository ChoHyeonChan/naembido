// 지은 웹을 통째로 읽어 약속을 지켰는지 본다. 하위 경로에 올려도 되는지 보려고 /sub/ 아래로 짓는다.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { build } from '../scripts/build.mjs';
import { fits } from '../scripts/store.mjs';
import { nextFor } from '../src/lib/again.js';
import { esc, fullDay } from '../src/lib/html.js';
import { hasFinal } from '../src/lib/josa.js';
import { LIMIT, decodeLetter } from '../src/lib/letter.js';
import { comingLunar } from '../src/lib/lunar.js';
import { saidOf, sinceOf, titleOf } from '../src/lib/people.js';
import { nextCount } from '../src/lib/rest.js';
import { TURNS, nextTurn, seatsFor, turnPath } from '../src/lib/guess.js';
import { foundPage } from '../src/pages/about.js';
import { aloneLine, aloneOf } from '../src/pages/alone.js';
import { askedLine, mostAsked, restLine } from '../src/pages/asked.js';
import { writePage } from '../src/pages/letter.js';
import { original } from '../src/pages/parts.js';
import { thingPage } from '../src/pages/things.js';
import { whoPage } from '../src/pages/who.js';
import { weeklyPart } from '../src/pages/weekly.js';
import { siteData } from '../src/site.mjs';
import { sealOf } from '../src/weekly/match.js';
import { praiseJudge } from '../src/weekly/praise.js';
import { compareStay, stayBook } from '../src/weekly/stay.js';

const out = path.join(os.tmpdir(), 'naembi-test');
const siteUrl = 'https://example.com/sub/';
const { ctx, pages } = build({ out, siteUrl });
const each = (check) => {
  const wrong = [...pages].flatMap(([p, html]) => check(html, p).map((what) => `/${p} : ${what}`));
  assert.deepEqual(wrong, []);
};
const inner = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

test('안쪽 링크와 그림이 가리키는 것이 모두 있다', () => {
  each((html) => inner(html, /(?:href|src|content)="([^"]+)"/g)
    .map((to) => to.replace(siteUrl, '/sub/'))
    .filter((to) => to.startsWith('/'))
    .filter((to) => {
      const p = to.slice('/sub/'.length).split(/[?#]/)[0];
      return !to.startsWith('/sub/') || !(pages.has(p) || (p && !p.endsWith('/') && fs.existsSync(path.join(out, p))));
    }));
});

test('빌린 말마다 물건, AI, 측정 주, 그 AI의 답으로 가는 링크가 붙어 있다', () => {
  let seen = 0;
  each((html) => [...inner(html, /<article class="pot[^>]*>(.*?)<\/article>/gs), ...inner(html, /<li>((?:<a [^>]*class="pic".*?<\/a>)?<div><p>.*?)<\/li>/gs)]
    .filter((pot) => pot.trim())
    .filter((pot) => {
      seen += 1;
      return !(/https:\/\/www\.genrank\.com\/ko-kr\/q\/[a-z0-9-]+#model-answers:~:text=[^" ]+,-[^" ]+"/.test(pot) && /\d+월 \d+일 주(?:<\/span>)? .+의 답/.test(pot));
    }));
  assert.ok(seen > 500, `${seen}군데를 봤다`);
});

test('자바스크립트 없이 받은 첫 HTML 에 빌릴 수 있는 말이 다 들어 있다', () => {
  for (const p of ctx.people) for (const l of ctx.lines.filter((x) => x.to.includes(p.id))) assert.ok(pages.get(`to/${p.id}/`).includes(esc(l.text)), `${p.id} ${l.id}`);
  for (const l of ctx.lines) assert.ok(pages.get(`thing/${l.thing}/`).includes(esc(l.text)), l.id);
});

test('한 쪽 안에서 같은 id 를 두 번 쓰지 않는다', () => {
  each((html) => {
    const ids = inner(html, / id="([^"]+)"/g);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
});

test('보낸 분께 다음에 쓸 날은 이레가 지난 가까운 날이고, 없거나 반년 넘게 남았으면 생신을 권한다', () => {
  const days = [['2027-01-01', '새해 첫날', ['dad']], ['2027-02-07', '설날', ['dad']], ['2027-05-21', '부부의 날', ['wife']]];
  assert.deepEqual(nextFor(days, 'dad', '2026-12-29'), { date: '2027-02-07', name: '설날' });
  assert.deepEqual(nextFor(days, 'dad', '2026-12-20'), { date: '2027-01-01', name: '새해 첫날' });
  assert.equal(nextFor(days, 'dad', '2027-01-31'), null, '이레 뒤는 아직 이르다');
  assert.equal(nextFor(days, 'wife', '2026-11-01'), null, '반년 넘게 남은 날');
  assert.equal(nextFor(days, 'friend', '2026-12-29'), null, '정해진 날이 없는 사람');
  // 화면이 고를 수 있는 날마다 달력 파일이 있다.
  const said = JSON.parse(pages.get('').match(/id="sent" hidden data-days="([^"]+)"/)[1].replaceAll('&quot;', '"'));
  assert.ok(said.length >= 6);
  for (const [date, name, people] of said) {
    // 파일에는 방금 보낸 분의 추천서와 주소가 적혀 있어야 한다. 아빠에게 보냈는데 할머니 추천서가 적히던 적이 있다.
    for (const id of people) {
      const file = fs.readFileSync(path.join(out, `cal/day-${date}-${id}.ics`), 'utf8').replaceAll('\r\n ', '');
      assert.match(file, new RegExp(`SUMMARY:${name}\\\\, ${titleOf(ctx.person(id))} 쓰는 날`));
      assert.ok(file.includes(`DESCRIPTION:${titleOf(ctx.person(id))}는 이렇게`) && file.includes(`URL:${siteUrl}to/${id}/\r\n`), `${name} ${id}`);
    }
  }
});

test('쪽마다 제목과 설명과 공유 그림이 다르고 큰 제목은 하나다', () => {
  const open = [...pages].filter(([, html]) => !html.includes('content="noindex"'));
  for (const re of [/<title>(.*?)<\/title>/, /<meta name="description" content="(.*?)">/]) {
    const all = open.map(([, html]) => html.match(re)[1]);
    assert.equal(new Set(all).size, open.length);
    assert.ok(all.every((t) => t.length >= 12 && t.length <= 170), all.find((t) => t.length < 12 || t.length > 170));
  }
  for (const [p, html] of open) assert.equal(html.match(/<h1[ >]/g).length, 1, p);
  const cards = open.map(([, html]) => html.match(/<meta property="og:image" content=".*?\/og\/([\w-]+\.png)">/)[1]);
  assert.equal(new Set(cards).size, open.length, '공유 그림이 겹친다');
  for (const f of cards) assert.ok(fs.existsSync(new URL(`../public/og/${f}`, import.meta.url)), f);
  const map = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
  assert.deepEqual(inner(map, /<loc>(.*?)<\/loc>/g), open.map(([p]) => siteUrl + p));
});

// 「동네은」, 「차고은」처럼 이름이 바뀌어 들어가는 자리에서 토씨가 틀리는 것을 잡는다.
test('이름 뒤에 붙는 토씨가 받침에 맞는다', () => {
  const names = [...new Set([...ctx.things, ...ctx.rooms, ...ctx.people, ...ctx.ais, ...ctx.days].map((x) => x.name))].filter((n) => n.length > 1 || hasFinal(n));
  const wrong = names.map((n) => n + `(?:${['은는', '이가', '을를', '과와'].map((pair) => pair[hasFinal(n) ? 1 : 0]).join('|')})`);
  const re = new RegExp(`(?<![가-힣])(?:${wrong.join('|')})(?=[ ,.])`, 'g');
  each((html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').match(re) ?? []);
});

test('숫자를 말하는 쪽에는 그 수를 센 질문이 GenRank 링크로 다 붙어 있다', () => {
  const measured = ctx.things.filter((t) => ctx.latest.things[t.id]);
  const asks = (p) => new Set(inner(pages.get(p), /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/([a-z0-9-]+)#model-answers"/g));
  assert.deepEqual(measured.filter((t) => !asks('found/').has(t.question)).map((t) => t.id), []);
  for (const r of ctx.rooms) assert.deepEqual(r.things.filter((id) => !asks(`room/${r.id}/`).has(ctx.thing(id).question)), [], r.id);
  // 첫 화면의 큰 숫자와 물건 목록은 숫자 바로 옆에 그 질문이 있어야 한다.
  const pot = ctx.thing('iron-pot'), question = (t) => `href="https://www.genrank.com/ko-kr/q/${t.question}#model-answers"`;
  assert.match(pages.get('').match(/<h1>.*?<\/h1>/s)[0], new RegExp(`${question(pot).replaceAll('.', '\\.')}[^>]*>${ctx.count(pot.id).praise}번</a>`));
  const shelf = inner(pages.get('thing/'), /<li>(<a href="[^"]*\/thing\/.*?)<\/li>/gs);
  assert.deepEqual(ctx.things.filter((t) => !shelf.some((li) => li.includes(`/thing/${t.id}/"`) && li.includes(question(t)))).map((t) => t.id), []);
});

test('제목의 두 물건은 같은 주에 들은 수를 말하고, 둘째는 첫 냄비에 붙은 말의 물건이다', () => {
  const pot = ctx.count('iron-pot');
  for (const p of ctx.people) {
    const h1 = pages.get(`to/${p.id}/`).match(/<h1>.*?<\/h1>/s)[0], first = ctx.line(p.first[0]).thing;
    const [, id, n] = h1.match(/<span id="beside">.*?data-thing="([a-z-]+)".*?>(\d+)번<\/a><\/span>/s);
    const c = ctx.count(id);
    assert.deepEqual([c.praise, c.week], [Number(n), pot.week], p.id);
    if (first !== 'iron-pot' && ctx.count(first).week === pot.week && ctx.count(first).praise) assert.equal(id, first, p.id);
    else assert.notEqual(id, 'iron-pot', p.id);
  }
});

test('받는 사람을 아직 안 정한 새 말은 어린 사람의 쪽에 싣지 않는다', () => {
  const open = ctx.fresh.filter((l) => !l.to.length), young = ctx.people.filter((p) => p.young);
  assert.ok(young.length);
  assert.deepEqual(young.flatMap((p) => open.filter((l) => pages.get(`to/${p.id}/`).includes(esc(l.text))).map((l) => `${p.id} ${l.id}`)), []);
});

test('모든 쪽에서 개인정보 처리방침으로 갈 수 있고, 브라우저에 적어 두는 것이 거기 다 적혀 있다', () => {
  each((html) => (/<a class="law" href="\/sub\/privacy\/">개인정보 처리방침<\/a>/.test(html) ? [] : ['링크가 없다']));
  const page = pages.get('privacy/'), dir = path.join(import.meta.dirname, '../src/app');
  const keys = new Set(fs.readdirSync(dir).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').match(/naembi-[a-z]+/g) ?? []));
  assert.ok(keys.size >= 4, [...keys].join());
  // 법이 적으라고 한 것 : 항목, 목적, 기간, 넘기는 곳, 나라 밖으로 가는 일, 권리, 지키는 방법, 맡은 곳
  const must = [...keys, 'IP 주소', '쓰는 곳', '두는 기간', '넘기는 곳', 'Vercel Inc.', '미국', '제28조의8', '쿠키', '법정대리인', '지키는 방법', '맡은 사람', '연락처', '적용합니다'];
  assert.deepEqual(must.filter((t) => !page.includes(t)), []);
});

test('답장 띠와 받은 줄은 사람마다 따로 있는 쪽에만 숨겨 두고, 첫 화면에는 싣지 않는다', () => {
  assert.doesNotMatch(pages.get(''), /id="(replyNote|got)"/);
  assert.deepEqual(ctx.people.filter((p) => !['replyNote', 'got'].every((id) => pages.get(`to/${p.id}/`).includes(`id="${id}" hidden`))).map((p) => p.id), []);
  // 답장 화면으로 넘기는 것이 처리방침에 다 적혀 있다
  assert.match(pages.get('privacy/'), /naembi-reply\)<\/b> : 보낸 분의 이름과 마지막 줄, 보낸 분이 물은 질문, 답장하는 분\(예 : 아빠\)\./);
  assert.match(pages.get('privacy/'), /naembi-draft\)<\/b> : [^<]*답장이면 보낸 분의 이름과 마지막 줄, 보낸 분이 물은 질문도/);
  // 달력 파일은 서버에서 받아서 이름이 접속 기록에 남는다. 날짜와 받는 사람이 붙은 파일이 있으면 처리방침에도 그 꼴이 적혀 있어야 한다
  const named = /day-\d{4}-\d\d-\d\d-dad\.ics/;
  assert.ok(!fs.readdirSync(path.join(out, 'cal')).some((f) => named.test(f)) || named.test(pages.get('privacy/')));
});

test('이번 주에 새로 들은 말이 첫 화면에 있고, 다른 사람에게 어울리는 말이면 그 사람에게 담긴다', () => {
  const fresh = ctx.fresh.filter((l) => l.week === ctx.week).slice(0, 8);
  // 새 말이 한 줄도 없는 주에는 그 자리를 통째로 뺀다. 그런 주에도 월요일 갱신은 멈추지 않아야 한다.
  assert.equal(pages.get('').includes('id="fresh"'), fresh.length > 0);
  const rows = inner(pages.get('').match(/<ul class="heard">.*?<\/ul>/s)?.[0] ?? '', /<li>(.*?)<\/li>/gs);
  for (const l of fresh) {
    const li = rows.find((r) => r.includes(`?with=${l.id}"`));
    assert.ok(li?.includes(esc(l.text)), l.id);
    if (l.to.length && !l.to.includes('dad')) assert.ok(li.includes(`data-for="${l.to[0]}"`), l.id);
    else assert.ok(li.includes('/to/dad/?with=') && !li.includes('data-for='), l.id);
  }
});

test('다 쓴 보기 주소가 풀리고, 보기라는 띠는 그 주소에만 붙는다', () => {
  const [, to, hash] = ctx.sample.match(/\/r\/([a-z]+)\/#(.+)$/);
  const letter = decodeLetter(hash, ctx.people.map((p) => p.id));
  assert.equal(letter.to, to);
  assert.equal(letter.lines.length, 3);
  letter.lines.forEach((id) => ctx.line(id));
  assert.ok(letter.strokes.length > 5, '보기의 마지막 줄은 손글씨다');
  assert.deepEqual(letter.strokes.flatMap((s, i) => (s[0][2] ? [[i, s[0][2]]] : [])), [[13, 2]], '보기는 「고마워」까지 쓰고 멈췄다가 「요」를 쓴다');
  assert.deepEqual([...pages].filter(([, html]) => html.includes(' data-sample="')).map(([p]) => p), [`r/${to}/`]);
  assert.ok(pages.get(`r/${to}/`).includes(` data-sample="${hash}"`));
});

test('방끼리는 같은 주에 잰 물건으로만 견준다', () => {
  for (const r of ctx.rooms) {
    const now = r.things.map((id) => ctx.latest.things[id]).filter(Boolean);
    assert.equal(r.sentences, now.reduce((n, c) => n + c.sentences, 0), r.id);
    assert.equal(r.praise, now.reduce((n, c) => n + c.praise, 0), r.id);
  }
});

test('해가 바뀐 첫날에도 지난해에 시작한 음력 달의 생신을 찾는다', () => {
  const next = siteData({ siteUrl, today: '2027-01-01' });
  assert.equal(comingLunar(next.months, 11, 25, next.today, 1)[0].date, '2027-01-02');
});

test('잰 주가 지나면 「이번 주」라고 하지 않는다', () => {
  const week = ctx.latest.week;
  const on = (days) => siteData({ siteUrl, today: new Date(Date.parse(week) + days * 86_400_000).toISOString().slice(0, 10) }).now;
  assert.equal(on(0), '이번 주');
  assert.equal(on(6), '이번 주');
  assert.match(on(7), /^\d+월 \d+일 주$/);
});

// 시험하려고 지어낸 주. 진짜 측정이 아니라서 data/ 에 두지 않는다. said 에 적은 물건 말고는 주마다 같은 수를 들었다.
function madeUp(week, said = {}) {
  const w = { ...structuredClone(ctx.latest), week };
  for (const t of ctx.things) w.things[t.id] = { ...(w.things[t.id] ?? ctx.count(t.id)), by: Object.fromEntries(ctx.ais.map((a) => [a.id, 5])), praise: said[t.id] ?? 30 };
  w.folks.dad = w.words.고맙다 = 0;
  return w;
}
// 세어 본 결과의 다른 절이 바뀌어도 깨지지 않게, 새 절은 따로 지어 보고 쪽에는 들어갔는지만 본다.
function pagesOf(weeks) {
  const site = { ...siteData({ siteUrl, today: '2027-01-12', weeks }), v: ctx.v, style: ctx.style };
  return { ctx: site, part: weeklyPart(site), found: () => foundPage(site), thing: (id) => thingPage(site, site.thing(id)) };
}
const moves = (html) => [...html.matchAll(/<img src="\/sub\/art\/([a-z-]+)\.svg"[^>]*><span><b>(\d+)번<i>에서<\/i> (\d+)번<\/b>/g)].map(([, id, was, now]) => [id, Number(was), Number(now)]);

test('두 주가 쌓이면 칭찬이 많이 는 물건과 준 물건을 적고, 답이 덜 온 물건은 견주지 않는다', () => {
  const a = madeUp('2026-12-27', { 'iron-pot': 50, plant: 41, perfume: 60, tent: 50 });
  const b = madeUp('2027-01-03', { 'iron-pot': 47, plant: 52, perfume: 63, tent: 9, 'e-bike': 32 });
  // 텐트는 한 곳이 답하지 않아서 줄었다.
  delete b.things.tent.by.google;
  const { part, found, thing } = pagesOf([a, b]);
  // 전기자전거는 두 번만 달라져서 「많이」에는 못 들고, 달라진 물건으로는 센다.
  assert.deepEqual(moves(part), [['plant', 41, 52], ['perfume', 60, 63], ['iron-pot', 50, 47]]);
  assert.deepEqual(moves(found()), moves(part));
  assert.ok(part.includes(`<p>GenRank.com은 1월 3일 주에도 AI ${ctx.ais.length}곳에 똑같이 물었습니다. 물건 ${ctx.things.length - 1}가지 가운데 4가지는 칭찬 수가 12월 27일 주와 달랐습니다.`), part);
  assert.ok(part.includes(`href="https://www.genrank.com/ko-kr/q/${ctx.thing('plant').question}#model-answers"`));
  assert.match(part, /같은 질문인데 한 주 만에.*같은 물건을 두고 AI가 다르게 답했습니다/s);
  assert.match(thing('iron-pot'), /12월 27일 주에 50번<\/span>, <span class="nb">1월 3일 주에 47번<\/span>입니다\. 같은 것을 물어도 AI의 답은 주마다 다릅니다/);
  assert.ok(!thing('tent').includes('주마다 들은 칭찬'));
  // 두 주에 같은 수를 들은 물건에는 수만 적는다.
  const still = ctx.things.find((t) => a.things[t.id].praise === b.things[t.id].praise).id;
  assert.match(thing(still), /12월 27일 주에 30번<\/span>, <span class="nb">1월 3일 주에 30번<\/span>입니다\.<\/p>/);
  // 새 주는 월요일에 저절로 올라간다. 글꼴에 없는 글자가 있으면 그날 멈추므로 여기서 먼저 본다.
  assert.ok(fits((part + thing('iron-pot')).replace(/<script.*?<\/script>|<[^>]*>|\n/gs, '')));
});

test('쓰는 화면은 이번 답에 「고맙다」가 몇 번 나왔는지 적는다', () => {
  const said = (n) => {
    const w = madeUp('2026-12-27');
    w.words.고맙다 = n;
    return writePage(pagesOf([w]).ctx, ctx.person('dad'), true).replace(/<[^>]*>/g, '').match(/「고맙다」는 [^.]*\./)[0];
  };
  assert.equal(said(0), '「고맙다」는 한 번도 없었습니다.');
  assert.equal(said(3), '「고맙다」는 3번뿐이었습니다.');
  assert.equal(said(12), '「고맙다」는 12번 나왔습니다.');
});

test('일요일에 잰 답은 다음 날인 월요일에 다시 세고, 심사 동안의 월요일은 건너뛴다', () => {
  assert.deepEqual(['2026-12-27', '2027-01-03', '2027-01-10', '2027-01-17'].map(nextCount), ['2027-01-04', '2027-01-11', '2027-01-25', '2027-01-25']);
});

// 월요일마다 새 주가 저절로 올라간다. 실린 답이 몇 번 되물었든 센 대로 적었는지만 본다.
test('되물은 수와 그림은 모아 둔 답과 같다', () => {
  const { asked: book } = ctx, a = mostAsked(ctx), back = book.rows.filter((r) => r.text).length;
  const html = pages.get('found/'), text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.equal(book.answers, Object.values(ctx.latest.things).filter((t) => book.ai in t.by).length, '모아 둔 답의 수');
  assert.equal(ctx.latest.ais[book.ai].asks, back, '센 수');
  // 빌려 쓰는 물음 열 개는 그 주의 답에 글자까지 그대로 있는 말이다.
  for (const q of ctx.asks.filter((x) => x.week === book.week)) assert.equal(book.rows.find((r) => r.thing === q.thing).text, q.text, q.id);
  if (!a) return;
  assert.ok(text.includes(askedLine(a)), askedLine(a));
  // 다른 AI 들의 수는 첫 화면과 세어 본 결과에 똑같이 적힌다.
  const others = ctx.ais.filter((x) => x.id !== book.ai), done = others.map((x) => [Object.values(ctx.latest.things).filter((t) => x.id in t.by).length, ctx.latest.ais[x.id].asks]);
  assert.deepEqual([a.rest.ais, a.rest.answers, a.rest.back], [others.length, ...[0, 1].map((i) => done.reduce((n, d) => n + d[i], 0))]);
  for (const page of [html, pages.get('')]) assert.ok(page.replace(/<[^>]*>/g, '').includes(restLine(a)), restLine(a));
  assert.equal(restLine({ rest: { ais: 5, answers: 209, back: 0 } }), '다른 AI 5곳은 답 209편 가운데 한 편도 되묻지 않았습니다.');
  assert.equal(text.includes(`지난 칭찬 ${a.praise}문장 가운데 그대로 ${a.kept}문장`) && text.includes(`지난 질문 ${a.pairs}개 가운데 그대로 ${a.asks}개`), a.stay, '견준 수');
  for (const r of a.rows) assert.ok(html.includes(`<li>${esc(r.text)}<small>`), r.thing);
  for (const q of ctx.asks) assert.ok(html.includes(`/sub/to/${q.to[0]}/?ask=${q.id}"`), q.id);
});

test('다 되물은 주에만 「다」를 붙이고, 몇 번 빠진 주에는 센 대로 적고, 많이 빠진 주에는 그 말을 내린다', () => {
  const all = ctx.things.length, few = Math.ceil(all / 10) + 1;
  // 앞에서부터 quiet 번은 되묻지 않고 그냥 답한 주. lost 는 답이 안 온 물건의 수
  const week = (quiet, { lost = 0, ...more } = {}) => ({ ...ctx, latest: { ...ctx.latest, twins: null }, asked: {
    week: '2027-01-03', before: '2026-12-27', ai: 'naver-tab', answers: all - lost, pairs: all, asks: all - 3, praise: 180, kept: 2,
    rows: ctx.things.slice(lost).map((t, i) => ({ thing: t.id, text: i < quiet ? '' : '누구와 함께 가시나요?', seals: [] })), ...more } });
  const screens = (c) => [foundPage(c), writePage(c, ctx.person('dad'), true), writePage(c, ctx.person('mom'), false)].map((h) => h.replace(/<style>.*?<\/style>|<script.*?<\/script>/gs, '').replace(/<[^>]*>/g, ''));
  for (const text of screens(week(0))) assert.ok(text.includes(`네이버 AI 탭에 물건 ${all}가지를 물었더니 ${all}번 다 되물었습니다`), '다 되물은 주');
  for (const text of screens(week(1))) {
    assert.ok(text.includes(`물건 ${all}가지를 물었더니 ${all - 1}번 되물었습니다`), '한 번 빠진 주');
    assert.ok(!text.includes('다 되물었습니다'), '한 번 빠졌는데 다 되물었다고 한다');
  }
  assert.ok(!screens(week(1))[0].includes('「」'), '되묻지 않은 답을 빈칸으로 싣는다');
  // 답이 하나 안 온 주에는 물은 수라고 하지 않는다.
  for (const text of screens(week(0, { lost: 1 }))) assert.ok(text.includes(`네이버 AI 탭은 물건 ${all - 1}가지에 답하며 ${all - 1}번 다 되물었습니다`), '답이 덜 온 주');
  assert.equal(mostAsked(week(few)), null);
  for (const text of screens(week(few))) assert.ok(!/번 (다 )?되물었습니다|그대로 \d+개/.test(text), '열에 하나 넘게 빠진 주');
  // 크게 적지 않는 주에도 사람에게 물어볼 말은 그대로 고를 수 있다
  for (const q of ctx.asks) assert.ok(foundPage(week(few)).includes(`/sub/to/${q.to[0]}/?ask=${q.id}"`), q.id);
  // 질문이 절반도 안 남은 주에는 「질문은 남았습니다」를 적지 않는다.
  const stays = /질문은 남았습니다|되물은 말 \d+개 가운데/;
  assert.ok(screens(week(0)).slice(0, 2).every((text) => stays.test(text)), '질문이 남은 주');
  for (const text of screens(week(0, { asks: all / 2 }))) assert.ok(!stays.test(text), '질문도 바뀐 주');
});

test('한 주 뒤에도 남은 칭찬은 같은 질문에 같은 AI가 한 답끼리 글자까지 견줘 세고, 많이 남은 주에는 적지 않는다', () => {
  const judge = { isPraise: (s) => s.includes('좋') };
  const book = (week, texts) => stayBook(week, Object.entries(texts).map(([at, text]) => ({ week, thing: at.split('/')[0], ai: at.split('/')[1], text })), judge.isPraise);
  const was = book('2026-12-27', { 'plant/claude': '향이 정말 좋습니다. 물은 적게 주세요. 잎이 참 좋습니다.', 'plant/gemini': '향이 정말 좋습니다.', 'tent/claude': '튼튼해서 좋습니다.' });
  const now = book('2027-01-03', { 'plant/claude': '향이 정말 좋습니다. 잎이 아주 좋습니다.', 'plant/gemini': '잎이 참 좋습니다.' });
  // 한 글자라도 다르거나 다른 AI 가 한 말이면 남은 것이 아니다. 답이 안 온 자리는 견주지 않는다.
  assert.deepEqual(compareStay(was, now), { pairs: 2, praise: 3, kept: 1 });
  // 실은 수는 센 주와 맞는다.
  const text = (c) => foundPage(c).replace(/<style>.*?<\/style>|<script.*?<\/script>/gs, '').replace(/<[^>]*>/g, '');
  const on = { ...ctx, stay: { before: '2026-12-27', week: '2027-01-03', pairs: 250, praise: 1800, kept: 9 } };
  assert.ok(text(on).includes('지난 칭찬 1,800문장 가운데 그대로 9문장'));
  for (const stay of [null, { ...on.stay, kept: 90 }, { ...on.stay, pairs: 120 }]) assert.ok(!text({ ...on, stay }).includes('한 주를 거의 못 갑니다'));
  if (ctx.stay) assert.ok(ctx.stay.pairs <= ctx.latest.answers && ctx.stay.praise <= ctx.weeks.find((w) => w.week === ctx.stay.before).praise && ctx.stay.kept <= ctx.stay.praise);
});

test('두 물건이 똑같이 들은 칭찬이 하나라도 나온 주에는 그런 칭찬이 없다고 하지 않는다', () => {
  const twins = ctx.latest.twins, all = Object.keys(ctx.latest.things).length;
  const text = (html) => html.replace(/<style>.*?<\/style>|<script.*?<\/script>/gs, '').replace(/<[^>]*>/g, '');
  // 되물은 이야기가 있는 주에는 그 이야기가 앞에 서니, 여기서는 그 이야기가 없는 주로 본다.
  const week = (more) => ({ ...ctx, asked: null, latest: { ...ctx.latest, twins: { ...twins, ...more } } });
  const most = twins.most ?? { text: '구매 전 체크포인트', things: Object.keys(ctx.latest.things) };
  const none = week({ praise: 0, times: Math.max(twins.times, 20), most }), a = aloneOf(none);
  if (a) {
    // 표에 선 물건은 서로 다르고, 오른쪽 말을 정말로 들었다.
    assert.equal(new Set(a.rows.map((r) => r.thing)).size, a.rows.length);
    for (const r of a.rows) assert.ok(r.week === ctx.latest.week && most.things.includes(r.thing), r.text);
    for (const html of [foundPage(none), writePage(none, ctx.person('dad'), true)]) assert.ok(text(html).includes(aloneLine));
    // 되물은 이야기가 있는 주에는 첫 화면에 그 이야기만 적고, 세어 본 결과에서는 그다음에 온다.
    const both = { ...none, asked: ctx.asked }, first = mostAsked(both);
    if (first) {
      const found = text(foundPage(both)), home = text(writePage(both, ctx.person('dad'), true));
      assert.ok(home.includes(askedLine(first)) && !home.includes(aloneLine), '첫 화면');
      assert.ok(found.indexOf(askedLine(first)) < found.lastIndexOf(aloneLine.slice(0, -1)) && foundPage(both).match(/<h1>(.*?)<\/h1>/s)[1].includes('되물었습니다'), '세어 본 결과');
    }
    // 한 AI 만 붙인 말에는 그 이름을 적고, 여러 곳이 붙였거나 누가 붙였는지 모르면 이름을 안 적는다.
    const told = (ais, things = Object.keys(ctx.latest.things)) => [foundPage, (c) => writePage(c, ctx.person('dad'), true)].map((page) => text(page(week({ praise: 0, times: 84, most: { ...most, things, ais } }))));
    for (const page of told(['naver-tab'])) assert.ok(page.includes(`네이버 AI 탭이 물건 ${all}가지에 다 똑같이 붙인 말은 「`));
    for (const ais of [['naver-tab', 'claude'], undefined]) for (const page of told(ais)) assert.ok(page.includes(`물건 ${all}가지에 다 똑같이 붙은 말은 「`) && !page.includes('탭이 물건'));
    const some = Object.keys(ctx.latest.things).slice(0, all - 2);
    for (const page of told(['naver-tab'], some)) assert.ok(page.includes('가장 많은 물건에 붙은 말은 네이버 AI 탭이 쓴 「') && page.includes(`물건 ${all - 2}가지에 붙었습니다`));
  }
  // 새 주에는 사람이 고른 말이 없다. 월요일에 골라 온 새 말은 스물네 자를 넘기 일쑤라, 그런 말만 있어도 표가 서야 이 이야기가 사라지지 않는다.
  const { isPraise } = praiseJudge(ctx.praise), next = { ...none.latest, week: '2099-01-04', twins: { ...none.latest.twins, most: { ...most, things: ctx.things.map((t) => t.id) } } }, seen = new Set();
  const fresh = ctx.lines.filter((l) => l.text.length > 24 && l.text.length <= 40 && isPraise(l.text) && !seen.has(l.thing) && seen.add(l.thing)).slice(0, 4).map((l) => ({ ...l, week: next.week }));
  assert.equal(aloneOf({ ...ctx, latest: next, fresh })?.rows.length, 4);
  for (const c of [week({ praise: 1 }), { ...ctx, latest: { ...ctx.latest, twins: undefined } }]) {
    assert.equal(aloneOf(c), null);
    for (const html of [foundPage(c), writePage(c, ctx.person('dad'), true)]) assert.ok(!text(html).includes('두 물건'), '그런 칭찬이 나온 주');
  }
});

test('「누가 떠오르세요?」는 말마다 한 쪽이고, 물건은 고르기 전에 보이지 않으며, 스크립트가 없어도 추천서로 간다', () => {
  assert.equal(new Set(TURNS.map((id) => ctx.line(id).thing)).size, TURNS.length, '물건이 겹친다');
  let at = TURNS[0];
  for (const id of TURNS) {
    const line = ctx.line(id), html = pages.get(turnPath(id)), name = ctx.thing(line.thing).name, head = html.split('</head>')[0];
    const { near, more } = seatsFor(line, ctx.shown);
    assert.deepEqual([...near, ...more].map((p) => p.id).toSorted(), ctx.shown.map((p) => p.id).toSorted(), id);
    for (const p of ctx.shown) assert.ok(html.includes(`href="/sub/to/${p.id}/?with=${id}"`), `${id} ${p.id}`);
    // 링크를 받은 사람이 미리보기에서 답을 알지 못한다.
    assert.ok(head.includes(esc(line.text)) && !head.replaceAll(esc(line.text), '').includes(name), `${id} 의 제목이나 설명에 「${name}」`);
    at = nextTurn(at);
  }
  assert.equal(at, TURNS[0], '「다음 말」이 한 바퀴를 돌지 않는다');
  assert.ok(pages.get('').includes('href="/sub/who/"'), '첫 화면에 가는 길이 없다');
  // 말한 주와 센 주가 달라져도 날짜를 따로 적는다.
  const later = whoPage({ ...ctx, live: '2027-01-03' }, TURNS[0]);
  assert.match(later.replace(/<[^>]*>/g, ''), /AI가 \d+월 \d+일 주에 물건에게 한 말입니다/);
});

test('답이 덜 온 까닭을 밝힌다', () => {
  const a = madeUp('2026-12-27', { vacuum: 59, plant: 41 }), b = madeUp('2027-01-03', { vacuum: 37, plant: 52 });
  delete b.things.tent.by.google;
  assert.match(pagesOf([a, b]).found(), new RegExp(`질문 ${ctx.things.length}개에 AI ${ctx.ais.length}곳이 모두 답하면 ${ctx.things.length * ctx.ais.length}편인데, 텐트에 대한 Google AI 개요의 답이 없었습니다\\.`));
});

test('한두 번씩만 달라진 주에는 칭찬이 달라졌다는 절을 싣지 않는다', () => {
  const { part, found } = pagesOf([madeUp('2026-12-27'), madeUp('2027-01-03', { 'iron-pot': 29, plant: 32 })]);
  assert.equal(part, '');
  assert.deepEqual(moves(found()), []);
});

test('견줄 주가 없으면 지난 주 이야기를 한 글자도 적지 않는다', () => {
  const said = { 'iron-pot': 47, plant: 52 }, one = madeUp('2026-12-27'), nine = madeUp('2027-01-03', said);
  nine.things = Object.fromEntries(Object.entries(nine.things).slice(0, 9));
  const cases = {
    '한 주뿐이다': [one],
    '앞 주에는 물건 하나만 쟀다': [{ ...madeUp('2026-12-20', said), answers: 6 }, one],
    '뒤 주에 답이 덜 왔다': [one, { ...madeUp('2027-01-03', said), answers: 100 }],
    '두 주에 모두 잰 물건이 아홉 가지다': [one, nine],
  };
  for (const [why, weeks] of Object.entries(cases)) {
    const { part, found, thing } = pagesOf(weeks);
    assert.equal(part, '', why);
    assert.deepEqual(moves(found()), [], why);
    for (const id of ['iron-pot', 'plant']) assert.ok(!thing(id).includes('주마다 들은 칭찬'), `${why} : ${id}`);
  }
  // 지금 저장소에 있는 자료로 지은 화면도 그렇다.
  if (ctx.full.length < 2) each((html) => html.match(/class="moved|주마다 들은 칭찬/g) ?? []);
});

// GenRank.com 의 질문 쪽은 이번 주에 받은 답만 보여 준다. 지난 주의 말에 「원문」이라고 적으면 눌러도 그 말이 없다.
test('이번 주의 말에만 「원문」이라고 적고, 링크는 그 말을 한 AI의 칸으로 간다', () => {
  const week = ctx.latest.week, on = (days) => siteData({ siteUrl, today: new Date(Date.parse(week) + days * 86_400_000).toISOString().slice(0, 10) });
  const words = (site) => [...site.lines, ...site.fresh].map((l) => [l, original(site, l)]);
  for (const [l, a] of words(on(6))) {
    assert.equal(a.includes('>GenRank.com 원문<'), l.week === week, l.id);
    const [, before, after] = a.match(/:~:text=([^,"]+),-([^"]+)"/).map(decodeURIComponent);
    assert.deepEqual([before, after], ctx.ai(l.ai).card, l.id);
  }
  assert.deepEqual(words(on(7)).filter(([, a]) => !a.endsWith('>GenRank.com 질문</a>')).map(([l]) => l.id), []);
});

test('모든 쪽에 출처와 측정 주가 있고 추천이나 보증이라고 하지 않는다', () => {
  // 이번에 답이 안 온 물건의 쪽에는 그 물건을 마지막으로 잰 주가 적힌다.
  const measured = ctx.weeks.map((w) => `출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · ${fullDay(w.week)} 주 측정`);
  each((html, p) => [
    measured.find((t) => html.includes(t)) ?? '출처와 측정 주',
    p.startsWith('r/') ? '보낸 분이 쓴 추천서이고, 이름은 적힌 그대로입니다. GenRank.com은 세 줄의 출처이고 이 추천서와는 관계가 없습니다.' : '칭찬과 낱말은 우리가 셌고, GenRank.com의 순위나 점수가 아닙니다. GenRank.com은 이 사이트도 여기 나온 물건도 추천하거나 보증하지 않습니다.',
  ].filter((t) => !html.includes(t)));
});

test('흔한 광고 말과 그림 글자를 쓰지 않는다', () => {
  each((html) => html.match(/AI 기반|한눈에|인사이트|스마트한|혁신|솔루션|—|\p{Emoji_Presentation}/gu) ?? []);
});

test('보안 정책이 막는 인라인 코드와 스타일이 없고, 첫 화면의 꾸밈은 지문이 맞는다', () => {
  each((html) => [...html.matchAll(/\sstyle="|\son[a-z]+="|<script(?![^>]*(?:src=|type="application\/(?:ld\+)?json"))/g)].map((m) => m[0]));
  each((html) => {
    const [style, ...more] = inner(html, /<style>([\s\S]*?)<\/style>/g);
    const seal = `'sha256-${createHash('sha256').update(style).digest('base64')}'`;
    return [...more, ...(html.includes(`style-src 'self' ${seal};`) ? [] : ['지문이 다르다']), ...(/@media \(max-width:379px\)/.test(style) ? [] : ['휴대폰 규칙이 없다'])];
  });
});

test('올라가는 파일 어디에도 API 열쇠가 없다', (t) => {
  const key = process.env.GENRANK_API_KEY;
  if (!key) t.diagnostic('GENRANK_API_KEY 가 없어서 열쇠 값과는 견주지 않았다. 열쇠를 부르는 모양만 찾아봤다.');
  const files = fs.readdirSync(out, { recursive: true }).filter((f) => /\.(html|js|json|css|txt|xml|webmanifest)$/.test(f));
  assert.ok(files.length > pages.size);
  for (const f of files) {
    const text = fs.readFileSync(path.join(out, f), 'utf8');
    assert.ok(!/Bearer |api\/v2/.test(text) && !(key && text.includes(key)), f);
  }
});

test('화면의 글자가 글꼴 조각에 다 들어 있다', () => {
  const fonts = JSON.parse(fs.readFileSync(new URL('../public/fonts/fonts.json', import.meta.url), 'utf8'));
  // AI 가 되물은 말은 월요일마다 저절로 바뀐다. 드문 글자가 와도 기기의 글꼴이 대신 그리니, 그 말 때문에 새 주를 막지 않는다.
  const ours = ctx.asked.rows.reduce((html, r) => (r.text ? html.replaceAll(esc(r.text), '') : html), [...pages.values()].join(''));
  const text = new Set(ours.replace(/<script.*?<\/script>/gs, '') + fs.readFileSync(path.join(out, 'data/site.json'), 'utf8'));
  // Naembi Serif 에는 낫표가 없다. 그 글자만 Naembi Sans 가 대신 그린다.
  for (const [family, weight, borrowed] of [['Naembi Sans', 400, ''], ['Naembi Sans', 600, ''], ['Naembi Lent', 700, ''], ['Naembi Serif', 600, '「」']]) {
    const have = fonts.filter((f) => f.family === family && f.weight === weight).flatMap((f) => f.range.split(',').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16))));
    const missing = [...text].filter((c) => c >= ' ' && !borrowed.includes(c) && !have.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b));
    assert.deepEqual(missing, [], `${family} ${weight}. 글을 고쳤으면 scripts/fonts.py 를 다시 돌려야 한다`);
  }
});

test('맨 아래 냄비의 첫 칸은 어떤 일이었는지 묻고, 보기는 모두 칸에 담긴다', () => {
  // rest 는 손님이 칠 때만 받는 큰 글꼴 조각(하나에 80KB에서 140KB)이다. 이름표나 보기에 그 글자가 있으면 열자마자 받게 된다.
  const { range } = JSON.parse(fs.readFileSync(new URL('../public/fonts/fonts.json', import.meta.url), 'utf8')).find((f) => f.file.includes('-rest-'));
  const rest = range.split(',').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16)));
  for (const p of ctx.people) {
    const basin = pages.get(`to/${p.id}/`).match(/<section class="basin".*?<\/section>/s)[0], ask = basin.match(/<label for="when">(.*?) <small>비워 두어도 됩니다<\/small>/)[1];
    assert.deepEqual(inner(basin, /<input id="([a-z]+)"/g), ['when', 'from', 'call'], p.id);
    assert.ok([...p.once].length <= LIMIT.when && basin.includes(`placeholder="예 : ${p.once}"`), p.once);
    assert.deepEqual([...ask + p.once].filter((c) => rest.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)), [], p.id);
  }
});

test('사람마다 첫 세 줄이 서로 다른 물건이고, 바꿔 줄 말이 넉넉하다', () => {
  for (const p of ctx.people) {
    const first = p.first.map((id) => ctx.line(id));
    assert.equal(new Set(first.map((l) => l.thing)).size, 3, p.id);
    assert.ok(first.every((l) => l.to.includes(p.id)), p.id);
    // 물건 둘이 나와 있어도 셋째 자리에 넣을 다른 물건이 늘 있어야 한다.
    assert.ok(new Set(ctx.lines.filter((l) => l.to.includes(p.id)).map((l) => l.thing)).size >= 6, p.id);
    p.reply.forEach((id) => ctx.person(id));
  }
});

test('빌린 말은 그 주에 센 답에서 나온 것이고 주소에 담을 수 있는 이름을 가졌다', () => {
  assert.equal(new Set(ctx.lines.map((l) => l.id)).size, ctx.lines.length);
  for (const l of ctx.lines) {
    assert.match(l.id, /^[A-Za-z0-9_-]{4}$/);
    const w = ctx.weeks.find((x) => x.week === l.week);
    assert.ok(l.ai in w.things[l.thing].by, `${l.id} : ${l.week} 주에 ${l.ai} 가 ${l.thing} 를 추천한 적이 없다`);
    assert.ok(l.to.length && new Set(l.to).size === l.to.length && l.to.every((id) => ctx.person(id)), l.id);
    assert.equal(l.text, l.text.trim());
  }
});

test('빌린 말은 모두 원문과 대조했고, 그 뒤로 한 글자도 고치지 않았다', () => {
  const seals = new Map(ctx.seen.flatMap((r) => r.same.map((id, i) => [id, r.seals[i]])));
  assert.deepEqual([...ctx.lines, ...ctx.fresh].filter((l) => seals.get(l.id) !== sealOf(l.text)).map((l) => l.id), [], 'npm run check 로 원문과 다시 대조해 주세요');
});

test('이미 보낸 주소가 열리도록 사람의 차례가 그대로다', () => {
  const order = ['dad', 'mom', 'husband', 'wife', 'friend', 'coworker', 'boss', 'teacher', 'junior', 'sibling', 'partner', 'daughter', 'son', 'grandma', 'grandpa', 'me', 'student', 'grandchild'];
  assert.deepEqual(ctx.people.slice(0, order.length).map((p) => p.id), order);
  // 화면에 놓는 차례는 따로 둔다.
  assert.deepEqual(ctx.shown.map((p) => p.place), order.map((_, i) => i));
});

test('사람을 부르는 말이 답에 나오면 문장도 바뀐다', () => {
  const dad = ctx.person('dad'), wife = ctx.person('wife');
  assert.equal(saidOf({ ...dad, said: 0 }), '「아빠」는 없습니다.');
  // 첫 화면에서는 뒤의 말까지 한 문장으로 이어진다.
  assert.deepEqual([0, 3, 30].map((said) => sinceOf({ ...dad, said })), ['「아빠」는 없어서,', '「아빠」와 「아버지」는 3번뿐이라서,', '「아빠」와 「아버지」는 30번 나오는데,']);
  assert.equal(saidOf({ ...dad, said: 3 }), '「아빠」와 「아버지」는 3번뿐입니다.');
  assert.equal(saidOf({ ...dad, said: 30 }), '「아빠」와 「아버지」는 30번 나옵니다.');
  assert.equal(saidOf({ ...wife, said: 0 }), '「아내」는 없습니다.');
  for (const p of ctx.people.filter((x) => x.words.length)) assert.equal(p.said, ctx.latest.folks[p.id], p.id);
});

test('비어 있는 값이 글자로 새어 나오지 않는다', () => {
  each((html) => html.match(/NaN|undefined|null|\[object/g) ?? []);
});

test('속성에 적은 글에 태그가 섞이지 않는다', () => {
  each((html) => [...html.replace(/<script.*?<\/script>/gs, '').matchAll(/\s[a-z-]+="([^"]*[<>][^"]*)"/g)].map((m) => m[0].slice(0, 80)));
});

test('물건마다 그림과 GenRank 질문이 있고, 생신 달력 파일이 날마다 있다', () => {
  assert.equal(new Set(ctx.things.map((t) => t.question)).size, ctx.things.length);
  for (const t of ctx.things) assert.ok(fs.existsSync(path.join(out, `art/${t.id}.svg`)), t.id);
  const cal = new Set(fs.readdirSync(path.join(out, 'cal')));
  for (let m = 1; m <= 12; m++) for (let d = 1; d <= 30; d++) assert.ok(cal.has(`lunar-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}.ics`), `음력 ${m}월 ${d}일`);
  assert.ok(cal.has('solar-02-29.ics') && !cal.has('solar-02-30.ics'));
});

// 세어 본 결과의 큰 그림은 수를 그대로 옮긴 것이라야 하고, 사실이 달라진 주에는 제목이 스스로 바뀌어야 한다.
test('세어 본 결과의 냄비 더미와 빈 그릇은 센 수와 같고, 사실이 바뀐 주에는 문장이 바뀐다', () => {
  const pilesOf = (html) => inner(html.match(/<figure class="piles">.*?<\/figure>/s)[0], /<div>(.*?)<\/div>/gs)
    .map((pile) => [pile.match(/「(.+?)」/)[1], Number(pile.match(/<b>(\d+)번<\/b>/)[1]), pile.split('<use ').length - 1]);
  const bowlsOf = (html) => inner(html.match(/<ul class="bowls">.*?<\/ul>/s)?.[0] ?? '', /href="\/sub\/to\/([a-z]+)\/"/g);
  const h1 = (html) => html.match(/<h1>(.*?)<\/h1>/s)[1].replace(/<[^>]+>/g, '');
  const w = ctx.latest, best = ctx.things.filter((t) => w.things[t.id] && /가장 좋은|제일 좋/.test(t.ask));
  const week = (more, all = {}) => {
    const things = { ...w.things, ...Object.fromEntries(best.map((t) => [t.id, { ...w.things[t.id], ...more }])) };
    return { ...ctx, asked: null, latest: { ...w, twins: null, ...all, things } };
  };
  const sum = (word) => best.reduce((n, t) => n + w.things[t.id][word], 0);
  if ((aloneOf(ctx) || mostAsked(ctx)) && sum('가성비') > sum('최고')) assert.ok(/「최고」보다 「가성비」가 많습니다<\/h2>\s*<figure class="piles">/.test(pages.get('found/').replace(/<\/?span[^>]*>/g, '')), '다른 이야기가 맨 위인 주에는 아래로 내려온다');

  // 「가성비」가 더 많은 주 : 냄비 하나가 한 번이다
  const more = foundPage(week({ 최고: 1, 가성비: 11 }));
  assert.match(h1(more), /「최고」보다 「가성비」가 많습니다/);
  assert.deepEqual(pilesOf(more), [['최고', best.length, best.length], ['가성비', 11 * best.length, 11 * best.length]]);
  assert.ok(more.includes(`${best.length}개 모두`));
  // 한 질문이라도 「가성비」가 더 많지 않으면 「모두」라고 하지 않는다
  const [odd] = best, mixed = week({ 최고: 1, 가성비: 11 });
  mixed.latest.things[odd.id] = { ...mixed.latest.things[odd.id], 최고: 5, 가성비: 5 };
  assert.ok(!foundPage(mixed).includes(`${best.length}개 모두`));
  // 「최고」가 더 많고 「아빠」는 없는 주 : 그 말을 안 한다
  const less = foundPage(week({ 최고: 9, 가성비: 2 }, { folks: { ...w.folks, dad: 0 } }));
  assert.ok(!less.includes('보다 '.concat('「가성비」')) && !h1(less).includes('가장 좋은 것'), h1(less));
  assert.deepEqual(pilesOf(less).map(([word]) => word), ['가성비', '아빠']);

  // 그릇은 한 번도 안 불린 사람에게만 있고, 누르면 그 사람 추천서다
  const zero = ctx.shown.filter((p) => p.words.length && !p.said).map((p) => p.id);
  assert.deepEqual(bowlsOf(pages.get('found/')), zero);
  const called = foundPage({ ...week({}, { folks: { ...w.folks, dad: 3 } }), shown: ctx.shown.map((p) => (p.id === 'dad' ? { ...p, said: 3 } : p)) });
  assert.ok(!bowlsOf(called).includes('dad') && !called.includes('「아빠」는 0번'), '불린 주에 0번이라고 한다');
});

test('월요일 작업이 새로 쓰는 파일은 모두 저장소에 올린다', () => {
  const here = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const wrote = [...here('scripts/week.mjs').matchAll(/write\([`']([\w.-]+)/g)].map((m) => m[1]);
  const added = [...here('.github/workflows/week.yml').matchAll(/git add (.+)/g)].flatMap((m) => m[1].trim().split(/\s+/));
  assert.ok(wrote.length >= 4, wrote.join());
  assert.deepEqual(wrote.filter((f) => !added.includes(`data/${f}`)), []);
});
