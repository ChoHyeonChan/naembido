"""링크를 보냈을 때 붙는 그림(public/og/)과 아이콘(public/icons/)을 그린다.

    node scripts/serve.mjs                    (다른 창에서. 그림 틀은 src/app/card.js 의 drawPreview, drawAlone, drawAsked, drawTally)
    python scripts/og.py [주소] [이름 …]      (이름을 적으면 그것만. 아이콘은 icon)

    pip install playwright pillow && playwright install chromium
"""
import asyncio
import base64
import io
import json
import pathlib
import re
import sys

from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:4173/')
WANT = [a for a in sys.argv[1:] if not a.startswith('http')]


TURNS = re.findall(r"'([\w-]{4})'", (ROOT / 'src/lib/guess.js').read_text(encoding='utf-8').split('TURNS = ')[1].split(';')[0])


def read(name):
    return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))


def ends(word, closed, opened):
    """받침이 있으면 closed, 없으면 opened 를 붙인다."""
    return word + (closed if (ord(word[-1]) - 0xAC00) % 28 else opened)


def plan():
    """그림 이름 → (뚜껑 글, 냄비에 쓸 글, 물건, 왼쪽 위에 적을 글, 오른쪽 위에 물을 말). 물건이 없으면 냄비 글은 쪽 주소고, 그 쪽 첫 냄비의 말과 물건을 그대로 쓴다.

    이 그림은 매주 다시 그리지 않는다. 그래서 주마다 바뀌는 숫자를 적지 않는다. 숫자가 있는 found 에는 어느 주인지도 적는다.
    """
    people, things, days, rooms = read('people.json'), read('things.json'), read('days.json'), read('rooms.json')
    out = {
        'home': ('아빠 추천서', 'AI가 화분에게 한 말로 씁니다', 'plant'),
        'how': ('만든 방법', '한 글자도 고치지 않습니다', 'multitool'),
        'privacy': ('개인정보', '쓴 글은 우리에게 오지 않습니다', 'hard-drive'),
        'thing': ('AI가 칭찬한 물건', '몇 번씩 들었을까요?', 'camp-stove'),
        'room': ('우리 집에서', '칭찬을 가장 자주 듣는 곳은?', 'vacuum'),
        'when': ('추천서', '언제 건네면 좋을까요?', 'candle'),
        'when-birthday': ('음력 생신', '양력으로 며칠일까요?', 'kimchi-fridge'),
    }
    # 받는 분에게 가는 그림에는 누가 썼는지를 적는다. GenRank.com 이 추천한 것처럼 보이면 안 된다.
    wrote = ['마지막 줄은 보낸 분이', '직접 썼습니다']
    for p in people:
        title = p.get('title', f"{p['name']} 추천서")
        out[f"to-{p['id']}"] = (title, f"/to/{p['id']}/")
        out[f"r-{p['id']}"] = ('추천서', f"{ends(p['name'], '을', '를')} 추천합니다", 'iron-pot', wrote)
    for t in things:
        out[f"thing-{t['id']}"] = (t['name'], f"/thing/{t['id']}/")
    for r in rooms:
        out[f"room-{r['id']}"] = (r['name'], '칭찬을 몇 번 들었을까요?', r['things'][0])
    for d in days:
        out[f"when-{d['id']}"] = (f"{d['name']} 추천서" if len(d['name']) < 6 else d['name'], f"/when/{d['id']}/")
    # 답을 미리 알려 주지 않게 뚜껑을 덮고 물음표만 적는다.
    for n, one in enumerate(TURNS):
        out[f'who-{one}' if n else 'who'] = ('?', next(x['text'] for x in read('lines.json') if x['id'] == one), None, None, '누가 떠오르세요?')
    return out


def asked():
    """한 AI 가 열에 아홉은 되물은 주면 그 숫자. 그보다 적으면 None 이다(src/pages/asked.js 의 mostAsked 와 같은 조건)."""
    book = json.loads(max((ROOT / 'data/asks').glob('*.json')).read_text(encoding='utf-8'))
    times = sum(bool(r['text']) for r in book['rows'])
    if book['answers'] < 30 or times < book['answers'] * 0.9:
        return None
    _, month, day = map(int, book['week'].split('-'))
    name = next(a['name'] for a in read('ais.json') if a['id'] == book['ai'])
    told = f"물건 {book['answers']}가지{'를 물었더니' if book['answers'] == len(read('things.json')) else '에 답하며'}"
    return {'all': book['answers'], 'times': times, 'said': f'{told} {times}번 되물었습니다', 'note': f"{month}월 {day}일 주 {name}의 답을 우리가 셌습니다"}


