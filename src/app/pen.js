// 손글씨. 쓰는 칸과, 쓴 순서대로 다시 써지는 칸.
import { PAD, tidy } from '../lib/ink.js';

// 받는 화면과 그림에서 글씨 칸의 높이. 글씨가 있는 데까지만 남기되 너무 납작해지지 않게 한다.
export const inkHeight = (strokes) => Math.min(PAD.h, Math.max(212, ...strokes.flatMap((s) => s.map((p) => p[1] + 12))));
const WIDTH = 9.2;
// 코발트 잉크. styles/first.css 의 --pen 과 같다.
export const PEN = '#26418F';
// 쓰다가 2.5초 넘게 멈춘 자리는 1, 6초를 넘긴 자리는 2로 적고, 다시 쓸 때 1.1초와 1.8초를 쉰다.
// 더 짧은 쉼은 글자 사이마다 있어서 안 담는다. 되살리면 화면이 버벅이는 것처럼 보인다.
const PAUSE = [2500, 6000], REST = [0, 1100, 1800], MAX_REST = 4000;

// 작게 쓴 글씨는 붓도 가늘게 해서 ㅁ과 ㅇ 속이 메워지지 않게 한다. 굵기는 가장 긴 획의 10분의 1쯤이다.
// 가장 긴 획 하나만 봐서 쓰는 동안 굵어지기만 하고, 받는 쪽도 같은 점에서 같은 값을 얻는다.
const sizeOf = (s) => Math.max(...[0, 1].map((j) => Math.max(...s.map((p) => p[j])) - Math.min(...s.map((p) => p[j]))));
export const brushOf = (strokes) => Math.min(WIDTH, Math.max(5.2, (Math.max(0, ...strokes.map(sizeOf)) + 2) / 10));

// 점 사이를 부드럽게 잇고 떨림을 고른다.
export function smooth(s) {
  if (s.length < 3) {
    if (s.length < 2) return s;
    return Array.from({ length: 13 }, (_, i) => [s[0][0] + ((s[1][0] - s[0][0]) * i) / 12, s[0][1] + ((s[1][1] - s[0][1]) * i) / 12]);
  }
  const out = [];
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  out.push(s.at(-1));
  for (let k = 0; k < 4; k++) {
    for (let i = 1; i < out.length - 1; i++) {
      out[i] = [(out[i - 1][0] + 2 * out[i][0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * out[i][1] + out[i + 1][1]) / 4];
    }
  }
  return out;
}

// 붓처럼 시작은 가늘게, 가면서 굵게.
export function drawStroke(x, p, upto = p.length, width = WIDTH) {
  const n = Math.max(1, Math.min(upto, p.length));
  const run = [0];
  for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const all = run[n - 1];
  const half = (d) => (width / 2) * (all < 10 ? 1 : Math.min(1.1, 0.84 + d / 80) * Math.min(1, 0.58 + (all - d) / 42));
  x.fillStyle = PEN;
  for (const i of [0, n - 1]) {
    x.beginPath();
    x.arc(p[i][0], p[i][1], half(run[i]), 0, 7);
    x.fill();
  }
  if (n < 2) return;
  const side = (k) => Array.from({ length: n }, (_, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const q = half(run[i]) * k;
    return [p[i][0] - ((b[1] - a[1]) / l) * q, p[i][1] + ((b[0] - a[0]) / l) * q];
  });
  x.beginPath();
  side(1).concat(side(-1).reverse()).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
  x.closePath();
  x.fill();
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = x.fillStyle;
  x.lineWidth = width * 0.56;
  x.beginPath();
  p.slice(0, n).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
  x.stroke();
}

function fit(canvas) {
  const r = canvas.getBoundingClientRect();
  const d = Math.min(3, devicePixelRatio || 1);
  if (r.width) {
    canvas.width = Math.round(r.width * d);
    canvas.height = Math.round(r.height * d);
  }
  const x = canvas.getContext('2d');
  const k = canvas.width / PAD.w;
  x.setTransform(k, 0, 0, k, 0, 0);
  return x;
}

export function drawInk(canvas, strokes) {
  const x = fit(canvas), brush = brushOf(strokes);
  x.clearRect(0, 0, PAD.w, PAD.h + 20);
  strokes.map(smooth).forEach((p) => drawStroke(x, p, p.length, brush));
}

export function createPad(canvas, strokes, onChange) {
  // cur 는 지금 긋는 획, who 는 그 손가락. 쥔 손이 같이 닿아도 획이 두 자리를 오가지 않는다.
  let cur = null, who = null, x, brush;
  // 손을 뗀 때. 지우거나, 키보드로 갔다 오거나, 화면을 떠났다 오면 쓰던 흐름이 끊긴 것이라 멈춘 것으로 치지 않는다.
  let lifted = 0;
  const forget = () => { lifted = 0; };
  document.addEventListener('visibilitychange', forget);
  // 다 쓴 획은 여기에 한 번만 그려 둔다. 글씨가 길어져도 펜이 느려지지 않는다.
  const back = document.createElement('canvas');
  const draw = () => {
    x = fit(canvas);
    x.clearRect(0, 0, PAD.w, PAD.h + 20);
    // 긴 획은 주소에 담을 때처럼 나눠서 그린다. 보낼 모양을 그대로 보여 준다.
    const lines = tidy(strokes.filter((s) => s !== cur));
    brush = brushOf(cur ? [...lines, cur] : lines);
    lines.map(smooth).forEach((p) => drawStroke(x, p, p.length, brush));
    back.width = canvas.width;
    back.height = canvas.height;
    back.getContext('2d').drawImage(canvas, 0, 0);
    if (cur) drawStroke(x, smooth(cur), undefined, brush);
  };
  const drawOn = () => {
    // 긋는 획이 길어져 붓이 굵어지면 앞에 쓴 획도 조금씩 따라온다. 손을 뗄 때 한꺼번에 굵어지지 않는다.
    if (brushOf([cur]) > brush + 0.3) return draw();
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, canvas.width, canvas.height);
    x.drawImage(back, 0, 0);
    x.restore();
    drawStroke(x, smooth(cur), undefined, brush);
  };
  const at = (e) => {
    const r = canvas.getBoundingClientRect(), k = PAD.w / r.width;
    return [Math.round((e.clientX - r.left) * k * 10) / 10, Math.round((e.clientY - r.top) * k * 10) / 10];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (cur || e.button) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    who = e.pointerId;
    const past = lifted && performance.now() - lifted, rest = PAUSE.filter((ms) => past > ms).length;
    cur = [rest ? [...at(e), rest] : at(e)];
    strokes.push(cur);
    draw();
    onChange();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur || e.pointerId !== who) return;
    const steps = e.getCoalescedEvents?.() ?? [];
    for (const v of steps.length ? steps : [e]) {
      const p = at(v), q = cur.at(-1);
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.2) cur.push(p);
    }
    drawOn();
  });
  const end = (e) => {
    if (!cur || e.pointerId !== who) return;
    cur = who = null;
    lifted = performance.now();
    draw();
    onChange();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  return { draw: () => { forget(); draw(); } };
}

