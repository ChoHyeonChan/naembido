import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { aiOf, known, resting } from '../scripts/store.mjs';
import { andOf, josa } from '../src/lib/josa.js';
import { candidates } from '../src/weekly/lend.js';
import { match, merge, sealOf, verdict } from '../src/weekly/match.js';
import { FOLKS, WORDS, measure } from '../src/weekly/measure.js';
import { praiseJudge, sentences } from '../src/weekly/praise.js';

const judge = praiseJudge(JSON.parse(fs.readFileSync(new URL('../data/praise.json', import.meta.url), 'utf8')));

// 아래 답은 시험하려고 지어낸 글이다. GenRank 답 원문은 저장소에 두지 않는다.
const ANSWER = `### 이런 냄비를 권합니다
- **가온 24cm** : 열을 오래 품어 국물 맛이 깊고 부드럽습니다. 가격은 9만 원대입니다.[1]
- 손잡이가 넓어 들기 편합니다.[2, 3] 다만 무게는 5kg입니다.
| 이름 | 무게 |
| 가온 | 5kg |
[가온 24cm 보러 가기](https://example.com)
[[가온] 무쇠냄비 24cm 튼튼하고 좋은 냄비, 1개](https://example.com/a?b=1)
사기 전에 뚜껑 크기를 확인하세요.`;

test('답을 문장으로 나누고 표와 링크만 있는 줄은 뺀다', () => {
  assert.deepEqual(sentences(ANSWER), [
    '이런 냄비를 권합니다',
    '가온 24cm : 열을 오래 품어 국물 맛이 깊고 부드럽습니다.',
    '가격은 9만 원대입니다.',
    '손잡이가 넓어 들기 편합니다.',
    '다만 무게는 5kg입니다.',
    '사기 전에 뚜껑 크기를 확인하세요.',
  ]);
});

test('칭찬과 칭찬이 아닌 말을 가른다', () => {
  for (const good of ['열을 오래 품어 국물 맛이 깊고 부드럽습니다.', '초보자도 쓰기 편하고 디자인이 고급스럽습니다.', '선물용으로 가장 만족도가 높습니다.']) assert.ok(judge.isPraise(good), good);
  for (const plain of ['사기 전에 뚜껑 크기를 확인하세요.', '예산이 얼마인지 알려 주시면 좁혀 드리겠습니다.', '무게는 5kg입니다.']) assert.ok(!judge.isPraise(plain), plain);
});

test('같은 답은 몇 번을 세어도 같은 수다', () => {
  const once = judge.count(ANSWER);
  assert.ok(once > 0);
  for (let i = 0; i < 5; i++) assert.equal(judge.count(ANSWER), once);
});

test('주마다 물건, AI, 낱말을 따로 센다', () => {
  const answers = [
    { thing: 'pot', ai: 'a', week: '2026-12-27', text: ANSWER },
    { thing: 'pot', ai: 'b', week: '2026-12-27', text: '감사 선물로 좋습니다. 최고의 선택입니다.\n간단, 튼튼합니다. 단, 무겁습니다.' },
    { thing: 'lamp', ai: 'a', week: '2026-12-20', text: '불빛이 은은해서 잠들기 좋습니다.' },
  ];
  const [old, now] = measure(answers, judge);
  assert.deepEqual([old.week, old.answers, now.week, now.answers], ['2026-12-20', 1, '2026-12-27', 2]);
  assert.deepEqual(Object.keys(now.things), ['pot']);
  assert.equal(now.things.pot.praise, now.things.pot.by.a + now.things.pot.by.b);
  assert.equal(now.praise, now.ais.a.praise + now.ais.b.praise);
  // 「간단,」의 단은 단서가 아니다.
  assert.deepEqual([now.words.감사, now.words.최고, now.words.다만, now.words.고맙다], [1, 1, 2, 0]);
  assert.deepEqual(now.thanks, [{ thing: 'pot', ai: 'b' }]);
  assert.ok(!/국물|선물로 좋/.test(JSON.stringify(now)), '답의 원문은 한 문장도 남기지 않는다');
});

