# 냄비도 듣는 칭찬

AI가 물건을 추천하며 쓴 말을 한 글자도 고치지 않고 빌려, 사람 추천서를 쓰는 휴대폰 웹이다. 세 줄은 이미 차 있고 마지막 한 줄만 손가락으로 쓴다.

<p align="center">
<img src="docs/demo.gif" width="240" align="middle" alt="첫 화면에서 말을 바꾸고, 밥그릇에 손으로 쓰고, 물어볼 말을 골라 보내고, 받는 사람이 여는 데까지">
<a href="https://www.youtube.com/watch?v=WJrkflesci0"><img src="docs/video.jpg" width="480" align="middle" alt="누르면 유튜브에서 1분 시연 영상이 열린다"></a>
<br><sub>움직이는 그림은 지금 화면이고 22초 동안 소리 없이 돈다. 재생 단추가 있는 그림을 누르면 12월 28일에 찍은 시연 영상(1분 3초, 소리 있음)이 유튜브에서 열린다.</sub>
</p>

| 보기 | 주소 |
|---|---|
| 써 보기 | **[naembido.vercel.app](https://naembido.vercel.app/)** |
| 세어 본 결과 | [네이버 AI 탭이 42번 다 되물었다](https://naembido.vercel.app/found/) |
| 물건별 칭찬 | [무쇠냄비](https://naembido.vercel.app/thing/iron-pot/), [42개 모두](https://naembido.vercel.app/thing/) |
| 직접 실행 | `npm run dev` (설치할 패키지가 없고 키 없이도 열린다) |

명절 아침, 가족 단톡방에 「새해 복 많이 받으세요」만 붙여 넣기는 싫은데 아빠에게 할 말이 안 떠오르는 사람이 연다. 「반음지에서도 버팁니다.」는 AI가 화분에게 한 말이다. 아빠 이름 아래에 붙이면 아빠 이야기가 된다. GenRank.com의 답을 순위를 보는 데 쓰지 않고, 사람에게 건넬 말을 빌리는 데 썼다.

답을 세다가 알게 된 것도 있다. 네이버 AI 탭은 물건 42가지를 물을 때마다 우리에게 되물었고, 한 주 뒤에도 그 질문 42개 가운데 39개가 글자까지 같았다. 같은 답의 칭찬은 185문장 가운데 2문장만 남았다. 그래서 그 질문을 추천서 끝에 붙여 사람에게 묻게 했다.

## 여섯 장면

<p align="center">
<img src="docs/write.png" width="240" hspace="4" vspace="4" alt="AI가 화분에게 한 말이 아빠 추천서의 첫 줄이 된 첫 화면">
<img src="docs/swap.png" width="240" hspace="4" vspace="4" alt="첫 냄비가 향초가 이번 주에 새로 들은 말로 바뀐 화면">
<img src="docs/ink.png" width="240" hspace="4" vspace="4" alt="밥그릇에 손가락으로 고마워요라고 쓴 화면">
</p>

1. **첫 화면.** 받는 사람 18명 가운데 하나를 고르면 세 줄이 그 사람에게 맞게 바뀐다.
2. **「다른 말」을 두 번 누르면** 이번 주에 새로 들은 말이 나온다. 「GenRank.com 원문」은 그 말을 한 AI의 답을 연다.
3. **마지막 줄은 손으로 쓴다.** 세 줄이 지금도 GenRank.com에 있는지 확인한 날짜가 바로 위에 뜬다.

<p align="center">
<img src="docs/send.png" width="240" hspace="4" vspace="4" alt="보내기 전에 아빠에게 물어볼 말을 고르는 쪽지">
<img src="docs/read.png" width="240" hspace="4" vspace="4" alt="막내가 아빠 추천서를 썼다고 알리며 뚜껑이 열린 화면">
<img src="docs/sent.png" width="240" hspace="4" vspace="4" alt="다음에 쓸 사람을 고르고 설날을 달력에 넣는 단추">
</p>

4. **물어볼 말을 골라 보낸다.** AI가 되물은 말을 사람에게 돌리는 자리다. 휴대폰에서는 공유 창이 뜬다.
5. **받는 사람이 연다.** 글씨가 쓴 순서대로 다시 써지고, 쓰다가 멈춘 자리에서 멈춘다. 받은 글씨를 보면서 답장도 쓴다.
6. **보낸 뒤에는** 다음 사람에게 이어 쓰거나 설날과 생신을 휴대폰 달력에 넣는다. 넣어 두면 그날 아침 9시에 알림이 온다.

```sh
npm run dev      # http://localhost:4173 (Node 22.9 이상)
npm test         # 테스트 98개
```

## GenRank API를 부르는 곳

부르는 코드는 [`scripts/api.mjs`](scripts/api.mjs) 하나에 모았다. 주소는 모두 `https://www.genrank.com/api/v2`로 시작한다.

- **월요일마다** `GET /questions/results?slugs=…` 질문 43개(물건 42, 부모님 돌봄 1)에 AI 6곳이 한 답의 원문을 받아 칭찬을 세고 건넬 말을 고른다. ([`week.mjs`](scripts/week.mjs))
- **방문자가 첫 화면을 열 때** `GET /questions/{slug}/results` 세 줄이 지금도 그 AI의 답에 있는지 글자까지 맞춰 본다. ([`still.js`](api/still.js))
- **`npm run check`를 돌리면** `GET /questions/{slug}/results?week=…` 빌린 말 전부를 그 주의 답과 다시 대조한다.

냄비에 붙는 말은 모두 응답의 `response_text`에서 떼어 온 문장이다. `model_id`는 「AI Claude의 답」, `week_start`는 「12월 27일 주」, `question.slug`는 줄마다 붙은 「GenRank.com 원문」 링크가 된다.

## 주소마다 다른 화면

주소 84개가 따로 열리고 제목과 설명이 저마다 다르다. 공유 그림도 83장을 따로 그렸다. 글은 첫 HTML에 들어 있어서 자바스크립트를 꺼도 읽힌다. ([`sitemap.xml`](https://naembido.vercel.app/sitemap.xml))

| 주소 | 그 주소의 제목(12월 27일 주, 뒤에 붙는 「 : 냄비도 듣는 칭찬」은 뺐다) |
|---|---|
| [`/thing/iron-pot/`](https://naembido.vercel.app/thing/iron-pot/)<br>질문마다 하나, 42개 | 무쇠냄비가 AI에게 들은 칭찬 50번, 「오래 쓰기 좋은 무쇠냄비나 주물냄비 추천해 줘」 |
| [`/room/kitchen/`](https://naembido.vercel.app/room/kitchen/)<br>분야를 묶은 방 8개 | 부엌이 AI에게 들은 칭찬, 100문장에 33번 |
| [`/to/mom/`](https://naembido.vercel.app/to/mom/)<br>받는 사람 18명 | 엄마 추천서 쓰기, AI가 물건에게 한 말 33줄 |
| [`/when/new-year/`](https://naembido.vercel.app/when/new-year/)<br>건넬 날 8개 | 새해와 설날 추천서, 할머니와 할아버지께 건넬 말 |
| [`/when/birthday/`](https://naembido.vercel.app/when/birthday/) | 음력 생신 양력 변환, 2027년부터 세 해 |
| [`/found/`](https://naembido.vercel.app/found/) | 네이버 AI 탭에 물건 42가지를 물었더니 42번 다 되물었습니다 |

<p align="center">
<img src="docs/thing.png" width="240" hspace="4" vspace="4" alt="/thing/iron-pot/ : 무쇠냄비가 이번 주 칭찬을 50번 들었다는 화면">
<img src="docs/room.png" width="240" hspace="4" vspace="4" alt="/room/ : 우리 집에서 칭찬을 가장 자주 듣는 곳은 홈바라는 화면">
<img src="docs/birthday.png" width="240" hspace="4" vspace="4" alt="/when/birthday/ : 음력 8월 15일 생신이 앞으로 세 해 동안 양력 며칠인지 알려 주는 화면">
</p>

## 휴대폰 화면

![폭 320, 390, 768, 1440에서 연 첫 화면. 휴대폰과 태블릿에서는 글 아래에 냄비를 쌓고, 넓은 화면에서는 글 옆에 놓는다](docs/widths.png)

| 화면 | 큰 물음 | 가장 낮은 단추 | 옆으로 넘침 |
|---|---|---|---|
| 320×640 | 44px | 44px | 0px |
| 390×844 | 70.2px | 44px | 0px |
| 1440×900 | 115px | 36px | 0px |

세 화면 모두 첫 냄비의 말과 원문 링크까지 첫 화면에 든다. 본문은 16px 이상이고, 말한 AI와 주를 적은 작은 글도 14px 아래로 내려가지 않는다. 엄지로 내려가며 읽도록 냄비를 한 줄로 쌓고, 폭 1000px부터 글과 나란히 놓는다. 폭 195px부터 1920px까지 열한 가지에서 옆으로 넘치지 않는지, 글자를 200%로 키워도 이름이 잘리지 않는지 테스트가 본다. 바탕은 고무장갑 분홍, 냄비는 양은 노랑, 바닥은 고무대야 빨강이다. 큰 제목과 AI에게서 빌린 말은 Hahmlet, 설명은 IBM Plex Sans KR이다. 냄비 안에서 어디까지가 AI의 말인지 글꼴로 갈린다.

## 답을 세어 보고 알게 된 사실

**네이버 AI 탭에 물건 42가지를 추천해 달라고 했더니 42번 다 되물었다.** 다른 AI는 거의 묻지 않는다. 되물은 답은 Google AI 개요 41편 가운데 5편, ChatGPT 42편 가운데 4편, Gemini 42편 가운데 1편이고, Claude와 네이버 AI 브리핑에는 없다.

**한 주 뒤에 칭찬은 바뀌고 질문은 남았다.** 되물은 말 42개 가운데 39개는 다음 주에도 글자까지 같았다. 같은 답에 든 칭찬은 185문장 가운데 2문장만 그대로였다.

| GenRank.com의 질문 | 네이버 AI 탭이 되물은 말 |
|---|---|
| [가장 좋은 매트리스는?](https://www.genrank.com/ko-kr/q/mattresses-overall-ko#model-answers) | 평소 잠잘 때 어떤 점이 가장 불편하신가요? |
| [발 편한 등산화 추천해 줘](https://www.genrank.com/ko-kr/q/sports-camping-best-general-4#model-answers) | 주로 어떤 산행을 하시나요? |
| [성북 카페 추천해 줘](https://www.genrank.com/ko-kr/q/places-cafes--seoul-seongbuk#model-answers) | 누구와 함께 가시나요? |

2026년 12월 20일 주와 27일 주의 답을 문장까지 나눠 견준 결과다. 물음표가 붙은 말만 셌고 「예산을 알려 주세요」 같은 부탁은 뺐다. 순위표에는 안 나오는 사실이라 답의 원문을 두 주 치 받아야 보인다. 센 코드는 [`ask.js`](src/weekly/ask.js), 되물은 말 42개와 센 값은 [`data/asks/`](data/asks)에 있다.

서비스에서는 이 질문을 사람에게 돌린다. 매트리스를 고를 때 듣는 질문도 아빠에게 하면 안부가 된다. [`/found/`](https://naembido.vercel.app/found/)나 추천서 끝의 쪽지에서 질문을 고르면 받는 사람의 화면에 그 질문이 함께 뜬다.

<p align="center">
<img src="docs/found.png" width="240" hspace="4" vspace="4" alt="네이버 AI 탭에 물건 42가지를 물었더니 42번 다 되물었다는 화면. 되물은 답마다 물음표를 하나씩 그렸다">
<img src="docs/weekly.png" width="240" hspace="4" vspace="4" alt="같은 질문인데 한 주 만에 칭찬이 베이커리 카페는 26번에서 44번으로 늘고 청소기는 59번에서 37번으로 줄었다는 화면">
<img src="docs/fresh.png" width="240" hspace="4" vspace="4" alt="이번 주에 새로 들은 말로 추천서를 시작하는 화면">
</p>

같은 답 251편에서 「아빠」와 「고맙다」는 한 번도 안 나왔다. 부모님을 모시고 갈 식당을 물은 답 6편에는 칭찬이 37문장 있는데, 부모님을 칭찬한 문장은 없었다.

<details>
<summary><b>공유 그림과 메타 태그를 직접 확인하기</b></summary>

공유할 때 뜨는 그림(`og:image`)도 주소마다 따로 그렸다. 83장이고 `/how/`와 `/privacy/`만 같은 그림을 쓴다. 태그는 [`shell.js`](src/pages/shell.js)가 넣고, [`site.test.mjs`](test/site.test.mjs)가 84개 모두 제목과 설명이 겹치지 않는지 본다. 받은 HTML에서 바로 확인할 수 있다.

```sh
curl -s https://naembido.vercel.app/thing/iron-pot/ | grep -E '<title>|name="description"|og:image"|rel="canonical"'
```

```html
<title>무쇠냄비가 AI에게 들은 칭찬 50번, 「오래 쓰기 좋은 무쇠냄비나 주물냄비 추천해 줘」 : 냄비도 듣는 칭찬</title>
<meta name="description" content="「오래 쓰기 좋은 무쇠냄비나 주물냄비 추천해 줘」 GenRank.com이 물은 이 질문에 AI 6곳이 칭찬을 50번 적었습니다(12월 27일 주). …">
<link rel="canonical" href="https://naembido.vercel.app/thing/iron-pot/">
<meta property="og:image" content="https://naembido.vercel.app/og/thing-iron-pot.png">
```

받는 사람의 화면(`/r/dad/`)만 검색에서 뺐다. 남에게 온 추천서를 여는 자리라서 그렇다.

| `/thing/iron-pot/`의 미리보기 | `/found/`의 미리보기 |
|---|---|
| ![무쇠냄비 화면을 공유할 때 뜨는 그림](public/og/thing-iron-pot.png) | ![세어 본 결과를 공유할 때 뜨는 그림](public/og/found.png) |

</details>

## 답이 늦거나, 비었거나, 안 올 때

추천서에 쓸 말은 첫 HTML에 들어 있어서 어떤 경우에도 쓰기를 멈추지 않는다. 까닭은 손글씨 칸 바로 위에 적는다.

<p align="center">
<img src="docs/now-slow.png" width="165" hspace="3" vspace="3" alt="GenRank.com의 답이 늦습니다. 기다리지 말고 쓰셔도 됩니다">
<img src="docs/now-down.png" width="165" hspace="3" vspace="3" alt="GenRank.com이 답하지 않아 받아 둔 말을 보여 드립니다. 다시 묻기 단추">
<img src="docs/now-empty.png" width="165" hspace="3" vspace="3" alt="GenRank.com에 이번 주 답이 아직 없어서, 받아 둔 말을 보여 드립니다">
<img src="docs/now-gone.png" width="165" hspace="3" vspace="3" alt="1월 5일 GenRank.com에서 확인했더니 AI가 그새 말을 바꿨습니다. 위 세 줄은 12월 27일 주에 한 말입니다">
</p>

차례로 GenRank.com의 답이 늦을 때, API 오류로 못 받았을 때, 이번 주 답이 비어 있을 때, 새 주가 되어 AI가 말을 바꿨을 때다. 네 번째는 고장이 아니다. 칭찬은 한 주 뒤에 거의 남지 않아서 새 주가 되면 대개 이렇게 뜬다. 확인한 날짜와 그 말을 한 주를 같이 적는다.

<details>
<summary><b>상황마다 뜨는 말과 직접 확인하는 법</b></summary>

| 무슨 일이 생기면 | 화면에 뜨는 말 | 직접 확인하기 |
|---|---|---|
| 답이 3초 넘게 걸림 | GenRank.com의 답이 늦습니다. 기다리지 말고 쓰셔도 됩니다. | `python test/browser.py --only 늦으면` |
| API 오류, 8초 안에 답이 없음 | GenRank.com이 답하지 않아 받아 둔 말을 보여 드립니다. **다시 묻기** | 키 없이 `npm run dev`로 띄우면 바로 이 화면이다 |
| API 한도를 다 씀(429) | GenRank.com에 물을 수 있는 횟수를 다 써서, 받아 둔 말을 보여 드립니다. | `python test/browser.py --only 답하지` |
| 인터넷이 끊김 | 인터넷이 끊겼습니다. 쓰던 글은 그대로 있고, 이어지면 다시 묻습니다. | 개발자 도구에서 오프라인으로 바꾸고 「다른 말」 |
| 여섯 AI 가운데 답이 빈 곳이 있음 | 5곳이 답했고, 돌아온 문장 가운데 … | [`/thing/e-bike/`](https://naembido.vercel.app/thing/e-bike/)를 열면 지금 이 상태다 |
| 받은 주소가 잘림 | 주소가 잘려서 왔습니다. 보낸 분에게 한 번만 더 보내 달라고 해 주세요. | 추천서 주소를 절반쯤 지우고 열기 |
| 받는 화면이 늦음 | 닫힌 냄비와 「여는 중입니다.」 | 개발자 도구에서 느린 3G |

</details>

위 상황은 [`test/browser.py`](test/browser.py)가 브라우저에서 만들어 보고 확인한다(테스트 79개). 그림도 테스트용 응답으로 찍었다. 서버 쪽 응답은 [`still.test.mjs`](test/still.test.mjs)가 본다.

키는 서버의 환경 변수에만 있다. 화면은 `/api/still/?thing=plant`만 부르고, 물은 날짜와 측정 주, 그리고 줄마다 `same`(그대로 있음), `gone`(사라짐), `silent`(그 AI의 답이 비었음) 가운데 하나가 돌아온다. 답의 원문은 내보내지 않는다.

```sh
npm run dev -- 4174       # 4173번을 이미 쓰고 있을 때
pip install playwright && playwright install chromium
python test/browser.py    # 테스트 79개. 웹을 띄워 둔 채로 돌린다. 번호를 바꿨으면 주소를 뒤에 붙인다
```

## GenRank.com의 답에 엮은 것

- **손글씨.** 획을 순서째 주소에 담는다. 이름과 날, 「고마워요」 글씨까지 든 보기 추천서가 `#` 뒤 222자다. ([`ink.js`](src/lib/ink.js), [`pen.js`](src/app/pen.js))
- **휴대폰 공유 창.** 추천서가 통째로 든 주소를 카톡이나 문자로 보낸다. ([`letter.js`](src/lib/letter.js), [`send.js`](src/app/send.js))
- **한국 음력.** 음력 생신이 앞으로 세 해 동안 양력 며칠인지 찾는다. 2027년 설날은 [한국천문연구원 달력](https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027)과 맞춰 봤다. ([`lunar.js`](src/lib/lunar.js))
- **휴대폰 달력.** 보낸 분께 다음에 쓸 날을 권하고, 생신과 설날, 어버이날을 일정으로 넣는다. ([`again.js`](src/lib/again.js), [`ics.js`](src/lib/ics.js))

손글씨를 주소에 담는 부분만 떼어 쓰려면 [`ink.js`](src/lib/ink.js)와 [`bits.js`](src/lib/bits.js) 두 파일이면 된다.

## 세고 고른 방법

칭찬 수는 GenRank.com의 순위나 점수가 아니라 우리가 센 것이다. 따로 빼 둔 271문장으로 재니 칭찬이라고 센 것의 86%가 맞았고, 진짜 칭찬의 82%를 찾았다.

<details>
<summary><b>월요일마다 하는 일</b></summary>

[`week.yml`](.github/workflows/week.yml)이 [`week.mjs`](scripts/week.mjs)를 돌린다. 저장소의 비밀 값 `GENRANK_API_KEY`가 있어야 돈다.

1. 새 답을 받아 칭찬, 낱말, 되물은 말을 센다. 센 숫자는 주마다 [`data/weeks/`](data/weeks)에 쌓인다.
2. 사람에게 건넬 만한 새 말을 열두 줄까지 고른다. ([`data/fresh/`](data/fresh))
3. 고른 말이 원문과 글자까지 같은지 대조하고, 대조한 줄마다 해시를 남긴다. 그 뒤에 한 글자라도 고치면 `npm test`가 실패한다. 2026년 12월 29일에는 빌린 말 170줄과 되물은 말 10줄을 받아 둔 그 주의 답과 대조했고 모두 같았다. ([`data/seen.json`](data/seen.json))
4. 테스트를 통과하면 숫자를 바꿔 올린다. 공모전 심사 동안(1월 12일부터 19일까지)에는 쉰다.

429나 5xx가 오면 서버가 알려 준 만큼 기다려 가며 네 번까지 묻는다. 그래도 안 되거나 AI 한 곳의 답이 통째로 빠지면 숫자를 바꾸지 않고 멈춘다. 답이 덜 온 주로 이미 센 숫자를 덮지도 않는다. 측정 주가 끝나면 화면이 스스로 「이번 주」를 날짜로 바꾸고, 화요일까지 새 주를 못 받으면 바닥글에 「새 측정을 아직 못 받아 왔습니다」라고 적는다. ([`today.js`](src/app/today.js))

서버 함수는 받은 답을 다음 일요일 정오까지, 길어야 사흘 동안 다시 쓴다. 같은 물건을 여럿이 한꺼번에 물어도 한 번으로 묶고, 저장을 비켜 가는 요청은 받지 않는다. 방문자가 늘어도 API를 적게 부르려는 것이다.

</details>

<details>
<summary><b>칭찬을 세는 방법</b></summary>

1. 답을 문장으로 나눈다. 표와 상품 링크만 있는 줄은 뺀다. ([`praise.js`](src/weekly/praise.js))
2. 문장 2,100개를 읽고 칭찬인지 판정했다. 1,500개는 Claude가 혼자, 600개는 Claude와 OpenAI Codex가 따로 읽었다. 둘이 갈린 49개는 뺐다. ([`judged.json`](data/judged.json))
3. 그 판정으로 글자 조각마다 점수를 매긴 표를 만들었다. 매주 새 답은 그 표가 센다. AI를 다시 부르지 않으니 같은 답이면 늘 같은 수가 나온다. ([`teach.mjs`](scripts/teach.mjs))

위에 적은 86%와 82%는 두 AI의 판정이 갈린 애매한 문장까지 넣으면 81%와 76%로 내려간다. 무쇠냄비의 답 158문장은 Claude와 Codex로도 셌다. 점수표가 50번, Claude가 52번, Codex가 54번이었다.

</details>

<details>
<summary><b>빌릴 말을 고른 방법</b></summary>

- 사람에게 그대로 건네도 말이 되는 문장만 고른다. 줄머리 기호와 굵은 글씨 표시, 각주 번호만 뗀다.
- 상표 이름이 든 말, 받는 사람의 몸·나이·건강을 건드리는 말, 어른께 싸다는 뜻으로 들릴 말은 뺀다.
- 1,174문장을 Claude가 두 번, Codex가 한 번 따로 읽어 167줄을 남기고, 누구에게 어울리는지 한 줄씩 정했다. 줄마다 질문, AI, 측정 주를 같이 적어 둔다. ([`lines.json`](data/lines.json))
- 월요일마다 들어오는 새 말은 그 판단을 배운 점수표가 고른다. 이 표의 정확도는 따로 재지 않았다. 그래서 받는 사람을 아직 안 정한 새 말에는 「어울리는 분을 골라 보세요」라고 적는다.

</details>

## 쓴 글은 서버로 보내지 않는다

이름, 마지막 줄, 손글씨는 주소의 `#` 뒤에 담긴다. 브라우저는 `#` 뒤를 서버로 보내지 않는다. 쿠키와 방문자 수집 도구는 없다. 화면이 서버에 따로 보내는 것은 냄비에 담긴 물건 이름이다. 달력 파일을 받을 때는 날짜와 받는 사람(예 : `dad`)이 파일 이름에 붙는다. 아이폰이나 카카오톡 안에서 생신을 넣으면 고른 월과 일이 붙는다. 다른 곳의 스크립트와 요청은 CSP로 막는다. ([`shell.js`](src/pages/shell.js), [`vercel.json`](vercel.json))

주소를 가진 사람은 누구나 열 수 있으니 받을 사람에게만 보내야 한다. 추천서에 계좌나 돈을 보내 달라는 말이 있으면 받는 화면 맨 위에 조심하라는 띠를 붙인다. 접속 기록에 무엇이 남는지는 [`/privacy/`](https://naembido.vercel.app/privacy/)에 적었다.

## 아직 못 하는 일

- 빌릴 말은 질문 42개의 답에서만 골랐다. GenRank.com에는 질문이 훨씬 많다.
- 칭찬을 세는 표는 비꼬는 말을 구별하지 못한다.
- 받는 사람이 읽었는지 알려 주지 못한다.
- 윤달 생신은 보통달로 잡는다.

<details>
<summary><b>폴더와 배포</b></summary>

```
api/          방문자가 볼 때 GenRank API에 묻는 서버 함수
src/pages/    페이지를 만드는 틀
src/app/      브라우저에서 도는 코드
src/lib/      화면과 빌드가 같이 쓰는 계산 (주소 담기, 손글씨, 음력, 달력 파일)
src/weekly/   주마다 도는 계산 (문장 나누기, 칭찬 세기, 되물은 말, 원문 대조)
src/art/      냄비와 물건 그림(SVG)
data/         빌린 말, 물건, 사람, 날짜, 주마다 센 숫자
scripts/      빌드, 새 주 세기, 원문 대조, 글꼴 자르기, 그림 만들기
test/         단위 테스트와 브라우저 테스트
```

배포할 때는 `SITE_URL`에 올릴 주소를, `GENRANK_API_KEY`에 [GenRank.com에서 받은 키](https://www.genrank.com/api-key)를 넣고 `npm run build`를 돌린다. 설정은 [`vercel.json`](vercel.json)에 있다. 새 주를 직접 세려면 [`.env.example`](.env.example)을 `.env`로 복사해 키를 넣고 `npm run week`를 돌린다.

</details>

## 라이선스와 쓴 도구

- 코드와 그림은 [MIT](LICENSE)다. 빌린 말은 GenRank.com이 모은 AI의 답에서 가져온 것이고, 점수표(`praise.json`, `lend.json`)는 그 답에서 배운 것이라 여기에 들지 않는다. 다시 쓰려면 [GenRank.com 약관의 데이터 조항](https://www.genrank.com/terms#data-license)과 그 답을 쓴 AI 서비스의 약관을 따른다. 파일마다 어느 쪽인지는 [`NOTICE`](NOTICE)에 적었다.
- 글꼴은 [Hahmlet](https://github.com/hyper-type/hahmlet)과 [IBM Plex Sans KR](https://github.com/IBM/plex)(둘 다 SIL OFL 1.1)에서 필요한 글자만 남기고 이름을 바꿨다. ([`OFL.txt`](public/fonts/OFL.txt))
- 기획, 코드, 그림, 글, 시연 영상에 Claude Code를 썼다. OpenAI Codex는 주제 후보와 심사, 빌릴 말 고르기, 문장의 칭찬 판정, 검토에, Gemini는 주제 심사와 레퍼런스 찾기, 검토에 썼다. 시연 영상의 소리는 코드로 만들었다.
- 그림 속 추천서의 이름과 사연, 「고마워요」 글씨는 지어낸 것이다.

출처: GenRank.com. GenRank.com 개발·영상 공모전 2027의 개발 트랙에 내려고 만들었다. GenRank.com이 추천하거나 보증하는 작품이 아니고, 물건이나 사람의 순위와 품질을 매기지 않는다.
