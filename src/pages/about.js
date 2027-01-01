// 세어 본 결과(/found/), 만든 방법(/how/), 없는 페이지(404)
import { aiName, dayName, esc, fullDay, genrank, keep, linkName, num } from '../lib/html.js';
import { andOf, josa } from '../lib/josa.js';
import { bowls, piles, statePot } from './art.js';
import { aloneHead, aloneHero, aloneLine, aloneOf, alonePart, aloneTold } from './alone.js';
import { askedArt, askedHead, askedLine, askedPart, askingsPart, mostAsked, restLine } from './asked.js';
import { asks, counted, heroPot, share, sheet, shelf } from './parts.js';
import { BRAND, shell } from './shell.js';
import { weeklyPart } from './weekly.js';

const out = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const quote = (t) => `「${t}」`;
const mine = (ctx) => `<a class="nb" href="${ctx.base}how/">우리가 셌습니다</a>`;
const times = (n) => (n ? `${n}번` : '0번');
// 덜 급한 이야기는 한 줄로 접는다. 접어도 글은 첫 HTML 에 있다.
const fold = (title, html) => `<details class="fold"><summary><span>${title}</span></summary>${html}</details>`;

// 큰 제목은 기계가 셀 수 있는 것만 말한다. 주가 바뀌어도 틀린 말이 되지 않는다.
const oneLine = (w) => `AI의 추천 답 ${w.answers}편에 「가성비」는 ${w.words.가성비}번, ${w.folks.dad ? '「아빠」와 「아버지」' : '「아빠」'}는 ${w.folks.dad}번 나옵니다.`;
const bestLine = (b) => `AI에게 가장 좋은 것을 물은 답 ${b.answers}편에 「최고」는 ${b.최고}번, 「가성비」는 ${b.가성비}번 나옵니다.`;

// 가장 좋은 것을 물은 질문들. 「최고」보다 「가성비」가 많이 나온 주에만 맨 위에 올린다.
function bestOf(ctx, w) {
  const things = ctx.things.filter((t) => w.things[t.id] && /가장 좋은|제일 좋/.test(t.ask)).map((t) => ({ ...t, ...w.things[t.id] }));
  const sum = (count) => things.reduce((n, t) => n + count(t), 0);
  const b = { things, answers: sum((t) => Object.keys(t.by).length), 최고: sum((t) => t.최고), 가성비: sum((t) => t.가성비) };
  return b.가성비 > b.최고 ? b : null;
}

function bestPart(ctx, w, b) {
  const now = ctx.things.filter((t) => w.things[t.id]);
  const asked = now.filter((t) => t.ask.includes('가성비')), rest = now.filter((t) => !asked.includes(t));
  const n = b.things.length;
  return `<p class="lead">AI ${ctx.ais.length}곳에 가장 좋은 것을 물은 질문은 ${n}개, 답은 ${b.answers}편입니다.${b.things.every((t) => t.가성비 > t.최고) ? ` ${n}개 모두 「가성비」가 더 많이 나옵니다.` : ''}</p>
<p>${out(genrank.home, 'GenRank.com')}이 ${fullDay(w.week)} 주에 모은 답을 ${mine(ctx)}. 답 읽기 : ${b.things.map((t) => out(genrank.question(t.question), esc(t.name))).join(', ')}</p>
<p>${share(`${bestLine(b)} ${counted(ctx)}`, 'found/', '친구에게 보내기')}</p>
${fold('질문마다 따로 세면', `<ul class="facts">${b.things.map((t) => `<li><span>${esc(t.ask)}</span><b>${t.최고}번, ${t.가성비}번</b></li>`).join('')}</ul>
<p>앞이 「최고」, 뒤가 「가성비」입니다. 다른 질문까지 답 ${w.answers}편을 다 세면 「최고」는 ${w.words.최고}번, 「가성비」는 ${w.words.가성비}번입니다.</p>
<p>가성비를 물은 질문은 ${asked.length}개뿐인데, 나머지 ${rest.length}개 가운데 ${rest.filter((t) => w.things[t.id].가성비).length}개의 답에도 「가성비」가 나옵니다.</p>`)}`;
}

