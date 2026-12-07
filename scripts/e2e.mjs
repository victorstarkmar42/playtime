// Browser check: walks onboarding → gallery → dots → reveal → colour → album → parents at phone, tablet and laptop sizes.
// Run `npm run build && npm run preview` first, then `npm run e2e`. Screenshots go to ./e2e-shots.
import puppeteer from 'puppeteer-core';

import { mkdirSync } from 'node:fs';
const OUT = process.argv[2] ?? 'e2e-shots';
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = (process.env.APP_URL ?? 'http://localhost:4390/') + '?e2e';
const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'phone-land', width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'tablet', width: 1194, height: 834, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  { name: 'laptop', width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const problems = [];
for (const vp of VIEWPORTS) {
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && problems.push(`[${vp.name}] console: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  await page.setViewport(vp);
  // Silent run: the voice still runs (and fires its events) but at volume 0
  await page.evaluateOnNewDocument(() => {
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => { u.volume = 0; speak(u); };
  });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('punto-y-magia'); });
  await page.reload({ waitUntil: 'networkidle0' });
  const shot = (n) => page.screenshot({ path: `${OUT}/${vp.name}-${n}.png` });
  const tap = async (x, y) => (vp.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const clickSel = async (sel) => {
    const ok = await page.evaluate((s) => { const el = document.querySelector(s); el?.click(); return !!el; }, sel);
    if (!ok) problems.push(`[${vp.name}] not found: ${sel}`);
    await sleep(250);
  };
  const clickText = async (sel, text) => {
    const ok = await page.evaluate((s, t) => { const el = [...document.querySelectorAll(s)].find((e) => e.textContent.includes(t)); if (el) el.click(); return !!el; }, sel, text);
    if (!ok) problems.push(`[${vp.name}] not found: ${sel} "${text}"`);
    await sleep(250);
  };

  await shot('1-onboarding');
  await clickText('button', 'Empezar');
  await shot('2-home');
  await clickText('.tile', 'Unir puntos');
  await shot('3-pick');
  /** Connects every dot of the drawing on screen (after one wrong touch) and returns the revealed title. */
  const solve = async (tag) => {
    const dots = await page.evaluate(() => window.__pymDots());
    await tap(dots[3][0], dots[3][1]);
    await sleep(120);
    for (let i = 0; i < dots.length; i++) {
      await tap(dots[i][0], dots[i][1]);
      await sleep(40);
      if (tag && i === Math.floor(dots.length / 2)) await shot(`${tag}-half`);
    }
    await sleep(1800);
    const progressText = await page.evaluate(() => document.querySelector('.prog span')?.textContent);
    const title = await page.evaluate(() => document.querySelector('.prompt')?.textContent);
    console.log(vp.name, 'dots', dots.length, 'progress', progressText, 'title', title);
    return title;
  };
  // pick "Auto" by name to exercise a free-form outline
  await clickSel('.pick-card[data-key="auto"]');
  await sleep(400);
  await shot('4-dots-start');
  await solve('5-dots');
  await shot('6-revealed');
  await clickText('button', '¡A colorear!');
  const box = await page.evaluate(() => { const r = document.querySelector('.stage canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.5);
  await page.mouse.down();
  for (let k = 0; k <= 20; k++) await page.mouse.move(box.x + box.w * (0.3 + k * 0.02), box.y + box.h * (0.5 + Math.sin(k / 3) * 0.1));
  await page.mouse.up();
  await clickText('.swatch', '');
  await shot('7-color');
  await clickText('button', 'Guardar');
  await sleep(500);
  await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
  await sleep(300);
  await clickText('.tile', 'Mi álbum');
  await sleep(500);
  const albumCount = await page.evaluate(() => document.querySelectorAll('.agrid figure').length);
  console.log(vp.name, 'album items', albumCount);
  await shot('8-album');
  // words: the revealed car must bring its words, each with ES and EN buttons
  await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
  await sleep(300);
  await clickText('.tile', 'Palabras');
  await sleep(300);
  const tabs = await page.evaluate(() => document.querySelectorAll('.wtab').length);
  if (tabs < 10) problems.push(`[${vp.name}] words has ${tabs} sections`);
  await clickText('.wtab', 'Animales');
  await shot('8b-words-animals');
  await clickText('.wtab', 'De tus dibujos');
  const words = await page.evaluate(() => ({ cards: document.querySelectorAll('.wcard').length, en: [...document.querySelectorAll('.wbtn.en')].map((b) => b.textContent) }));
  if (!words.en.some((t) => t.includes('car'))) problems.push(`[${vp.name}] words screen lacks "car"`);
  console.log(vp.name, 'word cards', words.cards);
  await shot('8b-words');
  // age: change it from the home screen without the parents' gate
  await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
  await sleep(300);
  await clickSel('.hset');
  await shot('8c-home-age');
  await clickText('.agepick button', '7–9');
  const age = await page.evaluate(() => JSON.parse(localStorage.getItem('pym-settings')).age);
  if (age !== '7-9') problems.push(`[${vp.name}] age did not change (${age})`);
  // games: tic-tac-toe against the computer (age is 7–9 now: hard level) and two players
  const goGames = async () => {
    await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
    await sleep(300);
    await clickText('.tile', 'Juegos');
  };
  await goGames();
  await shot('12-games');
  await clickText('.gcard', 'Gato');
  await shot('12-gato-modes');
  for (const m of ['Contra Robi', 'Dos jugadores']) {
    await clickText('.gmode', m);
    for (let k = 0; k < 12; k++) {
      const st = await page.evaluate(() => document.querySelector('.gstatus')?.textContent ?? '');
      if (/Ganó|Empate/.test(st)) break;
      await page.evaluate(() => [...document.querySelectorAll('.gcell')].find((b) => !b.disabled)?.click());
      await sleep(900);
    }
    const st = await page.evaluate(() => document.querySelector('.gstatus')?.textContent ?? '');
    console.log(vp.name, 'gato', m, '→', st);
    if (!/Ganó|Empate/.test(st)) problems.push(`[${vp.name}] gato (${m}) did not finish: ${st}`);
    await shot(`12-gato-${m === 'Dos jugadores' ? 'two' : 'cpu'}`);
    await clickText('button', 'Cambiar jugadores');
  }
  // guess the word, for each age: pick the picture / pick the word / spell (brute force on the tiles)
  for (const [age, label] of [['3-4', '3–4'], ['5-6', '5–6'], ['7-9', '7–9']]) {
    await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
    await sleep(300);
    await clickSel('.hset');
    await clickText('.agepick button', label);
    await clickText('.tile', 'Juegos');
    await clickText('.gcard', 'Adivina');
    for (let round = 0; round < 5; round++) {
      await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const title = document.querySelector('.ghead h2')?.firstChild?.textContent ?? '';
        const pics = [...document.querySelectorAll('.gopt.pic')];
        if (pics.length) {
          const want = title.replace('Busca: ', '');
          (pics.find((b) => b.getAttribute('aria-label') === want) ?? pics[0]).click();
          return;
        }
        const words = [...document.querySelectorAll('.gopt.word')];
        if (words.length) {
          for (const b of words) {
            if (document.querySelector('.guess.right')) return;
            b.click();
            await wait(60);
          }
          return;
        }
        for (let guard = 0; guard < 200 && !document.querySelector('.guess.right'); guard++) {
          const filled = document.querySelectorAll('.gslot.full').length;
          for (const t of document.querySelectorAll('.gtile:not(.used)')) {
            t.click();
            if (document.querySelectorAll('.gslot.full').length > filled) break;
          }
        }
      });
      if (round === 0) await shot(`13-guess-${age}`);
      await sleep(2100);
    }
    const end = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    console.log(vp.name, 'guess', age, '→', end.slice(0, 60));
    if (!end.includes('de 5')) problems.push(`[${vp.name}] guess ${age} did not finish`);
  }
  await shot('13-guess-end');
  // math, abacus, maze, sudoku and crossword, for the oldest and (tablet) the youngest age
  const setAge = async (label) => {
    await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
    await sleep(300);
    await clickSel('.hset');
    await clickText('.agepick button', label);
  };
  const openGame = async (name) => {
    await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
    await sleep(300);
    await clickText('.tile', 'Juegos');
    await clickText('.gcard', name);
    await sleep(300);
  };
  for (const label of vp.name === 'tablet' ? ['7–9', '3–4'] : ['7–9']) {
    await setAge(label);
    const tag = label === '7–9' ? '79' : '34';
    // Cuentas: pick a kind if offered, then try options until right, 5 times
    await openGame('Cuentas');
    await page.evaluate(() => document.querySelector('.mkind')?.click());
    await sleep(300);
    await shot(`14-math-${tag}`);
    for (let r = 0; r < 5; r++) {
      await page.evaluate(async () => {
        for (const b of document.querySelectorAll('.mopt')) {
          if (document.querySelector('.mathg.right')) return;
          b.click();
          await new Promise((res) => setTimeout(res, 50));
        }
      });
      await sleep(1700);
    }
    const mathEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!mathEnd.includes('de 5')) problems.push(`[${vp.name}] math ${tag} did not finish`);
    // Ábaco: read the target and set it
    await openGame('Ábaco');
    for (let r = 0; r < 5; r++) {
      await page.evaluate(() => {
        const target = +document.querySelector('.ghead h2').firstChild.textContent.replace(/\D/g, '');
        const rows = [...document.querySelectorAll('.awire')];
        const want = rows.length === 3 ? [Math.floor(target / 100), Math.floor(target / 10) % 10, target % 10] : rows.length === 2 ? [Math.min(10, target), Math.max(0, target - 10)] : [target];
        want.forEach((v, i) => {
          if (v > 0) document.querySelectorAll('.awire')[i].querySelectorAll('.bead')[v - 1].click();
        });
        [...document.querySelectorAll('.abottom button')].find((b) => b.textContent.includes('Listo'))?.click();
      });
      if (r === 0) await shot(`14-abacus-${tag}`);
      await sleep(1900);
    }
    const abEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!abEnd.includes('5 de 5')) problems.push(`[${vp.name}] abacus ${tag}: ${abEnd.slice(0, 40)}`);
    // Laberinto: follow the way out with the arrow buttons
    await openGame('Laberinto');
    await shot(`14-maze-${tag}`);
    await page.evaluate(async () => {
      const path = window.__pymMaze();
      const w = path.length > 1 ? null : 0;
      for (let i = 1; i < path.length; i++) {
        const d = path[i] - path[i - 1];
        const dir = d === 1 ? 1 : d === -1 ? 3 : d > 0 ? 2 : 0;
        document.querySelector(`.marrow.a${dir}`).click();
        await new Promise((res) => setTimeout(res, 20));
      }
      return w;
    });
    await sleep(300);
    const mz = await page.evaluate(() => document.querySelector('.mazeg .gstatus').textContent);
    if (!mz.includes('Llegaste')) problems.push(`[${vp.name}] maze ${tag}: ${mz}`);
    await shot(`14-maze-${tag}-done`);
    // Sudoku: for every gap, try each symbol
    await openGame('Sudoku');
    await shot(`14-sudoku-${tag}`);
    await page.evaluate(() => {
      for (let guard = 0; guard < 60; guard++) {
        const gap = [...document.querySelectorAll('.scell')].find((c) => !c.disabled && !c.textContent && !c.querySelector('svg'));
        if (!gap) return;
        gap.click();
        const before = document.querySelectorAll('.scell svg').length + [...document.querySelectorAll('.scell')].filter((c) => c.textContent).length;
        for (const b of document.querySelectorAll('.spick')) {
          b.click();
          const now = document.querySelectorAll('.scell svg').length + [...document.querySelectorAll('.scell')].filter((c) => c.textContent).length;
          if (now > before) break;
        }
      }
    });
    const sd = await page.evaluate(() => document.querySelector('.sudokug .gstatus').textContent);
    if (!sd.includes('Resuelto')) problems.push(`[${vp.name}] sudoku ${tag}: ${sd}`);
    await shot(`14-sudoku-${tag}-done`);
    // Crucigrama: keep typing letters until each cell fills
    await openGame('Crucigrama');
    await shot(`14-cross-${tag}`);
    await page.evaluate(() => {
      for (let guard = 0; guard < 80; guard++) {
        const filled = () => [...document.querySelectorAll('.ccell')].filter((c) => c.lastChild?.nodeType === 3).length;
        if (document.querySelector('.crossg .gstatus').textContent.includes('completo')) return;
        const before = filled();
        for (const k of document.querySelectorAll('.ckeys .gtile')) {
          k.click();
          if (filled() > before) break;
        }
      }
    });
    const cr = await page.evaluate(() => document.querySelector('.crossg .gstatus').textContent);
    if (!cr.includes('completo')) problems.push(`[${vp.name}] crossword ${tag}: ${cr}`);
    await shot(`14-cross-${tag}-done`);
    // Letras: play 5 rounds by trying every choice, then open the alphabet
    await openGame('Letras');
    await clickText('.gmode', 'Jugar');
    for (let r = 0; r < 5; r++) {
      await sleep(300);
      if (r === 1) await shot(`14-letters-${tag}`);
      await page.evaluate(() => {
        for (const o of document.querySelectorAll('.lopt, .ltile.tap')) {
          if (document.querySelector('.lettersg.right')) break;
          o.click();
        }
      });
      await sleep(2300);
    }
    const lt = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!lt.includes('de 5')) problems.push(`[${vp.name}] letters ${tag}: ${lt.slice(0, 40)}`);
    await clickText('.gend button', 'Abecedario');
    const abc = await page.evaluate(() => document.querySelectorAll('.acard').length);
    if (abc < 26) problems.push(`[${vp.name}] alphabet has ${abc} letters`);
    await shot(`14-abc-${tag}`);
    console.log(vp.name, tag, 'letters', lt.slice(0, 14), 'abc', abc);
    // Trazos de luz: follow the heart with the pointer
    await page.evaluate(() => localStorage.removeItem('pym-trace-done'));
    await openGame('Trazos de luz');
    await clickSel('.tpick-card[data-id="corazon"]');
    await sleep(300);
    const traceAll = async () => {
      for (const s of await page.evaluate(() => window.__pymTrace())) {
        await page.mouse.move(s[0][0], s[0][1]);
        await page.mouse.down();
        for (const p of s) await page.mouse.move(p[0] + 2, p[1] + 2, { steps: 2 });
        await page.mouse.up();
      }
    };
    await traceAll();
    await sleep(300);
    // the heart asks to be touched so it beats
    const tr = await page.evaluate(() => document.querySelector('.tstatus')?.textContent ?? '');
    const heartPts = await page.evaluate(() => window.__pymBonus());
    if (!tr.includes('corazón') || heartPts.length !== 1) problems.push(`[${vp.name}] trace ${tag}: ${tr} (${heartPts.length})`);
    await shot(`14-trace-heart-${tag}`);
    for (const q of heartPts) await tap(q[0], q[1]);
    await sleep(400);
    const tr2 = await page.evaluate(() => document.querySelector('.tstatus')?.textContent ?? '');
    if (!tr2.includes('Lo lograste')) problems.push(`[${vp.name}] trace heart tap ${tag}: ${tr2}`);
    await sleep(2700);
    await shot(`14-trace-${tag}`);
    // the finish card offers the next shape not done yet; the star asks to touch and count its 5 points
    const card1 = await page.evaluate(() => ({ on: !document.querySelector('.tdone').hidden, next: document.querySelector('.tnext')?.textContent ?? '', stars: document.querySelectorAll('.tdone-stars .on').length }));
    if (!card1.on || !card1.next.includes('Estrella') || card1.stars !== 3) problems.push(`[${vp.name}] trace card ${tag}: ${JSON.stringify(card1)}`);
    await clickSel('.tnext');
    await sleep(400);
    await traceAll();
    await sleep(300);
    const pts = await page.evaluate(() => window.__pymBonus());
    if (pts.length !== 5) problems.push(`[${vp.name}] trace star bonus ${tag}: ${pts.length} points`);
    await shot(`14-trace-bonus-${tag}`);
    for (const q of pts) {
      await tap(q[0], q[1]);
      await sleep(150);
    }
    await sleep(2900);
    const card2 = await page.evaluate(() => ({ on: !document.querySelector('.tdone').hidden, head: document.querySelector('.tdone h3')?.textContent ?? '', next: document.querySelector('.tnext')?.textContent ?? '' }));
    if (!card2.on || !card2.next) problems.push(`[${vp.name}] trace card after counting ${tag}: ${JSON.stringify(card2)}`);
    await shot(`14-trace-done-${tag}`);
    // back to the list: two figures done, with their stars
    await clickText('.tdone button', 'Elegir otra');
    await sleep(300);
    const prog = await page.evaluate(() => ({ count: document.querySelector('.tpick .tcount')?.textContent ?? '', stars: document.querySelectorAll('.tpick-card .tstars').length, cont: document.querySelector('.tcont')?.textContent ?? '' }));
    if (!prog.count.startsWith('2 de') || prog.stars !== 2 || !prog.cont.startsWith('Continuar')) problems.push(`[${vp.name}] trace progress ${tag}: ${JSON.stringify(prog)}`);
    await shot(`14-trace-list-${tag}`);
    // Destapa el dibujo: rub the paper until the drawing shows
    await openGame('Destapa');
    const rv = await page.evaluate(() => { const x = window.__pymReveal(); return [x.left, x.top, x.width, x.height]; });
    for (let y = 0.05; y < 1; y += 0.1) {
      await page.mouse.move(rv[0] + 4, rv[1] + rv[3] * y);
      await page.mouse.down();
      await page.mouse.move(rv[0] + rv[2] - 4, rv[1] + rv[3] * y, { steps: 10 });
      await page.mouse.up();
    }
    await sleep(800);
    if (await page.evaluate(() => document.querySelector('.rv-actions').hidden)) problems.push(`[${vp.name}] reveal ${tag} did not finish`);
    await shot(`14-reveal-${tag}`);
    // Pinta por números: paint every area with its own paint
    await openGame('Pinta por números');
    await clickSel('.pick-card[data-key="momu"]');
    await sleep(400);
    for (let guard = 0; guard < 300; guard++) {
      const st = await page.evaluate(() => window.__pymPaint());
      if (!st.todo.length) break;
      await page.evaluate((c) => document.querySelectorAll('.pn-swatch')[c].click(), st.todo[0][0]);
      await page.mouse.click(st.todo[0][1], st.todo[0][2]);
    }
    await sleep(300);
    const pn = await page.evaluate(() => document.querySelector('.pnplay .gstatus')?.textContent ?? '');
    if (!pn.includes('Terminaste')) problems.push(`[${vp.name}] paintnum ${tag}: ${pn}`);
    await shot(`14-paintnum-${tag}`);
    console.log(vp.name, tag, 'trace', tr.slice(0, 12), '| reveal ok | paintnum', pn.slice(0, 12));
    // Basta: two players on this device (Robi is random on purpose), each tap passes the turn
    await openGame('Basta');
    await clickText('.gmode', 'Dos jugadores');
    await clickSel('.btimer');
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => [...document.querySelectorAll('.blet')].find((x) => !x.disabled)?.click());
      await sleep(200);
    }
    const ba = await page.evaluate(() => window.__pymBasta());
    if (ba.used.length < 3) problems.push(`[${vp.name}] basta ${tag}: only ${ba.used.join('')} used`);
    await shot(`14-basta-${tag}`);
    console.log(vp.name, tag, 'basta letters', ba.used.join(''));
    // Construye con figuras: build the house by choosing each piece and touching its place, then finish
    await openGame('Construye');
    await clickSel('.bd-card');
    for (let guard = 0; guard < 20; guard++) {
      const pos = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('.bd-piece')].find((x) => !x.hidden);
        if (!btn) return null;
        btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true }));
        btn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true }));
        // the empty place with the same outline as the chosen piece
        const want = btn.querySelector('path').getAttribute('d');
        const slot = [...document.querySelectorAll('.bd-slot')].find((s) => s.getAttribute('d') === want && !s.dataset.used);
        if (!slot) return null;
        slot.dataset.used = '1';
        const r = slot.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height * 0.6];
      });
      if (!pos) break;
      await page.mouse.click(pos[0], pos[1]);
      await sleep(80);
    }
    const bdText = await page.evaluate(() => document.querySelector('.buildg .gstatus')?.textContent ?? '');
    if (!bdText.includes('Construiste')) problems.push(`[${vp.name}] build ${tag}: ${bdText}`);
    await shot(`17-build-${tag}`);
    await clickText('.buildg button', 'Terminé');
    if (!(await page.evaluate(() => !!document.querySelector('.bd-done')))) problems.push(`[${vp.name}] build ${tag}: no congratulations`);
    // Países: choose a continent and start the "¿Dónde está?" game
    await openGame('Países');
    await sleep(300);
    const gl = await page.evaluate(() => window.__pymGlobe('sudamerica'));
    await sleep(900);
    const chips = await page.evaluate(() => document.querySelectorAll('.gl-chip').length);
    if (!gl.includes('América del Sur') || chips < 4) problems.push(`[${vp.name}] globe ${tag}: ${gl} ${chips}`);
    await clickText('.globeg button', '¿Dónde está?');
    const q = await page.evaluate(() => document.querySelector('.gl-status')?.textContent ?? '');
    if (!q.startsWith('¿Dónde está')) problems.push(`[${vp.name}] globe quiz ${tag}: ${q}`);
    await shot(`18-globe-${tag}`);
    console.log(vp.name, tag, 'build', bdText.slice(0, 24), '| globe', gl, chips, '|', q);
    // Para la escuela: Cuentos, Sílabas, Tablas (5+), Problemas, answered by trying options
    const tryUntil = (btnSel, doneSel) => page.evaluate(async (b, d) => {
      for (let pass = 0; pass < 8 && !document.querySelector(d); pass++)
        for (const x of document.querySelectorAll(b)) {
          if (document.querySelector(d)) return;
          if (!x.disabled) x.click();
          await new Promise((r) => setTimeout(r, 30));
        }
    }, btnSel, doneSel);
    await openGame('Cuentos');
    await clickSel('.st-card');
    await sleep(300);
    await shot(`19-story-${tag}`);
    await clickText('.storyg button', 'Preguntas');
    const nq = await page.evaluate(() => document.querySelectorAll('.gstars span').length);
    for (let r = 0; r < nq; r++) {
      await sleep(200);
      if (r === 0) await shot(`19-story-q-${tag}`);
      await tryUntil('.st-opt', '.storyg.right');
      await sleep(1800);
    }
    const stEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!stEnd.includes('al primer intento')) problems.push(`[${vp.name}] stories ${tag}: ${stEnd.slice(0, 40)}`);
    await openGame('Sílabas');
    for (let r = 0; r < 5; r++) {
      await sleep(200);
      if (r === 0) await shot(`20-syllables-${tag}`);
      await tryUntil('.syl-clap, .syl-tile', '.sylg.right');
      await sleep(2800);
    }
    const syEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!syEnd.includes('al primer intento')) problems.push(`[${vp.name}] syllables ${tag}: ${syEnd.slice(0, 40)}`);
    let tbEnd = '-';
    if (label !== '3–4') {
      await openGame('Tablas');
      await shot(`21-tables-${tag}`);
      await clickSel('.tab-daily');
      for (let r = 0; r < 10; r++) {
        await sleep(200);
        if (r === 0) await shot(`21-tables-q-${tag}`);
        await page.evaluate(() => {
          const [a, b] = document.querySelector('.mtext').textContent.match(/\d+/g).map(Number);
          const keys = [...document.querySelectorAll('.tab-key')];
          for (const ch of String(a * b)) keys.find((k) => k.textContent === ch).click();
          keys.find((k) => k.textContent === '✓').click();
        });
        await sleep(1450);
      }
      tbEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
      if (!tbEnd.includes('10 de 10')) problems.push(`[${vp.name}] tables ${tag}: ${tbEnd.slice(0, 40)}`);
      const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pym-tables') || '{}')).length);
      if (saved < 10) problems.push(`[${vp.name}] tables ${tag}: only ${saved} facts saved`);
    }
    await openGame('Problemas');
    for (let r = 0; r < 5; r++) {
      await sleep(200);
      if (r === 0) await shot(`22-problems-${tag}`);
      await tryUntil('.pb-sym', '.pb-answers .mopt:not(.pb-sym)');
      await tryUntil('.pb-answers .mopt:not(.pb-sym)', '.probg.right');
      await sleep(1900);
    }
    const pbEnd = await page.evaluate(() => document.querySelector('.gend')?.textContent ?? '');
    if (!pbEnd.includes('al primer intento')) problems.push(`[${vp.name}] problems ${tag}: ${pbEnd.slice(0, 40)}`);
    console.log(vp.name, tag, 'stories', stEnd.slice(0, 18), '| syllables', syEnd.slice(0, 14), '| tables', tbEnd.slice(0, 14), '| problems', pbEnd.slice(0, 14));
    console.log(vp.name, tag, 'math', mathEnd.slice(0, 12), '| abacus', abEnd.slice(0, 12), '| maze', mz.slice(0, 12), '| sudoku', sd, '| cross', cr.slice(0, 22));
  }
  // the new Resonantes drawings must be solvable too (tablet only, to keep the run short)
  if (vp.name === 'tablet') {
    for (const [key, name] of [['mina', 'Mina'], ['kira', 'Kira'], ['micro', 'micrófono'], ['minaPop', 'Mina'], ['kiraPop', 'Kira'], ['estrella', 'estrella'], ['casa', 'casa'], ['granero', 'granero'], ['carreras', 'carreras'], ['camioneta', 'camioneta'], ['autobus', 'autobús'], ['mandalaFlor', 'flor'], ['mandalaCopo', 'copo'], ['mandalaSol', 'sol'], ['naraPop', 'Nara']]) {
      await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
      await sleep(300);
      await clickText('.tile', 'Unir puntos');
      await clickSel(`.pick-card[data-key="${key}"]`);
      await sleep(400);
      await shot(`10-${key}-start`);
      const t = await solve();
      if (!t || !t.includes(name)) problems.push(`[${vp.name}] ${name} not revealed (${t})`);
      await shot(`10-${key}-revealed`);
    }
    // colour the last singer: one crayon stroke and two bucket taps (each should fill one area only)
    await clickText('button', '¡A colorear!');
    await clickText('button', 'Bote');
    const b2 = await page.evaluate(() => { const r = document.querySelector('.stage canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const at = (bx, by) => tap(b2.x + (bx / 1200) * b2.w, b2.y + (by / 900) * b2.h);
    await at(600, 455); // jacket
    await sleep(300);
    await clickText('.swatch', '');
    await at(600, 290); // face/hair area
    await sleep(300);
    await shot('11-singer-bucket');
    await clickText('.tools button', 'Terminé');
    const cd = await page.evaluate(() => ({ on: !document.querySelector('.cdone').hidden, next: [...document.querySelectorAll('.cdone button')].map((b) => b.textContent)[0] }));
    if (!cd.on || !cd.next?.startsWith('Siguiente')) problems.push(`[${vp.name}] colour finish: ${JSON.stringify(cd)}`);
    await shot('11-colour-done');
    await clickText('.cdone button', 'Siguiente');
  }
  // parents: keyboard hold on the lock (Enter down 1.6 s)
  await clickSel('[data-nav="more"]');
  await sleep(200);
  await shot('9-more-menu');
  await page.focus('.amenu .gate');
  await page.keyboard.down('Enter');
  await sleep(1700);
  await page.keyboard.up('Enter');
  await sleep(300);
  await shot('9-parents');
  const hasParents = await page.evaluate(() => !!document.querySelector('.parents'));
  if (!hasParents) problems.push(`[${vp.name}] parents did not open`);
  // eye break: playing alone it cannot be skipped; with an adult nearby a long press skips it
  const breakState = () => page.evaluate(() => ({ on: !document.querySelector('.restbreak').hidden, skip: !document.querySelector('.rb-skip').hidden, step: document.querySelector('.rb-step').textContent }));
  await clickText('.parents .seg button', 'Sin supervisión');
  await clickText('.parents button', 'Descanso');
  await sleep(300);
  await shot('16-eyebreak');
  let rb = await breakState();
  if (!rb.on || rb.skip || !rb.step) problems.push(`[${vp.name}] eye break alone: ${JSON.stringify(rb)}`);
  await clickText('.parents .seg button', 'Con supervisión');
  await clickText('.parents button', 'Descanso');
  rb = await breakState();
  if (!rb.on || !rb.skip) problems.push(`[${vp.name}] eye break supervised: ${JSON.stringify(rb)}`);
  await page.focus('.rb-skip');
  await page.keyboard.down('Enter');
  await sleep(1700);
  await page.keyboard.up('Enter');
  await sleep(200);
  if ((await breakState()).on) problems.push(`[${vp.name}] adult could not skip the eye break`);
  await clickText('.parents .seg button', 'Sin supervisión');
  await clickText('.parents button', 'evaluación');
  for (let q = 0; q < 8; q++) {
    await page.evaluate(() => document.querySelector('.popt')?.click());
    await sleep(100);
    if (q === 0) await shot('15-parentquiz');
    await page.evaluate(() => [...document.querySelectorAll('.pqcard .bigbtn')].find((b) => !b.hidden)?.click());
    await sleep(150);
  }
  const quiz = await page.evaluate(() => document.querySelector('.pquiz h2')?.textContent ?? '');
  if (!quiz.includes('de 8')) problems.push(`[${vp.name}] parent quiz: ${quiz}`);
  await shot('15-parentquiz-result');
  await clickText('.pquiz button', 'Volver a Padres');
  // back arrow in the top bar: inside Cuentos it steps back (story → list), then to Juegos, then Inicio
  {
    const nav = () => page.evaluate(() => {
      const b = document.querySelector('[data-nav="back"]');
      const r = b.getBoundingClientRect();
      const where = document.querySelector('.st-text') ? 'story' : document.querySelector('.st-list') ? 'list' : document.querySelector('.games') ? 'games' : document.querySelector('.home') ? 'home' : 'other';
      return { where, title: document.querySelector('.apptitle .t-main').textContent, shown: !b.hidden, x: Math.round(r.left), y: Math.round(r.top) };
    });
    await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
    await clickText('.tile', 'Juegos');
    await clickText('.gcard', 'Cuentos');
    await clickSel('.st-card');
    await sleep(300);
    const steps = [await nav()];
    for (let i = 0; i < 3; i++) {
      if (!steps[steps.length - 1].shown) break;
      await clickSel('[data-nav="back"]');
      await sleep(350);
      steps.push(await nav());
    }
    const path = steps.map((x) => x.where).join(',');
    console.log(vp.name, 'arrow:', steps.map((x) => `${x.where}(${x.title})`).join(' → '));
    if (path !== 'story,list,games,home') problems.push(`[${vp.name}] back arrow path: ${path}`);
    if (steps[0].x > 24 || steps[1].x !== steps[0].x || steps[2].x !== steps[0].x) problems.push(`[${vp.name}] back arrow moved: ${JSON.stringify(steps)}`);
    if (steps[3]?.shown) problems.push(`[${vp.name}] back arrow shown on Inicio`);
    if (!steps[1].title.startsWith('Cuentos')) problems.push(`[${vp.name}] bar title: ${steps[1].title}`);
  }
  // phone back button: game → games menu → home → stays in the app
  await page.evaluate(() => document.querySelector('[data-nav="home"]').click());
  await clickText('.tile', 'Juegos');
  await clickText('.gcard', 'Laberinto');
  const where = () => page.evaluate(() => (document.querySelector('.mazeg') ? 'maze' : document.querySelector('.games') ? 'games' : document.querySelector('.home') ? 'home' : 'other') + ' ' + location.href);
  const trail = [await where()];
  for (let i = 0; i < 4; i++) {
    await page.goBack({ timeout: 3000 }).catch(() => {});
    await sleep(300);
    trail.push(await where());
  }
  console.log(vp.name, 'back:', trail.map((t) => t.split(' ')[0]).join(' → '));
  const kinds = trail.map((t) => t.split(' ')[0]);
  if (kinds.join() !== 'maze,games,home,home,home' || trail.some((t) => !t.split(' ')[1]?.startsWith(URL.split('?')[0]))) problems.push(`[${vp.name}] back button: ${trail.join(' | ')}`);
  // Inicio offers the last game, one tap away
  const cont = await page.evaluate(() => document.querySelector('.hcont')?.textContent ?? '');
  if (!cont.includes('Laberinto')) problems.push(`[${vp.name}] seguir jugando: ${cont}`);
  await shot('23-home-continue');
  await clickSel('.hcont');
  await sleep(300);
  if (!(await page.evaluate(() => !!document.querySelector('.mazeg')))) problems.push(`[${vp.name}] seguir jugando did not open the maze`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) problems.push(`[${vp.name}] horizontal overflow`);
  await page.close();
}
await browser.close();
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'No console errors or problems.');
process.exitCode = problems.length ? 1 : 0;
