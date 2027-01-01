// 새 측정 주의 답을 받아 숫자를 다시 세고, 새로 들은 말을 골라 온다. 월요일마다 .github/workflows/week.yml 이 돌린다.
//   npm run week                                    GenRank API 에서 받는다. 물건 질문 42개와 돌봄 질문 하나, 모두 43번의 한도를 쓴다
//   node scripts/week.mjs --from 답.json             받아 둔 답으로 센다(지난 주를 채우거나 시험할 때)
// 답 원문은 저장하지 않는다. 센 숫자(data/weeks), AI 가 되물은 말(data/asks), 칭찬 문장의 지문(data/stay), 새로 들은 말 많아야 열두 줄(data/fresh), 두 물건 이상이 똑같이 들은 문장(data/weeks), 대조한 결과(data/seen.json)만 남긴다.
import { latestAnswers } from './api.mjs';
import { ais, asks, care, fits, freshLines, fromFile, known, picked, read, resting, things, today, write } from './store.mjs';
import { ASKER, askBook } from '../src/weekly/ask.js';
import { pickFresh } from '../src/weekly/lend.js';
import { match, merge } from '../src/weekly/match.js';
import { measure } from '../src/weekly/measure.js';
import { praiseJudge } from '../src/weekly/praise.js';
import { stayBook } from '../src/weekly/stay.js';

const from = process.argv.indexOf('--from');
if (from < 0 && resting(today())) {
  console.log('공모전 심사가 끝날 때까지 쉽니다. 1월 20일부터 다시 셉니다.');
  process.exit(0);
}
const questions = [...things, care].map((t) => t.question);
const answers = known(from > 0 ? fromFile(process.argv[from + 1]) : await latestAnswers(questions));
if (!answers.length) throw new Error('쓸 수 있는 답이 없습니다. 숫자를 고치지 않고 멈춥니다.');
// 모델 이름은 화면에도 적는다. 이름 같지 않은 이름이나 터무니없이 긴 답이 오면 고치지 않고 멈춘다. 지금까지 가장 긴 답은 4,412자였다.
const odd = answers.find((a) => !/^[\w.:-]{1,60}$/.test(a.model) || a.text.length > 20_000);
if (odd) throw new Error(`${odd.week} ${odd.thing} 의 답이 이상합니다. 모델 이름 ${JSON.stringify(odd.model.slice(0, 80))}, ${odd.text.length}자`);

const judge = praiseJudge(read('praise.json'));
const week = answers.map((a) => a.week).sort().at(-1);
for (const w of measure(answers, judge)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.week) || new Date(`${w.week}T00:00Z`).getUTCDate() !== Number(w.week.slice(8))) throw new Error(`주 이름이 날짜가 아닙니다 : ${JSON.stringify(w.week)}`);
  // 모델 이름이 통째로 바뀌면 그 AI 의 답이 조용히 빠진다. 숫자가 줄어든 채로 나가지 않게 여기서 멈춘다.
  const quiet = w.week === week && w.answers >= things.length ? ais.filter((a) => !w.ais[a.id]).map((a) => a.name) : [];
  if (quiet.length) throw new Error(`${w.week} 에 답이 없는 AI : ${quiet.join(', ')}. data/ais.json 의 모델 이름이 바뀌었는지 봐 주세요.`);
  const old = read(`weeks/${w.week}.json`);
  // 답이 덜 온 주로 이미 세어 둔 주를 덮지 않는다.
  if (old && old.answers > w.answers) {
    console.log(`${w.week} : 답이 ${w.answers}편뿐이라 전에 센 ${old.answers}편을 그대로 둡니다.`);
    continue;
  }
  write(`weeks/${w.week}.json`, w);
  console.log(`${w.week} : 답 ${w.answers}편, 문장 ${w.sentences}개, 칭찬 ${w.praise}개`);
}

// AI 가 되물은 말. 답이 덜 온 주로 이미 모은 주를 덮지 않는다.
for (const w of new Set(answers.map((a) => a.week))) {
  const book = askBook(w, answers.filter((a) => a.thing !== care.id), judge.isPraise);
  if (book.answers < (read(`asks/${w}.json`)?.answers ?? 1)) continue;
  write(`asks/${w}.json`, book);
  console.log(`${w} : ${ais.find((a) => a.id === ASKER).name}의 답 ${book.answers}편 가운데 ${book.rows.filter((r) => r.text).length}편이 되물었습니다.`);
}

// 칭찬 문장마다의 지문. 다음 주에 몇 문장이 그대로 남았는지 셀 때 쓴다. 답이 덜 온 주로 이미 모은 주를 덮지 않는다.
for (const w of new Set(answers.map((a) => a.week))) {
  const book = stayBook(w, answers.filter((a) => a.thing !== care.id), judge.isPraise);
  if (book.answers < (read(`stay/${w}.json`)?.answers ?? 1)) continue;
  write(`stay/${w}.json`, book);
}

// 새로 들은 말. 한번 고른 주는 다시 고르지 않는다. 그 말로 쓴 추천서가 이미 나가 있을 수 있다.
// 답이 덜 온 주에서 고르면 나머지 답을 볼 기회가 없어지므로, 여덟 할은 모인 뒤에 고른다.
const now = answers.filter((a) => a.week === week && a.thing !== care.id);
if (!read(`fresh/${week}.json`) && now.length >= things.length * ais.length * 0.8) {
  const nameOf = new Map(things.map((t) => [t.id, t.name]));
  const fresh = pickFresh(now, read('lend.json'), { known: [...picked, ...freshLines()], thingName: (id) => nameOf.get(id), isPraise: judge.isPraise, fits });
  write(`fresh/${week}.json`, fresh);
  console.log(`${week} : 새로 들은 말 ${fresh.length}줄`);
}

// 빌린 말이 이번에 받은 답에 글자 그대로 있는지 대조한다. 지난 주 말은 scripts/check.mjs 가 그 주의 답을 다시 받아 대조한다.
const lines = [...picked, ...asks, ...freshLines()];
const seen = match(lines, answers);
const gone = seen.flatMap((r) => r.gone);
write('seen.json', merge(read('seen.json', []), seen, today(), lines));
console.log(`대조 : ${seen.reduce((n, r) => n + r.same.length, 0)}줄이 그대로 있고 ${gone.length}줄은 없습니다. ${gone.join(' ')}`);
