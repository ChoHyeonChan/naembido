// 빌린 말이 그 주, 그 질문, 그 AI 의 답에 글자 그대로 있는지 본다.
import { createHash } from 'node:crypto';
import { sentences, unstar } from './praise.js';

const place = (x) => `${x.week}/${x.thing}/${x.ai}`;
const print = (text, n) => createHash('sha256').update(text).digest('hex').slice(0, n);
// 대조한 말의 지문. 그 뒤로 한 글자라도 고치면 test/site.test.mjs 가 잡는다.
export const sealOf = (text) => print(text, 8);

// lines : 빌린 말, answers : [{ thing, ai, week, text }]
// → 답을 구한 것만 [{ week, thing, ai, sha, same: [말 이름], seals: [그 말의 지문], gone: [말 이름] }]
export function match(lines, answers) {
  const book = new Map(answers.map((a) => [place(a), a.text]));
  const out = new Map();
  for (const l of lines) {
    const text = book.get(place(l));
    if (text === undefined) continue;
    if (!out.has(place(l))) out.set(place(l), { week: l.week, thing: l.thing, ai: l.ai, sha: print(text, 12), same: [], seals: [], gone: [] });
    const row = out.get(place(l));
    if (sentences(text).map(unstar).includes(l.text)) {
      row.same.push(l.id);
      row.seals.push(sealOf(l.text));
    } else row.gone.push(l.id);
  }
  return [...out.values()];
}

// 대조한 결과를 한 줄로. 답을 못 구해 못 본 말이 남아 있으면 끝난 것이 아니다.
export function verdict(lines, rows) {
  const same = rows.reduce((n, r) => n + r.same.length, 0), gone = rows.flatMap((r) => r.gone);
  const missing = lines.length - same - gone.length;
  return { same, gone, missing, ok: !gone.length && !missing };
}

// 전에 대조한 것 위에 새로 대조한 것을 얹는다. 이제 안 쓰는 말의 기록은 뺀다.
export function merge(old, rows, day, lines) {
  const live = new Set(lines.map((l) => l.id));
  const book = new Map(old.map((r) => [place(r), { ...r, same: r.same.filter((id) => live.has(id)), seals: r.seals.filter((_, i) => live.has(r.same[i])), gone: r.gone.filter((id) => live.has(id)) }]).filter(([, r]) => r.same.length || r.gone.length));
  for (const r of rows) book.set(place(r), { ...r, day });
  return [...book.values()].sort((a, b) => (place(a) < place(b) ? -1 : 1));
}

// 빌린 말이 지금 답에도 그대로 있는지. 같은 AI 의 답에서만 찾는다.
// → { 말 이름 : 'same' 그대로 있다 | 'gone' 이번에는 안 한 말이다 | 'silent' 그 AI 가 이번에는 답하지 않았다 }
export function stillIn(lines, answers) {
  const said = new Map();
  for (const a of answers) said.set(a.ai, new Set([...(said.get(a.ai) ?? []), ...sentences(a.text).map(unstar)]));
  return Object.fromEntries(lines.map((l) => [l.id, !said.has(l.ai) ? 'silent' : said.get(l.ai).has(l.text) ? 'same' : 'gone']));
}
