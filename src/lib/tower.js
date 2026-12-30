// 냄비 한 개의 속. 빌드할 때도, 화면에서 말을 바꿀 때도 이 틀 하나를 쓴다.
import { aiName, dayName, esc, genrank, linkName } from './html.js';

// 냄비에 붙은 꽃. 위에서부터 양귀비, 들국화, 풀 가지다.
export const FLOWERS = ['poppy', 'daisy', 'sprig'];

// 글이 짧을수록 크게.
export function sizeOf(text) {
  const n = [...text].length;
  if (n < 16) return ' s';
  if (n < 27) return ' m';
  return n > 60 ? ' xl' : '';
}

export function lidSize(name) {
  const n = [...name].length;
  return n > 13 ? ' tiny' : n > 9 ? ' small' : n > 6 ? ' mid' : '';
}

// 쓰는 화면에서 냄비 셋을 부르는 말. 「다른 말」 단추 셋을 귀로도 가릴 수 있게 붙인다.
export const SEATS = ['첫째 냄비', '둘째 냄비', '셋째 냄비'];

// 쓰는 화면에서 고른 말이 이번 주 답에서 새로 골라 온 것이면 그렇다고 적는다.
// flower 를 주면 꽃무늬 냄비가 되고, 안 주면 그 말을 들은 물건이 찍힌다.
// act 는 「다른 말」 자리에 놓을 다른 단추, tail 은 냄비 속 맨 끝에 더 넣을 것이다(/who/ 에서 쓴다).
export function potInner({ line, thing, ai, base, live, flower = '', swap = '', act = '', tail = '' }) {
  const more = swap ? `<button type="button" data-swap aria-label="${swap}, 다른 말">다른 말</button>` : act;
  return `<span class="item" data-thing="${thing.id}"><img src="${base}${flower ? `pots/${flower}.webp` : `art/${thing.id}.svg`}" alt=""></span>`
    + `<div class="body"${swap ? ' aria-live="polite"' : ''}>`
    + `<p class="say${sizeOf(line.text)}">${esc(line.text)}</p>`
    + `<div class="src"><b>${esc(thing.name)}에게 한 말입니다.</b>`
    + `<p class="q">${swap && line.fresh ? `<strong>새로 들은 말</strong> ` : ''}${dayName(line.week)} 주 ${esc(aiName(ai))}의 답</p>`
    + `<p class="acts">${more}<a href="${genrank.answer(thing.question, ai)}" target="_blank" rel="noopener" title="${esc(thing.ask)}">${linkName(line.week, live)}</a></p></div>${tail}</div>`;
}
