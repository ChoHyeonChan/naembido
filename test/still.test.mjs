// 「이번 주에도 한 말인지」를 묻는 서버 자리(api/still.js). GenRank API 는 부르지 않고 지어낸 답으로 시험한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import handler, { keepFor, still } from '../api/still.js';
import { stillIn } from '../src/weekly/match.js';
import { praiseJudge } from '../src/weekly/praise.js';

const lines = JSON.parse(readFileSync(new URL('../data/lines.json', import.meta.url)));
const ais = JSON.parse(readFileSync(new URL('../data/ais.json', import.meta.url)));
const get = (path, ask, init) => still(new Request(`https://x.test/api/still/${path}`, init), ask);
const plant = lines.filter((l) => l.thing === 'plant');
const modelOf = (id) => ais.find((a) => a.id === id).model;

test('같은 AI의 답에 그대로 있으면 same, 없으면 gone, 답이 없으면 silent', () => {
  const rows = [{ id: 'a', ai: 'claude', text: '반음지에서도 버팁니다.' }, { id: 'b', ai: 'claude', text: '물을 덜 줘도 됩니다.' }, { id: 'c', ai: 'gemini', text: '반음지에서도 버팁니다.' }];
  assert.deepEqual(stillIn(rows, [{ ai: 'claude', text: '- 산세베리아 추천해요.\n- **반음지에서도 버팁니다.** 물은 한 달에 한 번입니다.' }]), { a: 'same', b: 'gone', c: 'silent' });
  assert.deepEqual(stillIn(rows, []), { a: 'silent', b: 'silent', c: 'silent' });
});

test('답을 받으면 주와 줄마다의 결과만 주고, 원문은 내보내지 않는다', async () => {
  const first = plant[0];
  let asked;
  const res = await get('?thing=plant', async (q) => {
    asked = q;
    return [{ model: modelOf(first.ai), week: '2027-01-03', text: `비밀 문장입니다. 이건 나가면 안 됩니다.\n${first.text}` }];
  });
  const text = await res.text(), body = JSON.parse(text);
  assert.equal(res.status, 200);
  assert.equal(asked, 'houseplants-easiest-care-ko');
  assert.equal(body.week, '2027-01-03');
  assert.equal(body.lines[first.id], 'same');
  assert.equal(Object.keys(body.lines).length >= plant.length, true);
  assert.doesNotMatch(text, /비밀|genrank_|Bearer/i);
  assert.match(res.headers.get('cache-control'), /s-maxage=\d+/);
});

test('칭찬은 그때 받은 답에서 월요일과 같은 점수표로 다시 세고, 받은 답의 수도 준다', async () => {
  const judge = praiseJudge(JSON.parse(readFileSync(new URL('../data/praise.json', import.meta.url))));
  const texts = ['반음지에서도 버팁니다. 초보자에게 가장 추천하는 식물입니다.', '물은 한 달에 한 번 줍니다.', '공기 정화에 뛰어나고 튼튼해서 오래 키울 수 있습니다.'];
  const answer = (list) => list.map((text, i) => ({ model: ais[i].model, week: '2027-01-03', text }));
  const count = async (list) => { const { praise, answers } = await (await get('?thing=plant', async () => answer(list))).json(); return { praise, answers }; };
  const want = texts.reduce((n, t) => n + judge.count(t), 0);
  assert.ok(want > 0);
  assert.deepEqual(await count(texts), { praise: want, answers: 3 });
  assert.deepEqual(await count(texts.slice(1, 2)), { praise: judge.count(texts[1]), answers: 1 });
  assert.deepEqual(await count([]), { praise: 0, answers: 0 });
});

