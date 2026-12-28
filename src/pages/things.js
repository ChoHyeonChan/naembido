// 칭찬을 들은 물건. /thing/ 과 /thing/…/
import { dayName, esc, genrank, num, weekWord } from '../lib/html.js';
import { josa } from '../lib/josa.js';
import { praiseJudge } from '../weekly/praise.js';
import { heroPot, sheet, shelf, wordsOf } from './parts.js';
import { BRAND, shell } from './shell.js';
import { eachWeek } from './weekly.js';

export function thingList(ctx) {
  const sorted = [...ctx.things].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const old = sorted.filter((t) => ctx.count(t.id).week !== ctx.week);
  const head = `<h1>AI가 칭찬한 물건 ${ctx.things.length}개</h1>
<p class="lead"><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 AI ${ctx.ais.length}곳에 이 물건들을 추천해 달라고 물었습니다. 숫자는 <span class="nb">${dayName(ctx.week)} 주의</span> 답에서 우리가 칭찬으로 센 문장의 수입니다.${old.length ? ` ${josa(old.map((t) => t.name).join(', '), '은는')} 그 주에 안 재서, 잰 주를 옆에 적었습니다.` : ''} 물건의 순위나 품질을 뜻하지 않습니다.</p>`;
  const body = `${sheet(ctx, { head })}
<section class="store"><div>${shelf(ctx, sorted)}</div></section>`;
  return shell(ctx, {
    path: 'thing/', title: `AI가 칭찬한 물건 ${ctx.things.length}개, 몇 번씩 들었을까 : ${BRAND}`, og: 'thing', body,
    description: `무쇠냄비, 화분, 캠핑 난로까지 물건 ${ctx.things.length}개가 AI ${ctx.ais.length}곳에서 칭찬을 몇 번 들었는지 GenRank.com이 모은 답에서 셌습니다. 사람에게 그대로 건넬 수 있는 말도 모았습니다.`,
  });
}

let judge;

export function thingPage(ctx, thing) {
  const c = ctx.count(thing.id);
  // 나에게만 건네는 말(「대신 가격 부담이 큽니다」)은 웃자고 고른 것이라 맨 뒤에 둔다.
  const mine = (l) => Number(l.to.join() === 'me');
  const all = [...ctx.fresh, ...ctx.lines].filter((l) => l.thing === thing.id).sort((a, b) => mine(a) - mine(b));
  const picked = all.filter((l) => l.to.length);
  const room = ctx.rooms.find((r) => r.things.includes(thing.id));
  // 냄비에는 읽고 고른 말 가운데 칭찬인 줄을, 짧은 것부터 골라 붙인다. 기계가 골라 온 말뿐이면 그림만 둔다.
  const { isPraise } = (judge ??= praiseJudge(ctx.praise));
  const short = picked.toSorted((a, b) => a.text.length - b.text.length);
  const best = short.find((l) => l.text.length > 9 && isPraise(l.text)) ?? short[0];
  const by = Object.entries(c.by).sort((a, b) => b[1] - a[1]);
  const head = `<h1>${esc(josa(thing.name, '은는'))} ${weekWord(c.when, c.week, '에')} 칭찬을 ${c.praise}번 들었습니다.</h1>
<p class="lead"><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 AI ${ctx.ais.length}곳에 「${esc(thing.ask)}」라고 물었습니다. ${c.asked < ctx.ais.length ? `${c.asked}곳이 답했고, ` : ''}돌아온 ${num(c.sentences)}문장 가운데 ${c.praise}문장이 칭찬이었습니다. 우리가 센 수이고, 물건의 순위나 품질을 뜻하지 않습니다.</p>
${eachWeek(ctx, thing.id)}`;
  const rest = `<h2>누가 칭찬했나요</h2>
<ul class="facts">${by.map(([ai, n]) => `<li><span>${esc(ctx.ai(ai).name)}</span><b>${n ? `${n}번` : '없음'}</b></li>`).join('')}</ul>
<p><small>${dayName(c.week)} 주 측정. 이번 주의 답은 <a href="${genrank.question(thing.question)}" target="_blank" rel="noopener">GenRank.com의 이 질문</a>에서, 같은 분야의 다른 질문은 <a href="${genrank.category(thing.category)}" target="_blank" rel="noopener">GenRank.com의 분야 페이지</a>에서 볼 수 있습니다.</small></p>
<p>${esc(josa(thing.name, '은는'))} <a href="${ctx.base}room/${room.id}/">${room.name}</a>${josa(room.name, '으로').slice(room.name.length)} 묶어 셌습니다. ${josa(room.name, '은는')} 100문장에 ${room.rate}번 칭찬을 들었습니다.</p>`;
  const hero = best
    ? heroPot(ctx, best)
    : `<div class="hero-thing bare"><img src="${ctx.base}art/${thing.id}.svg" alt="" width="160" height="160"></div>`;
  const body = `${sheet(ctx, { head, hero, rest })}
<section class="store"><div>${all.length
    ? `<h2>사람에게 건넬 수 있는 말 ${all.length}줄</h2>
<p class="lead">${esc(thing.name)}에게 한 말 가운데, 사람에게 그대로 건네도 되는 것만 골랐습니다. 어느 ${esc(josa(thing.name, '을를'))} 추천했는지는 <a href="${genrank.question(thing.question)}" target="_blank" rel="noopener">GenRank.com의 이 질문</a>에 있습니다.</p>
${wordsOf(ctx, all)}`
    : `<h2>빌려줄 말이 없었습니다</h2><p class="lead">이번 답에는 사람에게 그대로 건네도 되는 말이 없었습니다. 다음 측정 주에 다시 봅니다.</p>`}
<p><a class="go" href="${ctx.base}thing/">다른 물건 보기</a></p></div></section>`;
  return shell(ctx, {
    path: `thing/${thing.id}/`, title: `${josa(thing.name, '이가')} AI에게 들은 칭찬 ${c.praise}번, 「${thing.ask}」 : ${BRAND}`, og: `thing-${thing.id}`, body, of: c.week,
    description: `「${thing.ask}」 GenRank.com이 물은 이 질문에 AI ${c.praised}곳이 칭찬을 ${c.praise}번 적었습니다(${dayName(c.week)} 주).${best ? ` 「${best.text}」 이런 말을 사람 추천서에 빌려 씁니다.` : ''}`,
  });
}
