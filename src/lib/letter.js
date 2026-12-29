// 추천서 한 장을 주소의 # 뒤에 담고, 다시 읽는다.
// # 뒤는 브라우저가 서버로 보내지 않는다. 그래서 편지 내용은 우리도 못 본다.

import { BitReader, BitWriter, fromBase64Url, toBase64Url } from './bits.js';
import { GAP, readInk, tidy, writeInk } from './ink.js';

const VERSION = 1;
const EPOCH = Date.UTC(2026, 11, 27);
const DAY = 86_400_000;
const MAX_LINES = 3;
// 메신저에서 주소가 잘리는 일을 줄이려고 이 길이 안에 맞춘다.
export const MAX_CHARS = 2400;

export const LIMIT = { call: 14, from: 15, when: 24, text: 80 };

// 눈에 안 보이거나, 글자 방향을 뒤집거나, 줄을 바꾸는 글자. 주소를 꾸며 남의 이름처럼 보이게 하는 데 쓰인다.
const HIDDEN = /[\p{Cc}\p{Co}\u00ad\u034f\u061c\u115f\u1160\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\u2800\u3164\ufeff\uffa0\ufff9-\ufffb\ufdfd\ua9c5\u{12000}-\u{1254f}\u{e0000}-\u{e007f}]/gu;
// 그래도 남은 것이 눈에 안 보이는 글자뿐이면 안 적은 것으로 친다.
const SEEN = /[^\p{Cf}\p{M}\s]/u;
// 한 글자 위에 겹쳐 쌓는 글자는 둘까지만 받는다. 끝없이 쌓으면 옆 글을 덮는다.
const PILE = /(\p{M}{2})\p{M}+/gu;
// 담을 때도, 풀 때도 같은 자로 자른다.
const cut = (text, max) => {
  const out = [...(text ?? '').normalize('NFC').replace(/\s+/g, ' ').replace(HIDDEN, '').replace(PILE, '$1').trim()].slice(0, max).join('');
  return SEEN.test(out) ? out : '';
};

function encodeOnce(letter, order, gap) {
  const w = new BitWriter();
  w.put(VERSION, 4);
  const who = order.indexOf(letter.to);
  if (who < 0) throw new RangeError(`모르는 받는 사람: ${letter.to}`);
  w.put(who, 6);
  w.put(Math.max(0, Math.round((letter.day - EPOCH) / DAY)), 14);
  const ids = letter.lines.slice(0, MAX_LINES);
  w.put(ids.length, 3);
  for (const id of ids) for (const b of fromBase64Url(id)) w.put(b, 8);
  w.putText(cut(letter.call, LIMIT.call), 6);
  w.putText(cut(letter.from, LIMIT.from), 6);
  w.putText(cut(letter.when, LIMIT.when), 7);
  if (letter.strokes?.length) {
    w.put(1, 1);
    writeInk(w, tidy(letter.strokes, gap));
  } else {
    w.put(0, 1);
    w.putText(cut(letter.text, LIMIT.text), 9);
  }
  // 하나 물어보기로 했으면 그 물음의 이름을 끝에 덧붙인다. 없는 추천서는 여기서 끝난다.
  // 손글씨 뒤에는 멈춘 자리가 있는지 적는 한 칸이 먼저 온다(ink.js). 멈춘 적이 없으면 비워 둔 그 칸을 채우고 붙인다.
  if (letter.ask) {
    if (letter.strokes?.length && !letter.strokes.some((s) => s[0][2])) w.put(0, 1);
    for (const b of fromBase64Url(letter.ask)) w.put(b, 8);
  }
  const out = toBase64Url(w.end());
  // 메신저는 주소 끝의 - 와 _ 를 링크에서 떼기도 한다. 뒤에 남는 글자는 읽을 때 안 보니 A 둘로 덮는다.
  return /[-_]$/.test(out) ? `${out}AA` : out;
}

