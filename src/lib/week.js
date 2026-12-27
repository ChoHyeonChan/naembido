// 잰 주(일요일 0시)부터 며칠 지났는지. 이레가 지나면 GenRank.com 에는 다음 주의 답이 떠 있다.
export const since = (week) => (Date.now() - Date.parse(`${week}T00:00:00+09:00`)) / 86_400_000;
