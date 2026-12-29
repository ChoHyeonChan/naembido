// 모든 쪽에서 돈다. 지어 둔 화면에 적힌 날짜 말을 오늘에 맞추고, 아래쪽 그림을 마저 받는다.
import { dayName, weekday } from '../lib/html.js';
import { nextCount, resting } from '../lib/rest.js';
import { since } from '../lib/week.js';

const DAY = 86_400_000;

// 「이번 주」와 「원문」이라고 적힌 자리 : 그 주가 지났으면 날짜와 「질문」으로 바꾼다.
for (const el of document.querySelectorAll('[data-week]')) {
  if (since(el.dataset.week) >= 7) el.textContent = el.dataset.then ?? `${dayName(el.dataset.week)} 주${el.dataset.tail ?? ''}`;
}
// 새 주는 월요일에 받아 온다. 화요일이 되어도 그대로면 까닭을 적는다. 심사 동안에는 일부러 쉬고, 그 밖에는 못 받은 것이다.
const late = document.querySelector('#late');
const kst = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10), rest = resting(kst);
// 「월요일마다」라고 적은 자리에도 쉰다고 적는다.
if (rest) for (const el of document.querySelectorAll('[data-rest]')) el.textContent = el.dataset.rest;
if (late && since(late.dataset.of) >= 9) {
  const next = nextCount(late.dataset.of);
  const why = rest ? '공모전 심사를 하는 동안에는 새로 세지 않습니다. 끝날 때까지'
    : kst <= next ? `${dayName(next)} ${weekday(next)}에 다시 셉니다. 그때까지` : '새 측정을 아직 못 받아 왔습니다. 받을 때까지';
  late.textContent = `${why} ${dayName(late.dataset.of)} 주의 수를 그대로 보여 드립니다.`;
  late.hidden = false;
}

// 첫 화면이 다 뜨면 아래쪽 그림도 받는다. 물건 그림은 다 합쳐 18KB라, 내려가며 기다리게 할 까닭이 없다.
const pictures = () => { for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager'; };
if (document.readyState === 'complete') pictures();
else addEventListener('load', pictures);

// 다음 날까지 며칠 남았는지. 지나간 날은 건너뛰고, 첫 화면에서는 가까운 두 날만 보인다.
const d = new Date(), today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
for (const list of document.querySelectorAll('.days')) {
  let seats = Number(list.dataset.show ?? Infinity);
  for (const row of list.querySelectorAll('[data-day]')) row.hidden = Date.parse(row.dataset.day) < today || seats-- < 1;
}
// 그날이 지났으면 달력에 넣는 단추도 거둔다. 다음 해의 날짜는 월요일에 새로 짓는다.
for (const row of document.querySelectorAll('.cal[data-day]')) {
  row.hidden = Date.parse(row.dataset.day) < today;
  row.parentElement.hidden = !row.parentElement.querySelector('.cal:not([hidden])');
}
const season = document.querySelector('#season');
if (season) {
  const next = JSON.parse(season.dataset.days).map(([date, name, id]) => ({ date, name, id, left: Math.round((Date.parse(date) - today) / DAY) })).find((x) => x.left >= 0);
  if (next) {
    season.textContent = next.left ? `${next.name}까지 ${next.left}일` : `오늘은 ${next.name}`;
    season.href = `${document.documentElement.dataset.base}when/${next.id}/`;
  }
}
