// 손글씨. 획을 점으로 줄이고, 주소에 담고, 다시 선으로 그린다.
// 획 하나는 [[x, y], [x, y], …]. 좌표는 PAD 칸 안의 정수다.
// 쓰다가 멈춘 뒤에 쓴 획은 첫 점에 셋째 값이 붙는다. 얼마나 멈췄는지를 1과 2로 적는다(app/pen.js).

export const PAD = { w: 480, h: 300 };
// 좌표는 두 칸에 하나씩만 쓴다. 휴대폰의 글씨 칸에서 1px 도 안 어긋난다.
const GRID = 2;
// 선에서 이만큼 안 벗어난 점은 버린다. 쓰는 칸에 보이는 글씨, 저장한 그림, 보내는 주소가 모두 같은 값을 쓴다.
export const GAP = 1.4;
const MAX_POINTS = 63;

function farthest(points, from, to) {
  const [ax, ay] = points[from];
  const [bx, by] = points[to];
  const dx = bx - ax, dy = by - ay, all = dx * dx + dy * dy;
  let best = 0;
  let at = -1;
  for (let i = from + 1; i < to; i++) {
    const [px, py] = points[i];
    // 떼지 않고 되짚어 온 획은 두 끝보다 멀리 나간 점이 있다. 끝없이 늘인 직선이 아니라 두 끝 사이의 선까지 잰다.
    const t = all ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / all)) : 0;
    const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
    if (d > best) {
      best = d;
      at = i;
    }
  }
  return [best, at];
}

// 더글러스-포이커. 눈에 안 띄는 점을 버린다.
export function simplify(points, gap) {
  if (points.length < 3) return points.slice();
  const keep = new Set([0, points.length - 1]);
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    const [d, at] = farthest(points, from, to);
    if (d > gap) {
      keep.add(at);
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

const snap = (v, max) => GRID * Math.min(max / GRID - 1, Math.max(0, Math.round(v / GRID)));

// 점을 줄여 모눈에 맞추고, 같은 자리는 하나로, 너무 긴 획은 나눈다.
export function tidy(strokes, gap = GAP) {
  const out = [];
  for (const raw of strokes) {
    const line = simplify(raw, gap).map(([x, y, ...rest]) => [snap(x, PAD.w), snap(y, PAD.h), ...rest])
      .filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
    for (let i = 0; i < line.length; i += MAX_POINTS - 1) {
      const part = line.slice(i, i + MAX_POINTS);
      if (part.length > 1 || i === 0) out.push(part);
    }
  }
  return out;
}

// 걸음에는 부호가 있다. 0, -1, 1, -2, 2 … 를 0, 1, 2, 3, 4 … 로 센다.
const fold = (v) => (v < 0 ? -2 * v - 1 : 2 * v);
const unfold = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
// 이 값들을 가장 짧게 담는 라이스 부호의 너비(0부터 7까지)
const narrowest = (values) => {
  const bits = Array.from({ length: 8 }, (_, w) => values.reduce((sum, v) => sum + (v >> w) + 1 + w, 0));
  return bits.indexOf(Math.min(...bits));
};

// 담는 것은 셋이다 : 획마다 점이 몇 개인지, 앞 획 끝에서 이 획 첫 점까지, 점에서 다음 점까지.
// 셋마다 이 글씨에 가장 짧은 너비를 골라 맨 앞에 적는다. 획 17개로 쓴 「고마워요」가 이름과 날짜까지 주소 212자에 들어간다.
export function writeInk(out, strokes) {
  const kinds = [[], [], []], said = [];
  const say = (kind, value) => {
    kinds[kind].push(value);
    said.push([kind, value]);
  };
  let from = [0, 0];
  for (const s of strokes) {
    say(0, s.length - 1);
    s.forEach((p, i) => {
      for (const axis of [0, 1]) say(i ? 2 : 1, fold((p[axis] - from[axis]) / GRID));
      from = p;
    });
  }
  const widths = kinds.map(narrowest);
  out.put(strokes.length, 9);
  widths.forEach((w) => out.put(w, 3));
  said.forEach(([kind, value]) => out.putRice(value, widths[kind]));
  // 쓰다가 멈춘 자리는 있을 때만 맨 뒤에 덧붙인다. 없으면 주소가 한 글자도 안 길어지고, 옛 화면은 이 뒤를 안 읽는다.
  if (!strokes.some((s) => s[0][2])) return;
  out.put(1, 1);
  for (const s of strokes) out.put(s[0][2] ?? 0, 2);
}

export function readInk(input) {
  const count = input.get(9);
  const [size, hop, step] = [input.get(3), input.get(3), input.get(3)];
  let x = 0, y = 0;
  const go = (width) => {
    x += GRID * unfold(input.getRice(width));
    y += GRID * unfold(input.getRice(width));
    if (x < 0 || y < 0 || x >= PAD.w || y >= PAD.h) throw new RangeError('손글씨가 종이 밖으로 나갔다');
    return [x, y];
  };
  const strokes = Array.from({ length: count }, () => {
    const points = input.getRice(size) + 1;
    if (points > MAX_POINTS) throw new RangeError('손글씨를 읽을 수 없다');
    return Array.from({ length: points }, (_, i) => go(i ? step : hop));
  });
  try {
    const rests = input.get(1) ? strokes.map(() => input.get(2)) : [];
    // 첫 획 앞에서는 멈출 수 없고 3은 안 쓰는 값이다. 그런 것이 나오면 메신저가 주소 뒤에 붙인 글자를 읽은 것이다.
    if (!rests[0] && !rests.includes(3)) rests.forEach((rest, i) => { if (rest) strokes[i][0].push(rest); });
  } catch {
    // 멈춘 자리를 안 담은 주소는 여기서 끝난다.
  }
  return strokes;
}

// 점 사이를 이어 부드러운 선으로. 점 하나짜리 획은 점으로 찍힌다.
export function strokePath(s) {
  const [x0, y0] = s[0];
  if (s.length === 1) return `M${x0} ${y0}h.01`;
  if (s.length === 2) return `M${x0} ${y0}L${s[1][0]} ${s[1][1]}`;
  let d = `M${x0} ${y0}`;
  for (let i = 1; i < s.length - 1; i++) {
    const [x, y] = s[i];
    const [nx, ny] = s[i + 1];
    const last = i === s.length - 2;
    d += `Q${x} ${y} ${last ? nx : (x + nx) / 2} ${last ? ny : (y + ny) / 2}`;
  }
  return d;
}
