// 추천서를 쓰는 쪽(/ 와 /to/…/). 받는 쪽은 read.js 에 있다.
import { askInner, askTitle } from '../lib/asking.js';
import { POT, besideOf, praisedOf } from '../lib/head.js';
import { dayName, esc, genrank, keep, weekWord } from '../lib/html.js';
import { andOf, josa } from '../lib/josa.js';
import { LIMIT } from '../lib/letter.js';
import { askOf, birthOf, hintOf, punchSize, saidOf, signOf, sinceOf, titleOf, toOf } from '../lib/people.js';
import { NOW_FIRST } from '../lib/now.js';
import { suits } from '../lib/swap.js';
import { FLOWERS, SEATS, lidSize, potInner } from '../lib/tower.js';
import { birthRow, comingDays, dayRows } from './days.js';
import { wordsFor, wordsNew } from './parts.js';
import { ends, inside } from './rooms.js';
import { BRAND, SAY, brand, shell } from './shell.js';
import { aloneCard, aloneOf } from './alone.js';
import { askedCard, askedHead, mostAsked } from './asked.js';

export const lid = (inner, id = 'lid') => `<div class="lid" id="${id}"><div class="dome">${inner}</div></div>`;

// 머리띠는 자리가 좁다. 「새해 첫 출근날까지 2일」은 휴대폰에서 이름 밑의 한 줄을 두 줄로 꺾는다.
const brief = (name) => name.replace('새해 첫 출', '첫 출');

// 보낸 뒤에 권할 날. 날마다 받을 사람을 같이 적어 두고, 방금 보낸 분께 맞는 날을 화면이 고른다(lib/again.js).
// 딸과 아들은 다 컸을 수도 있어서 어린이날을 권하지 않는다(days.json 의 later).
const laterFor = (day) => day.later ?? day.people;
const laterDays = (ctx) => comingDays(ctx).map((d) => [d.date, d.name, laterFor(ctx.days.find((x) => x.id === d.id))]);

// 이번 주 답에서 새로 골라 온 말. 월요일마다 바뀌고, 「다른 말」을 누를 때도 섞여 나온다.
function freshStore(ctx, person, lines) {
  if (!lines.length) return '';
  return `<div id="fresh"><h2>${weekWord(ctx.now, ctx.week, '에')} 새로 들은 말</h2>
<p class="lead" data-rest="지금은 공모전 심사 중이라 1월 19일까지 그대로 둡니다.">월요일마다 새 말로 바뀝니다.</p>
${wordsNew(ctx, lines.slice(0, 8), person)}</div>`;
}

// 방과 물건은 저마다 주소가 있다. 이름을 누르면 그 쪽으로 바로 간다.
const roomLink = (ctx, r, tail) => `<a href="${ctx.base}room/${r.id}/">${r.name}</a>${josa(r.name, tail).slice(r.name.length)}`;
const thingLink = (ctx, id) => {
  const { name } = ctx.thing(id);
  return `<a href="${ctx.base}thing/${id}/">${name}</a>${josa(name, '이가').slice(name.length)}`;
};

