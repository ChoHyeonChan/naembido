// 냄비에 담긴 세 줄이 GenRank.com 의 이번 주 답에 지금도 있는지 물어보고, 같은 답에서 제목의 칭찬 횟수를 다시 센다. 묻는 일은 서버(api/still.js)가 대신한다.
// 말은 이미 화면에 있어서, 답이 늦거나 안 와도 추천서를 쓰는 일은 멈추지 않는다.
import { nowSays } from '../lib/now.js';
import { $ } from './env.js';
import { askStill, recount } from './still.js';

const SOON = 400, SLOW = 3_000;

const box = $('#now'), text = $('#now span'), again = $('#now button');
let turn = 0, last;
function show(result) {
  const { text: said, again: more = false } = nowSays(result);
  text.textContent = said;
  again.hidden = !more;
  box.dataset.state = result.state;
}

// rows : 냄비에 담긴 세 줄 [{ id, thing, week }]
export async function checkNow(rows) {
  last = rows;
  const mine = ++turn;
  // 바로 답이 오면 「묻고 있습니다」가 번쩍이지 않게 잠깐 기다렸다 적는다.
  const timers = [[SOON, 'wait'], [SLOW, 'slow']].map(([ms, state]) => setTimeout(() => { if (mine === turn) show({ state }); }, ms));
  let result, counts = [];
  try {
    const answers = await Promise.all(rows.map((r) => askStill(r.thing)));
    counts = rows.map((r, i) => [r.thing, answers[i]]);
    result = { state: 'done', marks: rows.map((r, i) => answers[i].lines[r.id] ?? 'silent'), weeks: rows.map((r) => r.week), at: answers.map((a) => a.at).sort()[0] };
  } catch (e) {
    result = { state: navigator.onLine === false ? 'offline' : e.message === 'busy' ? 'busy' : 'down' };
  }
  timers.forEach(clearTimeout);
  // 기다리는 사이에 말을 바꿨으면 나중에 물은 쪽만 적는다.
  if (mine !== turn) return;
  show(result);
  // 제목의 두 숫자도 같은 답에서 다시 센다.
  counts.forEach((c) => recount(...c));
}

again.addEventListener('click', () => checkNow(last));
addEventListener('online', () => { if (box.dataset.state === 'offline') checkNow(last); });
