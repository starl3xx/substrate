// Optional browser regression test. Run after python3 build.py with Playwright installed.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium, webkit } = require("playwright");

async function checkBrand(page, home) {
  const heading = page.getByRole("heading", { level: 1, name: "Substrate", exact: true });
  const mark = heading.locator("img:visible");
  assert.equal(await mark.count(), 1);
  assert(await mark.evaluate((img, home) => {
    const icon = document.querySelector('link[rel="icon"]').href;
    const touch = document.querySelector('link[rel="apple-touch-icon"]').href;
    const wordmark = document.querySelector(".eg img").src;
    return icon === touch && img.src === (home ? icon : wordmark) &&
           img.src.startsWith("data:image/png;base64,") && img.naturalWidth > 0;
  }, home), "Header shows the correct embedded artwork");
}

async function checkLayout(page, width, height, split) {
  await page.setViewportSize({width, height});
  const layout = await page.evaluate(() => {
    const rect = id => $(id).getBoundingClientRect();
    const soil = rect("core"), rack = rect("word"), keys = rect("keys");
    const brand = document.querySelector("h1 img.wordmark").getBoundingClientRect();
    return {
      headerFits: brand.width > 0 && brand.right < rect("daylabel").left,
      fits: document.documentElement.scrollWidth <= innerWidth &&
            document.documentElement.scrollHeight <= innerHeight,
      aligned: rack.bottom <= soil.top && Math.abs(rack.left - soil.left) < 1 &&
               Math.abs(rack.width - soil.width) < 1,
      split: keys.left >= soil.right,
      stacked: keys.top >= soil.bottom,
      wide: soil.width > 440
    };
  });
  const size = width + " × " + height;
  assert(layout.headerFits, "Wordmark and round label fit at " + size);
  assert(layout.fits && layout.aligned, "Board and rack fit at " + size);
  assert(split ? layout.split : layout.stacked, "Keyboard placement at " + size);
  if (width >= 1024) assert(layout.wide, "Desktop board expands at " + size);
}

