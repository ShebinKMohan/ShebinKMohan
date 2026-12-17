// JetBrains Mono, cut down to the characters a card actually uses and embedded
// as base64, because an SVG shown as a README image can't load outside files.
import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';

const FILES = {
  400: new URL('../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2', import.meta.url),
  700: new URL('../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2', import.meta.url),
};

const sources = new Map();
function source(weight) {
  if (!sources.has(weight)) sources.set(weight, readFile(FILES[weight]));
  return sources.get(weight);
}

// JetBrains Mono advance width is 600/1000 em.
export const charWidth = (fontSize) => fontSize * 0.6;

export async function fontFaceCss(chars) {
  const text = [...new Set(`${chars} `)].join('');
  let css = '';
  for (const weight of [400, 700]) {
    const sub = await subsetFont(await source(weight), text, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JBM';font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`;
  }
  return css;
}