def tally():
    """되물은 답이 적은 주에 세어 본 결과의 그림에 쓰는 숫자"""
    week = json.loads(max((ROOT / 'data/weeks').glob('*.json')).read_text(encoding='utf-8'))
    _, month, day = map(int, week['week'].split('-'))
    return {'asked': '「가성비」', 'times': week['words']['가성비'], 'never': '「아빠」', 'note': f"{month}월 {day}일 주 답 {week['answers']}편을 우리가 셌습니다"}


def small(png):
    """색을 128가지로 줄여 가볍게 한다. 법랑의 밝은 면에 얼룩이 안 지게 그림마다 색을 골라 맞춘다."""
    picture = Image.open(io.BytesIO(png)).convert('RGB').quantize(colors=128, method=Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE)
    out = io.BytesIO()
    picture.save(out, 'PNG', optimize=True)
    return out.getvalue()


CARD = "await import(document.querySelector('script[type=module]').src.replace(/[a-z]+\\.js$/, 'card.js'))"
FOUND = f"async ([kind, facts]) => (await ({CARD})[kind](facts)).toDataURL('image/png').split(',')[1]"
DRAW = '''async ([lid, body, thingId, from, ask]) => {
  const { drawPreview } = ''' + CARD + ''';
  const pot = async (path) => {
    const page = new DOMParser().parseFromString(await (await fetch(path)).text(), 'text/html');
    const item = page.querySelector('#tower .pot .item, .hero-thing .item');
    return { said: page.querySelector('#tower .pot .say, .hero-thing .say')?.textContent, thing: item?.dataset.thing ?? page.querySelector('.hero-thing img').getAttribute('src').match(/art\\/([a-z-]+)\\.svg/)[1] };
  };
  if (body.startsWith('/')) {
    const got = await pot(body);
    body = got.said ?? '몇 번 들었을까요?';
    thingId = got.thing;
  }
  return (await drawPreview({ lid, body, thingId, from, ask })).toDataURL('image/png').split(',')[1];
}'''

# 되물은 이야기가 없고 물건마다 다른 칭찬이 맨 앞에 선 주에만 그 표에서 물건 셋을 가져온다.
ALONE = '''async () => {
  const page = new DOMParser().parseFromString(await (await fetch('/found/')).text(), 'text/html'), rows = [...page.querySelectorAll('.same tbody tr')];
  return rows.length && {
    rows: rows.slice(0, 3).map((r) => ({ thing: r.querySelector('img').getAttribute('src').match(/art\\/([a-z-]+)\\.svg/)[1], text: r.querySelector('td').textContent })),
    count: page.querySelector('.same tfoot td:nth-child(2)').firstChild.textContent.replace(/에$/, ''),
  };
}'''

ICON = '''async (size) => {
  const LOGO = await (await fetch('/favicon.svg')).text();
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(LOGO.replace('<svg ', '<svg width="480" height="480" '));
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), x = c.getContext('2d');
  x.fillStyle = '#BDD3CA';
  x.fillRect(0, 0, size, size);
  const w = size;
  x.drawImage(img, (size - w) / 2, (size - w) / 2, w, w);
  return c.toDataURL('image/png').split(',')[1];
}'''


async def found(page):
    """세어 본 결과의 그림. 그 쪽의 맨 앞에 선 이야기를 따라간다."""
    if asked():
        return ['drawAsked', asked()]
    alone = await page.evaluate(ALONE)
    if not alone:
        return ['drawTally', tally()]
    _, month, day = map(int, max((ROOT / 'data/weeks').glob('*.json')).stem.split('-'))
    return ['drawAlone', {'rows': alone['rows'], 'said': '두 물건이 똑같이 들은 칭찬', 'times': '0번', 'note': f"{month}월 {day}일 주 칭찬 {alone['count']}을 우리가 셌습니다"}]


async def main():
    jobs = {k: v for k, v in plan().items() if not WANT or k in WANT}
    (ROOT / 'public/og').mkdir(parents=True, exist_ok=True)
    (ROOT / 'public/icons').mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        await page.goto(BASE, wait_until='networkidle')
        total = 0
        for name in [*jobs, *(['found'] if not WANT or 'found' in WANT else [])]:
            data = await page.evaluate(FOUND, await found(page)) if name == 'found' else await page.evaluate(DRAW, list(jobs[name]))
            png = small(base64.b64decode(data))
            (ROOT / f'public/og/{name}.png').write_bytes(png)
            total += len(png)
        if not WANT or 'icon' in WANT:
            for size in (180, 512):
                data = await page.evaluate(ICON, size)
                (ROOT / f'public/icons/icon-{size}.png').write_bytes(small(base64.b64decode(data)))
        await browser.close()
    drawn = len(jobs) + (not WANT or 'found' in WANT)
    print(f"그림 {len(list((ROOT / 'public/og').glob('*.png')))}장 가운데 {drawn}장을 새로 그렸다, {total // 1024}KB")


asyncio.run(main())
