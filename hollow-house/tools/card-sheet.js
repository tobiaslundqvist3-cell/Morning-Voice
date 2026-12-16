// Every card picture on one sheet: resource and risk rooms for each kind of house room, every puzzle,
// passage and underground form, the merchant, the hidden rooms, the guardian and the unmapped door.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 1200 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
  await p.evaluate(() => {
    document.body.innerHTML = '';
    const archs = Object.keys(ARCH_TRAITS);
    const list = [...archs.map(a => ({ type: 'resource', arch: a })), ...archs.map(a => ({ type: 'risk', arch: a })),
      ...['braziers', 'plates', 'altar'].map(z => ({ type: 'puzzle', puzzle: z, arch: 'study' })),
      ...['hall', 'nook', 'turn'].map(f => ({ type: 'passage', form: f, arch: 'library' })),
      ...['tunnel', 'traps', 'warren'].map(f => ({ type: 'under', form: f, arch: 'cellar' })),
      { type: 'merchant', arch: 'parlor' }, { type: 'vault', arch: 'parlor' }, { type: 'boss', arch: 'gallery' }, { type: 'final', arch: 'study' }];
    const cols = 9, sc = 3, cv = document.createElement('canvas'); cv.width = cols * 100 * sc; cv.height = Math.ceil(list.length / cols) * 132 * sc;
    const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false; cx.fillStyle = '#111'; cx.fillRect(0, 0, cv.width, cv.height);
    list.forEach((c, i) => { c.seed = 1234 + i * 77; const [k, kx] = makeCanvas(96, 128); drawCard(kx, c, 1.3); cx.drawImage(k, (i % cols) * 100 * sc, Math.floor(i / cols) * 132 * sc, 96 * sc, 128 * sc); });
    cv.style.cssText = 'width:' + cv.width / 2 + 'px'; document.body.appendChild(cv); document.body.style.margin = 0;
  });
  await p.waitForTimeout(100);
  await p.locator('canvas').screenshot({ path: S + 'card-sheet.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
