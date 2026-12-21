import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const svgPath = path.resolve('public/favicon.svg');
const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

const svgContent = fs.readFileSync(svgPath, 'utf8');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const executablePath = findBrowserExecutable();
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
});

try {
  const page = await browser.newPage();

  const targets = [
    { file: 'icon-192.png', size: 192, paddingPct: 0, rounded: true },
    { file: 'icon-512.png', size: 512, paddingPct: 0, rounded: true },
    { file: 'icon-maskable-512.png', size: 512, paddingPct: 16, rounded: false },
    { file: 'apple-touch-icon.png', size: 180, paddingPct: 6, rounded: false },
  ];

  for (const t of targets) {
    await page.setViewportSize({ width: t.size, height: t.size });
    const bgStyle =
      t.rounded
        ? 'background: transparent;'
        : 'background: linear-gradient(135deg, #0284c7 0%, #0d9488 100%);';
    const innerSize = Math.round(t.size * (1 - (t.paddingPct * 2) / 100));

    await page.setContent(`
      <!doctype html>
      <html>
        <body style="margin:0;width:${t.size}px;height:${t.size}px;display:flex;align-items:center;justify-content:center;${bgStyle}">
          <div style="width:${innerSize}px;height:${innerSize}px;">
            ${svgContent.replace('<svg ', '<svg width="100%" height="100%" ')}
          </div>
        </body>
      </html>
    `);

    await page.screenshot({
      path: path.join(outDir, t.file),
      omitBackground: t.rounded,
    });
    console.log(`Generated ${t.file} (${t.size}x${t.size})`);
  }
} finally {
  await browser.close();
}
