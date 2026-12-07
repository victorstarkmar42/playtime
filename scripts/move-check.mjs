// Browser check for the move from GitHub Pages to Firebase Hosting: the old address shows the notice,
// its button carries the progress in the link, and the new address imports it and cleans the URL.
// The old address is the local preview with ?e2e-oldhome (Chrome forces https on *.github.io);
// NEW_URL: the Firebase address (or a preview channel) to land on.
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const NEW_URL = process.env.NEW_URL ?? 'https://playhour-app.web.app/';
const OLD_URL = (process.env.APP_URL ?? 'http://localhost:4390/') + '?e2e&e2e-oldhome';
const problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--mute-audio'],
});

// 1. Old address: a child with progress
const old = await browser.newPage();
old.on('pageerror', (e) => problems.push(`old pageerror: ${e.message}`));
await old.goto(OLD_URL, { waitUntil: 'networkidle0' });
await old.evaluate(() => localStorage.clear());
await old.reload({ waitUntil: 'networkidle0' });
await old.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Empezar'))?.click());
await sleep(400);
await old.evaluate(() => {
  const p = JSON.parse(localStorage.getItem('pym-progress') ?? '{}');
  p.dots = 77;
  localStorage.setItem('pym-progress', JSON.stringify(p));
  localStorage.setItem('pym-syl-families', JSON.stringify({ t: 6 }));
});
await old.evaluate(() => window.__pymShow('home'));
await sleep(500);
const notice = await old.evaluate(() => document.querySelector('.install.moved')?.textContent ?? '');
if (!notice.includes('nueva dirección')) problems.push(`old: no move notice (${notice.slice(0, 40)})`);
await old.screenshot({ path: 'e2e-shots/move-1-old.png' });
await old.setRequestInterception(true);
let target = '';
old.on('request', (req) => {
  if (req.isNavigationRequest() && !req.url().startsWith(OLD_URL.split('?')[0])) {
    target = req.url();
    req.abort();
  } else req.continue();
});
await old.evaluate(() => [...document.querySelectorAll('.install.moved button')][0]?.click());
await sleep(800);
if (!target.includes('#traer=')) problems.push(`old: button did not carry the data (${target.slice(0, 60)})`);

// 2. New address, fresh browser profile: lands, imports, cleans the URL
const ctx = await browser.createBrowserContext();
const neu = await ctx.newPage();
neu.on('pageerror', (e) => problems.push(`new pageerror: ${e.message}`));
neu.on('console', (m) => m.type() === 'error' && problems.push(`new console: ${m.text()}`));
await neu.goto(NEW_URL.replace(/\/$/, '') + '/' + target.slice(target.indexOf('#')), { waitUntil: 'networkidle0' });
await sleep(1500);
const after = await neu.evaluate(() => ({
  hash: location.hash,
  dots: JSON.parse(localStorage.getItem('pym-progress') ?? '{}').dots,
  fam: localStorage.getItem('pym-syl-families'),
  notice: !!document.querySelector('.install.moved'),
}));
if (after.hash) problems.push(`new: hash not cleaned (${after.hash.slice(0, 20)})`);
if (after.dots !== 77) problems.push(`new: progress not imported (${after.dots})`);
if (after.fam !== '{"t":6}') problems.push(`new: families not imported (${after.fam})`);
if (after.notice) problems.push('new: shows the move notice');
await neu.screenshot({ path: 'e2e-shots/move-2-new.png' });
console.log('carried', target.length, 'chars; imported dots', after.dots);
await browser.close();
console.log(problems.length ? problems.join('\n') : 'No console errors or problems.');
process.exit(problems.length ? 1 : 0);
