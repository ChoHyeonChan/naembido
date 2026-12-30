// 모든 쪽의 겉. 제목, 설명, 미리보기 그림, 바닥글.
import { esc, fullDay, genrank } from '../lib/html.js';

export const BRAND = '냄비도 듣는 칭찬';
export const SAY = 'AI가 물건에게 한 말로 쓰는 추천서';
// 작은 법랑 냄비. 파비콘과 「세어 보니」의 냄비 더미에 쓴다.
export const LOGO = '<svg viewBox="0 0 48 40" aria-hidden="true"><path fill="none" stroke="#B5382A" stroke-width="3.2" d="M9 20H5.5a3.4 3.4 0 0 0 0 6.8H9M39 20h3.5a3.4 3.4 0 0 1 0 6.8H39"/><path fill="#fff" d="M7.5 16h33v13a9 9 0 0 1-9 9h-15a9 9 0 0 1-9-9zM9 13C10 7 16 4.6 24 4.6S38 7 39 13z"/><path fill="#B5382A" d="M7.6 12.6h32.8a1.9 1.9 0 0 1 0 3.8H7.6a1.9 1.9 0 0 1 0-3.8zM21.5.6h5a2.4 2.4 0 0 1 0 4.8h-5a2.4 2.4 0 0 1 0-4.8z"/><circle cx="24" cy="27" r="5" fill="#B5382A"/><circle cx="24" cy="27" r="1.7" fill="#fff"/></svg>';
// say 를 주면 이름 밑에 무엇을 하는 곳인지 한 줄을 더 적는다. 처음 온 사람이 가장 먼저 여는 추천서 쪽에서 쓴다.
export const brand = (base, say) => `<a class="brand" href="${base}">${say ? `<span>${BRAND}<small>${say}</small></span>` : BRAND}</a>`;

// 쪽 안에 적은 꾸밈은 지문이 맞는 그 하나만 통한다.
const csp = (seal) => `default-src 'none'; script-src 'self'; style-src 'self' '${seal}'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'`;

const FOOT = '칭찬과 낱말은 우리가 셌고, GenRank.com의 순위나 점수가 아닙니다. GenRank.com은 이 사이트도 여기 나온 물건도 추천하거나 보증하지 않습니다.';

// of : 그 쪽에 적힌 숫자를 잰 주. 거의 늘 이번 주와 같다.
export function footer({ base, week, repo }, foot = FOOT, of = week) {
  const link = (to, name) => `<a href="${base}${to}">${name}</a>`;
  return `<footer class="end"><div>
<nav aria-label="둘러보기">${link('', '추천서 쓰기')}${link('when/', '날짜 고르기')}${link('found/', '세어 본 결과')}${link('room/', '방마다 들은 칭찬')}${link('thing/', 'AI가 칭찬한 물건')}${link('how/', '만든 방법')}<a class="law" href="${base}privacy/">개인정보 처리방침</a></nav>
<p>출처: <a href="${genrank.home}">GenRank.com</a> · ${fullDay(of)} 주 측정${repo ? `<span> · <a href="${repo}">코드(GitHub)</a> · <a href="${repo}/issues">문의</a></span>` : ''}</p>
<p id="late" data-of="${week}" hidden></p>
<p>${foot}</p>
</div></footer>`;
}

export function shell(ctx, { path, title, description, og, body, mode = 'page', data = {}, script, index = true, jsonld, foot, of }) {
  const url = new URL(path, ctx.siteUrl).href;
  const image = new URL(`og/${og}.png`, ctx.siteUrl).href;
  const code = `${ctx.base}a/${ctx.v}/`;
  const attrs = Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
  return `<!doctype html>
<html lang="ko" data-base="${ctx.base}" data-v="${ctx.v}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp(ctx.style.seal)}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="format-detection" content="telephone=no">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="theme-color" content="#BDD3CA">
<meta name="color-scheme" content="only light">
<link rel="icon" href="${ctx.base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${ctx.base}icon-180.png">
<link rel="manifest" href="${ctx.base}site.webmanifest">
${ctx.preload}
<style>${ctx.style.text}</style>
<link rel="stylesheet" href="${code}site.css">
${script ? `<link rel="modulepreload" href="${code}app/${script}.js">` : ''}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replaceAll('<', '\\u003c')}</script>` : ''}
</head>
<body class="${mode}"${attrs}>
<a class="skip" href="#main">본문으로 바로 가기</a>
${body}
${footer(ctx, foot, of)}
<div class="toast" id="toast" role="status"></div>
${['today', script].filter(Boolean).map((f) => `<script type="module" src="${code}app/${f}.js"></script>`).join('\n')}
</body>
</html>
`;
}
