import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const BG = '#0f1621';
const ACCENT = '#86ade0';
const TEXT = '#dbe2eb';
const MUTED = '#8b98aa';
const RULE = '#253246';

// satori reads TTF/OTF/WOFF only, not WOFF2, so use the static .woff file.
let fontPromise: Promise<Buffer> | undefined;
function loadFont(): Promise<Buffer> {
  fontPromise ??= readFile(
    join(process.cwd(), 'node_modules/@fontsource/literata/files/literata-latin-600-normal.woff'),
  );
  return fontPromise;
}

type Node = { type: string; props: Record<string, unknown> };

function el(type: string, style: Record<string, unknown>, children?: Node | string | Array<Node | string>): Node {
  return { type, props: { style, children } };
}

export async function ogImage({ title, kicker }: { title: string; kicker?: string }): Promise<Uint8Array> {
  const font = await loadFont();
  const size = title.length > 70 ? 56 : title.length > 40 ? 64 : 72;

  const content: Array<Node | string> = [];
  if (kicker) {
    content.push(el('div', { fontSize: 30, color: ACCENT, marginBottom: 28 }, kicker));
  }
  content.push(
    el(
      'div',
      { fontSize: size, fontWeight: 600, color: TEXT, lineHeight: 1.15, maxWidth: 1000, display: 'flex' },
      title,
    ),
  );
  content.push(
    el(
      'div',
      { position: 'absolute', bottom: 64, left: 80, right: 80, display: 'flex', flexDirection: 'column' },
      [
        el('div', { display: 'flex', height: 2, backgroundColor: RULE, marginBottom: 24 }),
        el(
          'div',
          { display: 'flex', justifyContent: 'space-between', fontSize: 30 },
          [el('div', { display: 'flex', color: MUTED }, 'Lucca Lisciati-Ghazinia'), el('div', { display: 'flex', color: ACCENT }, 'luccalis.com')],
        ),
      ],
    ),
  );

  // satori adds padding and border on top of width/height: 1200 - 2*80 - 14 and 630 - 2*72.
  const root = el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      width: 1200 - 2 * 80 - 14,
      height: 630 - 2 * 72,
      backgroundColor: BG,
      borderLeft: `14px solid ${ACCENT}`,
      padding: '72px 80px',
    },
    content,
  );

  const svg = await satori(root as unknown as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [{ name: 'Literata', data: font, weight: 600, style: 'normal' }],
  });

  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
