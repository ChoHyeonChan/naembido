// 그림으로 저장 : 화면의 탑과 같은 것을 캔버스에 그린다. 카톡 미리보기 그림도 이 코드로 만든다.
import { aiName, dayName } from '../lib/html.js';
import { PAD } from '../lib/ink.js';
import { FLOWERS } from '../lib/tower.js';
import { base } from './env.js';
import { PEN, brushOf, drawStroke, inkHeight, smooth } from './pen.js';

const C = Object.fromEntries(['wall', 'wall-low', 'red', 'red-dark', 'ink', 'white'].map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim()]));
const DOT = '#8FB0A3';

const picture = (path) => new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => fail(new Error(`그림을 못 받았다: ${path}`));
  img.src = `${base}${path}`;
});
const pot = (name) => picture(`pots/${name}.webp`);
const thing = (id) => picture(`art/${id}.svg`);

// lent 는 빌린 말과 사람이 쓴 말, serif 는 제목과 숫자, 나머지는 설명 글이다. 화면(styles/first.css)과 같다.
const FACES = { lent: '700 %px "Naembi Lent"', serif: '600 %px "Naembi Serif"', bold: '600 %px "Naembi Sans"', plain: '400 %px "Naembi Sans"' };
const ready = (text) => Promise.all(Object.values(FACES).map((f) => document.fonts.load(f.replace('%', 40), text)));

const box = (x, l, t, w, h, r, c) => {
  x.fillStyle = c;
  x.beginPath();
  x.roundRect(l, t, w, h, r);
  x.fill();
};
const type = (x, face, size, tight = face in { lent: 1, serif: 1 } ? 0.045 : 0.025) => {
  x.font = `${FACES[face].replace('%', size)}, sans-serif`;
  x.letterSpacing = `${-size * tight}px`;
};

// 줄 길이가 고르게 접는다.
function wrap(x, text, max) {
  const fold = (m) => {
    const out = [];
    let row = '';
    for (const word of text.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (x.measureText(next).width > m && row) {
        out.push(row);
        row = word;
      } else row = next;
    }
    out.push(row);
    // 띄어쓰기 없이 긴 말은 글자에서 끊는다.
    return out.flatMap((r) => {
      if (x.measureText(r).width <= max) return [r];
      const parts = [''];
      for (const c of r) {
        if (x.measureText(parts.at(-1) + c).width > max) parts.push('');
        parts[parts.length - 1] += c;
      }
      return parts;
    });
  };
  const n = fold(max).length;
  let m = max;
  while (m > 80 && fold(m - 6).length === n) m -= 6;
  return fold(m);
}

// 냄비 그림 한 장(1200×477)에서 위 291, 아래 176 은 그대로 두고 가운데 열 줄만 늘인다. 화면의 border-image 와 같다.
const RIM = 0.2425, FOOT = 0.14667;
function potShape(x, img, l, t, w, h) {
  const a = Math.round(w * RIM), b = Math.round(w * FOOT);
  x.drawImage(img, 0, 291, 1200, 10, l, t + a, w, h - a - b);
  x.drawImage(img, 0, 0, 1200, 291, l, t, w, a);
  x.drawImage(img, 0, 301, 1200, 176, l, t + h - b, w, b);
}

// 위 냄비가 아래 냄비 안에 드리우는 그늘
function shade(x, l, t, w) {
  x.save();
  x.translate(l + w / 2, t + w * 0.095);
  x.scale(1, 0.135);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.37);
  g.addColorStop(0, 'rgba(24,36,32,.62)');
  g.addColorStop(0.62, 'rgba(24,36,32,.34)');
  g.addColorStop(1, 'rgba(24,36,32,0)');
  x.fillStyle = g;
  x.fillRect(-w / 2, -w / 2, w, w);
  x.restore();
}

