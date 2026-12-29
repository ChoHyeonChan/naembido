// 그림으로 저장 : 화면의 탑과 같은 것을 캔버스에 그린다. 카톡 미리보기 그림도 이 코드로 만든다.
import { aiName, dayName } from '../lib/html.js';
import { PAD } from '../lib/ink.js';
import { EAR, EAR_IN, artOf } from '../lib/tower.js';
import { base } from './env.js';
import { brushOf, drawStroke, inkHeight, smooth } from './pen.js';

const C = Object.fromEntries(['glove', 'glove-light', 'gold', 'gold-dark', 'gold-light', 'steel', 'steel-dark', 'steel-light', 'green', 'green-dark', 'green-light', 'red', 'red-dark', 'red-light', 'ink', 'white']
  .map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim()]));

const picture = (id) => new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => fail(new Error(`그림을 못 받았다: ${id}`));
  img.src = `${base}art/${id}.svg`;
});

const ready = (text) => Promise.all(['800 50px "Naembi Serif"', '700 50px "Naembi Sans"', '500 28px "Naembi Sans"'].map((font) => document.fonts.load(font, text)));

const box = (x, l, t, w, h, r, c) => {
  x.fillStyle = c;
  x.beginPath();
  x.roundRect(l, t, w, h, r);
  x.fill();
};
// 800 은 제목과 빌린 말의 글꼴, 나머지는 설명 글의 글꼴
const type = (x, weight, size, tight = weight > 700 ? 0.05 : 0.03) => {
  x.font = `${weight} ${size}px ${weight > 700 ? '"Naembi Serif", ' : ''}"Naembi Sans", sans-serif`;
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

function ears(x, l, r, t, s, c, d) {
  for (const [px, k] of [[l, -1], [r, 1]]) {
    x.save();
    x.translate(px, t);
    x.scale(s * k, s);
    x.fillStyle = c;
    x.fill(new Path2D(EAR));
    x.fillStyle = d;
    x.fill(new Path2D(EAR_IN));
    x.restore();
  }
}

function potShape(x, l, t, w, h, k, rad, rim = 30) {
  const u = rim / 30;
  ears(x, l + 8, l + w - 8, t + 48 * u, 2.6 * u, C[k], C[`${k}-dark`]);
  box(x, l, t + rim / 2, w, h - rim / 2, [0, 0, rad, rad], C[`${k}-dark`]);
  box(x, l, t + rim / 2, w - 34 * u, h - rim / 2 - 22 * u, [0, 0, rad - 10, rad - 6], C[k]);
  box(x, l + 24 * u, t + 60 * u, 18 * u, Math.min(190 * u, h * 0.34), 9 * u, C[`${k}-light`]);
  box(x, l - 16 * u, t, w + 32 * u, rim, rim / 2, C[`${k}-light`]);
}

// right : 뚜껑 글이 넘어가면 안 되는 오른쪽 끝. 뚜껑 앞에 선 물건에 글이 닿지 않게 한다.
function lidShape(x, l, t, w, rows, tilt, u = 1, right = w * 0.95) {
  x.save();
  x.translate(l + w * 0.04, t);
  x.rotate((tilt * Math.PI) / 180);
  x.translate(-w * 0.04, 0);
  const h = w * 0.275;
  const dome = (cx, rx, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(cx, -24 * u, rx, h, 0, Math.PI, 0);
    x.fill();
  };
  box(x, w / 2 - 26 * u, -h - 34 * u, 52 * u, 30 * u, 0, C['red-dark']);
  box(x, w / 2 - 74 * u, -h - 84 * u, 148 * u, 64 * u, [46 * u, 46 * u, 28 * u, 28 * u], C.red);
  box(x, w / 2 - 48 * u, -h - 68 * u, 36 * u, 14 * u, 7 * u, C['red-light']);
  x.save();
  x.beginPath();
  x.ellipse(w / 2, -24 * u, w / 2, h, 0, Math.PI, 0);
  x.clip();
  dome(w / 2, w / 2, C['gold-dark']);
  dome(w * 0.47, w * 0.49, C.gold);
  x.restore();
  box(x, -12 * u, -28 * u, w + 24 * u, 28 * u, 14 * u, C['gold-light']);
  x.fillStyle = C.ink;
  x.textAlign = 'center';
  let y = (rows.length > 1 ? -48 : -58) * u;
  for (const { text, weight, ...row } of [...rows].reverse()) {
    let { size } = row, wide;
    do {
      type(x, weight, size, 0.045);
      wide = x.measureText(text).width;
      size -= 2;
    } while (wide > right - w * 0.07 && size > 30);
    x.fillText(text, Math.min(w / 2, right - wide / 2), y);
    y -= row.size * 1.55;
  }
  x.restore();
}

// art/*.svg 는 80칸 그림 둘레에 8칸씩 여백을 두고 있다.
// edge 를 주면 앞 냄비에 묻히지 않게 그늘색 테를 두른다.
function thingShape(x, img, l, bottom, size, edge = '', dx = 0) {
  const pad = size / 10;
  x.save();
  if (edge) Object.assign(x, { shadowColor: edge, shadowBlur: 0, shadowOffsetX: dx, shadowOffsetY: -3 });
  x.drawImage(img, l - pad, bottom - size - pad, size * 1.2, size * 1.2);
  x.restore();
}

const MIN = { top: 460, side: 170 };

// letter : { title, from, when, strokes, text, ask }, rows : [{ line, thing, ai }]
export async function drawCard(letter, rows) {
  const W = 1080, L = MIN.side, BW = W - 2 * L;
  await ready(letter.title + rows.map((r) => r.line.text).join('') + letter.text + (letter.ask ?? ''));
  const c = document.createElement('canvas');
  let x = c.getContext('2d');
  const laid = rows.map((r, i) => {
    const n = [...r.line.text].length;
    const size = n < 16 ? 88 : n < 27 ? 62 : 48;
    type(x, 800, size);
    const text = wrap(x, r.line.text, BW - (size > 60 ? 150 : 110));
    // 둘째 냄비부터는 물건이 제 냄비 아래 구석에 선다. 글에 닿지 않게 냄비를 조금 더 깊게 만든다.
    return { ...r, size, text, h: 84 + text.length * size * 1.36 + 118 + (i ? 24 : 0) };
  });
  const pics = await Promise.all(rows.map((r, i) => picture(artOf(r.thing.id, i === 0))));
  // 글씨를 아래까지 썼으면 그릇도 그만큼 깊어진다.
  const K = 690 / PAD.w, tall = letter.strokes.length ? inkHeight(letter.strokes) : 212, more = Math.round((tall - 212) * K);
  const top = MIN.top, bowl = (letter.when ? 560 : 510) + more;
  const H = Math.round(top + laid.reduce((a, r) => a + r.h, 0) + bowl + 26 + 262 + (letter.ask ? 176 : 0));
  c.width = W;
  c.height = H;
  x = c.getContext('2d');
  x.fillStyle = C.glove;
  x.fillRect(0, 0, W, H);

  const wide = rows[0].thing.id === 'plant';
  if (wide) x.drawImage(pics[0], L + BW - 350, top - 246, 449, (449 * 128) / 184);
  const name = [...letter.title].length;
  const lid = [{ text: letter.title, size: name > 9 ? 56 : name > 6 ? 70 : 88, weight: 800 }];
  if (letter.from) lid.push({ text: `추천인 ${letter.from}`, size: 36, weight: 700 });
  lidShape(x, L - 8, top, BW + 16, lid, wide ? -9 : -11, 1, wide ? undefined : 526);
  if (!wide) thingShape(x, pics[0], L + BW - 226, top + 20, 226, C['gold-dark'], -4);

  let y = top;
  const colors = ['gold', 'steel', 'green'], rads = [140, 96, 180], shift = [0, 14, -14];
  laid.forEach((r, i) => {
    const l = L + shift[i];
    potShape(x, l, y, BW, r.h, colors[i], rads[i]);
    x.textAlign = 'center';
    x.fillStyle = i === 2 ? C.white : C.ink;
    type(x, 800, r.size);
    let ty = y + 74 + r.size * 0.92;
    for (const s of r.text) {
      x.fillText(s, l + BW / 2 - 6, ty);
      ty += r.size * 1.36;
    }
    const under = ty - r.size * 0.92;
    const said = `${r.thing.name}에게 한 말입니다.`;
    type(x, 700, 38);
    if (x.measureText(said).width > BW - 316) type(x, 700, 34);
    x.fillText(said, l + BW / 2 - 6, under + 40);
    type(x, 500, 28);
    x.fillText(`${dayName(r.line.week)} 주 ${aiName(r.ai)}의 답`, l + BW / 2 - 6, under + 80);
    y += r.h;
    // 다음에 그리는 냄비의 테가 물건의 발을 덮는다.
    if (i) thingShape(x, pics[i], i === 1 ? l + BW - 152 : l - 20, y + 12, 150, C[`${colors[i]}-dark`], i === 1 ? -4 : 4);
  });

  // 밥그릇과 마지막 줄
  box(x, W / 2 - 150, y + bowl - 34, 300, 60, 0, C['steel-dark']);
  const dish = (right, deep, color) => {
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(96, y + 14);
    x.lineTo(right, y + 14);
    x.bezierCurveTo(right, y + deep * 0.86, right - 190, y + deep, W / 2, y + deep);
    x.bezierCurveTo(286, y + deep, 96, y + deep * 0.86, 96, y + 14);
    x.fill();
  };
  dish(W - 96, bowl, C['steel-dark']);
  dish(W - 124, bowl - 18, C.white);
  box(x, 80, y, W - 160, 28, 14, C.steel);
  x.fillStyle = C.ink;
  if (letter.strokes.length) {
    x.save();
    x.translate(W / 2 - 345, y + 52);
    x.scale(K, K);
    // 칸 밖으로 나간 붓끝은 쓰는 화면에서도 안 보인다. 그림에서도 자른다.
    x.beginPath();
    x.rect(0, 0, PAD.w, tall);
    x.clip();
    const brush = brushOf(letter.strokes);
    letter.strokes.forEach((s) => drawStroke(x, smooth(s), undefined, brush));
    x.restore();
  } else {
    const n = [...letter.text].length;
    const size = n > 44 ? 42 : n > 24 ? 52 : n > 9 ? 66 : 92;
    type(x, 800, size);
    const text = wrap(x, letter.text, 660);
    text.forEach((s, i) => x.fillText(s, W / 2 - 8, y + 210 + (i - (text.length - 1) / 2) * size * 1.3));
  }
  // 냄비마다 「화분에게 한 말입니다.」가 붙은 것처럼, 그릇에는 「아빠에게 한 말입니다.」가 붙는다.
  x.fillStyle = C.ink;
  const fit = (text, size, max, at) => {
    do type(x, 700, size--, 0.035);
    while (x.measureText(text).width > max);
    x.fillText(text, W / 2 - 8, at);
  };
  fit(`${letter.whom} 한 말입니다.`, 38, 540, y + 412 + more);
  if (letter.when) fit(letter.when, 44, 440, y + 478 + more);
  y += bowl + 26;

  // 대야와 출처
  x.fillStyle = C.red;
  x.fillRect(0, y - 10, W, H - y + 10);
  x.fillStyle = C['red-light'];
  x.fillRect(0, y - 26, W, 34);
  // 하나 물었으면 흰 쪽지에 적어 대야에 붙인다.
  if (letter.ask) {
    box(x, 90, y + 32, W - 180, 142, 28, C.white);
    x.fillStyle = C.ink;
    let size = 48;
    do type(x, 800, size--);
    while (x.measureText(letter.ask).width > W - 260);
    x.fillText(letter.ask, W / 2, y + 96);
    type(x, 500, 28);
    x.fillText('AI가 물건을 권하면서 되물은 말을 빌려 여쭙니다.', W / 2, y + 146);
    y += 176;
  }
  x.fillStyle = C.white;
  type(x, 700, 38);
  x.fillText(`냄비도 듣는 칭찬 ${location.host}${base.slice(0, -1)}`, W / 2, y + 68);
  type(x, 700, 34);
  // 냄비에는 월일만 적고 해는 여기에 적는다. 해가 바뀐 뒤에는 두 해의 말이 섞일 수 있다.
  const years = [...new Set(rows.map((r) => r.line.week.slice(0, 4)))].sort().join('·');
  x.fillText(`출처: GenRank.com이 ${years}년에 모은 AI의 답`, W / 2, y + 120);
  type(x, 500, 27);
  x.fillText('세 줄은 AI가 물건에게 한 말이고, 마지막 줄은 보낸 사람이 썼습니다.', W / 2, y + 166);
  x.fillText('GenRank.com이 쓰거나 보증한 추천서가 아닙니다.', W / 2, y + 204);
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
  x.fillStyle = C.glove;
  x.fillRect(0, 0, 1200, 630);
  x.fillStyle = C.ink;
  type(x, 800, tight ? 34 : 44);
  x.fillText(NAME, SIDE, tight ? 66 : 76);
  type(x, 700, tight ? 32 : 36, 0.02);
  FROM.forEach((s, i) => x.fillText(s, SIDE, tight ? 112 : 126 + i * 44));
  return [c, x];
}

// scripts/og.py 가 부르는 것 셋 : 냄비 하나, 되물은 물음표, 그리고 「가성비」 냄비 더미와 「아빠」 빈 그릇.
export async function drawPreview({ lid, body, thingId, from }) {
  const [c, x] = await preview(lid + body, false, from ?? undefined);
  const L = 270, T = 372, BW = 660;
  const wide = thingId === 'plant';
  const img = await picture(artOf(thingId, true));
  if (wide) x.drawImage(img, L + BW - 284, T - 230, 398, (398 * 128) / 184);
  const n = [...lid].length;
  lidShape(x, L - 4, T, BW + 8, [{ text: lid, size: n > 9 ? 66 : n > 6 ? 82 : 100, weight: 800 }], wide ? -11 : -17, 0.88);
  // 들린 뚜껑과 냄비 사이에 물건이 통째로 들어가 뚜껑 글을 가리지 않는다.
  if (!wide) thingShape(x, img, L + BW - 190, T + 16, 188, C['gold-dark'], -4);
  potShape(x, L, T, BW, 420, 'gold', 150, 34);
  x.fillStyle = C.ink;
  x.textAlign = 'center';
  // 냄비 안에 다 들어갈 때까지 글자를 줄인다.
  let size, rows;
  for (size of [180, 104, 88, 76, 66, 58, 52, 46, 40, 34]) {
    type(x, 800, size, 0.035);
    rows = wrap(x, body, BW - 140);
    if (rows.length * size * 1.24 < 204 && Math.max(...rows.map((r) => x.measureText(r).width)) < BW - 130) break;
  }
  const middle = (T + 34 + 616) / 2;
  rows.forEach((s, i) => x.fillText(s, L + BW / 2 - 10, middle + size * 0.35 + (i - (rows.length - 1) / 2) * size * 1.24));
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
    x.strokeStyle = C[asked ? 'red-dark' : 'glove-light'];
    x.lineWidth = asked ? 1.9 : 4;
    x.save();
    x.translate(SIDE + W * ((i % COLS) + 0.5), 196 + Math.floor(i / COLS) * DY);
    x.scale(k, k);
    x.stroke(new Path2D(asked ? 'M-2.2-2.3a2.2 2.2 0 1 1 3.2 2q-1 .5-1 1.7M0 4h.01' : 'M0 0h.01'));
    x.restore();
  }
  x.fillStyle = C.ink;
  let size = 84;
  do type(x, 800, size -= 2, 0.045); while (x.measureText(said).width > 1200 - SIDE * 2);
  x.fillText(said, SIDE - 4, 572);
  x.textAlign = 'right';
  type(x, 700, 32, 0.02);
  x.fillText(note, 1200 - SIDE, 66);
  return c;
}

