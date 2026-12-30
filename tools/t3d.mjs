// 3D 模式點擊測試：node tools/t3d.mjs out.png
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
await page.evaluate(async () => { localStorage.clear(); const SL = Sango.SLG; SL.fast = true; SL.open(); SL.newGame('casual'); await SL.startChapter(0); SL.deploy(); SL.fast = false; });
await wait(1200);
async function clickTile(x, y) {
  const p = await page.evaluate((x, y) => Oath.S3.project(x, y, null), x, y);
  const box = await (await page.$('#slg-cv')).boundingBox();
  await page.mouse.click(box.x + p[0] / 960 * box.width, box.y + p[1] / 520 * box.height); await wait(400);
}
const g = await page.evaluate(() => { const u = Sango.SLG.state().units.find(u => u.id === 'graham'); return [u.x, u.y]; });
await clickTile(g[0], g[1]);
const sel = await page.evaluate(() => { const M = Sango.SLG.state(); return M.sel && M.sel.id; });
console.log(sel === 'graham' ? 'ok   3D click selects graham' : 'FAIL 3D click got ' + sel);
await clickTile(g[0] + 3, g[1]); await wait(1200);
const st = await page.evaluate(() => { const M = Sango.SLG.state(); return M.st + ' ' + (M.sel && M.sel.x + ',' + M.sel.y); });
console.log('after move:', st);
{ const box = await (await page.$('#slg-cv')).boundingBox(); const cx = box.x + box.width * .5, cy = box.y + box.height * .5;
  await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(cx - i * 25, cy - i * 6); await page.mouse.up();
  await page.mouse.move(cx, cy); await page.mouse.down({ button: 'right' }); for (let i = 1; i <= 10; i++) await page.mouse.move(cx + i * 20, cy); await page.mouse.up({ button: 'right' });
  await page.mouse.move(cx, cy); for (let i = 0; i < 3; i++) await page.mouse.wheel({ deltaY: -200 }); await wait(1200);
  const st2 = await page.evaluate(() => { const M = Sango.SLG.state(); return JSON.stringify(Oath.S3.user) + ' sel=' + (M.sel && M.sel.id) + ' st=' + M.st; });
  console.log('after drag:', st2); }
await page.screenshot({ path: process.argv[2] });
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok   no errors');
await b.close();
