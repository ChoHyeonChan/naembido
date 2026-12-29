// 추천서가 없을 때 보여 주는 냄비들. 상태마다 냄비가 다르게 생겼다.
import { EAR, EAR_IN } from '../lib/tower.js';
import { LOGO } from './shell.js';

const ear = (x, y, side, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${side * 0.8} .8)"><path fill="#F4C03C" d="${EAR}"/><path fill="#D99C1E" d="${EAR_IN}"/></g>`;
const pan = '<path fill="#D99C1E" d="M50 62h100v44a34 34 0 0 1-34 34H84a34 34 0 0 1-34-34z"/><path fill="#F4C03C" d="M50 62h88v40a30 30 0 0 1-30 30H80a30 30 0 0 1-30-30z"/><rect x="57" y="74" width="6" height="28" rx="3" fill="#FFDD7E"/><rect x="43" y="56" width="114" height="12" rx="6" fill="#FFDD7E"/>';
const lid = (move) => `<g ${move}><rect x="84" y="6" width="32" height="16" rx="8" fill="#BE2F1C"/><path fill="#D99C1E" d="M46 49a54 32 0 0 1 108 0z"/><path fill="#F4C03C" d="M46 49a48 31 0 0 1 96 0z"/><rect x="41" y="47" width="118" height="9" rx="4.5" fill="#FFDD7E"/></g>`;
const frame = (inner) => `<svg class="state-pot" viewBox="0 0 220 150" aria-hidden="true">${inner}</svg>`;

export const statePot = {
  // 텅 빈 냄비
  empty: frame(`${ear(148, 70, 1)}${ear(52, 70, -1)}${pan}${lid('transform="rotate(-24 44 54)"')}`),
  // 오른쪽 손잡이가 잘려서 바닥에 떨어졌다
  broken: frame(`${ear(218, 108, -1, 78)}${ear(52, 70, -1)}${pan}${lid('')}`),
  // 뚜껑이 안 열린다
  offline: frame(`${ear(148, 70, 1)}${ear(52, 70, -1)}${pan}${lid('')}<path fill="none" stroke="#BE2F1C" stroke-width="7" stroke-linecap="round" d="M36 52Q100 34 164 52M100 44v94"/>`),
};

// 낱말이 나온 횟수만큼 작은 냄비를 쌓는다. 냄비 하나가 한 번이다. 한 번도 안 나온 말에는 빈 그릇을 놓는다.
const BOWL = '<path fill="#B3BEC4" d="M76 96h68l-7 16H83z"/><path fill="#B3BEC4" d="M8 10h204c0 58-40 90-102 90S8 68 8 10z"/><path fill="#fff" d="M8 10h196c0 54-38 84-98 84S8 64 8 10z"/><rect width="220" height="13" rx="6.5" fill="#DDE3E6"/>';

export function piles(words) {
  // 두 더미의 냄비는 크기가 같다. 많아지면 한 층을 넓혀서 높이가 비슷하게 남는다.
  const wide = Math.max(4, Math.round(Math.sqrt(Math.max(...words.map(([, n]) => n))) * 0.7)), W = 50, H = 36;
  const pile = (n) => {
    const high = Math.ceil(n / wide) * H + 4;
    const pots = Array.from({ length: n }, (_, i) => `<use href="#little-pot" x="${(i % wide) * W + 1}" y="${high - 40 - Math.floor(i / wide) * H}" width="48" height="40"/>`).join('');
    return `<svg viewBox="0 0 ${wide * W} ${high}" role="img" aria-label="작은 냄비 ${n}개">${pots}</svg>`;
  };
  return `<figure class="piles"><svg width="0" height="0" aria-hidden="true"><symbol id="little-pot" viewBox="0 0 48 40">${LOGO.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</symbol></svg>
${words.map(([word, n]) => `<div>${n ? pile(n) : `<svg class="bare" viewBox="0 0 220 112" role="img" aria-label="빈 그릇">${BOWL}</svg>`}<p>${word} <b>${n}번</b></p></div>`).join('\n')}
</figure>`;
}

// 되물은 답은 물음표, 그냥 답한 것은 점. wide 는 한 줄에 몇 개를 놓을지. 획 하나로 이어 그려 HTML 이 길어지지 않는다.
const at = (n, wide, draw) => Array.from({ length: n }, (_, i) => draw((i % wide) * 10 + 5, Math.floor(i / wide) * 12 + 6)).join('');
export function marks(all, asked, wide) {
  const ask = at(asked, wide, (x, y) => `M${x - 2.2} ${y - 2.3}a2.2 2.2 0 1 1 3.2 2q-1 .5-1 1.7M${x} ${y + 4}h.01`);
  const dots = at(all, wide, (x, y) => `M${x} ${y}h.01`).split(/(?=M)/).slice(asked).join('');
  return `<svg class="marks" viewBox="0 0 ${wide * 10} ${Math.ceil(all / wide) * 12}" role="img" aria-label="답 ${all}편 가운데 ${asked}편이 되물었습니다"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#FCCBD6" stroke-width="4" d="${dots}"/><path stroke="#8F1F10" stroke-width="1.9" d="${ask}"/></g></svg>`;
}
// 문장 하나에 점 하나. 그대로 남은 것만 짙다.
export function specks(all, kept, wide = Math.ceil(Math.sqrt(all * 1.6))) {
  const dots = at(all, wide, (x, y) => `M${x} ${y}h.01`).split(/(?=M)/);
  return `<svg viewBox="0 0 ${wide * 10} ${Math.ceil(all / wide) * 12}" role="img" aria-label="${all}개 가운데 ${kept}개"><g fill="none" stroke-width="7.6" stroke-linecap="round"><path stroke="#FCCBD6" d="${dots.slice(kept).join('')}"/><path stroke="#8F1F10" d="${dots.slice(0, kept).join('')}"/></g></svg>`;
}

// 사람마다 빈 그릇 하나. 추천서를 보낸 사람의 그릇에는 app/bowls.js 가 밥을 담는다.
export const bowls = (base, people) => `<ul class="bowls">${people.map((p, i) => `<li><a href="${base}to/${p.id}/" data-to="${p.id}"><svg viewBox="0 -46 220 158" aria-hidden="true">${i ? '' : `<symbol id="bowl" viewBox="0 0 220 112">${BOWL}</symbol>`}<g class="rice"><path fill="#fff" d="M22 6C22-22 58-44 110-44s88 22 88 50z"/><path fill="none" stroke="#B3BEC4" stroke-width="5" stroke-linecap="round" d="M66-14l9-5M104-28l10 1M146-16l9 5M112-6l10-2"/></g><use href="#bowl" width="220" height="112"/></svg>${p.name}</a></li>`).join('')}</ul>`;
