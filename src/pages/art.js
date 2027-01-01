// 추천서가 없을 때 보여 주는 냄비들. 상태마다 냄비가 다르게 생겼다.
import { readFileSync } from 'node:fs';

const POT = readFileSync(new URL('../art/iron-pot.svg', import.meta.url), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');

// 받는 화면에서 이미 받은 뚜껑과 냄비 그림만 쓴다. 인터넷이 끊긴 뒤에도 그려져야 한다.
const state = (id, extra = '') => `<div class="state-pot ${id}" aria-hidden="true"><div class="lid"></div><div class="pot red"></div>${extra}</div>`;
export const statePot = {
  // 뚜껑이 열린 빈 냄비
  empty: state('empty'),
  // 오른쪽 손잡이가 떨어졌다
  broken: state('broken', '<div class="pot red chip"></div>'),
  // 뚜껑이 안 열린다
  offline: state('offline'),
};

// 낱말이 나온 횟수만큼 작은 냄비를 쌓는다. 냄비 하나가 한 번이다. 한 번도 안 나온 말에는 빈 그릇을 놓는다.
export function piles(base, words) {
  // 두 더미의 냄비는 크기가 같다. 많아지면 한 층을 넓혀서 높이가 비슷하게 남는다.
  const wide = Math.max(4, Math.round(Math.sqrt(Math.max(...words.map(([, n]) => n))) * 0.7)), W = 50, H = 34;
  const pile = (n) => {
    const high = Math.ceil(n / wide) * H + 4;
    const pots = Array.from({ length: n }, (_, i) => `<use href="#little-pot" x="${(i % wide) * W + 1}" y="${high - 40 - Math.floor(i / wide) * H}" width="48" height="40"/>`).join('');
    return `<svg viewBox="0 0 ${wide * W} ${high}" role="img" aria-label="작은 냄비 ${n}개">${pots}</svg>`;
  };
  return `<figure class="piles"><svg width="0" height="0" aria-hidden="true"><symbol id="little-pot" viewBox="-2 10 84 71">${POT}</symbol></svg>
${words.map(([word, n]) => `<div>${n ? pile(n) : `<img class="bare" src="${base}pots/bowl.webp" alt="빈 그릇" width="320" height="192">`}<p>${word} <b>${n}번</b></p></div>`).join('\n')}
</figure>`;
}

// 되물은 답은 물음표, 그냥 답한 것은 점. wide 는 한 줄에 몇 개를 놓을지. 획 하나로 이어 그려 HTML 이 길어지지 않는다.
const at = (n, wide, draw) => Array.from({ length: n }, (_, i) => draw((i % wide) * 10 + 5, Math.floor(i / wide) * 12 + 6)).join('');
export function marks(all, asked, wide) {
  const ask = at(asked, wide, (x, y) => `M${x - 2.2} ${y - 2.3}a2.2 2.2 0 1 1 3.2 2q-1 .5-1 1.7M${x} ${y + 4}h.01`);
  const dots = at(all, wide, (x, y) => `M${x} ${y}h.01`).split(/(?=M)/).slice(asked).join('');
  return `<svg class="marks" viewBox="0 0 ${wide * 10} ${Math.ceil(all / wide) * 12}" role="img" aria-label="답 ${all}편 가운데 ${asked}편이 되물었습니다"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="dots" stroke-width="4" d="${dots}"/><path class="hits" stroke-width="1.9" d="${ask}"/></g></svg>`;
}
// 문장 하나에 점 하나. 그대로 남은 것만 짙다.
export function specks(all, kept, wide = Math.ceil(Math.sqrt(all * 1.6))) {
  const dots = at(all, wide, (x, y) => `M${x} ${y}h.01`).split(/(?=M)/);
  return `<svg viewBox="0 0 ${wide * 10} ${Math.ceil(all / wide) * 12}" role="img" aria-label="${all}개 가운데 ${kept}개"><g fill="none" stroke-width="7.6" stroke-linecap="round"><path class="dots" d="${dots.slice(kept).join('')}"/><path class="hits" d="${dots.slice(0, kept).join('')}"/></g></svg>`;
}

// 천 문장이 넘으면 점을 하나씩 적지 않고 무늬로 깐다. 그대로 남은 것만 그 위에 짙게 찍는다.
export function field(all, kept, wide = Math.ceil(Math.sqrt(all * 1.6))) {
  const full = Math.floor(all / wide), left = all % wide;
  return `<svg viewBox="0 0 ${wide * 10} ${Math.ceil(all / wide) * 12}" role="img" aria-label="${all}개 가운데 ${kept}개"><defs><pattern id="speck" width="10" height="12" patternUnits="userSpaceOnUse"><circle class="speck" cx="5" cy="6" r="3.1"/></pattern></defs><path fill="url(#speck)" d="M0 0h${wide * 10}v${full * 12}H0z${left ? `M0 ${full * 12}h${left * 10}v12H0z` : ''}"/><path class="hits" fill="none" stroke-width="9" stroke-linecap="round" d="${at(kept, wide, (x, y) => `M${x} ${y}h.01`)}"/></svg>`;
}

// 사람마다 빈 그릇 하나. 추천서를 보낸 사람의 그릇에는 app/bowls.js 가 밥을 담는다.
export const bowls = (base, people) => `<ul class="bowls">${people.map((p) => `<li><a href="${base}to/${p.id}/" data-to="${p.id}"><span><img class="rice" src="${base}pots/rice.webp" alt="" loading="lazy"></span>${p.name}</a></li>`).join('')}</ul>`;