test('서버 함수가 읽는 자료는 모두 배포할 때 함께 올린다', () => {
  const code = readFileSync(new URL('../api/still.js', import.meta.url), 'utf8'), { includeFiles } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url))).functions['api/still.js'];
  const read = [...code.matchAll(/read\(['"`]([\w-]+\.json)/g)].map((m) => m[1]);
  assert.ok(read.length >= 4, read.join());
  for (const name of read) assert.ok(includeFiles.includes(name), name);
});

test('이번 주 답이 하나도 없으면 비었다고 알린다', async () => {
  const body = await (await get('?thing=plant', async () => [])).json();
  assert.equal(body.week, null);
  assert.deepEqual([...new Set(Object.values(body.lines))], ['silent']);
  assert.match((await get('?thing=plant', async () => [])).headers.get('cache-control'), /s-maxage=600,/);
});

test('한도를 넘거나 GenRank.com이 멈추면 까닭을 나눠 알리고, 그 답은 저장하지 않는다', async () => {
  const fail = (status) => async () => { throw Object.assign(new Error('x'), { status, wait: 23 }); };
  const busy = await get('?thing=plant', fail(429)), down = await get('?thing=plant', fail(503)), late = await get('?thing=plant', async () => { throw new DOMException('늦음', 'TimeoutError'); });
  assert.deepEqual([busy.status, down.status, late.status], [503, 502, 502]);
  assert.equal(busy.headers.get('retry-after'), '23');
  for (const res of [busy, down, late]) assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await busy.json(), { error: 'busy' });
  assert.deepEqual(await down.json(), { error: 'down' });
});

test('모르는 물건이나 덧붙인 주소로는 GenRank API를 부르지 않는다', async () => {
  let calls = 0;
  const ask = async () => { calls += 1; return []; };
  for (const path of ['', '?thing=', '?thing=__proto__', '?thing=plant&x=1', '?x=1&thing=plant', '?thing=PLANT', '?thing=plant%20', '?thing=../../runs']) assert.equal((await get(path, ask)).status, 404, path);
  assert.equal((await get('?thing=plant', ask, { method: 'POST' })).status, 404);
  assert.equal(calls, 0);
});

test('같은 물건을 여럿이 한꺼번에 물어도 GenRank API는 한 번만 부르고, 못 받은 답은 잠깐만 기억한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T12:00:00+09:00') });
  let calls = 0, broken = false;
  const memory = new Map(), ask = async () => { calls += 1; if (broken) throw Object.assign(new Error('x'), { status: 500 }); return []; };
  const one = (headers) => still(new Request('https://x.test/api/still/?thing=plant', { headers }), ask, memory);
  await Promise.all(Array.from({ length: 50 }, () => one()));
  assert.equal(calls, 1);
  t.mock.timers.tick(3_601_000);
  broken = true;
  assert.equal((await one()).status, 502);
  assert.equal((await one()).status, 502);
  assert.equal(calls, 2);
  t.mock.timers.tick(21_000);
  broken = false;
  assert.equal((await one()).status, 200);
  assert.equal(calls, 3);
  // 저장한 답을 비켜 가는 요청은 묻지도 않고 돌려보낸다
  for (const headers of [{ authorization: 'x' }, { range: 'bytes=0-1' }]) assert.equal((await one(headers)).status, 400);
  assert.equal(calls, 3);
});

test('모델의 판이 바뀌어도 같은 AI의 답으로 알아보고, 아는 이름의 답이 같이 오면 그것만 본다', async () => {
  const [mine] = plant.filter((l) => l.ai === 'claude');
  const says = async (rows) => (await (await get('?thing=plant', async () => rows.map(([model, text]) => ({ model, week: '2027-01-03', text })))).json()).lines[mine.id];
  assert.equal(await says([['claude-haiku-9', mine.text]]), 'same');
  assert.equal(await says([['claude-haiku-9', '다른 말입니다.']]), 'gone');
  assert.equal(await says([['claude-haiku-9', mine.text], [modelOf('claude'), '다른 말입니다.']]), 'gone');
  // 모르는 AI 의 답만 왔으면 비어 온 것과 같다
  const res = await get('?thing=plant', async () => [{ model: 'mystery-1', week: '2027-01-03', text: mine.text }]);
  assert.match(res.headers.get('cache-control'), /s-maxage=600,/);
  assert.equal((await res.json()).week, null);
});

