/**
 * Code 128 (set B) barcode as an SVG string. Every phone camera and USB barcode scanner reads it.
 * Used on slips so a scan opens the order straight away.
 */
const P = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231',
  '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131',
  '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211',
  '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214',
  '211232', '2331112',
];

/** Bar and space widths (in modules) for the text, start and stop codes included. */
export function code128Widths(text: string): number[] {
  const codes = [104]; // start B
  for (const ch of text) {
    const v = ch.charCodeAt(0) - 32;
    if (v < 0 || v > 94) throw new Error('Code128B: unsupported character');
    codes.push(v);
  }
  let sum = codes[0];
  for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103, 106);
  return codes.flatMap((c) => P[c].split('').map(Number));
}

export function code128Svg(text: string, opts: { height?: number; module?: number; quiet?: number } = {}): string {
  const h = opts.height ?? 44, m = opts.module ?? 2, q = opts.quiet ?? 10;
  const w = code128Widths(text);
  let x = q * m, bars = '';
  w.forEach((n, i) => { if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${n * m}" height="${h}"/>`; x += n * m; });
  const total = x + q * m;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${h}" width="${total}" height="${h}" shape-rendering="crispEdges"><rect width="${total}" height="${h}" fill="#fff"/><g fill="#000">${bars}</g></svg>`;
}
