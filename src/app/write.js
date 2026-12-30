// 추천서를 쓰는 화면 : 받는 사람, 세 줄, 마지막 줄. 보내는 일은 send.js 가 한다.
import { askTitle, nextAsk } from '../lib/asking.js';
import { besideOf, praisedOf } from '../lib/head.js';
import { keep as unbroken } from '../lib/html.js';
import { PAD, tidy } from '../lib/ink.js';
import { josa } from '../lib/josa.js';
import { askOf, birthOf, birthdayOf, hintOf, punchSize, signOf, sinceOf, titleOf, toOf } from '../lib/people.js';
import { nextLine, suits } from '../lib/swap.js';
import { FLOWERS, SEATS, lidSize, potInner } from '../lib/tower.js';
import { $, $$, DRAFT, REPLY, base, fitBig, given, loadSite, sound, still, takeOnce, toast } from './env.js';
import { setupAsk } from './asking.js';
import { checkNow } from './now.js';
import { createPad, drawInk, inkHeight } from './pen.js';
import { setupSend } from './send.js';
import { recountAsked } from './still.js';
import { createStage } from './stage.js';

const pots = $$('#tower .pot');
// PC 에서는 냄비 셋이 한 화면에 들어온다. 셋 다 꽃과 말을 감췄다가 차례로 연다.
const stage = createStage($('#tower'), $('#lid'), pots, matchMedia('(min-width:1000px)').matches ? 3 : 1);
const letter = { to: document.body.dataset.to, lines: pots.map((p) => p.dataset.line), call: '', from: '', when: '', ask: $('#askBox').dataset.ask, text: null, strokes: [] };
const heard = new Set(letter.lines);

let person = { id: letter.to, name: $(`#pick a[data-to="${letter.to}"]`).textContent, title: $('#name').textContent, elder: $('#day').textContent.startsWith('생신') };
const title = () => (letter.call.trim() ? `${letter.call.trim()} 추천서` : titleOf(person));
const whom = () => toOf(person, letter.call.trim());

/* 쓰던 글은 이 탭에만 남긴다. 탭을 닫으면 사라진다. */
function keep() {
  // 손으로 복사하라고 띄운 주소는 고치기 전의 것이니 거둔다.
  $('#manual').hidden = true;
  try {
    sessionStorage.setItem(DRAFT, JSON.stringify({ ...letter, strokes: tidy(letter.strokes), sent: sender.done() }));
  } catch {
    // 저장을 막아 둔 브라우저에서는 그냥 넘어간다.
  }
}
function recall() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT));
    return sound(draft) ? draft : null;
  } catch {
    return null;
  }
}

function showTitle() {
  const name = $('#name');
  name.textContent = title();
  name.className = lidSize(title()).trim();
  $('#padTo').textContent = `${whom()} 할 말입니다.`;
  $('#askWhom').textContent = askTitle(whom());
}

// 냄비에 담긴 세 줄이 지금도 GenRank.com 에 있는지 서버에 물어 맨 아래 냄비 첫 줄에 적는다.
const check = (site) => checkNow(letter.lines.map((id) => site.lines.get(id)));
const potHtml = (site, i) => potInner(given(site, letter.lines[i], { flower: FLOWERS[i], swap: SEATS[i] }));
function fill(site, i) {
  pots[i].dataset.line = letter.lines[i];
  pots[i].innerHTML = potHtml(site, i);
}
// 제목은 지금 첫 냄비에 붙은 말의 물건을 부른다. 「AI가 무쇠냄비를 50번, 화분을 41번 칭찬했습니다」
function showBeside(site) {
  const thing = besideOf(letter.lines.map((id) => site.things.get(site.lines.get(id).thing)), [...site.things.values()]);
  $('#beside').innerHTML = praisedOf(thing);
  recountAsked(thing.id);
}
// 「다른 말」 단추는 그대로 두고 속만 바꾼다. 연달아 눌러도 손가락 밑에서 단추가 사라지지 않고, 냄비도 줄지 않는다.
function refill(site, i) {
  const pot = pots[i], body = $('.body', pot);
  const next = Object.assign(document.createElement('template'), { innerHTML: potHtml(site, i) }).content;
  // 글은 냄비 가운데에 놓인다. 짧은 말로 바뀔 때 단추가 따라 올라가지 않게, 처음 누른 자리를 바닥에서 재어 붙들어 둔다.
  const box = body.getBoundingClientRect(), under = box.bottom - $('.acts', body).getBoundingClientRect().bottom;
  Object.assign(body.style, { minHeight: `${box.height}px`, paddingBottom: `${under}px`, justifyContent: 'flex-end' });
  pot.dataset.line = letter.lines[i];
  // 꽃 그림은 그대로 둔다. 인터넷이 끊겨도 다시 피어야 한다.
  $('.item', pot).dataset.thing = $('.item', next).dataset.thing;
  for (const part of ['.say', '.src b', '.src .q', '.acts a']) $(part, pot).replaceWith($(part, next));
  // 화면은 픽셀 단위로만 옮겨진다. 냄비도 픽셀에 맞춰 자라야 이어 누를 때 틀어진 만큼이 쌓이지 않는다.
  body.style.minHeight = `${Math.ceil(body.getBoundingClientRect().height)}px`;
}

