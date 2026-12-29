// 주소의 뿌리, 짧은 알림, 데이터 받기처럼 화면마다 쓰는 것.
import { since } from '../lib/week.js';

const root = document.documentElement.dataset;
export const base = root.base;
export const $ = (s, from = document) => from.querySelector(s);
export const $$ = (s, from = document) => [...from.querySelectorAll(s)];
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 쓰던 글을 이 탭에만 적어 두는 자리.
export const DRAFT = 'naembi-draft';
// 「받는 화면 먼저 보기」로 연 탭이라는 표시. 어느 추천서인지까지 적어, 그 탭에서 다른 추천서를 열면 안 나온다.
export const PEEK = 'naembi-peek';
// 답장하러 갈 때 보낸 사람 이름과 마지막 줄을 이 탭에만 잠깐 적어 넘긴다. 읽으면 지운다.
export const REPLY = 'naembi-reply';
// 탭에 적어 둔 것이 깨졌거나 옛 판의 것이면 안 쓴다. 글은 글자, 글씨는 [[x, y], …] 의 모음이어야 한다.
const isInk = (all) => Array.isArray(all) && all.every((s) => Array.isArray(s) && s.length && s.every((p) => Array.isArray(p) && p.length > 1 && p.every(Number.isFinite)));
export const sound = (d) => d !== null && typeof d === 'object' && ['to', 'call', 'from', 'when', 'text', 'by', 'ask'].every((k) => (d[k] ?? '') === String(d[k] ?? '')) && isInk(d.strokes ?? []);
export function takeOnce(key) {
  try {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// 휴대폰에서 글자를 크게 해 두면 작은 글은 그대로 커지고, 처음부터 큰 글은 한 단계만 커진다.
// 큰 글까지 그만큼 커지면 이름이 뚜껑에 잘리고, 빌린 말은 낱말 가운데서 줄이 바뀐다.
export function fitBig() {
  const css = getComputedStyle($('#name'));
  const grown = parseFloat(css.fontSize) / parseFloat(css.getPropertyValue('--fs'));
  if (grown < 1.15) return;
  const { style } = document.documentElement;
  style.setProperty('--fit', (1.12 / grown).toFixed(3));
  style.setProperty('--fit-lid', (1 / grown).toFixed(3));
}

let timer;
export function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('on'), Math.max(3200, message.length * 110));
}

// 일이 끝날 때까지 같은 단추를 두 번 받지 않는다.
export async function busy(button, work) {
  if (button.getAttribute('aria-busy') === 'true') return;
  button.setAttribute('aria-busy', 'true');
  try {
    await work();
  } finally {
    button.removeAttribute('aria-busy');
  }
}

const byId = (rows) => new Map(rows.map((r) => [r.id, r]));

// 말 창고를 한 번만 받는다. 실패하면 다음에 부를 때 다시 받는다. again 을 주면 넣어 둔 것을 버리고 새로 받는다.
let asked;
export function loadSite(again = false) {
  if (again) asked = undefined;
  asked ??= fetch(`${base}data/site.json?v=${root.v}${again ? '&new=1' : ''}`, { cache: again ? 'reload' : 'default', signal: AbortSignal.timeout?.(12_000) })
    .then((res) => {
      if (!res.ok) throw new Error(`말 창고가 ${res.status} 를 돌려줬다`);
      return res.json();
    })
    .then((d) => ({ order: d.people.map((p) => p.id), people: byId(d.people), things: byId(d.things), ais: byId(d.ais), lines: byId(d.lines), asks: byId(d.asks), week: d.week, live: since(d.week) < 7 ? d.week : '' }))
    .catch((e) => {
      asked = undefined;
      throw e;
    });
  return asked;
}

export const given = (site, lineId, extra) => {
  const line = site.lines.get(lineId);
  return line && { line, thing: site.things.get(line.thing), ai: site.ais.get(line.ai), base, live: site.live, ...extra };
};
