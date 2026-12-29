// 한 장 보낸 분께 다음에 쓸 날. days 는 가까운 날부터 [날짜, 이름, 받을 사람들] 이다.
const DAY = 86_400_000;

// 방금 보냈으니 이레 안의 날은 건너뛴다. 반년 넘게 남은 날은 달력에 넣어도 까마득해서, 없다고 하고 생신을 권한다.
export function nextFor(days, to, today) {
  const row = days.find(([date, , people]) => {
    const left = (Date.parse(date) - Date.parse(today)) / DAY;
    return people.includes(to) && left > 7 && left < 183;
  });
  return row ? { date: row[0], name: row[1] } : null;
}
