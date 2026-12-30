// GenRank 답 묶음에서 이 사이트가 쓰는 숫자만 센다. 답 원문은 세고 나서 버리고, 두 물건 이상이 똑같이 들은 문장만 남긴다.
import { asksOf } from './ask.js';
import { sentences, unstar } from './praise.js';

// 답 전체에서 몇 번 나왔는지 세는 말. 사람에게 흔히 하는 말이 물건에게도 쓰이는지 보려고 골랐다.
export const WORDS = {
  감사: /감사/g, 고맙다: /고맙|고마[워웠운움]/g, 미안하다: /미안|죄송/g, 수고: /수고(?!양이)|애쓰|애썼/g, 칭찬: /칭찬/g,
  최고: /최고/g, 다만: /다만|(?<![가-힣])단,/g, 자랑: /자랑/g, 덕분: /덕분|(?<![언변])덕에/g, 부모님: /부모님/g, 가성비: /가성비/g,
};
// 추천서를 받을 사람들을 부르는 말. 열쇠는 data/people.json 의 id 다.
// 「담아내는」의 아내, 「딸기」의 딸, 「할아버지」의 아버지처럼 그 사람이 아닌 글자는 앞뒤를 보고 뺀다.
export const FOLKS = {
  dad: /아빠(?!다리)|(?<!할)아버[지님]/g, mom: /엄마|어머니|어머님/g, husband: /남편/g, wife: /(?<![가-힣])아내|와이프/g,
  friend: /(?<!여자 ?|남자 ?)친구/g, coworker: /동료/g, boss: /팀장/g, teacher: /선생님/g, junior: /신입(?!생)/g, sibling: /(?<![이노운활])동생/g,
  partner: /(?<!장)애인|(?<!자)연인(?!원)|(?:여자|남자) ?친구/g, daughter: /(?<![가-힣])딸(?!기|깍|꾹|랑이|려|린| 수| 때)/g, son: /(?<![가-힣])아들/g,
  grandma: /할머니|할머님/g, grandpa: /할아버지|할아버님/g, student: /제자(?!리)/g, grandchild: /손주|손자(?!국)|손녀/g,
};
const LOVED = /사랑받/g;
// 물건마다, AI 마다 따로도 세는 말
const OF_THING = ['최고', '가성비', '부모님'], OF_AI = ['최고', '다만'];
const hits = (text, re) => (text.match(re) ?? []).length;
const zero = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));
const tight = (text) => text.replaceAll(' ', '').toLowerCase();

// 두 물건이 글자까지 똑같이 들은 문장. 띄어쓰기와 문장부호는 보지 않는다.
// 점수표는 띄어쓰기에 따라 다르게 볼 때가 있다. 그래서 한데 놓고 견준 뒤, 한 번이라도 칭찬으로 셌으면 칭찬으로 친다.
// rows : [[물건, 문장, 칭찬인가, AI]] → [{ text, things: Set, ais: Set, times, good }], 많은 물건이 들은 것부터
const letters = (text) => text.replace(/[^가-힣a-z0-9]/gi, '').toLowerCase();
function shared(rows) {
  const book = new Map();
  for (const [thing, text, good, ai] of rows) {
    const key = letters(text), r = book.get(key) ?? { text: unstar(text), things: new Set(), ais: new Set(), times: 0, good: false };
    r.things.add(thing);
    r.ais.add(ai);
    r.times += 1;
    r.good ||= good;
    book.set(key, r);
  }
  return [...book.values()].filter((r) => r.things.size > 1).sort((a, b) => b.things.size - a.things.size || b.times - a.times);
}

// answers : [{ thing, ai, model, week, text, names }], names 는 그 답에 나온 상표와 가게 이름이다.
// → 주마다 하나씩 { week, answers, sentences, praise, named, words, folks, loved, things, ais, thanks, care, twins }
// twins 는 두 물건이 똑같이 들은 문장이다. praise 칭찬 몇 가지, rest 칭찬이 아닌 문장 몇 가지, times 그 문장이 나온 횟수, most 가장 많은 물건이 들은 문장(ais 는 그 말을 쓴 AI), said 칭찬이 아니라고 센 그 문장들. 점수표가 놓친 칭찬이 섞이지 않았는지 사람이 읽어 본다.
export function measure(answers, judge) {
  const weeks = new Map(), heard = new Map();
  for (const a of answers) {
    if (!weeks.has(a.week)) {
      weeks.set(a.week, {
        week: a.week, answers: 0, sentences: 0, praise: 0, named: 0,
        words: zero(Object.keys(WORDS)), folks: zero(Object.keys(FOLKS)), loved: {}, things: {}, ais: {}, thanks: [],
      });
      heard.set(a.week, []);
    }
    const w = weeks.get(a.week);
    // 부모님을 두고 물은 질문 하나는 물건과 섞지 않고 따로 센다.
    if (a.thing === 'care') {
      w.care ??= { answers: 0, 부모님: 0, 고맙다: 0, dad: 0, mom: 0 };
      w.care.answers += 1;
      for (const word of ['부모님', '고맙다']) w.care[word] += hits(a.text, WORDS[word]);
      for (const who of ['dad', 'mom']) w.care[who] += hits(a.text, FOLKS[who]);
      continue;
    }
    const all = sentences(a.text);
    const good = all.filter(judge.isPraise);
    heard.get(a.week).push(...all.map((s) => [a.thing, s, good.includes(s), a.ai]));
    // 상표나 가게 이름을 부르며 한 칭찬
    const names = (a.names ?? []).map(tight).filter((n) => [...n].length >= 2);
    const named = good.filter((s) => names.some((n) => tight(s).includes(n))).length;
    const thing = (w.things[a.thing] ??= { sentences: 0, praise: 0, by: {}, ...zero(OF_THING) });
    const ai = (w.ais[a.ai] ??= { model: a.model, answers: 0, sentences: 0, praise: 0, ...zero(OF_AI), 사랑받: 0, asks: 0 });
    w.answers += 1;
    ai.answers += 1;
    w.named += named;
    for (const box of [w, thing, ai]) {
      box.sentences += all.length;
      box.praise += good.length;
    }
    thing.by[a.ai] = good.length;
    for (const [word, re] of Object.entries(WORDS)) w.words[word] += hits(a.text, re);
    for (const [who, re] of Object.entries(FOLKS)) w.folks[who] += hits(a.text, re);
    for (const word of OF_THING) thing[word] += hits(a.text, WORDS[word]);
    for (const word of OF_AI) ai[word] += hits(a.text, WORDS[word]);
    const loved = hits(a.text, LOVED);
    if (loved) w.loved[a.thing] = (w.loved[a.thing] ?? 0) + loved;
    ai.사랑받 += loved;
    // 우리에게 되물은 답
    ai.asks += asksOf(a.text).length > 0;
    // 「감사」가 어느 물건을 권한 답에 나왔는지만 적는다. 문장은 남기지 않는다.
    for (let n = hits(a.text, WORDS.감사); n > 0; n--) w.thanks.push({ thing: a.thing, ai: a.ai });
  }
  for (const [week, rows] of heard) {
    const twins = shared(rows), rest = twins.filter((r) => !r.good);
    weeks.get(week).twins = { praise: twins.length - rest.length, rest: rest.length, times: rest.reduce((n, r) => n + r.times, 0), most: rest[0] ? { text: rest[0].text, things: [...rest[0].things], ais: [...rest[0].ais] } : null, said: rest.map((r) => r.text) };
  }
  return [...weeks.values()].sort((a, b) => (a.week < b.week ? -1 : 1));
}
