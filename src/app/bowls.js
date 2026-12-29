// 세어 본 결과의 빈 그릇. 이 기기에서 추천서를 보낸 사람의 그릇에는 밥을 담아 둔다.
import { $$ } from './env.js';
import { list } from './sent.js';
import './share.js';

// 쓰고 뒤로 돌아왔을 때도 담겨 있게 pageshow 에서 본다.
addEventListener('pageshow', () => {
  const sent = new Set(list().map((r) => r.to));
  for (const a of $$('.bowls a')) a.toggleAttribute('data-sent', sent.has(a.dataset.to));
});
