// 모든 쪽의 겉. 제목, 설명, 미리보기 그림, 바닥글.
import { esc, fullDay, genrank } from '../lib/html.js';

export const BRAND = '냄비도 듣는 칭찬';
export const SAY = 'AI가 물건에게 한 말로 쓰는 추천서';
export const LOGO = '<svg viewBox="0 0 48 40" aria-hidden="true"><path fill="#D99C1E" d="M9 16C1 14 0 30 9 29v-4c-4 0-4-6 0-5zM39 16c8-2 9 14 0 13v-4c4 0 4-6 0-5z"/><path fill="#F4C03C" d="M8 15h32v13a10 10 0 0 1-10 10H18A10 10 0 0 1 8 28z"/><path fill="#FFDD7E" d="M7 12.5Q24-1 41 12.5V15H7z"/><rect x="19" y="0" width="10" height="6" rx="3" fill="#BE2F1C"/></svg>';
// say 를 주면 이름 밑에 무엇을 하는 곳인지 한 줄을 더 적는다. 처음 온 사람이 가장 먼저 여는 추천서 쪽에서 쓴다.
export const brand = (base, say) => `<a class="brand" href="${base}">${LOGO}${say ? `<span>${BRAND}<small>${say}</small></span>` : BRAND}</a>`;

// 쪽 안에 적은 꾸밈은 지문이 맞는 그 하나만 통한다.
const csp = (seal) => `default-src 'none'; script-src 'self'; style-src 'self' '${seal}'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'`;

const FOOT = '추천서는 쓰는 분의 글입니다. GenRank.com은 빌린 말의 출처이고, 이 사이트를 만들거나 보증하는 곳이 아닙니다.';

// of : 그 쪽에 적힌 숫자를 잰 주. 거의 늘 이번 주와 같다.
export function footer({ base, week, repo }, foot = FOOT, of = week) {
  const link = (to, name) => `<a href="${base}${to}">${name}</a>`;
  return `<footer class="end"><div>
<nav aria-label="둘러보기">${link('', '추천서 쓰기')}${link('when/', '날짜 고르기')}${link('found/', '세어 보니')}${link('room/', '방마다 들은 칭찬')}${link('thing/', 'AI가 칭찬한 물건')}${link('how/', '세는 법과 약속')}<a class="law" href="${base}privacy/">개인정보 처리방침</a></nav>
<p>출처: <a href="${genrank.home}">GenRank.com</a> · ${fullDay(of)} 주 측정${repo ? `<span> · <a href="${repo}">코드(GitHub)</a> · <a href="${repo}/issues">문의</a></span>` : ''}</p>
<p id="late" data-of="${week}" hidden></p>
<p>칭찬과 낱말이 몇 번인지는 이 사이트가 그 답을 읽고 셌습니다. GenRank.com의 순위나 점수가 아니고, 물건이 더 좋다는 뜻도 아닙니다.</p>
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
<meta name="theme-color" content="#F79DB2">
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
