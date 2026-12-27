// 휴대폰 달력에 넣는 파일(.ics). RFC 5545 형식.

// 누구의 생신인지 모르는 공용 파일에 적어 두는 말
export const NOTE = '이번에는 냄비 말고 사람 차례입니다. AI가 물건에게 한 말을 빌려 추천서를 쓸 수 있습니다.';

const esc = (t) => t.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
const utf8 = new TextEncoder();
const plain = (isoDate) => isoDate.replaceAll('-', '');
const nextDay = (isoDate) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// 한 줄은 75바이트까지. 한글이 중간에 잘리지 않게 글자 단위로 접는다.
export function fold(line) {
  const size = (c) => utf8.encode(c).length;
  if (size(line) <= 75) return line;
  const rows = [''];
  let used = 0;
  for (const c of line) {
    if (used + size(c) > (rows.length > 1 ? 74 : 75)) {
      rows.push('');
      used = 0;
    }
    rows[rows.length - 1] += c;
    used += size(c);
  }
  return rows.join('\r\n ');
}

export function calendarFile({ id, title, note, url, dates, stamp }) {
  const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//naembi//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const date of dates) {
    rows.push(
      'BEGIN:VEVENT',
      `UID:${id}-${plain(date)}@naembi`,
      `DTSTAMP:${plain(stamp)}T000000Z`,
      `DTSTART;VALUE=DATE:${plain(date)}`,
      `DTEND;VALUE=DATE:${plain(nextDay(date))}`,
      `SUMMARY:${esc(title)}`,
      `DESCRIPTION:${esc(`${note}\n${url}`)}`,
      `URL:${url}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(title)}`,
      // 하루 종일 일정이라 시작이 0시다. 9시간 뒤, 그날 아침 9시에 울린다.
      'TRIGGER;RELATED=START:PT9H',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  rows.push('END:VCALENDAR');
  return `${rows.map(fold).join('\r\n')}\r\n`;
}

export function googleCalendarUrl({ title, note, url, date }) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${plain(date)}/${plain(nextDay(date))}`,
    details: `${note}\n${url}`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
