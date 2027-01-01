// 세어 본 결과(/found/)의 한 절. 여섯 AI 의 칭찬이 한 주 뒤에 몇 문장 남았나.
import { dayName, num } from '../lib/html.js';
import { field } from './art.js';

// 백에 다섯도 안 남은 주에만 적는다. 견준 답이 적은 주에도 적지 않는다.
export function stayOf(ctx) {
  const s = ctx.stay;
  return s && s.pairs >= 200 && s.kept * 20 < s.praise ? s : null;
}

export function stayPart(ctx) {
  const s = stayOf(ctx);
  return s ? `<h2>AI의 칭찬은 한 주를 거의 못 갑니다</h2>
<figure class="week-field">${field(s.praise, s.kept)}<p>AI ${ctx.ais.length}곳의 지난 칭찬 ${num(s.praise)}문장 가운데 <b>그대로 ${s.kept}문장</b></p></figure>
<p>${dayName(s.before)} 주와 ${dayName(s.week)} 주에 똑같이 물은 답 ${s.pairs}편씩을 글자까지 견줬습니다. 골라 둔 말은 다음 주에도 여기 남아 있습니다.</p>
<p><a class="go" href="${ctx.base}#fresh">새로 들은 말로 쓰기</a></p>

` : '';
}
