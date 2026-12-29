// AI 가 우리에게 되물은 말. 같은 질문을 두 주에 걸쳐 했을 때 물음은 남고 칭찬은 바뀌는지도 견준다.
import { sentences, unstar } from './praise.js';
import { sealOf } from './match.js';

// 제목이나 기사 이름에 붙은 물음표(「가장 믿을 만한 사료 브랜드는?」)는 빼고, 사람에게 묻는 말끝만 본다.
const ASKING = /(?:나요|가요|까요|어요|세요)\?$/;
export const asksOf = (text) => sentences(text).map(unstar).filter((s) => ASKING.test(s));

// 답마다 하나씩은 꼭 되묻는 AI. 물음을 모아 두는 것은 이 AI 하나뿐이다.
export const ASKER = 'naver-tab';

// answers : 한 주의 답 [{ thing, ai, text }]
// → { week, ai, answers, rows: [{ thing, text 마지막에 되물은 말, seals: [그 답의 칭찬 문장마다의 지문] }] }
// 칭찬은 다음 주와 견줄 수 있게 지문만 남긴다. 문장은 저장하지 않는다.
export function askBook(week, answers, isPraise) {
  const mine = answers.filter((a) => a.ai === ASKER && a.week === week);
  return {
    week, ai: ASKER, answers: mine.length,
    rows: mine.map((a) => ({ thing: a.thing, text: asksOf(a.text).at(-1) ?? '', seals: [...new Set(sentences(a.text).filter(isPraise).map((s) => sealOf(unstar(s))))] })),
  };
}

// 두 주를 견준다. 양쪽 다 답이 있는 물건만 본다.
// → { pairs 앞 주에 되물은 물건, asks 글자까지 같은 물음, praise 앞 주의 칭찬 문장, kept 그 가운데 다음 주에도 글자까지 같은 문장 }
export function compareAsks(before, after) {
  const old = new Map(before.rows.map((r) => [r.thing, r]));
  const both = after.rows.filter((r) => old.has(r.thing));
  const was = (r) => old.get(r.thing);
  return {
    pairs: both.filter((r) => was(r).text).length,
    asks: both.filter((r) => r.text && r.text === was(r).text).length,
    praise: both.reduce((n, r) => n + was(r).seals.length, 0),
    kept: both.reduce((n, r) => n + was(r).seals.filter((s) => r.seals.includes(s)).length, 0),
  };
}
