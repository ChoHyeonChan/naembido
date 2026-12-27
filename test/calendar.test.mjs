import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarFile, fold, googleCalendarUrl } from '../src/lib/ics.js';
import { comingLunar, comingSolar, daysUntil, lunarMonths } from '../src/lib/lunar.js';

const months = lunarMonths(2026, 2032);
const one = (m, d, today) => comingLunar(months, m, d, today, 1)[0].date;

test('설과 추석이 달력과 맞는다', () => {
  assert.equal(one(1, 1, '2026-01-01'), '2026-02-17');
  assert.equal(one(8, 15, '2026-01-01'), '2026-09-25');
  assert.equal(one(1, 1, '2026-12-27'), '2027-02-07');
  assert.equal(one(8, 15, '2026-12-27'), '2027-09-15');
  assert.equal(one(1, 1, '2027-12-27'), '2028-01-27');
});

test('윤달을 알아보고 생신은 보통달로 잡는다', () => {
  const old = lunarMonths(2023, 2025);
  assert.ok(old.some((x) => x.y === 2025 && x.m === 6 && x.leap));
  assert.ok(old.some((x) => x.y === 2023 && x.m === 2 && x.leap));
  const [day] = comingLunar(old, 6, 1, '2025-01-01', 1);
  assert.equal(day.date, old.find((x) => x.y === 2025 && x.m === 6 && !x.leap).start);
});

test('음력 달은 29일이나 30일이고 끊기지 않는다', () => {
  for (let i = 1; i < months.length; i++) {
    assert.ok([29, 30].includes(months[i].days), JSON.stringify(months[i]));
    assert.equal(daysUntil(months[i].start, months[i - 1].start), months[i - 1].days);
  }
});

test('29일까지인 달의 30일 생신은 하루 당기고 표시한다', () => {
  const short = months.find((x) => x.days === 29 && !x.leap && x.start > '2027-01-01');
  const hit = comingLunar(months, short.m, 30, short.start, 1)[0];
  assert.equal(hit.moved, true);
  assert.equal(daysUntil(hit.date, short.start), 28);
});

test('양력 2월 29일은 평년에 28일로 잡는다', () => {
  assert.deepEqual(comingSolar(2, 29, '2026-12-27', 2), [
    { date: '2027-02-28', moved: true },
    { date: '2028-02-29', moved: false },
  ]);
  assert.equal(comingSolar(12, 27, '2026-12-27', 1)[0].date, '2026-12-27');
});

test('달력 파일이 형식을 지키고 한글이 안 깨진다', () => {
  const file = calendarFile({
    id: 'lunar-2-3',
    title: '엄마 생신, 음력 2월 3일',
    note: '그 주에 새로 들어온 칭찬으로 추천서를 쓸 수 있습니다. 마지막 한 줄은 직접 쓰면 됩니다.',
    url: 'https://example.com/to/mom/',
    dates: ['2027-03-10', '2028-02-27'],
    stamp: '2026-12-27',
  });
  const rows = file.split('\r\n');
  assert.equal(rows[0], 'BEGIN:VCALENDAR');
  assert.equal(rows.at(-2), 'END:VCALENDAR');
  assert.ok(rows.every((r) => new TextEncoder().encode(r).length <= 75));
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 2);
  const flat = file.replaceAll('\r\n ', '');
  assert.ok(flat.includes('SUMMARY:엄마 생신\\, 음력 2월 3일'));
  assert.ok(flat.includes('DTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270311'));
  assert.equal(fold('가'.repeat(40)).replaceAll('\r\n ', ''), '가'.repeat(40));
});

test('구글 달력 주소에 날짜와 돌아올 주소가 들어간다', () => {
  const u = new URL(googleCalendarUrl({ title: '엄마 생신', note: '메모', url: 'https://example.com/to/mom/', date: '2027-12-31' }));
  assert.equal(u.searchParams.get('dates'), '20271231/20280101');
  assert.ok(u.searchParams.get('details').endsWith('https://example.com/to/mom/'));
});
