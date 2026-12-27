// 추천서를 그림 한 장으로 만들어 건넨다. 보내는 화면과 받는 화면이 같이 쓴다.
import { $ } from './env.js';

const touch = matchMedia('(pointer: coarse)').matches;
const canShare = (file) => touch && Boolean(navigator.canShare?.({ files: [file] }));
// 이 기기에서 그림을 바로 보낼 수 있는지. 단추에 적을 말이 달라진다.
export const sends = canShare(new File([''], 'naembi.png', { type: 'image/png' }));

// 메신저 안 브라우저에는 공유도 내려받기도 없는 것이 있다. 그림을 띄워 길게 누르게 한다.
function show(url, name) {
  const old = $('#keepsake');
  const box = old ?? Object.assign(document.createElement('dialog'), { id: 'keepsake', className: 'keepsake' });
  box.innerHTML = '<p>그림을 길게 눌러 저장하세요.</p><img alt="추천서 그림"><p class="note">안 되면 이 페이지를 다른 브라우저로 열어 다시 해 주세요.</p><div class="more"><a class="btn">내려받기</a><button class="btn" type="button">닫기</button></div>';
  $('img', box).src = url;
  Object.assign($('a', box), { href: url, download: name });
  $('button', box).onclick = () => box.close();
  box.onclose = () => URL.revokeObjectURL(url);
  if (!old) document.body.append(box);
  box.showModal();
}

// 돌려주는 값 : sent 보냈다, shown 화면에 띄웠다, saved 내려받았다
export async function keepsake(letter, rows) {
  const { drawCard } = await import('./card.js');
  const card = await drawCard(letter, rows);
  const blob = await new Promise((ok) => card.toBlob(ok, 'image/png'));
  const name = `${letter.title}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  if (canShare(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'sent';
    } catch (err) {
      // 스스로 닫은 것이 아니면 그림을 띄워 준다.
      if (err.name === 'AbortError') throw err;
    }
  }
  const url = URL.createObjectURL(blob);
  if (touch) {
    show(url, name);
    return 'shown';
  }
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return 'saved';
}