/* 받는 사람. 잘못 눌렀다 돌아와도 고른 말과 뚜껑 이름이 그대로 있게 사람마다 적어 둔다. */
const left = new Map();
function choose(site, id, lines) {
  if (id !== letter.to) {
    if (sender.done()) {
      wipe();
      left.clear();
      sender.renew();
    } else left.set(letter.to, { lines: letter.lines, call: letter.call, ask: letter.ask });
    lines ??= left.get(id)?.lines;
    $('#call').value = letter.call = left.get(id)?.call ?? '';
  }
  const moved = id !== letter.to;
  person = site.people.get(id);
  letter.to = id;
  if (moved) asking.set(site, left.get(id)?.ask ?? person.ask);
  letter.lines = lines ?? [...person.first];
  letter.lines.forEach((l) => heard.add(l));
  $('#punch').textContent = askOf(person);
  $('#punch').className = `punch${punchSize(person)}`;
  $('#said').innerHTML = unbroken(sinceOf(person));
  $('#whom').textContent = toOf(person);
  showBeside(site);
  $('#typed').placeholder = person.hint;
  $('#tip').textContent = `「${hintOf(person)}」`;
  $('#from').placeholder = signOf(person);
  $('#call').placeholder = person.name;
  $('#when').placeholder = `예 : ${person.once}`;
  $('#day').href = `${base}when/birthday/#${id}`;
  $('#day').textContent = `${birthOf(person)}을 달력에 넣기`;
  // 첫 화면 아래 목록에서도 지금 고른 사람의 추천서로 간다. 그 사람에게 못 건넬 새 말은 감춘다.
  $$('.store a[href*="?with="]:not([data-for])').forEach((a) => {
    a.href = a.href.replace(/\/to\/[a-z]+\//, `/to/${id}/`);
    a.closest('li').hidden = !suits(site.lines.get(new URL(a.href).searchParams.get('with')), person);
  });
  const fresh = $('#fresh');
  if (fresh) fresh.hidden = !$('li:not([hidden])', fresh);
  $$('#pick a').forEach((a) => (a.dataset.to === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  showTitle();
  pots.forEach((_, i) => fill(site, i));
  check(site);
  centerPick(still ? 'auto' : 'smooth');
}

// 고른 사람이 옆으로 밀려 안 보이지 않게 한다.
function centerPick(behavior) {
  const on = $('#pick [aria-current]'), box = $('#pick');
  box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior });
}

// 마지막에 누른 사람. 말 창고를 기다리는 동안 다른 사람을 눌렀으면 나중에 누른 쪽이 이긴다.
let wanted = letter.to;
$('#pick').addEventListener('click', async (e) => {
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  // 사람마다 따로 있는 페이지에서는 아래 목록도 바뀌어야 하니 그냥 옮겨 간다.
  if (!('home' in document.body.dataset)) {
    if (sender.done()) wipe();
    return;
  }
  e.preventDefault();
  try {
    if (await turnTo(a.dataset.to)) history.pushState(null, '', a.href);
  } catch {
    // 말 창고를 못 받으면 그 사람의 페이지로 그냥 옮겨 간다.
    location.href = a.href;
  }
});
async function turnTo(id) {
  wanted = id;
  const site = await loadSite();
  if (id !== wanted || id === letter.to) return false;
  choose(site, id);
  document.title = `${titleOf(person)} 쓰기 : 냄비도 듣는 칭찬`;
  stage.start(700);
  keep();
  return true;
}
// 뒤로 가면 앞에서 고른 사람으로 돌아간다. 첫 화면은 아빠다.
if ('home' in document.body.dataset) {
  const first = letter.to;
  addEventListener('popstate', () => {
    turnTo(location.pathname.match(/\/to\/([a-z]+)\//)?.[1] ?? first).catch(() => location.reload());
  });
} else {
  // 첫 화면에서 사람을 바꾼 기록은, 새로 고친 뒤에는 이 문서가 되돌리지 못한다. 그 주소를 새로 연다.
  const here = location.pathname;
  addEventListener('popstate', () => { if (location.pathname !== here) location.reload(); });
}

/* 다른 말 */
let turn = 0;
$('#tower').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-swap]');
  if (!button) return;
  const seat = pots.indexOf(button.closest('.pot'));
  const slow = setTimeout(() => { button.textContent = '찾는 중'; }, 250);
  let label = '다른 말';
  try {
    const site = await loadSite();
    turn += 1;
    const { line, again } = nextLine(site, letter, { seat, heard, turn });
    if (again) toast(`${toOf(person)} 건넬 말을 다 보셨습니다. 처음부터 다시 보여 드립니다.`);
    heard.add(line.id);
    letter.lines[seat] = line.id;
    check(site);
    stage.swap(seat, () => {
      // 말이 길어져 단추가 밀리면 그만큼 화면을 옮긴다. 같은 자리를 이어 두드려도 빗나가지 않는다.
      const was = button.getBoundingClientRect().top;
      refill(site, seat);
      showBeside(site);
      scrollBy(0, button.getBoundingClientRect().top - was);
    });
    keep();
  } catch {
    // 지나가는 알림만으로는 놓친다. 그 냄비에 까닭을 적어 두고, 다시 눌러 말이 바뀌면 지워진다.
    $('.q', pots[seat]).textContent = '다른 말을 가져오지 못했습니다. 인터넷을 확인해 주세요.';
    label = '다시 찾기';
  } finally {
    clearTimeout(slow);
    button.textContent = label;
  }
});

