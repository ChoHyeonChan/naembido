// 이름 뒤에 붙는 토씨를 받침에 맞춰 고른다. josa('아빠', '은는') → '아빠는'

const PAIRS = { 은는: ['은', '는'], 이가: ['이', '가'], 을를: ['을', '를'], 과와: ['과', '와'], 아야: ['아', '야'] };
const RIEUL = 8;
// 「나가 썼습니다」가 아니라 「내가 썼습니다」
const I = { 나: '내가', 저: '제가', 너: '네가' };
// 영 일 이 삼 사 오 육 칠 팔 구 를 소리 내어 읽었을 때의 받침
const DIGIT = [21, RIEUL, 0, 16, 0, 0, 1, RIEUL, RIEUL, 0];

// 마지막 소리의 받침 번호. 없으면 0 이다. 알파벳은 SUV, Claude, Gemini 처럼 이 웹에 나오는 말만 맞추면 된다.
function finalOf(word) {
  // 「딸♥」, 「아빠!」처럼 뒤에 붙은 부호는 떼고 본다.
  const last = [...word.replace(/[^\p{L}\p{N}]+$/u, '')].at(-1) ?? '';
  const code = last.codePointAt(0) ?? 0;
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;
  if (/\d/.test(last)) return DIGIT[last];
  return /[lr]/i.test(last) ? RIEUL : /[mn]/i.test(last) ? 4 : 0;
}
export const hasFinal = (word) => finalOf(word) > 0;

export function josa(word, pair) {
  if (pair === '이가' && Object.hasOwn(I, word)) return I[word];
  // 받침 ㄹ 뒤에는 「로」가 온다.
  if (pair === '으로') return word + ([0, RIEUL].includes(finalOf(word)) ? '로' : '으로');
  const [closed, open] = PAIRS[pair];
  return word + (hasFinal(word) ? closed : open);
}

// ['딸', '아들'] → '딸과 아들'
export const andOf = (names) => names.map((n, i) => (i < names.length - 1 ? josa(n, '과와') : n)).join(' ');
