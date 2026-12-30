// 截圖：node tools/shot.mjs page.html out.png [width] [fullPage]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const [, , pg, out, wd, full] = process.argv;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: +(wd || 1280), height: 900 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname));
  r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
await page.goto('http://local.test/' + pg); await new Promise(r => setTimeout(r, 600));
if (process.argv[6]) await page.evaluate(sel => document.querySelector(sel).scrollIntoView(), process.argv[6]);
await page.screenshot({ path: out, fullPage: full === '1' });
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
await b.close();
