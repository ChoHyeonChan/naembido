// 답장의 첫 줄. 받은 냄비를 위에서부터 보며, 그 물건이 들은 다른 말 가운데 이 사람에게 건넬 수 있는 것을 고른다.
// 같은 AI 가 같은 주에 한 말을 먼저 고르고, 셋 다 없으면 원래의 첫 줄로 시작한다.
export function replyLine(got, lines, to) {
  const used = new Set(got.map((l) => l.id));
  for (const g of got) {
    const near = (l) => 4 * (l.ai === g.ai) + 2 * (l.week === g.week) + (l.top ?? 0);
    const [best] = lines.filter((l) => l.thing === g.thing && !used.has(l.id) && l.to.includes(to)).sort((a, b) => near(b) - near(a));
    if (best) return best;
  }
  return undefined;
}
