// 「이번 주에도 한 말인지」를 묻는 서버 자리(api/still.js). GenRank API 는 부르지 않고 지어낸 답으로 시험한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import handler, { keepFor, still } from '../api/still.js';
import { stillIn } from '../src/weekly/match.js';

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
