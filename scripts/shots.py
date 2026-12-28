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
from browser import INK, address, draw, opened  # noqa: E402  시험과 같은 손놀림을 쓴다

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:4173/')
PHONE = dict(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, device_scale_factor=2)


def keep(picture, name):
    picture = picture.convert('RGB').quantize(colors=160, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = ROOT / 'docs' / f'{name}.png'
    out.parent.mkdir(exist_ok=True)
    picture.save(out, 'PNG', optimize=True)
    print(f'{name}.png  {out.stat().st_size / 1024:.0f}KB')


async def shoot(page, name):
    keep(Image.open(io.BytesIO(await page.screenshot())), name)


async def middle(page, selector):
    await page.evaluate("(s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' })", selector)
    await page.wait_for_timeout(1600)


async def letter(browser):
    """쓰고, 보내고, 받는다."""
    ctx = await browser.new_context(**PHONE, permissions=['clipboard-read', 'clipboard-write'])
    page = await ctx.new_page()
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
    await middle(page, '#send')
    await shoot(page, 'send')
    url = await address(page)
    read = await ctx.new_page()
    await read.goto(url)
    await opened(read)
    await read.wait_for_timeout(1800)
    await shoot(read, 'read')
    return url


async def trouble(browser, url):
    """느릴 때, 잘렸을 때, 끊겼을 때, 비었을 때."""
    async def case(name, go, route=None, look=None):
        ctx = await browser.new_context(**PHONE)
        page = await ctx.new_page()
        if route:
            await page.route('**/data/site.json*', route)
        await page.goto(go)
        await page.wait_for_timeout(1500)
        if look:
            await look(page)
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
        case('slow', url, slow),
        case('broken', url[: len(url) * 2 // 3]),
        case('offline', url, lambda route: route.abort()),
        case('blank', BASE, look=blank),
    )


async def pages(browser):
    async def phone(name, path, look=None):
        page = await browser.new_page(**PHONE)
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

    async def fresh(page):
        await opened(page)
        await page.evaluate("() => [...document.querySelectorAll('.store h2')].find((h) => h.textContent.includes('새로 들은 말')).scrollIntoView({ behavior: 'instant' })")

    # 폭 네 가지에서 같은 첫 화면
    async def wide(width, height):
        page = await browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=1.25)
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
        phone('birthday', 'when/birthday/', birthday), phone('found', 'found/'), phone('weekly', 'found/', weekly), phone('thing', 'thing/iron-pot/'), phone('room', 'room/'),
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
        await asyncio.gather(trouble(browser, url), pages(browser))
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