export async function drawTally({ asked, times, never, note }) {
  const [c, x] = await preview(asked + never + note + times, true);
  // 냄비가 늘면 줄 사이를 좁혀 아래 글을 덮지 않게 한다.
  const COLS = 18, W = 34, DY = Math.min(35, 350 / Math.ceil(times / COLS));
  for (let i = 0; i < times; i++) {
    const l = SIDE + (i % COLS) * 38, t = 146 + Math.floor(i / COLS) * DY;
    ears(x, l + 4, l + W - 4, t + 11, 0.24, C.gold, C['gold-dark']);
    box(x, l + 3, t + 9, W - 6, 18, [0, 0, 8, 8], C['gold-dark']);
    box(x, l + 3, t + 9, W - 10, 16, [0, 0, 7, 7], C.gold);
    x.fillStyle = C['gold-light'];
    x.beginPath();
    x.ellipse(l + W / 2, t + 10, W / 2 - 2, 7, 0, Math.PI, 0);
    x.fill();
    box(x, l + W / 2 - 4, t, 8, 4, 2, C.red);
  }
  const bowl = (l, t, w, h, k) => {
    x.fillStyle = k;
    x.beginPath();
    x.moveTo(l, t);
    x.lineTo(l + w, t);
    x.bezierCurveTo(l + w, t + h * 0.72, l + w * 0.76, t + h, l + w / 2, t + h);
    x.bezierCurveTo(l + w * 0.24, t + h, l, t + h * 0.72, l, t);
    x.fill();
  };
  box(x, 924, 440, 80, 36, 0, C['steel-dark']);
  bowl(822, 262, 284, 190, C['steel-dark']);
  bowl(822, 262, 270, 180, C.white);
  box(x, 808, 250, 312, 20, 10, C.steel);
  x.fillStyle = C.ink;
  type(x, 800, 66, 0.045);
  x.fillText(`${asked} ${times}번`, SIDE - 4, 584);
  x.textAlign = 'center';
  x.fillText(`${never} 0번`, 964, 584);
  x.textAlign = 'right';
  type(x, 700, 32, 0.02);
  x.fillText(note, 1200 - SIDE, 66);
  return c;
}
