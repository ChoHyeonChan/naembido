// 첫 화면 제목의 앞 두 줄. 무쇠냄비와, 지금 첫 냄비에 붙은 말의 물건을 나란히 적는다.
// 「아빠는요?」 아래에 왜 화분에게 한 말이 있는지, 제목에서부터 이어지게 한다.
import { esc, genrank } from './html.js';
import { josa } from './josa.js';

export const POT = 'iron-pot';

// 무쇠냄비 옆에 세울 물건. 첫 냄비부터 보고, 무쇠냄비와 같은 주에 센 수(praise)가 있는 것만 한 문장에 넣는다.
export const besideOf = (things, all) => [...things, ...all].find((t) => t.id !== POT && t.praise);

// 「화분을 41번」. 수를 누르면 그 답이 모인 GenRank.com 의 질문으로 간다. asked 는 그 수를 센 답이 몇 편인지다(app/still.js 의 recount 가 본다).
export const praisedOf = (t) => `<span data-thing="${t.id}">${esc(t.name)}</span>${josa(t.name, '을를').slice(t.name.length)} <a class="many" data-asked="${t.asked}" href="${genrank.question(t.question)}" target="_blank" rel="noopener" title="${esc(t.ask)}">${t.praise}번</a>`;
