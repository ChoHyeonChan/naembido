# PC 첫 화면에 붙인 QR 스티커(public/qr.svg)를 그린다.  python scripts/qr.py [주소]
# 필요한 것 : pip install opencv-python
import sys
from pathlib import Path

import cv2

url = sys.argv[1] if len(sys.argv) > 1 else 'https://naembido.vercel.app/'
params = cv2.QRCodeEncoder_Params()
params.correction_level = cv2.QRCODE_ENCODER_CORRECT_LEVEL_M
grid = cv2.QRCodeEncoder.create(params).encode(url)
n = len(grid)
runs = []
for y, row in enumerate(grid):
    x = 0
    while x < n:
        w = 0
        while x + w < n and row[x + w] == 0:
            w += 1
        if w:
            runs.append(f'M{x} {y}h{w}v1h-{w}z')
        x += w or 1
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"><path fill="#1D2C28" d="{"".join(runs)}"/></svg>\n'
big = cv2.resize(grid, None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST)
big = cv2.copyMakeBorder(big, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
assert cv2.QRCodeDetector().detectAndDecode(big)[0] == url, '그린 QR 을 다시 읽으니 주소가 다르다'
Path(__file__).parent.parent.joinpath('public/qr.svg').write_text(svg, encoding='utf-8', newline='\n')
print(url, f'{n}x{n}', len(svg), 'bytes')
