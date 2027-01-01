// 두 물건이 글자까지 똑같이 들은 칭찬이 하나도 없는 주에만 적는 이야기. 하나라도 나온 주에는 null 이다. 되물은 이야기(asked.js) 다음에 놓고, 그 이야기가 없는 주에는 맨 앞에 선다.
import { esc, genrank, num } from '../lib/html.js';
import { josa } from '../lib/josa.js';
import { praiseJudge } from '../weekly/praise.js';

export function aloneOf(ctx) {
  const w = ctx.latest, t = w.twins;
  if (!t || t.praise || t.times < 20) return null;
  // 짧고 물건이 안 겹치는 칭찬 많아야 일곱. 오른쪽 말을 정말로 들은 물건만 줄에 세운다.
  const { isPraise } = praiseJudge(ctx.praise), rows = [];
  for (const l of [...ctx.lines, ...ctx.fresh].toSorted((a, b) => a.text.length - b.text.length)) {
    if (rows.length < 7 && l.week === w.week && l.text.length <= 40 && isPraise(l.text) && t.most.things.includes(l.thing) && !rows.some((r) => r.thing === l.thing)) rows.push(l);
  }
  // 새 주에는 사람이 고른 말이 아직 없어서, 월요일에 골라 온 새 말 열두 줄 가운데서 세운다.
  if (rows.length < 3) return null;
  const things = Object.values(w.things);
  return { rows, praise: w.praise, others: w.sentences - w.praise, times: t.times, kinds: t.rest, most: t.most, by: t.most.ais?.length === 1 ? ctx.ai(t.most.ais[0]).name : '', things: things.length, praised: things.filter((x) => x.praise).length };
}

export const aloneLine = 'AI는 똑같은 칭찬을 두 물건에게 하지 않았습니다.';
// 제목에서는 「두 물건」이 두 줄로 갈라지지 않게 묶는다.
export const aloneHead = aloneLine.replace('두 물건에게', '<span class="nb">두 물건에게</span>');
export const aloneTold = (a) => `물건 ${a.praised}가지를 칭찬한 ${num(a.praise)}문장을 글자까지 견줬더니, 두 물건이 똑같이 들은 칭찬은 없었습니다.`;

// 줄마다 물건 하나. 왼쪽은 그 물건이 들은 칭찬이고, 오른쪽은 모두에게 똑같이 붙은 말이다.
const aloneArt = (ctx, a) => `<table class="same"><thead><tr><th scope="col"><span class="sr">물건</span></th><th scope="col">칭찬</th><th scope="col">나머지 말</th></tr></thead><tbody>${a.rows.map((l) => `<tr><th scope="row"><img src="${ctx.base}art/${l.thing}.svg" alt="${esc(ctx.thing(l.thing).name)}" width="40" height="40" loading="lazy"></th><td>${esc(l.text)}</td><td><span>${esc(a.most.text)}</span></td></tr>`).join('')}</tbody><tfoot><tr><td></td><td>${num(a.praise)}문장에<b>똑같은 말 0번</b></td><td>${num(a.others)}문장에 ${a.kinds}가지<b>똑같은 말 ${a.times}번</b></td></tr></tfoot></table>`;
// 낫표를 닫고 이어지는 말이 다음 줄에 혼자 서지 않게 마지막 낱말과 묶는다.
const said = (text, tail) => text.replace(/^(.* )?(.*)$/, (_, head = '', last) => `「${esc(head)}<span class="nb">${esc(last)}」${tail}</span>`);
// 한 AI 만 붙인 말이면 그 이름을 적는다. 이름이 없으면 AI 여섯 곳이 다 붙인 말로 읽힌다.
const mostLine = (a) => {
  const who = a.by ? `${esc(josa(a.by, '이가'))} ` : '', put = a.by ? '붙인' : '붙은', n = a.most.things.length;
  return n === a.things ? `${who}물건 ${n}가지에 다 똑같이 ${put} 말은 ${said(a.most.text, '였습니다.')}` : `가장 많은 물건에 붙은 말은 ${who}${a.by ? '쓴 ' : ''}${said(a.most.text, '이고,')} 물건 ${n}가지에 붙었습니다.`;
};

export const aloneCard = (ctx, a) => `<div class="count">${aloneArt(ctx, a)}
<div><h2>${aloneHead}</h2>
<p class="lead">${mostLine(a)} 칭찬은 물건마다 다 달랐습니다.</p>
<p class="big">새해 인사는 몇 분께 똑같이 보내셨나요?</p>
<p><a class="nb" href="${ctx.base}found/">세어 본 결과 보기</a></p></div></div>
`;

export const aloneHero = aloneArt;
export const alonePart = (ctx, a, when) => `<p class="lead">${aloneTold(a)} ${mostLine(a)}</p>
<p><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 ${when} 주에 모은 답을 <a class="nb" href="${ctx.base}how/">우리가 셌습니다</a>. 띄어쓰기와 문장부호만 다른 문장은 같은 문장으로 셌습니다.</p>`;
