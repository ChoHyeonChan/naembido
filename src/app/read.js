// 추천서를 받아 보는 화면. 내용은 주소의 # 뒤에만 있다.
import { PAD } from '../lib/ink.js';
import { askFrom } from '../lib/asking.js';
import { josa } from '../lib/josa.js';
import { cautionOf, decodeLetter } from '../lib/letter.js';
import { titleOf, toOf, whyOf } from '../lib/people.js';
import { replyLine } from '../lib/reply.js';
import { FLOWERS, lidSize, potInner } from '../lib/tower.js';
import { $, $$, DRAFT, PEEK, REPLY, base, busy, fitBig, given, loadSite, sound, still, toast } from './env.js';
import { keepsake } from './keepsake.js';
import { drawInk, inkHeight, replay } from './pen.js';
import { createStage } from './stage.js';

const pots = $$('#tower .pot');
const stage = createStage($('#tower'), $('#lid'), pots);
let stopInk = () => {}, onprint = () => {};
addEventListener('beforeprint', () => onprint());
// 지금 펴 놓은 추천서
let now;

function show(part) {
  for (const id of ['opening', 'empty', 'broken', 'offline']) $(`#${id}`).hidden = id !== part;
  $('#openHead').hidden = part !== 'opening';
  const open = part === 'letter';
  for (const id of ['tower', 'read-head', 'hand', 'keepBox', 'three']) $(`#${id}`).hidden = !open;
  if (!open) $('#back').hidden = $('#asked').hidden = true;
  // 추천서가 안 열린 화면에서는 「나도 추천서 쓰기」가 가장 큰 단추다.
  $('#mine').classList.toggle('send', part === 'empty' || part === 'broken');
}

function ink(letter) {
  // 여는 중에 주소가 바뀌면 앞 추천서의 글씨가 아직 기다리고 있을 수 있다.
  stopInk();
  const canvas = $('#play');
  const drawn = letter.strokes.length > 0;
  $('#playpad').hidden = !drawn;
  $('#typedOut').hidden = drawn;
  $('#typedOut').textContent = letter.text;
  $('#typedOut').classList.toggle('s', [...letter.text].length < 10);
  $('#replayBox').hidden = !drawn || still;
  // 쓰다가 멈춘 자리가 있으면 글씨 칸 아래에 적는다. 다시 써질 때는 멈추는 바로 그 순간에 나오고, 자리는 미리 잡아 둔다.
  const pause = $('#pause');
  pause.hidden = !letter.strokes.some((s) => s[0][2]);
  pause.classList.toggle('off', !still);
  pause.textContent = `${letter.from ? josa(letter.from, '이가') : '보낸 분이'} ${still ? '쓰다가' : '여기서'} 잠깐 멈췄습니다.`;
  onprint = () => {};
  if (!drawn) return;
  $('#playpad').style.aspectRatio = `${PAD.w}/${inkHeight(letter.strokes)}`;
  canvas.style.visibility = '';
  drawInk(canvas, letter.strokes);
  if (still) return;
  // 한 번 다 써진 뒤에 「글씨 다시 보기」가 나온다. 자리는 미리 잡아 둔다.
  const ready = (on) => $('#replayBox').classList.toggle('off', !on);
  const play = () => {
    stopInk();
    pause.classList.add('off');
    stopInk = replay(canvas, letter.strokes, () => ready(true), () => pause.classList.remove('off'));
  };
  $('#replay').onclick = play;
  ready(innerHeight > 1800);
  if (innerHeight > 1800) return;
  // 눈에 들어오면 처음부터 다시 쓴다. 그 전에 화면을 움직이는 순간 감춘다.
  // 움직이기 전에는 다 쓴 글씨를 둔다. 긴 화면을 그림 한 장으로 찍어도 마지막 줄이 있어야 한다.
  const box = $('#playpad'), at = box.getBoundingClientRect();
  let armed = true, timer;
  const hide = () => { if (armed) canvas.style.visibility = 'hidden'; };
  const seen = new IntersectionObserver(([row]) => {
    if (!armed || row.intersectionRatio < 0.8) return;
    hide();
    stopInk();
    timer = setTimeout(() => {
      canvas.getContext('2d').clearRect(0, 0, 9999, 9999);
      canvas.style.visibility = '';
      play();
    }, 450);
  }, { threshold: 0.8 });
  stopInk = () => {
    armed = false;
    seen.disconnect();
    clearTimeout(timer);
  };
  if (scrollY) hide();
  else addEventListener('scroll', hide, { once: true, passive: true });
  // 창이 높아 맨 아래 냄비가 처음부터 다 보이면, 뚜껑과 냄비가 열린 뒤에 쓴다.
  setTimeout(() => { if (armed) seen.observe(box); }, at.bottom <= innerHeight ? 3700 : 0);
  // 다 보기 전에 종이로 뽑아도 마지막 줄이 있다.
  onprint = () => {
    stopInk();
    canvas.style.visibility = '';
    drawInk(canvas, letter.strokes);
    ready(true);
  };
}

