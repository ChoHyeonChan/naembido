// 보내기, 받는 화면 먼저 보기, 그림으로 저장. 보내고 나면 다음 사람을 묻는다.
import { nextFor } from '../lib/again.js';
import { dayName } from '../lib/html.js';
import { tidy } from '../lib/ink.js';
import { josa } from '../lib/josa.js';
import { LIMIT, encodeLetter } from '../lib/letter.js';
import { $, $$, PEEK, base, busy, given, loadSite, toast } from './env.js';
import { keepsake, sends } from './keepsake.js';
import * as sent from './sent.js';

const SAVE = `그림으로 ${sends ? '보내기' : '저장'}`;
const TOO_LONG = `글씨가 길어서 보낼 수 없습니다. 조금 짧게 쓰거나 ${josa(`「${SAVE}」`, '을를')} 눌러 주세요.`;
const touch = matchMedia('(pointer: coarse)').matches;
const now = () => {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

export function setupSend({ letter, title, whom, birthday, ready, written, wipe, draftKey }) {
  let done = false;

  async function address() {
    const site = await loadSite();
    const hash = encodeLetter({ ...letter, text: letter.text ?? '', strokes: letter.text === null ? letter.strokes : [], day: now() }, site.order);
    return new URL(`${base}r/${letter.to}/#${hash}`, location.origin).href;
  }
  const why = (err, other) => toast(err instanceof RangeError ? TOO_LONG : other);

  /* 이 기기에서 보낸 추천서 */
  const nameOf = (id) => $(`#pick a[data-to="${id}"]`)?.textContent;
  function showLog() {
    const rows = sent.list().filter((r) => nameOf(r.to)).reverse();
    $('#log').hidden = !rows.length;
    $('#log ul').replaceChildren(...rows.slice(0, 6).map((r) => Object.assign(document.createElement('li'), { textContent: `${nameOf(r.to)}, ${dayName(r.day)}` })));
    $$('#pick a').forEach((a) => a.toggleAttribute('data-sent', rows.some((r) => r.to === a.dataset.to)));
  }
  $('#forget').addEventListener('click', () => {
    sent.clear();
    showLog();
    toast('이 기기에 적어 둔 목록을 지웠습니다.');
  });

  function finish(copied) {
    done = true;
    // 남아 있는 글에 보냈다고 표시만 한다. 고치면 글을 새로 적으면서 표시가 떨어진다.
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey));
      if (draft) sessionStorage.setItem(draftKey, JSON.stringify({ ...draft, sent: true }));
    } catch { /* 표시가 없으면 답장할 때 한 번 더 물을 뿐이다 */ }
    sent.add(letter.to, new Date(now()).toISOString().slice(0, 10));
    showLog();
    const left = $$('#pick a').filter((a) => !a.hasAttribute('data-sent')).slice(0, 3);
    $('#sent').hidden = false;
    $('#sentSaid').textContent = `${title()}${copied ? ' 주소를 복사했습니다. 카톡이나 문자에 붙여 넣어 보내 주세요.' : '를 보냈습니다.'}`;
    $('#next').replaceChildren(...left.map((a) => Object.assign(document.createElement('a'), { className: 'btn', href: `${base}to/${a.dataset.to}/`, textContent: a.textContent })));
    $('#nextSaid').hidden = !left.length;
    showLater();
    $('#sent').scrollIntoView({ block: 'nearest' });
  }
  // 방금 보낸 분께 다음에 쓸 날. 정해진 날이 가까이 있으면 그날을, 없으면 생신을 달력에 넣게 한다.
  function showLater() {
    const day = nextFor(JSON.parse($('#sent').dataset.days), letter.to, new Date(now()).toISOString().slice(0, 10));
    const birth = $('#day').cloneNode(true);
    birth.removeAttribute('id');
    birth.className = 'btn';
    const links = [birth];
    if (day) links.unshift(Object.assign(document.createElement('a'), { className: 'btn', href: `${base}cal/day-${day.date}-${letter.to}.ics`, textContent: `${josa(day.name, '을를')} 달력에 넣기` }));
    $('#laterSaid').textContent = `${day ? `${dayName(day.date)} ${day.name}` : birthday()}에 한 장 더 어떠세요?`;
    $('#later').replaceChildren(...links);
  }
  $('#next').addEventListener('click', (e) => { if (e.target.closest('a')) wipe(); });

  $('#send').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    if (!ready()) return;
    let url;
    try {
      url = await address();
    } catch (err) {
      why(err, '주소를 만들지 못했습니다. 인터넷을 확인하고 한 번 더 눌러 주세요.');
      return;
    }
    if (navigator.share && touch) {
      try {
        // 누가 보냈는지 모르는 주소는 누르기 겁난다. 이름을 적었으면 이름부터 말한다.
        const from = letter.from.trim();
        await navigator.share({ title: title(), text: from ? `${josa(from, '이가')} ${title()}를 썼습니다.` : `${title()}입니다.`, url });
        finish(false);
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      finish(true);
    } catch {
      $('#manual').hidden = false;
      $('#manual input').value = url;
      $('#manual input').select();
      $('#manual').scrollIntoView({ block: 'center' });
      toast('복사가 막혀 있습니다. 보내기 아래에 뜬 주소를 길게 눌러 복사해 주세요.');
    }
  }));

  // 아직 아무것도 안 썼으면 다 쓴 보기를 연다.
  $('#peek').addEventListener('click', (e) => {
    if (!written()) return;
    e.preventDefault();
    busy(e.currentTarget, async () => {
      const page = window.open('', '_blank');
      // 저장을 막아 둔 브라우저에서는 「아직 안 보냈습니다」 띠 없이 연다.
      const store = (work) => { try { work((page ?? window).sessionStorage); } catch { /* 띠만 안 나온다 */ } };
      // 새 탭은 이 탭의 저장소를 베껴 간다. 받는 화면에 쓰던 글이 남지 않게 지운다.
      if (page) store((s) => s.removeItem(draftKey));
      try {
        const url = await address();
        store((s) => s.setItem(PEEK, new URL(url).hash));
        (page ?? window).location.href = url;
      } catch (err) {
        page?.close();
        why(err, '받는 화면을 만들지 못했습니다. 한 번 더 눌러 주세요.');
      }
    });
  });

  $('#save').textContent = SAVE;
  $('#save').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    if (!ready()) return;
    try {
      const site = await loadSite();
      const how = await keepsake(
        { title: title(), whom: whom(), from: letter.from.trim().slice(0, LIMIT.from), when: letter.when.trim(), ask: site.asks.get(letter.ask)?.text, text: (letter.text ?? '').trim(), strokes: letter.text === null ? tidy(letter.strokes) : [] },
        letter.lines.map((id) => given(site, id)),
      );
      if (how === 'sent') finish(false);
      if (how === 'saved') toast('그림을 저장했습니다.');
    } catch (err) {
      if (err.name !== 'AbortError') toast('그림을 만들지 못했습니다. 한 번 더 눌러 주세요.');
    }
  }));

  showLog();
  // 새 사람에게 쓰기 시작하면 「보냈습니다」를 거둔다. 안 거두면 아직 안 보낸 글까지 지운다.
  const renew = () => {
    done = false;
    $('#sent').hidden = true;
  };
  // 보낸 글을 새로 고쳐 다시 폈을 때. 「보냈습니다」는 다시 띄우지 않는다.
  const resume = () => { done = true; };
  return { done: () => done, renew, resume };
}
