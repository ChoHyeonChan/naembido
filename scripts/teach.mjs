// 판정한 문장에서 글자 조각 점수표를 배운다.
//   node scripts/teach.mjs 판정.json          따로 떼어 둔 문장으로 시험만 본다
//   node scripts/teach.mjs 판정.json --pick   교차 검증으로 값을 다시 고른다
//   node scripts/teach.mjs 판정.json --write  data/praise.json 으로 적는다
//   node scripts/teach.mjs 판정.json --write lend.json   사람에게 빌려줄 만한 말의 점수표를 같은 방법으로 배운다
// 판정.json : [{ s: 문장, y: 1 칭찬 | 0 아님, set: 'train' | 'test' }]
// GenRank 답의 문장을 한꺼번에 다시 싣지 않으려고 판정 묶음은 저장소에 넣지 않았다.
import fs from 'node:fs';
import { pieces } from '../src/weekly/praise.js';

const [file, flag, into = 'praise.json'] = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
const train = rows.filter((r) => r.set === 'train');
const test = rows.filter((r) => r.set === 'test');

function learn(data, { size, seen, pull }) {
  const count = new Map();
  const bags = data.map((r) => [...pieces(r.s, size)]);
  for (const bag of bags) for (const p of bag) count.set(p, (count.get(p) ?? 0) + 1);
  const names = [...count].filter(([, n]) => n >= seen).map(([p]) => p);
  const at = new Map(names.map((p, i) => [p, i]));
  const x = bags.map((bag) => Uint32Array.from(bag.map((p) => at.get(p)).filter((i) => i !== undefined)));
  const y = data.map((r) => r.y);

  // 로지스틱 회귀. 가중치를 0 쪽으로 당기는 힘이 pull 이다.
  let w = new Float64Array(names.length), b = 0;
  let vw = w.slice(), vb = 0;
  const widest = Math.max(...x.map((bag) => bag.length));
  const step = 1 / (pull + (data.length * (widest + 1)) / 4 / 12);
  for (let t = 1; t <= 600; t++) {
    const gw = new Float64Array(names.length);
    let gb = 0;
    for (let i = 0; i < x.length; i++) {
      let z = vb;
      for (const j of x[i]) z += vw[j];
      const d = 1 / (1 + Math.exp(-z)) - y[i];
      gb += d;
      for (const j of x[i]) gw[j] += d;
    }
    const keep = (t - 1) / (t + 2);
    const nw = new Float64Array(names.length);
    for (let j = 0; j < nw.length; j++) nw[j] = vw[j] - step * (gw[j] + pull * vw[j]);
    const nb = vb - step * gb;
    for (let j = 0; j < nw.length; j++) vw[j] = nw[j] + keep * (nw[j] - w[j]);
    vb = nb + keep * (nb - b);
    w = nw; b = nb;
  }
  return { base: b, size, weights: Object.fromEntries(names.map((p, i) => [p, w[i]])) };
}

function grade(model, data) {
  let hit = 0, over = 0, miss = 0;
  for (const r of data) {
    let z = model.base;
    for (const p of pieces(r.s, model.size)) z += model.weights[p] ?? 0;
    if (z > 0 && r.y) hit++; else if (z > 0) over++; else if (r.y) miss++;
  }
  return { hit, over, miss };
}
const show = ({ hit, over, miss }) => `맞게 셈 ${hit}, 잘못 셈 ${over}, 놓침 ${miss} | 정밀도 ${(hit / (hit + over)).toFixed(3)} 재현율 ${(hit / (hit + miss)).toFixed(3)} F ${((2 * hit) / (2 * hit + over + miss)).toFixed(3)}`;

// 교차 검증(--pick)으로 고른 값. 한 글자부터 세 글자까지, 세 번 이상 나온 조각만 쓴다.
let best = { size: [1, 3], seen: 3, pull: 3 };
if (flag === '--pick') {
  const results = [];
  for (const size of [[2, 3], [2, 4], [1, 3]]) for (const pull of [3, 10]) {
    const c = { size, seen: 3, pull }, sum = { hit: 0, over: 0, miss: 0 };
    for (let k = 0; k < 5; k++) {
      const g = grade(learn(train.filter((_, i) => i % 5 !== k), c), train.filter((_, i) => i % 5 === k));
      for (const key in sum) sum[key] += g[key];
    }
    console.log(JSON.stringify(c), '교차 검증', show(sum));
    results.push({ c, f: (2 * sum.hit) / (2 * sum.hit + sum.over + sum.miss) });
  }
  best = results.sort((a, b) => b.f - a.f)[0].c;
}
const model = learn(train, best);
const result = grade(model, test);
console.log('고른 값', JSON.stringify(best), '배운 문장', train.length, '조각', Object.keys(model.weights).length);
console.log('시험', test.length, '문장', show(result));

if (flag === '--write') {
  const weights = Object.fromEntries(Object.entries(model.weights)
    .map(([p, v]) => [p, Number(v.toFixed(4))]).filter(([, v]) => Math.abs(v) >= 0.0005).sort(([a], [b]) => (a < b ? -1 : 1)));
  fs.writeFileSync(new URL(`../data/${into}`, import.meta.url), JSON.stringify({
    base: Number(model.base.toFixed(4)), size: model.size,
    learned: train.length, tested: test.length, ...result, weights,
  }));
  console.log(`적음 : data/${into}`);
}
