// 介面截圖：node tools/uishot.mjs outdir  → prep.png / info.png / grow.png
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..'), out = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1440, height: 800 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://local.test/index.html'); await wait(600);
await page.evaluate(async () => { localStorage.clear(); const SL = Sango.SLG; SL.fast = true; SL.open(); SL.newGame('casual'); await SL.startChapter(0); });
await wait(300); await page.screenshot({ path: out + '/prep.png' });
await page.evaluate(() => { Sango.SLG.deploy(); Sango.SLG.fast = false; }); await wait(1800);
const box = await (await page.$('#slg-cv')).boundingBox();
await page.mouse.move(box.x + 2.5 * box.width / 24, box.y + 10.5 * box.height / 13); await wait(300);
await page.screenshot({ path: out + '/info.png' });
await page.evaluate(() => { const SL = Sango.SLG; SL.save().anim = false; });
for (let i = 0; i < 30; i++) {
  if (await page.evaluate(() => !!document.querySelector('.sgrow'))) break;
  await page.evaluate(() => { const t = document.querySelector('#slg-talk'); if (t) t.click(); });
  const busy = await page.evaluate(() => Sango.SLG.state().busy || Sango.SLG.state().phase); if (!busy) page.evaluate(() => Sango.SLG.botTurn());
  await wait(400);
}
await page.screenshot({ path: out + '/grow.png' });
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
await b.close();