const lengthOf = (s) => s.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);

// 쓴 사람이 쓴 순서대로 한 획씩 다시 쓴다. 쓰다가 멈춘 자리에서는 같이 멈추고, 처음 멈추는 순간 onRest 를 부른다.
export function replay(canvas, strokes, onEnd = () => {}, onRest = () => {}) {
  const x = fit(canvas);
  const lines = strokes.map(smooth), brush = brushOf(strokes);
  const quick = Math.min(1, 8000 / lines.reduce((t, s) => t + 160 + lengthOf(s) * 2.1, 0));
  const rests = strokes.map((s) => REST[s[0][2] ?? 0]), first = rests.findIndex(Boolean);
  const short = Math.min(1, MAX_REST / rests.reduce((a, b) => a + b, 1));
  let t = 0;
  const plan = lines.map((s, i) => {
    t += rests[i] * short;
    const row = [t, (90 + lengthOf(s) * 2.1) * quick];
    t += row[1] + 70 * quick;
    return row;
  });
  // 다 쓴 획은 여기에 한 번만 그려 둔다. 글씨가 길어도 느린 휴대폰에서 버벅이지 않는다.
  const back = document.createElement('canvas');
  back.width = canvas.width;
  back.height = canvas.height;
  const b = back.getContext('2d');
  b.setTransform(x.getTransform());
  let frame, done = 0;
  const began = performance.now();
  const tick = (now) => {
    const past = now - began, part = (i) => Math.min(1, (past - plan[i][0]) / plan[i][1]);
    while (done < lines.length && part(done) === 1) drawStroke(b, lines[done++], undefined, brush);
    if (first >= 0 && done >= first) onRest();
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, canvas.width, canvas.height);
    x.drawImage(back, 0, 0);
    x.restore();
    // 획은 하나씩 차례로 쓴다. 지금 쓰는 획만 그때그때 그린다.
    if (done < lines.length && part(done) > 0) drawStroke(x, lines[done], Math.ceil((1 - (1 - part(done)) ** 1.7) * lines[done].length), brush);
    if (past < t) frame = requestAnimationFrame(tick);
    else onEnd();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
