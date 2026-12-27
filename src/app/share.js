// 「이 사실 보내기」. 휴대폰에서는 공유 창을 열고, PC 에서는 글과 주소를 복사한다.
import { $$, base, toast } from './env.js';

for (const button of $$('[data-share]')) {
  button.addEventListener('click', async () => {
    const text = button.dataset.share, url = new URL(`${base}${button.dataset.path}`, location.origin).href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text, url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast('글과 주소를 복사했습니다. 카톡이나 문자에 붙여 넣으세요.');
    } catch {
      toast('복사가 막혀 있습니다. 주소창의 주소를 복사해 주세요.');
    }
  });
}
