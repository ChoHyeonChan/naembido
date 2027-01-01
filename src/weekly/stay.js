// 지난주에 AI 들이 한 칭찬이 한 주 뒤에도 남아 있나. 같은 질문에 같은 AI 가 한 두 주의 답만 견준다.
import { sentences, unstar } from './praise.js';
import { sealOf } from './match.js';

// answers : 한 주의 답 [{ thing, ai, text }] → { week, answers, rows: { 물건: { ai: '칭찬 문장마다의 지문을 이은 글' } } }
// 문장은 저장하지 않는다. 글자가 하나라도 다르면 지문이 달라진다.
export function stayBook(week, answers, isPraise) {
  const mine = answers.filter((a) => a.week === week), rows = {};
  for (const a of mine) (rows[a.thing] ??= {})[a.ai] = sentences(a.text).filter(isPraise).map((s) => sealOf(unstar(s))).join(' ');
  return { week, answers: mine.length, rows };
}

const seals = (row) => (row ? row.split(' ') : []);

// → { pairs 견준 답, praise 앞 주의 칭찬 문장, kept 그 가운데 다음 주에도 글자까지 같은 문장 }
export function compareStay(before, after) {
  let pairs = 0, praise = 0, kept = 0;
  for (const [thing, by] of Object.entries(before.rows)) for (const [ai, row] of Object.entries(by)) {
    const next = after.rows[thing]?.[ai];
    if (next === undefined) continue;
    const old = seals(row), now = new Set(seals(next));
    pairs += 1;
    praise += old.length;
    kept += old.filter((s) => now.has(s)).length;
  }
  return { pairs, praise, kept };
}
