// 음력 생신을 해마다 양력으로 옮긴다.
// 음력 달의 시작일 표는 빌드할 때 Node 안의 한국 음력 달력(dangi)으로 만들고, 화면은 그 표만 본다.

const DAY = 86_400_000;
/** @type {Intl.DateTimeFormatOptions} */
const FORMAT = { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' };

export const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const ms = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`);

// [{ y: 2027, m: 1, leap: false, start: '2027-02-07', days: 30 }, …]
export function lunarMonths(fromYear, toYear) {
  const dangi = new Intl.DateTimeFormat('en-US-u-ca-dangi', FORMAT);
  const months = [];
  for (let t = Date.UTC(fromYear, 0, 1); t < Date.UTC(toYear + 1, 2, 15); t += DAY) {
    const p = Object.fromEntries(dangi.formatToParts(t).map((x) => [x.type, x.value]));
    if (p.day === '1') {
      const last = months.at(-1);
      if (last) last.days = (t - ms(last.start)) / DAY;
      months.push({
        y: Number(p.relatedYear ?? p.year),
        m: parseInt(p.month, 10),
        leap: p.month.endsWith('bis'),
        start: iso(t),
        days: 0,
      });
    }
  }
  return months.filter((x) => x.days);
}

// 오늘 뒤로 돌아오는 날들. 그해 그 달이 29일까지면 30일 생신은 하루 당긴다.
export function comingLunar(months, month, day, today, count = 3) {
  const out = [];
  for (const x of months) {
    if (x.m !== month || x.leap) continue;
    const use = Math.min(day, x.days);
    const date = iso(ms(x.start) + (use - 1) * DAY);
    if (date >= today) out.push({ date, moved: use !== day });
    if (out.length === count) break;
  }
  return out;
}

export function comingSolar(month, day, today, count = 3) {
  const out = [];
  for (let y = Number(today.slice(0, 4)); out.length < count; y++) {
    const last = new Date(Date.UTC(y, month, 0)).getUTCDate();
    const use = Math.min(day, last);
    const date = iso(Date.UTC(y, month - 1, use));
    if (date >= today) out.push({ date, moved: use !== day });
  }
  return out;
}

export function daysUntil(date, today) {
  return Math.round((ms(date) - ms(today)) / DAY);
}
