// 추천서를 받아 보는 쪽(/r/…/). 내용은 주소의 # 뒤에만 있어서, 여기서는 빈 냄비만 만든다.
import { genrank } from '../lib/html.js';
import { inviteOf, titleOf, whyOf } from '../lib/people.js';
import { ear, lidSize } from '../lib/tower.js';
import { statePot } from './art.js';
import { lid } from './letter.js';
import { BRAND, LOGO, shell } from './shell.js';

export function readPage(ctx, person) {
  const state = (id, h, text, extra = '') => `<section class="sheet" id="${id}" hidden>${statePot[id]}<h1>${h}</h1><p class="lead">${text}</p>${extra}</section>`;
  const title = titleOf(person);
  const body = `<p class="strip" id="sampleNote" hidden>보기로 써 둔 추천서입니다. 이름과 사연은 지어냈습니다.</p>
<p class="strip" id="careMoney" hidden>돈이나 번호를 달라는 글이면 답하지 말고, 아는 번호로 먼저 물어보세요.</p>
<p class="strip" id="careOurs" hidden>이름은 보낸 분이 적은 그대로입니다. GenRank.com이나 이 사이트가 쓴 추천서가 아닙니다.</p>
<div class="strip" id="peekNote" hidden><p>아직 안 보냈습니다. <span id="peekWhom"></span>는 이렇게 보입니다.</p><button type="button" id="goBack">돌아가서 보내기</button></div>
<div class="stage">
<header class="top">
<div class="bar"><span class="brand">${LOGO}${BRAND}</span></div>
<h1 class="read-h" id="read-head" hidden><span class="setup" id="why"></span> <span class="punch" id="whose"><span id="who"></span> <span id="what"></span></span></h1>
<h1 class="read-h" id="openHead"><span class="setup">${whyOf(person)}</span> <span class="punch">${title}가 왔습니다.</span></h1>
</header>
<div class="tower shut" id="opening">
${lid(`<p class="${lidSize(title).trim()}">${title}</p>`, 'shutLid')}
<div class="pot gold first">${ear('l')}${ear('r')}<div class="rim"></div><div class="body"><p class="say m" role="status">여는 중입니다.</p></div></div>
</div>
<main class="tower" id="tower" hidden><span id="main"></span>
${lid('<h2 id="name"></h2><p class="from" id="fromOut"></p>')}
<article class="pot gold first"></article>
<article class="pot steel"></article>
<article class="pot green"></article>
<section class="bowl" aria-label="직접 쓴 마지막 줄">
<div class="rim"></div>
<div class="in">
<p class="ask"><strong id="hand">보낸 분이 직접 썼습니다.</strong></p>
<div class="pad play" id="playpad"><canvas id="play" role="img" aria-label="보낸 사람이 손으로 쓴 마지막 줄"></canvas></div>
<p class="pause off" id="pause" hidden></p>
<p class="typed-out" id="typedOut" hidden></p>
<p class="for-out" id="forOut"></p>
<p class="when-out" id="whenOut"></p>
<p class="acts" id="replayBox" hidden><button type="button" id="replay">글씨 다시 보기</button></p>
</div>
<div class="foot"></div>
</section>
</main>
</div>
${state('empty', '이 주소에는 추천서가 없습니다.', '주소의 뒷부분이 빠졌습니다. 받은 메시지에서 주소를 통째로 눌러 주세요. 그래도 안 열리면 보낸 분에게 다시 받아 주세요.')}
${state('broken', '주소가 잘려서 왔습니다.', '보낸 분에게 한 번만 더 보내 달라고 해 주세요.')}
${state('offline', '추천서를 불러오지 못했습니다.', '주소는 멀쩡합니다. 인터넷이 끊겼거나 느립니다. 연결을 확인하고 다시 눌러 주세요.', '<p><button class="go" type="button" id="retry">다시 열기</button></p>')}
<noscript><section class="sheet"><p class="lead">추천서를 펴려면 자바스크립트를 켜 주세요.</p></section></noscript>
<section class="basin" aria-label="답장과 간직하기"><div class="basin-in">
<div class="asking" id="asked" hidden><p class="slip" id="askedText"></p><p class="note" id="askedFrom"></p></div>
<div id="back" hidden><p class="big" id="backTo"></p><div class="more" id="backs"></div></div>
<div id="keepBox" hidden><p class="big">오래 두시려면 그림으로 간직해 주세요.</p>
<p class="note">받은 주소를 잃어버리면 우리도 찾아 드릴 수 없습니다.</p>
<button class="btn" type="button" id="keep">그림으로 간직하기</button></div>
<div><a class="btn" id="mine" href="${ctx.base}">나도 추천서 쓰기</a>
<p class="note" id="three">위의 세 줄은 AI가 물건을 추천하며 한 말입니다. <a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>이 모은 답에서 가져왔습니다.</p></div>
</div></section>`;
  const [name, description] = inviteOf(person);
  return shell(ctx, {
    path: `r/${person.id}/`, title: name, description, og: `r-${person.id}`, mode: 'read', script: 'read', index: false, data: { to: person.id, ...(person.id === ctx.sampleTo && { sample: ctx.sampleHash }) }, body,
    foot: '보낸 분이 쓴 추천서이고, 이름은 적힌 그대로입니다. GenRank.com은 세 줄의 출처이고 이 추천서와는 관계가 없습니다.',
  });
}
