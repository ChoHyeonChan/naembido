// 언제 건넬까. 음력 생신을 양력으로 옮기고, 가까운 날을 달력에 넣는다.
import { googleCalendarUrl } from '../lib/ics.js';
import { dayName, esc, fullDay, keepDay, weekday } from '../lib/html.js';
import { andOf } from '../lib/josa.js';
import { comingLunar, comingSolar, iso } from '../lib/lunar.js';
import { birthdayOf, giveOf, startNote, titleOf } from '../lib/people.js';
import { heroPot, sheet, trio } from './parts.js';
import { BRAND, shell } from './shell.js';

// 그 날 다음에 오는 첫 평일. 새해 첫 출근날은 해마다 요일에 따라 바뀐다.
export function comingWorkday(month, day, today) {
  for (let y = Number(today.slice(0, 4)); ; y++) {
    let d = day + 1;
    while ([0, 6].includes(new Date(Date.UTC(y, month - 1, d)).getUTCDay())) d++;
    const date = iso(Date.UTC(y, month - 1, d));
    if (date >= today) return date;
  }
}

// 그 날의 다음 날짜들 : [{ name, date, call }]. 새해처럼 양력과 음력이 둘 다 있으면 둘이고, 가까운 날이 앞이다.
export function nextDates(ctx, day) {
  const out = [];
  if (day.workday) out.push({ name: day.name, date: comingWorkday(...day.workday, ctx.today), call: day.call });
  if (day.solar) out.push({ name: day.solarName ?? day.name, date: comingSolar(...day.solar, ctx.today, 1)[0].date, call: day.solarCall ?? day.call });
  if (day.lunar) out.push({ name: day.lunarName, date: comingLunar(ctx.months, ...day.lunar, ctx.today, 1)[0].date, call: day.call, pot: day.lunarPot });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// 달력에 적어 두는 말 : 그 사람의 추천서가 어떻게 시작하는지와 이어 쓸 주소.
const noteFor = (ctx, p) => {
  const l = ctx.line(p.first[0]);
  return startNote(p, l, ctx.thing(l.thing), ctx.ai(l.ai));
};
export function noteOf(ctx, day) {
  const p = ctx.person(day.people[0]);
  return { note: noteFor(ctx, p), url: `${ctx.siteUrl}to/${p.id}/` };
}
// 해가 다르면 해까지 적는다.
const dayIn = (year, date) => (date.startsWith(year) ? dayName(date) : fullDay(date));

// 생신 쪽 맨 위 냄비에 붙는 말
const BIRTH_POT = '7C2b';
// 그날 쪽 맨 위 냄비에 올라 있는 물건
const pictureOf = (ctx, pot) => `<img src="${ctx.base}art/${ctx.line(pot).thing}.svg" alt="" width="56" height="56" loading="lazy">`;
// 날짜가 정해진 날들. 가까운 날부터 적고, 지나간 날은 화면이 감춘다(app/today.js).
export const comingDays = (ctx) => ctx.days.filter((d) => d.kind === 'fixed').flatMap((d) => nextDates(ctx, d).map((x) => ({ ...x, id: d.id, pot: x.pot ?? d.pot }))).sort((a, b) => (a.date < b.date ? -1 : 1));
// show : 처음에 몇 날까지 보일지. 나머지는 지나간 날이 빠지면 그 자리에 나온다.
export const dayRows = (ctx, days, show = days.length) => days.map((d, i) => `<li data-day="${d.date}"${i < show ? '' : ' hidden'}>${pictureOf(ctx, d.pot)}<a href="${ctx.base}when/${d.id}/"><b>${dayIn(days[0].date.slice(0, 4), d.date)} ${d.name}</b></a><p>${weekday(d.date)}입니다. ${d.call}</p></li>`).join('');
export const birthRow = (ctx) => `<li>${pictureOf(ctx, BIRTH_POT)}<a href="${ctx.base}when/birthday/"><b>생신과 생일</b></a><p>음력 생신이 양력으로 며칠인지 찾아 드립니다.</p></li>`;

const calendarLinks = (ctx, day, { name, date }) => `<a class="btn main" href="${ctx.base}cal/day-${date}.ics">휴대폰 달력에 넣기</a><a class="btn" target="_blank" rel="noopener" href="${esc(googleCalendarUrl({ title: `${name}, 추천서 쓰는 날`, ...noteOf(ctx, day), date }))}">구글 캘린더에 넣기</a>`;

// 그날 건넬 사람들
const whoLine = (ctx, people) => `<nav class="who-line" aria-label="추천서를 받을 사람">${people.map((p) => `<a href="${ctx.base}to/${p.id}/">${titleOf(p)} 쓰기</a>`).join('')}</nav>`;

export function dayList(ctx) {
  const dated = comingDays(ctx), free = ctx.days.filter((d) => d.kind === 'any');
  const body = sheet(ctx, {
    head: `<h1>언제 건네면 좋을까요?</h1>
<p class="lead">추천서는 아무 날에나 써도 됩니다. 날을 잡아 두고 싶으면 아래에서 고르세요. 가까운 날부터 적었습니다.</p>
<p><a class="go" href="${ctx.base}when/birthday/">음력 생신이 며칠인지 보기</a></p>`,
    hero: heroPot(ctx, ctx.line('TfNz'), 'steel'),
    rest: `<ul class="days">${dayRows(ctx, dated)}
${free.map((d) => `<li>${pictureOf(ctx, d.pot)}<a href="${ctx.base}when/${d.id}/"><b>${d.name}</b></a><p>${d.call}</p></li>`).join('')}</ul>`,
  });
  return shell(ctx, {
    path: 'when/', title: `언제 건넬까, 생신과 설날과 어버이날 : ${BRAND}`, og: 'when', body,
    description: `${dated.slice(0, 3).map((d) => `${d.name} ${dayName(d.date)}`).join(', ')}. 음력 생신을 양력으로 옮겨 달력에 넣을 수 있습니다. 그날 쓸 추천서의 첫 세 줄은 GenRank.com이 모은 AI의 답에서 빌립니다.`,
  });
}

export function dayPage(ctx, day) {
  const dates = day.kind === 'fixed' ? nextDates(ctx, day) : [];
  const [main, later] = dates;
  const people = day.people.map(ctx.person), two = people.slice(0, 2);
  const h1 = later ? `${main.name}은 ${fullDay(main.date)}, ${later.name}은 ${dayIn(main.date.slice(0, 4), later.date)}입니다.`
    : main ? `${main.name}은 ${fullDay(main.date)} ${weekday(main.date)}입니다.` : `${day.name}에 건넬 추천서를 씁니다.`;
  const body = sheet(ctx, {
    head: keepDay(`<h1>${h1.replace('일, ', '일,<br>')}</h1>
<p class="lead">${main?.call ?? day.call}${later ? ` ${later.date.slice(0, 4) === main.date.slice(0, 4) ? '' : '다음 '}${later.name}은 ${dayIn(main.date.slice(0, 4), later.date)} ${weekday(later.date)}입니다.` : ''}</p>
${day.tip ? `<p>${day.tip}</p>\n` : ''}${whoLine(ctx, people)}
${dates.length ? `<div class="box">${dates.map((d) => `<div class="cal"><p><b>${d.name}, ${dayIn(main.date.slice(0, 4), d.date)}</b></p>${calendarLinks(ctx, day, d)}</div>`).join('')}</div>` : ''}`),
    hero: heroPot(ctx, ctx.line(day.pot)),
    rest: `<h2>추천서는 이렇게 시작합니다</h2>
${people.map((p) => trio(ctx, p)).join('')}`,
  });
  return shell(ctx, {
    path: `when/${day.id}/`, title: `${day.name} 추천서, ${andOf(two.map((p) => p.name))}${giveOf(two.at(-1))} 건넬 말 : ${BRAND}`, og: `when-${day.id}`, body,
    description: `${main ? `${h1} ` : ''}${main?.call ?? day.call} 첫 세 줄은 GenRank.com이 모은 AI의 답에서 빌리고, 마지막 한 줄은 손으로 씁니다.`,
  });
}

export function birthdayPage(ctx) {
  const year = Number(ctx.today.slice(0, 4)) + (ctx.today.slice(5) > '12-01' ? 1 : 0);
  const table = ctx.months.filter((m) => m.y === year);
  const options = (n, unit) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${i + 1}${unit}</option>`).join('');
  const body = sheet(ctx, {
    head: `<h1>음력 생신, 양력으로 며칠일까요?</h1>
<p class="lead">음력 생신은 해마다 양력 날짜가 바뀝니다. 월과 일을 고르면 앞으로 세 해의 날짜가 나오고, 그대로 달력에 넣을 수 있습니다. 계산은 이 화면 안에서 합니다.</p>
<div class="box" id="birthday">
<div class="field"><label for="who">누구에게 건네나요?</label><select id="who">${ctx.shown.map((p) => `<option value="${p.id}"${p.id === 'mom' ? ' selected' : ''}>${p.name}</option>`).join('')}</select></div>
<div class="three">
<div class="field"><label for="kind">음력·양력</label><select id="kind"><option value="lunar">음력</option><option value="solar">양력</option></select></div>
<div class="field"><label for="month">월</label><select id="month">${options(12, '월')}</select></div>
<div class="field"><label for="date">일</label><select id="date">${options(30, '일')}</select></div>
</div>
<div id="answer" aria-live="polite"><p class="lead">월과 일을 골라 주세요.</p></div>
<noscript><p>날짜를 계산하려면 자바스크립트를 켜 주세요. 음력 달이 시작하는 날은 아래 표에 있습니다.</p></noscript>
</div>`,
    hero: heroPot(ctx, ctx.line(BIRTH_POT), 'green'),
    rest: `<h2>생신에는 이렇게 시작합니다</h2>
${['mom', 'dad'].map((id) => trio(ctx, ctx.person(id))).join('')}
<h2>${year}년 음력 달이 시작하는 날</h2>
<ul class="facts">${table.map((m) => `<li><span>음력 ${m.leap ? '윤' : ''}${m.m}월 1일 <small>(${m.days}일까지)</small></span><b>${dayIn(String(year), m.start)} ${weekday(m.start)}</b></li>`).join('')}</ul>
<p><small>한국 음력(태음태양력) 기준입니다. 음력 30일 생신은 그 달이 29일까지인 해에 하루 당겨 알려 드리고, 윤달은 건너뜁니다. 양력 2월 29일 생신은 평년에 2월 28일로 알려 드립니다.</small></p>
<script type="application/json" id="months">${JSON.stringify(ctx.months.filter((m) => !m.leap).map((m) => [m.m, m.start, m.days]))}</script>
<script type="application/json" id="people">${JSON.stringify(Object.fromEntries(ctx.shown.map((p) => [p.id, [birthdayOf(p), titleOf(p), noteFor(ctx, p)]])))}</script>`,
  });
  return shell(ctx, {
    path: 'when/birthday/', title: `음력 생신 양력 변환, ${year}년부터 세 해 : ${BRAND}`, og: 'when-birthday', script: 'birthday', body,
    description: `음력 생신이 양력으로 며칠인지 앞으로 세 해치를 알려 줍니다. 휴대폰 달력에 바로 넣을 수 있고, 그날 쓸 ${titleOf(ctx.person('mom'))}의 첫 세 줄도 있습니다.`,
  });
}
