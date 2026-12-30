// 물건 하나를 두고 GenRank.com 의 이번 주 답을 지금 다시 물어본다. 묻는 일은 서버(api/still.js)가 대신하고, 가는 것은 물건 이름뿐이다.
import { $, base } from './env.js';

const LIMIT = 12_000;
// 물건마다 한 번만 묻는다. 못 받은 것은 버려서 다음에 다시 묻는다.
const asked = new Map();
export function askStill(thing) {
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

// 제목의 「화분을 41번」을 지금 받은 답에서 센 수로 바꾸고, 바꿨는지 돌려준다.
// 월요일에 센 주와 다른 주의 답이거나, 그때보다 답이 덜 왔으면 세어 둔 수를 그대로 둔다.
export function recount(thing, now) {
  const title = $('.setup[data-counted]'), many = title && $(`[data-thing="${thing}"] ~ .many`, title);
  if (!many || now.week !== title.dataset.counted || !now.praise || now.answers < Number(many.dataset.asked)) return false;
  many.textContent = `${now.praise}번`;
  return true;
}
// 제목의 물건을 바꿔 쓴 뒤에 부른다. 새로 묻지 않고, 이미 물어본 답이 있거나 오는 중일 때만 그 답으로 센다.
export const recountAsked = (thing) => asked.get(thing)?.then((now) => recount(thing, now)).catch(() => {});
