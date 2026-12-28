// 추천서를 받아 보는 쪽(/r/…/). 내용은 주소의 # 뒤에만 있어서, 여기서는 빈 냄비만 만든다.
import { genrank } from '../lib/html.js';
import { inviteOf } from '../lib/people.js';
import { statePot } from './art.js';
import { lid } from './letter.js';
import { BRAND, LOGO, shell } from './shell.js';

export function readPage(ctx, person) {
  const state = (id, h, text, extra = '') => `<section class="sheet" id="${id}"${id === 'opening' ? '' : ' hidden'}>${statePot[id]}<h1>${h}</h1><p class="lead">${text}</p>${extra}</section>`;
  const body = `<p class="strip" id="sampleNote" hidden>보기로 써 둔 추천서입니다. 이름과 사연은 지어냈습니다.</p>
<p class="strip" id="careMoney" hidden>이름은 보낸 분이 적은 그대로이고, 우리가 확인하지 않았습니다. 돈이나 번호를 달라는 글이면 답하지 말고, 아는 번호로 먼저 물어보세요.</p>
<p class="strip" id="careOurs" hidden>이름은 보낸 분이 적은 그대로입니다. GenRank.com이나 이 사이트가 쓴 추천서가 아닙니다.</p>
<div class="strip" id="peekNote" hidden><p>아직 안 보냈습니다. <span id="peekWhom"></span>는 이렇게 보입니다.</p><button type="button" id="goBack">돌아가서 보내기</button></div>
<div class="stage">
<header class="top">
<div class="bar"><span class="brand">${LOGO}${BRAND}</span></div>
<h1 class="read-h" id="read-head" hidden><span class="setup" id="why"></span> <span class="punch" id="whose"><span id="who"></span> <span id="what"></span></span></h1>
<p class="lead" id="hand" hidden></p>
</header>
<main class="tower" id="tower" hidden><span id="main"></span>
${lid('<h2 id="name"></h2><p class="from" id="fromOut"></p>')}
<article class="pot gold first"></article>
<article class="pot steel"></article>
<article class="pot green"></article>
<section class="bowl" aria-label="직접 쓴 마지막 줄">
<div class="rim"></div>
<div class="in">
<p class="ask"><strong>마지막 줄은 <span class="nb">보낸 분이</span> 직접 썼습니다.</strong></p>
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
${state('opening', '추천서를 여는 중입니다.', '냄비 뚜껑이 조금 무겁습니다.')}
${state('empty', '이 주소에는 추천서가 없습니다.', '주소의 뒷부분이 빠졌습니다. 받은 메시지에서 주소를 통째로 눌러 주세요. 그래도 안 열리면 보낸 분에게 다시 받아 주세요.')}
${state('broken', '주소가 잘려서 왔습니다.', '추천서는 주소 안에 통째로 담겨 있어서, 뒤가 잘리면 열 수 없습니다. 보낸 분에게 한 번만 더 보내 달라고 해 주세요.')}
${state('offline', '추천서를 불러오지 못했습니다.', '주소는 멀쩡합니다. 인터넷이 끊겼거나 느립니다. 연결을 확인하고 다시 눌러 주세요.', '<p><button class="go" type="button" id="retry">다시 열기</button></p>')}
<noscript><section class="sheet"><p class="lead">추천서를 펴려면 자바스크립트를 켜 주세요.</p></section></noscript>
<section class="basin" aria-label="답장과 간직하기"><div class="basin-in">
<div id="back" hidden><p class="big" id="backTo"></p><div class="more" id="backs"></div></div>
<div id="keepBox" hidden><p class="big">이 추천서는 받은 주소 안에만 들어 있습니다.</p>
<p class="note">우리 서버에는 남지 않습니다. 오래 두시려면 그림으로 간직해 주세요.</p>
<button class="btn" type="button" id="keep">그림으로 간직하기</button></div>
<div><a class="btn" id="mine" href="${ctx.base}">나도 추천서 쓰기</a>
<p class="note">세 줄은 <a href="${genrank.home}" target="_blank" rel="noopener">GenRank.com</a>에서 빌렸습니다. AI ${ctx.ais.length}곳에 같은 질문을 매주 하고 그 답을 모으는 곳입니다. 줄마다 붙은 GenRank.com 링크를 누르면 그 말이 나온 질문이 열립니다.</p></div>
</div></section>`;
  const [title, description] = inviteOf(person);
  return shell(ctx, {
    path: `r/${person.id}/`, title, description, og: `r-${person.id}`, mode: 'read', script: 'read', index: false, data: { to: person.id, ...(person.id === ctx.sampleTo && { sample: ctx.sampleHash }) }, body,
    foot: '이 추천서는 보낸 분이 썼고, 적힌 이름이 맞는지는 우리가 확인하지 않았습니다. GenRank.com은 빌린 말의 출처이고, 이 추천서를 쓰거나 보증한 곳이 아닙니다.',
  });
}