// 첫 화면 아래. 세어서 알게 된 것 하나, 다음에 쓸 날, 새로 들은 말, 더 볼 곳.
function homeStore(ctx, person) {
  const fresh = ctx.fresh.filter((l) => l.week === ctx.week);
  const { most, least } = ends(inside(ctx));
  const kitchen = ctx.rooms.find((r) => r.id === 'kitchen');
  const other = most.includes(kitchen) ? least[0] : kitchen;
  const w = ctx.latest, a = mostAsked(ctx), one = a ? null : aloneOf(ctx), art = (id) => `<img src="${ctx.base}art/${id}.svg" alt="" width="96" height="96" loading="lazy">`;
  return `${a ? askedCard(ctx, a) : one ? aloneCard(ctx, one) : ''}<h2>다음에 쓸 날</h2>
<p class="lead">휴대폰 달력에 넣어 두면 그날 아침 9시에 알려 드립니다. <a class="nb" href="${ctx.base}when/">다른 날 보기</a></p>
<ul class="days" data-show="2">${dayRows(ctx, comingDays(ctx).slice(0, 5), 2)}${birthRow(ctx)}</ul>
${freshStore(ctx, person, fresh)}
<h2>더 둘러보기</h2>
<ul class="ways">
${a || one ? '' : `<li><span class="shelf">${art('iron-pot')}</span><a href="${ctx.base}found/">AI의 추천 답 ${w.answers}편을 세어 봤습니다</a><span>${saidOf(ctx.person('dad'))}</span></li>
`}<li><span class="shelf">${most[0].things.slice(0, 3).map(art).join('')}</span><a href="${ctx.base}room/">우리 집에서 칭찬을 가장 자주 듣는 곳</a><span>${most.map((r, i) => roomLink(ctx, r, i < most.length - 1 ? '과와' : '은는')).join(' ')} 100문장에 ${most[0].rate}번, ${roomLink(ctx, other, '은는')} ${other.rate}번입니다.</span></li>
<li><span class="shelf">${['iron-pot', 'plant', 'e-bike'].map(art).join('')}</span><a href="${ctx.base}thing/">AI가 칭찬한 물건 ${ctx.things.length}개</a><span>${thingLink(ctx, 'iron-pot')} ${ctx.count('iron-pot').praise}번, ${thingLink(ctx, 'plant')} ${ctx.count('plant').praise}번입니다.</span></li>
</ul>
<p><a class="go" href="#last">한 줄 쓰러 가기</a></p>`;
}

