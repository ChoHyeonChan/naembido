# 글꼴 셋을 웹에서 쓸 만큼만 잘라 public/fonts/ 에 woff2 로 둔다. 화면 글이 크게 바뀔 때만 다시 돌린다.
# Hahmlet 은 Naembi Serif(제목), Gowun Batang 은 Naembi Lent(빌린 말과 사람이 쓴 말), IBM Plex Sans KR 은 Naembi Sans(나머지 글)가 된다.
#   node scripts/build.mjs && python scripts/fonts.py <ttf 폴더>      (셋 다 https://github.com/google/fonts 의 ofl/ 에 있다)
# 조각 셋 : first(첫 화면에서 그 글꼴로 적는 글자), site(나머지 쪽), rest(손님이 칠 수 있는 나머지 한글. 그 글자를 칠 때만 받는다)
import hashlib
import io
import json
import pathlib
import re
import sys
from concurrent.futures import ProcessPoolExecutor

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = pathlib.Path(sys.argv[1])
OUT = ROOT / 'public' / 'fonts'
CUTS = [('Naembi Serif', 600, 'Hahmlet[wght].ttf'), ('Naembi Lent', 700, 'GowunBatang-Bold.ttf'), ('Naembi Sans', 400, 'IBMPlexSansKR-Regular.ttf'), ('Naembi Sans', 600, 'IBMPlexSansKR-SemiBold.ttf')]
# 첫 화면에서 그 글꼴로 적는 자리. 없으면 첫 화면의 글자를 다 넣는다.
SPOTS = {'Naembi Serif': r'<h1.*?</h1>', 'Naembi Lent': r'<p class="say.*?</p>|<div class="dome">.*?</div>|<p class="ask"><strong.*?</strong>'}

pages = sorted((ROOT / 'dist').rglob('*.html'))
text = {p.relative_to(ROOT / 'dist').as_posix(): re.sub(r'<(script|style)[^>]*>.*?</\1>', '', p.read_text(encoding='utf-8'), flags=re.S) for p in pages}
basic = {chr(c) for c in range(0x20, 0x7F)} | set('·「」…×')


def top(html):
    return html.split('<section class="store">')[0]


tops = [top(html) for name, html in text.items() if name == 'index.html' or name.startswith(('to/', 'r/'))]


def first_of(family):
    spot = SPOTS.get(family)
    return {c for html in tops for part in (re.findall(spot, html, re.S) if spot else [html]) for c in re.sub(r'<[^>]*>' if spot else r'$^', '', part) if ord(c) >= 0x20} | basic


code = ''.join(f.read_text(encoding='utf-8') for d in ('app', 'lib') for f in sorted((ROOT / 'src' / d).glob('*.js')))
site = set(''.join(text.values())) | set((ROOT / 'dist/data/site.json').read_text(encoding='utf-8')) | set(''.join(re.findall(r"'[^'\n]*'|`[^`]*`", code)))
ksx = {bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)}
jamo = {chr(c) for c in range(0x3131, 0x3164)}
site = {c for c in site if ord(c) >= 0x20}


def slices(family):
    first = first_of(family)
    return {'first': first, 'site': site - first, 'rest': (ksx | jamo | set('♡♥')) - site - first}


def ranges(codes):
    codes = sorted(codes)
    out, a = [], None
    for i, c in enumerate(codes):
        if a is None:
            a = c
        if i + 1 == len(codes) or codes[i + 1] != c + 1:
            out.append(f'U+{a:X}' if a == c else f'U+{a:X}-{c:X}')
            a = None
    return ','.join(out)


def tidy(font):
    """「 」는 한 칸 폭에 반쪽만 그려져 있다. 빈 반쪽을 덜어 낸다. 위아래 여백은 한글이 줄 가운데에 오게 맞춘다."""
    cmap, glyf, hmtx = font.getBestCmap(), font.get('glyf'), font['hmtx']
    for code, left, right in ((0x300C, 100, 24), (0x300D, 24, 100)):
        if code in cmap:
            shape = glyf[cmap[code]]
            shape.coordinates.translate((left - shape.xMin, 0))
            shape.recalcBounds(glyf)
            hmtx[cmap[code]] = (shape.xMax + right, left)
    for table, up, down in (('hhea', 'ascent', 'descent'), ('OS/2', 'sTypoAscender', 'sTypoDescender')):
        setattr(font[table], up, 1130)
        setattr(font[table], down, -370)
    font['hhea'].lineGap = font['OS/2'].sTypoLineGap = 0


def cut(job):
    family, weight, source, part, codes = job
    font = TTFont(FONTS / source)
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': weight})
    tidy(font)
    have = set(font.getBestCmap())
    opt = subset.Options()
    opt.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'mark', 'mkmk', 'locl']
    opt.name_IDs = [0, 1, 2, 4, 6, 13, 14]
    opt.hinting = False
    cutter = subset.Subsetter(opt)
    cutter.populate(unicodes=codes)
    cutter.subset(font)
    # 라이선스가 고친 글꼴에 원래 이름(Plex)을 못 쓰게 한다. 그래서 안쪽 이름도 바꾼다.
    for record in font['name'].names:
        if record.nameID in (1, 4, 6, 16):
            record.string = family.replace(' ', '') if record.nameID == 6 else family
    font.flavor = 'woff2'
    font.recalcTimestamp = False
    buf = io.BytesIO()
    font.save(buf)
    data = buf.getvalue()
    file = f"{family.lower().replace(' ', '-')}-{weight}-{part}-{hashlib.sha256(data).hexdigest()[:8]}.woff2"
    (OUT / file).write_bytes(data)
    kept = sorted(set(codes) & have)
    return {'family': family, 'weight': weight, 'file': file, 'first': part == 'first', 'range': ranges(kept)}, len(kept), len(data), set(codes) - have


if __name__ == '__main__':
    jobs = [(*face, part, sorted(map(ord, chars))) for face in CUTS for part, chars in slices(face[0]).items()]
    with ProcessPoolExecutor(max_workers=4) as pool:
        done = list(pool.map(cut, jobs))
    for row, letters, size, _ in done:
        print(f"{row['file']}  글자 {letters}  {size / 1024:.0f}KB")
    for family in dict.fromkeys(face[0] for face in CUTS):
        missing = set().union(*(d[3] for d in done if d[0]['family'] == family))
        print(f'{family} 에 없는 글자 :', ' '.join(f'U+{c:04X}' for c in sorted(missing)) or '없음')
    (OUT / 'fonts.json').write_text(json.dumps([d[0] for d in done], ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
