// 받는 사람을 두고 하는 말. 빌드할 때도, 화면에서 사람을 바꿀 때도 같은 글이 나온다.
import { aiName, dayName } from './html.js';
import { josa } from './josa.js';

export const titleOf = (p) => p.title ?? `${p.name} 추천서`;
// 어른께는 생신, 그 밖에는 생일
export const birthOf = (p) => (p.elder ? '생신' : '생일');
// 달력에 적힐 이름. 나에게 쓰는 날은 「내 생일」이다.
export const birthdayOf = (p) => `${p.id === 'me' ? '내' : p.name} ${birthOf(p)}`;
export const askOf = (p) => `${josa(p.name, '은는')}요?`;
// 무슨 말을 쓸지 떠오르지 않을 때 보여 줄 첫마디. 「아빠, 그날 고마웠어요」에서 부르는 말을 뗀다.
export const hintOf = (p) => p.hint.replace(`${p.name}, `, '');
// 「쓰는 사람」 칸에 흐리게 적어 둘 보기
export const signOf = (p) => (p.sign ? `예 : ${p.sign}` : '별명도 됩니다');
// 이름 길이에 맞춘 글자 크기. 할아버지는 다섯 글자라 한 단계 더 줄인다.
export const punchSize = (p) => (p.name.length > 3 ? ' long longer' : p.name.length > 2 ? ' long' : '');
// 높여 부르는 분께는 「께」. 부르는 이름을 따로 적었으면 그 이름에 붙인다.
const HONOR = new Set(['boss', 'teacher', 'grandma', 'grandpa']);
export const giveOf = (p) => (HONOR.has(p.id) ? '께' : '에게');
export const toOf = (p, call = '') => `${call || p.name}${giveOf(p)}`;
// 링크를 보냈을 때 붙는 제목과 설명
export const inviteOf = (p) => [`${josa(p.name, '을를')} 추천합니다`, `냄비도 듣는 칭찬, ${p.name}도 ${p.elder ? '들으시라고' : '들으라고'} 썼습니다. 눌러서 펴 보세요.`];
// 받는 화면 첫 줄. 왜 냄비 말을 빌렸는지부터 말한다. 띄어 쓴 이름은 두 줄로 갈라지지 않게 붙여 둔다.
export const whyOf = (p, call = '') => `냄비도 듣는 칭찬을 ${josa((call || p.name).replaceAll(' ', '\u00a0'), '은는')} 못 ${p.elder ? '들으신' : '들은'} 것 같아서`;

// 그 사람을 부르는 말이 추천 답에 몇 번 나왔는지.
export function saidOf(p) {
  if (!p.words.length) return '내 이야기는 없습니다.';
  const quoted = p.words.map((w) => `「${w}」`);
  if (p.said) return `${quoted.map((q, i) => (i < quoted.length - 1 ? josa(q, '과와') : josa(q, '은는'))).join(' ')} ${p.said}번${p.said < 10 ? '뿐입니다' : ' 나옵니다'}.`;
  // 낱말이 둘이어도 다 0번일 때만 여기로 온다. 첫 화면에서 한 줄에 들게 하나만 적는다.
  return `${josa(quoted[0], '은는')} 없습니다.`;
}

// 첫 화면에서는 물건이 들은 말을 옮겼다는 데까지 한 문장으로 잇는다. 「「아빠」는 없어서, 물건이 들은 말을 …」
export const sinceOf = (p) => saidOf(p).replace(/없습니다\.$/, '없어서,').replace(/뿐입니다\.$/, '뿐이라서,').replace(/나옵니다\.$/, '나오는데,');

// 달력에 적어 두는 말
export const startNote = (p, line, thing, ai) => `${titleOf(p)}는 이렇게 시작합니다. 「${line.text}」 ${dayName(line.week)} 주에 ${josa(aiName(ai), '이가')} ${thing.name}에게 한 말입니다. 마지막 줄은 직접 써 주세요. 출처: GenRank.com`;
