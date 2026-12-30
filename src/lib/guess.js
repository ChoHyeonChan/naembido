// 「누가 떠오르세요?」(/who/) : 말만 먼저 보여 주고, 떠오른 사람을 누르면 어느 물건에게 한 말인지 나온다.
// 말마다 주소가 따로 있다. 주소에는 말의 이름만 있어서, 받은 사람이 물건을 미리 알지 못한다.
export const TURNS = ['Ik9B', 'zB0w', 'TfNz', 'tzSS', 'IC5P', 'cVUI'];
export const turnPath = (id) => (id === TURNS[0] ? 'who/' : `who/${id}/`);
export const nextTurn = (id) => TURNS[(TURNS.indexOf(id) + 1) % TURNS.length];

// 그 말이 어울리는 사람부터 다섯. 나머지는 「다른 분」으로 편다.
export function seatsFor(line, people) {
  const fit = people.filter((p) => line.to.includes(p.id));
  return { near: fit.slice(0, 5), more: [...fit.slice(5), ...people.filter((p) => !fit.includes(p))] };
}
