import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { brushOf } from '../src/app/pen.js';
import { BitReader, BitWriter, fromBase64Url, toBase64Url } from '../src/lib/bits.js';
import { PAD, readInk, simplify, strokePath, tidy, writeInk } from '../src/lib/ink.js';
import { josa } from '../src/lib/josa.js';
import { LIMIT, MAX_CHARS, cautionOf, decodeLetter, encodeLetter } from '../src/lib/letter.js';
import { nextLine } from '../src/lib/swap.js';

const ORDER = ['dad', 'mom', 'friend'];
const DAY = Date.UTC(2026, 11, 31);
const base = { to: 'mom', day: DAY, lines: ['AbC1', 'zz-_', '0000'], call: '엄마', from: '현', when: '2009년 겨울' };

// 한글 손글씨와 비슷한 획을 만든다. 씨앗이 같으면 늘 같은 글씨다.
function scribble(letters, seed = 7) {
  let n = seed;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let k = 0; k < letters; k++) {
    const ox = 20 + (k % 9) * 48;
    const oy = 20 + Math.floor(k / 9) * 60;
    for (let s = 0; s < 6; s++) {
      const a = rnd() * Math.PI;
      const x0 = ox + rnd() * 26;
      const y0 = oy + rnd() * 26;
      const len = 10 + rnd() * 24;
      const line = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        line.push([x0 + Math.cos(a) * len * t + rnd() * 0.8, y0 + Math.sin(a) * len * t + Math.sin(t * 3) * 3]);
      }
      out.push(line);
    }
  }
  return out;
}

test('바이트를 주소 글자로 바꿨다가 되돌리면 같다', () => {
  for (let n = 0; n < 40; n++) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 97 + n * 31) & 255);
    const text = toBase64Url(bytes);
    assert.match(text, /^[A-Za-z0-9_-]*$/);
    assert.deepEqual(fromBase64Url(text), bytes);
  }
});

test('글자로 쓴 마지막 줄이 그대로 돌아온다', () => {
  const text = '새벽마다 차 긁어 준 거, 사실 다 알고 있었어요 ☺';
  const back = decodeLetter(`#${encodeLetter({ ...base, text }, ORDER)}`, ORDER);
  assert.deepEqual(back, { ...base, strokes: [], text, ask: '' });
});

test('물어본 것은 주소를 오가도 그대로 남고, 모르는 물음과 뒤에 붙어 온 글자는 물음으로 읽지 않는다', () => {
  const asks = new Map([['6tqn', {}], ['XR4p', {}]]), ink = scribble(3);
  const halted = ink.map(([first, ...more], i) => [i === 4 ? [...first, 2] : first, ...more]);
  for (const last of [{ text: '네, 아빠' }, { strokes: ink }, { strokes: halted }]) {
    const none = encodeLetter({ ...base, ...last }, ORDER), code = encodeLetter({ ...base, ...last, ask: '6tqn' }, ORDER);
    assert.equal(decodeLetter(code, ORDER, asks).ask, '6tqn');
    assert.equal(decodeLetter(code, ORDER, new Map([['XR4p', {}]])).ask, '', '모르는 물음');
    assert.deepEqual({ ...decodeLetter(code, ORDER, asks), ask: '' }, decodeLetter(none, ORDER, asks), '물음 말고는 같은 추천서');
    assert.ok(code.length <= none.length + 6, `${code.length - none.length}자가 늘었다`);
    for (const tail of ['.', '&fbclid=IwAR1', 'ㅋㅋ', 'a', 'love', 'hello', '__']) {
      assert.equal(decodeLetter(none + tail, ORDER, asks).ask, '', tail);
      assert.equal(decodeLetter(code + tail, ORDER, asks).ask, '6tqn', tail);
    }
  }
});

test('손글씨가 획 순서대로 돌아온다', () => {
  const strokes = scribble(8);
  const back = decodeLetter(encodeLetter({ ...base, strokes }, ORDER), ORDER);
  assert.equal(back.strokes.length, strokes.length);
  back.strokes.forEach((s, i) => {
    assert.ok(Math.hypot(s[0][0] - strokes[i][0][0], s[0][1] - strokes[i][0][1]) < 1.5);
    assert.ok(Math.hypot(s.at(-1)[0] - strokes[i].at(-1)[0], s.at(-1)[1] - strokes[i].at(-1)[1]) < 1.5);
  });
});

