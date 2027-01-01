"""실제 브라우저로 눌러 보는 시험.

    pip install playwright && playwright install chromium
    npm run dev                       (다른 창에서)
    python test/browser.py [주소] [--only 이름]

시험마다 새 브라우저 창에서 따로 돈다. 하나라도 틀리면 1 로 끝난다.
"""
import asyncio
import json
import pathlib
import re
import sys
import time
from datetime import date, timedelta
from urllib.parse import urljoin

from playwright.async_api import async_playwright

ARGS = sys.argv[1:]
ONLY = ARGS[ARGS.index('--only') + 1] if '--only' in ARGS else ''
BASE = next((a for a in ARGS if a.startswith('http')), 'http://localhost:4173/')
INK = json.loads((pathlib.Path(__file__).parent / 'ink.json').read_text(encoding='utf-8'))
PHONE = dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
PC = dict(viewport={'width': 1440, 'height': 900})
CASES = []

TOAST = "() => document.querySelector('#toast').classList.contains('on')"
SENT = "() => !document.querySelector('#sent').hidden"
LETTER = "() => !document.querySelector('#tower').hidden"
HEAD = "() => [...document.querySelectorAll('h1')].find((e) => e.offsetParent)?.textContent.trim()"
DOTS = '''() => {
  const c = document.querySelector('#play');
  if (c.style.visibility === 'hidden') return 0;
  return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 128).length;
}'''
LINES = "() => [...document.querySelectorAll('#tower .pot')].map((p) => p.dataset.line).join()"
# 시험 여럿이 클립보드 하나를 같이 쓴다. 남이 복사한 주소를 읽지 않게, 이 화면이 복사한 글을 따로 적어 둔다.
COPIED = '''(() => {
  const board = navigator.clipboard;
  if (!board) return;
  const write = board.writeText.bind(board);
  board.writeText = (text) => { window.copied = text; return write(text); };
})()'''


def case(name, **options):
    def keep(run):
        CASES.append((name, options, run))
        return run
    return keep


def same(got, want, what):
    assert got == want, f'{what} : {got!r}, 바란 값은 {want!r}'


async def draw(page, strokes, wide=480):
    # 안내가 두 줄로 늘면 쓰는 칸이 20px 내려간다. 첫 화면이 다 열린 뒤에 자리를 재야 획이 제자리에 그어진다.
    await page.wait_for_function("() => document.querySelector('#tower')?.classList.contains('open')")
    await page.evaluate("document.querySelector('#pad').scrollIntoView({ block: 'center' })")
    box = await page.locator('#ink').bounding_box()
    k = box['width'] / wide
    for s in strokes:
        await page.mouse.move(box['x'] + s[0][0] * k, box['y'] + s[0][1] * k)
        await page.mouse.down()
        for x, y in s[1:]:
            await page.mouse.move(box['x'] + x * k, box['y'] + y * k)
        await page.mouse.up()


async def typed(page, text, **fields):
    if not await page.locator('#typed').is_visible():
        await page.click('#toggle')
    await page.fill('#typed', text)
    for key, value in fields.items():
        await page.fill({'by': '#from', 'when': '#when', 'call': '#call'}[key], value)


async def address(page):
    await page.evaluate("document.querySelector('#sent').hidden = true")
    await page.click('#send')
    await page.wait_for_function(SENT)
    return await page.evaluate('window.copied ?? navigator.clipboard.readText()')


async def written(page, text='고마워요', path='', **fields):
    """한 장 써서 보내고 그 주소를 돌려준다."""
    await page.goto(BASE + path)
    await typed(page, text, **fields)
    return await address(page)


async def fresh(page, url):
    # 주소의 # 뒤만 바뀌면 새로 열리지 않는다. 빈 쪽을 거쳐 처음부터 연다.
    await page.goto('about:blank')
    await page.goto(url)


async def opened(page):
    await page.wait_for_function("() => document.querySelector('#tower').classList.contains('open') && !document.querySelector('#tower .pot.first.wait, #tower .pot.first.duck')")


# ── 쓰기 ──────────────────────────────────────────────────────────────

@case('손으로 써서 보내면 받는 화면에 그대로 뜬다')
async def send_ink(page, ctx):
    await page.goto(BASE)
    await opened(page)
    await draw(page, INK)
    await page.fill('#when', '2009년 겨울, 눈 오던 날')
    await page.fill('#from', '막내')
    await page.fill('#call', '김기사 아빠')
    same(await page.inner_text('#name'), '김기사 아빠 추천서', '뚜껑 이름')
    said = await page.locator('#tower .pot .say').all_inner_texts()
    url = await address(page)
    assert '/r/dad/#' in url and len(url) < 330, f'주소 {len(url)}자'
    read = await ctx.new_page()
    await read.goto(url)
    await opened(read)
    same(await read.title(), '김기사 아빠 추천서', '받는 화면 제목')
    # 띄어 쓴 이름은 줄이 갈라지지 않게 붙여 둔 띄어쓰기(\xa0)로 온다
    same((await read.evaluate(HEAD)).replace('\xa0', ' '), '냄비도 듣는 칭찬을 김기사 아빠는 못 들으신 것 같아서 막내가 김기사 아빠 추천서를 썼습니다.', '첫 문장')
    same(await read.locator('#tower .pot .say').all_inner_texts(), said, '빌린 말')
    same(await read.inner_text('#hand'), '막내가 직접 썼습니다.', '누가 썼는지')
    same(await read.inner_text('#fromOut'), '추천인 막내', '추천인')
    same(await read.inner_text('#whenOut'), '2009년 겨울, 눈 오던 날', '언제')
    assert await read.locator('#playpad').is_visible(), '손글씨 칸이 보여야 한다'


@case('두 줄로 크게 써도 받는 화면에서 잘리지 않는다', phone=True)
async def two_lines(page, ctx):
    await page.goto(BASE)
    await opened(page)
    low = [[[x, y + 130] for x, y in s] for s in INK]
    await draw(page, [*INK, *low])
    url = await address(page)
    await fresh(page, url)
    await opened(page)
    box = await page.locator('#playpad').bounding_box()
    deep = max(y for s in low for _, y in s)
    assert box['height'] / box['width'] * 480 > deep, f"글씨는 {deep}까지인데 칸은 {box['height'] / box['width'] * 480:.0f}까지다"


@case('받은 글씨는 화면을 움직이기 전에는 다 쓴 채로 있고, 눈에 들어오면 처음부터 다시 써진다', phone=True)
async def rewrite(page, ctx):
    await page.goto(BASE)
    await draw(page, INK[:4])
    url = await address(page)
    await fresh(page, url)
    await opened(page)
    full = await page.evaluate(DOTS)
    assert full > 500, f'긴 화면을 한 장으로 찍으면 마지막 줄이 비어 보인다. 글씨 점 {full}개'
    await page.evaluate("document.querySelector('#playpad').scrollIntoView({ block: 'center' })")
    await page.wait_for_function(f'() => ({DOTS})() < {full} / 4')
    await page.wait_for_function("() => !document.querySelector('#replayBox').classList.contains('off')")
    done = await page.evaluate(DOTS)
    assert abs(done - full) < full / 50, f'다시 쓴 글씨가 다르다. {full}에서 {done}'


@case('컴퓨터의 큰 창에서도 화면을 움직이기 전에는 마지막 줄이 있다')
async def rewrite_wide(page, ctx):
    await page.goto(BASE)
    await draw(page, INK[:4])
    await fresh(page, await address(page))
    await opened(page)
    full = await page.evaluate(DOTS)
    assert full > 500, f'글씨 점 {full}개'


@case('한 획씩 지우고, 다 지우면 안내가 돌아온다')
async def undo(page, ctx):
    await page.goto(BASE)
    await draw(page, INK[:3])
    count = "() => JSON.parse(sessionStorage.getItem('naembi-draft')).strokes.length"
    same(await page.evaluate(count), 3, '쓴 획')
    await page.click('#undo')
    same(await page.evaluate(count), 2, '한 획 지운 뒤')
    await page.click('#again')
    same(await page.evaluate(count), 0, '다시 쓰기')
    assert await page.locator('#hint').is_visible() and not await page.locator('#undo').is_visible()


@case('쥔 손이 같이 닿아도 첫 손가락만 따라간다', phone=True)
async def palm(page, ctx):
    await page.goto(BASE)
    await page.evaluate("document.querySelector('#pad').scrollIntoView({ block: 'center' })")
    strokes = await page.evaluate("""() => {
      const pad = document.querySelector('#ink'), r = pad.getBoundingClientRect();
      pad.setPointerCapture = () => {};
      const at = (type, id, x, y) => pad.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true, pointerType: 'touch' }));
      at('pointerdown', 1, 40, 40);
      for (let i = 1; i < 20; i++) {
        at('pointermove', 1, 40 + i * 4, 40 + i * 2);
        if (i === 5) at('pointerdown', 2, 240, 90);
        if (i > 5) at('pointermove', 2, 240 + i, 90);
      }
      at('pointerup', 2, 250, 90);
      at('pointerup', 1, 130, 90);
      return JSON.parse(sessionStorage.getItem('naembi-draft')).strokes;
    }""")
    same(len(strokes), 1, '획 수')
    assert max(x for x, _ in strokes[0]) < 220, f'둘째 손가락 자리로 튀었다 {strokes[0]}'


