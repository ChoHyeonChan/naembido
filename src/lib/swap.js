// 「다른 말」을 누르면 무엇을 내놓을지 고른다.
// 두 번째 누를 때부터 세 번에 한 번은 이번 주 답에서 새로 골라 온 말이다. 나머지는 읽자마자 통하는 말(top)부터.
// 물건도 바뀌어야 바뀐 줄 안다. 지금 냄비의 물건이 아닌 것을 먼저 내놓는다.

// 이번 주에 막 들어온 말인지. 지난 주에 새로 들었던 말은 받는 사람이 정해진 것만 남는다.
export const isNew = (site, line) => Boolean(line.fresh) && line.week === site.week;

// 그 사람에게 내놓아도 되는 말인지. 받는 사람을 아직 안 정한 새 말은 누구에게나 내놓되, 술 이야기일 수도 있어 딸, 아들, 제자, 손주(young)에게는 안 내놓는다.
export const suits = (line, person) => (line.to.length ? line.to.includes(person.id) : !person.young);

// letter : { to, lines }, seat : 바꿀 냄비 자리, heard : 이미 본 말, turn : 몇 번째 누른 것인지(1부터)
// 돌려주는 again 은 다 봐서 처음부터 다시 보여 준다는 뜻이다.
export function nextLine(site, letter, { seat, heard, turn }, random = Math.random) {
  const pool = [...site.lines.values()].filter((l) => !letter.lines.includes(l.id) && suits(l, site.people.get(letter.to)) && (l.to.length || isNew(site, l)));
  // 지금 나와 있는 물건과 겹치지 않는 말, 아직 안 본 말을 먼저 고른다.
  const others = new Set(letter.lines.filter((_, i) => i !== seat).map((id) => site.lines.get(id).thing));
  const free = pool.filter((l) => !others.has(l.thing)), left = free.filter((l) => !heard.has(l.id));
  const again = !left.length;
  if (again) pool.forEach((l) => heard.delete(l.id));
  const from = again ? free : left;
  const fresh = turn % 3 === 2 ? from.filter((l) => isNew(site, l)) : [], known = from.filter((l) => !isNew(site, l)), top = known.filter((l) => l.top);
  const here = site.lines.get(letter.lines[seat]).thing, moved = (rows) => rows.filter((l) => l.thing !== here);
  const rows = [moved(fresh), fresh, moved(top), moved(known), top, known, from].find((r) => r.length);
  return { line: rows[Math.floor(random() * rows.length)], again };
}