test('지난주 답이 섞이거나 같은 AI의 답이 둘 와도, 가장 새로운 주의 답을 AI마다 하나만 센다', async () => {
  const [mine] = plant.filter((l) => l.ai === 'claude'), good = '내구성이 좋고 튼튼합니다.';
  const sum = async (rows) => (await get('?thing=plant', async () => rows.map(([model, week, text]) => ({ model, week, text })))).json();
  // 지난주에 한 말은 새 주의 답에 있는 것으로 치지 않는다
  const mixed = await sum([[modelOf('claude'), '2026-12-27', `${mine.text}\n${good}`], [modelOf('gemini'), '2027-01-03', good]]);
  assert.deepEqual([mixed.week, mixed.answers, mixed.praise, mixed.lines[mine.id]], ['2027-01-03', 1, 1, 'silent']);
  // 아는 이름의 지난주 답이 처음 보는 이름의 새 답을 밀어내지 않는다
  const renamed = await sum([[modelOf('claude'), '2026-12-27', good], ['claude-haiku-9', '2027-01-03', mine.text]]);
  assert.deepEqual([renamed.week, renamed.answers, renamed.lines[mine.id]], ['2027-01-03', 1, 'same']);
  for (const model of [modelOf('claude'), 'claude-haiku-9']) {
    const twice = await sum([[model, '2027-01-03', good], [model, '2027-01-03', good]]);
    assert.deepEqual([twice.answers, twice.praise], [1, 1], model);
  }
});

test('비어 온 답은 서버도 십 분만 기억하고 다시 묻는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-29T12:00:00+09:00') });
  let calls = 0;
  const memory = new Map(), ask = async () => { calls += 1; return calls > 1 ? [{ model: modelOf('claude'), week: '2026-12-27', text: '다른 말입니다.' }] : []; };
  const one = async () => (await still(new Request('https://x.test/api/still/?thing=plant'), ask, memory)).json();
  assert.equal((await one()).answers, 0);
  t.mock.timers.tick(599_000);
  assert.equal((await one()).answers, 0);
  t.mock.timers.tick(2_000);
  assert.equal((await one()).answers, 1);
  t.mock.timers.tick(3_500_000);
  await one();
  assert.equal(calls, 2);
});

test('일요일 정오 전에 받은 답을 정오가 지나 다시 쓸 때 저장 시간이 늘어나지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-10T11:30:00+09:00') });
  const memory = new Map(), ask = async () => [{ model: modelOf('claude'), week: '2027-01-03', text: '다른 말입니다.' }];
  const kept = async () => Number((await still(new Request('https://x.test/api/still/?thing=plant'), ask, memory)).headers.get('cache-control').match(/s-maxage=(\d+)/)[1]);
  assert.equal(await kept(), 3600);
  t.mock.timers.tick(35 * 60_000);
  assert.equal(await kept(), 1500);
  t.mock.timers.tick(26 * 60_000);
  assert.equal(await kept(), 3 * 86_400);
});

test('저장해 두는 시간은 한 시간에서 사흘 사이이고, 일요일 정오를 넘기지 않는다', () => {
  const at = (s) => keepFor(Date.parse(`${s}+09:00`));
  assert.equal(at('2026-12-29T12:00:00'), 3 * 86_400);
  assert.equal(at('2027-01-02T12:00:00'), 86_400);
  assert.equal(at('2027-01-03T11:30:00'), 3600);
  assert.equal(at('2027-01-03T12:00:00'), 3 * 86_400);
});

test('키가 없는 곳에서는 멈추지 않고 못 물었다고 답한다', async () => {
  const key = process.env.GENRANK_API_KEY;
  delete process.env.GENRANK_API_KEY;
  try {
    assert.equal((await handler.fetch(new Request('https://x.test/api/still/?thing=plant'))).status, 502);
  } finally {
    if (key !== undefined) process.env.GENRANK_API_KEY = key;
  }
});
