/**
 * OGP 1200×630 — テキストは画布中央、箱マークはその左。
 */
const W = 1200;
const H = 630;
const BG = '#ffec22';
const FG = '#0a0a0a';
const FONT =
  "'Helvetica Neue', Arial, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic UI', 'Yu Gothic', 'Meiryo', sans-serif";

const CUBE_INNER = `
      <polygon points="289.3,189.6 313.2,176.4 74.2,44.4 50.3,57.6" fill="#333" stroke="none"/>
      <polygon points="289.3,175.6 313.2,162.4 74.2,44.4 50.3,57.6" fill="#333" stroke="none"/>
      <polygon points="289.3,189.6 313.2,176.4 301.2,169.8 277.3,183" stroke-width="4"/>
      <polygon points="313.2,162.4 74.2,30.4 74.2,44.4 313.2,176.4" stroke-width="4"/>
      <path d="M50.3,43.6 L50.3,57.6 L74.2,44.4 L74.2,31.4" fill="none" stroke-linecap="butt"/>
      <polygon points="50.3,57.6 74.2,44.4 83.2,49.4 59.3,62.6" stroke-width="4"/>
      <polygon points="2.5,70 241.5,202 241.5,302 2.5,170"/>
      <polygon points="361,136 313.2,162.4 313.2,176.4 289.3,189.6 289.3,175.6 241.5,202 241.5,302 361,236"/>
      <text
        transform="translate(241.5,202) matrix(1,-0.5523,0,1,0,0)"
        x="59.75"
        y="68"
        text-anchor="middle"
        font-family="${FONT}"
        font-weight="700"
        font-size="26"
        fill="#333"
        stroke="none">転回社</text>
      <polyline points="2.5,84 241.5,216 289.3,189.6" fill="none" stroke-width="4"/>
      <polyline points="313.2,176.4 361,150" fill="none" stroke-width="4"/>
      <polygon points="241.5,202 289.3,175.6 50.3,43.6 2.5,70"/>
      <polygon points="313.2,162.4 361,136 122,4 74.2,30.4"/>`;

function escapeXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** @param {string} title */
function wrapTitle(title) {
  const clean = title.trim();
  const maxLines = 3;
  const maxPerLine = clean.length > 36 ? 18 : clean.length > 24 ? 20 : 22;

  if (clean.length <= maxPerLine) return [clean];

  const lines = [];
  let rest = clean;
  while (rest && lines.length < maxLines) {
    if (rest.length <= maxPerLine) {
      lines.push(rest);
      break;
    }
    let breakAt = maxPerLine;
    const slice = rest.slice(0, maxPerLine + 1);
    const punc = Math.max(
      slice.lastIndexOf('」'),
      slice.lastIndexOf('）'),
      slice.lastIndexOf('、'),
      slice.lastIndexOf('　'),
      slice.lastIndexOf(' '),
    );
    if (punc > 6) breakAt = punc + 1;
    lines.push(rest.slice(0, breakAt));
    rest = rest.slice(breakAt);
  }
  if (rest && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > 1 ? last.slice(0, last.length - 1) + '…' : last + '…';
  }
  return lines;
}

/** 行幅の概算（全角字前提） */
function approxLineWidth(text, fontSize) {
  return text.length * fontSize * 0.96;
}

/**
 * @param {string} title 表示テキスト
 * @param {'brand' | 'page'} [variant]
 */
export function buildOgImageSvg(title, variant = 'page') {
  const centerX = W / 2;
  const centerY = H / 2;
  const lines = variant === 'brand' ? [title] : wrapTitle(title);
  const lineCount = lines.length;

  let fontSize;
  let cubeScale;
  let letterSpacing;

  if (variant === 'brand') {
    fontSize = 138;
    cubeScale = 0.5;
    letterSpacing = '0.1em';
  } else if (lineCount === 1) {
    fontSize = lines[0].length > 20 ? 50 : lines[0].length > 14 ? 58 : 64;
    cubeScale = 0.6;
    letterSpacing = '0.02em';
  } else if (lineCount === 2) {
    fontSize = 52;
    cubeScale = 0.54;
    letterSpacing = '0.02em';
  } else {
    fontSize = 44;
    cubeScale = 0.5;
    letterSpacing = '0.01em';
  }

  const lineHeight = fontSize * 1.38;
  const blockHeight = (lineCount - 1) * lineHeight + fontSize;
  const maxTextWidth = Math.max(...lines.map((l) => approxLineWidth(l, fontSize)));
  const textHalf = maxTextWidth / 2;

  const textCenterX = variant === 'brand' ? centerX + 56 : centerX;
  const cubeW = 363 * cubeScale;
  const cubeH = 306 * cubeScale;
  const gap = variant === 'brand' ? 40 : 32;
  let cubeX = textCenterX - textHalf - gap - cubeW;
  if (variant === 'brand') cubeX -= 28;
  cubeX = Math.max(40, cubeX);
  const cubeY = centerY - cubeH / 2;

  const firstBaseline =
    centerY - blockHeight / 2 + fontSize * 0.88;

  const textNodes = lines
    .map((line, i) => {
      const y = firstBaseline + i * lineHeight;
      return `<text x="${textCenterX}" y="${y}" text-anchor="middle" dominant-baseline="auto"
    font-family="${FONT}" font-weight="800" font-size="${fontSize}" letter-spacing="${letterSpacing}"
    fill="${FG}">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const aria = escapeXml(title);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <g transform="translate(${cubeX} ${cubeY}) scale(${cubeScale})">
    <g fill="${BG}" stroke="#333" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
${CUBE_INNER}
    </g>
  </g>
  ${textNodes}
</svg>`;
}