// 뚜껑. 흰 면에 이름을 적고, 자리에 맞을 때까지 글자를 줄인다.
function lidShape(x, img, l, t, w, rows, tilt = 0) {
  const h = (w * 380) / 1200, room = w * 0.62;
  x.save();
  x.translate(l + w * 0.12, t + h * 0.9);
  x.rotate((tilt * Math.PI) / 180);
  x.translate(-w * 0.12, -h * 0.9);
  x.drawImage(img, 0, 0, w, h);
  x.textAlign = 'center';
  const all = rows.reduce((sum, r) => sum + r.size * 1.25, 0);
  let y = h * 0.655 - all / 2;
  for (const { text, size, face, color } of rows) {
    let s = size;
    do type(x, face, s--); while (x.measureText(text).width > room && s > 24);
    x.fillStyle = color;
    x.fillText(text, w / 2, y + size * 0.98);
    y += size * 1.25;
  }
  x.restore();
}

// 전사지처럼 법랑에 스민 그림
function print(x, img, l, t, size) {
  const k = size / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.drawImage(img, l + (size - w) / 2, t + size - h, w, h);
  x.restore();
}

// letter : { title, whom, from, when, strokes, text, ask }, rows : [{ line, thing, ai }]
export async function drawCard(letter, rows) {
  const W = 1080, PW = 1040, L = (W - PW) / 2, TX = L + PW * 0.18, TW = PW * 0.655, TOP = 24;
  await ready(letter.title + rows.map((r) => r.line.text).join('') + letter.text + (letter.ask ?? ''));
  const [lid, black, ...art] = await Promise.all([pot('lid'), pot('black'), ...['red', 'blue', 'green'].map(pot), ...FLOWERS.map(pot)]);
  const c = document.createElement('canvas');
  let x = c.getContext('2d');
  // 꽃은 글 아래에서 피어야 한다. 꽃 자리까지 오는 긴 줄이 있으면 그 줄 밑으로 내려가게 냄비를 키운다.
  const laid = rows.map((r, i) => {
    const n = [...r.line.text].length;
    const size = n < 16 ? 82 : n < 27 ? 60 : 50;
    type(x, 'lent', size);
    const text = wrap(x, r.line.text, TW), lead = size * 1.34;
    const bloom = PW * (i ? 0.16 : 0.2), left = PW * (0.845 - 0.18) - bloom - 14;
    const wide = text.findLastIndex((s) => x.measureText(s).width > left) + 1;
    return { ...r, size, lead, text, bloom, wide, h: Math.round(Math.max(PW * 0.4, PW * 0.21 + text.length * lead + 106, PW * 0.193 + wide * lead + bloom)) };
  });
  // 글씨를 아래까지 썼으면 맨 아래 냄비도 그만큼 깊어진다.
  const K = 760 / PAD.w, BW = 1290, BL = (W - BW) / 2, BX = BL + BW * 0.18;
  const tall = letter.strokes.length ? inkHeight(letter.strokes) : 0;
  const n = [...letter.text].length, size = n > 44 ? 50 : n > 24 ? 60 : n > 9 ? 76 : 104;
  type(x, 'lent', size);
  const typed = tall ? [] : wrap(x, letter.text, 800), inkH = tall ? tall * K : Math.max(180, typed.length * size * 1.36);
  type(x, 'lent', 42);
  const when = letter.when ? wrap(x, letter.when, 800) : [];
  const lidH = (PW * 380) / 1200, first = Math.round(TOP + lidH - PW * 0.142), over = Math.round(PW * 0.105);
  const bowl = Math.round(BW * 0.14 + inkH + 76 + when.length * 58 + BW * 0.085);
  let bottom = first;
  laid.forEach((r, i) => { bottom += r.h - (i ? over : 0); });
  const by = bottom - over, shelf = by + bowl - 22, asks = letter.ask ? 186 : 0;
  c.width = W;
  c.height = shelf + 34 + asks + 268;
  x = c.getContext('2d');
  x.fillStyle = C.wall;
  x.fillRect(0, 0, W, c.height);
  x.fillStyle = C['wall-low'];
  x.fillRect(0, shelf, W, c.height - shelf);
  x.fillStyle = '#D9DDD6';
  x.fillRect(0, shelf, W, 26);
  x.fillStyle = '#FBFAF7';
  x.fillRect(0, shelf, W, 16);

  // 아래 냄비부터 그려야 위에 얹힌 냄비가 앞에 온다.
  potShape(x, black, BL, by, BW, bowl);
  shade(x, BL, by, BW);
  x.fillStyle = C.ink;
  x.textAlign = 'left';
  const inkTop = by + BW * 0.14;
  if (tall) {
    x.save();
    x.translate(BX - 6, inkTop);
    x.scale(K, K);
    // 칸 밖으로 나간 붓끝은 쓰는 화면에서도 안 보인다. 그림에서도 자른다.
    x.beginPath();
    x.rect(0, 0, PAD.w, tall);
    x.clip();
    const brush = brushOf(letter.strokes);
    letter.strokes.forEach((s) => drawStroke(x, smooth(s), undefined, brush));
    x.restore();
  } else {
    type(x, 'lent', size);
    x.fillStyle = PEN;
    typed.forEach((s, i) => x.fillText(s, BX, inkTop + inkH / 2 + size * 0.36 + (i - (typed.length - 1) / 2) * size * 1.36));
  }
  // 냄비마다 「화분에게 한 말입니다.」가 붙은 것처럼, 맨 아래에는 「아빠에게 한 말입니다.」가 붙는다.
  x.fillStyle = C.ink;
  type(x, 'bold', 36);
  x.fillText(`${letter.whom} 한 말입니다.`, BX, inkTop + inkH + 54);
  type(x, 'lent', 42);
  when.forEach((s, i) => x.fillText(s, BX, inkTop + inkH + 116 + i * 58));

  let y = bottom;
  for (let i = laid.length - 1; i >= 0; i--) {
    const r = laid[i], [img, flower] = [art[i], art[3 + i]];
    y -= r.h;
    potShape(x, img, L, y, PW, r.h);
    if (i) shade(x, L, y, PW);
    print(x, flower, L + PW * 0.845 - r.bloom, y + r.h - PW * 0.058 - r.bloom, r.bloom);
    x.textAlign = 'left';
    x.fillStyle = C.ink;
    type(x, 'lent', r.size);
    // 말이 짧으면 냄비 가운데에 오게 내린다. 긴 줄은 꽃 위에서 끝나야 한다.
    const middle = (r.h - PW * 0.21 - r.text.length * r.lead - 106) / 2, above = r.h - PW * 0.193 - r.bloom - r.wide * r.lead;
    let ty = y + PW * 0.135 + (r.wide ? Math.min(middle, above) : middle) + r.size * 0.95;
    for (const s of r.text) {
      x.fillText(s, TX, ty);
      ty += r.lead;
    }
    const under = ty - r.size * 0.95;
    type(x, 'bold', 34);
    x.fillText(`${r.thing.name}에게 한 말입니다.`, TX, under + 48);
    type(x, 'plain', 30);
    x.fillText(`${dayName(r.line.week)} 주 ${aiName(r.ai)}의 답`, TX, under + 92);
    if (i) y += over;
  }
  const chars = [...letter.title].length;
  const name = [{ text: letter.title, size: chars > 13 ? 50 : chars > 9 ? 60 : chars > 6 ? 72 : 82, face: 'lent', color: C['red-dark'] }];
  if (letter.from) name.push({ text: `추천인 ${letter.from}`, size: 34, face: 'bold', color: C.ink });
  lidShape(x, lid, L, TOP, PW, name, -5);

  // 선반 아래에 출처를 적는다. 하나 물었으면 그 위에 흰 쪽지를 놓는다.
  y = shelf + 34;
  x.textAlign = 'left';
  if (letter.ask) {
    x.fillStyle = C.white;
    x.fillRect(60, y + 30, W - 120, 148);
    x.fillStyle = C.ink;
    let s = 48;
    do type(x, 'lent', s--); while (x.measureText(letter.ask).width > W - 190);
    x.fillText(letter.ask, 95, y + 96);
    type(x, 'plain', 28);
    x.fillText('AI가 물건을 권하면서 되물은 말을 빌려 여쭙니다.', 95, y + 146);
    y += asks;
  }
  x.fillStyle = C.ink;
  type(x, 'bold', 38);
  x.fillText(`냄비도 듣는 칭찬 ${location.host}${base.slice(0, -1)}`, 60, y + 72);
  type(x, 'bold', 32);
  // 냄비에는 월일만 적고 해는 여기에 적는다. 해가 바뀐 뒤에는 두 해의 말이 섞일 수 있다.
  const years = [...new Set(rows.map((r) => r.line.week.slice(0, 4)))].sort().join('·');
  x.fillText(`출처: GenRank.com이 ${years}년에 모은 AI의 답`, 60, y + 124);
  type(x, 'plain', 28);
  x.fillText('세 줄은 AI가 물건에게 한 말이고, 마지막 줄은 보낸 사람이 썼습니다.', 60, y + 172);
  x.fillText('GenRank.com이 쓰거나 보증한 추천서가 아닙니다.', 60, y + 212);
  return c;
}