// 손글씨가 길면 점을 조금씩 더 줄여 가며 길이를 맞춘다.
export function encodeLetter(letter, order) {
  let out = '';
  for (const gap of [GAP, 2, 2.8, 4, 5.6]) {
    out = encodeOnce(letter, order, gap);
    if (out.length <= MAX_CHARS) return out;
  }
  throw new RangeError('글씨가 너무 길어서 주소에 안 담긴다');
}

// 판단할 때만 쓰는 글. 전각은 보통 글자로, 안 보이는 글자는 빼고, 영문처럼 생긴 다른 나라 글자는 영문으로 바꾼다.
const TWIN = { 'а': 'a', 'α': 'a', 'е': 'e', 'ε': 'e', 'г': 'r', 'к': 'k', 'κ': 'k', 'п': 'n', 'ո': 'n', 'ɡ': 'g', 'ԍ': 'g', 'ɢ': 'g', 'ᴇ': 'e', 'ɴ': 'n', 'ʀ': 'r', 'ɑ': 'a', 'ᴀ': 'a', 'ᴋ': 'k', 'о': 'o', 'с': 'c', 'і': 'i' };
const plain = (t) => t.normalize('NFKC').replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, '').toLowerCase().replace(/[а-яіα-ωոɡԍɢᴇɴʀɑᴀᴋ]/g, (c) => TWIN[c] ?? c);
// 빈칸과 부호를 끼워 넣은 이름도 붙여서 본다.
const tight = (t) => plain(t).replace(/[^\p{L}\p{N}]/gu, '');

const OURS = /genrank|젠랭크|냄비도듣는|냄비칭찬/;
// 「방송 금방」, 「출입 금지」, 「로또 당첨보다」처럼 집에서 쓰는 말은 봐준다. 빈칸을 끼운 말은 낱말 첫머리일 때만 본다.
const WORDS = /계좌|(?<!방)송금|입금(?!지)|(?<![가-힣])(?:계[\s.,·*_-]{1,2}좌(?!우)|송\s금|입\s금(?![방세지])|이체|상금)|(?<!(?:로또|복권|청약).{0,5})당첨|당첨\s?(?:되셨|되었|됐)습니다|상품권|기프트\s?카드|핀\s?번호|인증\s?번호|주민\s?번호|오픈\s?(?:채팅|카톡|톡)/;
// 메신저 아이디를 주거나 돈이나 비밀번호를 보내 달라는 말. 「용돈 10만원 보내 줘서 고마웠어」, 「돈 빌려 줘 고마웠어」는 걸리지 않는다.
const LURE = /(?:카톡|카카오톡|텔레그램|라인)\s?(?:(?:아이디|id)\s?:?\s?@?|@)[a-z\d][\w.-]{3,}|아이디\s?(?:는\s?)?:?\s?@?[a-z\d][\w.-]{3,}|(?:(?:만\s?원|(?<![가-힣])돈\s(?!말고|걱정|그만)).{0,8}(?:(?:보내|부쳐|넣어|빌려)\s?(?:줘|주세요|줄래|주라|줄\s?수\s?있(?:어요?|니|나요|을까요?))|부탁(?:해요?|드려요?|드립니다|이야))|(?:비밀\s?번호|비번).{0,4}(?:알려|보내|불러)\s?(?:줘|주세요|줄래|주라))(?![가-힣]|\s?(?:고마|고맙|감사))/;
// 우리 데이터가 온 곳의 주소만 봐준다. event-genrank.com 이나 genrank.com.evil.io 는 남의 주소다.
const HOME = /(?<![\w.-])(?:https?:\/\/)?(?:www\.)?genrank\.com(?![\w-]|\.\w)/g;
const SITE = /https?:|www\.|[a-z0-9-]\.[a-z]{2,}|[가-힣]\.(?:com|net|org|kr|io|me|co|shop|site|xyz|한국)(?![a-z])/;
// J.Lee, Mr.Kim 처럼 머리글자 뒤에 이름이 붙은 것은 주소가 아니다. q.kr 처럼 주소로 쓰는 끝 이름이면 주소다.
const INITIAL = /(?<![\w.-])(?:(?:[a-z]\.)+|(?:mr|ms|mrs|dr)\.)(?!(?:com|net|org|kr|io|me|co|link|shop|site|xyz)(?![a-z]))[a-z]{2,}(?![\w.\/-])/g;
// 날짜(2009. 12. 25.)는 긴 번호로 치지 않는다.
const DATE = /(?:19|20)\d\d\s*[년.\/-]\s*\d{1,2}\s*[월.\/-]\s*\d{1,2}/g;
// 숫자와 한글을 섞어 적은 번호는 010 으로 시작할 때만 본다. 「2010.12 이사 오던 날」의 「이사 오」는 번호가 아니다.
const NUMBER = /(?:\d[^\p{L}\p{N}]{0,3}){9,}|(?:[공영일이삼사오육칠팔구][^\p{L}\p{N}]{0,3}){9,}|[0공영][1일][0공영][^\p{L}\p{N}]{0,3}(?:[\d공영일이삼사오육칠팔구][^\p{L}\p{N}]{0,3}){7,}/u;