/* 아래 목록에서 고른 말은 첫 냄비에 담는다 */
$('.store').addEventListener('click', async (e) => {
  const a = e.target.closest('a[href*="?with="]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  // 다른 사람에게 어울리는 말은 그 사람 추천서에 담는다. 사람마다 따로 있는 페이지에서는 그냥 옮겨 간다.
  const who = a.dataset.for ?? letter.to, moves = who !== letter.to;
  if (moves && !('home' in document.body.dataset)) return;
  e.preventDefault();
  try {
    const site = await loadSite();
    useFirst(site, new URL(a.href).searchParams.get('with'), who);
    if (moves) {
      document.title = `${titleOf(person)} 쓰기 : 냄비도 듣는 칭찬`;
      history.pushState(null, '', `${base}to/${who}/`);
    }
    scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    stage.start(900);
    keep();
  } catch {
    location.href = a.href;
  }
});
function useFirst(site, id, who = letter.to) {
  wanted = who;
  const { thing } = site.lines.get(id);
  const rest = [...(who === letter.to ? letter.lines : []), ...site.people.get(who).first].filter((l) => l !== id && site.lines.get(l).thing !== thing);
  choose(site, who, [id, ...new Set(rest)].slice(0, 3));
}

/* 마지막 줄 */
const hint = $('#hint');
if (matchMedia('(pointer: fine)').matches) $('#how').textContent = '여기에 마우스로 써 주세요';
function showHint() {
  const byHand = letter.text === null, empty = !letter.strokes.length;
  hint.hidden = !byHand || !empty;
  $('#undo').hidden = !byHand || empty;
  $('#again').hidden = byHand ? empty : !letter.text;
  $('#pad').classList.toggle('line', byHand);
  // 멈춘 자리도 주소에 담긴다. 말없이 담지 않고, 생긴 자리에서 바로 알린다.
  $('#pauseNote').hidden = !byHand || !letter.strokes.some((s) => s[0][2]);
}
// 보낸 뒤에 고치면 아직 안 보낸 새 글이다. 「보냈습니다」를 거둬야 사람을 바꿀 때 지워지지 않는다.
const edited = () => {
  if (sender.done()) sender.renew();
  keep();
};
const pad = createPad($('#ink'), letter.strokes, () => { showHint(); edited(); });

function typing(on) {
  letter.text = on ? $('#typed').value : null;
  $('#ink').hidden = on;
  $('#typed').hidden = !on;
  $('#toggle').textContent = on ? '손으로 쓰기' : '키보드로 쓰기';
  showHint();
  if (!on) pad.draw();
}
$('#toggle').addEventListener('click', () => {
  typing(letter.text === null);
  if (letter.text !== null) $('#typed').focus();
  keep();
});
function erase() {
  if (letter.text !== null) letter.text = $('#typed').value = '';
  letter.strokes.length = 0;
  pad.draw();
  showHint();
}
$('#again').addEventListener('click', () => {
  erase();
  (letter.text === null ? $('#ink') : $('#typed')).focus();
  keep();
});
$('#undo').addEventListener('click', () => {
  letter.strokes.pop();
  pad.draw();
  showHint();
  if (!letter.strokes.length) $('#ink').focus();
  edited();
});
for (const [id, key] of [['typed', 'text'], ['when', 'when'], ['from', 'from'], ['call', 'call']]) {
  const field = $(`#${id}`);
  // 붙여 넣은 글이 칸보다 길면 브라우저가 말없이 뒤를 자른다.
  field.addEventListener('paste', (e) => {
    const room = field.maxLength - field.value.length + field.selectionEnd - field.selectionStart;
    if ((e.clipboardData?.getData('text') ?? '').length > room) toast(`${field.maxLength}자까지만 담깁니다. 뒤가 잘렸는지 봐 주세요.`);
  });
  field.addEventListener('input', () => {
    // 마지막 줄은 한 줄이다. 줄을 바꾸면 띄어쓰기가 된다.
    if (field.value.includes('\n')) field.value = field.value.replace(/\s*\n\s*/g, ' ');
    letter[key] = field.value;
    if (key === 'call') showTitle();
    if (key === 'text') showHint();
    edited();
  });
}

// 마지막 줄로 내려가는 동안 냄비 탑이 지나가는 게 보여야 어디로 왔는지 안다.
$$('a[href="#last"], a[href="#askBox"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  $(a.getAttribute('href')).scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
}));

