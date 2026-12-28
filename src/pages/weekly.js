// 주마다 달라지는 칭찬. 세어 보니(/found/)에는 절 하나로, 물건 쪽(/thing/…/)에는 한 줄로 적는다.
// 답이 제대로 모인 주(ctx.full)끼리, 두 번 다 같은 AI들이 답한 물건만 견준다. 답이 덜 와서 줄어든 수를 달라진 답이라고 하지 않는다.
import { dayName, esc, genrank } from '../lib/html.js';
import { andOf, josa } from '../lib/josa.js';
import { ms } from '../lib/lunar.js';

const LEAST = 10, MUCH = 3, WEEK = 7 * 86_400_000;
const weeksFrom = (a, b) => (ms(b) - ms(a)) / WEEK;
const sameAis = (a, b) => Object.keys(a.by).sort().join() === Object.keys(b.by).sort().join();

// 가까운 두 주에 견줄 수 있는 물건. 열 가지가 안 되면 아무것도 견주지 않는다.
function pairs({ things, before, latest }) {
  const both = things.filter(({ id }) => before?.things[id] && latest.things[id] && sameAis(before.things[id], latest.things[id]));
  return both.length < LEAST ? [] : both.map((t) => ({ ...t, was: before.things[t.id].praise, now: latest.things[t.id].praise }));
}

// 화살표는 글꼴 조각에 없어서 그림으로 그리고, 글자로는 「50번에서 47번」이라고 적는다.
const pots = (ctx, title, things, color) => (things.length ? `<h3>${title}</h3>
<ul class="moved ${color}">${things.map((t) => `<li><a href="${ctx.base}thing/${t.id}/"><img src="${ctx.base}art/${t.id}.svg" alt="" loading="lazy" width="96" height="96"><span><b>${t.was}번<i>에서</i> ${t.now}번</b></span>${esc(t.name)}</a><a class="raw" href="${genrank.question(t.question)}" target="_blank" rel="noopener" aria-label="${esc(t.name)}, GenRank.com 질문">질문</a></li>`).join('')}</ul>
` : '');

// 지금까지 한 번도 안 나온 말. 답이 덜 온 주에라도 나왔으면 적지 않고, 쉬어서 빠진 주가 있으면 「몇 주째」라고 하지 않는다.
const unbroken = (ctx) => weeksFrom(ctx.full[0].week, ctx.latest.week) === ctx.full.length - 1;
// 그 말이 몇 주째 없는지. 한 주뿐이거나, 사이에 빠진 주가 있거나, 한 번이라도 나왔으면 0 이다.
export const quietWeeks = (ctx, times) => (ctx.full.length > 1 && unbroken(ctx) && !ctx.weeks.some(times) ? ctx.full.length : 0);

function never(ctx) {
  const words = [['「아빠」', (w) => w.folks.dad], ['「고맙다」', (w) => w.words.고맙다]].filter(([, times]) => !ctx.weeks.some(times)).map(([word]) => word);
  const n = ctx.full.length;
  return words.length ? `<p class="big">그사이 ${josa(andOf(words), '은는')} 그대로입니다. ${unbroken(ctx) ? `${n}주째` : `세어 본 ${n}주 모두`} 0번입니다.</p>
` : '';
}

export function weeklyPart(ctx) {
  const { before, latest } = ctx, all = pairs(ctx);
  const moved = all.filter((t) => t.now !== t.was).sort((a, b) => (b.now - b.was) - (a.now - a.was));
  // 한두 번 차이는 「많이」라고 하지 않는다. 그보다 크게 달라진 물건이 없는 주에는 절을 비운다.
  const up = moved.filter((t) => t.now - t.was >= MUCH).slice(0, 3), down = moved.filter((t) => t.was - t.now >= MUCH).slice(-3).reverse();
  if (!up.length && !down.length) return '';
  const gap = weeksFrom(before.week, latest.week);
  return `<h2>같은 질문인데 ${gap === 1 ? '한 ' : gap}주 만에 칭찬이 달라졌습니다</h2>
<p>GenRank.com은 ${dayName(latest.week)} 주에도 AI ${ctx.ais.length}곳에 똑같이 물었습니다. 물건 ${all.length}가지 ${moved.length < all.length ? `가운데 ${moved.length}가지는` : '모두'} 칭찬 수가 ${dayName(before.week)} 주와 달랐습니다.</p>
${pots(ctx, '많이 늘어난 물건', up, 'gold')}${pots(ctx, '많이 줄어든 물건', down, 'steel')}<p>AI가 다르게 답한 것이지, 물건이 좋아지거나 나빠졌다는 뜻은 아닙니다. 두 주에 같은 AI들이 답한 물건만 견줬습니다.</p>
${never(ctx)}
`;
}

// 가까운 두 주 사이에 칭찬이 가장 많이 달라진 물건 하나. 첫 화면에 한 줄로 적는다.
export function mostMoved(ctx) {
  const [t] = pairs(ctx).sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was));
  if (!t || Math.abs(t.now - t.was) < MUCH) return '';
  const gap = weeksFrom(ctx.before.week, ctx.latest.week);
  return `같은 질문인데 ${josa(esc(t.name), '이가')} 들은 칭찬은 ${gap === 1 ? '한 ' : gap}주 만에 ${t.was}번에서 ${t.now}번으로 ${t.now > t.was ? '늘' : '줄'}었습니다.`;
}

// 물건 하나가 주마다 들은 칭찬. 길어지면 가까운 네 주만 적는다. 수가 내내 같으면 답이 달랐다고 하지 않고 수만 적는다.
export function eachWeek(ctx, id) {
  const all = ctx.full.filter((w) => w.things[id]).map((w) => ({ week: w.week, ...w.things[id] }));
  const same = all.filter((c) => sameAis(c, all.at(-1))).slice(-4);
  if (same.length < 2 || !pairs(ctx).length) return '';
  const differ = same.some((c) => c.praise !== same[0].praise);
  return `<p>주마다 들은 칭찬은 ${same.map((c) => `<span class="nb">${dayName(c.week)} 주에 ${c.praise}번</span>`).join(', ')}입니다.${differ ? ' 같은 질문에도 AI의 답은 주마다 다릅니다. 물건이 좋아지거나 나빠졌다는 뜻은 아닙니다.' : ''}</p>`;
}