// The day's result opens in a popup, closes to the page under it, and can be opened again.
async function checkResult(page) {
  const open = () => page.evaluate(() => $("result").open);
  const text = id => page.evaluate(id => $(id).textContent, id);
  await page.setViewportSize({width: 320, height: 568});
  // Two days of history with a gap yesterday, so streak protection has a day to cover.
  await page.evaluate(() => {
    const day = dayNow(), past = d => ({day: d, limit: 45, bonus: "layer", cur: 2,
      rounds: setFor(d).map(i => ({i, end: 1, words: [PUZZLES[i].fossil], done: true}))});
    store.days = {[day - 2]: past(day - 2), [day - 3]: past(day - 3)};
    store.premium = day - 20; store.shared = false; store.had = earned(); save();
  });
  await page.reload();
  await page.click("#go");
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => g && g.live);
    await page.evaluate(() => { // One word a layer, but the last round leaves its first layer empty.
      const words = Array.from({length: layersIn(g.r)}, (_, n) => g.pz.common.find(w => layerOf(w, g.pz) === n + 6));
      g.r.words = S.cur === 2 ? words.slice(1) : words; g.r.end = Date.now(); });
    await page.waitForSelector("#round:not([hidden])");
    assert(!await open(), "No popup between words");
    assert.equal(await page.locator("#core .earn").count(), 0, "Results show no seconds");
    await page.click("#nextround");
  }
  assert(await open(), "Popup opens after the last word");
  const first = await page.evaluate(() => ({
    score: $("score").textContent === `${fullOf(S) - 1} of ${fullOf(S)} layers`, marks: S.marks,
    strip: shareText().split("\n")[3].startsWith("⬜🟦"), bars: [...document.querySelectorAll("#cols .mini")].map(m => m.querySelectorAll("[class]").length),
    want: S.rounds.map(r => filled(r).size),
    shown: [...document.querySelectorAll("#news .got b")].map(b => b.textContent), runs: $("runs").textContent,
    fits: $("result").scrollWidth <= $("result").clientWidth && $("result").getBoundingClientRect().height <= innerHeight
  }));
  assert(first.score && first.fits, "Popup shows the score and fits a small phone");
  assert(first.strip, "Shared result shows which layer is empty");
  assert.deepEqual(first.bars, first.want, "Each column shows the layers filled");
  assert(first.marks.includes("Rock Solid") && first.marks.includes("Layer Cake"), "New Wordmarks belong to this result");
  assert.deepEqual(first.shown, first.marks);
  assert(/3-day streak.*Streak protection saved your streak/.test(first.runs), "Saved streak");

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement === $("view"));
  assert(!await open() && await page.isVisible("#end"));
  await page.locator("#cols button").nth(1).click();
  assert(await page.isVisible("#round #core") && /word 2 of 3/.test(await text("daylabel")), "Look back at one word");
  await page.click("#nextround");
  assert(await page.isVisible("#end") && !await open(), "Looking back doesn't reopen the popup");

  // Sharing: a cancelled sheet does nothing, a missing one copies.
  await page.click("#view");
  await page.evaluate(() => { navigator.share = async () => { throw new DOMException("", "AbortError"); }; });
  await page.click("#share");
  assert.equal(await page.evaluate(() => store.shared), false, "Cancelled share");
  await page.evaluate(() => {
    navigator.share = undefined;
    Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText: async t => { window.copied = t; }}});
  });
  await page.click("#share");
  await page.waitForFunction(() => $("share").textContent === "Copied");
  assert(await page.evaluate(() => copied === shareText() && store.shared && S.marks.includes("Town Crier")), "Copied share");
  await page.click("#result [data-panel=board]");
  assert(!await open() && await page.isVisible("#panel"), "Leaderboard replaces the popup");
  await page.click("#pback");
  assert(await page.isVisible("#end") && !await open());

  // Free players see their first Wordmark. The rest are blurred, with no names in the page.
  const free = await page.evaluate(() => {
    setPremium(false);
    const mine = S.marks, names = MARKS.map(m => m[0]), out = [];
    S.marks = ["Groundwork", "Rock Solid"];
    result();
    for (const id of ["news", "pbody"]) {
      if (id === "pbody") panel("marks");
      out.push([names.filter(n => $(id).textContent.includes(n)), $(id).querySelectorAll(".locked").length]);
    }
    S.marks = mine; setPremium(true); summary();
    return out;
  });
  assert.deepEqual(free, [[["Groundwork"], 1], [["Groundwork"], 11]], "Free Wordmarks");

  // A return visit keeps the result, and announces no Wordmark twice.
  const marks = await page.evaluate(() => S.marks);
  await page.reload();
  assert(/Next words in \d\d:\d\d:\d\d$/.test(await text("gonote")), "Countdown on the start screen");
  await page.click("#go");
  assert(await open(), "Today's result opens the popup");
  assert.deepEqual(await page.evaluate(() => S.marks), marks);
  await page.click("#shut");

  // Practice started while looking back at a word is a new round, with its own result.
  await page.locator("#cols button").first().click();
  await page.click("#untimed");
  await page.waitForFunction(() => g && g.live);
  await page.click("#done");
  assert.equal(await text("nextround"), "Next word", "Practice leaves the look back");

  // Sample players stay between no layers and every layer in both formats.
  const boards = await page.evaluate(() => {
    const out = [];
    store.days = {};
    for (const fmt of [1, 3]) for (let day = 0; day < DAYS; day++) {
      store.fmt = fmt;
      const most = setFor(dayNow()).slice(0, fmt).reduce((a, i) => a + layersIn({i}), 0);
      const scores = [...board()[1].querySelectorAll("tr td:nth-child(3)")].map(td => +td.textContent);
      if (scores.length !== 8 || scores.some(n => n < 1 || n > most)) out.push([fmt, day, scores]);
      PUZZLES.push(...PUZZLES.splice(0, 3));  // Makes the next day today. After every day, the order is back.
    }
    return out;
  });
  assert.deepEqual(boards, [], "Sample scores fit the puzzle");
  await page.evaluate(() => { store.days = {}; store.premium = null; store.fmt = 3; save(); });
}

