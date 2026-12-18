// Build-time only. Keep all gameplay out of the base layer.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || './tools/node_modules/playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseClipArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--demo-clip' && argv[i + 1]) return argv[i + 1];
    if (argv[i].startsWith('--demo-clip=')) return argv[i].slice(12);
  }
  return process.env.DEMO_CLIP || '';
}

function loadBrand() {
  const defaults = { badge: 'FAIRY', title: '主持终端', consoleTitle: 'FAIRY　/　主持终端' };
  for (const name of ['brand.local.json', 'brand.example.json']) {
    const file = path.join(__dirname, name);
    if (fs.existsSync(file)) {
      return { ...defaults, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    }
  }
  return defaults;
}

const eyePath = path.resolve(__dirname, '../assets/fairy-eye.svg');
if (!fs.existsSync(eyePath)) {
  throw new Error(`Missing static eye asset: ${eyePath}`);
}
const eye = fs.readFileSync(eyePath, 'utf8').trim();
const brand = loadBrand();
const clip = parseClipArg(process.argv.slice(2));
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const wave = repeat(
  39,
  (i) => '<i style="height:' + Math.round(3 + Math.abs(Math.sin(i * 7.1) * Math.cos(i * 0.21)) * 31) + 'px"></i>',
);

async function bake() {
  fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const markup =
      '<!doctype html><meta charset="UTF-8"><style>' +
      fs.readFileSync(path.join(__dirname, 'plate.css'), 'utf8') +
      '</style>' +
      '<body class="c1"><div class="top bar"><div class="brand"><b>' +
      escapeHtml(brand.badge) +
      '</b><strong>' +
      escapeHtml(brand.title) +
      '</strong></div></div>' +
      '<div class="game"></div><div class="inventory bar"></div><div class="queue bar"></div>' +
      '<section class="console bar"><div class="header"><em></em>' +
      escapeHtml(brand.consoleTitle) +
      '</div>' +
      '<div class="dial"><i></i><u></u><div class="eye">' +
      eye +
      '</div></div><div class="wave">' +
      wave +
      '</div></section>';
    await p.setContent(markup);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, 'build/plate.png') });

    // Optional: the demo strip alone uses a local, caller-supplied clip.
    let icons = '';
    if (clip && fs.existsSync(clip)) {
      const frame = execFileSync('ffmpeg', [
        '-v',
        'error',
        '-ss',
        '95.5',
        '-i',
        clip,
        '-vf',
        'crop=350:60:140:558',
        '-frames:v',
        '1',
        '-c:v',
        'png',
        '-f',
        'image2pipe',
        '-',
      ]);
      icons = repeat(
        5,
        (i) =>
          '<div style="height:62px;width:62px;border-radius:8px;overflow:hidden;position:relative">' +
          '<img src="data:image/png;base64,' +
          frame.toString('base64') +
          '" style="position:absolute;transform-origin:0 0;transform:scale(1.2);left:-' +
          (7 + 67.5 * i) * 1.2 +
          'px;top:-5px"></div>',
      );
    }
    await p.setContent('<body style="margin:0">' + icons);
    await p.screenshot({ path: path.join(__dirname, 'build/demo.png'), clip: { x: 0, y: 0, width: 62, height: 310 }, omitBackground: true });
    fs.writeFileSync(path.join(__dirname, 'build/skin.h'), '#define HAS_LOOT ' + Number(Boolean(icons)) + '\n');
  } finally {
    await browser.close();
  }
}

bake().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