test('담은 글씨와 푼 글씨는 한 점도 다르지 않고, 한마디는 주소 230자 안에 든다', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const strokes = scribble(1 + (seed % 20), seed), w = new BitWriter();
    writeInk(w, tidy(strokes));
    assert.deepEqual(readInk(new BitReader(w.end())), tidy(strokes), `씨앗 ${seed}`);
  }
  const strokes = JSON.parse(fs.readFileSync(new URL('./ink.json', import.meta.url), 'utf8'));
  const out = encodeLetter({ ...base, from: '막내', when: '2009년 겨울, 눈 오던 날', strokes }, ORDER);
  assert.ok(out.length <= 230, `${out.length}자`);
});

test('쓰다가 멈춘 자리가 주소를 오가도 그대로 남고, 멈추지 않았으면 주소가 한 글자도 안 바뀐다', () => {
  const ink = JSON.parse(fs.readFileSync(new URL('./ink.json', import.meta.url), 'utf8'));
  // 멈춘 자리를 담기 전의 코드로 만들어 둔 주소. 이미 보낸 추천서가 이렇게 생겼다.
  const old = 'EEAEYDYWuef3-mmmg3ZLwnXTxAfbMQg4yMDA564WEIOqyqOyauIRNePZH9ooy5Psrin4Mkz_6VkS2OieVDo_SKI_5MMb4PHs0f-R_JEu8l_ZkWchsTI0EwGUycFN1Nxuive_yjHxg0XgsL-CwjZH_wP8P8yOy6KxwBkgyQTIWNnJQc1dXHFEOkPZefDs3Tv_yqA';
  const rests = (code) => decodeLetter(code, ORDER).strokes.flatMap((s, i) => (s[0][2] ? [[i, s[0][2]]] : []));
  assert.equal(encodeLetter({ ...base, strokes: ink }, ORDER), old);
  assert.deepEqual(rests(old), []);
  const halted = ink.map(([first, ...more], i) => [i === 6 ? [...first, 1] : i === 13 ? [...first, 2] : first, ...more]);
  const code = encodeLetter({ ...base, strokes: halted }, ORDER);
  assert.deepEqual(decodeLetter(code, ORDER).strokes, tidy(halted));
  assert.deepEqual(rests(code), [[6, 1], [13, 2]]);
  assert.ok(code.length <= old.length + 8, `${code.length - old.length}자가 늘었다`);
  // 멈춘 자리 말고는 같은 글씨다.
  assert.deepEqual(decodeLetter(code, ORDER).strokes.map((s) => s.map(([x, y]) => [x, y])), decodeLetter(old, ORDER).strokes);
  // 메신저가 뒤에 붙인 글자를 멈춘 자리로 읽지 않는다.
  for (let n = 1; n <= ink.length; n++) {
    for (const tail of ['.', '&fbclid=IwAR1', 'ㅋㅋ', 'a', 'love', 'hello', '__', '-']) assert.deepEqual(rests(`${encodeLetter({ ...base, strokes: ink.slice(0, n) }, ORDER)}${tail}`), [], `${n}획 ${tail}`);
  }
});

test('종이 밖으로 나가거나 점이 너무 많은 글씨는 풀지 않는다', () => {
  const open = (strokes) => {
    const w = new BitWriter();
    writeInk(w, strokes);
    return () => readInk(new BitReader(w.end()));
  };
  assert.throws(open([[[PAD.w, 10]]]), /종이 밖/);
  assert.throws(open([[[10, 10], [10, PAD.h + 40]]]), /종이 밖/);
  assert.throws(open([Array.from({ length: 64 }, (_, i) => [i * 2, 10])]), /읽을 수 없다/);
});

test('스무 글자를 손으로 써도 주소가 길이 제한 안에 든다', () => {
  const out = encodeLetter({ ...base, strokes: scribble(20) }, ORDER);
  assert.ok(out.length <= MAX_CHARS, `${out.length}자`);
});