function replyAddress(site, letter, id) {
  const to = `${base}to/${id}/`;
  if (id === letter.to) return `${to}?back=1`;
  const line = replyLine(letter.lines.map((l) => site.lines.get(l)).filter(Boolean), [...site.lines.values()], id);
  return line ? `${to}?with=${line.id}` : to;
}

let opening = 0;
async function open() {
  // 여는 동안 주소가 바뀌면 앞의 것은 그만둔다. 늦게 끝난 앞 추천서가 뒤 추천서를 덮지 않게 한다.
  const mine = ++opening;
  const hash = location.hash.slice(1);
  if (!hash) return show('empty');
  show('opening');
  let site;
  try {
    site = await loadSite();
  } catch {
    if (mine === opening) show('offline');
    return;
  }
  if (mine !== opening) return;
  let letter;
  try {
    letter = decodeLetter(hash, site.order, site.asks);
    // 새 주에 들어온 말이 이 화면의 창고에 없으면 창고를 다시 받아 본다.
    if (letter.lines.some((id) => !site.lines.has(id))) site = await loadSite(true);
  } catch {
    if (mine === opening) show('broken');
    return;
  }
  if (mine !== opening) return;
  const rows = letter.lines.map((id) => given(site, id)).filter(Boolean);
  if (!rows.length || (!letter.strokes.length && !letter.text)) return show('broken');
  const person = site.people.get(letter.to);
  const title = letter.call ? `${letter.call} 추천서` : titleOf(person);
  document.title = title;
  const name = $('#name');
  name.textContent = title;
  name.className = lidSize(title).trim();
  // 보기로 써 둔 것인지, 보내기 전에 미리 보는 것인지, 한 번 더 생각해 볼 글인지
  const sample = hash === document.body.dataset.sample, caution = cautionOf(letter);
  $('#sampleNote').hidden = !sample;
  $('#careMoney').hidden = caution !== 'money';
  $('#careOurs').hidden = caution !== 'ours';
  $('#peekNote').hidden = peeked() !== location.hash;
  $('#peekWhom').textContent = toOf(person, letter.call);
  $('#why').textContent = whyOf(person, letter.call);
  $('#who').textContent = letter.from ? josa(letter.from, '이가') : '';
  $('#what').textContent = `${title}${letter.from ? '를 썼습니다.' : '가 왔습니다.'}`;
  $('#hand').textContent = `${letter.from ? josa(letter.from, '이가') : '보낸 분이'} 직접 썼습니다.`;
  $('#forOut').textContent = `${toOf(person, letter.call)} 한 말입니다.`;
  $('#fromOut').textContent = `추천인 ${letter.from}`;
  $('#fromOut').hidden = !letter.from;
  $('#whenOut').textContent = letter.when;
  $('#whenOut').hidden = !letter.when;
  pots.forEach((p, i) => {
    p.hidden = !rows[i];
    if (rows[i]) p.innerHTML = potInner({ ...rows[i], flower: FLOWERS[i] });
  });
  // 보낸 분이 하나 물었으면, 답장 단추 바로 위에 그 질문을 놓는다.
  const ask = site.asks.get(letter.ask);
  $('#asked').hidden = !ask;
  $('#askedText').textContent = ask?.text ?? '';
  $('#askedFrom').textContent = ask ? `${letter.from ? josa(letter.from, '이가') : '보낸 분이'} 궁금해합니다. ${askFrom(site.things.get(ask.thing), site.ais.get(ask.ai))}` : '';
  // 답장할 사람이 정해져 있으면 답장이, 아니면 간직하기가 가장 큰 단추다.
  $('#back').hidden = sample || !person.reply.length;
  $('#keep').classList.toggle('send', $('#back').hidden);
  if (person.reply.length) $('#backTo').textContent = letter.from ? `${toOf(site.people.get(person.reply[0]), letter.from)} 답장하기` : '답장하기';
  $('#backs').replaceChildren(...person.reply.map((id) => Object.assign(document.createElement('a'), {
    className: 'btn', href: replyAddress(site, letter, id), textContent: `${titleOf(site.people.get(id))} 쓰기`,
  })));
  now = { by: CALLED.includes(letter.to) ? letter.call || person.name : '', letter: { title, whom: toOf(person, letter.call), from: letter.from, when: letter.when, text: letter.text, strokes: letter.strokes, ask: ask?.text }, rows };
  show('letter');
  fitBig();
  if (sample) {
    $('#keepBox').hidden = true;
    $('#mine').classList.add('send');
  }
  ink(letter);
  stage.start(1500);
}