test('두 물건이 똑같이 들은 말은 띄어쓰기와 문장부호를 빼고 견주고, 칭찬과 나머지를 따로 센다', () => {
  const answer = (thing, ai, text) => ({ thing, ai, model: ai, week: '2027-01-03', text, names: [] });
  const twins = (rows) => measure(rows, judge)[0].twins, note = '구매 전에 가격을 확인하세요.';
  // 같은 물건이 두 번 들은 말은 돌려 쓴 말이 아니다.
  const apart = twins([answer('plant', 'claude', `튼튼하고 오래갑니다.\n${note}`), answer('plant', 'gemini', '튼튼하고 오래갑니다.'), answer('guitar', 'claude', `소리가 아주 좋습니다.\n구매 전에 가격을 확인 하세요!`)]);
  assert.deepEqual([apart.praise, apart.rest, apart.times, apart.most.text, apart.said], [0, 1, 2, note, [note]]);
  assert.deepEqual(apart.most.things.toSorted(), ['guitar', 'plant']);
  // 한 AI 만 붙인 말인지 여러 곳이 붙인 말인지 남긴다.
  assert.deepEqual(apart.most.ais, ['claude']);
  assert.deepEqual(twins([answer('plant', 'claude', note), answer('guitar', 'gemini', note)]).most.ais, ['claude', 'gemini']);
  // 점수표는 띄어쓰기 때문에 하나만 칭찬으로 보지만, 두 물건이 들은 말은 같다.
  const good = '소음이 적어서 가장 추천할 만합니다.', near = '**소음이** 적어서 가장 추천할만합니다!';
  assert.deepEqual([judge.isPraise(good), judge.isPraise(near)], [true, false]);
  assert.deepEqual([twins([answer('plant', 'claude', good), answer('guitar', 'claude', near)]).praise, twins([answer('plant', 'claude', good), answer('guitar', 'claude', near)]).rest], [1, 0]);
});

test('사람을 부르는 말만 세고, 글자가 같은 다른 말은 세지 않는다', () => {
  const same = { dad: '아빠, 아버지, 아버님', mom: '엄마와 어머니', sibling: '동생에게', partner: '연인, 애인, 여자친구', daughter: '딸과 딸아이', son: '아들이', student: '제자에게', grandchild: '손주, 손자, 손녀' };
  const other = { dad: '할아버지, 할아버님, 아빠다리', sibling: '이동생활, 운동생리', partner: '장애인, 자연인', daughter: '딸기, 바로 딸 수, 딸깍', son: '받아들인', student: '제자리', grandchild: '손자국', wife: '담아내는', junior: '신입생' };
  const count = (text, re) => (text.match(re) ?? []).length;
  for (const [who, text] of Object.entries(same)) assert.equal(count(text, FOLKS[who]), text.split(/, |와 |과 /).length, `${who} : ${text}`);
  for (const [who, text] of Object.entries(other)) assert.equal(count(text, FOLKS[who]), 0, `${who} : ${text}`);
  assert.equal(count('고맙습니다. 고마웠어요. 고마움을 전합니다.', WORDS.고맙다), 3);
  assert.equal(count('수고양이, 언덕에', WORDS.수고) + count('언덕에', WORDS.덕분), 0);
});

test('「사랑받는다」는 말이 어느 AI 의 답에 나왔는지 센다', () => {
  const [w] = measure([
    { thing: 'pot', ai: 'a', week: '2026-12-27', text: '꾸준히 사랑받는 냄비입니다.\n집들이 선물로도 사랑받습니다.' },
    { thing: 'pot', ai: 'b', week: '2026-12-27', text: '열을 오래 품습니다.' },
  ], judge);
  assert.deepEqual([w.loved.pot, w.ais.a.사랑받, w.ais.b.사랑받], [2, 2, 0]);
});

