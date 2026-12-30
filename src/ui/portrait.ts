/** L'image du portrait : une page de registre, écrite avec les mots affichés, donc dans la langue du joueur. */
export interface Sheet { name: string; under: string; told: string; count: string; rows: { what: string; names: string }[]; foot: string; /** Celle de la page. */ font: string }
export const SHEET = { w: 1080, pad: 72, line: 40, small: 30, art: 300, col: 330 } as const;
const INK = '#211913', SOFT = '#51412f', RULE = '#a99c80', PAPER = '#cfc5ad', OXIDE = '#7f2712';

/** Coupe un texte en lignes qui tiennent dans `width`. Un mot trop long garde sa ligne à lui. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = []; let line = '';
  for (const word of text.split(' ').filter(Boolean)) { const next = line ? `${line} ${word}` : word; if (line && measure(next) > width) { out.push(line); line = word; } else line = next; }
  return line ? [...out, line] : out;
}
/** Dessine la page. La hauteur suit ce qu'il y a à dire. */
export function drawSheet(s: Sheet, arms: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number } | null, canvas: HTMLCanvasElement = document.createElement('canvas')): HTMLCanvasElement {
  const { w, pad, line, small, art, col } = SHEET, c = canvas.getContext('2d')!, wide = w - 2 * pad;
  const font = (px: number, style = ''): void => { c.font = `${style} ${px}px ${s.font}`.trim(); }, fit = (t: string, width: number): string[] => wrap(t, width, (x) => c.measureText(x).width);
  font(66, '600'); const title = fit(s.name, wide - art); font(small, 'italic'); const told = fit(s.told, wide - art); font(small + 2); const rows = s.rows.map((r) => ({ what: r.what, lines: fit(r.names, wide - col) }));
  const head = Math.max(art, title.length * 72 + 48 + told.length * line + 30), h = Math.ceil(pad + head + 40 + rows.reduce((n, r) => n + Math.max(1, r.lines.length) * line + 28, 0) + 170);
  canvas.width = w; canvas.height = h;
  c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.strokeStyle = RULE; c.lineWidth = 2; c.strokeRect(pad / 2, pad / 2, w - pad, h - pad); c.textBaseline = 'alphabetic';
  if (arms) { const iw = arms.naturalWidth || art, ih = arms.naturalHeight || art, k = Math.min(art / iw, art / ih); c.drawImage(arms, w - pad - (art + iw * k) / 2, pad + (head - ih * k) / 2, iw * k, ih * k); }
  let y = pad; const write = (t: string, x: number, color: string): void => { c.fillStyle = color; c.fillText(t, x, y); };
  font(66, '600'); for (const t of title) { y += 72; write(t, pad, INK); }
  font(small + 2); y += 46; write(s.under, pad, SOFT); font(small, 'italic'); for (const t of told) { y += line; write(t, pad, SOFT); }
  y = pad + head + 40;
  for (const r of rows) {
    c.fillStyle = RULE; c.fillRect(pad, y, wide, 2); const top = y; y += line + 4; font(small, 'italic'); write(r.what, pad, SOFT); font(small + 2);
    r.lines.forEach((t, i) => { if (i) y += line; write(t, pad + col, INK); }); y = top + Math.max(1, r.lines.length) * line + 28;
  }
  c.fillStyle = RULE; c.fillRect(pad, y, wide, 2); y += 56; font(small + 2, '600'); write(s.count, pad, OXIDE); y += 44; font(26); write(s.foot, pad, SOFT);
  return canvas;
}
