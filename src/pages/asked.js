// AI 가 우리에게 되물은 말. 세어 보니(/found/)의 첫머리와, 첫 화면 맨 아래 냄비 밑의 한 덩어리.
import { dayName, esc, genrank, linkName } from '../lib/html.js';
import { josa } from '../lib/josa.js';
import { toOf } from '../lib/people.js';
import { marks, specks } from './art.js';
import { stayPart } from './stay.js';

// 열에 아홉은 되물은 주에만 크게 적는다. 그보다 적으면 null 이다. back 은 되물은 답의 수, rows 는 그 답들이다.
// all 은 물은 물건마다 답이 왔는지. stay 는 질문은 절반 넘게 남고 칭찬은 절반도 안 남은 주에만 참이다. 「질문은 남았습니다」는 그때만 적는다.
export function mostAsked(ctx) {
  const a = ctx.asked, rows = a?.rows.filter((r) => r.text) ?? [];
  if (!a || a.answers < 30 || rows.length < a.answers * 0.9) return null;
  // 다른 AI 들이 되물은 답의 수. 이 AI 만 그런지 견줄 때 쓴다.
  const others = ctx.ais.filter((x) => x.id !== a.ai), things = Object.values(ctx.latest.things);
  const rest = { ais: others.length, answers: others.reduce((n, x) => n + things.filter((t) => x.id in t.by).length, 0), back: others.reduce((n, x) => n + ctx.latest.ais[x.id].asks, 0) };
  return { ...a, rows, rest, back: rows.length, name: ctx.ai(a.ai).name, all: a.answers === ctx.things.length, stay: a.pairs > 0 && a.asks * 2 > a.pairs && a.kept * 2 < a.praise };
}

// 「다」는 한 번도 안 빼놓은 주에만 붙인다.
const backLine = (a) => `${a.back}번 ${a.back === a.answers ? '다 ' : ''}되물었습니다.`;
// 답이 덜 온 주에는 물은 수가 아니라 답한 수를 적는다. 「물건 41가지에 답하며」
const toldLine = (a) => (a.all ? `${a.name}에 물건 ${a.answers}가지를 물었더니` : `${josa(a.name, '은는')} 물건 ${a.answers}가지에 답하며`);
export const askedLine = (a) => `${toldLine(a)} ${backLine(a)}`;
// 제목에서는 「42번 다 되물었습니다」가 두 줄로 갈라지지 않게 묶는다.
export const askedHead = (a) => `${esc(toldLine(a))} <span class="ib">${backLine(a)}</span>`;

export const restLine = ({ rest }) => `다른 AI ${rest.ais}곳은 답 ${rest.answers}편 가운데 ${rest.back ? `${rest.back}편에서만 되물었습니다` : '한 편도 되묻지 않았습니다'}.`;

// 앞 주의 문장 가운데 한 주 뒤에도 글자까지 그대로인 것. 점 하나가 한 문장이다.
const keptArt = ({ pairs, asks, praise, kept }) => `<div class="kept"><figure>${specks(praise, kept)}<p>지난 칭찬 ${praise}문장 가운데 <b>그대로 ${kept}문장</b></p></figure><figure>${specks(pairs, asks)}<p>지난 질문 ${pairs}개 가운데 <b>그대로 ${asks}개</b></p></figure></div>`;

// 첫 화면에서 보내기 바로 밑에 둔다. 두 주를 견줘야 보이는 것을 적는다. 쪽지에 매트리스 물음이 있어서 여기서는 카페를 보기로 든다.
export function askedCard(ctx, a) {
  const { thing, text } = a.rows.find((r) => r.thing === 'seongbuk-cafe') ?? a.rows[0];
  return `<div class="count">${marks(a.answers, a.back, 14)}
<div><h2>${askedHead(a)}</h2>
<p class="lead">${esc(josa(ctx.thing(thing).name, '을를'))} 물었더니 「${esc(text)}」라고 되물었습니다. ${restLine(a)}${a.stay ? `</p>
<p class="big">한 주 뒤에 칭찬은 바뀌고 질문은 남았습니다.</p>
${keptArt(a)}
<p>GenRank.com이 모은 ${dayName(a.before)} 주와 ${dayName(a.week)} 주의 답을 견줬습니다.` : ''} <a class="nb" href="${ctx.base}found/">세어 본 결과 보기</a></p></div></div>
`;
}

// 물음표 하나가 되물은 답 한 편이다. 다 되물은 AI 를 크게, 나머지는 한 줄씩.
export function askedArt(ctx, a) {
  const w = ctx.latest, answers = (id) => Object.values(w.things).filter((t) => id in t.by).length;
  const rest = ctx.ais.filter((x) => x.id !== a.ai).map((x) => ({ name: x.name, all: answers(x.id), n: w.ais[x.id].asks })).sort((x, y) => y.n - x.n);
  return `<figure class="askers"><p><span>${esc(a.name)}</span><b>${a.back}번</b></p>
${marks(a.answers, a.back, 14)}
<ul>${rest.map((x) => `<li><p><span>${esc(x.name)}</span><b>${x.n}번</b></p>${marks(x.all, x.n, x.all)}</li>`).join('')}</ul></figure>`;
}

// 사람에게 그대로 물어도 되는 말. 되물은 답이 적어 크게 적지 않는 주에도 이 목록은 남긴다.
export function askingsPart(ctx, head, ai) {
  const first = ctx.thing(ctx.asks[0].thing), one = ctx.asks.every((q) => q.ai === ai);
  const list = ctx.asks.map((q) => {
    const t = ctx.thing(q.thing), to = ctx.person(q.to[0]);
    return `<li><p>${esc(q.text)}</p><p class="by">${esc(josa(t.name, '을를'))} 물었을 때${one ? '' : ` ${esc(josa(ctx.ai(q.ai).name, '이가'))} 되물은 말`} <a href="${genrank.answer(t.question, ctx.ai(q.ai))}" target="_blank" rel="noopener" title="${esc(t.ask)}">${linkName(q.week, ctx.live)}</a></p><a class="lend" href="${ctx.base}to/${to.id}/?ask=${q.id}">${toOf(to)} 묻기</a></li>`;
  });
  return `<h2>${head}</h2>
<p>${esc(josa(first.name, '을를'))} 고를 때 듣는 질문도 ${toOf(ctx.person(ctx.asks[0].to[0]))} 하면 안부가 됩니다. 추천서 끝에 붙여 보낼 수 있습니다.</p>
<ul class="askings">${list.join('')}</ul>`;
}

export function askedPart(ctx, a) {
  return `${a.stay ? `<h2>한 주 뒤에 칭찬은 바뀌고 질문은 남았습니다</h2>
${keptArt(a)}
<p>${esc(a.name)}에 ${dayName(a.before)} 주와 ${dayName(a.week)} 주에 똑같이 물은 답을 글자까지 견줬습니다.</p>

` : ''}${stayPart(ctx)}${askingsPart(ctx, '되물은 말을 사람에게 해 보세요', a.ai)}
<details class="fold"><summary><span>되물은 말 ${a.back}개 모두 보기</span></summary><ul class="asks">${a.rows.map((r) => {
    const t = ctx.thing(r.thing);
    return `<li>${esc(r.text)}<small>${esc(josa(t.name, '을를'))} 물었을 때 <a href="${genrank.answer(t.question, ctx.ai(a.ai))}" target="_blank" rel="noopener" title="${esc(t.ask)}">${linkName(a.week, ctx.live)}</a></small></li>`;
  }).join('')}</ul></details>`;
}
