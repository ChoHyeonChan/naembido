"""README 에 넣는 그림(docs/*.png)을 다시 찍고, 폭마다 잰 표를 찍어 준다.

    npm run dev                       (다른 창에서)
    python scripts/shots.py [주소]
    python scripts/shots.py --sizes   (표만)

    pip install playwright pillow && playwright install chromium
"""
import asyncio
import io
import pathlib
import sys

from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'test'))
from browser import INK, NOW, address, draw, marked, opened  # noqa: E402  시험과 같은 손놀림을 쓴다

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:4173/')
PHONE = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, device_scale_factor=2)


def keep(picture, name):
    # 법랑의 완만한 그늘은 색을 그냥 줄이면 계단이 된다. 고른 256색을 흩뿌려 입힌다.
    picture = picture.convert('RGB')
    colors = picture.quantize(colors=256, method=Image.Quantize.MAXCOVERAGE, kmeans=3)
    picture = picture.quantize(palette=colors, dither=Image.Dither.FLOYDSTEINBERG)
    out = ROOT / 'docs' / f'{name}.png'
    out.parent.mkdir(exist_ok=True)
    picture.save(out, 'PNG', optimize=True)
    print(f'{name}.png  {out.stat().st_size / 1024:.0f}KB')


async def shoot(page, name):
    keep(Image.open(io.BytesIO(await page.screenshot())), name)


async def middle(page, selector):
    await page.evaluate("(s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' })", selector)
    await page.wait_for_timeout(1600)


async def quiet(page, **answer):
    """GenRank.com 에 묻는 자리는 정해 둔 답으로 채운다. 그림을 찍느라 하루 한도를 쓰지 않는다."""
    await page.route('**/api/still/*', marked('same', **answer))


async def letter(browser):
    """쓰고, 보내고, 받는다."""
    ctx = await browser.new_context(**PHONE, permissions=['clipboard-read', 'clipboard-write'])
    page = await ctx.new_page()
    # 받아 둔 12월 27일 주의 답과 대조했을 때 모두 그대로였다(data/seen.json).
    await quiet(page, at='2026-12-28')
    await page.goto(BASE)
    await opened(page)
    await page.wait_for_timeout(2600)
    await shoot(page, 'write')
    await draw(page, INK)
    await middle(page, '#pad')
    await shoot(page, 'ink')
    await page.fill('#when', '2011년 여름, 이사하던 날')
    await page.fill('#from', '막내')
    await page.evaluate("() => document.activeElement.blur()")
    # 물어볼 쪽지부터 보내기 단추까지 한 화면에
    await page.evaluate("() => scrollTo({ top: document.querySelector('#askBox').getBoundingClientRect().top + scrollY - 20, behavior: 'instant' })")
    await page.wait_for_timeout(1600)
    await shoot(page, 'send')
    url = await address(page)
    read = await ctx.new_page()
    await read.goto(url)
    await opened(read)
    await read.wait_for_timeout(1800)
    await shoot(read, 'read')
    return url


async def turns(browser):
    """「다른 말」을 두 번 눌러 이번 주에 새로 들은 말이 담긴 냄비, 그리고 휴대폰에서 보내고 난 뒤."""
    ctx = await browser.new_context(**PHONE)
    await ctx.add_init_script('navigator.share = async () => {}')
    page = await ctx.new_page()
    await quiet(page, at='2026-12-28')
    await page.goto(BASE)
    await opened(page)
    # 무작위로 고르는 자리를 정해 두고 같은 말이 나오게 한다
    await page.evaluate("() => { Math.random = () => .5; }")
    for _ in range(2):
        await page.locator('#tower .pot [data-swap]').first.click()
        await page.wait_for_timeout(1200)
    await page.evaluate("() => scrollTo({ top: document.querySelector('#lid').getBoundingClientRect().top + scrollY - 40, behavior: 'instant' })")
    # 새로 받은 물건 그림이 냄비 위로 다 올라온 뒤에 찍는다
    await page.wait_for_function("() => document.querySelector('#tower .pot .item img').naturalWidth > 0")
    await page.wait_for_timeout(1600)
    await shoot(page, 'swap')
    await draw(page, INK)
    await page.click('#send')
    await page.wait_for_function("() => !document.querySelector('#sent').hidden")
    await page.evaluate("() => scrollTo({ top: document.querySelector('#send').getBoundingClientRect().top + scrollY - 24, behavior: 'instant' })")
    await page.wait_for_timeout(600)
    await shoot(page, 'sent')
    await ctx.close()