// 한 번도 안 불린 사람마다 빈 그릇 하나. 누르면 그 사람 추천서를 쓴다.
function bowlsPart(ctx, w) {
  const said = ctx.shown.filter((p) => p.words.length);
  const none = said.filter((p) => !p.said), some = said.filter((p) => p.said);
  const h2 = !w.folks.dad ? `답 ${w.answers}편을 다 세어도 「아빠」는 0번입니다`
    : none.length ? `답 ${w.answers}편에 한 번도 안 불린 사람이 ${none.length}명입니다` : `답 ${w.answers}편에 사람을 부른 말은 이만큼입니다`;
  return `<h2>${h2}</h2>
${none.length ? `<p>「가성비」가 ${w.words.가성비}번 나오는 동안 이 ${none.length}명은 한 번도 안 불렸습니다. 그릇을 누르면 그 사람 추천서를 씁니다.</p>
${bowls(ctx.base, none)}` : ''}${some.length ? `
<p>${some.map((p) => `${josa(andOf(p.words.map(quote)), '은는')} ${p.said}번`).join(', ')} 나옵니다.</p>` : ''}`;
}

// 많이 나온 말부터. 한 번도 안 나온 말은 한 줄에 모은다.
function wordTable(w) {
  const rows = [['최고', w.words.최고], ['부모님', w.words.부모님], ['사랑받다', Object.values(w.loved).reduce((a, b) => a + b, 0)], ['감사', w.words.감사], ['고맙다', w.words.고맙다], ['수고', w.words.수고]].sort((a, b) => b[1] - a[1]);
  const row = (names, n) => `<li><span>${names.map(quote).join(' ')}</span><b>${times(n)}</b></li>`;
  const zero = rows.filter(([, n]) => !n).map(([t]) => t);
  return `<ul class="facts">${rows.filter(([, n]) => n).map(([t, n]) => row([t], n)).join('')}${zero.length ? row(zero, 0) : ''}</ul>`;
}

// 부모님을 위해 물은 답. 문장은 그 주(data/parents.json)에 한 번 읽었고, 수는 그 주에 센 것을 쓴다.
function parentsPart(ctx, w) {
  const p = ctx.parents, dinner = ctx.thing('family-dinner');
  const then = ctx.weeks.find((x) => x.week === p.week).things[dinner.id], c = w.care;
  return `<h2>부모님을 위해 물어도 칭찬은 식당이 듣습니다</h2>
<p>「${dinner.ask}」의 답 ${Object.keys(then.by).length}편에 「부모님」은 ${then.부모님}번 나옵니다. 칭찬은 ${then.praise}문장인데, 부모님을 칭찬한 문장은 없습니다. ${dayName(p.week)} 주의 답입니다. ${out(genrank.question(dinner.question), linkName(p.week, ctx.live))}</p>
${fold('다른 답의 「부모님」은 무슨 말이었나', `<p>그 주의 다른 답에 나온 「부모님」 ${p.times - then.부모님}번은 선물, 입맛, 간병, 내의, 카페를 고르는 말이었습니다. 여기에도 부모님을 칭찬한 문장은 없었습니다. 「부모님」이 든 문장은 Claude가 모두 읽었습니다.</p>
${c ? `<p>그래서 부모님을 두고 한 질문도 봤습니다. ${out(genrank.question(ctx.care.question), quote(ctx.care.ask))}의 답 ${c.answers}편에 「부모님」은 ${c.부모님}번 나오고, 「아빠」 「엄마」 「아버지」 「어머니」는 ${c.dad + c.mom ? `${c.dad + c.mom}번 나옵니다` : '한 번도 안 나옵니다'}. 이 ${c.answers}편은 위의 ${w.answers}편과 따로 셌습니다.</p>` : ''}`)}`;
}

