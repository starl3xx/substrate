# Substrate

A daily word game about digging down from one short word, a longer word at a time.

This is a prototype. It runs in one page, saves progress in the browser, and has no server, no accounts and no payments. The other players on its leaderboard are made up.

## How it plays

1. You see a five-letter word. One letter falls out: STATE becomes S_ATE.
2. Replace the missing letter with two or more letters. The other four stay where they are. SUBSTRATE works.
3. Enter as many words as you like. The clock starts at 45 seconds and new words add time: the first word in a layer adds that layer's number in seconds, and any other adds 2.
4. Each word fills the layer for its length. Your score is the number of layers you fill.
5. A day is three words, and everyone gets the same three.

**Bedrock** is the bottom layer, as deep as words most players know can reach. It takes any word that long or longer, except the puzzle's longest one or two. Those break through to **magma**, which counts as an extra layer, so a score can beat the total. The board gives no sign of magma until someone hits it. Each puzzle also hides a **fossil**, one surprising word picked by hand.

Each accepted word drops into the soil layer for its length. If several words land in the same layer, tap the row marked `×2` or more to cycle through them. An empty layer shows the seconds its first word would add, such as `+9s`. A magma word opens a molten row under bedrock. Finding the fossil turns the shell gold.

After the third word, a popup shows the day's score, new Wordmarks, streak and how you did against your average, with buttons to share it or play an archive day. Closing it leaves a page where you can look back at each word or open the result again.

In practice, choose a timed round or **Untimed practice**. Tap **Hint** for the word length and first new letter, then **Fill in** to try that answer. **Replay drop** repeats the last animation without changing the score. Use **Done** to end an untimed round. Daily and archive rounds have no hints or replay.

## Run it

You need Python 3.9 or later and nothing else.

```sh
python3 build.py
open dist/substrate.html
```

The first build downloads a 5 MB word-frequency list.

`python3 build.py --phone-test` makes `dist/phone-test.html` to try on a phone. It always uses the sample puzzles and the system font, so it's the only build that's safe to share.

`src/game.html` owns the game rules and screens. The build inlines the board code and styles (`src/dig.js` and `src/dig.css`), soil artwork, icon, wordmark, word list, puzzles and optional fonts into one offline page. The panel under the start screen has prototype controls for Premium, clock length and practice.

The [square soil icon](src/substrate-icon.png) appears on the start screen and serves as the favicon and Apple touch icon. The [tile wordmark](src/substrate-wordmark.png) shows how STATE becomes SUBSTRATE on the start screen and appears in the header on the other screens.

For an optional browser check after building, run `node tests/dig.cjs` with Playwright and Chromium installed. Set `CHROME_CHANNEL=chrome` for Google Chrome or `BROWSER_ENGINE=webkit` for Playwright's WebKit. The test covers portrait and landscape layouts, desktop play, and resizing during a round in an isolated browser session.

## Puzzles

`src/puzzles.sample.txt` holds six sample puzzles, and its first lines explain the format.

The real puzzles are not in this repo, because they are the answers. To use your own, put them in `private/puzzles.txt`. Git ignores that folder and `dist/`.

Because the page has no server, a build contains every answer. Before launch, the server has to send only the day's puzzles and check the clock and score itself.

## Premium

Substrate and Griddle will share one Premium, $5 once by card or USDC. Griddle keeps the record of who has it. The plan is in `docs/one-premium.md` in the [Griddle repo](https://github.com/starl3xx/griddle).

## Credits

- Dictionary: ENABLE, public domain, plus newer words from [SCOWL](http://wordlist.aspell.net) in `data/added.txt`. `data/known.txt`, also from SCOWL, holds the words most players should know. See its [copyright notice](data/scowl-copyright.txt).
- Word frequencies: Peter Norvig's [count_1w.txt](https://norvig.com/ngrams/), downloaded by the build.
- Typeface: Söhne by Klim Type Foundry. It can't be redistributed, so it isn't here, and the page uses the system font without it. To use a licensed copy, put `soehne-buch.woff2`, `soehne-halbfett.woff2` and `soehne-fett.woff2` in `fonts/`.

## License

The code is MIT. The name and the puzzles are not included. See [LICENSE](LICENSE).
