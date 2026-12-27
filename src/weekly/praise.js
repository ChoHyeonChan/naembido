// 추천 답을 문장으로 나누고, 칭찬으로 읽히는 문장을 센다.
// 칭찬인지 아닌지는 AI 가 판정한 문장(일부는 두 곳이 따로)에서 배운 글자 조각 점수표로 가른다.
// 점수표는 data/praise.json, 만든 방법과 맞힌 비율은 /how/ 에 적는다.

// 상품 제목에 대괄호가 또 들어 있는 줄도 있어, 처음의 [ 와 끝의 주소만 본다.
const LINK_ONLY = /^\[.*\]\(https?:[^\s)]*\)\.?$/;
const TABLE_ROW = /\|.*\|/;

// 줄머리 기호, 굵은 글씨 표시, 각주 번호를 뗀다. 글자는 건드리지 않는다.
const bare = (line) => line
  .replace(/^\s*(?:[-*•·▪◦]|\d+[.)]|#{1,6})\s+/, '')
  .replace(/\*\*|__|`/g, '')
  .replace(/\[(\d+(?:,\s*\d+)*)\](?:\([^)]*\))?/g, '')
  .trim();

// 기울임 표시(*)는 세는 데 영향이 없어 두고, 말을 빌리고 대조할 때만 뗀다.
export const unstar = (sentence) => sentence.replace(/^\*+|\*+$/g, '').trim();

// 상품 링크만 있는 줄과 표의 칸은 문장이 아니라서 뺀다.
export function sentences(answer) {
  return answer
    .split(/\n+/)
    .map(bare)
    .filter((line) => !LINK_ONLY.test(line) && !TABLE_ROW.test(line))
    .flatMap((line) => line.split(/(?<=[다요죠임함음]\.|[.!?])\s+(?=[^\s])/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 8 && /[가-힣]/.test(s));
}

// 숫자는 0 으로, 문장 앞뒤에는 표시를 붙인 뒤 한 글자부터 세 글자까지 조각으로 자른다.
export function pieces(sentence, [from, to] = [1, 3]) {
  const s = [...('^' + sentence.replace(/\s+/g, ' ').trim().replace(/\d+/g, '0') + '$')];
  const out = new Set();
  for (let n = from; n <= to; n++) for (let i = 0; i + n <= s.length; i++) out.add(s.slice(i, i + n).join(''));
  return out;
}

export function praiseJudge({ base, size, weights }) {
  const score = (sentence) => {
    let sum = base;
    for (const p of pieces(sentence, size)) sum += weights[p] ?? 0;
    return sum;
  };
  const isPraise = (sentence) => score(sentence) > 0;
  return { score, isPraise, count: (answer) => sentences(answer).filter(isPraise).length };
}
