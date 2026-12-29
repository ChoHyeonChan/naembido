// AI 가 우리에게 되물은 말. 세어 보니(/found/)의 첫머리와, 첫 화면에서 그리로 가는 한 줄.
import { dayName, esc, genrank, linkName } from '../lib/html.js';
import { josa } from '../lib/josa.js';
import { toOf } from '../lib/people.js';
import { marks, specks } from './art.js';

// 한 번도 안 빼놓고 되물은 주에만 크게 적는다. 하나라도 그냥 답한 주에는 null 이다.
export function allAsked(ctx) {
  const a = ctx.asked;
  return a && a.answers >= 30 && a.rows.every((r) => r.text) ? { ...a, name: ctx.ai(a.ai).name } : null;
}

export const askedLine = (a) => `${a.name}에 ${a.answers}번 물었더니 ${a.answers}번 다 되물었습니다.`;
// 제목에서는 「42번 다 되물었습니다」가 두 줄로 갈라지지 않게 묶는다.
export const askedHead = (a) => `${esc(a.name)}에 ${a.answers}번 물었더니 <span class="ib">${a.answers}번 다 되물었습니다.</span>`;

// 물음표 하나가 되물은 답 한 편이다. 다 되물은 AI 를 크게, 나머지는 한 줄씩.
export function askedArt(ctx, a) {
  const w = ctx.latest, answers = (id) => Object.values(w.things).filter((t) => id in t.by).length;
  const rest = ctx.ais.filter((x) => x.id !== a.ai).map((x) => ({ name: x.name, all: answers(x.id), n: w.ais[x.id].asks })).sort((x, y) => y.n - x.n);
  return `<figure class="askers"><p><span>${esc(a.name)}</span><b>${a.answers}번</b></p>
${marks(a.answers, a.answers, 14)}
<ul>${rest.map((x) => `<li><p><span>${esc(x.name)}</span><b>${x.n}번</b></p>${marks(x.all, x.n, x.all)}</li>`).join('')}</ul></figure>`;
}

export function askedPart(ctx, a) {
  const { pairs, asks, praise, kept } = a;
  const first = ctx.thing(ctx.asks[0].thing), one = ctx.asks.every((q) => q.ai === a.ai);
  const list = ctx.asks.map((q) => {
    const t = ctx.thing(q.thing), to = ctx.person(q.to[0]);
    return `<li><p>${esc(q.text)}</p><p class="by">${esc(josa(t.name, '을를'))} 물었을 때${one ? '' : ` ${esc(josa(ctx.ai(q.ai).name, '이가'))} 되물은 말`} <a href="${genrank.answer(t.question, ctx.ai(q.ai))}" target="_blank" rel="noopener" title="${esc(t.ask)}">${linkName(q.week, ctx.live)}</a></p><a class="lend" href="${ctx.base}to/${to.id}/?ask=${q.id}">${toOf(to)} 묻기</a></li>`;
  });
  return `${pairs ? `<h2>한 주 뒤에 칭찬은 바뀌고 질문은 남았습니다</h2>
<div class="kept"><figure>${specks(praise, kept)}<p>지난 칭찬 ${praise}문장 가운데 <b>그대로 ${kept}문장</b></p></figure><figure>${specks(pairs, asks)}<p>지난 질문 ${pairs}개 가운데 <b>그대로 ${asks}개</b></p></figure></div>
<p>${esc(a.name)}에 ${dayName(a.before)} 주와 ${dayName(a.week)} 주에 똑같이 물은 답을 글자까지 견줬습니다.</p>

` : ''}<h2>그 질문을 사람에게 해 보세요</h2>
<p>${esc(josa(first.name, '을를'))} 고를 때 듣는 질문도 ${toOf(ctx.person(ctx.asks[0].to[0]))} 하면 안부가 됩니다. 추천서 끝에 붙여 보낼 수 있습니다.</p>
<ul class="askings">${list.join('')}</ul>
<details class="fold"><summary><span>되물은 말 ${a.answers}개 모두 보기</span></summary><ul class="asks">${a.rows.map((r) => {
    const t = ctx.thing(r.thing);
    return `<li>${esc(r.text)}<small>${esc(josa(t.name, '을를'))} 물었을 때 <a href="${genrank.answer(t.question, ctx.ai(a.ai))}" target="_blank" rel="noopener" title="${esc(t.ask)}">${linkName(a.week, ctx.live)}</a></small></li>`;
  }).join('')}</ul></details>`;
}