const written = () => (letter.text === null ? letter.strokes.length > 0 : letter.text.trim() !== '');
function ready() {
  if (written()) return true;
  toast('마지막 줄이 비어 있습니다. 한마디만 써 주세요.');
  $('#pad').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  (letter.text === null ? $('#ink') : $('#typed')).focus({ preventScroll: true });
  return false;
}

/* 답장 : 누구에게 쓰는지 맨 위에 알리고, 받은 줄을 쓰는 칸 위에 놓는다 */
function showGot({ from, strokes, text, ask }) {
  $('#replyWhom').textContent = from ? `${toOf(person, from)} 답장을` : '답장을';
  $('#gotFrom').textContent = from ? `${josa(from, '이가')} 보낸 줄입니다.` : '받은 줄입니다.';
  $('#gotText').textContent = text;
  $('#gotText').hidden = strokes.length > 0;
  $('#gotPad').hidden = !strokes.length;
  // 물어본 것이 있으면 대답할 수 있게 같이 놓는다.
  $('#gotAsk').textContent = ask ?? '';
  $('#gotAsk').hidden = !ask;
  $$('#replyNote, #got').forEach((e) => { e.hidden = false; });
  if (!strokes.length) return;
  $('#gotPad').style.aspectRatio = `${PAD.w}/${inkHeight(strokes)}`;
  drawInk($('#gotInk'), strokes);
}

// 보내고 나서 다른 사람에게 새로 쓸 때 : 앞 사람에게 쓴 글과 받은 줄을 치우고 쓰는 사람 이름만 남긴다.
function wipe() {
  erase();
  // 키보드로 쓰다가 손글씨로 바꿔 보냈으면 감춰 둔 칸에도 글이 남아 있다.
  $('#typed').value = '';
  for (const key of ['when', 'call']) $(`#${key}`).value = letter[key] = '';
  // 딸에게 「아빠」로 답장한 사람이 할머니에게도 「아빠」는 아니다. 저절로 채운 이름은 그 답장에서 끝난다.
  if (letter.by === letter.from) $('#from').value = letter.from = '';
  delete letter.by;
  delete letter.got;
  $$('#replyNote, #got').forEach((e) => { e.hidden = true; });
  keep();
}
// 세어 본 결과(/found/)에서 골라 온 질문이 어디 붙었는지 맨 위에 알린다. 질문을 바꾸거나 빼면 거둔다.
const tellAsk = (on) => { if ($('#askNote')) $('#askNote').hidden = !on; };
const asking = setupAsk(letter, () => person, () => { tellAsk(false); edited(); });
const sender = setupSend({ letter, title, whom, birthday: () => birthdayOf(person), ready, written, wipe, draftKey: DRAFT });