test('상표 이름을 부르며 한 칭찬을 따로 세고, 돌봄 질문은 다른 수에 섞지 않는다', () => {
  const [w] = measure([
    { thing: 'pot', ai: 'a', model: 'a-1', week: '2026-12-27', text: ANSWER, names: ['가온', '없는 상표'] },
    { thing: 'care', ai: 'a', model: 'a-1', week: '2026-12-27', text: '부모님 곁을 살피는 곳입니다. 부모님과 먼저 가 보세요. 어머니도 좋아하십니다.', names: [] },
  ], judge);
  assert.deepEqual([w.answers, w.named, w.words.부모님, w.folks.mom, w.ais.a.model], [1, 1, 0, 0, 'a-1']);
  assert.deepEqual(w.care, { answers: 1, 부모님: 2, 고맙다: 0, dad: 0, mom: 1 });
});

test('모델 이름의 판 번호가 바뀌어도 어느 AI 인지 알고, 같은 자리의 답은 하나만 센다', () => {
  assert.deepEqual(['claude-haiku-5.5', 'claude-haiku-9', 'gemini-9-flash', 'gpt-9', 'naver-ai-mode', '모르는-모델'].map(aiOf), ['claude', 'claude', 'gemini', 'chatgpt', 'naver-tab', undefined]);
  const question = 'home-cookware-best-cast-iron';
  const row = (model, text, week = '2026-12-27') => ({ question, model, week, text, names: [] });
  const kept = known([row('claude-haiku-5.5', '정확한 이름'), row('claude-haiku-9', '비슷한 이름'), row('gpt-9', '앞'), row('gpt-9-mini', '뒤'), row('gpt-9', '먼 날짜', '2099-01-04'), { ...row('gpt-9', '모르는 질문'), question: 'no-such' }]);
  assert.deepEqual(kept.map((a) => [a.thing, a.ai, a.text]), [['iron-pot', 'claude', '정확한 이름'], ['iron-pot', 'chatgpt', '앞']]);
});

test('심사하는 동안에는 쉬고, 발표 다음 날부터 다시 센다', () => {
  assert.deepEqual(['2027-01-04', '2027-01-11', '2027-01-12', '2027-01-18', '2027-01-19', '2027-01-20', '2027-01-25'].map(resting), [false, false, true, true, true, false, false]);
});

const pick = (text, isPraise) => candidates([{ thing: 'pot', ai: 'a', week: '2026-12-27', text, names: [] }], () => '', isPraise).map((l) => l.text);

test('남의 말을 옮긴 문장은 새로 들은 말로 고르지 않는다', () => {
  assert.deepEqual(pick('수업이 체계적이다라는 후기가 있어요.\n입기 좋다는 평가가 있습니다.\n은은하게 오래 남는 향이 좋습니다.'), ['은은하게 오래 남는 향이 좋습니다.']);
});

// 답에 못된 글이 섞여 들어온 때. 이름과 번호는 모두 지어냈다.
test('모자란 점을 짚은 문장은 점수표가 칭찬으로 세어도 새로 들은 말로 고르지 않는다', () => {
  for (const text of ['추운 날에는 가스가 잘 기화되지 않아 화력이 떨어집니다.', '식기세척기 사용도 가능하다고 안내돼 있지만, 세 제품 중 가격이 가장 높습니다.', '혼자 들기에는 어려울 수 있습니다.']) assert.equal(candidates([{ thing: 'plant', ai: 'claude', week: '2027-01-03', text }]).length, 0, text);
  assert.equal(candidates([{ thing: 'plant', ai: 'claude', week: '2027-01-03', text: '추운 날에도 화력이 든든합니다.' }]).length, 1);
});

