// 냄비 한 개의 속. 빌드할 때도, 화면에서 말을 바꿀 때도 이 틀 하나를 쓴다.
import { aiName, dayName, esc, genrank, linkName } from './html.js';

export const EAR = 'M0 8C10-6 42-4 42 26 42 50 20 64 0 60V46C13 48 27 42 27 27 27 14 12 14 0 21z';
export const EAR_IN = 'M0 60C20 64 42 50 42 26c0-6-1.5-11-4-15 5 24-14 42-38 41z';
const ear = (side) => `<span class="ear ${side}"><svg viewBox="0 0 42 66" aria-hidden="true"><path d="${EAR}"/><path class="in" d="${EAR_IN}"/></svg></span>`;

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

export function artOf(thingId, wide) {
  return wide && thingId === 'plant' ? 'plant-wide' : thingId;
}

// 쓰는 화면에서 냄비 셋을 부르는 말. 「다른 말」 단추 셋을 귀로도 가릴 수 있게 붙인다.
export const SEATS = ['첫째 냄비', '둘째 냄비', '셋째 냄비'];

// 쓰는 화면에서 고른 말이 이번 주 답에서 새로 골라 온 것이면 그렇다고 적는다. 받는 사람을 아직 안 정한 말이면 이 사람에게 어울리는지 봐 달라고 한다.
export function potInner({ line, thing, ai, base, live, first = false, swap = '' }) {
  const wide = first && thing.id === 'plant';
  const more = swap ? `<button type="button" data-swap aria-label="${swap}, 다른 말">다른 말</button>` : '';
  return `${ear('l')}${ear('r')}<span class="item${wide ? ' wide' : ''}"><img src="${base}art/${artOf(thing.id, wide)}.svg" alt=""></span>`
    + `<div class="rim"></div><div class="body"${swap ? ' aria-live="polite"' : ''}>`
    + `<p class="say${sizeOf(line.text)}">${esc(line.text)}</p>`
    + `<div class="src"><b>${esc(thing.name)}에게 한 말입니다.</b>`
    + `<p class="q">${swap && line.fresh ? `<strong>새로 들은 말${line.to.length ? '' : ', 어울리는지 봐 주세요'}</strong> ` : ''}${dayName(line.week)} 주 ${esc(aiName(ai))}의 답</p>`
    + `<p class="acts">${more}<a href="${genrank.answer(thing.question, ai)}" target="_blank" rel="noopener" title="${esc(thing.ask)}">${linkName(line.week, live)}</a></p></div></div>`;
}