/* 처음 */
async function open() {
  fitBig();
  const draft = recall();
  // 새로 고쳐도 보낸 글은 보낸 글이다. 다른 사람에게 쓰러 왔으면 앞 사람에게 보낸 글을 꺼내지 않는다.
  if (draft?.sent === true) {
    if (draft.to === letter.to) sender.resume();
    else Object.assign(draft, { strokes: [], text: null, when: '' });
  }
  const asked = new URLSearchParams(location.search);
  // 코드가 오기 전에 먼저 적은 글이 있으면 그것을 쓴다.
  for (const key of ['when', 'from', 'call']) letter[key] = $(`#${key}`).value;
  if (letter.call) showTitle();
  centerPick('auto');
  stage.start(1200);
  loadSite().then((site) => {
    // 쓰다 만 추천서에서 바꾸거나 뺀 질문을 되살린다. 주소에 적어 온 질문이 있으면 그것을 담는다.
    const wish = [asked.get('ask'), draft?.to === letter.to ? draft.ask : undefined].find((id) => id === '' || site.asks.has(id));
    if (wish !== undefined && wish !== null) asking.set(site, wish);
    // 방금 받은 질문을 그대로 되묻지 않는다.
    else if (letter.got?.ask && site.asks.get(letter.ask)?.text === letter.got.ask) {
      asking.set(site, nextAsk([...site.asks.values()], person, letter.ask).id);
      keep();
    }
    tellAsk(wish && wish === asked.get('ask'));
    const me = site.people.get(letter.to);
    const drafted = draft?.to === letter.to && draft.lines?.length === letter.lines.length && draft.lines.every((id) => site.lines.has(id)) ? draft.lines : null;
    if (site.lines.has(asked.get('with'))) {
      // 쓰던 추천서가 있으면 첫 줄만 갈아 끼운다.
      if (drafted) letter.lines = drafted;
      useFirst(site, asked.get('with'));
    } else if (asked.has('back') && me.back) choose(site, letter.to, [...me.back]);
    else if (drafted && drafted.join() !== letter.lines.join()) choose(site, letter.to, drafted);
    else {
      check(site);
      if (!asked.has('ask')) return;
    }
    if (!asked.has('ask')) stage.start(900);
    // 새로 고쳤을 때 고른 말과 질문이 처음으로 돌아가지 않게, 주소에 적힌 부탁은 한 번만 듣는다.
    if (location.search) history.replaceState(null, '', location.pathname);
    keep();
  }).catch(() => {
    // 고른 말이 안 담겼는데 담긴 줄 알고 보내지 않게 한다. 주소에는 그 말이 남아 있다.
    if (asked.has('with')) toast('고르신 말을 가져오지 못했습니다. 새로 고치면 다시 담깁니다.');
  });
  if (draft) {
    letter.strokes.push(...(draft.strokes ?? []));
    // 뚜껑 이름은 그 사람 것이라, 받는 사람이 바뀌었으면 비운다. 답장에 저절로 채운 쓰는 사람도 그렇다.
    if (draft.to === letter.to) letter.by = draft.by;
    else {
      draft.call = '';
      if (draft.by === draft.from) draft.from = '';
    }
    for (const key of ['when', 'from', 'call']) $(`#${key}`).value = letter[key] ||= draft[key] ?? '';
    if (draft.text !== null && draft.text !== undefined) {
      $('#typed').value = draft.text;
      typing(true);
    }
    showTitle();
    pad.draw();
    showHint();
  }
  // 답장이면 뚜껑에 보낸 사람 이름을 먼저 적어 두고 받은 줄을 보여 준다. 첫 화면에는 받은 줄을 놓을 자리가 없다.
  // 받은 줄은 쓰던 글과 같이 적어 두고, 새로 고치면 거기서 꺼낸다. 이름은 처음 한 번만 채운다.
  const mine = (r) => sound(r) && r.strokes && r.to === letter.to;
  const reply = takeOnce(REPLY), got = [reply, draft?.got].find(mine);
  if (!got || !$('#got')) return;
  if (got === reply) {
    if (got.from) {
      letter.call = $('#call').value = [...got.from].slice(0, $('#call').maxLength).join('');
      showTitle();
    }
    if (got.by && !letter.from) letter.from = letter.by = $('#from').value = [...got.by].slice(0, $('#from').maxLength).join('');
  }
  letter.got = got;
  showGot(got);
  keep();
}
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  pots.forEach((p) => { $('.body', p).style.minHeight = ''; });
  pad.draw();
});
open();