// 링크를 보냈을 때 붙는 그림(1200×630)의 바탕. 왼쪽 위에 이름과, 말이 어디서 왔는지를 적는다.
// 카톡에서는 폭 240쯤으로 줄어 보인다. 그때도 읽히는 크기로 적는다. 16:9 로 자르는 곳이 있어 양옆 SIDE 안에는 글을 두지 않는다.
const SIDE = 72;
async function preview(text, tight = false, from = ['GenRank.com이 모은', 'AI의 답에서']) {
  const NAME = '냄비도 듣는 칭찬', FROM = tight ? [from.join(' ')] : from;
  await ready(text + NAME + FROM.join(''));
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const x = c.getContext('2d');
  x.fillStyle = C.wall;
  x.fillRect(0, 0, 1200, 630);
  x.fillStyle = C.ink;
  type(x, 'bold', tight ? 34 : 42);
  x.fillText(NAME, SIDE, tight ? 66 : 74);
  type(x, 'plain', tight ? 32 : 34);
  FROM.forEach((s, i) => x.fillText(s, SIDE, tight ? 112 : 122 + i * 44));
  return [c, x];
}

// scripts/og.py 가 부르는 것 넷 : 냄비 하나(물건을 안 주면 뚜껑을 덮어 둔다), 물건마다 다른 칭찬, 되물은 물음표, 그리고 「가성비」 냄비 더미와 「아빠」 빈 그릇.
// 냄비는 그림 아래로 잘려 나갈 만큼 크게 놓는다. 작게 줄어도 뚜껑과 냄비 글이 읽힌다.
export async function drawPreview({ lid, body, thingId, from, ask = '' }) {
  const [c, x] = await preview(lid + body + ask, false, from ?? undefined);
  const PW = 1120, L = (1200 - PW) / 2, T = 262;
  const [cover, red, img] = await Promise.all([pot('lid'), pot('red'), thingId && thing(thingId)]);
  potShape(x, red, L, T, PW, 470);
  const stamp = 196, right = L + PW * 0.83;
  if (img) print(x, img, right - stamp, 616 - stamp, stamp);
  // 냄비 안에 다 들어갈 때까지 글자를 줄인다.
  const room = PW * 0.65 - (img ? stamp + 12 : 0);
  let size, rows;
  for (size of [150, 104, 92, 82, 72, 64, 58, 52, 46, 40, 34]) {
    type(x, 'lent', size);
    rows = wrap(x, body, room);
    if (rows.length * size * 1.24 < 190 && Math.max(...rows.map((r) => x.measureText(r).width)) <= room) break;
  }
  x.fillStyle = C.ink;
  rows.forEach((s, i) => x.fillText(s, L + PW * 0.175, 522 + size * 0.35 + (i - (rows.length - 1) / 2) * size * 1.24));
  const n = [...lid].length;
  lidShape(x, cover, L, T - ((PW * 380) / 1200 - PW * 0.142) - 4, PW, [{ text: lid, size: n > 9 ? 70 : n > 6 ? 84 : 100, face: 'lent', color: C['red-dark'] }], thingId ? -4 : 0);
  if (ask) {
    x.fillStyle = C['red-dark'];
    x.textAlign = 'right';
    type(x, 'serif', 56);
    x.fillText(ask, 1200 - SIDE, 84);
  }
  return c;
}

