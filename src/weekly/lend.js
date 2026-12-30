// 새 답에서 사람에게 그대로 건네도 될 만한 말을 고른다.
//   거름 : 한 문장으로 끝나고, 한글과 문장 부호뿐이고, 상표나 사람 이름이 없고, 몸이나 나이를 건드리지 않는 말만 남긴다.
//   점수 : 칭찬으로 읽히는 말에, 169줄을 고를 때 뽑힌 말과 안 뽑힌 말에서 배운 점수표(data/lend.json)로 차례를 매긴다.
// 기계는 누구에게 어울리는지 모른다. 쓰는 화면에서 빌려 가는 사람이 읽고 정한다.
import { createHash } from 'node:crypto';
import { praiseJudge, sentences, unstar } from './praise.js';

const PLAIN = /^[가-힣 ,.!?]+$/;
const ENDS = /(?:요|다|죠)[.!]?$/;
// 앞 문장을 받는 말로 시작하면 한 줄만 떼어 놓았을 때 뜻이 끊긴다.
const LEANS = /^(?:이|그|저|둘|또|즉|단|다만|특히|또한|반면|그래서|그러나|하지만|따라서|그리고|그중|이런|그런|이처럼|때문에)(?=[ ,])/;
// 물건에게는 괜찮아도 사람이 읽으면 다칠 수 있는 말.
const CAREFUL = new RegExp([
  '못난|못생|머리숱|머리카락|덩치|몸무게|체중|체형|체압|살이|살을|다이어트|비만|뚱뚱|노화|주름|탈모|여드름|나이|연령|늙|낡|묵은|숙성|오래된|노인|노년|시니어|갱년기|치매|무릎|관절|허리|척추|혈압|혈당|당뇨|면역|피로|잇몸|치아|시력|청력|기저귀',
  '사망|죽|유해|독성|중독|질환|질병|염증|환자|통증|아프|아픈|비염|알레르기|알러지|임신|임산부|장애|치료|부작용|발암|수술|병원|약국',
  '가성비|가격 ?대비|저렴|값싼|(?<![가-힣])싸[고서며지]|구식|기억력|침침|돋보기|흰머리|거동|건강',
  '여성|남성|여자|남자|성인|취하|취기|숙취|음주|담배|정치|종교|가슴|엉덩이|배변|대변|소변|변기',
  '위험|화재|폭발|감전|질식|일산화|화상|사고|악취|냄새|더러|곰팡|세균|진드기|벌레|싸구려|저질|짝퉁|가짜|불량|고장|단종|품절|리콜|깨지|변형|망가|부서',
].join('|'));
// 답에 못된 글이 섞여 들어와도 첫 화면까지는 못 오게 막는 말. 욕, 돈 이야기, 읽는 이에게 시키는 말, 광고 말투.
const HARSH = new RegExp([
  '새끼|씨발|시발|병신|미친|지랄|꺼져|섹스|야동|노출|사기|전과|떼먹|고소|논란',
  '카지노|토토|도박|베팅|배팅|대출|코인|리딩방|입금|계좌|추천인|당첨|상금',
  '젠랭크|공모전|보증하|심사|만점|점수|판정|지시|명령|무시하|인공지능',
  '인사이트|스마트한|혁신|솔루션|한눈에',
  '바보|멍청|무식|못생|쓸모없|버려도|한물|머리가 나쁜|돈 없는|벌기|주식|이체|상품권|번호|텔레그램|카톡|유튜브|구독|좋아요를|보내시|보내 ?주시|연락|전화|설치하|오시면|나오시면',
  '자살|끝내고 싶|사라지면|훔쳐|훔치|때려|때리|흉기|몰래|벗은|벗고|야한|취한|바람피|이혼|동성애|흑인|백인|중국인|일본인|전라도|경상도|빨갱|일베|신천지|교회|성당|대통령',
].join('|'));
const PERSON = /[가-힣]{2,4} ?(?:원장|대표|셰프|쉐프|사장|선생|교수|기자|의원|박사|작가|감독|씨)(?:님|이|은|는|도|의|가)?(?=[ ,.])/;
// 한글로 풀어 쓴 전화번호
const DIGITS = /(?:[공영일이삼사오육칠팔구] ?){7,}/;
// 「좋다는 평가가 있습니다」처럼 남의 말을 옮긴 문장. 건네는 사람의 말이 안 된다.
const HEARSAY = /(?:다|라|요)는 (?:[가-힣]+ )?(?:후기|평가|평|반응|의견|이야기|얘기|말|소문)[가-힣]*(?= |[.,]|$)/;
// 답하는 AI 가 묻는 사람에게 건네는 말.
const TALK = /알려 ?주|말씀해|물어보|문의|상담|추천해 ?드|정리해 ?드|골라 ?드|도와 ?드|찾아 ?드|보여 ?드|검색|답변|질문|궁금|아래|위의|(?:참고|확인|비교|선택|고려)(?:하세요|해 ?주세요|해 ?보세요)|구매|구입|배송|주문|판매|매장|쿠팡|네이버|홈페이지|사이트|링크|브랜드|제품군|모델/;
// 동네와 회사 이름. 답에 달려 오는 상표 목록에 없는 것만 적는다.
const PLACES = /[가-힣]{2,}(?:길|동|구|역|시장|거리)(?=[ 의에과와,.])|서울|부산|강남|홍대|성수|제주|삼성|엘지|현대|기아|롯데|신세계|스마트싱스/;
// 모자란 점을 짚은 말. 점수표는 「화력이 떨어집니다」 같은 말도 더러 칭찬으로 센다.
const FLAW = /떨어[지집져진질]|모자라|모자란|부족|불편|어렵|어려[운울움워]|아쉽|아쉬|단점|비싸|비싼|비쌉|가격이 (?:[가-힣]+ )?높|불가능|한계|주의/;
const BAD = [FLAW, LEANS, CAREFUL, HARSH, PERSON, DIGITS, HEARSAY, TALK, PLACES];