function peeked() {
  try {
    return sessionStorage.getItem(PEEK);
  } catch {
    return null;
  }
}
$('#goBack').addEventListener('click', () => {
  // 새 탭으로 열었으면 닫고, 같은 탭에서 열었으면 뒤로 간다.
  close();
  setTimeout(() => history.back(), 200);
});
// 이 탭에 아직 안 보낸 글이 있는지. 보낸 뒤로 안 고쳤으면 보냈다는 표시가 있다.
function unsent() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT));
    return sound(draft) && draft.sent !== true && Boolean(draft.text?.trim() || draft.strokes?.length || draft.when?.trim());
  } catch {
    return false;
  }
}
// 받은 줄을 보면서 답장을 쓰게, 보낸 사람 이름과 마지막 줄을 이 탭에만 적어 넘긴다.
// 아빠, 엄마, 할머니, 할아버지는 답장에도 불린 대로 적으니 쓰는 사람까지 넘긴다. 다른 사이에서는 이름을 모른다.
const CALLED = ['dad', 'mom', 'grandma', 'grandpa'];
$('#backs').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  // 새 탭으로 열면 그 탭은 이 글을 못 읽는다. 여기 남아서 다른 사람에게 쓸 때 나오지 않게 적지 않는다.
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const { from, strokes, text, ask } = now.letter;
  // 이 탭에 쓰다 만 다른 추천서가 있으면 답장이 그 자리를 쓴다. 지우기 전에 묻는다.
  if (unsent() && !confirm('이 탭에 쓰다 만 추천서가 있습니다. 답장을 시작하면 지워집니다. 답장을 쓸까요?')) {
    e.preventDefault();
    return;
  }
  try {
    // 보낸 탭에서 그대로 열어 봤으면 보낸 글이 남아 있다. 답장은 빈칸에서 시작한다.
    sessionStorage.removeItem(DRAFT);
    sessionStorage.setItem(REPLY, JSON.stringify({ to: new URL(a.href).pathname.match(/\/to\/([a-z]+)\//)?.[1], from, strokes, text, ask, by: now.by }));
  } catch {
    // 저장을 막아 둔 브라우저에서는 받은 줄 없이 빈 뚜껑으로 시작한다.
  }
});
$('#keep').addEventListener('click', (e) => busy(e.currentTarget, async () => {
  try {
    if (await keepsake(now.letter, now.rows) === 'saved') toast('그림을 저장했습니다.');
  } catch (err) {
    if (err.name !== 'AbortError') toast('그림을 만들지 못했습니다. 한 번 더 눌러 주세요.');
  }
}));
$('#retry').addEventListener('click', open);
// 이 화면에서는 # 뒤가 추천서다. 「본문으로 바로 가기」가 # 뒤를 바꾸면 추천서가 사라지니 자리만 옮긴다.
$('.skip').addEventListener('click', (e) => {
  e.preventDefault();
  const to = $('#tower:not([hidden]),#opening:not([hidden]),.sheet:not([hidden])');
  to.tabIndex = -1;
  to.focus();
});
addEventListener('hashchange', () => {
  scrollTo(0, 0);
  stopInk();
  open();
});
open();