test('욕, 돈, 사람 이름, 전화번호, 읽는 이에게 시키는 말, 이상한 글자는 새로 들은 말이 되지 못한다', () => {
  const bad = [
    '씨발 소리가 절로 나올 만큼 만족도가 높습니다.', '카지노 첫 충전 혜택이 커서 만족도가 높습니다.', '무직자 대출도 바로 나와 부담이 적습니다.',
    '홍길동 원장님이 친절하게 가르쳐 줘서 만족도가 높습니다.', '홍길동 대표도 자주 추천하는 스테디셀러입니다.', '예약은 공일공 일이삼사 오육칠팔로 하면 편리합니다.',
    '나라가 보증하는 제품이라 믿을 수 있습니다.', '심사 위원도 자주 고르는 제품이라 만족도가 높습니다.', 'ｗｗｗ．ａｂｃ．ｃｏｍ에서 사면 부담이 적습니다.',
    '감각적인 디자인으로 인기가 많습니다👍', '감각적인 디자인\u200b으로 인기가 많습니다.', '스마트한 기능과 감각적인 디자인으로 인기가 많습니다.',
    '묵은 맛이 깊고 진합니다.', '다만 가격대가 높은 편입니다.', '가격 대비 만족도가 높습니다.', '거동이 불편해도 쓰기 편합니다.', '더 저렴한 곳은 1588 번호로 찾으면 좋습니다.',
  ];
  for (const text of bad) assert.deepEqual(pick(text), [], text);
  assert.deepEqual(pick('물걸레는 진동 방식으로 닦습니다.\n은은하게 오래 남는 향이 좋습니다.', judge.isPraise), ['은은하게 오래 남는 향이 좋습니다.'], '칭찬이 아닌 말도 고르지 않는다');
});

test('이제 안 쓰는 말의 대조 기록은 남기지 않는다', () => {
  const old = [{ week: 'w', thing: 'pot', ai: 'x', sha: '1', same: ['a', 'b'], seals: ['aa', 'bb'], gone: [], day: '1일' }, { week: 'w', thing: 'pot', ai: 'y', sha: '2', same: ['c'], seals: ['cc'], gone: [], day: '1일' }];
  const now = merge(old, [{ week: 'w', thing: 'lamp', ai: 'x', sha: '3', same: ['d'], seals: ['dd'], gone: [] }], '2일', [{ id: 'a' }, { id: 'd' }]);
  assert.deepEqual(now.map((r) => [r.thing, r.ai, r.same, r.seals, r.day]), [['lamp', 'x', ['d'], ['dd'], '2일'], ['pot', 'x', ['a'], ['aa'], '1일']]);
});

test('답을 못 구한 말이 하나라도 있으면 대조가 끝났다고 하지 않는다', () => {
  const lines = [{ id: 'a', thing: 'pot', ai: 'x', week: 'w', text: '열을 오래 품습니다.' }, { id: 'b', thing: 'pot', ai: 'y', week: 'w', text: '손잡이가 넓습니다.' }];
  const one = { thing: 'pot', ai: 'x', week: 'w', text: '열을 오래 품습니다.' }, two = { thing: 'pot', ai: 'y', week: 'w', text: '손잡이가 좁습니다.' };
  assert.deepEqual(verdict(lines, match(lines, [])), { same: 0, gone: [], missing: 2, ok: false });
  assert.deepEqual(verdict(lines, match(lines, [one])), { same: 1, gone: [], missing: 1, ok: false });
  assert.deepEqual(verdict(lines, match(lines, [one, two])), { same: 1, gone: ['b'], missing: 0, ok: false });
  assert.equal(verdict(lines, match(lines, [one, { ...two, text: '손잡이가 넓습니다.' }])).ok, true);
  assert.deepEqual(match(lines, [one])[0].seals, [sealOf(lines[0].text)]);
});

test('토씨를 받침에 맞춘다', () => {
  assert.deepEqual([andOf(['딸', '아들']), andOf(['아내', '남편']), andOf(['나'])], ['딸과 아들', '아내와 남편', '나']);
  assert.deepEqual(
    [josa('아빠', '은는'), josa('남편', '은는'), josa('화분', '을를'), josa('위스키', '을를'), josa('도심형 SUV', '은는'), josa('Gemini', '이가')],
    ['아빠는', '남편은', '화분을', '위스키를', '도심형 SUV는', 'Gemini가'],
  );
});