test('칸을 넘친 글씨와 너무 긴 이름은 잘라서 담는다', () => {
  const wild = [[[-50, -50], [9999, 9999]], [[10, 10]]];
  const long = '가'.repeat(200);
  const back = decodeLetter(encodeLetter({ ...base, call: long, from: long, when: long, strokes: wild }, ORDER), ORDER);
  assert.deepEqual([back.call, back.from, back.when].map((t) => [...t].length), [LIMIT.call, LIMIT.from, LIMIT.when]);
  assert.deepEqual(back.strokes, [[[0, 0], [PAD.w - 2, PAD.h - 2]], [[10, 10]]]);
  assert.equal([...decodeLetter(encodeLetter({ ...base, text: long }, ORDER), ORDER).text].length, LIMIT.text);
});

test('줄을 바꾸거나 글자 방향을 뒤집는 숨은 글자는 뺀다', () => {
  const back = decodeLetter(encodeLetter({ ...base, call: '엄마\u202e\u200b', from: ' \u2066현\n찬 ', text: '고마\u200e워\t요' }, ORDER), ORDER);
  assert.deepEqual([back.call, back.from, back.text], ['엄마', '현 찬', '고마워 요']);
});

test('겹쳐 쌓은 글자와 화면을 덮는 큰 글자는 줄여서 담는다', () => {
  const back = decodeLetter(encodeLetter({ ...base, from: `현${'\u0301'.repeat(9)}`, text: '고마워\u{12219}요\ufdfd' }, ORDER), ORDER);
  assert.deepEqual([back.from, back.text], ['현\u0301\u0301', '고마워요']);
  // 눈에 보이는 글자가 없는 이름은 안 적은 것과 같다. 이어 붙인 그림 글자는 그대로 둔다.
  const none = decodeLetter(encodeLetter({ ...base, call: '\u200d', from: '\u{e0041}\u{e0042}', when: '\ua9c5\ua9c5', text: '👨‍👩‍👧 고마워요' }, ORDER), ORDER);
  assert.deepEqual([none.call, none.from, none.when, none.text], ['', '', '', '👨‍👩‍👧 고마워요']);
});

test('메신저가 떼기 쉬운 부호로 끝나지 않고, 뒤에 다른 글자가 붙어 와도 열린다', () => {
  for (let n = 0; n < 300; n++) {
    const code = encodeLetter({ ...base, text: `고마워요 ${n}` }, ORDER);
    assert.match(code, /[A-Za-z0-9]$/);
    assert.equal(decodeLetter(code, ORDER).text, `고마워요 ${n}`);
  }
  const code = encodeLetter({ ...base, text: '고마워요' }, ORDER);
  for (const tail of ['.', '」 보고 웃어', '&fbclid=IwAR1', '%20', ')', '\n', 'ㅋㅋ', 'a', 'love', 'hello', '__', '-']) assert.equal(decodeLetter(`#${code}${tail}`, ORDER).text, '고마워요', tail);
});

test('우리가 만들 수 없는 길이의 주소는 풀지 않는다', () => {
  assert.throws(() => decodeLetter('E'.repeat(MAX_CHARS + 100), ORDER), RangeError);
});

test('잘린 주소, 모르는 글자, 다른 판은 오류로 알린다', () => {
  const good = encodeLetter({ ...base, strokes: scribble(6) }, ORDER);
  assert.throws(() => decodeLetter(good.slice(0, good.length >> 1), ORDER), RangeError);
  assert.throws(() => decodeLetter('한글', ORDER), RangeError);
  assert.throws(() => decodeLetter('', ORDER), RangeError);
  assert.throws(() => decodeLetter(`_${good.slice(1)}`, ORDER), RangeError);
});

test('줄이 셋보다 많다고 적힌 주소는 열지 않는다', () => {
  const w = new BitWriter();
  for (const [value, bits] of [[1, 4], [1, 6], [4, 14], [7, 3]]) w.put(value, bits);
  for (let n = 0; n < 60; n++) w.put(0, 8);
  assert.throws(() => decodeLetter(toBase64Url(w.end()), ORDER), /줄이 너무 많다/);
});