async def trouble(browser, url):
    """느릴 때, 잘렸을 때, 끊겼을 때, 비었을 때."""
    async def case(name, go, said, route=None, look=None):
        ctx = await browser.new_context(**PHONE)
        page = await ctx.new_page()
        if route:
            await page.route('**/data/site.json*', route)
        await page.goto(go)
        if look:
            await look(page)
        # 컴퓨터가 바쁘면 늦게 뜬다. 찍을 말이 화면에 나온 것을 보고 찍는다.
        await page.wait_for_function('(t) => document.body.innerText.includes(t)', arg=said)
        await page.wait_for_timeout(1000)
        await shoot(page, name)
        await ctx.close()

    async def slow(route):
        await asyncio.sleep(6)
        await route.abort()

    async def blank(page):
        await opened(page)
        await page.evaluate("() => document.querySelector('#send').click()")
        await page.wait_for_timeout(1000)

    await asyncio.gather(
        case('slow', url, '여는 중', slow),
        case('broken', url[: len(url) * 2 // 3], '잘려서'),
        case('offline', url, '인터넷', lambda route: route.abort()),
        case('blank', BASE, '비어 있습니다', look=blank),
    )


async def asked(browser):
    """세 줄이 지금도 GenRank.com 에 있는지 물었을 때. 늦을 때, 답이 없을 때, 비어 있을 때, 새 답에서 사라졌을 때."""
    async def case(name, answer, said):
        ctx = await browser.new_context(**{**PHONE, 'viewport': {'width': 390, 'height': 560}})
        page = await ctx.new_page()
        await page.route('**/api/still/*', answer)
        await page.goto(BASE)
        await opened(page)
        await page.wait_for_function(NOW, arg=said)
        await middle(page, '#now')
        await shoot(page, name)
        await ctx.close()

    async def late(route):
        await asyncio.sleep(9)
        await route.abort()

    await asyncio.gather(
        case('now-slow', late, '늦습니다'),
        case('now-down', lambda route: route.fulfill(status=502, json={'error': 'down'}), '답하지 않아'),
        case('now-empty', marked('silent'), '아직 없어서'),
        case('now-gone', marked('gone'), '그새 말을 바꿨습니다'),
    )


async def guess(browser):
    """말만 먼저 보는 화면과, 이름을 눌러 뚜껑이 열린 화면. GenRank.com 에 묻지 않고 월요일에 센 수를 그대로 쓴다."""
    page = await browser.new_page(**PHONE)
    await page.route('**/api/still/*', lambda route: route.abort())
    await page.goto(BASE + 'who/')
    await page.wait_for_timeout(900)
    await shoot(page, 'guess')
    await page.click('.names a:has-text("엄마")')
    await opened(page)
    await page.wait_for_timeout(2200)
    await shoot(page, 'guess-open')


async def pages(browser):
    async def phone(name, path, look=None):
        page = await browser.new_page(**PHONE)
        await quiet(page)
        await page.goto(BASE + path)
        if look:
            await look(page)
        await page.wait_for_timeout(1200)
        await shoot(page, name)

    async def birthday(page):
        await page.select_option('#month', '8')
        await page.select_option('#date', '15')

    async def words(page):
        await opened(page)
        await page.evaluate("() => [...document.querySelectorAll('.store h2')].find((h) => h.textContent.includes('건넬 수 있는 말')).scrollIntoView({ behavior: 'instant' })")

    async def weekly(page):
        await page.evaluate("() => [...document.querySelectorAll('h2')].find((h) => h.textContent.includes('같은 질문인데')).scrollIntoView({ behavior: 'instant' })")

    async def stay(page):
        await page.evaluate("() => [...document.querySelectorAll('h2')].find((h) => h.textContent.includes('한 주를 거의')).scrollIntoView({ behavior: 'instant' })")

    async def fresh(page):
        await opened(page)
        await page.evaluate("() => [...document.querySelectorAll('.store h2')].find((h) => h.textContent.includes('새로 들은 말')).scrollIntoView({ behavior: 'instant' })")

    # 폭 네 가지에서 같은 첫 화면
    async def wide(width, height):
        page = await browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=1.25)
        await quiet(page)
        await page.goto(BASE)
        await opened(page)
        await page.wait_for_timeout(2600)
        return Image.open(io.BytesIO(await page.screenshot()))

    async def widths():
        shots = await asyncio.gather(wide(320, 800), wide(390, 800), wide(768, 800), wide(1440, 800))
        gap = 24
        sheet = Image.new('RGB', (sum(s.width for s in shots) + gap * 3, shots[0].height), 'white')
        x = 0
        for s in shots:
            sheet.paste(s, (x, 0))
            x += s.width + gap
        keep(sheet.resize((1800, round(sheet.height * 1800 / sheet.width)), Image.Resampling.LANCZOS), 'widths')

    await asyncio.gather(
        phone('birthday', 'when/birthday/', birthday), phone('found', 'found/'), phone('stay', 'found/', stay), phone('weekly', 'found/', weekly), phone('thing', 'thing/iron-pot/'), phone('room', 'room/'),
        phone('words', 'to/mom/', words), phone('fresh', '', fresh), widths(),
    )


SIZES = '''() => {
  const at = (s) => document.querySelector(s), px = (s) => Math.round(parseFloat(getComputedStyle(at(s)).fontSize) * 10) / 10;
  document.documentElement.style.overflowX = 'visible';
  const over = Math.max(0, document.documentElement.scrollWidth - innerWidth);
  document.documentElement.style.overflowX = '';
  // 링크는 누르기 쉽게 위아래로 여백을 두었다. 글자가 끝나는 자리를 잰다.
  const link = document.createRange();
  link.selectNodeContents(at('.first .acts a span') ?? at('.first .acts a'));
  const press = [...document.querySelectorAll('a, button, input, canvas')].filter((e) => e.offsetParent && !e.matches('.skip, .many') && getComputedStyle(e).display !== 'inline').map((e) => e.getBoundingClientRect());
  return [px('.punch'), px('.lead'), px('.first .say'), px('.first .src .q'), Math.round(at('.setup').getBoundingClientRect().left),
    Math.floor(Math.min(...press.map((r) => r.height))), Math.round(at('.first .src .q').getBoundingClientRect().bottom), Math.round(link.getBoundingClientRect().bottom), over];
}'''


async def sizes(browser):
    """폭마다 첫 화면을 재서 README 에 붙일 표를 찍는다."""
    print('| 화면 | 큰 물음 | 설명 글 | 첫 냄비의 말 | 출처 글 | 왼쪽 여백 | 가장 낮은 단추 | 첫 말의 AI와 측정 주 | 첫 말의 원문 링크 | 옆으로 넘침 |\n|---|---|---|---|---|---|---|---|---|---|')
    for width, height in [(320, 640), (360, 780), (375, 667), (390, 664), (390, 844), (430, 932), (768, 1024), (1440, 900)]:
        phone = width < 600
        ctx = await browser.new_context(viewport={'width': width, 'height': height}, is_mobile=phone, has_touch=phone)
        page = await ctx.new_page()
        await page.goto(BASE)
        await opened(page)
        await page.wait_for_timeout(1200)
        punch, lead, say, src, left, low, end, link, over = await page.evaluate(SIZES)
        seen = lambda y: f'{y}px, 첫 화면 {"안" if y <= height else "밖"}'
        print(f'| {width}×{height} | {punch}px | {lead}px | {say}px | {src}px | {left}px | {low}px | {seen(end)} | {seen(link)} | {over}px |')
        await ctx.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        await sizes(browser)
        if '--sizes' in sys.argv:
            return await browser.close()
        url = await letter(browser)
        await asyncio.gather(turns(browser), trouble(browser, url), asked(browser), guess(browser), pages(browser))
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