// A longer word can be the best one for bedrock. A saved result goes when its puzzle has been replaced.
async function checkWords(page) {
  const long = await page.evaluate(() => {
    for (const pz of PUZZLES) for (let n = 6; n <= pz.bed; n++)
      if (!pz.common.some(w => layerOf(w, pz) === n)) throw Error("No word to show for a layer");
    const pz = PUZZLES.find(p => p.all.some(w => w.length > p.bed && w.length < p.magma)), was = pz.common;
    const word = pz.all.find(w => w.length > pz.bed && w.length < pz.magma);
    pz.common = [word, ...was.filter(w => w.length < pz.bed)];
    S = sitting(null, [PUZZLES.indexOf(pz)]); S.untimed = true; load(); g.r.end = Infinity; show("play"); label(); digBoard.mount(); start(); finish(false);
    const out = [...$("missed").children].some(li => li.textContent === word.toUpperCase() && li.className === "b");
    pz.common = was;
    return out;
  });
  assert(long, "Results show a longer word for an empty bedrock");

  await page.evaluate(() => {
    const day = dayNow(), past = (d, word) => ({day: d, limit: 45, bonus: "layer", cur: 2,
      rounds: setFor(d).map(i => ({i, end: 1, words: [word || PUZZLES[i].fossil], done: true}))});
    store.days = {[day]: past(day, "zzzzzz"), [day - 1]: past(day - 1)}; store.arch = {0: past(0, "zzzzzz")}; save();
  });
  await page.reload();
  assert.deepEqual(await page.evaluate(() => [Object.keys(store.days).map(d => d - dayNow()), Object.keys(store.arch)]), [[-1], []], "Results for a replaced puzzle are dropped");

  // New rounds save their starting word, missing letter and depths, so even an empty one is dropped with its puzzle.
  const empty = await page.evaluate(() => {
    const [made, old, moved, words, deeper, magma] = [0, 1, 2, 3, 4, 5].map(n => sitting(dayNow() - n, setFor(dayNow() - n)));
    old.rounds[0].seed = "OLDER"; moved.rounds[0].cut = 9; words.rounds[0].words = ["zzzzzz"]; deeper.rounds[0].bed = 14; magma.rounds[0].magma = 99;
    store.days = {}; for (const s of [made, old, moved, words, deeper, magma]) store.days[s.day] = s;
    made.rounds.forEach(r => { r.done = true; }); save();
    return made.rounds.every(r => ["seed", "cut", "bed", "magma"].every(k => r[k] === PUZZLES[r.i][k]));
  });
  await page.reload();
  assert(empty && await page.evaluate(() => Object.keys(store.days).join() === String(dayNow())), "An empty round is dropped with its puzzle");

  // Older rounds get the same record on their first load, so later changes to the puzzle are caught.
  await page.evaluate(() => { for (const r of store.days[dayNow()].rounds) for (const k of ["seed", "cut", "bed", "magma"]) delete r[k]; save(); });
  await page.reload();
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem(KEY)).days[dayNow()].rounds.every(r => ["seed", "cut", "bed", "magma"].every(k => r[k] === PUZZLES[r.i][k]))), "Older rounds are brought up to date");

  // The phone test keeps its own progress. It starts from the shared copy and never writes to it.
  const phone = await page.evaluate(() => PHONE);
  assert.equal(phone, (await page.locator('meta[name="robots"][content="noindex"]').count()) === 1, "Only the phone test has its own progress");
  if (phone) {
    const main = JSON.stringify({days: {5: {day: 5, limit: 45, cur: 0, rounds: [{i: 0, end: 1, words: ["zzzzzz"], done: true}]}}, premium: 3});
    await page.evaluate(main => { localStorage.clear(); localStorage.setItem("substrate-prototype-v2", main); }, main);
    await page.reload();
    assert.deepEqual(await page.evaluate(() => { save(); return [localStorage.getItem("substrate-prototype-v2"), store.premium]; }), [main, 3], "Phone test leaves other progress alone");
    await page.evaluate(() => { localStorage.clear(); store.premium = null; });
  }
  await page.evaluate(() => { store.days = {}; save(); });
  await page.reload();
}

