// 뚜껑이 달그락거리다 열리고, 물건이 고개를 내밀고, 냄비 귀가 선다.
// hide : 처음에 숨겨 두는 냄비 수. 쓰는 화면은 첫 냄비만, 받는 화면은 셋 다 숨긴다.
import { still } from './env.js';

export function createStage(tower, lid, pots, hide = pots.length) {
  let timers = [];
  let watch = [];
  const turning = pots.map(() => 0);
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  // 전체 화면 캡처나 아주 긴 창에서는 기다리지 않고 다 보여 준다.
  const tall = () => innerHeight > 1800;

  function lift() {
    lid.classList.remove('lift');
    void lid.offsetWidth;
    lid.classList.add('lift');
    tower.classList.add('open');
  }

  function reveal(i) {
    const p = pots[i];
    if (!p.classList.contains('wait')) return;
    if (i === 0) lift();
    later(() => {
      p.classList.add('show');
      p.classList.remove('wait');
    }, i === 0 && !still ? 340 : 0);
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    watch.forEach((o) => o.disconnect());
    watch = [];
  }

  // 처음 보이는 순간. 둘째, 셋째 냄비는 눈에 들어올 때 드러난다.
  function start(delay = 2000) {
    stop();
    if (tall() || still) {
      tower.classList.add('open');
      pots.forEach((p) => p.classList.remove('wait'));
      return;
    }
    tower.classList.remove('open');
    lid.classList.remove('lift');
    pots.forEach((p, i) => {
      p.classList.remove('show', 'duck');
      p.classList.toggle('wait', i < hide);
    });
    const began = performance.now();
    later(() => reveal(0), delay);
    const seen = new IntersectionObserver((rows) => {
      for (const r of rows) {
        const i = pots.indexOf(r.target);
        const passed = r.boundingClientRect.bottom < 0;
        if (!r.isIntersecting && !passed) continue;
        seen.unobserve(r.target);
        later(() => reveal(i), passed ? 0 : Math.max(500, delay + 600 + 450 * i - (performance.now() - began)));
      }
    }, { threshold: 0.5 });
    pots.slice(1, hide).forEach((p) => seen.observe(p));
    // 첫 화면 끝에 걸친 둘째 냄비는 이어서 고개를 내민다. 아래에 더 있다는 신호다.
    later(() => {
      if (pots[1] && pots[1].getBoundingClientRect().top < innerHeight) reveal(1);
    }, delay + 1300);
    watch = [seen];
  }

  // 말 하나만 바꾼다. 물건이 숨었다가 다른 물건이 나온다. 숨은 사이에 또 누르면 기다리지 않고 그다음 말로 간다.
  function swap(i, fill) {
    const p = pots[i];
    if (still) {
      fill();
      return;
    }
    const hidden = p.classList.contains('duck');
    clearTimeout(turning[i]);
    p.classList.remove('show', 'wait');
    p.classList.add('duck');
    if (i === 0) {
      lid.classList.remove('lift');
      tower.classList.remove('open');
    }
    turning[i] = setTimeout(() => {
      fill();
      void p.offsetWidth;
      if (i === 0) tower.classList.add('open');
      turning[i] = setTimeout(() => {
        p.classList.add('show');
        p.classList.remove('duck');
      }, i === 0 ? 90 : 30);
    }, hidden ? 0 : 150);
  }

  return { start, stop, swap };
}
