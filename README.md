# Substrate

A daily word game about digging one word down to the longest word inside it.

This is a prototype. It runs in one page, saves progress in the browser, and has no server, no accounts and no payments. The other players on its leaderboard are made up.

## How it plays

1. You see a five-letter word. One letter falls out: STATE becomes S_ATE.
2. Replace the missing letter with two or more letters. The other four stay where they are. SUBSTRATE works.
3. Enter as many words as you like in 20 seconds. Your longest one counts.
4. A day is three words, and everyone gets the same three.

**Bedrock** is the longest word a player could reasonably find, and reaching it earns the full score. Rarer, longer words are allowed but don't score more. Each puzzle also hides a **fossil**, one surprising word picked by hand.

## Run it

You need Python 3.9 or later and nothing else.

```sh
python3 build.py
open dist/substrate.html
```

The first build downloads a 5 MB word-frequency list.

The game's code is in `src/game.html`. The build puts the word list, puzzles and fonts into it. The panel under the start screen has prototype controls: Premium preview, clock length and practice.

## Puzzles

`src/puzzles.sample.txt` holds six sample puzzles, and its first lines explain the format.

The real puzzles are not in this repo, because they are the answers. To use your own, put them in `private/puzzles.txt`. Git ignores that folder and `dist/`.

Because the page has no server, a build contains every answer. Before launch, the server has to send only the day's puzzles and check the clock and score itself.

## Premium

Substrate and Griddle will share one Premium, $5 once by card or USDC. Griddle keeps the record of who has it. The plan is in `docs/one-premium.md` in the [Griddle repo](https://github.com/starl3xx/griddle).

## Credits

- Dictionary: ENABLE, public domain.
- Word frequencies: Peter Norvig's [count_1w.txt](https://norvig.com/ngrams/), downloaded by the build.
- Typeface: Söhne by Klim Type Foundry. It can't be redistributed, so it isn't here, and the page uses the system font without it. To use a licensed copy, put `soehne-buch.woff2`, `soehne-halbfett.woff2` and `soehne-fett.woff2` in `fonts/`.

## License

The code is MIT. The name and the puzzles are not included. See [LICENSE](LICENSE).
