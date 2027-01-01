// 데이터 파일을 읽어 쪽마다 쓰는 값으로 묶는다. 빌드와 시험이 같이 쓴다.
import fs from 'node:fs';
import { POT } from './lib/head.js';
import { dayName } from './lib/html.js';
import { encodeLetter } from './lib/letter.js';
import { lunarMonths, ms } from './lib/lunar.js';
import { compareAsks } from './weekly/ask.js';
import { compareStay } from './weekly/stay.js';

const root = new URL('../', import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(new URL(`data/${p}`, root), 'utf8'));
const all = (dir) => fs.readdirSync(new URL(`data/${dir}/`, root)).filter((f) => f.endsWith('.json')).sort().map((f) => read(`${dir}/${f}`));
const byId = (rows, what) => {
  const map = new Map(rows.map((r) => [r.id, r]));
  return (id) => {
    if (!map.has(id)) throw new Error(`${what} 에 없는 id : ${id}`);
    return map.get(id);
  };
};

// weeks 는 시험에서 지어낸 주를 넣어 볼 때만 준다.
export function siteData({ siteUrl, today, v = 'dev', repo = '', weeks = all('weeks') }) {
  const ais = read('ais.json'), lines = read('lines.json'), asks = read('asks.json');
  // 기계가 골라 온 새 말. 사람이 읽고 받는 사람(to)을 적어 두면 그 사람에게만, 안 적은 말은 모두에게 내놓는다.
  const fresh = all('fresh').flat().map((l) => ({ ...l, to: l.to ?? [] }));
  // 큰 숫자는 답이 제대로 모인 최근 주에서 읽는다. 물건 하나만 다시 잰 주나 답이 덜 온 주가 껴도 흔들리지 않는다.
  // 답이 다 왔어도 「답변을 드릴 수 없습니다」뿐인 주가 있을 수 있어, 여섯 곳이 다 답했는지와 칭찬 수도 본다.
  const most = Math.max(...weeks.map((w) => w.answers));
  const full = weeks.filter((w) => w.answers >= most * 0.8 && Object.keys(w.ais).length === ais.length && Object.values(w.ais).every((a) => a.sentences) && w.praise >= w.answers);
  if (!full.length) throw new Error('첫 화면에 쓸 만큼 답이 모인 주가 없다');
  const latest = full.at(-1), before = full.at(-2);
  // 잰 주(일요일부터 이레)가 지나면 「이번 주」라고 하지 않는다. 그때는 GenRank.com 의 질문 쪽에도 다음 주의 답이 떠 있다.
  const live = ms(today) - ms(latest.week) < 7 * 86_400_000 ? latest.week : '';
  const when = (week) => (week === live ? '이번 주' : `${dayName(week)} 주`);
  const count = (id) => {
    const w = [latest, ...weeks.toReversed()].find((x) => x.things[id]);
    if (!w) throw new Error(`센 적 없는 물건 : ${id}`);
    const c = w.things[id];
    return { ...c, week: w.week, when: when(w.week), asked: Object.keys(c.by).length, praised: Object.values(c.by).filter(Boolean).length };
  };
  // 제목은 물건 둘의 수를 한 문장에 적는다. 무쇠냄비와 같은 주에 센 수만 달아 둔다.
  const side = weeks.find((w) => w.week === count(POT).week).things;
  const things = read('things.json').map((t) => ({ ...t, praise: side[t.id]?.praise ?? 0, asked: Object.keys(side[t.id]?.by ?? {}).length }));
  const people = read('people.json').map((p) => ({ ...p, said: latest.folks[p.id] ?? 0 }));
  // 방끼리 견주는 비율은 같은 주에 잰 물건으로만 낸다. 이번에 안 잰 물건은 선반에만 둔다.
  const rooms = read('rooms.json').map((r) => {
    const now = r.things.filter((id) => latest.things[id]);
    const all = (now.length ? now : r.things).map(count);
    const praise = all.reduce((n, c) => n + c.praise, 0), sentences = all.reduce((n, c) => n + c.sentences, 0);
    return { ...r, counted: all.length, praise, sentences, rate: Math.round((100 * praise) / sentences) };
  });
  // AI 가 되물은 말. 큰 숫자와 같은 주의 것을 쓰고, 이레 앞 주가 있으면 견준다.
  const books = all('asks'), book = books.find((b) => b.week === latest.week), last = book && books.find((b) => ms(book.week) - ms(b.week) === 7 * 86_400_000);
  // 여섯 AI 의 칭찬이 한 주 뒤에 얼마나 남았는지도 같은 두 주로 본다.
  const stays = all('stay'), [was, is] = [last?.week, latest.week].map((week) => stays.find((b) => b.week === week));
  const year = Number(today.slice(0, 4));
  const base = new URL(siteUrl).pathname;
  // 다 쓴 보기 한 장. 이름과 사연은 지어냈고, 받는 화면에 그렇게 적는다. 날짜까지 묶어 두어 주소가 늘 같다.
  const sample = { call: '', text: '', day: ms('2026-12-27'), ...read('sample.json') };
  sample.lines ??= people.find((p) => p.id === sample.to).first;
  const sampleHash = encodeLetter(sample, people.map((p) => p.id));
  return {
    siteUrl, base, sample: `${base}r/${sample.to}/#${sampleHash}`, sampleTo: sample.to, sampleHash, today, v, repo, preload: '',
    things, ais, lines, asks, asked: book && { ...book, before: last?.week, ...(last && compareAsks(last, book)) }, stay: was && is ? { before: was.week, week: is.week, ...compareStay(was, is) } : null, fresh, people, rooms, days: read('days.json'), praise: read('praise.json'), judged: read('judged.json'), care: read('care.json'), areas: read('areas.json'), parents: read('parents.json'), seen: read('seen.json'), keeper: read('keeper.json'),
    weeks, full, latest, before, week: latest.week, live, now: when(latest.week), months: lunarMonths(year - 1, year + 7),
    shown: [...people].sort((a, b) => a.place - b.place),
    ask: byId(asks, 'asks.json'), thing: byId(things, 'things.json'), ai: byId(ais, 'ais.json'), line: byId([...lines, ...fresh], 'lines.json'), person: byId(people, 'people.json'),
    count, isFresh: (l) => fresh.includes(l),
  };
}

// 화면이 받아 가는 말 창고. 쓰는 데 필요한 것만 담는다.
export const warehouse = (d) => ({
  week: d.week, answers: d.latest.answers,
  people: d.people.map(({ place, ...p }) => p),
  things: d.things.map(({ id, name, question, ask, praise, asked }) => ({ id, name, question, ask, praise, asked })),
  ais: d.ais.map(({ id, name, card }) => ({ id, name, card })),
  lines: [...d.lines, ...d.fresh.map((l) => ({ ...l, fresh: 1 }))],
  asks: d.asks,
});
