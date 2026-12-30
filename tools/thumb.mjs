// 大廳縮圖：node tools/thumb.mjs out.jpg [title.png]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 960, height: 540 });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://local.test/index.html'); await wait(700);
if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
await page.evaluate(async (ch) => {
  localStorage.clear(); const SL = Sango.SLG; SL.fast = true; SL.open(); SL.newGame('casual');
  await SL.startChapter(ch); SL.deploy(); SL.fast = false;
}, +(process.env.CH || 0));
await wait(1500);
const zy = await page.evaluate(() => { const u = Sango.SLG.state().units.find(u => u.id === 'tia'); return Oath.S3 && Oath.S3.on() ? Oath.S3.project(u.x, u.y, null) : [(u.x + .5) * 40, (u.y + .5) * 40]; });
const box = await (await page.$('#slg-cv')).boundingBox();
await page.mouse.click(box.x + zy[0] / 960 * box.width, box.y + zy[1] / 520 * box.height); await wait(2200);
await page.evaluate(() => { document.getElementById('slg-info').innerHTML = ''; });
await page.screenshot({ path: process.argv[2], type: 'jpeg', quality: 88 });
await b.close();