// Magma floods the window from the bottom, never blocks the keys, then leaves only the board's own row.
async function checkFlood(page) {
  await page.setViewportSize({width: 390, height: 844});
  for (const resize of [false, true]) {
    await page.evaluate(() => { S = sitting(null, [0]); begin(); });
    await page.waitForFunction(() => g && g.live);
    const at = await page.evaluate(() => {
      const w = longest(g.pz.all);
      g.typed = w.slice(g.pre.length, w.length - g.suf.length).toUpperCase();
      submit();
      const flood = $("flood").getBoundingClientRect(), row = document.querySelector("#core .bed").getBoundingClientRect(), key = document.querySelector(".key").getBoundingClientRect();
      return {
        spans: Math.abs(flood.left) < 1 && Math.abs(flood.right - document.documentElement.clientWidth) < 1 && Math.abs(flood.bottom - innerHeight) < 1,
        starts: flood.top < row.top, scrolls: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
        keys: document.elementFromPoint(key.left + 5, key.top + 5).className
      };
    });
    assert.deepEqual(at, {spans: true, starts: true, scrolls: false, keys: "key"}, "Flood fills the window and leaves the keys working");
    if (resize) await page.setViewportSize({width: 844, height: 390});
    await page.waitForFunction(() => !$("flood") && $("core").classList.contains("molten") && !$("core").classList.contains("flooding"), null, {timeout: 5000});
  }
  await page.evaluate(() => { cancelAnimationFrame(raf); g.live = false; });
}