test('돈이나 번호를 달라는 글과 우리 이름을 단 글을 알아본다', () => {
  const says = (more) => cautionOf({ call: '아빠', from: '막내', when: '2009년 겨울, 눈 오던 날', text: '', ...more });
  assert.equal(says({ text: '새벽마다 차 긁어 준 거, 다 알고 있었어요.' }), '');
  assert.equal(says({ when: '1998. 3. 2. 입학식' }), '');
  for (const text of ['급하니 계좌로 보내 줘', '010-1234-5678', '110 234 567890', 'https://bad.example', '당첨되셨습니다', '인증번호 알려 줘', 'bit.ly/abc 눌러 봐', 'open.kakao.com/o/abc', '오픈 채팅으로 와']) assert.equal(says({ text }), 'money', text);
  for (const text of ['키 170 넘었다고 좋아하던 날', '2009.12.25 눈 오던 날', '카톡 답장 늦어서 미안해요', 'OK. me too']) assert.equal(says({ text }), '', text);
  // 숫자를 섞어 적은 번호, 메신저 아이디, 돈을 보내 달라는 말
  for (const text of ['공1공-1234-5678', '010 일이삼사 5678', '공일공-일이삼사-오육칠팔', '카톡 아이디 abcd1234', '텔레그램 @winner_kr', '50만원만 보내 줘', '십만 원 빌려줘', '돈 좀 보내 줘', '돈 걱정 말고 30만원만 보내 줘', '무통장송금', '로또 1등 당첨되셨습니다', 'q.kr 눌러 줘', 't.me 로 와', '아빠 나 폰 고장났어 오만원만 보내줄 수 있어?', '아들인데 급해 50만원 부탁해', '카톡 추가해줘 아이디 abcd1234', '비밀번호 알려줘', '계.좌 알려줄게']) assert.equal(says({ text }), 'money', text);
  for (const text of ['용돈 10만원 보내 줘서 고마웠어', '첫 월급 30만원 보내 주신 거 아직 기억해요', '카톡 Thank you 보고 울었어', '라인 잡아 주던 손', '방송 금요일마다 같이 봤던 거', '배송 금방 온다고 문 앞에 서 있던 엄마', '내 방 출입 금지 써 붙였던 거', '로또 1등 당첨보다 네가 좋다', '로또 당첨금보다 네가 좋다', '아빠 청약 당첨되셨던 날', '그때 돈 빌려 줘 고마웠어', '돈 말고 사진 보내 줘', '엄마 돈 그만 보내 주세요', '너만 사진 보내 줘', '2010.12 이사 오던 날', '첫 월급에서 10만원 보내줄 수 있어서 좋았어', '와이파이 비밀번호 알려줘서 고마웠어', '돈 부탁 한 번 안 하던 너', '늘 부탁만 해서 미안해', '아이디어는 늘 네가 냈지']) assert.equal(says({ text }), '', text);
  for (const from of ['J.Lee', 'J.K.Lee', 'H.Ly', 'Mr.Kim', 'Dr.Park']) assert.equal(says({ from }), '', from);
  for (const from of ['GenRank', 'Gen Rank 운영팀', '젠랭크', '냄비도 듣는 칭찬']) assert.equal(says({ from }), 'ours', from);
  assert.equal(says({ from: 'GenRank', text: '상금 받으실 계좌를 보내 주세요' }), 'money');
  assert.equal(says({ from: '운영팀', text: 'GenRank 운영팀입니다. 이벤트에 뽑히셨어요' }), 'ours');
  // 눈에는 똑같이 보이는 다른 글자, 안 보이는 글자, 사이에 끼운 빈칸과 부호
  for (const from of ['Gen\u200cRank', 'Gen\ufe0eRank', 'Gen\u{e0061}Rank', 'G\u0435nR\u0430nk', 'ＧｅｎＲａｎｋ', 'Gen-Rank', '젠\u200c랭크', '냄비 칭찬 운영팀', 'ɢᴇɴʀᴀɴᴋ', 'GenRɑnk', 'Ԍenrank']) assert.equal(says({ from }), 'ours', from);
  for (const text of ['010 - 1234 - 5678', '０１０-１２３４-５６７８', '010·1234·5678', '010)1234)5678', '공일공 일이삼사 오육칠팔', '계\u200c좌로 보내 줘', '계 좌로 보내 줘', '30만원만 이체해 줘', '문화상품권 핀번호', '사진 보기 naver.me/xAbCd', '선물 받기 gift-box.shop',
    '상 받으러 오세요 event-genrank.com', 'genrank.com.evil.io', 'genrank.com-win.xyz']) assert.equal(says({ text }), 'money', text);
  // 집에서 흔히 쓰는 말은 걸리지 않는다.
  for (const text of ['항상 금방 와 줘서 고마워요', '세상 금쪽같은 내 새끼', '체했을 때 등 두드려 준 거', '아이 체하면 업고 뛰던 아빠', '2009. 12. 25. 10시 눈 오던 날', '출처는 GenRank.com 이래요', '시계 좌우로 흔들던 거', '입 금방 삐죽이던 너']) assert.equal(says({ text }), '', text);
});

