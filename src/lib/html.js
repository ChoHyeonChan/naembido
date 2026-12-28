// 서버와 화면이 같이 쓰는 글자 처리.

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => MAP[c]);

// '2026-12-27' → '12월 27일'
export const dayName = (isoDate) => {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${m}월 ${d}일`;
};
export const fullDay = (isoDate) => `${Number(isoDate.slice(0, 4))}년 ${dayName(isoDate)}`;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const weekday = (isoDate) => `${WEEK[new Date(`${isoDate}T00:00:00Z`).getUTCDay()]}요일`;
export const num = (n) => n.toLocaleString('ko-KR');

// 이름만 보고는 AI 인 줄 모르는 셋 앞에 붙여 준다. 「AI Claude의 답」
export const aiName = (ai) => (ai.name.includes('AI') ? ai.name : `AI ${ai.name}`);

// 잰 주가 지나면 화면이 스스로 날짜로 바꾼다(src/app/today.js). 자동 갱신이 멈춰도 지난 주를 이번 주라고 하지 않는다.
// tail 은 날짜로 바뀔 때만 붙는 토씨다. 「이번 주 칭찬을」, 「12월 27일 주에 칭찬을」
export const weekWord = (word, week, tail = '') => (word === '이번 주' ? `<span data-week="${week}"${tail && ` data-tail="${tail}"`}>이번 주</span>` : `${word}${tail}`);

// 질문 쪽은 이번 주에 받은 답만 보여 준다. 그 주의 말에만 「원문」이라고 적고, 주가 지난 말에는 「질문」이라고 적는다.
// 지어 둔 화면은 주가 지나면 app/today.js 가 바꾼다.
export const linkName = (week, live) => (week === live ? `<span data-week="${week}" data-then="GenRank.com 질문">GenRank.com 원문</span>` : 'GenRank.com 질문');

export const genrank = {
  home: 'https://www.genrank.com/ko-kr',
  api: 'https://www.genrank.com/data/api',
  // 순위표를 건너뛰고 「AI별 답변」으로 바로 내려간다.
  question: (slug) => `https://www.genrank.com/ko-kr/q/${slug}#model-answers`,
  // 그 AI의 칸까지 데려간다. 칸마다 주소가 없어서 칸의 머리글과 그 뒤에 오는 말로 찾는다. 못 찾으면 「AI별 답변」에 선다.
  answer: (slug, ai) => `${genrank.question(slug)}:~:text=${ai.card.map(encodeURIComponent).join(',-')}`,
  category: (key) => `https://www.genrank.com/ko-kr/c/${key}`,
};

// 「고맙다」는, 한 번도 처럼 떨어지면 어색한 말이 두 줄로 갈라지지 않게 묶는다.
// 태그 안(속성에 적은 글)은 건드리지 않는다.
export const keep = (html) => html.replace(/<[^>]*>|「[^」<]{1,9}」[가-힣]*[.,]?|한 번도/g, (t) => (t[0] === '<' ? t : `<span class="nb">${t}</span>`));
// 「2월 7일입니다.」처럼 날짜가 제목인 글에서 월과 일이 갈라지지 않게 묶는다. 글자를 키워 한 줄에 안 들어가면 그 안에서 접힌다.
export const keepDay = (html) => html.replace(/<[^>]*>|(?:\d+년 )?\d+월 \d+일[가-힣]*[.,]?/g, (t) => (t[0] === '<' ? t : `<span class="one">${t}</span>`));
