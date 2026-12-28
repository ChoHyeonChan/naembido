// 공모전 마감 다음 날부터 발표 날까지. 마감 때 낸 화면을 심사가 끝날 때까지 그대로 둔다.
// 이 동안 월요일 작업(scripts/week.mjs)은 쉬고, 화면(app/today.js)은 왜 안 바뀌는지 적는다.
export const resting = (day) => day > '2027-01-11' && day < '2027-01-20';
// 그 주(일요일)를 센 다음에 새 답을 세는 월요일. 쉬는 동안의 월요일은 건너뛴다.
export function nextCount(week) {
  const day = new Date(`${week}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 8);
  while (resting(day.toISOString().slice(0, 10))) day.setUTCDate(day.getUTCDate() + 7);
  return day.toISOString().slice(0, 10);
}
