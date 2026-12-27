// 공모전 마감 다음 날부터 발표 날까지. 마감 때 낸 화면을 심사가 끝날 때까지 그대로 둔다.
// 이 동안 월요일 작업(scripts/week.mjs)은 쉬고, 화면(app/today.js)은 왜 안 바뀌는지 적는다.
export const resting = (day) => day > '2027-01-11' && day < '2027-01-20';