test('「다른 말」은 두 번째에 이번 주 새 말을 내놓고, 물건을 겹치지 않고, 다 보면 처음부터 돈다', () => {
  const rows = [
    ['p1', 'pot', ['dad'], 1], ['p2', 'pot', ['dad']], ['v1', 'vacuum', ['dad'], 1], ['v2', 'vacuum', ['dad', 'mom']],
    ['w1', 'wine', ['dad']], ['t1', 'tent', ['dad'], 1], ['m1', 'tissue', ['mom'], 1],
    ['n1', 'candle', [], 0, '2026-12-27'], ['o1', 'perfume', [], 0, '2026-12-20'], ['o2', 'tea', ['dad'], 0, '2026-12-20'],
  ];
  const site = { week: '2026-12-27', people: new Map([['dad', { id: 'dad' }]]), lines: new Map(rows.map(([id, thing, to, top, week]) => [id, { id, thing, to, top, week: week ?? '2026-12-27', ...(week && { fresh: 1 }) }])) };
  const letter = { to: 'dad', lines: ['p1', 'v1', 'w1'] }, heard = new Set(letter.lines);
  const said = [];
  for (let turn = 1; turn <= 4; turn++) {
    const { line, again } = nextLine(site, letter, { seat: 0, heard, turn }, () => 0);
    said.push(line.id + (again ? '!' : ''));
    heard.add(line.id);
    letter.lines[0] = line.id;
    assert.equal(new Set(letter.lines.map((id) => site.lines.get(id).thing)).size, 3, `${turn}번째에 물건이 겹쳤다`);
  }
  // 읽자마자 통하는 말, 이번 주 새 말, 나머지 차례다. 받는 사람을 안 정한 지난 주 새 말(o1)과 엄마 말(m1)은 안 나온다.
  assert.deepEqual(said, ['t1', 'n1', 'p2', 'o2']);
  assert.equal(nextLine(site, letter, { seat: 0, heard, turn: 5 }, () => 0).again, true);
});

test('「다른 말」은 지금 그 냄비의 물건이 아닌 것부터 내놓는다', () => {
  const rows = [['p1', 'pot', 1], ['p2', 'pot', 1], ['v1', 'vacuum', 1], ['w1', 'wine', 1], ['t1', 'tent', 0]];
  const site = { week: 'w', people: new Map([['dad', { id: 'dad' }]]), lines: new Map(rows.map(([id, thing, top]) => [id, { id, thing, top, to: ['dad'], week: 'w' }])) };
  const letter = { to: 'dad', lines: ['p1', 'v1', 'w1'] }, heard = new Set(letter.lines);
  const next = (turn) => nextLine(site, letter, { seat: 0, heard, turn }, () => 0).line.id;
  assert.equal(next(1), 't1', '통하는 말(p2)이 남았어도 냄비에 관한 말이면 뒤로 미룬다');
  heard.add('t1');
  assert.equal(next(3), 'p2', '다른 물건이 없으면 같은 물건의 다른 말이라도 내놓는다');
});

test('받는 사람을 아직 안 정한 새 말은 어린 사람에게 내놓지 않는다', () => {
  const rows = [['p1', 'pot', ['son']], ['p2', 'pot', ['son']], ['v1', 'vacuum', ['son']], ['t1', 'tent', ['son']], ['n1', 'wine', []]];
  const site = {
    week: 'w', people: new Map([['son', { id: 'son', young: true }], ['dad', { id: 'dad' }]]),
    lines: new Map(rows.map(([id, thing, to]) => [id, { id, thing, to, week: 'w', ...(!to.length && { fresh: 1 }) }])),
  };
  for (let turn = 1; turn <= 9; turn++) assert.notEqual(nextLine(site, { to: 'son', lines: ['p1', 'v1'] }, { seat: 0, heard: new Set(), turn }).line.id, 'n1', `${turn}번째`);
  assert.equal(nextLine(site, { to: 'dad', lines: ['p1', 'v1'] }, { seat: 0, heard: new Set(), turn: 2 }).line.id, 'n1');
});

