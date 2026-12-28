// 여러 쪽이 같이 쓰는 조각 : 냄비 하나, 물건 선반, 빌릴 수 있는 말 목록.
import { aiName, dayName, esc, genrank, linkName, num, weekWord } from '../lib/html.js';
import { titleOf } from '../lib/people.js';
import { potInner } from '../lib/tower.js';
import { brand } from './shell.js';

export const heroPot = (ctx, line, color = 'gold') => `<div class="hero-thing"><article class="pot ${color}">${potInner({ line, thing: ctx.thing(line.thing), ai: ctx.ai(line.ai), base: ctx.base, live: ctx.live })}</article></div>`;

// 글이 있는 쪽의 뼈대. PC 에서는 오른쪽에 냄비가 선다.
export const sheet = (ctx, { head, hero = '', rest = '' }) => `<main class="sheet${hero ? ' split' : ''}" id="main"><div class="head">${brand(ctx.base)}
${head}</div>
${hero}
<div class="rest">${rest}</div></main>`;

export function shelf(ctx, things) {
  return `<ul class="pots">${things.map((t) => {
    const c = ctx.count(t.id);
    return `<li><a href="${ctx.base}thing/${t.id}/"><img src="${ctx.base}art/${t.id}.svg" alt="" loading="lazy" width="96" height="96"><span>${esc(t.name)}</span><small>칭찬 ${c.praise}번${c.week === ctx.week ? '' : `<br>${dayName(c.week)} 주`}</small></a><a class="raw" href="${genrank.question(t.question)}" target="_blank" rel="noopener" aria-label="${esc(t.name)}, GenRank.com 질문">질문</a></li>`;
  }).join('')}</ul>`;
}

const answerOf = (ctx, l) => `<span class="nb">${dayName(l.week)} 주</span> <span class="nb">${esc(aiName(ctx.ai(l.ai)))}의 답</span>`;
export const from = (ctx, l) => `${esc(ctx.thing(l.thing).name)}에게 한 말, ${answerOf(ctx, l)}`;
export const original = (ctx, l) => {
  const { question, ask } = ctx.thing(l.thing);
  return `<a href="${genrank.answer(question, ctx.ai(l.ai))}" target="_blank" rel="noopener" title="${esc(ask)}">${linkName(l.week, ctx.live)}</a>`;
};

// 말 한 줄. 물건 그림, 말, 어디서 온 말인지, 누르면 무엇을 하는지, 원문.
// 한 물건만 다루는 쪽(pic 이 false)에서는 물건 이름을 되풀이하지 않는다.
function row(ctx, l, { does, pic = true, note = '' }) {
  const t = ctx.thing(l.thing);
  return `<li>${pic ? `<a href="${ctx.base}thing/${t.id}/" aria-label="${esc(t.name)}" class="pic"><img src="${ctx.base}art/${t.id}.svg" alt="" loading="lazy" width="80" height="80"></a>` : ''}<div><p>${esc(l.text)}</p><p class="by">${pic ? from(ctx, l) : `${answerOf(ctx, l)} ${original(ctx, l)}`}</p>${note}</div>
<div class="who">${does}${pic ? original(ctx, l) : ''}</div></li>`;
}
const pick = (ctx, p, l, text, more = '') => `<a class="lend" href="${ctx.base}to/${p.id}/?with=${l.id}"${more}>${esc(text)}</a>`;

// 한 사람에게 건넬 수 있는 말
export const wordsFor = (ctx, lines, p) => `<ul class="words">${lines.map((l) => row(ctx, l, { does: pick(ctx, p, l, '첫 냄비에 담기') })).join('')}</ul>`;

// 새로 들은 말이라는 표시. 받는 사람을 아직 안 정한 말이면 그렇다고 적는다.
const newNote = (ctx, l) => (ctx.isFresh(l) ? `<p class="by">${l.week === ctx.week ? weekWord(ctx.now, l.week) : `${dayName(l.week)} 주`}에 새로 들은 말입니다.${l.to.length ? '' : ' 기계가 골라 와서, 누구에게 어울릴지는 읽고 정해 주세요.'}</p>` : '');

// 한 물건이 들은 말. 건넬 수 있는 사람을 다 적는다.
export const wordsOf = (ctx, lines) => `<ul class="words plainly">${lines.map((l) => row(ctx, l, {
  pic: false,
  note: newNote(ctx, l),
  does: `<span>건넬 사람</span><span class="folk">${(l.to.length ? ctx.shown.filter((p) => l.to.includes(p.id)) : ctx.shown.slice(0, 5)).map((p) => pick(ctx, p, l, p.name, ` aria-label="이 말로 ${esc(titleOf(p))} 쓰기"`)).join('')}</span>`,
})).join('')}</ul>`;

// 새로 들은 말. 지금 고른 사람의 첫 냄비에 담는다. 다른 사람에게 어울리는 말이면 그 사람 추천서에 담는다.
export const wordsNew = (ctx, lines, p) => `<ul class="words">${lines.map((l) => {
  const who = l.to.length && !l.to.includes(p.id) ? ctx.person(l.to[0]) : p;
  return row(ctx, l, { does: who === p ? pick(ctx, p, l, '첫 냄비에 담기') : pick(ctx, who, l, `${titleOf(who)}에 담기`, ` data-for="${who.id}"`) });
}).join('')}</ul>`;

// 사람마다 첫 줄 하나. 앞사람이 쓴 말은 다시 안 쓴다.
export function openings(ctx, people) {
  const used = new Set();
  return `<ul class="words">${people.map((p) => {
    const l = p.first.map(ctx.line).find((x) => !used.has(x.id)) ?? ctx.line(p.first[0]);
    used.add(l.id);
    return row(ctx, l, { does: `<a class="lend" href="${ctx.base}to/${p.id}/">${esc(titleOf(p))} 쓰기</a>` });
  }).join('')}</ul>`;
}

// 날짜 쪽에 붙이는 한 사람의 첫 세 줄
export const trio = (ctx, p) => `<h3>${esc(titleOf(p))}</h3><ul class="quotes">${p.first.map(ctx.line).map((l) => `<li><img src="${ctx.base}art/${l.thing}.svg" alt="" width="56" height="56" loading="lazy"><div>${esc(l.text)} <small>${from(ctx, l)}. ${original(ctx, l)}</small></div></li>`).join('')}</ul>
<p><a href="${ctx.base}to/${p.id}/">${esc(titleOf(p))} 이어 쓰기</a></p>`;

// 수를 센 질문들. 누르면 그 답을 GenRank.com 에서 볼 수 있다.
export const asks = (ctx, things) => `<ul class="asks">${things.map((t) => {
  const c = ctx.count(t.id);
  return `<li><a href="${genrank.question(t.question)}" target="_blank" rel="noopener">${esc(t.ask)}</a><small>${esc(t.name)} : ${num(c.sentences)}문장 가운데 칭찬 ${c.praise}${c.week === ctx.week ? '' : `, ${dayName(c.week)} 주`}</small></li>`;
}).join('')}</ul>`;

// 남에게 보내는 글 끝에 붙는 말. 누가 모으고 누가 셌는지 적는다.
export const counted = (ctx) => `GenRank.com이 ${dayName(ctx.week)} 주에 모은 답을 우리가 셌습니다.`;
export const share = (text, path, label) => `<button class="btn tell" type="button" data-share="${esc(text)}" data-path="${esc(path)}">${label}</button>`;