// 물건 셋이 저마다 들은 칭찬과, 두 물건이 똑같이 들은 칭찬의 수
export async function drawAlone({ rows, said, times, note }) {
  const [c, x] = await preview(rows.map((r) => r.text).join('') + said + times + note, true);
  const pics = await Promise.all(rows.map((r) => thing(r.thing))), W = (1200 - SIDE * 2) / rows.length;
  x.fillStyle = C.ink;
  rows.forEach((r, i) => {
    const left = SIDE + W * i;
    x.drawImage(pics[i], left - 18, 146, 190, 190);
    let size = 42;
    do type(x, 'lent', size--); while (wrap(x, r.text, W - 28).length > 2);
    wrap(x, r.text, W - 28).forEach((s, j) => x.fillText(s, left, 384 + j * 50));
  });
  type(x, 'lent', 72);
  x.fillText(said, SIDE - 4, 576);
  x.textAlign = 'right';
  x.fillStyle = C['red-dark'];
  type(x, 'serif', 120);
  x.fillText(times, 1200 - SIDE, 584);
  x.fillStyle = C.ink;
  type(x, 'bold', 32);
  x.fillText(note, 1200 - SIDE, 66);
  return c;
}

// 물음표 하나가 되물은 답 한 편이고, 그냥 답한 것은 점이다. 모양은 세어 본 결과(pages/art.js 의 marks)와 같다.
export async function drawAsked({ all, times, said, note }) {
  const [c, x] = await preview(said + note, true);
  const COLS = 14, W = (1200 - SIDE * 2) / COLS, DY = Math.min(104, 312 / Math.ceil(all / COLS));
  const k = Math.min(W, DY) / 10.4;
  x.lineCap = x.lineJoin = 'round';
  for (let i = 0; i < all; i++) {
    const asked = i < times;
    x.strokeStyle = asked ? C['red-dark'] : DOT;
    x.lineWidth = asked ? 1.9 : 4;
    x.save();
    x.translate(SIDE + W * ((i % COLS) + 0.5), 196 + Math.floor(i / COLS) * DY);
    x.scale(k, k);
    x.stroke(new Path2D(asked ? 'M-2.2-2.3a2.2 2.2 0 1 1 3.2 2q-1 .5-1 1.7M0 4h.01' : 'M0 0h.01'));
    x.restore();
  }
  x.fillStyle = C.ink;
  let size = 82;
  do type(x, 'serif', size -= 2); while (x.measureText(said).width > 1200 - SIDE * 2);
  x.fillText(said, SIDE - 4, 572);
  x.textAlign = 'right';
  type(x, 'bold', 32);
  x.fillText(note, 1200 - SIDE, 66);
  return c;
}

