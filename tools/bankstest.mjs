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
// 第五章：班克斯若還沒加入，第 2 回合會加入；若第一章已經加入，就不會多出第二個班克斯
for (const had of [false, true]) {
  const r = await page.evaluate(async had => {
    localStorage.clear(); const SL = Sango.SLG; SL.fast = true; Sango.Duel.fast = true; SL.open(); const SV = SL.newGame('casual'); SV.anim = false;
    if (had) SV.roster.push(JSON.parse(JSON.stringify(SV.roster[1])), null) && (SV.roster[3].id = 'banks') && SV.roster.pop();
    await SL.startChapter(4); SL.deploy();
    for (let i = 0; i < 80 && SL.state().turn < 2; i++) { if (!SL.state().busy && SL.state().phase === 0) SL.enemyPhase(); document.querySelectorAll('#slg-talk').forEach(e => e.click()); await new Promise(r => setTimeout(r, 100)); }
    for (let i = 0; i < 40; i++) { document.querySelectorAll('#slg-talk').forEach(e => e.click()); await new Promise(r => setTimeout(r, 50)); }
    return { turn: SL.state().turn, banks: SL.state().units.filter(u => u.side === 0 && u.id === 'banks').length, roster: SV.roster.filter(r => r.id === 'banks').length };
  }, had);
  console.log(r.banks === 1 && r.roster === 1 ? 'ok  ' : 'FAIL', 'had=' + had, JSON.stringify(r));
}
await b.close();
