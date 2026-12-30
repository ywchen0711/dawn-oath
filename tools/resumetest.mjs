// 晨曦誓約（戰棋）測試：node tools/slgtest.mjs [截圖資料夾] [每章最多重試次數]
// 開標題 → 新遊戲 → 出陣準備 → 第一回合點選／移動／攻擊 → 交戰動畫 → 其餘由自動 AI 打完五章
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null, tries = +(process.argv[3] || 4);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 800 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800); await page.evaluate(() => { Oath.view3d = false; });
await ev(() => localStorage.removeItem('oath-slg'));
ok(await ev(() => !!document.getElementById('btn-slg')), 'title has 開始戰役 button');
// 讀檔回歸測試：出陣 → 重新整理 → 「繼續中斷的戰鬥」→ 點我方角色要能選到
await page.click('#btn-slg'); await wait(300); await page.click('[data-a=new-casual]'); await wait(300);
for (let i = 0; i < 20 && await ev(() => !!document.getElementById('slg-talk')); i++) { await page.click('#slg-talk'); await wait(60); }
await page.click('[data-a=deploy]'); await wait(1600);
console.log('sus saved', await ev(() => !!localStorage.getItem('oath-slg2-sus')));
await page.reload(); await wait(800); await ev(() => { Oath.view3d = false; });
await page.click('#btn-slg'); await wait(300); await page.click('[data-a=resume]'); await wait(500);
const cv = await page.$('#slg-cv'), box = await cv.boundingBox();
const gy = await ev(() => { const u = Sango.SLG.state().units.find(u => u.id === 'graham'); return [u.x, u.y]; });
await page.mouse.click(box.x + (gy[0] + .5) * box.width / 24, box.y + (gy[1] + .5) * box.height / 13); await wait(100);
const st = await ev(() => { const M = Sango.SLG.state(); return { turn: M.turn, busy: M.busy, st: M.st, sel: M.sel && M.sel.id }; });
console.log(st.sel === 'graham' ? 'ok   resume then click selects unit ' + JSON.stringify(st) : 'FAIL resume ' + JSON.stringify(st));
await b.close();
