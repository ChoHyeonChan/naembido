// GET /api/still/?thing=plant : 우리가 빌린 말이 GenRank.com 의 이번 주 답에도 그대로 있는지 지금 물어보고, 받은 답에서 칭찬을 다시 센다.
// 화면은 이 주소만 부른다. API 키는 서버의 환경 변수에만 있고, 답의 원문은 내보내지 않는다.
import { readFileSync, readdirSync } from 'node:fs';
import { answersNow } from '../scripts/api.mjs';
import { stillIn } from '../src/weekly/match.js';
import { aiFrom, exactAi } from '../src/weekly/model.js';
import { praiseJudge } from '../src/weekly/praise.js';

const DATA = new URL('../data/', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, DATA), 'utf8'));
const things = new Map(read('things.json').map((t) => [t.id, t]));
const ais = read('ais.json');
const judge = praiseJudge(read('praise.json'));
const lines = [...read('lines.json'), ...readdirSync(new URL('fresh/', DATA)).filter((f) => f.endsWith('.json')).flatMap((f) => read(`fresh/${f}`))];

const HOUR = 3600, DAY = 24 * HOUR;
// 새 주의 답은 일요일에 바뀐다. 일요일 정오(한국 시간)까지, 길어야 사흘 동안 같은 답을 다시 쓴다.
// 물건이 42가지라 한 지역에서 한 주에 많아야 130번쯤 묻는다. 1월 20일부터의 한도(하루 100번, 한 달 1,000번) 안이다.
export function keepFor(now = Date.now()) {
  const kst = now / 1000 + 9 * HOUR;
  // 1970년 1월 4일이 일요일이었다.
  const sinceNoon = (kst - 3 * DAY - 12 * HOUR) % (7 * DAY);
  return Math.round(Math.min(3 * DAY, Math.max(HOUR, 7 * DAY - sinceNoon)));
}

// 받은 답에 어느 AI 의 것인지 적는다. 월요일에 셀 때(scripts/store.mjs 의 known)처럼 한 주에 AI 마다 답 하나만 쓴다.
// 지난주 답이 섞여 오면 가장 새로운 주의 것만 남기고, 같은 AI 의 답이 둘이면 아는 이름의 것을 쓰고, 모르는 AI 의 답은 버린다.
function named(answers) {
  const all = answers.map((a) => ({ ...a, ai: aiFrom(ais, a.model) })).filter((a) => a.ai);
  const week = all.map((a) => a.week).sort().at(-1), book = new Map();
  for (const a of all) if (a.week === week && (!book.has(a.ai) || exactAi(ais, a.model))) book.set(a.ai, a);
  return [...book.values()];
}
// 받은 지 얼마 지난 답은 남은 시간만큼만 저장한다. 정오 바로 앞에 받은 지난주 답을 정오가 지나 사흘 더 쓰지 않게 한다.
const leftFor = (at) => Math.max(60, Math.round(keepFor(at) - (Date.now() - at) / 1000));

const say = (status, body, cache = 'no-store', more = {}) => Response.json(body, { status, headers: { 'Cache-Control': cache, ...more } });

// Vercel 은 저장한 답을 지역마다 따로 두고, 덜 찾는 것은 일찍 버린다. 그래서 서버도 받은 답을 한 시간 기억한다.
// 못 받은 것도 잠깐 기억한다. GenRank.com 이 멈춘 동안 방문자마다 다시 묻지 않게 한다.
// 여럿이 한꺼번에 와도 첫 물음의 답을 같이 기다린다.
function remember(memory, question, ask) {
  const now = Date.now(), had = memory.get(question);
  if (had && had.until > now) return had.answer;
  const kept = { until: now + HOUR * 1000 };
  kept.answer = ask(question).then((answers) => {
    // 답이 비어 왔으면 십 분 뒤에 다시 묻는다.
    if (!answers.length) kept.until = now + 600_000;
    return { answers, at: now };
  });
  kept.answer.catch((e) => { kept.until = Date.now() + (e.status === 429 ? Math.min(e.wait || 60, HOUR) : 20) * 1000; });
  memory.set(question, kept);
  return kept.answer;
}

export async function still(request, ask = answersNow, memory = new Map()) {
  const { search, searchParams } = new URL(request.url);
  const thing = things.get(searchParams.get('thing'));
  // 뒤에 다른 말을 붙여 저장해 둔 답을 비켜 가면 한도가 샌다. 정해 둔 주소만 받는다.
  if (request.method !== 'GET' || !thing || search !== `?thing=${thing.id}`) return say(404, { error: 'unknown' }, 'public, max-age=3600');
  // Vercel 은 Authorization 이 붙은 요청의 답을 저장하지 않는다. 화면은 이런 요청을 보내지 않으니 받지 않는다.
  if (request.headers.has('authorization') || request.headers.has('range')) return say(400, { error: 'unknown' });
  let answers, at;
  try {
    ({ answers, at } = await remember(memory, thing.question, ask));
  } catch (e) {
    // 429 는 우리 한도를 다 쓴 것이고, 나머지는 GenRank.com 이 늦거나 멈춘 것이다. 화면은 둘 다 까닭을 적고 다시 묻는 단추를 준다.
    return e.status === 429 ? say(503, { error: 'busy' }, 'no-store', { 'Retry-After': String(e.wait) }) : say(502, { error: 'down' });
  }
  const now = named(answers);
  return say(200, {
    // 답을 며칠 동안 다시 쓰니, 언제 물은 답인지 같이 준다. 화면은 이 날짜를 적는다.
    at: new Date(at + 9 * HOUR * 1000).toISOString().slice(0, 10),
    week: now[0]?.week ?? null,
    lines: stillIn(lines.filter((l) => l.thing === thing.id), now),
    // 월요일에 세는 것과 같은 점수표로, 지금 받은 답에서 센 칭찬
    answers: now.length,
    praise: now.reduce((n, a) => n + judge.count(a.text), 0),
    // 답이 비어 왔으면 오래 두지 않고 십 분 뒤에 다시 묻는다.
  }, `public, max-age=300, s-maxage=${now.length ? leftFor(at) : 600}, stale-while-revalidate=${DAY}`);
}

const memory = new Map();
export default { fetch: (request) => still(request, answersNow, memory) };
