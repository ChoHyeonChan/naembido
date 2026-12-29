// AI 가 물건을 권하면서 우리에게 되물은 말. 그 말을 빌려 사람에게 묻는다. 쓰는 화면과 받는 화면이 같이 쓴다.
import { esc, genrank, linkName } from './html.js';
import { josa } from './josa.js';

// 「매트리스를 물었더니 네이버 AI 탭이 되물은 말입니다.」
export const askFrom = (thing, ai) => `${josa(thing.name, '을를')} 물었더니 ${josa(ai.name, '이가')} 되물은 말입니다.`;

// 쪽지 위에 적는 말. AI 가 되묻는다는 말 다음에 온다. 「아빠에게도 하나 물어볼까요?」
export const askTitle = (whom) => `${whom}도 하나 물어볼까요?`;

export const askInner = ({ ask, thing, ai, live }) => `<p class="slip">${esc(ask.text)}</p>
<p class="note">${esc(askFrom(thing, ai))} <a href="${genrank.answer(thing.question, ai)}" target="_blank" rel="noopener" title="${esc(thing.ask)}">${linkName(ask.week, live)}</a></p>`;

// 이 사람에게 어울리는 물음. 처음에 담아 둔 것부터 차례로 돈다.
export function nextAsk(asks, person, now) {
  const mine = asks.filter((a) => a.to.includes(person.id));
  return mine[(mine.findIndex((a) => a.id === now) + 1) % mine.length];
}
