"""Prototype build. Makes dist/substrate.html, one self-contained page.
Run: python3 build.py
Run: python3 build.py --phone-test  makes dist/phone-test.html, the only build that may be shared. It
always uses the sample puzzles, and leaves out the licensed fonts."""
import base64, json, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
COUNTS = ROOT / "data/count_1w.txt"
COUNTS_URL = "https://norvig.com/ngrams/count_1w.txt"
# Real puzzles live in private/, which git ignores. Without them, the samples are used.
REAL, SAMPLE = ROOT / "private/puzzles.txt", ROOT / "src/puzzles.sample.txt"
SHARED = "--phone-test" in sys.argv
PUZZLES = REAL if REAL.exists() and not SHARED else SAMPLE

# Answers that count if you type them, but that the results never show. Real puzzles can add
# more in private/hide.txt, one word per line.
HIDE = re.compile("masturbat|stripper|bastard|cock|dick|shit|bitch|fuck|slut|whore|^rape|^rapi|nazi|sexual|menstru|clitor|wank")
MORE = ROOT / "private/hide.txt"
HIDE_WORDS = set(MORE.read_text().split()) if MORE.exists() and not SHARED else set()

# Words most players should know. Real puzzles can add ones judged by eye in private/known.txt.
def listed(path): return [w for w in path.read_text().splitlines() if w and w[0] != "#"]
JUDGED = ROOT / "private/known.txt"
KNOWN = set(listed(ROOT / "data/known.txt")) | set(listed(JUDGED) if JUDGED.exists() and not SHARED else [])

if not COUNTS.exists():
    print("Downloading word frequencies (5 MB, once)")
    COUNTS.write_bytes(urllib.request.urlopen(COUNTS_URL, timeout=60).read())
rank = {l.split("\t")[0]: i for i, l in enumerate(COUNTS.read_text().splitlines())}
words = sorted(set(listed(ROOT / "data/enable1.txt")) | set(listed(ROOT / "data/added.txt")))

out = []
for line in PUZZLES.read_text(encoding="utf-8").splitlines():
    if not line or line[0] == "#": continue
    seed, cut, bed, fossil, fact = line.split("|"); cut, bed = int(cut) - 1, int(bed)
    pre, suf = seed[:cut].lower(), seed[cut + 1:].lower()
    answers = [w for w in words if len(w) >= 6 and w.startswith(pre) and w.endswith(suf)]
    shown = [w for w in answers if not HIDE.search(w) and w not in HIDE_WORDS]
    common = [w for w in shown if rank.get(w, 1e9) < 40000]
    # Magma lies below bedrock. Only the longest one or two words reach it.
    magma = max(map(len, answers)) + 1
    while sum(len(w) >= magma - 1 for w in answers) <= 2: magma -= 1
    deep = [w for w in answers if len(w) >= magma]
    assert deep and set(deep) <= set(shown), f"{seed}: magma needs one or two longest words that can be shown"
    assert bed < magma, f"{seed}: bedrock must be above {magma}"
    assert bed <= 13, f"{seed}: a small phone fits eight layers"
    assert fossil in answers, f"{seed}: {fossil} doesn't fit"
    # Filling a layer earns time, so every layer needs a word that hints and results can show. Bedrock
    # also takes longer words, up to magma.
    layer, ease = lambda w: min(len(w), bed), lambda w: (w not in KNOWN, rank.get(w, 1e9))
    common = [w for w in common if len(w) <= bed]
    for n in range(6, bed + 1):
        fits = sorted((w for w in shown if layer(w) == n and len(w) < magma), key=ease)
        if not fits:
            print(f"WARNING {seed}: no word can fill layer {n}. Replace this puzzle.")
            continue
        if not any(layer(w) == n and w in KNOWN for w in common) and fits[0] not in common: common.append(fits[0])
        if fits[0] not in KNOWN: print(f"WARNING {seed}: few players may know a word for layer {n}: {', '.join(fits[:4])}")
    common.sort(key=lambda w: (-layer(w), *ease(w)))
    out.append(dict(seed=seed, cut=cut, bed=bed, magma=magma, fossil=fossil, fact=fact, all=answers, common=common))
assert out and len(out) % 3 == 0, "puzzles must come in threes"
assert len({o["seed"] for o in out}) == len(out), "a starting word repeats"

# Söhne can't be redistributed, so fonts/ is ignored by git. Without it, the system font is used.
css = ""
for name, weight in (("buch", 400), ("halbfett", 600), ("fett", 800)):
    font = ROOT / f"fonts/soehne-{name}.woff2"
    if font.exists() and not SHARED:
        data = base64.b64encode(font.read_bytes()).decode()
        css += f"@font-face{{font-family:Soehne;font-weight:{weight};src:url(data:font/woff2;base64,{data}) format('woff2')}}\n"

html = (ROOT / "src/game.html").read_text(encoding="utf-8")
for marker, asset in (("/*DIG_CSS*/", "dig.css"), ("/*DIG_JS*/", "dig.js"), ("<!--SOIL-->", "soil.svg")):
    html = html.replace(marker, (ROOT / "src" / asset).read_text(encoding="utf-8"))
for asset in ("substrate-icon.png", "substrate-wordmark.png"):
    data = base64.b64encode((ROOT / "src" / asset).read_bytes()).decode()
    html = html.replace(f'"{asset}"', f'"data:image/png;base64,{data}"')
html = html.replace("/*FONTS*/", css).replace("/*PUZZLES*/[]", json.dumps(out, separators=(",", ":"), ensure_ascii=False))
if SHARED:
    assert html.count("const PHONE = false") == 1
    html = html.replace("const PHONE = false", "const PHONE = true")
    about = "A test version of Substrate, a daily word game. One letter falls out of a short word, and you replace it with two or more letters to make longer words. Each word fills a layer of soil on the board, against a clock that grows as you play. Sample puzzles only."
    html = html.replace("<title>Substrate</title>", f'<title>Substrate</title>\n<meta name="claude:search" content="{about}">\n<meta name="robots" content="noindex">')
page = ROOT / ("dist/phone-test.html" if SHARED else "dist/substrate.html")
page.parent.mkdir(exist_ok=True)
page.write_text(html, encoding="utf-8")
print(f"{len(out)} puzzles from {PUZZLES.relative_to(ROOT)}, {len(html) // 1024} KB, {page.relative_to(ROOT)}")
