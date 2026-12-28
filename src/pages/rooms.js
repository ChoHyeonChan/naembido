// 방마다 들은 칭찬. /room/ 과 /room/…/ . 어느 물건을 어느 방에 둘지는 우리가 정했다.
import { dayName, esc, genrank, num, weekWord } from '../lib/html.js';
import { andOf, hasFinal, josa } from '../lib/josa.js';
import { asks, counted, heroPot, share, sheet, shelf, trio } from './parts.js';
import { BRAND, shell } from './shell.js';

const thingsOf = (ctx, room) => room.things.map(ctx.thing);
const names = (ctx, room, n = 3) => thingsOf(ctx, room).slice(0, n).map((t) => t.name).join(', ');

// 이번에 안 잰 물건은 비율에서 빼고, 뺐다고 적는다.
const older = (ctx, things) => things.map((t) => [t, ctx.count(t.id).week]).filter(([, week]) => week !== ctx.week)
  .map(([t, week]) => ` ${josa(t.name, '은는')} 이번에 재지 않아 이 비율에서 뺐습니다(${dayName(week)} 주의 답만 있습니다).`).join('');

export function ends(rooms) {
  const ranked = [...rooms].sort((a, b) => b.rate - a.rate);
  const same = (r) => ranked.filter((x) => x.rate === r.rate);
  return { ranked, most: same(ranked[0]), least: same(ranked.at(-1)) };
}

// 「우리 집에서」라고 말할 때는 집 안만 견준다. 동네와 바깥은 집이 아니다.
export const inside = (ctx) => ctx.rooms.filter((r) => !r.out);

export function roomList(ctx) {
  const { ranked, most: top } = ends(ctx.rooms);
  const { most, least } = ends(inside(ctx));
  const high = andOf(most.map((r) => r.name)), low = andOf(least.map((r) => r.name));
  const was = `${high}${hasFinal(high) ? '이었습니다' : '였습니다'}`;
  const lead = `${josa(names(ctx, most[0], 4), '을를')} 추천한 답은 100문장에 ${most[0].rate}문장이 칭찬이었습니다. ${josa(low, '은는')} ${least[0].rate}문장으로 가장 드물었습니다.${top[0].rate > most[0].rate ? ` 집 밖까지 넣으면 ${josa(andOf(top.map((r) => r.name)), '이가')} ${top[0].rate}문장으로 가장 잦습니다.` : ''}`;
  const body = `${sheet(ctx, {
    head: `<h1>우리 집에서 칭찬을 가장 자주 <span class="nb">듣는 곳은</span> ${high}입니다.</h1>
<p class="lead">${lead}</p>
<p><small><a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 ${dayName(ctx.week)} 주에 모은 AI의 답에서 우리가 셌습니다.${older(ctx, ranked.flatMap((r) => thingsOf(ctx, r)))} 어느 물건을 어디에 둘지도 우리가 정했습니다. 좋은 물건이 많다는 뜻은 아닙니다.</small></p>
<p>${share(`우리 집에서 AI에게 칭찬을 가장 자주 듣는 곳은 ${most.some((r) => r.id === 'kitchen') ? '' : '부엌이 아니라 '}${was}. ${counted(ctx)}`, 'room/', '이 사실 보내기')}</p>`,
  })}
<section class="store"><div>${ranked.map((r) => `<h2 class="room"><a href="${ctx.base}room/${r.id}/">${r.name}</a> <small>100문장에 ${r.rate}번</small></h2>
${shelf(ctx, thingsOf(ctx, r))}`).join('')}</div></section>`;
  return shell(ctx, {
    path: 'room/', title: `우리 집에서 AI에게 칭찬을 가장 자주 듣는 곳 : ${BRAND}`, og: 'room', script: 'share', body,
    description: `${lead} GenRank.com이 모은 AI의 답에서 방마다 세어 봤습니다.`,
  });
}

export function roomPage(ctx, room) {
  const things = thingsOf(ctx, room);
  const { most } = ends(ctx.rooms);
  const lines = ctx.lines.filter((l) => room.things.includes(l.thing));
  // 이 방 물건의 말로 시작하는 사람이 있으면 같이 보여 준다.
  const who = ctx.shown.filter((p) => room.things.includes(ctx.line(p.first[0]).thing)).slice(0, 2);
  const best = who.length ? ctx.line(who[0].first[0]) : lines.toSorted((a, b) => a.text.length - b.text.length).find((l) => l.text.length > 9);
  const areas = [...new Set(things.map((t) => t.category))];
  const body = `${sheet(ctx, {
    head: `<h1>${josa(room.name, '은는')} 100문장에 ${room.rate}번 칭찬을 들었습니다.</h1>
<p class="lead">${names(ctx, room, 9)}. ${room.counted < things.length ? `이 가운데 ${weekWord(ctx.now, ctx.week, '에')} 잰 ${room.counted}가지` : `이 ${things.length}가지`}를 추천한 답 ${num(room.sentences)}문장 가운데 ${num(room.praise)}문장이 칭찬이었습니다. ${most.some((r) => r.id === room.id) ? `우리가 나눈 ${ctx.rooms.length}곳 가운데 가장 잦습니다.` : `가장 자주 들은 곳은 100문장에 ${most[0].rate}번인 <a href="${ctx.base}room/${most[0].id}/">${most[0].name}</a>입니다.`}</p>
<p><small>${dayName(ctx.week)} 주 측정이고 우리가 센 수입니다.${older(ctx, things)} 어느 물건을 어디에 둘지도 우리가 정했습니다.</small></p>`,
    hero: heroPot(ctx, best, 'steel'),
    rest: who.length ? `<h2>이곳의 말로 시작하는 추천서</h2>${who.map((p) => trio(ctx, p)).join('')}` : '',
  })}
<section class="store"><div>${shelf(ctx, things)}
<h2>${room.name}에서 센 질문 ${things.length}개</h2>
<p class="lead">질문을 누르면 GenRank.com의 <span class="nb">「AI별 답변」이</span> 열립니다. 같은 분야의 다른 질문도 볼 수 있습니다 : ${areas.map((a) => `<a href="${genrank.category(a)}" target="_blank" rel="noopener">${esc(ctx.areas[a])}</a>`).join(', ')}</p>
${asks(ctx, things)}
<p><a class="go" href="${ctx.base}room/">다른 곳 보기</a></p></div></section>`;
  return shell(ctx, {
    path: `room/${room.id}/`, title: `${josa(room.name, '이가')} AI에게 들은 칭찬, 100문장에 ${room.rate}번 : ${BRAND}`, og: `room-${room.id}`, body,
    description: `${names(ctx, room, 5)}. GenRank.com이 모은 AI의 답에서 ${room.name} 물건 ${things.length}가지가 들은 칭찬을 세어 봤습니다. 100문장에 ${room.rate}문장이 칭찬이었습니다.`,
  });
}