@case('획이 백 개여도 주소에 담긴다')
async def many(page, ctx):
    await page.goto(BASE)
    await draw(page, [[[20 + (n % 20) * 22, 20 + n // 20 * 34], [30 + (n % 20) * 22, 34 + n // 20 * 34], [22 + (n % 20) * 22, 44 + n // 20 * 34]] for n in range(100)])
    url = await address(page)
    assert len(url) < 2500, f'주소 {len(url)}자'
    await fresh(page, url)
    await page.wait_for_function(LETTER)


@case('마지막 줄이 비면 보내지 않고 알려 준다')
async def blank(page, ctx):
    await page.goto(BASE)
    await page.click('#send')
    await page.wait_for_function(TOAST)
    assert '비어 있습니다' in await page.inner_text('#toast')


@case('마지막 줄은 한 줄이다. 줄을 바꾸면 띄어쓰기가 된다')
async def one_line(page, ctx):
    await page.goto(BASE)
    await page.click('#toggle')
    await page.locator('#typed').press_sequentially('첫 줄')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.locator('#typed').press_sequentially('둘째 줄')
    same(await page.input_value('#typed'), '첫 줄 둘째 줄', '마지막 줄')


@case('쓰던 글은 새로 고쳐도 남고, 사람을 잘못 눌렀다 돌아와도 그대로다')
async def draft(page, ctx):
    await page.goto(BASE)
    await typed(page, '고마워요', when='2009년 겨울', call='김기사 아빠')
    before = await page.evaluate(LINES)
    await page.locator('#tower .pot.blue [data-swap]').click()
    await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
    chosen = await page.evaluate(LINES)
    await page.reload()
    await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() === t', arg=chosen)
    same(await page.input_value('#typed'), '고마워요', '새로 고친 뒤 마지막 줄')
    same(await page.inner_text('#name'), '김기사 아빠 추천서', '새로 고친 뒤 이름')
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    same(await page.inner_text('#punch'), '엄마는요?', '물음')
    same(await page.inner_text('#name'), '엄마 추천서', '바뀐 이름')
    same(await page.input_value('#typed'), '고마워요', '사람을 바꾼 뒤 마지막 줄')
    await page.go_back()
    await page.wait_for_function("() => document.querySelector('#name').textContent === '김기사 아빠 추천서'")
    same(await page.evaluate(LINES), chosen, '돌아온 뒤 고른 말')


@case('보낸 뒤 새 사람에게 쓰던 글은 사람을 바꿔도 남고, 보냈다는 말은 사라진다')
async def next_one(page, ctx):
    await page.goto(BASE)
    await typed(page, '고마워요', when='2009년 겨울')
    await address(page)
    await page.evaluate('scrollTo(0, 0)')
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    same([await page.input_value('#typed'), await page.locator('#sent').is_visible()], ['', False], '새 사람을 골랐을 때 남은 글과 보냈다는 말')
    await typed(page, '엄마, 늘 고마워요', when='어제')
    await page.evaluate('scrollTo(0, 0)')
    for who in ['friend', 'mom']:
        await page.click(f'#pick a[data-to="{who}"]')
        await page.wait_for_url(f'**/to/{who}/')
    same([await page.input_value('#typed'), await page.input_value('#when')], ['엄마, 늘 고마워요', '어제'], '아직 안 보낸 글')
    # 보낸 뒤에 고친 글도 아직 안 보낸 글이다.
    await address(page)
    await page.fill('#typed', '엄마, 정말 늘 고마워요')
    same(await page.locator('#sent').is_visible(), False, '고친 뒤 보냈다는 말')
    await page.evaluate('scrollTo(0, 0)')
    for who in ['friend', 'mom']:
        await page.click(f'#pick a[data-to="{who}"]')
        await page.wait_for_url(f'**/to/{who}/')
    same(await page.input_value('#typed'), '엄마, 정말 늘 고마워요', '보낸 뒤 고친 글')


@case('보낸 뒤에 새로 고치거나 손글씨로 바꿔도, 다른 사람을 고르면 앞 사람에게 보낸 글이 안 따라간다')
async def sent_stays(page, ctx):
    left = "() => { const d = JSON.parse(sessionStorage.getItem('naembi-draft')); return [d.text ?? '', d.strokes.length, d.when, document.querySelector('#typed').value, document.querySelector('#when').value]; }"
    # 첫 화면에서 새로 고친 뒤
    await page.goto(BASE)
    await typed(page, '아빠만 보세요', when='2009년 겨울', by='막내')
    await address(page)
    await page.reload()
    await opened(page)
    same(await page.input_value('#typed'), '아빠만 보세요', '새로 고친 뒤 그 사람 화면에 남은 글')
    await page.click('#pick a[data-to="coworker"]')
    await page.wait_for_url('**/to/coworker/')
    same(await page.evaluate(left), ['', 0, '', '', ''], '새로 고친 뒤 동료에게 따라간 글')
    same(await page.input_value('#from'), '막내', '쓰는 사람 이름')
    # 다른 사람의 주소를 바로 열어도
    await page.goto(BASE + 'to/mom/')
    await typed(page, '엄마만 보세요', when='어제')
    await address(page)
    await page.goto(BASE + 'to/grandma/')
    await opened(page)
    await page.fill('#from', '큰딸')
    same(await page.evaluate(left), ['', 0, '', '', ''], '주소로 옮겨 간 할머니에게 따라간 글')
    # 새로 고친 뒤에 고치면 아직 안 보낸 새 글이라 사람을 바꿔도 남는다
    await page.goto(BASE)
    await typed(page, '고마워요')
    await address(page)
    await page.reload()
    await opened(page)
    await page.fill('#typed', '늘 고마워요')
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    same(await page.input_value('#typed'), '늘 고마워요', '새로 고친 뒤에 고친 글')
    # 키보드로 쓰다가 손글씨로 바꿔 보냈으면 감춰 둔 칸도 비운다
    await page.evaluate("sessionStorage.clear()")
    await page.goto(BASE)
    await typed(page, '아빠에게 쓰다 만 글')
    await page.click('#toggle')
    await draw(page, INK)
    await address(page)
    await page.evaluate('scrollTo(0, 0)')
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    await page.click('#toggle')
    same(await page.evaluate(left), ['', 0, '', '', ''], '손글씨로 바꿔 보낸 뒤 엄마의 키보드 칸')


@case('사람을 바꾸고 새로 고친 뒤 뒤로 가면 앞 사람의 화면이 나온다')
async def back_again(page, ctx):
    await page.goto(BASE)
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    await page.reload()
    await page.evaluate('history.back()')
    await page.wait_for_function("() => !location.pathname.includes('/to/') && document.querySelector('#punch').textContent === '아빠는요?'")
    same(await page.inner_text('#name'), '아빠 추천서', '뚜껑 이름')


@case('느린 인터넷에서 엄마를 눌렀다가 바로 아빠로 돌아오면 아빠가 남는다')
async def hurry(page, ctx):
    async def late(route):
        await asyncio.sleep(1.5)
        await route.continue_()
    await page.route('**/data/site.json*', late)
    await page.goto(BASE)
    await page.click('#pick a[data-to="mom"]')
    await page.click('#pick a[data-to="dad"]')
    await page.wait_for_timeout(2500)
    same([await page.inner_text('#punch'), await page.evaluate("location.pathname.includes('/to/')")], ['아빠는요?', False], '나중에 누른 사람')


@case('코드가 오기 전에 적은 이름과 날짜도 추천서에 담긴다')
async def early(page, ctx):
    async def late(route):
        await asyncio.sleep(1.5)
        await route.continue_()
    await page.route('**/app/write.js', late)
    await page.goto(BASE, wait_until='commit')
    await page.fill('#from', '막내')
    await page.fill('#call', '김기사 아빠')
    await page.fill('#when', '2009년 겨울')
    await page.wait_for_function("() => document.querySelector('#name').textContent === '김기사 아빠 추천서'")
    await typed(page, '고마워요')
    url = await address(page)
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    same([await page.inner_text(s) for s in ['#name', '#fromOut', '#whenOut']], ['김기사 아빠 추천서', '추천인 막내', '2009년 겨울'], '받은 추천서')


@case('저장을 막은 브라우저와 몇 해 지난 브라우저에서도 쓰고 보고 받는다')
async def old_browser(page, ctx):
    await ctx.add_init_script("""
      for (const name of ['sessionStorage', 'localStorage']) Object.defineProperty(window, name, { get() { throw new DOMException('막힘', 'SecurityError'); } });
      for (const name of ['toReversed', 'toSorted', 'toSpliced', 'with', 'findLast', 'group']) delete Array.prototype[name];""")
    await page.goto(BASE)
    await opened(page)
    await draw(page, INK)
    await page.fill('#from', '막내')
    async with ctx.expect_page() as wait:
        await page.click('#peek')
    look = await wait.value
    await look.wait_for_function(LETTER)
    same(await look.inner_text('#fromOut'), '추천인 막내', '먼저 본 받는 화면')
    async with page.expect_download() as wait:
        await page.click('#save')
    assert (await wait.value).suggested_filename == '아빠 추천서.png'
    url = await address(page)
    assert '/r/dad/#' in url, url


@case('새해가 지나면 첫 화면의 날짜 말도 다음 날로 넘어간다')
async def later(page, ctx):
    await page.goto(BASE)
    week = date.fromisoformat(await page.get_attribute('#late', 'data-of'))
    days = [(date.fromisoformat(d), name) for d, name, _ in json.loads(await page.get_attribute('#season', 'data-days'))]
    # 첫 날이 지나고, 새 주도 왔어야 할 화요일이 지난 아침
    now = max(days[0][0] + timedelta(1), week + timedelta(9))
    day, name = next(x for x in days if x[0] >= now)
    left = (day - now).days
    await page.clock.set_fixed_time(f'{now}T10:00:00+09:00')
    await page.goto(BASE)
    await page.wait_for_function('(t) => document.querySelector("#season").textContent === t', arg=f'{name}까지 {left}일' if left else f'오늘은 {name}')
    # 「다음에 쓸 날」에서도 지나간 날은 빠지고 다음 날이 맨 위에 온다
    rows = await page.evaluate("() => [...document.querySelectorAll('.days [data-day]')].filter((r) => r.offsetParent).map((r) => r.dataset.day)")
    same(rows[0], day.isoformat(), '맨 위에 보이는 날')
    assert rows == sorted(rows) and days[0][0].isoformat() not in rows, rows
    # 하루가 지나가도 가까운 두 날이 보인다
    same(len(rows), 2, '첫 화면에 보이는 날')
    setup, store = await page.inner_text('h1 .setup'), await page.locator('.store h2', has_text='새로 들은 말').inner_text()
    was = f'{week.month}월 {week.day}일 주에'
    assert setup.startswith(f'AI가 {was} 무쇠냄비를') and store.startswith(f'{was} 새로'), (setup, store)
    # GenRank.com 에도 다음 주의 답이 떠 있다. 지어 둔 냄비도, 말을 바꾼 냄비도 「원문」이라고 하지 않는다.
    named = page.locator('.tower .acts a')
    same(await named.all_text_contents(), ['GenRank.com 질문'] * 3, '주가 지난 뒤의 링크')
    before = await page.evaluate(LINES)
    await page.locator('#tower .pot [data-swap]').first.click()
    await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
    same(await named.all_text_contents(), ['GenRank.com 질문'] * 3, '말을 바꾼 뒤의 링크')
    assert '아직 못 받아 왔습니다' in await page.inner_text('#late'), '새 측정을 못 받았다는 말이 없다'
    # 언제 바뀐다고 날짜를 적으면 새 주가 안 왔을 때 거짓이 된다
    same(await page.inner_text('#fresh .lead'), '월요일마다 새 말로 바뀝니다.', '새 말이 오는 날')
    # 그날 쪽에서도 지난 날은 달력에 못 넣는다. 날이 둘이면 남은 하나는 그대로 있다.
    id = next(i for d, _, i in json.loads(await page.get_attribute('#season', 'data-days')) if d == days[0][0].isoformat())
    await page.goto(f'{BASE}when/{id}/')
    cal = await page.evaluate("() => [...document.querySelectorAll('.cal')].map((r) => [r.dataset.day, r.offsetParent !== null])")
    assert cal and all(shown == (date.fromisoformat(d) >= now) for d, shown in cal), f'{now} 에 보이는 달력 단추 {cal}'
    same(await page.locator('.box:has(.cal)').is_visible(), any(shown for _, shown in cal), '달력 단추를 담은 칸')
    # 심사하는 동안에는 일부러 쉰다. 그 주가 낡았으면 못 받았다고 하지 않고 쉰다고 적는다.
    rest = date(2027, 1, 19)
    if week + timedelta(9) <= rest:
        await page.clock.set_fixed_time(f'{rest}T10:00:00+09:00')
        await page.goto(BASE)
        await page.wait_for_function("() => !document.querySelector('#late').hidden")
        assert '심사를 하는 동안' in await page.inner_text('#late'), await page.inner_text('#late')
        store = await page.inner_text('.store')
        assert '월요일마다' not in store and store.count('심사 중이라 1월 19일까지') == 1, '쉬는 동안에도 월요일마다 바뀐다고 적혀 있다'

    # 심사가 끝나고 다시 세는 월요일까지는 못 받은 것이 아니다. 그날이 지나도 안 왔으면 못 받았다고 한다.
    async def last_week(route):
        res = await route.fetch()
        await route.fulfill(response=res, body=(await res.text()).replace(f'data-of="{week}"', 'data-of="2027-01-10"'))
    await page.route(BASE, last_week)
    for day, said in [('2027-01-22', '1월 25일 월요일에 다시 셉니다. 그때까지 1월 10일 주의 수를 그대로 보여 드립니다.'), ('2027-01-26', '새 측정을 아직 못 받아 왔습니다. 받을 때까지 1월 10일 주의 수를 그대로 보여 드립니다.')]:
        await page.clock.set_fixed_time(f'{day}T10:00:00+09:00')
        await page.goto(BASE)
        await page.wait_for_function("() => !document.querySelector('#late').hidden")
        same(await page.inner_text('#late'), said, f'{day} 의 늦음 안내')


@case('이름 밑의 한 줄은 다음 날의 이름이 길어도 폰에서 한 줄이다', phone=True)
async def one_line(page, ctx):
    for wide in [360, 390, 412, 1000, 1280]:
        await page.set_viewport_size({'width': wide, 'height': 800})
        for day in ['2026-12-28', '2027-01-02', '2027-01-04', '2027-01-11', '2027-02-07']:
            await page.clock.set_fixed_time(f'{day}T10:00:00+09:00')
            await page.goto(BASE)
            await page.wait_for_function("() => /까지|오늘은/.test(document.querySelector('#season').textContent) || JSON.parse(document.querySelector('#season').dataset.days).at(-1)[0] < new Date().toISOString().slice(0, 10)")
            high, size = await page.evaluate("() => { const e = document.querySelector('.brand small'); return [e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).fontSize)]; }")
            assert high < size * 1.6, f'폭 {wide}, {day} 에 「{await page.inner_text("#season")}」 옆의 한 줄이 {high:.0f}px 로 꺾였다'


@case('다른 말을 아무리 눌러도 물건이 겹치지 않는다')
async def swap(page, ctx):
    await page.emulate_media(reduced_motion='reduce')
    await page.goto(BASE + 'to/coworker/')
    seen = set()
    for turn in range(75):
        i = turn % 3
        await page.locator('#tower .pot').nth(i).locator('[data-swap]').click()
        await page.wait_for_function('i => document.querySelectorAll("#tower .pot")[i].querySelector("[data-swap]").textContent === "다른 말"', arg=i)
        whose = await page.locator('#tower .pot .src b').all_inner_texts()
        same(len(set(whose)), 3, f'{turn}번째에 나온 물건 {whose}')
        seen.add(await page.locator('#tower .pot .say').nth(i).inner_text())
    assert len(seen) > 20, f'서로 다른 말이 {len(seen)}줄뿐이다'


@case('사람을 고르거나 첫 냄비의 말을 바꾸면 제목의 물건도 따라 바뀐다')
async def beside(page, ctx):
    await page.emulate_media(reduced_motion='reduce')
    # 제목은 무쇠냄비와, 지금 첫 냄비에 붙은 말의 물건을 나란히 적는다. 무쇠냄비이거나 다른 주에 센 물건이면 다음 냄비의 것이다.
    match = '''() => {
      const said = document.querySelector('#beside [data-thing]').textContent, pots = [...document.querySelectorAll('#tower .pot .src b')].map((b) => b.textContent.replace(/에게 한 말입니다\\.?$/, '').trim());
      return pots.includes(said) && (said === pots[0] || pots[0] === '무쇠냄비');
    }'''
    await page.goto(BASE)
    await page.wait_for_function(match)
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    same(await page.inner_text('#whom'), '엄마에게', '문단의 받는 사람')
    await page.wait_for_function(match)
    seen = set()
    for _ in range(4):
        before = await page.evaluate(LINES)
        await page.locator('#tower .pot.first [data-swap]').click()
        await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
        seen.add(await page.inner_text('#beside'))
    assert len(seen) > 1, seen


@case('다른 말을 두 번 누르면 이번 주에 새로 들은 말이 나오고, 그렇다고 적힌다')
async def newly(page, ctx):
    await page.emulate_media(reduced_motion='reduce')
    await page.goto(BASE)
    if not await page.locator('.store h2', has_text='새로 들은 말').count():
        return
    for turn in range(2):
        same(await page.locator('#tower .pot .src .q strong').count(), 0, f'{turn}번 눌렀을 때 새 말 표시')
        before = await page.evaluate(LINES)
        await page.locator('#tower .pot.blue [data-swap]').click()
        await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
    said = await page.inner_text('#tower .pot.blue .src .q strong')
    assert said.startswith('새로 들은 말'), f'두 번 누른 뒤 표시 : {said}'


@case('어린 사람을 고르면 누구에게 건넬지 안 정한 새 말을 감춘다')
async def young(page, ctx):
    await page.goto(BASE)
    if not await page.locator('#fresh').count():
        return
    shown = '''async () => {
      const { lines } = await (await fetch(document.documentElement.dataset.base + 'data/site.json')).json();
      const links = [...document.querySelectorAll('#fresh a[href*="?with="]:not([data-for])')].filter((a) => a.offsetParent);
      return links.map((a) => lines.find((l) => l.id === new URL(a.href).searchParams.get('with')).to);
    }'''
    before = await page.evaluate(shown)
    await page.click('#pick a[data-to="daughter"]')
    await page.wait_for_url('**/to/daughter/')
    assert all('daughter' in to for to in await page.evaluate(shown)), '딸에게 못 건넬 말이 목록에 남았다'
    if not await page.locator('#fresh li:visible').count():
        assert not await page.locator('#fresh h2').is_visible(), '줄은 없는데 제목만 남았다'
    await page.click('#pick a[data-to="dad"]')
    await page.wait_for_function("() => document.querySelector('#punch').textContent === '아빠는요?'")
    same(await page.evaluate(shown), before, '아빠로 돌아온 뒤의 목록')


@case('첫 화면 목록에서 담으면 지금 고른 사람에게 담긴다')
async def lend_home(page, ctx):
    await page.goto(BASE)
    row = page.locator('.store a[href*="?with="]:not([data-for])').first
    if not await row.count():
        return
    await page.click('#pick a[data-to="mom"]')
    await page.wait_for_url('**/to/mom/')
    want = await page.locator('.store .heard .say').first.text_content()
    assert '/to/mom/?with=' in await row.get_attribute('href'), '사람을 바꿨는데 목록은 앞 사람에게 담는다'
    await row.click()
    await page.wait_for_function('t => document.querySelector("#tower .pot.first .say").textContent === t', arg=want)
    same(await page.inner_text('#name'), '엄마 추천서', '뚜껑 이름')


@case('연달아 눌러도 단추가 손가락 밑에 있고 물건이 다시 나온다')
async def quick(page, ctx):
    await page.goto(BASE)
    await opened(page)
    place = "() => document.querySelector('#tower .pot.blue [data-swap]').getBoundingClientRect().top + scrollY"
    before = await page.evaluate(place)
    for _ in range(8):
        await page.evaluate("document.querySelector('#tower .pot.blue [data-swap]').click()")
        await page.wait_for_timeout(60)
        after = await page.evaluate(place)
        assert after >= before - 1, f'단추가 {before - after:.0f}px 올라갔다'
    await page.wait_for_function("() => { const p = document.querySelector('#tower .pot.blue'); return p.classList.contains('show') && !p.classList.contains('duck'); }")


@case('좁은 폰에서 이어 눌러도 다른 말 단추가 화면의 같은 자리에 있다', phone=True)
async def under_finger(page, ctx):
    await page.emulate_media(reduced_motion='reduce')
    place = "() => document.querySelector('#tower .pot.first [data-swap]').getBoundingClientRect().top"
    for wide in [320, 360, 390]:
        await page.set_viewport_size({'width': wide, 'height': 700})
        await page.goto(BASE)
        # 앞 폭에서 바꾼 말이 되살아나며 줄 수가 달라질 수 있다. 다 되살아난 뒤에 잰다.
        await page.wait_for_load_state('networkidle')
        await page.evaluate('scrollTo(0, 150)')
        at = await page.evaluate(place)
        for turn in range(12):
            before = await page.evaluate(LINES)
            await page.evaluate("document.querySelector('#tower .pot.first [data-swap]').click()")
            await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
            now = await page.evaluate(place)
            # 화면이 픽셀로 반올림한 것이 몇 번 쌓인다. 손가락에는 안 느껴지는 2px 까지 둔다.
            assert abs(now - at) <= 2, f'폭 {wide} 에서 {turn + 1}번째 누른 뒤 단추가 {now - at:.0f}px 움직였다'


@case('인터넷이 끊겨도 다른 말로 바꾼 냄비의 그림이 뜬다', noisy=True, cached=True)
async def cut_off(page, ctx):
    seen = "() => [...document.querySelectorAll('#tower .pot .item img')].every((i) => i.complete && i.naturalWidth)"
    await page.emulate_media(reduced_motion='reduce')
    await page.goto(BASE)
    await page.wait_for_load_state('networkidle')
    await ctx.set_offline(True)
    for turn in range(24):
        before = await page.evaluate(LINES)
        await page.locator('#tower .pot').nth(turn % 3).locator('[data-swap]').click()
        await page.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
        await page.wait_for_function(seen, timeout=3000)
    # 아래 목록에서 골라 담을 때도 새로 받을 그림이 없어야 한다. 화분이 처음에 안 담긴 팀장님 쪽에서 끊고 담아 본다.
    await ctx.set_offline(False)
    await page.goto(BASE + 'to/boss/')
    await page.wait_for_load_state('networkidle')
    await ctx.set_offline(True)
    row = page.locator('.words li:visible', has=page.locator('img[src*="/plant"]')).first
    want = await row.locator('p').first.inner_text()
    await row.locator('.lend').click()
    await page.wait_for_function('t => document.querySelector("#tower .pot.first .say").textContent === t', arg=want)
    await page.wait_for_function(seen, timeout=3000)


@case('아래 목록에서 고른 말이 첫 냄비에 담기고, 새로 고쳐도 남는다')
async def lend(page, ctx):
    first = 't => document.querySelector("#tower .pot.first .say").textContent === t'
    await page.goto(BASE + 'to/mom/')
    # 접힌 줄에서 고른다. 처음에는 여섯 줄만 펴 둔다.
    await page.click('.store details summary')
    row = page.locator('.store details .words li').nth(3)
    want = await row.locator('p').first.inner_text()
    link = await row.locator('.lend').get_attribute('href')
    await row.locator('.lend').click()
    await page.wait_for_function(first, arg=want)
    # 물건 쪽에서 「이 말로 쓰기」를 눌러 들어온 주소
    other = await ctx.new_page()
    await other.goto(urljoin(BASE, link))
    await other.wait_for_function(first, arg=want)
    await other.wait_for_function("() => !location.search")
    before = await other.evaluate(LINES)
    await other.locator('#tower .pot.green [data-swap]').click()
    await other.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() !== t', arg=before)
    chosen = await other.evaluate(LINES)
    await other.reload()
    await other.wait_for_function('(t) => [...document.querySelectorAll("#tower .pot")].map((p) => p.dataset.line).join() === t', arg=chosen)
    await other.wait_for_timeout(300)
    same(await other.evaluate(LINES), chosen, '새로 고친 뒤 세 줄')


# ── 누가 떠오르세요? ──────────────────────────────────────────────────

SHUT = "() => ({ shut: document.body.classList.contains('shut'), thing: !!document.querySelector('.pot .item').getClientRects().length, src: document.querySelector('.pot .src').checkVisibility() })"


def counted(praise, week, at='2026-12-30', answers=6):
    async def answer(route):
        await route.fulfill(json={'at': at, 'week': week, 'lines': {}, 'answers': answers, 'praise': praise})
    return answer


@case('말만 보고 이름을 누르면 뚜껑이 열려 물건이 나오고, 그 말이 그분 추천서의 첫 냄비에 담긴다', phone=True)
async def who(page, ctx):
    asked = []
    page.on('request', lambda r: asked.append(r.url) if '/api/' in r.url else None)
    for wide, high in [(390, 844), (360, 640)]:
        await page.set_viewport_size({'width': wide, 'height': high})
        await page.goto(BASE + 'who/')
        said = await page.inner_text('.pot .say')
        same(await page.evaluate(SHUT), {'shut': True, 'thing': False, 'src': False}, '누르기 전')
        await page.click('.names a:has-text("엄마")')
        same(await page.evaluate(SHUT), {'shut': False, 'thing': True, 'src': True}, '누른 뒤')
        assert '엄마는요?' in await page.inner_text('h1'), await page.inner_text('h1')
        await page.wait_for_function("() => document.querySelector('#tower').classList.contains('open')")
        await page.wait_for_timeout(700)
        assert '화분에게 한 말입니다' in await page.inner_text('.pot .src'), await page.inner_text('.pot .src')
        low = await page.evaluate("document.querySelector('#make').getBoundingClientRect().bottom")
        assert low <= high, f'{wide}x{high} 에서 쓰러 가는 단추가 화면 밖 {low:.0f}px 에 있다'
        assert await page.evaluate("document.querySelector('#lid').getBoundingClientRect().top") >= 0, '열린 뚜껑이 화면 밖에 있다'
    same(sum('thing=plant' in u for u in asked), len(asked), '물건 이름만 보낸 요청')
    # 다른 분으로 바꾸면 이름이 다시 나오고, 숨긴 이름까지 고를 수 있다
    await page.click('[data-again]')
    assert not await page.is_visible('#make'), '다시 고르는 동안 앞 사람의 단추가 남아 있다'
    await page.click('[data-more]')
    same(await page.locator('.names a:visible').count(), await page.locator('.names a').count(), '다 편 이름')
    await page.click('.names a:has-text("할머니")')
    assert '할머니는요?' in await page.inner_text('h1')
    await page.click('#make')
    await page.wait_for_function('(t) => document.querySelector("#tower .pot.first .say").textContent === t', arg=said)
    assert '/to/grandma/' in page.url, page.url


@case('칭찬 횟수는 지금 받은 답에서 다시 세고, 다른 주의 답이거나 덜 온 답이면 세어 둔 수를 둔다', noisy=True)
async def who_count(page, ctx):
    await page.goto(BASE + 'who/')
    week, kept = await page.get_attribute('.setup[data-counted]', 'data-counted'), await page.locator('.tells .many').text_content()
    for answer, want, told in [
        (counted(77, week), '77번', '12월 30일에 답 6편을 받아 센 수입니다'), (counted(77, '2027-03-07'), kept, '모은 답'), (counted(0, week), kept, '모은 답'), (counted(20, week, answers=3), kept, '모은 답'),
        (lambda r: r.fulfill(status=503, json={'error': 'busy'}), kept, '모은 답'), (lambda r: r.abort(), kept, '모은 답'),
    ]:
        await page.unroute('**/api/still/*')
        await page.route('**/api/still/*', answer)
        async with page.expect_request('**/api/still/*'):
            await page.goto(BASE + 'who/')
        await page.wait_for_timeout(300)
        await page.click('.names a >> nth=0')
        same(await page.inner_text('.tells .many'), want, '횟수')
        assert told in await page.inner_text('#live'), await page.inner_text('#live')
    # 첫 화면의 두 숫자도 세 줄을 확인하며 받은 답에서 센다. 말을 바꿔도 그 물건의 수가 선다.
    await page.unroute('**/api/still/*')
    await page.route('**/api/still/*', lambda r: counted({'iron-pot': 61, 'plant': 72}.get(r.request.url.split('thing=')[1], 83), week)(r))
    await page.goto(BASE)
    await page.wait_for_function("() => [...document.querySelectorAll('h1 .many')].map((a) => a.textContent).join() === '61번,72번'")
    await page.locator('#tower .pot [data-swap]').first.click()
    await page.wait_for_function("() => [...document.querySelectorAll('h1 .many')].map((a) => a.textContent).join() === '61번,83번'")


@case('「누가 떠오르세요?」는 글쇠로도 고를 수 있고, 다음 말로 넘어가며, 친구에게는 답이 없는 글이 간다')
async def who_keys(page, ctx):
    await page.goto(BASE + 'who/')
    await page.focus('.names a >> nth=0')
    await page.keyboard.press('Enter')
    same(await page.evaluate("document.activeElement.matches('[data-again]')"), True, '고른 뒤 초점')
    await page.keyboard.press('Enter')
    same(await page.evaluate("document.activeElement.getAttribute('aria-current')"), 'true', '다시 고를 때 초점')
    await page.click('[data-share]')
    await page.wait_for_function('() => window.copied')
    copied = await page.evaluate('window.copied')
    assert '반음지에서도 버팁니다' in copied and 'who/' in copied and '화분' not in copied, copied
    seen = []
    await page.reload()
    for _ in range(6):
        seen.append(await page.inner_text('.pot .say'))
        same(await page.evaluate(SHUT), {'shut': True, 'thing': False, 'src': False}, page.url)
        await page.click('.basin .more a')
        await page.wait_for_load_state()
    same((len(set(seen)), page.url), (6, BASE + 'who/'), '한 바퀴')


@case('스크립트가 없으면 이름을 눌러 바로 그분 추천서로 간다', java_script_enabled=False)
async def who_plain(page, ctx):
    await page.goto(BASE)
    await page.click('.start a:has-text("누가 떠오르세요?")')
    await page.click('.names a >> nth=1')
    assert '/to/mom/?with=' in page.url, page.url


# ── 보내기 ────────────────────────────────────────────────────────────

@case('휴대폰에서는 공유 창을 띄우고, 보낸 뒤 다음 사람을 묻는다', phone=True)
async def share(page, ctx):
    await page.add_init_script('navigator.share = async (d) => { window.shared = d; }')
    await page.goto(BASE)
    await typed(page, '새벽마다 차 긁어 준 거, 다 알고 있었어요.', by='막내')
    await page.click('#send')
    await page.wait_for_function('() => window.shared')
    got = await page.evaluate('window.shared')
    same(got['text'], '막내가 아빠 추천서를 썼습니다.', '공유 글')
    same(got['title'], '아빠 추천서', '공유 제목')
    assert '/r/dad/#' in got['url'], got
    await page.wait_for_selector('#sent')
    assert '보냈습니다' in await page.inner_text('#sentSaid')
    same(await page.locator('#next a').count(), 3, '다음 사람')
    assert '아빠' in await page.inner_text('#log ul')
    await page.click('#forget')
    assert not await page.locator('#log').is_visible(), '지운 목록이 남아 있다'


@case('보낸 뒤에 그분께 다음에 쓸 날을 달력에 넣게 하고, 정해진 날이 없는 사람에게는 생일을 권한다', phone=True)
async def later_day(page, ctx):
    today = date.today()
    for who, name, birth in [('dad', '아빠', '생신'), ('daughter', '딸', '생일'), ('friend', '친구', '생일'), ('boss', '팀장님', '생신')]:
        await page.goto(f'{BASE}to/{who}/')
        assert await page.locator('#day').is_visible(), '보내기 전의 생신 링크'
        await typed(page, '고마워요')
        await address(page)
        days = json.loads(await page.get_attribute('#sent', 'data-days'))
        day = next(((date.fromisoformat(d), what) for d, what, people in days if who in people and 7 < (date.fromisoformat(d) - today).days < 183), None)
        links = await page.evaluate("() => [...document.querySelectorAll('#later a')].map((a) => [a.textContent, a.getAttribute('href')])")
        same(links[-1], [f'{birth}을 달력에 넣기', f'/when/birthday/#{who}'], f'{who} 의 생일 단추')
        same(len(links), 2 if day else 1, f'{who} 의 단추 수')
        same(await page.inner_text('#laterSaid'), f'{day[0].month}월 {day[0].day}일 {day[1]}에 한 장 더 어떠세요?' if day else f'{name} {birth}에 한 장 더 어떠세요?', f'{who} 에게 권하는 날')
        if day:
            same(links[0][1], f'/cal/day-{day[0]}-{who}.ics', f'{who} 의 달력 파일')
            file = await page.request.get(urljoin(BASE, links[0][1]))
            assert file.status == 200 and f'/to/{who}/' in (await file.text()).replace('\r\n ', ''), f'{who} 의 달력 파일에 다른 사람이 적혀 있다'
        # 위에서 권한 링크를 밑에 또 두지 않는다
        assert not await page.locator('#day').is_visible(), '생신 링크가 두 번 나온다'
        for box in [await page.locator('#later a').nth(i).bounding_box() for i in range(len(links))]:
            assert box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= 390, box
    # 고치면 새 글이니 권하던 것도 거둔다
    await page.fill('#typed', '늘 고마워요')
    same([await page.locator('#later').is_visible(), await page.locator('#day').is_visible()], [False, True], '고친 뒤')


@case('공유 창을 닫으면 보낸 것으로 치지 않는다', phone=True)
async def cancel(page, ctx):
    await page.add_init_script("navigator.share = async () => { window.asked = true; throw new DOMException('닫음', 'AbortError'); }")
    await page.goto(BASE)
    await typed(page, '고마워요')
    await page.click('#send')
    await page.wait_for_function('() => window.asked')
    await page.wait_for_timeout(300)
    assert not await page.locator('#sent').is_visible() and not await page.locator('#manual').is_visible()


@case('공유도 복사도 막힌 곳에서는 그림과 주소를 화면에 띄운다', phone=True)
async def blocked(page, ctx):
    await page.add_init_script("""
      navigator.canShare = () => true;
      navigator.share = async () => { throw new DOMException('막힘', 'NotAllowedError'); };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('막힘'); } } });""")
    await page.goto(BASE)
    await typed(page, '고마워요')
    await page.click('#save')
    await page.wait_for_selector('#keepsake[open] img')
    await page.click('#keepsake button')
    await page.click('#send')
    await page.wait_for_selector('#manual')
    box = await page.locator('#manual').bounding_box()
    assert 0 < box['y'] < 844, f"주소 칸이 화면 밖이다 {box['y']}"
    assert '/r/dad/#' in await page.input_value('#manual input')
    await page.fill('#from', '막내')
    assert not await page.locator('#manual').is_visible(), '고치기 전 주소가 남아 있다'


@case('컴퓨터에서는 주소를 복사하고, 어디에 붙일지 단추 아래에 알려 준다')
async def copied(page, ctx):
    url = await written(page, '고마워요')
    assert '/r/dad/#' in url, url
    said = await page.inner_text('#sentSaid')
    assert '주소를 복사했습니다' in said and '붙여 넣어' in said, said
    same(await page.locator('#next a').count(), 3, '다음 사람')


@case('보내기 전에 받는 화면을 먼저 본다')
async def peek(page, ctx):
    await page.goto(BASE)
    await typed(page, '고마워요', by='막내')
    async with ctx.expect_page() as wait:
        await page.evaluate("() => { const p = document.querySelector('#peek'); p.click(); p.click(); }")
    look = await wait.value
    await look.wait_for_selector('#peekNote')
    assert '아빠에게는 이렇게 보입니다' in await look.inner_text('#peekNote')
    await page.wait_for_timeout(400)
    same(len(ctx.pages), 2, '두 번 눌렀을 때 탭 수')
    # 그 탭에서 다른 추천서를 열면 띠가 없다
    other = await written(page, '다른 추천서')
    await fresh(look, other)
    await look.wait_for_function(LETTER)
    assert not await look.locator('#peekNote').is_visible()


@case('그림으로 저장하면 PNG 한 장이 내려온다')
async def save(page, ctx):
    await page.goto(BASE + 'to/grandma/')
    await typed(page, '김장하던 날 등에 업어 주신 거, 아직 따뜻해요.', call='김순례 여사님', by='첫째 손녀')
    async with page.expect_download() as wait:
        await page.click('#save')
    got = await wait.value
    same(got.suggested_filename, '김순례 여사님 추천서.png', '파일 이름')
    head = pathlib.Path(await got.path()).read_bytes()
    assert head[:4] == b'\x89PNG' and int.from_bytes(head[16:20], 'big') == 1080, '폭 1080 PNG 여야 한다'


# 냄비에 그려진 꽃이나 물건의 색 있는 점이 글의 네모 안에 들면 그 글을 돌려준다.
STAINED = '''async (pots) => {
  const seen = window.__ink ??= new Map(), out = [];
  const inkOf = async (img) => {
    if (seen.has(img.src)) return seen.get(img.src);
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }), x = c.getContext('2d'), k = 200 / Math.max(img.naturalWidth, img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    x.drawImage(img, (200 - w) / 2, 200 - h, w, h);
    const { data } = x.getImageData(0, 0, 200, 200);
    seen.set(img.src, (l, t, r, b) => {
      for (let y = Math.max(0, Math.floor(t)); y < Math.min(200, b); y++) for (let q = Math.max(0, Math.floor(l)); q < Math.min(200, r); q++) if (data[(y * 200 + q) * 4 + 3] > 60) return true;
      return false;
    });
    return seen.get(img.src);
  };
  for (const pot of pots ?? document.querySelectorAll('.pot')) {
    const img = pot.querySelector('.item img');
    if (!img?.offsetParent) continue;
    const has = await inkOf(img), i = img.parentElement.getBoundingClientRect(), k = 200 / i.width;
    for (const e of pot.querySelectorAll('.say, .src b, .src .q, .acts > *, .names > *')) {
      const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), text = document.createRange(), rows = [];
      while (words.nextNode()) {
        text.selectNode(words.currentNode);
        rows.push(...text.getClientRects());
      }
      // 줄 위아래의 빈 자리는 빼고 글자가 있는 높이만 본다.
      if (rows.some((r) => has((r.left - i.left) * k, (r.top + r.height * .2 - i.top) * k, (r.right - i.left) * k, (r.bottom - r.height * .2 - i.top) * k))) out.push(`${innerWidth} ${location.pathname} ${e.textContent}`);
    }
  }
  return out;
}'''


@case('어떤 말이 담겨도 화면의 냄비에서 그림이 글을 가리지 않는다')
async def clear_pots(page, ctx):
    things = json.loads((pathlib.Path(__file__).parent.parent / 'data/things.json').read_text(encoding='utf-8'))
    await page.emulate_media(reduced_motion='reduce')
    await page.goto(BASE)
    await opened(page)
    for wide in [320, 360, 390, 768, 1024, 1440]:
        await page.set_viewport_size({'width': wide, 'height': 800})
        bad = await page.evaluate('''async () => {
          const { base, v } = document.documentElement.dataset, look = STAINED;
          const { given, loadSite } = await import(`${base}a/${v}/app/env.js`), { FLOWERS, potInner } = await import(`${base}a/${v}/lib/tower.js`);
          const site = await loadSite(), pots = [...document.querySelectorAll('#tower .pot')], bad = [];
          for (const id of site.lines.keys()) {
            pots.forEach((p, i) => { p.innerHTML = potInner(given(site, id, { flower: FLOWERS[i], swap: '첫째 냄비' })); });
            bad.push(...await look(pots));
          }
          return bad;
        }'''.replace('STAINED', STAINED))
        same(bad[:4], [], f'폭 {wide} 에서 그림에 가린 글 {len(bad)}곳')
    for path in ['who/', 'found/', 'room/kitchen/', 'when/new-year/', 'how/'] + [f"thing/{t['id']}/" for t in things]:
        await page.goto(BASE + path)
        for wide in [320, 390, 1440]:
            await page.set_viewport_size({'width': wide, 'height': 800})
            same(await page.evaluate(STAINED), [], '그림에 가린 글')
    # 「누가 떠오르세요?」는 뚜껑을 연 뒤와 이름을 다시 고를 때도 본다.
    turn, seen = BASE + 'who/', []
    while turn not in seen:
        seen.append(turn)
        await page.goto(turn)
        following = await page.locator('.guess .more a').first.evaluate('(a) => a.href')
        await page.locator('.names a').first.click()
        for again in [False, True]:
            if again:
                await page.locator('[data-again]').click()
            for wide in [320, 360, 390, 768, 1024, 1440]:
                await page.set_viewport_size({'width': wide, 'height': 800})
                same(await page.evaluate(STAINED), [], f'{turn} 폭 {wide} 에서 그림에 가린 글')
        turn = following
    same(len(seen), 6, '「누가 떠오르세요?」의 말')


@case('어떤 말이 담겨도 저장한 그림에서 꽃이 글을 가리지 않는다')
async def clear_card(page, ctx):
    await page.goto(BASE)
    hidden = await page.evaluate('''async () => {
      const { base, v } = document.documentElement.dataset;
      const { drawCard } = await import(`${base}a/${v}/app/card.js`);
      const { given, loadSite } = await import(`${base}a/${v}/app/env.js`);
      const paint = CanvasRenderingContext2D.prototype, { drawImage, fillText } = paint;
      const site = await loadSite(), ids = [...site.lines.keys()], hidden = [];
      let words, things;
      // 뚜껑처럼 기울여 그린 것도 종이 위의 자리로 잰다.
      const onPaper = (x, l, t, r, b) => {
        const m = x.getTransform(), at = [[l, t], [r, t], [l, b], [r, b]].map(([p, q]) => m.transformPoint(new DOMPoint(p, q)));
        return [Math.min(...at.map((p) => p.x)), Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.x)), Math.max(...at.map((p) => p.y))];
      };
      paint.fillText = function (text, x, y) {
        const m = this.measureText(text);
        words.push([text, ...onPaper(this, x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent)]);
        fillText.call(this, text, x, y);
      };
      // 글을 가릴 수 있는 것은 꽃이다. 냄비와 뚜껑은 글이 올라가는 바탕이라 뺀다.
      paint.drawImage = function (img, ...at) {
        const name = img.src.split('/').pop(), [x, y, w, h] = at.slice(-4);
        if (/^(poppy|daisy|sprig)/.test(name)) things.push([name, ...onPaper(this, x, y, x + w, y + h)]);
        drawImage.call(this, img, ...at);
      };
      for (let i = 0; i < ids.length; i++) {
        words = [];
        things = [];
        await drawCard({ title: '아빠 추천서', from: '', when: '', strokes: [], text: '고마워요', whom: '아빠에게' }, [0, 1, 2].map((k) => given(site, ids[(i + k) % ids.length])));
        if (things.length !== 3) hidden.push(`꽃이 ${things.length}송이`);
        for (const [name, l, t, r, b] of things) {
          for (const [text, wl, wt, wr, wb] of words) if (wl < r && wr > l && wt < b && wb > t) hidden.push(`${name} : ${text}`);
        }
      }
      return [ids.length, hidden];
    }''')
    assert hidden[0] > 150, f'말이 {hidden[0]}줄뿐이다'
    same(hidden[1][:3], [], '꽃에 가린 글')


@case('종이에 찍어도 말이 어디서 왔는지 남는다')
async def paper(page, ctx):
    await fresh(page, await written(page))
    await page.wait_for_function(LETTER)
    await page.emulate_media(media='print')
    same(re.sub(r'\d+', '0', await page.inner_text('.end')), '출처: GenRank.com · 0년 0월 0일 주 측정', '종이에 찍힌 바닥글')


@case('글씨가 너무 길면 그림으로 저장하라고 알려 주고, 그림은 저장된다')
async def too_long(page, ctx):
    await page.goto(BASE)
    await opened(page)
    await draw(page, INK[:1])
    # 칸을 가득 메운 톱니 마흔 줄. 점을 가장 많이 줄여도 주소에 안 담긴다.
    zigzag = [[[20 + i * 7, 20 + row * 6 + 24 * (i % 2)] for i in range(60)] for row in range(40)]
    await page.evaluate("(strokes) => { const d = JSON.parse(sessionStorage.getItem('naembi-draft')); sessionStorage.setItem('naembi-draft', JSON.stringify({ ...d, strokes })); }", zigzag)
    await page.reload()
    await opened(page)
    await page.click('#send')
    await page.wait_for_function(TOAST)
    assert '「그림으로 저장」을 눌러' in await page.inner_text('#toast'), await page.inner_text('#toast')
    assert not await page.locator('#sent').is_visible(), '못 보냈는데 보냈다고 한다'
    async with page.expect_download() as wait:
        await page.click('#save')
    same((await wait.value).suggested_filename, '아빠 추천서.png', '파일 이름')


# ── 받기 ──────────────────────────────────────────────────────────────

@case('잘린 주소, 빈 주소, 엉뚱한 주소를 구별해 알려 준다')
async def broken(page, ctx):
    url = await written(page)
    cut = url.index('#')
    for bad in [url[:-6], url[:cut + 9], url[:cut + 1] + '%E0%A4', url[:cut + 1] + 'x' * 5000]:
        await fresh(page, bad)
        await page.wait_for_function("() => !document.querySelector('#broken').hidden || !document.querySelector('#empty').hidden")
        assert not await page.locator('#tower').is_visible(), '잘린 추천서가 보이면 안 된다'
    await fresh(page, BASE + 'r/dad/')
    await page.wait_for_function("() => !document.querySelector('#empty').hidden")


@case('주소 뒤에 마침표나 말이 붙어 와도 열린다')
async def tail(page, ctx):
    url = await written(page)
    for more in ['.', '보고 웃어', '&fbclid=IwAR0', '~^^']:
        await fresh(page, url + more)
        await page.wait_for_function(LETTER)
        same(await page.inner_text('#typedOut'), '고마워요', f'{more!r} 가 붙은 주소')


@case('본문으로 바로 가기를 눌러도 추천서가 사라지지 않는다')
async def skip(page, ctx):
    url = await written(page)
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    same(await page.evaluate('location.href'), url, '주소')
    same(await page.evaluate('document.activeElement.id'), 'tower', '초점')
    assert await page.locator('#tower').is_visible()


@case('말 창고를 못 받으면 알리고, 다시 열면 열린다', noisy=True)
async def offline(page, ctx):
    url = await written(page)
    await page.goto('about:blank')
    await page.route('**/data/site.json*', lambda r: r.abort())
    await page.goto(url)
    await page.wait_for_function("() => !document.querySelector('#offline').hidden")
    await page.unroute('**/data/site.json*')
    await page.click('#retry')
    await page.wait_for_function(LETTER)
    # 「누가 떠오르세요?」에서 고른 말을 못 받으면 알리고, 새로 고치면 담긴다
    await page.route('**/data/site.json*', lambda r: r.abort())
    await page.goto(BASE + 'to/mom/?with=Ik9B')
    await page.wait_for_function("() => document.querySelector('#toast').textContent.includes('고르신 말을 가져오지 못했습니다')")
    await page.unroute('**/data/site.json*')
    await page.reload()
    await page.wait_for_function('(t) => document.querySelector("#tower .pot.first .say").textContent === t', arg='반음지에서도 버팁니다.')


@case('추천서가 늦게 열리면 여는 중이라고 말한다')
async def slow_read(page, ctx):
    url = await written(page)

    async def late(route):
        await asyncio.sleep(1.5)
        await route.continue_()
    await page.goto('about:blank')
    await page.route('**/data/site.json*', late)
    await page.goto(url)
    assert (await page.evaluate(HEAD)).endswith('아빠 추천서가 왔습니다.'), '기다리는 동안의 제목'
    same(await page.inner_text('#opening [role=status]'), '여는 중입니다.', '기다리는 동안의 글')
    assert not await page.locator('.basin').is_visible(), '아직 안 열렸는데 답장 자리가 보인다'
    await page.wait_for_function(LETTER)
    assert not await page.locator('#opening').is_visible(), '열렸는데 여는 중이라고 한다'


@case('새 주의 말이 든 추천서를 옛 창고로 열면 창고를 다시 받는다')
async def stale(page, ctx):
    url = await written(page)
    asked = []

    async def old(route):
        asked.append(route.request.url)
        got = await route.fetch()
        site = await got.json()
        if len(asked) == 1:
            site['lines'] = site['lines'][-3:]
        await route.fulfill(response=got, json=site)
    await page.goto('about:blank')
    await page.route('**/data/site.json*', old)
    await page.goto(url)
    await page.wait_for_function(LETTER)
    same(len(asked), 2, '창고를 받은 횟수')
    same(await page.locator('#tower .pot:visible').count(), 3, '냄비 수')


@case('말 창고를 못 받아도 처음 세 줄은 보이고, 그 냄비에 까닭과 다시 찾는 단추가 남는다', noisy=True)
async def offline_write(page, ctx):
    await page.route('**/data/site.json*', lambda r: r.fulfill(status=503, body=''))
    await page.goto(BASE)
    await opened(page)
    pot = page.locator('#tower .pot').first
    said = await pot.locator('.say').inner_text()
    await pot.locator('[data-swap]').click()
    await page.wait_for_function("() => document.querySelector('#tower .pot .q').textContent.includes('가져오지 못했습니다')")
    same(await pot.locator('[data-swap]').inner_text(), '다시 찾기', '단추 글자')
    same(await pot.locator('.say').inner_text(), said, '담겨 있던 말')
    # 다시 이어지면 그 단추로 바로 찾고, 까닭은 사라진다.
    await page.unroute('**/data/site.json*')
    await pot.locator('[data-swap]').click()
    await page.wait_for_function("t => document.querySelector('#tower .pot .say').textContent !== t", arg=said)
    assert '못했습니다' not in await pot.locator('.q').inner_text()
    same(await pot.locator('[data-swap]').inner_text(), '다른 말', '다시 찾은 뒤 단추 글자')


# 서버가 돌려준 것마다 흰 그릇 맨 위에 무엇이 적히나.
NOW = "t => document.querySelector('#now span').textContent.replaceAll('\\u00a0', ' ').includes(t)"
def marked(mark, at='2027-01-05'):
    async def answer(route):
        thing = route.request.url.split('thing=')[1]
        ids = [l['id'] for l in json.loads((pathlib.Path(__file__).parent.parent / 'data/lines.json').read_text(encoding='utf-8')) if l['thing'] == thing]
        await route.fulfill(json={'at': at, 'week': '2027-01-03', 'lines': {i: mark for i in ids}})
    return answer


@case('세 줄이 지금도 GenRank.com 에 있는지 확인한 날과 함께 적는다', phone=True)
async def now_same(page, ctx):
    asked = []
    page.on('request', lambda r: asked.append(r.url) if '/api/' in r.url else None)
    await page.route('**/api/still/*', marked('same'))
    await page.goto(BASE)
    await page.wait_for_function(NOW, arg='1월 5일에 확인했습니다. 세 줄 모두')
    same(len(asked), 3, '물은 횟수')
    assert not await page.locator('#now button').is_visible()


@case('새 답에서 사라진 말과 비어 있는 답을 나눠 적는다')
async def now_gone(page, ctx):
    await page.route('**/api/still/*', marked('gone'))
    await page.goto(BASE)
    weeks = await page.evaluate("() => [...new Set([...document.querySelectorAll('#tower .pot')].map((p) => p.textContent.match(/(\\d+월 \\d+일) 주 AI/)[1]))]")
    same(weeks, ['12월 27일'], '처음 세 줄을 말한 주')
    await page.wait_for_function(NOW, arg='1월 5일 GenRank.com에서 확인했더니 AI가 그새 말을 바꿨습니다. 위 세 줄은 12월 27일 주에 한 말입니다.')
    # 한 줄만 사라졌으면 몇 줄인지 적는다.
    await page.unroute('**/api/still/*')
    keep, lose = marked('same'), marked('gone')
    await page.route('**/api/still/*', lambda r: (lose if r.request.url.endswith('=plant') else keep)(r))
    await page.goto(BASE)
    await page.wait_for_function(NOW, arg='확인했더니 한 줄은 새 답에 없습니다. 12월 27일 주에 한 말입니다.')
    await page.unroute('**/api/still/*')
    await page.route('**/api/still/*', marked('silent'))
    await page.goto(BASE + 'to/mom/')
    await page.wait_for_function(NOW, arg='이번 주 답이 아직 없어서')


@case('GenRank.com 의 답이 늦으면 기다리는 중, 늦는다고 차례로 적고 글은 계속 쓸 수 있다')
async def now_slow(page, ctx):
    fast = marked('same')
    async def late(route):
        await asyncio.sleep(4.5)
        await fast(route)
    await page.route('**/api/still/*', late)
    await page.goto(BASE)
    await page.wait_for_function(NOW, arg='묻고 있습니다')
    await page.wait_for_function(NOW, arg='늦습니다')
    await page.click('#toggle')
    await page.fill('#typed', '고마워요')
    await page.wait_for_function(NOW, arg='세 줄 모두')
    same(await page.input_value('#typed'), '고마워요', '기다리는 동안 쓴 글')


@case('GenRank.com 이 답하지 않으면 까닭과 다시 묻는 단추가 나오고, 누르면 다시 묻는다', noisy=True)
async def now_down(page, ctx):
    await page.route('**/api/still/*', lambda r: r.fulfill(status=502, json={'error': 'down'}))
    await page.goto(BASE)
    await page.wait_for_function(NOW, arg='답하지 않아')
    same(await page.locator('#tower .pot:visible').count(), 3, '냄비 수')
    await page.unroute('**/api/still/*')
    await page.route('**/api/still/*', marked('same'))
    await page.click('#now button')
    await page.wait_for_function(NOW, arg='세 줄 모두')
    # 한도를 다 쓴 날에는 다시 눌러도 소용이 없다. 단추를 안 보인다.
    await page.unroute('**/api/still/*')
    await page.route('**/api/still/*', lambda r: r.fulfill(status=503, json={'error': 'busy'}))
    await page.reload()
    await page.wait_for_function(NOW, arg='횟수를 다 써서')
    assert not await page.locator('#now button').is_visible()


@case('인터넷이 끊기면 그렇다고 적고, 이어지면 저절로 다시 묻는다', noisy=True)
async def now_offline(page, ctx):
    await page.goto(BASE)
    await page.wait_for_function(NOW, arg='세 줄 모두')
    # 가로챈 요청은 끊긴 뒤에도 답이 온다. 그 답도 같이 끊는다.
    await page.route('**/api/still/*', lambda r: r.abort('internetdisconnected'))
    await ctx.set_offline(True)
    await page.locator('#tower .pot.blue [data-swap]').click()
    await page.wait_for_function(NOW, arg='끊겼습니다')
    await page.unroute('**/api/still/*')
    await ctx.set_offline(False)
    await page.wait_for_function(NOW, arg='세 줄 모두')


@case('말 창고가 늦으면 찾는 중이라고 말한다')
async def slow(page, ctx):
    async def late(route):
        await asyncio.sleep(2.5)
        await route.continue_()
    await page.route('**/data/site.json*', late)
    await page.goto(BASE)
    button = page.locator('#tower .pot.blue [data-swap]')
    await button.click()
    await page.wait_for_function("() => document.querySelector('#tower .pot.blue [data-swap]').textContent === '찾는 중'")
    await page.wait_for_function("() => document.querySelector('#tower .pot.blue [data-swap]').textContent === '다른 말'")


@case('이름과 마지막 줄에 넣은 코드는 글자로만 보인다')
async def inject(page, ctx):
    await page.add_init_script('window.alert = () => { window.hit = true; }')
    code = '<img src=x onerror=alert(1)><script>alert(2)</script>'
    url = await written(page, code, call='<b onx=1>', by='"><i>', when='<svg/onload=alert(3)>')
    read = await ctx.new_page()
    await read.add_init_script('window.alert = () => { window.hit = true; }')
    await read.goto(url)
    await read.wait_for_function(LETTER)
    same(await read.inner_text('#typedOut'), code, '받은 글')
    same(await read.locator('#tower img[src=x], #tower script, #tower b[onx], #tower i').count(), 0, '새로 생긴 태그')
    same(await read.evaluate('window.hit === true'), False, '코드가 돌았나')


@case('다 쓴 보기에만 지어냈다는 띠가 붙는다')
async def sample(page, ctx):
    await page.goto(BASE)
    link = urljoin(BASE, await page.locator('.start a', has_text='완성본 보기').get_attribute('href'))
    await fresh(page, link)
    await page.wait_for_function(LETTER)
    assert await page.locator('#sampleNote').is_visible() and await page.locator('#playpad').is_visible()
    assert not await page.locator('#back').is_visible(), '보기에는 답장할 사람이 없다'
    mine = await written(page, '고마워요', path=f"to/{link.split('/r/')[1].split('/')[0]}/")
    await fresh(page, mine)
    await page.wait_for_function(LETTER)
    assert not await page.locator('#sampleNote').is_visible(), '진짜 추천서에 보기라는 띠가 붙었다'


@case('돈을 달라는 글이나 우리 이름을 단 추천서에는 띠로 알린다')
async def caution(page, ctx):
    for text, by, band in [('급하니 계좌로 보내 줘', '막내', '#careMoney'), ('고마워요', 'GenRank 운영팀', '#careOurs'), ('고마워요', '막내', None)]:
        await fresh(page, await written(page, text, by=by))
        await page.wait_for_function(LETTER)
        shown = [s for s in ['#careMoney', '#careOurs', '#sampleNote'] if await page.locator(s).is_visible()]
        same(shown, [band] if band else [], f'{by}, {text}')


@case('열어 둔 채 다른 추천서 주소로 바꾸면 새 추천서가 뜬다')
async def rehash(page, ctx):
    one = await written(page, '첫 번째')
    await page.fill('#typed', '두 번째')
    two = await address(page)
    await page.goto(one)
    await page.wait_for_function("() => document.querySelector('#typedOut').textContent === '첫 번째'")
    await page.evaluate('u => { location.href = u; }', two)
    await page.wait_for_function("() => document.querySelector('#typedOut').textContent === '두 번째'")


@case('추천서를 여는 중에 주소가 바뀌어도 앞 사람의 글씨가 남지 않고, 화면이 튀지 않는다', phone=True)
async def rehash_opening(page, ctx):
    # 같은 아빠에게 온 두 통. 하나는 왼쪽에만, 하나는 오른쪽에만 썼다.
    urls = []
    await page.goto(BASE)
    for x in [40, 300]:
        await draw(page, [[[x, 60], [x + 120, 60], [x + 120, 160]]])
        urls.append(await address(page))
        await page.click('#again')
    async def late(route):
        await asyncio.sleep(1.5)
        await route.continue_()
    await page.route('**/data/site.json*', late)
    await fresh(page, urls[0])
    await page.wait_for_selector('#opening')
    await page.evaluate('u => { location.href = u; }', urls[1])
    await page.evaluate('() => scrollTo(0, 40)')
    await page.wait_for_function(LETTER)
    await page.wait_for_timeout(300)
    here = await page.evaluate('scrollY')
    assert here < 100, f'열리면서 화면이 {here:.0f}px 까지 내려갔다'
    await page.evaluate("document.querySelector('#playpad').scrollIntoView({ block: 'center' })")
    await page.wait_for_function("() => !document.querySelector('#replayBox').classList.contains('off')")
    left, right = await page.evaluate("""() => {
      const c = document.querySelector('#play'), g = c.getContext('2d'), half = c.width >> 1;
      return [0, half].map((x) => g.getImageData(x, 0, half, c.height).data.filter((v, i) => i % 4 === 3 && v > 128).length);
    }""")
    assert left == 0 and right > 100, f'앞 사람의 글씨가 남았다. 왼쪽 {left}, 오른쪽 {right}'


@case('질문을 바꿔 보내면 받는 화면과 답장 화면에 그 질문이 뜨고, 안 물어보면 안 뜬다', phone=True)
async def ask(page, ctx):
    await page.goto(BASE)
    slip = page.locator('#askText .slip')
    first = await slip.inner_text()
    await page.click('#askNext')
    await page.wait_for_function("t => document.querySelector('#askText .slip').innerText !== t", arg=first)
    asked = await slip.inner_text()
    source = await page.locator('#askText a').get_attribute('href')
    assert 'genrank.com/ko-kr/q/' in source, f'질문이 어디서 온 말인지 모른다 : {source}'
    await typed(page, '고마워요', by='막내')
    url = await address(page)
    # 사람을 바꿔도 그 사람에게 어울리는 질문이 있다
    await page.reload()
    await page.wait_for_function("t => document.querySelector('#askText .slip').innerText === t", arg=asked)
    await page.click('#askOff')
    assert not await page.locator('#askText').is_visible(), '안 묻는데 질문이 보인다'
    bare = await address(page)
    await fresh(page, bare)
    await page.wait_for_function(LETTER)
    assert not await page.locator('#asked').is_visible(), '안 물었는데 질문이 떴다'
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    same(await page.inner_text('#askedText'), asked, '받는 화면의 질문')
    assert (await page.inner_text('#askedFrom')).startswith('막내가 궁금해합니다.'), await page.inner_text('#askedFrom')
    await page.click('#backs a')
    await page.wait_for_url('**/to/**')
    await page.wait_for_selector('#gotAsk')
    same(await page.inner_text('#gotAsk'), asked, '답장 화면에 같이 놓인 질문')
    assert not await page.locator('.start').is_visible(), '띠의 단추와 첫머리의 단추가 겹친다'


@case('세어 본 결과에서 고른 질문이 그 사람의 추천서에 붙는다')
async def ask_from(page, ctx):
    await page.goto(BASE + 'found/')
    row = page.locator('.askings li').nth(1)
    if not await row.count():
        return
    want = await row.locator('p').first.text_content()
    to = re.search(r'/to/([a-z]+)/', await row.locator('.lend').get_attribute('href')).group(1)
    await row.locator('.lend').click()
    await page.wait_for_url(f'**/to/{to}/**')
    await page.wait_for_function("t => document.querySelector('#askText .slip').textContent === t", arg=want)
    await page.wait_for_function('() => !location.search')
    # 골라 온 질문이 어디 있는지 맨 위에 알리고, 누르면 그 자리로 간다. 질문을 바꾸면 거둔다
    note = page.locator('#askNote')
    assert '고른 질문을 추천서 끝에 붙였습니다' in await note.inner_text(), '골라 온 질문이 담겼다는 말이 없다'
    await note.locator('a').click()
    await page.wait_for_function("() => { const r = document.querySelector('#askText').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
    # 바꾼 질문은 새로 고쳐도 처음 것으로 돌아가지 않는다
    await page.click('#askNext')
    await page.wait_for_function("t => document.querySelector('#askText .slip').textContent !== t", arg=want)
    want = await page.locator('#askText .slip').text_content()
    assert not await note.is_visible(), '질문을 바꿨는데 고른 질문을 붙였다고 한다'
    await page.reload()
    await page.wait_for_function("t => document.querySelector('#askText .slip').textContent === t", arg=want)
    await typed(page, '고마워요')
    await fresh(page, await address(page))
    await page.wait_for_function(LETTER)
    same(await page.locator('#askedText').text_content(), want, '받는 화면의 질문')


@case('답장은 받은 물건이 들은 다른 말로 시작한다')
async def reply(page, ctx):
    url = await written(page, path='to/mom/', by='막내')
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    got = [await page.inner_text('#tower .pot.first .say'), await page.inner_text('#tower .pot.first .src b')]
    same(await page.inner_text('#backTo'), '막내에게 답장하기', '답장 단추 위의 글')
    await page.click('#backs a')
    await page.wait_for_url('**/to/daughter/**')
    await page.wait_for_function('() => !location.search')
    same(await page.inner_text('#name'), '막내 추천서', '답장 뚜껑 이름')
    same(await page.inner_text('#tower .pot.first .src b'), got[1], '답장 첫 줄의 물건')
    assert await page.inner_text('#tower .pot.first .say') != got[0], '받은 말을 그대로 돌려줬다'
    same(await page.inner_text('#replyNote p'), '막내에게 답장을 쓰는 중입니다. 세 줄은 이미 담겨 있습니다.', '답장 화면의 띠')
    same([await page.inner_text('#gotText'), await page.inner_text('#gotFrom')], ['고마워요', '막내가 보낸 줄입니다.'], '받은 줄')
    assert not await page.locator('#gotPad').is_visible(), '키보드로 쓴 줄인데 글씨 칸이 떴다'
    # 보낸 탭에서 그대로 열어 봐도 답장은 빈 그릇에서 시작한다.
    await page.goto(BASE + 'to/mom/')
    await typed(page, '고마워요', when='어제', by='막내')
    url = await address(page)
    await page.goto(url)
    await page.wait_for_function(LETTER)
    await page.click('#backs a')
    await page.wait_for_url('**/to/daughter/**')
    await page.wait_for_function('() => !location.search')
    same([await page.input_value('#typed'), await page.input_value('#when'), await page.input_value('#from'), await page.inner_text('#name')], ['', '', '엄마', '막내 추천서'], '같은 탭에서 시작한 답장')


@case('쓰다 만 다른 추천서가 있으면 답장이 그 글을 지우기 전에 묻는다')
async def reply_asks(page, ctx):
    url = await written(page, path='to/mom/', by='막내')
    asked, answer = [], [False]

    async def told(dialog):
        asked.append(dialog.message)
        await (dialog.accept() if answer[0] else dialog.dismiss())
    page.on('dialog', told)
    await page.goto(BASE + 'to/grandma/')
    await typed(page, '할머니 김치가 제일 맛있어요', by='막내')
    await page.goto(url)
    await page.wait_for_function(LETTER)
    await page.click('#backs a')
    await page.wait_for_timeout(300)
    same([len(asked), '/r/' in page.url], [1, True], '「아니오」라고 했을 때 물은 횟수와 머문 자리')
    await page.goto(BASE + 'to/grandma/')
    await opened(page)
    same(await page.input_value('#typed'), '할머니 김치가 제일 맛있어요', '남아 있는 글')
    answer[0] = True
    await page.goto(url)
    await page.wait_for_function(LETTER)
    await page.click('#backs a')
    await page.wait_for_url('**/to/daughter/**')
    same(await page.input_value('#typed'), '', '「예」라고 한 뒤의 답장')

    # 마지막 줄이 받은 글과 똑같아도, 획 수가 같아도, 「언제」만 적었어도 아직 안 보낸 글이면 묻는다
    async def unsent(what, write):
        await page.goto(BASE + 'to/grandma/')
        await page.evaluate("sessionStorage.clear()")
        await page.reload()
        await opened(page)
        await write()
        asked.clear()
        answer[0] = False
        await page.goto(url)
        await page.wait_for_function(LETTER)
        await page.click('#backs a')
        await page.wait_for_timeout(200)
        same([len(asked), '/r/' in page.url], [1, True], what)
    await unsent('받은 글과 같은 글을 할머니께 쓰던 때', lambda: typed(page, '고마워요'))
    await unsent('「언제」만 적어 둔 때', lambda: page.fill('#when', '여름 방학'))
    url = await ink_letter(page)
    await unsent('획 수만 같은 다른 글씨를 쓰던 때', lambda: draw(page, [[(60 + 400 * i // len(INK), 200), (70 + 400 * i // len(INK), 60)] for i in range(len(INK))]))


async def ink_letter(page):
    await page.goto(BASE + 'to/mom/')
    await page.evaluate("sessionStorage.clear()")
    await page.reload()
    await opened(page)
    await draw(page, INK)
    return await address(page)


@case('답장을 보내고 돌아와 다른 사람에게 또 답장할 때는 묻지 않고, 저절로 채운 이름은 다음 사람에게 안 따라간다')
async def reply_twice(page, ctx):
    asked = []

    async def told(dialog):
        asked.append(dialog.message)
        await dialog.dismiss()
    page.on('dialog', told)
    url = await written(page, path='to/dad/', by='민지')
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    same(await page.locator('#backs a').all_text_contents(), ['딸 추천서 쓰기', '아들 추천서 쓰기'], '아빠의 답장 단추')
    await page.click('#backs a')
    await page.wait_for_url('**/to/daughter/**')
    same(await page.input_value('#from'), '아빠', '답장의 쓰는 사람')
    # 새로 고쳐도 채운 이름과 받은 줄이 남는다. 그 사이에 고친 이름은 되돌리지 않는다.
    await page.reload()
    await opened(page)
    same([await page.input_value('#from'), await page.input_value('#call')], ['아빠', '민지'], '새로 고친 답장')
    same([await page.inner_text(s) for s in ['#replyNote p', '#gotFrom', '#gotText']], ['민지에게 답장을 쓰는 중입니다. 세 줄은 이미 담겨 있습니다.', '민지가 보낸 줄입니다.', '고마워요'], '새로 고친 답장의 띠와 받은 줄')
    await page.fill('#call', '우리 민지')
    await page.reload()
    await opened(page)
    same([await page.input_value('#call'), await page.locator('#gotAsk').is_visible()], ['우리 민지', True], '이름을 고치고 새로 고친 답장')
    await typed(page, '나도 고맙다')
    await address(page)
    await page.goto(url)
    await page.wait_for_function(LETTER)
    await page.locator('#backs a').nth(1).click()
    await page.wait_for_url('**/to/son/**')
    same(asked, [], '보낸 뒤의 둘째 답장에서 물은 말')
    # 답장을 쓰다가 할머니를 고르면 「아빠」는 안 따라간다. 손으로 적은 이름은 따라간다.
    await page.click('#pick a[data-to="grandma"]')
    await page.wait_for_url('**/to/grandma/')
    await opened(page)
    same(await page.input_value('#from'), '', '할머니께 쓸 때의 쓰는 사람')
    await typed(page, '건강하세요', by='큰아들')
    await address(page)
    await page.locator('#next a').first.click()
    await opened(page)
    same(await page.input_value('#from'), '큰아들', '손으로 적은 이름')
    # 뚜껑에 「장모님」이라고 적힌 추천서의 답장은 장모님이 쓴다
    await page.evaluate("sessionStorage.clear()")
    await fresh(page, await written(page, path='to/mom/', by='사위', call='장모님'))
    await page.wait_for_function(LETTER)
    await page.click('#backs a')
    await page.wait_for_url('**/to/**')
    same(await page.input_value('#from'), '장모님', '뚜껑 이름을 바꿔 받은 분의 답장')


@case('같은 사이에서 답장할 때는 방금 받은 질문을 그대로 되묻지 않는다')
async def reply_other_ask(page, ctx):
    for who in ['friend', 'coworker', 'partner']:
        await page.evaluate("sessionStorage.clear()") if who != 'friend' else None
        await fresh(page, await written(page, path=f'to/{who}/', by='민지'))
        await page.wait_for_function(LETTER)
        await page.click('#backs a')
        await page.wait_for_url(f'**/to/{who}/**')
        await page.wait_for_function('() => !location.search')
        asked, mine = await page.inner_text('#gotAsk'), await page.inner_text('#askText .slip')
        assert asked and mine and asked != mine, f'{who} : 받은 질문 {asked}, 되묻는 질문 {mine}'
        await page.reload()
        await opened(page)
        same(await page.inner_text('#askText .slip'), mine, f'{who} 의 새로 고친 질문')


@case('답장은 받은 글씨를 보면서 쓰고, 보낸 뒤 다음 사람을 고르면 띠와 받은 글씨가 사라진다', phone=True)
async def reply_ink(page, ctx):
    await page.goto(BASE)
    same(await page.locator('#replyNote, #got').count(), 0, '첫 화면에 있는 답장 띠와 받은 줄')
    await draw(page, INK)
    await fresh(page, await address(page))
    await page.wait_for_function(LETTER)
    await page.click('#backs a')
    await page.wait_for_url('**/to/**')
    same(await page.inner_text('#replyNote p'), '답장을 쓰는 중입니다. 세 줄은 이미 담겨 있습니다.', '이름 없이 온 추천서의 띠')
    same(await page.inner_text('#gotFrom'), '받은 줄입니다.', '이름 없이 온 줄')
    # 아빠가 받은 추천서의 답장은 아빠가 쓴다
    same(await page.input_value('#from'), '아빠', '답장의 쓰는 사람')
    dots = await page.evaluate(DOTS.replace('#play', '#gotInk'))
    assert dots > 500, f'받은 글씨가 안 그려졌다. 점 {dots}개'
    # 띠의 단추를 누르면 받은 글씨와 쓰는 칸이 한 화면에 들어온다
    await page.click('#replyNote a')
    await page.wait_for_function("() => document.querySelector('#last').getBoundingClientRect().top < 60")
    for part in ['#got', '#pad']:
        box = await page.locator(part).bounding_box()
        assert box['y'] >= 0 and box['y'] + box['height'] <= 844, f'{part} 가 화면 밖에 있다. {box}'
    await draw(page, INK[:1])
    await address(page)
    # 다른 쪽으로 옮겨 가지 않게 붙들고, 이 화면에서 무엇을 거두는지 본다
    await page.evaluate("document.querySelector('#next').addEventListener('click', (e) => e.preventDefault())")
    await page.click('#next a')
    same([await page.locator(s).is_visible() for s in ['#replyNote', '#got']], [False, False], '다음 사람을 고른 뒤의 띠와 받은 글씨')
    # 풀 수 없는 글이 적혀 있어도 화면은 열리고, 읽은 것은 지운다
    await page.evaluate("sessionStorage.setItem('naembi-reply', '막내')")
    await fresh(page, BASE + 'to/mom/')
    await opened(page)
    same([await page.locator('#replyNote').is_visible(), await page.evaluate("sessionStorage.getItem('naembi-reply')")], [False, None], '풀 수 없는 답장')
    # 딸에게 답장하러 가다 만 글은 엄마에게 쓸 때 안 나온다
    await page.evaluate("sessionStorage.setItem('naembi-reply', JSON.stringify({ to: 'daughter', from: '아빠', strokes: [], text: '고마워' }))")
    await fresh(page, BASE + 'to/mom/')
    await opened(page)
    same([await page.locator('#replyNote').is_visible(), await page.input_value('#call')], [False, ''], '다른 사람에게 가던 답장')
    # 적어 둔 글이 깨져 있으면 버리고 처음부터 시작한다
    for broken in ['{"to":"mom","call":{}}', '{"to":"mom","lines":[]}', '{"to":"mom","strokes":[null]}', '7']:
        await page.evaluate("(v) => { sessionStorage.setItem('naembi-draft', v); localStorage.setItem('naembi-sent', '[{\"to\":\"dad\",\"day\":[\"2026-12-27\"]}]'); }", broken)
        await fresh(page, BASE + 'to/mom/')
        await opened(page)
        same([await page.inner_text('#name'), await page.locator('#tower .pot:visible').count()], ['엄마 추천서', 3], f'깨진 글 {broken}')


# ── 날짜와 나머지 ─────────────────────────────────────────────────────

@case('음력 생신을 해마다 바뀌는 양력 날짜로 옮긴다')
async def birthday(page, ctx):
    await page.goto(BASE + 'when/birthday/#mom')
    same(await page.input_value('#who'), 'mom', '누구의 생신')
    await page.select_option('#kind', 'lunar')
    await page.select_option('#month', '8')
    await page.select_option('#date', '15')
    # 음력 8월 15일은 추석이다. 2027년 9월 15일, 2028년 10월 3일, 2029년 9월 22일.
    rows = await page.locator('#answer .found, #answer .facts li').all_inner_texts()
    year = int(re.search(r'\d{4}', rows[0]).group())
    chuseok = {2027: '9월 15일', 2028: '10월 3일', 2029: '9월 22일', 2030: '9월 12일'}
    for k, row in enumerate(rows):
        assert chuseok[year + k] in row, f'{year + k}년 {row}'
    async with page.expect_download() as wait:
        await page.click('#answer .btn.main')
    got = await wait.value
    assert '엄마' in got.suggested_filename and got.suggested_filename.endswith('.ics'), got.suggested_filename
    text = pathlib.Path(await got.path()).read_text(encoding='utf-8').replace('\r\n ', '')
    assert text.count('BEGIN:VEVENT') == 5 and 'BEGIN:VALARM' in text, text[:200]
    assert 'SUMMARY:엄마' in text and 'GenRank.com' in text and '/to/mom/' in text, text[:600]
    assert (await page.locator('#answer .btn', has_text='쓰러 가기').get_attribute('href')).endswith('/to/mom/')


@case('아이폰에서는 서버에 있는 달력 파일을 주고, 이름이 안 적힌다고 알려 준다', phone=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1')
async def birthday_iphone(page, ctx):
    await page.goto(BASE + 'when/birthday/#dad')
    await page.select_option('#kind', 'lunar')
    await page.select_option('#month', '8')
    await page.select_option('#date', '15')
    href = await page.locator('#answer .btn.main').get_attribute('href')
    same(href.split('/')[-1], 'lunar-08-15.ics', '달력 파일')
    got = await ctx.request.get(urljoin(BASE, href))
    text = await got.text()
    assert got.ok and text.count('BEGIN:VEVENT') == 5 and 'BEGIN:VALARM' in text, text[:200]
    assert '아빠' not in text, '모두가 받는 파일에 누구의 생신인지 적혔다'
    note = await page.inner_text('#answer .note')
    assert '이라고만 적히고' in note and '접속 기록에 남습니다' in note, note


@case('자바스크립트를 꺼도 세 줄과 빌릴 말, 출처가 보인다', java_script_enabled=False)
async def no_script(page, ctx):
    await page.goto(BASE)
    for i in range(3):
        assert await page.locator('#tower .pot .say').nth(i).is_visible(), f'{i}번째 말이 안 보인다'
    await page.goto(BASE + 'to/mom/')
    want = int(re.search(r'\d+', await page.locator('.store h2', has_text='건넬 수 있는 말').inner_text()).group())
    # 말이 많은 분은 여섯 줄만 펴고 나머지는 접어 둔다. 접힌 줄도 HTML 에는 다 있다.
    rows = page.locator('.store h2:has-text("건넬 수 있는 말") ~ .words li, .store h2:has-text("건넬 수 있는 말") ~ details li')
    same(await rows.count(), want, '빌릴 수 있는 말')
    same(await rows.locator('a[href*="genrank.com/ko-kr/q/"]').count(), want, '원문 링크')


@case('움직임을 줄여 달라고 한 기기에서는 기다리지 않는다', reduced_motion='reduce')
async def still(page, ctx):
    await page.goto(BASE)
    await page.wait_for_function("() => document.querySelector('#tower').classList.contains('open') && !document.querySelector('#tower .pot.wait')", timeout=1500)
    await draw(page, INK)
    url = await address(page)
    await fresh(page, url)
    await page.wait_for_function(LETTER)
    assert not await page.locator('#replayBox').is_visible(), '다시 보기 단추가 필요 없는데 보인다'


@case('바깥 서버를 한 번도 부르지 않는다')
async def own_server(page, ctx):
    asked = []
    page.on('request', lambda r: asked.append(r.url))
    await page.goto(BASE)
    await opened(page)
    await page.evaluate('scrollTo(0, document.body.scrollHeight)')
    await page.wait_for_timeout(600)
    away = [u for u in asked if not u.startswith((BASE, 'data:', 'blob:'))]
    same(away, [], '바깥으로 나간 요청')


@case('화면을 움직이지 않아도 아래쪽 그림까지 다 온다', phone=True)
async def pictures(page, ctx):
    for path in ['', 'to/mom/', 'room/', 'thing/']:
        await page.goto(BASE + path)
        # 바쁜 컴퓨터에서도 되게 다 올 때까지 기다린다. 화면은 한 번도 움직이지 않는다.
        late = "() => [...document.images].filter((i) => !i.complete || !i.naturalWidth).length"
        for _ in range(50):
            if not await page.evaluate(late):
                break
            await page.wait_for_timeout(200)
        same(await page.evaluate(late), 0, f'/{path} 에서 아직 안 온 그림')


@case('폭 195 부터 1920 까지 옆으로 넘치지 않는다')
async def widths(page, ctx):
    for path in ['', 'who/', 'who/zB0w/', 'to/grandpa/', 'thing/', 'thing/iron-pot/', 'room/', 'room/bar/', 'when/', 'when/new-year/', 'when/birthday/', 'found/', 'how/', 'r/dad/', '404.html']:
        await page.goto(BASE + path)
        # html 의 overflow-x:clip 이 넘침을 감춘다. 잴 때만 푼다.
        await page.evaluate("document.documentElement.style.overflowX = 'visible'")
        for wide in [195, 320, 360, 390, 430, 600, 768, 999, 1000, 1280, 1920]:
            await page.set_viewport_size({'width': wide, 'height': 800})
            over = await page.evaluate('document.documentElement.scrollWidth - innerWidth')
            # 뚜껑이 기울면서 반 픽셀쯤 나가는 것은 눈에 안 보인다.
            assert over <= 1, f'/{path} 폭 {wide} 에서 {over}px 넘친다'


# 뚜껑은 반달 모양이라 글자가 네모 안에 있어도 귀퉁이가 잘릴 수 있다. 줄마다 윗귀퉁이가 반달 안에 있는지 잰다.
CLIPPED = '''() => {
  const lid = document.querySelector('#lid'), dome = lid.querySelector('.dome'), text = document.createRange();
  lid.style.cssText = 'transform:none;animation:none;transition:none';
  text.selectNodeContents(document.querySelector('#name'));
  const d = dome.getBoundingClientRect(), mid = d.left + d.width / 2;
  return Math.max(...[...text.getClientRects()].map((r) => {
    const room = (d.width / 2) * Math.sqrt(Math.max(0, 1 - ((d.bottom - r.top - 4) / d.height) ** 2));
    return Math.max(mid - r.left, r.right - mid) - room;
  }));
}'''


@case('글자를 크게 해 둔 폰에서도 뚜껑 이름이 안 잘리고 쓰는 칸의 안내가 칸 안에 있다', phone=True)
async def big_text(page, ctx):
    grown = 100

    async def bigger(route):
        res = await route.fetch()
        await route.fulfill(response=res, body=await res.text() + f'html{{-webkit-text-size-adjust:{grown}%!important;text-size-adjust:{grown}%!important}}')
    await ctx.route('**/site.css*', bigger)
    for grown in [100, 130, 150, 200]:
        for wide in [320, 360, 390]:
            await page.set_viewport_size({'width': wide, 'height': 720})
            for path in ['', 'to/grandpa/', 'to/boss/']:
                await fresh(page, BASE + path)
                for name in ['', '우리 큰아버지', '세상에서제일바쁜우리큰언니께']:
                    await page.fill('#call', name)
                    over = await page.evaluate(CLIPPED)
                    assert over <= 1, f'글자 {grown}%, 폭 {wide}, /{path} 「{await page.inner_text("#name")}」 이 뚜껑 밖으로 {over:.0f}px'
                out = await page.evaluate("() => { const p = document.querySelector('#pad').getBoundingClientRect(); return Math.max(...[...document.querySelectorAll('#hint > *')].map((e) => { const r = e.getBoundingClientRect(); return Math.max(p.top - r.top, r.bottom - p.bottom, p.left - r.left, r.right - p.right); })); }")
                assert out <= 0, f'글자 {grown}%, 폭 {wide}, /{path} 안내가 쓰는 칸 밖으로 {out:.0f}px'
        sample = urljoin(BASE, await page.get_attribute('.start a.nb', 'href'))
        # 날짜 제목은 화면 밖으로 안 나가고, 「건넬 사람」은 첫 이름을 안 덮는다
        for wide in [320, 360, 390]:
            await page.set_viewport_size({'width': wide, 'height': 720})
            for path in ['when/new-year/', 'when/first-workday/', 'when/parents-day/']:
                await page.goto(BASE + path)
                out = await page.evaluate("() => Math.max(...[...document.querySelectorAll('h1, h1 *')].flatMap((e) => [...e.getClientRects()].map((r) => r.right))) - innerWidth")
                assert out <= 0, f'글자 {grown}%, 폭 {wide}, /{path} 제목이 {out:.0f}px 잘린다'
            await page.goto(BASE + 'thing/iron-pot/')
            gap = await page.evaluate("() => Math.min(...[...document.querySelectorAll('.plainly .who')].map((w) => { const r = document.createRange(); r.selectNodeContents(w.querySelector('span')); return w.querySelector('a').getBoundingClientRect().left - r.getBoundingClientRect().right; }))")
            assert gap >= 4, f'글자 {grown}%, 폭 {wide} 이름표와 첫 이름 사이가 {gap:.0f}px'
        await fresh(page, sample)
        await page.wait_for_function(LETTER)
        over = await page.evaluate(CLIPPED)
        assert over <= 1, f'글자 {grown}%, 받는 화면의 뚜껑 이름이 {over:.0f}px 잘린다'


@case('폰에서 내려가며 읽는 동안 냄비를 덮는 것이 없고, 첫 화면의 단추가 마지막 줄로 데려간다', phone=True)
async def uncovered(page, ctx):
    # 화면에 붙어 있거나 떠 있는 것이 냄비 위에 얹히면 그 이름을 돌려준다
    over = '''() => [...new Set([...document.querySelectorAll('#tower .pot :is(.say, .q, .acts > *)')].flatMap((e) => {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (y < 0 || y >= innerHeight) return [];
      const top = document.elementFromPoint(x, y);
      return top.closest('.pot') ? [] : [top.className || top.id || top.tagName];
    }))]'''
    for wide, high in [(320, 640), (360, 780), (390, 664), (390, 844)]:
        await page.set_viewport_size({'width': wide, 'height': high})
        await page.goto(BASE)
        await opened(page)
        first = await page.locator('#tower .pot.first .src .q').bounding_box()
        assert first['y'] + first['height'] <= high, f'폭 {wide} 높이 {high} 첫 화면에 첫 줄의 출처가 안 보인다'
        link = await page.locator('#tower .pot.first .acts a').bounding_box()
        assert link['y'] + link['height'] <= high, f"폭 {wide} 높이 {high} 첫 화면에 원문 링크가 {link['y'] + link['height'] - high:.0f}px 넘친다"
        end = await page.evaluate("document.querySelector('#last').getBoundingClientRect().top")
        for down in range(0, int(end), 60):
            await page.evaluate("(y) => scrollTo({ top: y, behavior: 'instant' })", down)
            await page.wait_for_timeout(40)
            same(await page.evaluate(over), [], f'폭 {wide} 높이 {high} 에서 {down}px 내렸을 때 냄비를 덮은 것')
        await page.evaluate("scrollTo({ top: 0, behavior: 'instant' })")
        await page.click('.start .go')
        await page.wait_for_function("() => { const r = document.querySelector('#pad').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }")


@case('낮은 노트북 화면에서도 마지막 줄 단추까지 첫 화면에 든다')
async def laptop(page, ctx):
    for wide, high in [(1440, 900), (1366, 768), (1366, 650), (1280, 720)]:
        await page.set_viewport_size({'width': wide, 'height': high})
        for path in ['', 'to/grandpa/', 'to/me/']:
            await page.goto(BASE + path)
            low = await page.evaluate("document.querySelector('.start .go').getBoundingClientRect().bottom")
            assert low < high, f'/{path} {wide}x{high} 에서 단추가 {low:.0f}px 에 있다'


@case('추천서가 안 열릴 때 까닭이 첫 화면에 보인다', noisy=True)
async def told(page, ctx):
    top = "() => [...document.querySelectorAll('h1')].find((e) => e.offsetParent).getBoundingClientRect().top"
    for wide, high in [(1440, 900), (1024, 768), (390, 844)]:
        await page.set_viewport_size({'width': wide, 'height': high})
        for path in ['r/dad/', 'r/dad/#Hxxxx']:
            await fresh(page, BASE + path)
            await page.wait_for_function("() => document.querySelector('#opening').hidden")
            assert await page.evaluate(top) < high * 0.45, f'/{path} {wide}x{high} 에서 까닭이 아래에 있다'


# 가로 한 줄에서 (x, y) 둘레에 칠해진 폭. 글씨 칸의 단위로 잰다.
THICK = """([id, x, y]) => {
  const c = document.querySelector(id), k = c.width / 480;
  const row = c.getContext('2d').getImageData((x - 14) * k, y * k, 28 * k, 1).data;
  return row.filter((v, i) => i % 4 === 3 && v > 128).length / k;
}"""


@case('작게 쓴 글씨는 붓도 가늘고, 크게 쓰는 만큼 굵어지고, 받는 화면도 같은 굵기다', phone=True)
async def small_brush(page, ctx):
    await page.goto(BASE)
    await draw(page, [[[60, 40], [60, 60], [60, 80]]])
    thin = await page.evaluate(THICK, ['#ink', 60, 55])
    assert 4 < thin < 6.5, f'작은 글씨의 붓이 {thin:.1f}이다'
    # 길게 긋는 동안, 손을 떼기 전에도 앞에 쓴 획이 따라 굵어진다.
    box = await page.locator('#ink').bounding_box()
    k = box['width'] / 480
    await page.mouse.move(box['x'] + 200 * k, box['y'] + 30 * k)
    await page.mouse.down()
    await page.mouse.move(box['x'] + 200 * k, box['y'] + 150 * k, steps=12)
    held = await page.evaluate(THICK, ['#ink', 60, 55])
    await page.mouse.up()
    wide = await page.evaluate(THICK, ['#ink', 60, 55])
    assert held > 8 and abs(wide - held) < 0.7, f'긋는 동안 {held:.1f}, 뗀 뒤 {wide:.1f}'
    await page.click('#undo')
    assert abs(await page.evaluate(THICK, ['#ink', 60, 55]) - thin) < 0.7, '큰 획을 지우면 도로 가늘어진다'
    await fresh(page, await address(page))
    await opened(page)
    got = await page.evaluate(THICK, ['#play', 60, 55])
    assert abs(got - thin) < 0.7, f'쓴 화면은 {thin:.1f}, 받은 화면은 {got:.1f}'


PAUSED = "() => { const p = document.querySelector('#pause'); return !p.hidden && !p.classList.contains('off'); }"


@case('쓰다가 멈춘 자리에서 받는 글씨도 멈추고, 쓰는 화면이 먼저 알린다', phone=True)
async def pause(page, ctx):
    await page.goto(BASE)
    note = page.locator('#pauseNote')
    await draw(page, INK[:2])
    await page.wait_for_timeout(500)
    await draw(page, INK[2:4])
    assert not await note.is_visible(), '글자 사이의 짧은 쉼을 멈춘 자리로 셌다'
    await page.wait_for_timeout(2700)
    await draw(page, INK[4:8])
    assert await note.is_visible(), '멈춘 자리를 담고도 알리지 않는다'
    await page.fill('#from', '막내')
    await fresh(page, await address(page))
    await opened(page)
    full = await page.evaluate(DOTS)
    assert not await page.evaluate(PAUSED), '멈추기도 전에 멈췄다고 한다'
    await page.evaluate("document.querySelector('#playpad').scrollIntoView({ block: 'center' })")
    await page.wait_for_function(PAUSED)
    same(await page.inner_text('#pause'), '막내가 여기서 잠깐 멈췄습니다.', '멈춘 순간의 말')
    half = await page.evaluate(DOTS)
    assert 0 < half < full * .8, f'다 쓴 뒤에 말이 나왔다. {full} 가운데 {half}'
    await page.wait_for_timeout(300)
    same(await page.evaluate(DOTS), half, '멈춘 동안의 글씨')
    await page.wait_for_function("() => !document.querySelector('#replayBox').classList.contains('off')")
    assert await page.evaluate(PAUSED), '다 쓴 뒤에도 말이 남아 있어야 한다'


@case('멈춘 자리는 지우면 빠지고, 화면을 떠났다 온 시간은 멈춘 것으로 안 친다')
async def unpause(page, ctx):
    await page.goto(BASE)
    note = page.locator('#pauseNote')
    for button in ['#undo', '#again']:
        await draw(page, INK[:1])
        await page.wait_for_timeout(2700)
        await draw(page, INK[1:2])
        assert await note.is_visible(), '멈춘 자리를 못 셌다'
        await page.reload()
        assert await note.is_visible(), '새로 고치면 알림이 사라진다'
        await page.click(button)
        assert not await note.is_visible(), f'{button} 뒤에도 알림이 남았다'
        await page.wait_for_timeout(2700)
        await draw(page, INK[1:2])
        assert not await note.is_visible(), '지우고 다시 쓴 획을 멈춘 자리로 셌다'
        await page.click('#again')
    await draw(page, INK[:1])
    await page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    await page.wait_for_timeout(2700)
    await draw(page, INK[1:2])
    assert not await note.is_visible(), '화면을 떠났다 온 시간을 멈춘 것으로 셌다'


@case('움직임을 줄인 기기의 보기 추천서는 멈췄다는 말을 처음부터 적어 둔다', reduced_motion='reduce')
async def pause_still(page, ctx):
    await page.goto(BASE)
    await fresh(page, urljoin(BASE, await page.locator('.start a', has_text='완성본 보기').get_attribute('href')))
    await page.wait_for_function(LETTER)
    same(await page.inner_text('#pause'), '막내가 쓰다가 잠깐 멈췄습니다.', '멈췄다는 말')
    await written(page, '고마워요')
    await fresh(page, await page.evaluate('window.copied'))
    await page.wait_for_function(LETTER)
    assert not await page.locator('#pause').is_visible(), '키보드로 쓴 줄에 멈췄다고 한다'


@case('세어 본 결과의 빈 그릇을 누르면 그 사람 추천서가 열리고, 보내고 오면 그 그릇에만 밥이 담겨 있다', phone=True)
async def bowls(page, ctx):
    filled = "() => [...document.querySelectorAll('.bowls a')].filter((a) => a.querySelector('.rice').getBoundingClientRect().width).map((a) => a.dataset.to)"
    await page.goto(BASE + 'found/')
    same(await page.evaluate(filled), [], '아무에게도 안 보냈는데 밥이 담긴 그릇')
    small = await page.evaluate("Math.min(...[...document.querySelectorAll('.bowls a')].map((a) => { const b = a.getBoundingClientRect(); return Math.min(b.width, b.height); }))")
    assert small >= 44, f'누르는 자리가 {small:.0f}px 밖에 안 된다'
    await page.click('.bowls a[data-to="mom"]')
    await opened(page)
    assert '엄마' in await page.inner_text('#name'), '엄마 추천서가 열려야 한다'
    await draw(page, INK)
    await address(page)
    await page.goto(BASE + 'found/')
    same(await page.evaluate(filled), ['mom'], '보낸 뒤 밥이 담긴 그릇')


@case('세어 본 결과의 접은 글은 처음에 닫혀 있고, 누르면 열린다', phone=True)
async def folds(page, ctx):
    await page.goto(BASE + 'found/')
    same(await page.locator('.fold[open]').count(), 0, '처음부터 열린 글')
    for fold in await page.locator('.fold').all():
        name = await fold.locator('summary').inner_text()
        # 접은 줄의 글이 낱말마다 벌어지지 않고 이어져 있다
        assert '\n' not in name, name
        await fold.locator('summary').click()
        assert await fold.locator('summary + *').is_visible(), f'「{name}」 이 안 열린다'


async def run_one(browser, gate, name, options, run):
    options = dict(options)
    noisy = options.pop('noisy', False)
    cached = options.pop('cached', False)
    kind = PHONE if options.pop('phone', False) else PC
    async with gate:
        ctx = await browser.new_context(locale='ko-KR', accept_downloads=True, **kind, **options)
        ctx.set_default_timeout(12_000)
        if options.get('java_script_enabled', True):
            await ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
            await ctx.add_init_script(COPIED)
        errors = []
        ctx.on('weberror', lambda e: errors.append(str(e.error)))
        ctx.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        # 시험은 GenRank API 를 부르지 않는다. 따로 정하지 않으면 「그대로 있다」는 답을 준다.
        # 길목을 지키면 브라우저가 받아 둔 그림을 안 쓴다. 그림을 보는 시험(cached)은 화면 안에서 끊는다.
        if cached:
            await ctx.add_init_script("{ const real = fetch; window.fetch = (u, o) => (String(u).includes('/api/still/') ? Promise.reject(new TypeError('끊김')) : real(u, o)); }")
        else:
            await ctx.route('**/api/still/*', marked('same'))
        page = await ctx.new_page()
        began = time.perf_counter()
        try:
            await run(page, ctx)
            assert noisy or not errors, f'콘솔 오류 {errors[:3]}'
            result = ''
        except Exception as e:  # 시험 하나가 틀려도 나머지는 계속 돈다
            result = str(e).split('\nCall log')[0].strip() or type(e).__name__
        await ctx.close()
        print(f"{'실패' if result else '통과'}  {name}  {time.perf_counter() - began:.1f}초{'  ← ' + result if result else ''}", flush=True)
        return not result


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        gate = asyncio.Semaphore(4)
        done = await asyncio.gather(*(run_one(browser, gate, *c) for c in CASES if ONLY in c[0]))
        await browser.close()
    print(f'{sum(done)}/{len(done)} 통과')
    sys.exit(0 if all(done) else 1)


if __name__ == '__main__':
    asyncio.run(main())
