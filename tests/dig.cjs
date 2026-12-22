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
        const { bed, common, fossil, all } = g.pz;
        const send = word => {
          g.typed = word.slice(g.pre.length, word.length - g.suf.length).toUpperCase();
          drawWord();
          check($("layers").children[Math.min(word.length, bed) - 6].classList.contains("aim"), "aim");
          submit();
          check(g.r.words.includes(word), "insertion");
        };
        check($("layers").childElementCount === bed - 5, "depth");
        send(fossil);
        check($("core").classList.contains("found"), "fossil");
        const pair = all.find(w => w !== fossil && Math.min(w.length, bed) === Math.min(fossil.length, bed));
        if (pair) {
          send(pair);
          const row = $("layers").children[Math.min(fossil.length, bed) - 6];
          row.click();
          check(row.textContent.includes(fossil.toUpperCase()), "stack");
        }
        send(common.find(w => w.length === bed));
        const shorter = all.find(w => w.length < bed && !g.r.words.includes(w));
        if (shorter) {
          send(shorter);
          check(!$("msg").textContent.includes("Go longer"), "message after bedrock");
        }
        send(longest(all));
        check(points(g.r) === bed && $("core").classList.contains("hit"), "capped score");
        check($("layers").lastChild.querySelectorAll(".slot").length === longest(all).length, "long word");
        check($("replay").hidden && !$("core").getAnimations({subtree:true}).length, "reduced motion");
        check(document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight, "phone fit");
        finish(false);
        check($("core2").contains($("core")), "results");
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
    assert.deepEqual(errors, []);
    console.log("Board checks passed for", count, "puzzles");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
