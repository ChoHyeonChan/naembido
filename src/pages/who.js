// 말만 보고 사람을 떠올리는 쪽(/who/). 말마다 한 쪽씩 미리 지어서, 카톡 미리보기에도 그 말이 뜬다.
import { nextTurn, seatsFor, turnPath } from '../lib/guess.js';
import { praisedOf } from '../lib/head.js';
import { dayName, esc, genrank, weekWord } from '../lib/html.js';
import { askOf, titleOf } from '../lib/people.js';
import { potInner } from '../lib/tower.js';
import { lid } from './letter.js';
import { share } from './parts.js';
import { BRAND, SAY, brand, shell } from './shell.js';

export function whoPage(ctx, id) {
  const line = ctx.line(id), thing = ctx.thing(line.thing), c = ctx.count(thing.id), said = `「${line.text}」`;
  const when = line.week === ctx.live ? '이번 주' : `${dayName(line.week)} 주`;
  const { near, more } = seatsFor(line, ctx.shown), one = near[0], path = turnPath(id);
  // 자바스크립트가 없어도 누르면 그 사람 추천서로 간다.
  const name = (p, tail = '') => `<a href="${ctx.base}to/${p.id}/?with=${id}" data-ask="${askOf(p)}" data-title="${titleOf(p)}"${tail}>${p.name}</a>`;
  const names = `<div class="names" role="group" aria-label="떠오르는 사람">${near.map((p) => name(p)).join('')}<button type="button" data-more>다른 분</button>${more.map((p) => name(p, ' hidden')).join('')}</div>`;
  const body = `<div class="stage">
<header class="top">
<div class="bar">${brand(ctx.base, SAY)}</div>
<h1 aria-live="polite"><span class="asks-who"><span class="setup">AI가 ${weekWord(when, line.week)}에 물건에게 한 말입니다.</span><span class="punch long longer">누가 떠오르세요?</span></span><span class="tells"><span class="setup" data-counted="${c.week}">AI가 ${weekWord(c.when, c.week, '에')} ${praisedOf({ ...thing, praise: c.praise, asked: c.asked })} 칭찬했습니다.</span><span class="punch" id="punch">${askOf(one)}</span></span></h1>
<p class="lead asks-who">맞는 답은 없습니다. 이름을 누르면 뚜껑이 열립니다.</p>
<p class="lead tells" id="live"><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 모은 답 ${c.asked}편에서 센 수입니다.</p>
</header>
<main class="tower" id="tower"><span id="main"></span>
${lid(`<p class="asks-who huh" aria-hidden="true">?</p><h2 class="tells" id="name">${titleOf(one)}</h2>`)}
<article class="pot red stamp first wait" data-line="${id}" data-thing="${thing.id}">${potInner({ line, thing, ai: ctx.ai(line.ai), base: ctx.base, live: ctx.live, act: '<button type="button" data-again>다른 분</button>', tail: names })}</article>
</main>
</div>
<section class="basin" aria-label="다음에 할 일">
<div class="basin-in">
<a class="btn send tells" id="make" href="${ctx.base}to/${one.id}/?with=${id}">${titleOf(one)} 쓰기</a>
<div class="more"><a class="btn" href="${ctx.base}${turnPath(nextTurn(id))}">다음 말</a>${share(`${said} 누가 떠오르세요?`, path, '친구에게 물어보기')}</div>
</div>
</section>`;
  return shell(ctx, {
    path, title: `${said} 누가 떠오르세요? : ${BRAND}`, og: path.slice(0, -1).replace('/', '-'), mode: 'guess shut pick', script: 'who', body, of: c.week,
    description: `AI가 물건을 추천하며 「${esc(line.text)}」라고 했습니다. 떠오르는 사람을 누르면 어느 물건에게 한 말인지 나오고, 그분께 보낼 추천서가 됩니다.`,
  });
}