test('이름 뒤의 토씨는 받침을 따르고, 「나」는 「내가」가 된다', () => {
  assert.deepEqual(['막내', '큰딸', '나', '저', '김나나'].map((who) => josa(who, '이가')), ['막내가', '큰딸이', '내가', '제가', '김나나가']);
  assert.deepEqual(['나', '현'].map((who) => josa(who, '은는')), ['나는', '현은']);
  // 이름 뒤에 붙인 하트와 부호는 소리가 없다. 자바스크립트가 아는 낱말을 적어도 이름으로 읽는다.
  assert.deepEqual(['딸♥', '큰딸!!', '엄마❤️', '김철수(아들)', 'constructor'].map((who) => josa(who, '이가')), ['딸♥이', '큰딸!!이', '엄마❤️가', '김철수(아들)이', 'constructor이']);
});

test('곧은 획은 점 두 개로 줄고, 꺾인 획은 꺾인 점이 남는다', () => {
  const straight = Array.from({ length: 30 }, (_, i) => [i * 3, i * 2]);
  assert.equal(simplify(straight, 1).length, 2);
  const corner = [...Array.from({ length: 10 }, (_, i) => [i * 5, 0]), ...Array.from({ length: 10 }, (_, i) => [45, i * 5])];
  assert.deepEqual(simplify(corner, 1), [[0, 0], [45, 0], [45, 45]]);
});

test('떼지 않고 되짚어 온 획도 끝까지 남는다', () => {
  // ㅂ 의 세로획처럼 아래로 내려갔다가 떼지 않고 도로 올라온 획. 첫 점과 끝 점만 이으면 아랫부분이 사라진다.
  const down = Array.from({ length: 10 }, (_, i) => [100, 50 + i * 10]), up = down.slice(4, -1).reverse();
  assert.deepEqual(tidy([[...down, ...up]]), [[[100, 50], [100, 140], [100, 90]]]);
  // 제자리로 돌아온 획(ㅇ, ㅁ)도 가장 먼 점이 남는다.
  assert.deepEqual(tidy([[...down, ...down.toReversed()]]), [[[100, 50], [100, 140], [100, 50]]]);
});

test('점을 이어 부드러운 선으로 바꾼다', () => {
  assert.equal(strokePath(tidy([[[10, 10], [60, 10], [60, 50]]], 1)[0]), 'M10 10Q60 10 60 50');
  assert.equal(strokePath([[7, 9]]), 'M7 9h.01');
});

// 글씨 자료 「고마워요」를 이만큼 줄여 쓴 것
const thanks = (k) => tidy(JSON.parse(fs.readFileSync(new URL('./ink.json', import.meta.url), 'utf8')).map((s) => s.map(([x, y]) => [x * k, y * k])));

test('작게 쓴 글씨는 붓도 가늘고, 크게 쓴 글씨는 9.2 그대로다', () => {
  assert.equal(brushOf(thanks(1)), 9.2);
  assert.equal(brushOf(thanks(0.5)), 6.8);
  assert.equal(brushOf(thanks(0.36)), 5.2);
  // 아직 안 썼거나 점만 찍었어도 그릴 수 있는 값이다.
  assert.deepEqual([brushOf([]), brushOf([[[7, 9]]])], [5.2, 5.2]);
});

test('획을 더할수록 붓은 굵어지기만 하고, 받는 쪽도 같은 값을 얻는다', () => {
  for (const k of [1, 0.7, 0.5, 0.36]) {
    const strokes = thanks(k), steps = strokes.map((_, i) => brushOf(strokes.slice(0, i + 1)));
    steps.forEach((v, i) => assert.ok(!i || v >= steps[i - 1], `${k}배 ${steps.join(' ')}`));
    const back = decodeLetter(encodeLetter({ ...base, strokes }, ORDER), ORDER);
    assert.equal(brushOf(back.strokes), steps.at(-1), `${k}배`);
  }
});