function thanksPart(ctx, w) {
  const [one] = w.thanks, n = w.words.감사;
  const name = one && ctx.thing(one.thing).name;
  const h2 = n === 1 ? `「감사」는 딱 한 번, ${josa(name, '을를')} 권한 답에 나옵니다` : n ? `「감사」는 ${n}번 나옵니다` : '「감사」도 한 번도 안 나옵니다';
  return `<h2>${h2}</h2>
<p>${n === 1 ? `${out(genrank.question(ctx.thing(one.thing).question), quote(ctx.thing(one.thing).ask))}에 ${josa(esc(aiName(ctx.ai(one.ai))), '이가')} 쓴 답입니다. ` : ''}「고맙다」는 ${w.words.고맙다 ? `${w.words.고맙다}번${w.words.고맙다 < 10 ? '뿐입니다' : ' 나옵니다'}` : '한 번도 없습니다'}. 그래서 추천서의 마지막 줄은 비워 두었습니다.</p>
<p><a class="go" href="${ctx.base}">그 줄 쓰러 가기</a></p>`;
}

// 빌린 말의 주인. 어느 AI 가 나은지 견주려는 것이 아니라 추천서의 말투가 어디서 왔는지 적는다.
function ownersPart(ctx, w) {
  const lent = ctx.ais.map((a) => ({ ...a, n: ctx.lines.filter((l) => l.ai === a.id).length, w: w.ais[a.id] })).sort((a, b) => b.n - a.n);
  const [first, ...rest] = lent.filter((a) => a.n), none = lent.filter((a) => !a.n);
  const rate = (a) => Math.round((100 * a.w.praise) / a.w.sentences);
  const byRate = lent.toSorted((a, b) => rate(b) - rate(a));
  const [but, but2] = lent.toSorted((a, b) => b.w.다만 - a.w.다만);
  return `<p>추천서에 빌린 말 ${ctx.lines.length}줄 가운데 ${first.n}줄은 ${esc(first.name)}의 답에서 왔습니다. ${rest.map((a) => `${esc(a.name)} ${a.n}줄`).join(', ')}입니다.${none.length ? ` ${josa(esc(andOf(none.map((a) => a.name))), '은는')} 빌릴 말이 없었습니다.` : ''}</p>
<p>말투도 다릅니다. 아래 막대는 AI마다 100문장에 칭찬이 몇 문장이었는지입니다.</p>
<ul class="facts bars">${byRate.map((a) => `<li><span>${esc(a.name)}</span><b>${rate(a)}문장</b><svg width="100%" height="10" aria-hidden="true"><rect width="${rate(a)}%" height="10"/></svg></li>`).join('')}</ul>
<p>「다만」이나 「단,」은 ${josa(esc(but.name), '과와')} ${josa(esc(but2.name), '이가')} 많이 씁니다(${but.w.다만}번, ${but2.w.다만}번).</p>
<p><small>이 주에 답한 모델 이름은 ${lent.map((a) => a.w.model).filter((m) => !/^(?:google|naver)-/.test(m)).sort().map(esc).join(', ')}입니다. 나머지는 답에 모델 이름이 따로 없습니다.</small></p>`;
}

// 답이 안 온 자리. 질문 수에 AI 수를 곱한 것보다 답이 적은 까닭을 적는다.
function missed(ctx, now) {
  const gone = now.flatMap((t) => ctx.ais.filter((a) => !(a.id in ctx.latest.things[t.id].by)).map((a) => `${esc(t.name)}에 대한 ${esc(aiName(a))}의 답`));
  return gone.length ? `<p>질문 ${now.length}개에 AI ${ctx.ais.length}곳이 모두 답하면 ${now.length * ctx.ais.length}편인데, ${gone.slice(0, 3).join(', ')}${gone.length > 3 ? `을 비롯해 모두 ${gone.length}편` : ''}이 없었습니다.</p>` : '';
}

