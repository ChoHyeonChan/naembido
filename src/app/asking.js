// 추천서 끝에 덧붙이는 물음 하나. 다른 것으로 바꾸거나 뺄 수 있다.
import { askInner, askTitle, nextAsk } from '../lib/asking.js';
import { toOf } from '../lib/people.js';
import { $, loadSite, toast } from './env.js';

// letter.ask 가 빈 글이면 안 묻는 것이다. changed 는 바뀐 것을 적어 두는 일.
export function setupAsk(letter, person, changed) {
  const box = $('#askBox'), next = $('#askNext'), off = $('#askOff');
  function show(site) {
    const ask = site.asks.get(letter.ask);
    $('#askWhom').textContent = askTitle(toOf(person(), letter.call.trim()));
    if (ask) $('#askText').innerHTML = askInner({ ask, thing: site.things.get(ask.thing), ai: site.ais.get(ask.ai), live: site.live });
    $('#askText').hidden = off.hidden = !ask;
    next.textContent = ask ? '다른 질문' : '질문 넣기';
    box.classList.toggle('none', !ask);
  }
  const set = (site, id) => {
    letter.ask = id;
    show(site);
  };
  const press = (button, pick) => button.addEventListener('click', async () => {
    try {
      const site = await loadSite();
      set(site, pick(site));
      changed();
    } catch {
      toast('질문을 가져오지 못했습니다. 인터넷을 확인하고 한 번 더 눌러 주세요.');
    }
  });
  press(next, (site) => (letter.ask ? nextAsk([...site.asks.values()], person(), letter.ask).id : person().ask));
  press(off, () => '');
  off.addEventListener('click', () => next.focus());
  return { show, set };
}
