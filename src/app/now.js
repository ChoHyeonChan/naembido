// 냄비에 담긴 세 줄이 GenRank.com 의 이번 주 답에 지금도 있는지 물어본다. 묻는 일은 서버(api/still.js)가 대신한다.
// 말은 이미 화면에 있어서, 답이 늦거나 안 와도 추천서를 쓰는 일은 멈추지 않는다.
import { nowSays } from '../lib/now.js';
import { $, base } from './env.js';

const SOON = 400, SLOW = 3_000, LIMIT = 12_000;
// 물건마다 한 번만 묻는다. 못 받은 것은 버려서 다음에 다시 묻는다.
const asked = new Map();
function askOf(thing) {
  if (!asked.has(thing)) {
    const answer = fetch(`${base}api/still/?thing=${thing}`, { signal: AbortSignal.timeout?.(LIMIT) }).then(async (res) => {
      if (res.ok) return res.json();
      throw new Error(res.status === 503 ? 'busy' : 'down');
    });
    answer.catch(() => asked.delete(thing));
    asked.set(thing, answer);
  }
  return asked.get(thing);
}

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
  let result;
  try {
    const answers = await Promise.all(rows.map((r) => askOf(r.thing)));
    result = { state: 'done', marks: rows.map((r, i) => answers[i].lines[r.id] ?? 'silent'), weeks: rows.map((r) => r.week), at: answers.map((a) => a.at).sort()[0] };
  } catch (e) {
    result = { state: navigator.onLine === false ? 'offline' : e.message === 'busy' ? 'busy' : 'down' };
  }
  timers.forEach(clearTimeout);
  // 기다리는 사이에 말을 바꿨으면 나중에 물은 쪽만 적는다.
  if (mine === turn) show(result);
}

again.addEventListener('click', () => checkNow(last));
addEventListener('online', () => { if (box.dataset.state === 'offline') checkNow(last); });
