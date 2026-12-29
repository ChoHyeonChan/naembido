// 「지금도 있는 말인지」 확인한 결과를 한 문장으로. 흰 그릇 맨 위 한 줄에만 적는다.
import { dayName } from './html.js';

// 「세」와 「줄은」이 다른 줄로 갈라지지 않게 묶는다.
const HOW = ['', '한\u00a0줄은', '두\u00a0줄은', '세\u00a0줄은'];
// 줄마다 말한 주가 다를 수 있다. 「12월 20일, 12월 27일 주」
const weekNames = (weeks) => `${[...new Set(weeks)].sort().map(dayName).join(', ')} 주`;

// 확인하기 전, 그리고 자바스크립트가 없을 때.
export const NOW_FIRST = '위 세 줄은 GenRank.com이 모은 AI의 답에서 왔습니다.';

// state : wait 묻는 중 / slow 늦음 / done 답이 옴 / busy 한도를 다 씀 / down 답을 못 받음 / offline 인터넷 끊김
// marks : 답이 왔을 때 줄마다 same 그대로 있음 / gone 없어짐 / silent 그 AI의 답이 비어 있음
// weeks : 줄마다 그 말을 한 주. 새 주가 되면 AI 는 거의 다른 말을 하니, 없어진 말에는 언제 한 말인지 적는다.
// again : 다시 묻는 단추를 붙일지
export function nowSays({ state, marks = [], weeks = [], at }) {
  if (state === 'wait') return { text: '세 줄이 지금도 GenRank.com에 있는지 묻고 있습니다.' };
  if (state === 'slow') return { text: 'GenRank.com의 답이 늦습니다. 기다리지 말고 쓰셔도 됩니다.' };
  if (state === 'busy') return { text: 'GenRank.com에 물을 수 있는 횟수를 다 써서, 받아\u00a0둔 말을 보여 드립니다.' };
  if (state === 'offline') return { text: '인터넷이 끊겼습니다. 쓰던 글은 그대로 있고, 이어지면 다시 묻습니다.' };
  if (state === 'down') return { text: 'GenRank.com이 답하지 않아 받아\u00a0둔 말을 보여 드립니다.', again: true };
  const gone = marks.filter((m) => m === 'gone').length, silent = marks.filter((m) => m === 'silent').length;
  if (silent === marks.length) return { text: 'GenRank.com에 이번 주 답이 아직 없어서, 받아\u00a0둔 말을 보여 드립니다.' };
  if (gone) {
    const when = weekNames(weeks.filter((w, i) => marks[i] === 'gone'));
    const seen = `${dayName(at)} GenRank.com에서 확인했더니`;
    return { text: gone < marks.length ? `${seen} ${HOW[gone]} 새 답에 없습니다. ${when}에 한 말입니다.` : `${seen} AI가 그새 말을 바꿨습니다. 위\u00a0${HOW[gone]} ${when}에 한 말입니다.` };
  }
  if (silent) return { text: `이 가운데 ${HOW[silent]} 말한 AI의 이번 주 답이 비어 있습니다.` };
  return { text: `${dayName(at)}에 확인했습니다. 세 줄 모두 GenRank.com에 그대로 있습니다.` };
}