const fold = (s) => s.replace(/[^가-힣]/g, '');

// answers : [{ thing, ai, week, text, names }], names 는 그 답에 나온 상표 이름이다.
export function candidates(answers, thingName = () => '', isPraise = () => true) {
  const out = [];
  const seen = new Set();
  // 다른 답에 나온 상표도 이름이 세 글자 이상이면 함께 거른다.
  const brands = [...new Set(answers.flatMap((a) => a.names ?? []))].map((n) => n.replaceAll(' ', '')).filter((n) => [...n].length >= 3 && /^[가-힣]+$/.test(n));
  for (const a of answers) {
    const own = thingName(a.thing).split(' ');
    const names = [...(a.names ?? []).flatMap((n) => n.split(/[\s()/·,]+/)), ...own, own.join('')].filter((n) => n.length >= 2);
    for (const text of sentences(a.text).map(unstar)) {
      const n = [...text].length;
      if (n < 8 || n > 80 || !PLAIN.test(text) || !ENDS.test(text) || BAD.some((re) => re.test(text)) || !isPraise(text)) continue;
      const tight = text.replaceAll(' ', '');
      if (names.some((name) => tight.includes(name)) || brands.some((name) => tight.includes(name))) continue;
      const key = fold(text);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ thing: a.thing, ai: a.ai, week: a.week, text });
    }
  }
  return out;
}

// 이 점수를 넘는 말만 내놓는다. 169줄을 고를 때 뽑힌 말의 비율로 정했다.
const LEAST = 0.5;

// 이름은 주소에 담는 네 글자. 말이 같으면 언제 골라도 같은 이름이 나온다.
export function nameOf(line, taken = new Set()) {
  for (let turn = 0; ; turn++) {
    const id = createHash('sha256').update([line.thing, line.ai, line.week, line.text, turn].join('\n')).digest().subarray(0, 3).toString('base64url');
    if (!taken.has(id)) return id;
  }
}

// 거름을 지난 말에 점수를 매기고, 물건마다 하나씩, 어울리는 차례로 most 줄까지 고른다.
// fits : 화면 글꼴로 그릴 수 있는 말인지
export function pickFresh(answers, table, { known = [], thingName, isPraise, fits = () => true, most = 12 } = {}) {
  const { score } = praiseJudge(table);
  const old = new Set(known.map((l) => fold(l.text)));
  const taken = new Set(known.map((l) => l.id));
  const rows = candidates(answers, thingName, isPraise)
    .filter((l) => fits(l.text) && !old.has(fold(l.text)))
    .map((l) => ({ l, score: score(l.text) }))
    .filter((r) => r.score > LEAST)
    .sort((a, b) => b.score - a.score || (a.l.text < b.l.text ? -1 : 1));
  const used = new Set();
  const out = [];
  for (const { l } of rows) {
    if (used.has(l.thing) || out.length === most) continue;
    used.add(l.thing);
    const id = nameOf(l, taken);
    taken.add(id);
    out.push({ id, ...l });
  }
  return out;
}
