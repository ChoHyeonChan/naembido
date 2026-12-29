// data/ 를 읽고 쓰는 자리. week.mjs 와 check.mjs 가 같이 쓴다.
import fs from 'node:fs';

const at = (p) => new URL(`../data/${p}`, import.meta.url);
export const read = (p, other) => (fs.existsSync(at(p)) ? JSON.parse(fs.readFileSync(at(p), 'utf8')) : other);
export const write = (p, value) => fs.writeFileSync(at(p), `${JSON.stringify(value, null, 1)}\n`);
export const list = (dir) => fs.readdirSync(at(`${dir}/`)).filter((f) => f.endsWith('.json')).sort();

export const things = read('things.json');
export const ais = read('ais.json');
export const picked = read('lines.json');
// AI 가 되물은 말 가운데 사람에게 그대로 물어도 되는 것
export const asks = read('asks.json');
// 물건이 아니라 부모님을 두고 물은 질문 하나. 따로 센다.
export const care = read('care.json');
export const freshLines = () => list('fresh').flatMap((f) => read(`fresh/${f}`));

const asked = [...things, care];
const thingOf = new Map(asked.map((t) => [t.question, t.id]));
const rank = (all) => new Map(all.map((r, i) => [r.id, i]));
const thingRank = rank(asked), aiRank = rank(ais);

// 모델 이름은 판이 바뀔 때마다 조금씩 달라진다. 처음 보는 이름이면 앞부분만 보고 어느 AI 인지 안다.
const FAMILY = [['claude-', 'claude'], ['gemini-', 'gemini'], ['gpt-', 'chatgpt']];
const exact = (model) => ais.find((a) => a.model === model)?.id;
export const aiOf = (model) => exact(model) ?? FAMILY.find(([head]) => model.startsWith(head))?.[1];

// 빌린 말을 적는 글꼴은 쓰는 글자만 남긴 조각이다. 거기 없는 글자가 든 말은 새로 들은 말로 고르지 않는다. 낫표는 설명 글꼴이 대신 그린다.
const fonts = JSON.parse(fs.readFileSync(new URL('../public/fonts/fonts.json', import.meta.url), 'utf8'));
const drawn = fonts.filter((f) => f.weight === 800).flatMap((f) => f.range.split(',').map((r) => r.slice(2).split('-').map((h) => parseInt(h, 16))));
export const fits = (text) => [...text].every((c) => '「」'.includes(c) || drawn.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b));

export const today = () => new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);

export { resting } from '../src/lib/rest.js';

// 질문과 모델 이름을 이 사이트의 이름으로 바꾸고, 답이 어떤 차례로 와도 같은 파일이 나오게 세운다.
// 같은 자리의 답이 두 번 오면 하나만 세고(이름이 정확한 모델 먼저), 아직 안 온 날짜가 적힌 답은 버린다.
export function known(raw) {
  const book = new Map();
  for (const a of raw) {
    const thing = thingOf.get(a.question), ai = aiOf(a.model);
    const at = `${a.week}/${thing}/${ai}`;
    if (!thing || !ai || a.week > today() || (book.has(at) && !exact(a.model))) continue;
    book.set(at, { ...a, thing, ai });
  }
  return [...book.values()].sort((a, b) => thingRank.get(a.thing) - thingRank.get(b.thing) || aiRank.get(a.ai) - aiRank.get(b.ai));
}

// 시험용으로 받아 둔 답 : [{ slug, model, week, t, names }]
export const fromFile = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).map((a) => ({ question: a.slug, model: a.model, week: a.week, text: a.t, names: a.names ?? [] }));