async function run() {
  const browser = process.env.BROWSER_ENGINE === "webkit"
    ? await webkit.launch()
    : await chromium.launch({channel: process.env.CHROME_CHANNEL || undefined});
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const file = process.argv[2] || path.resolve(__dirname, "../dist/substrate.html");
    await page.goto(pathToFileURL(file).href);
    await checkBrand(page, true);
    await page.click("#untimed");
    await page.waitForFunction(() => g.live);
    await checkBrand(page, false);
    await page.click("#hint");
    await page.click("#hint");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => g.r.words.length), 1);
    await page.waitForFunction(() => {
      const c = $("dig");
      return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some(x => x);
    }, null, { timeout: 2000 });
    await checkFlood(page);
    await checkWords(page);
    await page.setViewportSize({width: 320, height: 568});
    await page.reload();
    await page.click("#untimed");
    await page.waitForFunction(() => g.live);
    await page.click("#hint");
    await page.click("#hint");
    await page.keyboard.press("Enter");
    const before = await page.evaluate(() => JSON.stringify(g.r));
    await page.click("#replay");
    await checkLayout(page, 1440, 900, true);
    assert.equal(await page.evaluate(() => JSON.stringify(g.r)), before);
    await page.keyboard.type("x");
    assert.equal(await page.evaluate(() => g.typed), "X");
    await page.click("#done");
    assert(await page.isVisible("#round #core"));
    await checkBrand(page, false);
    assert(await page.evaluate(() => $("fossil").getBoundingClientRect().left >= $("core").getBoundingClientRect().right));
    assert.equal(await page.evaluate(() => Object.keys(store.days).length), 0);

    // Use each puzzle's own valid answers, without printing or committing private answers.
    await page.setViewportSize({width: 320, height: 568});
    // WebKit updates existing media queries on the next render after resizing.
    const motion = await page.evaluateHandle(() => matchMedia("(prefers-reduced-motion: reduce)"));
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await page.waitForFunction(query => query.matches, motion);
    await motion.dispose();
    const count = await page.evaluate(() => {
      function check(value, message) { if (!value) throw Error(message); }
      for (let i = 0; i < PUZZLES.length; i++) {
        S = sitting(null, [i]);
        S.untimed = true;
        load();
        g.r.end = Infinity;
        show("play");
        label();
        digBoard.mount();
        start();
        const { bed, common, fossil, all, magma } = g.pz, depths = all.filter(w => w.length >= magma);
        check(depths.length === 1 || depths.length === 2, "one or two magma words");
        check(bed < magma && !depths.includes(fossil), "magma lies below bedrock");
        const send = word => {
          g.typed = word.slice(g.pre.length, word.length - g.suf.length).toUpperCase();
          drawWord();
          check($("layers").children[Math.min(word.length, bed) - 6].classList.contains("aim"), "aim");
          submit();
          check(g.r.words.includes(word), "insertion");
        };
        check($("layers").childElementCount === bed - 5, "depth");
        check(!$("core").classList.contains("molten") && $("core").querySelector(".magma").hidden, "magma stays secret");
        check(!document.querySelector("#core .earn"), "no seconds without a clock");
        send(fossil);
        check($("core").classList.contains("found"), "fossil");
        const pair = all.find(w => w !== fossil && layerOf(w, g.pz) === layerOf(fossil, g.pz));
        if (pair) {
          send(pair);
          const row = $("layers").children[Math.min(fossil.length, bed) - 6];
          row.click();
          check(row.textContent.includes(fossil.toUpperCase()), "stack");
        }
        send(common.find(w => w.length >= bed));
        const shorter = all.find(w => w.length < bed && !g.r.words.includes(w));
        if (shorter) {
          send(shorter);
        }
        check(!hitMagma(g.r), "bedrock isn't magma");
        const before = filled(g.r).size;
        for (const word of depths) {
          send(word);
          check($("msg").textContent.includes("hit magma") && $("msg").scrollWidth <= $("msg").clientWidth, "magma message");
          check($("core").querySelector(".magma").textContent.includes(word.toUpperCase()), "magma word shows");
        }
        check(filled(g.r).size === before + 1 && hitMagma(g.r) && $("core").classList.contains("molten") && $("core").classList.contains("hit"), "layers filled");
        check($("core").querySelector(".magma").getBoundingClientRect().bottom <= $("core").getBoundingClientRect().bottom + 1, "magma fits the board");
        check($("replay").hidden && !$("core").getAnimations({subtree:true}).length, "reduced motion");
        check(document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight, "phone fit");
        finish(false);
        check($("core2").contains($("core")) && $("deep").classList.contains("found"), "results");
        check(depths.every(w => $("dword").textContent.includes(w.toUpperCase())), "results name the magma words");
        // With one word found, the results suggest a word for every other layer that has one to show.
        g.r.words = [fossil];
        roundResult();
        const shown = new Set([...$("missed").children].map(li => Math.min(li.textContent.length, bed)));
        for (let n = 6; n <= bed; n++) {
          if (n !== Math.min(fossil.length, bed) && common.some(w => layerOf(w, g.pz) === n)) check(shown.has(n), "missed layer");
        }
      }
      return PUZZLES.length;
    });
    await page.evaluate(() => {
      const deepest = PUZZLES.reduce((best, p, i) => p.bed > PUZZLES[best].bed ? i : best, 0);
      S = sitting(null, [deepest]);
      S.untimed = true;
      load();
      g.r.end = Infinity;
      g.r.words = [longest(g.pz.all)];
      show("play");
      label();
      digBoard.mount();
      start();
    });
    for (const size of [[320,568,false], [568,320,true], [844,390,true], [768,1024,false],
                        [1024,768,true], [1280,720,true], [1920,1080,true]]) {
      await checkLayout(page, ...size);
    }
    await page.reload();
    assert(await page.isVisible("#examplePit #core"));
    await page.click("#go");
    await page.waitForFunction(() => g.live);
    const deadline = await page.evaluate(() => g.r.end);
    await checkLayout(page, 390, 844, false);
    assert.equal(await page.evaluate(() => g.r.end), deadline);
    assert(await page.isHidden("#hint") && await page.isHidden("#replay") && await page.isHidden("#done"));

    // Extra time: each new word moves the deadline once, and a reload keeps it.
    await page.evaluate(() => { store.days = {}; save(); });
    for (const rule of ["layer", "none"]) {  // "none" is a day saved before words earned time.
      await page.reload();
      await page.click("#go");
      await page.waitForFunction(() => g.live);
      if (rule === "none") await page.evaluate(() => { delete S.bonus; delete g.r.began; delete g.r.extra; keep(); });
      const result = await page.evaluate(() => {
        const { bed, all } = g.pz, seen = new Set(), out = { got: [], want: [] };
        const send = w => { g.typed = w.slice(g.pre.length, w.length - g.suf.length).toUpperCase(); submit(); };
        const layer = w => layerOf(w, g.pz), pay = w => layer(w) > bed ? w.length : layer(w);
        const first = all[0], twin = all.find(w => w !== first && layer(w) === layer(first));
        const words = [first, twin, all.find(w => layer(w) !== layer(first)), longest(all)].filter(Boolean);
        for (const w of new Set(words)) {
          const end = g.r.end;
          send(w);
          out.got.push((g.r.end - end) / 1000);
          out.want.push(!S.bonus ? 0 : seen.has(layer(w)) ? 2 : pay(w));
          seen.add(layer(w));
        }
        const end = g.r.end;
        send(first);
        g.typed = "QQQ"; submit(); g.typed = "";
        out.unchanged = g.r.end === end;
        out.limit = (g.r.end - beganAt(g.r)) / 1000 === S.limit + (g.r.extra || 0);
        out.time = g.r.at >= 0 && g.r.at < 5000;
        out.shown = +$("secs").textContent;
        out.end = end;
        return out;
      });
      assert.deepEqual(result.got, result.want, rule + " rule");
      assert(result.unchanged && result.limit && result.time, rule + " bookkeeping");
      await page.setViewportSize({width: 320, height: 568});
      await checkLayout(page, 320, 568, false);
      await page.reload();
      await page.waitForFunction(() => g && g.live);
      assert.equal(await page.evaluate(() => g.r.end), result.end, "Reload keeps earned time");
      // Each empty layer shows what its first word would add. A fixed clock shows nothing.
      const labels = await page.evaluate(() => [...$("layers").children].map((row, i) => {
        const label = row.querySelector(".earn"), n = i + 6;
        const filled = g.r.words.some(w => layerOf(w, g.pz) === n);
        const box = label?.getBoundingClientRect(), shell = $("ammonite").getBoundingClientRect();
        return {
          got: label?.textContent, want: S.bonus && !filled ? `+${n}s` : undefined,
          fits: !box || box.right <= $("core").getBoundingClientRect().right,
          // Two pixels of slack: the text box is a little larger than its letters.
          clear: !box || box.right <= shell.left + 2 || box.bottom <= shell.top + 2 || box.top >= shell.bottom - 2
        };
      }));
      for (const label of labels) {
        assert.equal(label.got, label.want, rule + " layer label");
        assert(label.fits && label.clear, "Layer label fits and clears the shell");
      }
      assert(await page.evaluate(() => +$("secs").textContent <= S.limit + (g.r.extra || 0) && (!S.bonus || +$("secs").textContent > S.limit)), "Clock shows earned time");
      await page.evaluate(() => { cancelAnimationFrame(raf); g.live = false; store.days = {}; save(); });
    }
    await checkResult(page);
    assert.deepEqual(errors, []);
    console.log("Board checks passed for", count, "puzzles");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