// 받은 사람이 한 번 더 생각해 볼 글. 우리는 보낸 이를 확인하지 못한다.
//   ours : 이름에 이 사이트나 GenRank.com 이 들어 있다, money : 돈이나 번호를 달라는 말, 다른 주소, 긴 번호가 들어 있다
export function cautionOf({ call, from, when, text }) {
  const said = plain([call, from, when, text].join('\n')).replace(HOME, '');
  if (WORDS.test(said) || LURE.test(said) || SITE.test(said.replace(INITIAL, ' ')) || NUMBER.test(said.replace(DATE, ' '))) return 'money';
  return OURS.test(tight(call + from)) || /(?:genrank|젠랭크|냄비도듣는칭찬|냄비칭찬).{0,4}(?:운영|이벤트|고객센터|담당|본사)/.test(tight(when + text)) ? 'ours' : '';
}

function askAt(r, asks) {
  if (r.left < 24) return '';
  const id = toBase64Url(Uint8Array.of(r.get(8), r.get(8), r.get(8)));
  return asks?.has(id) ? id : '';
}

// asks : 아는 물음의 이름들. 그 밖의 것은 주소 뒤에 붙어 온 글자로 보고 버린다.
export function decodeLetter(hash, order, asks) {
  // 주소 뒤에 마침표나 「보고 웃어」, 영문이 붙어 와도 그 앞까지만 읽는다. 넷씩 끊고 하나가 남으면 붙어 온 글자다.
  const [all] = hash.replace(/^#/, '').match(/^[\w-]*/);
  const code = all.length % 4 === 1 ? all.slice(0, -1) : all;
  // 길게 꾸민 주소로 남의 폰을 멈추게 하지 못하도록, 우리가 만들 수 없는 길이는 풀지 않는다.
  if (code.length > MAX_CHARS + 3) throw new RangeError('주소가 너무 길다');
  const r = new BitReader(fromBase64Url(code));
  if (r.get(4) !== VERSION) throw new RangeError('모르는 판의 추천서다');
  const to = order[r.get(6)];
  if (!to) throw new RangeError('모르는 받는 사람이다');
  const day = EPOCH + r.get(14) * DAY;
  const lines = [];
  const count = r.get(3);
  if (count > MAX_LINES) throw new RangeError('줄이 너무 많다');
  for (let n = count; n > 0; n--) {
    lines.push(toBase64Url(Uint8Array.of(r.get(8), r.get(8), r.get(8))));
  }
  const call = cut(r.getText(6), LIMIT.call);
  const from = cut(r.getText(6), LIMIT.from);
  const when = cut(r.getText(7), LIMIT.when);
  const hand = r.get(1), strokes = hand ? readInk(r) : [], text = hand ? '' : cut(r.getText(9), LIMIT.text);
  return { to, day, lines, call, from, when, strokes, text, ask: askAt(r, asks) };
}
