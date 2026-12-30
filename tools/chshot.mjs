// 章節地圖截圖：node tools/chshot.mjs out.png 章節(0起) [滑鼠x,y]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1600, height: 880 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://local.test/index.html'); await wait(600);
await page.evaluate(async ch => { localStorage.clear(); const SL = Sango.SLG; SL.fast = true; SL.open(); SL.newGame('casual'); await SL.startChapter(ch); SL.deploy(); SL.fast = false; }, +process.argv[3]);
await wait(1500);
if (process.argv[4]) { const [x, y] = process.argv[4].split(',').map(Number); const box = await (await page.$('#slg-cv')).boundingBox(); await page.mouse.move(box.x + (x + .5) * box.width / 24, box.y + (y + .5) * box.height / 13); await wait(400); }
if (process.env.DBG) console.log(await page.evaluate(process.env.DBG));
await page.screenshot({ path: process.argv[2] });
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
await b.close();
