// 交戰動作連拍：node tools/anim3d.mjs outdir [terr] [startMs] [frames] [stepMs] [speed]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = 'C:/pixellab/dawn-oath';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1600, height: 900 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://local.test/index.html'); await wait(600);
const terr = process.argv[3] || 'plain', night = false;
await page.evaluate(async (terr, night, sp) => {
  localStorage.clear(); const SL = Sango.SLG; SL.fast = true; SL.open(); SL.newGame('casual'); await SL.startChapter(0); SL.deploy(); SL.fast = false;
  const M = SL.state(), Du = Sango.Duel; const pk = (l, low) => l.map(u => ({ g: u.g, load: u.load, hp: low ? Math.round(u.max * .12) : u.hp, max: u.max, ref: u }));
  const A = M.units.filter(u => u.side === 0), B = M.units.filter(u => u.side === 1).slice(0, 3);
  Du.skirmish({ A: pk(A), B: pk(B, true), terr, title: 'test', time: 16, defSide: 1, defMul: 1, instant: false, speed: sp, night }, () => {});
  Sango.Duel.Q.speed = sp;
}, terr, night, +(process.argv[8] || .5));
await wait(+(process.argv[5] || 1500));
let crop = null;
if (process.env.KILL) crop = await page.evaluate(() => { const Q = Sango.Duel.Q; const u = Q.units.find(v => v.side === 1 && v.hp > 0); u.hp = 0; u.dead = 1; u.dieDir = 1; u.dieBig = true; u.hitT = Q.t; u.hitDir = 1; return [u.x, u.y]; });
console.log('crop', JSON.stringify(crop));
const n = +(process.argv[6] || 12), st = +(process.argv[7] || 120);
for (let i = 0; i < n; i++) { await page.screenshot({ path: process.argv[2] + '/f' + String(i).padStart(2, '0') + '.png' }); await wait(st); }
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
await b.close();
