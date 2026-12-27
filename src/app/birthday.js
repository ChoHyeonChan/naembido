// 음력·양력 생신의 다음 세 날짜를 찾고 달력에 넣는다.
import { calendarFile, googleCalendarUrl } from '../lib/ics.js';
import { dayName, weekday } from '../lib/html.js';
import { comingLunar, comingSolar, daysUntil } from '../lib/lunar.js';
import { $, base } from './env.js';

const months = JSON.parse($('#months').textContent).map(([m, start, days]) => ({ m, start, days, leap: false }));
const people = JSON.parse($('#people').textContent);
const now = new Date();
const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
// 누구의 생신인지는 # 뒤로 받는다. 서버 기록에 남지 않는다.
if (Object.hasOwn(people, location.hash.slice(1))) $('#who').value = location.hash.slice(1);
const two = (n) => String(n).padStart(2, '0');
// 아이폰과 메신저 안의 브라우저는 서버에 있는 파일을 받아야 달력이 열린다. 그 파일에는 누구의 생신인지 적혀 있지 않다.
const shared = /iP(?:hone|ad|od)|KAKAOTALK|NAVER|Instagram|FBA[NV]|Line\//i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};

let made;
// 이름과 첫 줄이 적힌 달력 파일을 이 화면에서 만든다. 앞으로 다섯 해 날짜가 들어간다.
function ownFile(entry) {
  URL.revokeObjectURL(made);
  made = URL.createObjectURL(new Blob([calendarFile(entry)], { type: 'text/calendar' }));
  return { href: made, download: `${entry.title}.ics` };
}

function answer() {
  const kind = $('#kind').value, m = Number($('#month').value), d = Number($('#date').value);
  const last = $('#date').options.length;
  const want = kind === 'lunar' ? 30 : [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  // 달마다 있는 날까지만 고르게 한다.
  if (last > want) while ($('#date').options.length > want) $('#date').remove($('#date').options.length - 1);
  for (let i = last + 1; i <= want; i++) $('#date').append(new Option(`${i}일`, i));
  const day = Math.min(d, want);
  $('#date').value = day;
  const dates = kind === 'lunar' ? comingLunar(months, m, day, today, 5) : comingSolar(m, day, today, 5);
  if (!dates.length) return;
  const [first, ...rest] = dates;
  const left = daysUntil(first.date, today);
  const list = make('ul', { className: 'facts' });
  for (const x of rest.slice(0, 2)) list.append(make('li', {}, make('span', { textContent: `${x.date.slice(0, 4)}년${x.moved ? ', 하루 당김' : ''}` }), make('b', { textContent: `${dayName(x.date)} ${weekday(x.date)}` })));
  const who = $('#who').value, [title, letterName, note] = people[who];
  const url = new URL(`${base}to/${who}/`, location.origin).href;
  const id = `${kind}-${two(m)}-${two(day)}`;
  const file = shared ? { href: `${base}cal/${id}.ics` } : ownFile({ id: `${who}-${id}`, title, note, url, dates: dates.map((x) => x.date), stamp: today });
  $('#answer').replaceChildren(
    make('p', { className: 'found', textContent: `${first.date.slice(0, 4)}년 ${dayName(first.date)} ${weekday(first.date)}` }),
    make('p', { textContent: `${left === 0 ? '오늘입니다.' : `${left}일 남았습니다.`}${first.moved ? ` 그해 그 달은 ${kind === 'lunar' ? 29 : 28}일까지라 하루 당겼습니다.` : ''}` }),
    list,
    make('p', { className: 'memo' }, '달력에 적힐 글', make('b', { textContent: title }), note),
    make('a', { className: 'btn main', ...file, textContent: '휴대폰 달력에 넣기' }),
    make('a', { className: 'btn', target: '_blank', rel: 'noopener', href: googleCalendarUrl({ title, note, url, date: first.date }), textContent: '구글 캘린더에 넣기' }),
    make('a', { className: 'btn', href: url, textContent: `${letterName} 쓰러 가기` }),
    make('p', { className: 'note', textContent: `휴대폰 달력에는 앞으로 다섯 해 날짜가 한 번에 들어갑니다. 그날 아침 9시에 알려 줍니다.${shared ? ` 이 휴대폰에서는 달력 파일을 서버에서 받아서, 고른 월과 일이 접속 기록에 남습니다. 누구의 생신인지는 남지 않고, 달력에도 「생일 추천서 쓰는 날」이라고만 적힙니다. 「${title}」이라고 적으려면 구글 캘린더에 넣어 주세요.` : ''}` }),
  );
}
for (const id of ['who', 'kind', 'month', 'date']) $(`#${id}`).addEventListener('change', answer);
answer();