export function foundPage(ctx) {
  const w = ctx.latest, best = bestOf(ctx, w);
  const now = ctx.things.filter((t) => w.things[t.id]), old = ctx.things.filter((t) => ctx.count(t.id).week !== w.week);
  const loved = Object.keys(w.loved), lovers = ctx.ais.filter((a) => w.ais[a.id].사랑받);
  // 맨 위에는 되물은 이야기를 둔다. 열에 하나 넘게 그냥 답한 주에는 「최고」와 「가성비」가 다시 맨 위로 온다. 두 물건이 똑같이 들은 칭찬이 하나도 없는 주에는 그 이야기를 되물은 이야기 바로 다음에 둔다.
  const one = aloneOf(ctx), a = mostAsked(ctx), bestTitle = 'AI에게 가장 좋은 것을 물어도 「최고」보다 「가성비」가 많습니다';
  const [bed, cafe] = ['mattress', 'seongbuk-cafe'].map((id) => a?.rows.find((r) => r.thing === id)?.text);
  const bestPiles = best && piles(ctx.base, [['「최고」', best.최고], ['「가성비」', best.가성비]]);
  const askedStory = a ? `<p class="lead">${bed && cafe ? `매트리스를 물어도 카페를 물어도, 답을 마치며 「${esc(cafe)}」처럼 되물었습니다. ` : ''}${restLine(a)} ${out(genrank.home, 'GenRank.com')}이 ${fullDay(w.week)} 주에 AI ${ctx.ais.length}곳에 똑같이 물은 답을 ${mine(ctx)}. 「예산을 알려 주세요」처럼 물음표가 없는 부탁은 뺐습니다.</p>
<p>${share(`${askedLine(a)} ${counted(ctx)}`, 'found/', '친구에게 보내기')}</p>

${askedPart(ctx, a)}` : '';
  const body = keep(sheet(ctx, {
    head: `<h1>${a ? askedHead(a) : one ? aloneHead : best ? `${bestTitle}.` : oneLine(w)}</h1>`,
    hero: a ? askedArt(ctx, a) : one ? aloneHero(ctx, one) : bestPiles
      || (w.folks.dad ? heroPot(ctx, ctx.line('Ix72')) : piles(ctx.base, [['「가성비」', w.words.가성비], ['「아빠」', 0]])),
    rest: `${a ? `${askedStory}${one ? `

<h2>${aloneHead.slice(0, -1)}</h2>
${aloneHero(ctx, one)}
${alonePart(ctx, one, fullDay(w.week))}` : ''}` : one ? `${alonePart(ctx, one, fullDay(w.week))}
<p>${share(`${aloneLine} ${aloneTold(one)} ${counted(ctx)}`, 'found/', '친구에게 보내기')}</p>
` : best ? bestPart(ctx, w, best) : `<p class="lead">${out(genrank.home, 'GenRank.com')}이 ${fullDay(w.week)} 주에 모은 답을 ${mine(ctx)}. <a class="nb" href="#asks">어떤 질문이었는지 보기</a></p>
<p>${share(`${oneLine(w)} ${counted(ctx)}`, 'found/', '친구에게 보내기')}</p>`}

${a ? '' : `${askingsPart(ctx, 'AI가 되물은 말을 사람에게 해 보세요')}

`}${bowlsPart(ctx, w)}

${parentsPart(ctx, w)}

${thanksPart(ctx, w)}

${(one || a) && best ? `<h2>${bestTitle}</h2>
${bestPiles}
${bestPart(ctx, w, best)}

` : ''}${weeklyPart(ctx)}

<h2 id="asks">질문 ${now.length}개의 답을 셌습니다</h2>
<p>AI ${ctx.ais.length}곳이 쓴 답 ${w.answers}편, ${num(w.sentences)}문장입니다. GenRank.com에는 질문이 훨씬 많고, 우리가 고른 것만 셌습니다.${old.length ? ` ${josa(andOf(old.map((t) => t.name)), '은는')} 이 주에 재지 않아 뺐습니다.` : ''}</p>
<div class="folds">${fold(`질문 ${now.length}개 보기`, asks(ctx, now))}
${fold('무엇을 어떻게 셌나', `<p>낱말은 표와 링크 제목까지 넣은 답 전체에서 셌고, 칭찬은 표와 링크만 있는 줄을 뺀 뒤 문장으로 나눠 셌습니다. <a href="${ctx.base}how/">세는 법 보기</a></p>${missed(ctx, now)}`)}
${fold('다른 말은 몇 번 나왔나', wordTable(w))}
${fold('상표를 부르며 한 칭찬은 어떻게 했나', `<p>칭찬 ${num(w.praise)}번 가운데 ${num(w.named)}번은 상표나 가게 이름을 부르며 한 말입니다. 그 말은 추천서에 쓰지 않았습니다.</p>`)}
${loved.length ? fold(`사랑받는다는 말을 들은 물건 ${loved.length}가지`, `${lovers.length === 1 ? `<p>모두 ${josa(esc(lovers[0].name), '이가')} 쓴 말입니다.</p>` : ''}${shelf(ctx, loved.map(ctx.thing))}`) : ''}
${fold('누구 말을 많이 빌렸나', ownersPart(ctx, w))}</div>`,
  }));
  return shell(ctx, {
    path: 'found/', title: `${a ? askedLine(a).slice(0, -1) : one ? aloneLine.slice(0, -1) : `「가성비」 ${w.words.가성비}번, 「아빠」 ${w.folks.dad}번. AI의 추천 답 ${w.answers}편을 세어 보니`} : ${BRAND}`, og: 'found', script: 'bowls', body,
    description: `${a ? `${restLine(a)} ` : one ? `${aloneTold(one)} ` : ''}${a?.stay ? `한 주 전에 되물은 말 ${a.pairs}개 가운데 ${a.asks}개는 글자까지 그대로이고, 칭찬은 ${a.praise}문장 가운데 ${a.kept}문장만 남았습니다. ` : !a && !one && best ? `${bestLine(best)} ` : ''}GenRank.com이 모은 추천 답 ${w.answers}편에서 「아빠」와 「고맙다」도 세어 봤습니다.`,
  });
}

