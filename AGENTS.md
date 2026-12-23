# Substrate shared context

## Approved identity · 2026-12-22

- The square icon is `src/substrate-icon.png` (1024 × 1024). Use the approved SUB / STR / ATE tiles over simplified warm soil for the start header, favicon and Apple touch icon. The earlier blue S icon is retired.
- The horizontal wordmark is `src/substrate-wordmark.png` (2622 × 324). Keep the S and ATE blue and UBSTR white. It doubles as the STATE example on the start screen and heads play, results and panels. The live rack still uses individual tiles.
- Both PNGs are source assets. `build.py` embeds them in the offline page. The marks look the same with or without the optional fonts. Keep one accessible Substrate heading and check the full practice label at 320 px.

## Board handoff · 2026-12-22

The approved dig prototype is integrated locally. Read the working tree before editing.
Multiple agents may be working in this checkout. `CLAUDE.md` imports this file.

- Keep the flat tan-to-brown layers, sparse leaf, mineral and ammonite shapes, and blue controls. The photorealistic artwork and all-blue board were rejected.
- `src/game.html` owns the clock, answer validation, scoring, saved rounds, input and screen transitions. It calls `digBoard.mount`, `aim` and `drop`. Accept and save the word before animation. Typing continues during a drop.
- `src/dig.js` draws one layer per length from six to bedrock, and a hidden magma row below. Tapping a stack cycles its words. The centered cascade, particles, fossil reveal and optional sound are presentation effects. Reduced motion skips the drop. The shell position never encodes the answer length.
- `src/soil.svg` supplies the optional bands selected by `terrain()`. `src/dig.css` sizes the board, rack and keyboard. Check the deepest board at 320 × 568 when changing heights.
- The responsive layout keeps the rack directly above the soil in `#excavation`. Desktop and short landscape screens put the clock and keyboard alongside it. Portrait phones and tablets stack the controls below. Each drop scales from its original board bounds if the viewport changes mid-animation.
- `digBoard.example()` reuses the board on the wide start screen with fixed public examples. Keep it independent of daily answers. `mount()` moves that same board into play and then results.
- Hints, fill-in and replay are practice-only. Untimed practice ends with Done. Archive also has a null day, so check `S.arch` when distinguishing it from practice. Preserve daily progress, the clock on reload, and scoring of valid input at the buzzer.
- `python3 build.py` inlines the assets in `dist/substrate.html`. Edit the sources. Keep `private/`, licensed fonts, and built pages containing answers out of Git.

## Layers and magma · 2026-12-22

The score is the number of layers filled, such as `14 of 17 layers`. Jake chose this over the length of the longest word. He also asked for one or two words in every puzzle to lie below bedrock, and for reaching them to feel like a very big deal.

- `build.py` works out `magma`: the shortest length that only the longest one or two accepted words reach. It stops when no such length exists, when bedrock isn't above it, or when a magma word is one the results hide. A longer word always goes at least as deep as a shorter one.
- `layerOf()` places a word. Magma is layer `bed + 1`. It adds one to the score but not to the total, so a score can beat the total. `above()` leaves it out, for "every layer".
- The first magma word earns its own length in seconds, and a second earns 2.
- Set bedrock as deep as well-known words can fill every layer, up to 13. Eight layers is the most a 320 × 568 screen fits. A flat share of all words doesn't work, because the longest are mostly technical.
- Someone should be able to know at least one magma word. Replace a puzzle whose magma is all obscure or too easy.
- Nothing during play hints at magma until a word reaches it. Results always name the magma words.
- `breakThrough()` in `src/dig.js` is the big moment. Keep it for magma alone. Lava rises from the bottom of the window to the magma row, meets the falling word, then fades outside the board. It covers the keys for about a second but never blocks them. Jake found the word MAGMA too big at first, so keep it small. Settled magma keeps a slow drift, except with reduced motion.

## Earned time · approved 2026-12-22

A day is three words. Each round starts at 45 seconds. The first word in a layer adds that layer's number in seconds, and any other new word adds 2. Jake played and approved this. A 30-second start was too short when he got stuck, because a stuck player earns little. If rounds feel short, change the start, not the bonuses. Time per word or per letter was dropped: some puzzles accept over 200 words, so a fast player's round would hardly end.

- `secondsFor()` holds the rule. `submit()` adds the time before saving, so a reload keeps it. Repeats, rejected words and the word scored at the buzzer earn nothing.
- Each sitting is saved with `S.bonus`. Older saves lack it and keep a fixed clock. `g.r.began` is when the round started, and time used is measured from it because the deadline moves.
- A timed round ends only when the clock runs out. Jake decided against a Done button at bedrock. Only untimed practice has Done.
- Every layer needs a word most players know, because an unfillable layer wastes their time. `build.py` warns when nothing fits a layer, or when no word there is in `data/known.txt`. Check a warned layer by eye, then replace the puzzle, raise bedrock, or list a word in `private/known.txt`. That list counts every form of a common word, so STARRIER passes. Read a new puzzle's words yourself too. "Words you missed" shows one word for each empty layer first.

## End of a day · 2026-12-22

The flow follows Griddle's `SolveModal`. Each word still ends on its own results screen. After the last one, `summary(true)` shows the day's page with the `#result` popup over it. Closing the popup leaves that page, where "View your result" opens it again and tapping a word looks back at it (`review`).

- Empty layers show what their first word adds, such as `+9s`, only when words earn time. Stacked words show `×2`, so the two can't be confused.
- `S.marks` holds the Wordmarks a result earned and `store.had` holds every one already announced. `claim()` updates both.
- Griddle also shows a rank and "faster than X% of solvers". Those need real players, so leave them out until the server exists. Never fill them with made-up numbers.
- Free players see their first Wordmark, Groundwork, and the rest are blurred, in the popup and on the Wordmarks page. Jake chose this. `locked()` never puts a hidden name in the page. Griddle's popup names them for everyone.

## Puzzles

- The game accepts `data/enable1.txt` plus `data/added.txt`. ENABLE is old and lacks words like WEBCAM. If an accepted word is missing, add it to `added.txt`, but never add a batch that only fits the private puzzles, because this repo is public. A new word can change a puzzle's magma, so rebuild with `private/` present.
- `private/` is its own Git repo with the master puzzle list. Commit puzzle changes there, never here. Read its README before editing a puzzle.
- At launch, the server's database holds the live puzzles, loaded from that list. The browser gets only the day being played, and the server checks words, the clock and the score.

## Phone test

`python3 build.py --phone-test` makes `dist/phone-test.html`, the only build to publish or share. It never reads `private/` or `fonts/`. Every other build holds all the answers. It saves progress under its own key, because local files can share storage with the real game.

## Verification

After building, `node tests/dig.cjs` checks the embedded marks, board and responsive layout with Playwright.
Use `BROWSER_ENGINE=webkit` for WebKit. Both Chrome and WebKit passed the 42-puzzle local
build and the six public samples, including resizing during a drop and a timed round.
All 48 checks in the local private suite passed, including
daily reload, practice, archive, streaks and Premium. The private suite uses local
fixtures and is unavailable in a fresh clone.
