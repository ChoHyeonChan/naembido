// 말만 보고 사람을 고르는 쪽. 고르면 뚜껑이 열리며 어느 물건에게 한 말인지 나온다.
import { dayName } from '../lib/html.js';
import { lidSize } from '../lib/tower.js';
import { punchSize } from '../lib/people.js';
import { $, $$, fitBig, still } from './env.js';
import './share.js';
import { createStage } from './stage.js';
import { askStill, recount } from './still.js';

const { classList } = document.body, pot = $('.pot'), inside = $('.body', pot);
const stage = createStage($('#tower'), $('#lid'), [pot]);
fitBig();

// 이름이 있던 자리에 답이 들어온다. 냄비가 줄어 화면이 튀지 않게, 이름을 다 펴기 전의 높이를 붙든다.
function hold() {
  if (!inside.style.minHeight) inside.style.minHeight = `${inside.offsetHeight}px`;
}

function choose(a) {
  const first = classList.contains('shut');
  hold();
  $$('.names a', pot).forEach((x) => (x === a ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')));
  $('#punch').textContent = a.dataset.ask;
  $('#punch').className = `punch${punchSize({ name: a.textContent })}`;
  $('#name').textContent = a.dataset.title;
  $('#name').className = `tells ${lidSize(a.dataset.title).trim()}`;
  $('#make').href = a.href;
  $('#make').textContent = `${a.dataset.title} 쓰기`;
  classList.remove('shut', 'pick');
  $('[data-again]', pot).focus({ preventScroll: true });
  if (!first) return;
  stage.start(420);
  // 작은 화면에서도 다음에 누를 단추가 보이게 내리되, 열리는 뚜껑은 화면에 남긴다.
  const low = $('#make').getBoundingClientRect().bottom + 16 - innerHeight, high = $('#lid').getBoundingClientRect().top - 24;
  if (low > 0) scrollBy({ top: Math.max(0, Math.min(low, high)), behavior: still ? 'auto' : 'smooth' });
}

pot.addEventListener('click', (e) => {
  if (e.target.closest('[data-again]')) {
    classList.add('pick');
    $('.names [aria-current]', pot).focus({ preventScroll: true });
    return;
  }
  const more = e.target.closest('[data-more]');
  if (more) {
    hold();
    const rest = $$('.names [hidden]', pot);
    rest.forEach((a) => { a.hidden = false; });
    more.remove();
    rest[0].focus({ preventScroll: true });
    return;
  }
  const a = e.target.closest('.names a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  choose(a);
});

// 칭찬한 횟수를 지금 받은 답에서 다시 센다. 못 받거나 다른 주의 답이면 월요일에 세어 둔 수를 그대로 둔다.
askStill(pot.dataset.thing).then((now) => {
  if (recount(pot.dataset.thing, now)) $('#live').lastChild.textContent = `에서 ${dayName(now.at)}에 답 ${now.answers}편을 받아 센 수입니다.`;
}).catch(() => {});
