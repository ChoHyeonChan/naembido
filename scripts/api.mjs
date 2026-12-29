// GenRank API v2 를 부르는 곳은 여기 하나다. 열쇠는 환경 변수 GENRANK_API_KEY 에서만 읽고 어디에도 적지 않는다.
const ROOT = 'https://www.genrank.com/api/v2';

// 월요일 작업은 끈기 있게 네 번까지 묻고, 방문자가 기다리는 자리(api/still.js)에서는 한 번만 짧게 묻는다.
export async function ask(path, params = {}, { turns = 4, wait: limit = 60_000 } = {}) {
  const key = process.env.GENRANK_API_KEY;
  if (!key) throw new Error('GENRANK_API_KEY 가 없습니다. .env.example 을 보고 넣어 주세요.');
  const url = `${ROOT}${path}?${new URLSearchParams({ language: 'ko', ...params })}`;
  for (let turn = 1; ; turn++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(limit) });
    if (res.ok) return res.json();
    const wait = Number(res.headers.get('retry-after')) || 15 * turn;
    if (turn >= turns || ![429, 500, 502, 503, 504].includes(res.status)) throw Object.assign(new Error(`GenRank API 가 ${path} 에 ${res.status} 를 돌려줬습니다.`), { status: res.status, wait });
    console.log(`${res.status}, ${wait}초 뒤에 다시`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
}

const short = (model) => model.split('/').at(-1);
const rows = (result, question) => (result.responses ?? []).filter((a) => a.response_text)
  .map((a) => ({ question, model: short(a.model_id), week: a.week_start, text: a.response_text, names: (a.entities ?? []).map((e) => e.name) }));

// 여러 질문의 가장 최근 답. 한 번에 50개까지 묶을 수 있고, 질문 하나에 한도 하나를 쓴다.
export async function latestAnswers(questions) {
  const out = [];
  for (let i = 0; i < questions.length; i += 25) {
    const body = await ask('/questions/results', { slugs: questions.slice(i, i + 25).join(',') });
    for (const r of body.results ?? []) out.push(...rows(r, r.question.slug));
  }
  return out;
}

// 질문 하나의 지난 주 답.
export const answersOf = async (question, week) => rows(await ask(`/questions/${question}/results`, { week }), question);

// 질문 하나의 이번 주 답. 방문자가 화면에서 기다리는 자리라 한 번만, 8초까지 묻는다.
export const answersNow = async (question) => rows(await ask(`/questions/${question}/results`, {}, { turns: 1, wait: 8_000 }), question);
