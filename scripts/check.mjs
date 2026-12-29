// 빌린 말을 모두 원문과 다시 대조한다. 그 주의 답을 GenRank API 에서 다시 받아 글자 그대로 있는지 본다.
//   npm run check                         질문과 주의 짝마다 한도 하나를 쓴다
//   node scripts/check.mjs --from 답.json  받아 둔 답으로 대조한다
// 결과는 data/seen.json 에 남는다. 답 원문은 남기지 않고, 어떤 답이었는지 알 수 있게 지문(sha256 앞 12자리)만 적는다.
import { answersOf } from './api.mjs';
import { asks, freshLines, fromFile, known, picked, read, things, today, write } from './store.mjs';
import { match, merge, verdict } from '../src/weekly/match.js';

const lines = [...picked, ...asks, ...freshLines()];
const questionOf = new Map(things.map((t) => [t.id, t.question]));
const from = process.argv.indexOf('--from');
let raw = [];
if (from > 0) raw = fromFile(process.argv[from + 1]);
else {
  for (const pair of new Set(lines.map((l) => `${l.week} ${questionOf.get(l.thing)}`))) {
    const [week, question] = pair.split(' ');
    raw.push(...await answersOf(question, week));
  }
}
const rows = match(lines, known(raw));
write('seen.json', merge(read('seen.json', []), rows, today(), lines));
const { same, gone, missing, ok } = verdict(lines, rows);
console.log(`빌린 말 ${lines.length}줄 가운데 ${same}줄이 그 주의 답에 글자 그대로 있습니다. 답을 못 구한 말 ${missing}줄, 답에 없는 말 ${gone.length}줄 ${gone.join(' ')}`);
if (!ok) process.exitCode = 1;