export function writePage(ctx, person, home) {
  const lines = person.first.map(ctx.line), ask = ctx.ask(person.ask);
  const pot = ctx.count(POT), beside = besideOf(lines.map((l) => ctx.thing(l.thing)), ctx.things);
  const picks = ctx.shown.map((p) => `<a href="${p.id === 'dad' && home ? ctx.base : `${ctx.base}to/${p.id}/`}" data-to="${p.id}"${p.id === person.id ? ' aria-current="true"' : ''}>${p.name}</a>`).join('');
  const pool = [...ctx.lines, ...ctx.fresh].filter((l) => l.to.includes(person.id));
  // 예순 줄이 이어지면 고르기 어렵다. 읽자마자 통하는 말부터, 물건이 안 겹치게 여섯 줄만 펴 두고 나머지는 접는다.
  const easy = pool.toSorted((a, b) => (b.top ?? 0) - (a.top ?? 0));
  const front = pool.length > 20 ? easy.filter((l, i) => easy.findIndex((x) => x.thing === l.thing) === i).slice(0, 6) : pool;
  const rest = pool.filter((l) => !front.includes(l));
  const fresh = ctx.fresh.filter((l) => l.week === ctx.week && suits(l, person));
  const names = lines.map((l) => ctx.thing(l.thing).name);
  const thanks = ctx.latest.words.고맙다, all = mostAsked(ctx);
  // 며칠 남았는지는 화면이 센다(app/today.js). 자바스크립트가 없으면 날짜만 보인다.
  const soon = comingDays(ctx).slice(0, 4);
  // 답장하러 왔을 때만 보이는 띠와 받은 줄(app/write.js 의 showGot). 답장은 사람마다 따로 있는 쪽으로만 가서 첫 화면에는 싣지 않는다.
  const note = home ? '' : `<div class="strip" id="replyNote" hidden><p><span id="replyWhom">답장을</span> 쓰는 중입니다. <span class="nb">세 줄은 이미 담겨 있습니다.</span></p><a href="#last">한 줄 쓰기</a></div>
<div class="strip" id="askNote" hidden><p>고른 질문을 <span class="nb">추천서 끝에 붙였습니다.</span></p><a href="#askBox">질문 보기</a></div>
`;
  const got = home ? '' : `<div class="got" id="got" hidden>
<div class="pad play" id="gotPad"><canvas id="gotInk" role="img" aria-label="받은 손글씨"></canvas></div>
<p class="text" id="gotText"></p>
<p id="gotFrom"></p>
<p class="slip" id="gotAsk" hidden></p>
</div>
`;
  const body = `${note}<div class="stage">
<header class="top">
<div class="bar">${brand(ctx.base, SAY)}<a class="season" id="season" href="${ctx.base}when/${soon[0].id}/" data-days="${esc(JSON.stringify(soon.map((d) => [d.date, brief(d.name), d.id])))}">${dayName(soon[0].date)} ${brief(soon[0].name)}</a></div>
<h1><span class="setup" data-counted="${pot.week}">AI가 ${weekWord(pot.when, pot.week, '에')} <span class="nb">${praisedOf(ctx.thing(POT))},</span><br><span id="beside">${praisedOf(beside)}</span> 칭찬했습니다.</span><span class="punch${punchSize(person)}" id="punch" aria-live="polite">${askOf(person)}</span></h1>
<p class="lead"><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a><span class="held">이 모은</span> 답 ${ctx.latest.answers}편에 <span id="said">${keep(sinceOf(person))}</span> <span class="lent">물건이 들은 말을 <span id="whom">${toOf(person)}</span> 옮겼습니다.</span></p>
<p class="start"><a class="go" href="#last">한 줄 쓰기</a><a class="nb" href="${ctx.sample}">${home ? '완성본 보기' : '완성된 추천서 보기'}</a>${home ? `<a class="nb" href="${ctx.base}who/">누가 떠오르세요?</a>` : ''}</p>
<nav class="who-pick" id="pick" aria-label="추천서를 받을 사람">${picks}</nav>
${home ? `<figure class="qr"><img src="${ctx.base}qr.svg" alt="naembido.vercel.app 을 휴대폰으로 여는 QR 코드" width="112" height="112" loading="lazy"><figcaption>손가락으로 쓰려면<br>휴대폰으로 여세요.</figcaption></figure>
` : ''}</header>
<main class="tower" id="tower"><span id="main"></span>
${lid(`<h2 id="name" class="${lidSize(titleOf(person)).trim()}">${titleOf(person)}</h2>`)}
${lines.map((line, i) => `<article class="pot ${['red first wait', 'blue', 'green'][i]}" data-line="${line.id}">${potInner({ line, thing: ctx.thing(line.thing), ai: ctx.ai(line.ai), base: ctx.base, live: ctx.live, flower: FLOWERS[i], swap: SEATS[i] })}</article>`).join('\n')}
<section class="bowl" id="last" aria-label="직접 쓰는 마지막 줄">
<div class="in">
<p class="now" id="now" role="status"><span>${NOW_FIRST}</span> <button type="button" hidden>다시 묻기</button></p>
${got}<p class="ask"><strong>이 줄은 직접 써 주세요.</strong><a href="${ctx.base}found/">답 ${ctx.latest.answers}편</a>에 ${keep(`「고맙다」는 ${thanks ? `${thanks}번${thanks < 10 ? '뿐이었습니다' : ' 나왔습니다'}.` : '한 번도 없었습니다.'}`)}</p>
<div class="pad line" id="pad">
<canvas id="ink" tabindex="0" role="img" aria-label="손가락이나 마우스로 쓰는 칸. 글자로 쓰려면 아래 「키보드로 쓰기」를 누르세요."></canvas>
<span class="hint" id="hint"><b id="how">여기에 손가락으로 써 주세요</b><span>떠오르지 않으면 <span class="nb" id="tip">「${hintOf(person)}」</span>부터 써 보세요.</span></span>
<textarea id="typed" maxlength="${LIMIT.text}" enterkeyhint="done" hidden aria-label="마지막 줄을 키보드로 쓰기" placeholder="${person.hint}"></textarea>
</div>
<p class="pause" id="pauseNote" hidden>방금 멈춘 것도 받는 분 화면에 그대로 나옵니다. 빼려면 「다시 쓰기」를 눌러 주세요.</p>
<div class="pad-ctl"><button type="button" id="undo" hidden>한 획 지우기</button><button type="button" id="again" hidden>다시 쓰기</button><button type="button" id="toggle">키보드로 쓰기</button></div>
<p class="pad-to" id="padTo">${toOf(person)} 할 말입니다.</p>
<noscript><p>손으로 쓰고 보내려면 자바스크립트를 켜 주세요.</p></noscript>
</div>
</section>
</main>
</div>
<section class="basin" aria-label="보내기">
<div class="basin-in">
<div>
<div class="asking" id="askBox" data-ask="${person.ask}"><p class="why">${all ? `<a href="${ctx.base}found/">${askedHead(all)}</a>` : 'AI는 물건을 권하면서 우리에게 되묻기도 합니다.'}</p>
<p class="label" id="askWhom">${askTitle(toOf(person))}</p>
<div id="askText">${askInner({ ask, thing: ctx.thing(ask.thing), ai: ctx.ai(ask.ai), live: ctx.live })}</div>
<div class="more"><button class="btn" type="button" id="askNext">다른 질문</button><button class="btn" type="button" id="askOff">안 물어보기</button></div></div>
<div class="field"><label for="when">언제, 어떤 일이었나요? <small>비워 두어도 됩니다</small></label><input id="when" type="text" maxlength="${LIMIT.when}" autocomplete="off" placeholder="예 : ${person.once}"></div>
<div class="pair">
<div class="field"><label for="from">쓰는 사람</label><input id="from" type="text" maxlength="${LIMIT.from}" autocomplete="off" placeholder="${signOf(person)}"></div>
<div class="field"><label for="call">받는 사람</label><input id="call" type="text" maxlength="${LIMIT.call}" autocomplete="off" placeholder="${person.name}"></div>
</div>
</div>
<div>
<button class="btn send" type="button" id="send">보내기</button>
<div class="more" id="manual" hidden><input class="wide" type="text" readonly aria-label="추천서 주소"></div>
<div class="sent" id="sent" hidden data-days="${esc(JSON.stringify(laterDays(ctx)))}"><p id="sentSaid" role="status"></p>
<p class="label" id="nextSaid">이어서 누구에게 쓸까요?</p><div class="more" id="next"></div>
<p class="label" id="laterSaid"></p><div class="more" id="later"></div>
<p class="note">달력에 넣어 두면 그날 아침 9시에 알려 드립니다. <span data-rest="">그때는 새로 들은 말로 쓸 수 있습니다.</span></p></div>
<div class="more">
<button class="btn" type="button" id="save">그림으로 저장</button>
<a class="btn" id="peek" href="${ctx.sample}" target="_blank">받는 화면 먼저 보기</a>
</div>
<p class="note">쓴 글과 이름은 우리에게 오지 않습니다.</p>
<p class="note"><a class="quiet" id="day" href="${ctx.base}when/birthday/#${person.id}">${birthOf(person)}을 달력에 넣기</a></p>
<div class="log" id="log" hidden><p>이 기기에서 보낸 추천서</p><ul></ul><button type="button" id="forget">목록 지우기</button></div>
</div>
</div>
</section>
<section class="store"><div>
${home
    ? homeStore(ctx, person)
    : `${freshStore(ctx, person, fresh)}
<h2>${toOf(person)} 건넬 수 있는 말 ${pool.length}줄</h2>
<p class="lead">마음에 드는 줄로 시작해 보세요.</p>
${wordsFor(ctx, front, person)}${rest.length ? `<details><summary class="btn"><span>말 ${rest.length}줄 더 보기</span><span>접기</span></summary>${wordsFor(ctx, rest, person)}</details>` : ''}`}
</div></section>`;
  const title = home ? `${BRAND} : ${SAY}` : `${titleOf(person)} 쓰기, AI가 물건에게 한 말 ${pool.length}줄 : ${BRAND}`;
  const description = home
    ? `${dayName(pot.week)} 주에 무쇠냄비는 AI ${pot.praised}곳에서 칭찬을 ${pot.praise}번 들었습니다. 아빠는요? GenRank.com이 모은 AI의 답에서 물건에게 한 말을 빌려 사람 추천서를 쓰고, 마지막 줄은 손으로 씁니다.`
    : `${names.join(', ')}에게 AI가 한 말을 빌려 ${titleOf(person)}를 씁니다. 말은 GenRank.com이 모은 AI의 답에서 왔고, 마지막 한 줄은 손글씨입니다.`;
  return shell(ctx, {
    path: home ? '' : `to/${person.id}/`, title, description, body, mode: 'write', script: 'write', data: home ? { to: person.id, home: '' } : { to: person.id },
    og: home ? 'home' : `to-${person.id}`,
    jsonld: home
      ? { '@context': 'https://schema.org', '@type': 'WebApplication', name: BRAND, url: ctx.siteUrl, description, applicationCategory: 'LifestyleApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' }, isBasedOn: genrank.home }
      : undefined,
  });
}