export async function drawTally({ asked, times, never, note }) {
  const [c, x] = await preview(asked + never + note + times, true);
  // 냄비가 늘면 줄 사이를 좁혀 아래 글을 덮지 않게 한다.
  const COLS = 18, W = 34, DY = Math.min(35, 350 / Math.ceil(times / COLS));
  for (let i = 0; i < times; i++) {
    const l = SIDE + (i % COLS) * 38, t = 146 + Math.floor(i / COLS) * DY;
    box(x, l, t + 13, W, 5, 2.5, C.red);
    box(x, l + 3, t + 11, W - 6, 17, [0, 0, 7, 7], C.white);
    x.beginPath();
    x.ellipse(l + W / 2, t + 9, W / 2 - 4, 6, 0, Math.PI, 0);
    x.fill();
    box(x, l + 2, t + 8, W - 4, 3, 1.5, C.red);
    box(x, l + W / 2 - 4, t, 8, 4, 2, C.red);
  }
  x.drawImage(await pot('bowl'), 804, 262, 320, 192);
  x.fillStyle = C.ink;
  type(x, 'serif', 64);
  x.fillText(`${asked} ${times}번`, SIDE - 4, 584);
  x.textAlign = 'center';
  x.fillText(`${never} 0번`, 964, 584);
  x.textAlign = 'right';
  type(x, 'bold', 32);
  x.fillText(note, 1200 - SIDE, 66);
  return c;
}