export function howPage(ctx) {
  const p = ctx.praise, j = ctx.judged, r = j.read, w = ctx.latest;
  const right = Math.round((100 * p.hit) / (p.hit + p.over)), caught = Math.round((100 * p.hit) / (p.hit + p.miss));
  const same = ctx.seen.reduce((n, a) => n + a.same.length, 0), checked = same + ctx.seen.reduce((n, a) => n + a.gone.length, 0);
  const days = ctx.seen.map((a) => a.day).sort(), [from, to] = [days[0], days.at(-1)];
  const old = ctx.things.filter((t) => ctx.count(t.id).week !== ctx.week);
  const body = keep(sheet(ctx, {
    head: `<h1>만든 방법</h1>
<h2>말은 이렇게 빌립니다</h2>
<p>${out(genrank.home, 'GenRank.com')}은 매주 AI ${ctx.ais.length}곳에 같은 질문을 하고 답을 모읍니다. 우리는 그 가운데 물건을 추천해 달라는 질문 ${ctx.things.length}개의 답을 ${out(genrank.api, 'GenRank API')}로 읽었습니다. 거기서 사람에게 그대로 건네도 되는 말 ${ctx.lines.length}줄을 골랐습니다. Claude와 OpenAI의 Codex가 따로 읽고 고른 것을 모아, Claude가 다시 읽고 남긴 것입니다.</p>
<p>빌린 말은 한 글자도 고치지 않습니다. 줄머리 기호와 굵은 글씨 표시, 각주 번호만 뗍니다. 줄마다 어떤 물건에게 한 말인지, 어느 AI의 답인지, 어느 주에 잰 것인지 적습니다.</p>
<p>줄마다 붙은 GenRank.com 링크를 누르면 그 질문에 그 AI가 한 답으로 갑니다. 거기서 「답변 전문 보기」를 펼치면 빌린 말이 그대로 있습니다. 다만 GenRank.com의 질문 페이지는 이번 주에 받은 답만 보여 줍니다. 그래서 이번 주의 말에는 「원문」이라고 적고, 주가 지난 말에는 「질문」이라고 적습니다.</p>
<p>빌린 말은 원문과 맞춰 봅니다. 새로 들은 말과 물어볼 말까지 ${checked}줄을 맞춰 봤고 ${same}줄이 글자까지 같았습니다(맞춰 본 날은 ${from === to ? dayName(from) : `${dayName(from)}부터 ${dayName(to)}까지`}).</p>
<p>쓰는 화면을 열거나 「다른 말」을 누르면, 냄비에 담긴 말이 지금도 GenRank.com에 있는지 한 번 더 묻습니다. 답이 늦거나 오지 않으면 맨 아래 냄비 첫 줄에 까닭을 적고, 받아 둔 말을 그대로 보여 드립니다. 이때 서버로 가는 것은 물건 이름뿐입니다. 첫 화면과 「누가 떠오르세요?」의 칭찬 횟수는 그때 받은 답을 같은 점수표로 다시 센 것이고, 답이 안 오면 월요일에 센 수를 그대로 둡니다.</p>
<p>상표 이름이 들어간 말은 뺐습니다. 받는 분의 몸이나 건강을 건드리는 말, 어른께 싸다거나 나이 들었다는 뜻으로 들릴 말도 뺐습니다.</p>`,
    hero: heroPot(ctx, ctx.line('BufI'), 'blue'),
    rest: `<h2>칭찬은 이렇게 셉니다</h2>
<p>답에서 뽑은 문장을 AI가 읽고 칭찬인지 아닌지 판정했습니다. ${num(j.alone)}개는 Claude가 혼자, ${j.both}개는 Claude와 OpenAI의 Codex가 따로 읽었고, 둘의 판정이 갈린 ${j.split}개는 뺐습니다. 그 판정으로 점수표를 하나 만들었습니다. 매주 새 답은 그 점수표가 셉니다. 그래서 같은 답이면 언제 세어도 같은 수가 나옵니다.</p>
<p>따로 떼어 둔 ${p.tested}문장으로 시험했습니다. 점수표가 칭찬이라고 센 것 100개 가운데 ${right}개가 맞았고, 진짜 칭찬 100개 가운데 ${caught}개를 찾아냈습니다. 판정이 갈린 애매한 문장까지 넣으면 ${j.hard[0]}개와 ${j.hard[1]}개까지 내려갑니다.</p>
<p>첫 화면의 ${out(genrank.question(ctx.thing('iron-pot').question), '무쇠냄비')}는 따로 한 번 더 봤습니다. ${dayName(r.week)} 주의 답 ${r.sentences}문장에서 점수표는 ${r.table}번, Claude는 ${r.claude}번, Codex는 ${r.codex}번을 칭찬으로 셌습니다. 화면에는 점수표가 센 수를 적습니다.</p>
<p>낱말은 비슷한 말을 함께 셉니다. 「아빠」에는 아버지와 아버님, 「엄마」에는 어머니와 어머님, 「애인」에는 연인과 여자친구, 남자친구, 「손주」에는 손자와 손녀, 「수고」에는 애쓰다를 넣었습니다. 「담아내는」의 아내나 「바로 딸 수 있어」의 딸처럼 사람이 아닌 글자는 뺍니다.</p>
<p>방마다 센 수는 물건을 우리가 ${ctx.rooms.length}곳으로 나눈 뒤 더한 것입니다.</p>
<p>되물은 말은 「~나요?」 「~가요?」 「~까요?」 「~어요?」 「~세요?」로 끝나는 문장입니다. 기사 제목에 붙은 물음표는 뺐습니다. 지난주와 견줄 때는 글자가 하나라도 다르면 바뀐 것으로 셌습니다.</p>
<p>두 물건이 똑같은 말을 들었는지는 문장끼리 글자를 맞춰 봤습니다. 띄어쓰기와 문장부호만 다르면 같은 문장으로 봤고, 뜻만 비슷한 말은 다른 문장입니다. 문장을 통째로 견준 것이라 「무난한 선택」처럼 짧은 조각은 여러 물건이 함께 들었습니다.</p>
<p>우리가 센 수는 GenRank.com의 순위나 점수가 아닙니다.</p>

<h2>쓴 글은 우리에게 오지 않습니다</h2>
<p>이름, 마지막 줄, 손글씨, 언제였는지는 보내는 주소의 # 뒤에 담깁니다. 브라우저는 # 뒤를 서버로 보내지 않습니다. 그래서 우리는 볼 수도, 되찾아 드릴 수도 없습니다. 아빠 추천서인지 엄마 추천서인지는 주소 앞쪽(/r/dad/)에 있어 접속 기록에 남습니다.</p>
<p>생신은 화면에서 계산하고, 달력 파일도 화면에서 만듭니다. 아이폰과 아이패드, 카카오톡·네이버·인스타그램 같은 앱 안의 브라우저는 만들어 둔 파일을 받아야 달력이 열려서, 그때는 몇 월 며칠 파일인지가 접속 기록에 남습니다. 누구의 생신인지는 남지 않습니다. 「구글 캘린더에 넣기」를 누르면 「엄마 생신」 같은 제목과 날짜, 첫 줄, 추천서 쓰는 주소가 구글로 갑니다.</p>
<p>쓰던 글은 그 탭에 잠깐 적어 두고, 탭을 닫으면 지워집니다. 브라우저를 다시 켜서 이전 탭을 이어 열면 남아 있을 수 있습니다. 추천서를 열거나 「받는 화면 먼저 보기」를 누르면 추천서가 담긴 주소가 그 기기의 방문 기록에 남습니다. 여럿이 쓰는 기기라면 방문 기록에서 지워 주세요.</p>
<p>추천서를 보내면 누구에게 언제 썼는지만 이 기기에 적어 둡니다. 「아빠, 12월 27일」처럼 적고, 이름과 글은 안 적습니다. 보내기 아래의 「목록 지우기」를 누르면 지워집니다. 쿠키와 방문 기록 수집 도구는 쓰지 않습니다. 페이지를 열면 IP 주소, 연 주소, 시각, 브라우저 종류가 이 사이트를 올려 둔 회사 <span class="nb">Vercel(미국)의</span> 서버에 남습니다. 우리가 볼 수 있는 것은 길어야 하루 치입니다. 하나씩 적은 것은 <a href="${ctx.base}privacy/">개인정보 처리방침</a>에 있습니다.</p>
<p>주소를 가진 사람은 누구나 추천서를 열 수 있습니다. 모두가 보는 곳에는 올리지 말고 받을 분에게만 보내 주세요.</p>

<h2>월요일마다 다시 셉니다</h2>
<p>지금 보이는 숫자는 ${fullDay(ctx.week)} 주에 잰 것입니다.${old.length ? ` ${josa(old.map((t) => t.name).join(', '), '은는')} ${dayName(ctx.count(old[0].id).week)} 주의 수입니다.` : ''} 새 측정이 나오면 월요일에 다시 세어 고칩니다.${ctx.today < '2027-01-20' ? ' 공모전 심사를 하는 1월 12일부터 19일까지는 쉬고, 낸 화면을 그대로 둡니다.' : ''} 다시 셀 때 새 답에서 말도 골라 옵니다. 그런 말에는 「새로 들은 말」이라고 적습니다. 전에 쓴 추천서의 말은 그 주에 한 말이라 그대로 둡니다.</p>

<h2>못 하는 일</h2>
<ul class="plain">
<li>손글씨가 아주 길면 주소에 다 담지 못합니다. 그럴 때는 그림으로 저장해서 보내 주세요.</li>
<li>주소의 뒷부분이 잘리면 추천서를 열 수 없습니다.</li>
<li>칭찬 점수표는 비꼬는 말을 구별하지 못합니다.</li>
<li>받는 분이 읽었는지는 알려 드리지 못합니다. 누가 쓴 추천서가 열렸는지는 우리도 알 수 없습니다.</li>
</ul>

<h2>출처와 만든 도구</h2>
<p>모든 추천 답은 ${out(genrank.home, 'GenRank.com')}이 모은 것입니다. 빌린 말은 그 답을 쓴 AI 서비스의 약관도 따릅니다. GenRank.com 개발·영상 공모전 2027의 개발 트랙에 내려고 만든 사이트이며, GenRank.com이 추천하거나 보증하는 곳이 아닙니다. ChatGPT, Gemini, Claude, 네이버, Google의 이름은 그 말을 쓴 AI를 밝히려고 적었습니다. 이 회사들은 이 사이트를 만들거나 추천하거나 보증하지 않습니다.</p>
<p>글꼴은 ${out('https://github.com/hyper-type/hahmlet', 'Hahmlet')}, ${out('https://github.com/yangheeryu/Gowun-Batang', 'Gowun Batang')}, ${out('https://github.com/IBM/plex', 'IBM Plex Sans KR')}(셋 다 SIL OFL 1.1)에서 필요한 글자만 남겨 썼습니다. 냄비와 물건 ${ctx.things.length}개의 그림은 이 사이트에 쓰려고 새로 만들었습니다. 냄비는 Blender로 만든 입체 그림입니다. 기획, 코드, 그림, 글, 시연 영상에 Claude Code를 썼습니다. OpenAI Codex는 주제 후보 내기와 심사, 빌릴 말 고르기, 문장의 칭찬 판정, 검토에, Gemini는 주제 심사와 레퍼런스 찾기, 검토에 썼습니다.${ctx.repo ? ` 코드는 ${out(ctx.repo, 'GitHub')}에 있습니다. 틀린 곳이나 뺐으면 하는 말은 ${out(`${ctx.repo}/issues`, '문의 게시판')}에 적어 주세요. 누구나 볼 수 있는 곳이니 추천서 주소와 이름, 연락처는 적지 말아 주세요.` : ''}</p>
<p><small>${dayName(w.week)} 주에 읽은 답 ${w.answers}편, ${num(w.sentences)}문장. <span class="nb">만든 사람 : 미래ai개발자</span></small></p>`,
  }));
  return shell(ctx, {
    path: 'how/', title: `만든 방법 : ${BRAND}`, og: 'how', body,
    description: `빌린 말은 한 글자도 안 고칩니다. GenRank.com이 모은 AI의 답에서 칭찬을 어떻게 세는지, 쓴 글이 왜 서버로 오지 않는지 적었습니다.`,
  });
}

export function missingPage(ctx) {
  const body = sheet(ctx, {
    head: `${statePot.empty}<h1>이 냄비는 비어 있습니다.</h1><p class="lead">찾으시는 페이지가 없습니다. 주소를 다시 보시거나, 처음부터 추천서를 써 보세요.</p>
<p><a class="go" href="${ctx.base}">추천서 쓰러 가기</a></p>`,
  });
  return shell(ctx, { path: '404.html', title: `없는 페이지입니다 : ${BRAND}`, description: '찾으시는 페이지가 없습니다. 처음부터 추천서를 써 보세요.', og: 'home', body, index: false });
}
