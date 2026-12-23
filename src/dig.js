// Presentation only. The round owns its words, deadline and score.
const digBoard = (() => {
  const board = $("core"),
    rock = $("rock"),
    layers = $("layers");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const depth = (w) => layerOf(w, g.pz);
  const bed = board.querySelector(".bed");
  let magma; // The row below bedrock. It stays hidden until a word reaches it.
  const practice = () => S.day === null && S.arch === undefined;
  const layer = (n) => (n > g.pz.bed ? magma : layers.children[n - 6]);
  const stack = (n) => g.r.words.filter((w) => depth(w) === n);
  let hintWord = "",
    revealTimer,
    breakTimer,
    audio;
  const motion = (node, frames, duration, delay = 0) =>
    node.animate(frames, { duration, delay, easing: "ease-out", fill: "backwards" });

  // The artwork has optional bands. Keep the shell in a middle band regardless
  // of the answer, so its position never discloses the fossil's length.
  function terrain(rows) {
    const bands = [...rock.querySelectorAll("[data-y]")];
    const palette =
      {
        1: [7],
        2: [0, 7],
        3: [0, 3, 7],
        4: [0, 1, 3, 7],
        5: [0, 1, 3, 5, 7],
        6: [0, 1, 2, 3, 5, 7],
        7: [0, 1, 2, 3, 4, 5, 7]
      }[rows] || bands.map((_, i) => i);
    rock.setAttribute("viewBox", "0 0 440 " + (45 * rows + 41));
    bands.forEach((band, i) => {
      const index = palette.indexOf(i);
      band.style.display = index < 0 ? "none" : "";
      const row = i === 7 ? rows - 1 : index;
      band.setAttribute("transform", "translate(0 " + (row * 45 - Number(band.dataset.y)) + ")");
    });
    $("magma").setAttribute("transform", "translate(0 " + 45 * rows + ")");
    board.style.setProperty("--rows", rows);
    return palette;
  }
  // What the first word in an empty layer would earn. Fixed clocks and finished rounds show nothing.
  const pays = (n) => (S.untimed || S.bonus !== "layer" || g.r.done ? 0 : n);
  function fillTiles(button, n, word, gold = false, count = 0, seconds = 0) {
    const size = word ? word.length : n;
    // A word beyond bedrock still shows all its letters on the last row.
    button.style.setProperty("--t", Math.min(5.82, (78 - 0.65 * (size - 1)) / size) + "cqw");
    button.style.setProperty("--row-width", Math.min(78, size * 5.82 + (size - 1) * 0.65) + "cqw");
    button.style.setProperty("--letter", Math.min(4.03, 46 / size) + "cqw");
    const tag = el("span", "tag");
    if (count > 1) tag.append(el("b", "", "×" + count));
    button.replaceChildren(el("span", "num", word && n > 5 && button === magma ? size : n));
    const text = word ? word.toUpperCase() : "";
    for (let i = 0; i < size; i++)
      button.append(el("span", word ? (gold ? "slot set gold" : "slot set") : "slot", text[i] || ""));
    button.append(tag);
    if (!word && seconds) button.append(el("span", "earn", "+" + seconds + "s"));
  }
  // Reuse the board for the wide-screen example. Never show the day's answers here.
  function example() {
    $("examplePit").append(board);
    board.classList.remove("hit", "found", "molten");
    magma?.remove();
    const examples = {6: "SENATE", 8: "SEPARATE"};
    const palette = terrain(7);
    layers.replaceChildren();
    for (const [i, band] of palette.entries()) {
      const row = el("div", "layer" + (band <= 3 ? " sand" : ""));
      fillTiles(row, i + 6, examples[i + 6], false, 0, i + 6);
      row.classList.toggle("aim", i + 6 === "SUBSTRATE".length);
      layers.append(row);
    }
  }
  function renderLayer(n, word) {
    const button = layer(n), words = stack(n), seconds = word ? 0 : pays(n);
    fillTiles(button, n, word, word === g.pz.fossil || n >= g.pz.bed, words.length, seconds);
    button.disabled = words.length < 2;
    const index = words.indexOf(word);
    const note = words.length > 1 ? ", " + (index + 1) + " of " + words.length + ". Show next word" : "";
    button.setAttribute(
      "aria-label",
      (n > g.pz.bed ? "Magma, " : n === g.pz.bed ? "Bedrock, " : "") + (n > g.pz.bed ? word.length : n) + " letters, " + (word?.toUpperCase() || "empty") + (seconds ? ", earns " + seconds + " seconds" : "") + note
    );
    button.onclick = () => {
      const next = words[(index + 1) % words.length];
      renderLayer(n, next);
      if (g.live) say(next.toUpperCase() + " · " + words.length + " in this layer", "good");
    };
  }
  function stats() {
    board.classList.toggle("hit", hitBedrock(g.r));
    $("tally").textContent =
      plural(g.r.words.length, "word") + " · " + above(g.r) + " of " + layersIn(g.r) + " layers" + (hitMagma(g.r) ? " + magma" : "");
  }
  function mount(result = false) {
    cancelDigs();
    $(result ? "core2" : "pit").append(board);
    const rows = g.pz.bed - 5,
      palette = terrain(rows);
    layers.replaceChildren();
    board.classList.toggle("found", g.r.words.includes(g.pz.fossil));
    for (let n = 6; n <= g.pz.bed; n++) {
      const index = n - 6;
      const button = el("button", "layer" + (palette[index] <= 3 ? " sand" : ""));
      button.type = "button";
      layers.append(button);
      const words = stack(n);
      const top = result ? (words.includes(g.pz.fossil) ? g.pz.fossil : longest(words)) : words.at(-1);
      renderLayer(n, top);
      if (result && top && !reduced.matches)
        motion(
          button,
          [
            { opacity: 0, translate: "0 -4px" },
            { opacity: 1, translate: "none" }
          ],
          180,
          45 * index
        );
    }
    magma?.remove();
    magma = el("button", "layer magma");
    magma.type = "button";
    bed.append(magma);
    const deep = longest(stack(g.pz.bed + 1));
    magma.hidden = !deep;
    if (deep) renderLayer(g.pz.bed + 1, deep);
    board.classList.toggle("molten", !!deep);
    stats();
    if (result) return;
    $("clock").classList.toggle("free", !!S.untimed);
    $("done").hidden = $("freeLabel").hidden = !S.untimed;
    $("hint").hidden = !practice();
    aim(0);
  }
  function aim(size) {
    for (const [i, row] of [...layers.children].entries())
      row.classList.toggle("aim", size >= 6 && Math.min(size, g.pz.bed) === i + 6);
    $("replay").hidden = !practice() || !!g.typed || !g.r.words.length || reduced.matches;
    hintWord = "";
    $("hint").textContent = "Hint";
  }
  $("hint").onclick = () => {
    if (!g.live || !practice()) return;
    if (hintWord) {
      g.typed = hintWord.slice(g.pre.length, hintWord.length - g.suf.length).toUpperCase();
      drawWord();
      say("Press Enter to drop your word.");
      return;
    }
    const remaining = g.pz.common.filter((w) => !g.r.words.includes(w) && w.length <= g.pz.bed);
    const word = remaining.find((w) => !stack(w.length).length) || remaining[0];
    if (!word) return say("No more hints for this word.");
    aim(word.length);
    hintWord = word;
    $("hint").textContent = "Fill in";
    say(word.length + " letters · Add " + word[g.pre.length].toUpperCase() + " first");
  };
  $("replay").onclick = () => {
    if (!g.live || !practice() || g.typed) return;
    const word = g.r.words.at(-1);
    if (!word) return;
    if (word === g.pz.fossil) board.classList.remove("found");
    say(word.toUpperCase() + " · " + word.length + " letters", "good");
    drop(word);
  };
  // Browsers require a gesture before playing sound. Keep this opt-in
  // local to the page so a restored round never starts audio on its own.
  $("sound").onclick = () => {
    try {
      if (!audio) audio = new AudioContext();
      if (audio.state === "suspended") audio.resume();
    } catch {
      return say("Sound unavailable");
    }
    const enabled = $("sound").getAttribute("aria-pressed") !== "true";
    $("sound").textContent = enabled ? "Sound on" : "Sound off";
    $("sound").setAttribute("aria-pressed", enabled);
    ping(560);
  };
  function ping(freq, delay = 0, volume = 0.05) {
    if (!audio || $("sound").getAttribute("aria-pressed") !== "true") return;
    const t = audio.currentTime + delay,
      o = audio.createOscillator(),
      level = audio.createGain();
    o.frequency.setValueAtTime(freq * 1.06, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.045);
    level.gain.setValueAtTime(0.0001, t);
    level.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    level.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    o.connect(level);
    level.connect(audio.destination);
    o.start(t);
    o.stop(t + 0.23);
  }
  // The top edge is a mask. Moving letters change material as they cross it.
  const canvas = $("dig"),
    ctx = canvas.getContext("2d"),
    pad = 128;
  const mix = (a, b, t) => a + (b - a) * t,
    clip01 = (t) => Math.max(0, Math.min(1, t));
  const smooth = (t) => t * t * (3 - 2 * t);
  let active = [],
    drawing = 0;
  function fitCanvas() {
    const b = board.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 3);
    const w = Math.round(b.width * d),
      h = Math.round((b.height + pad) * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(d, 0, 0, d, 0, pad * d);
    return b;
  }
  function rounded(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function face(tile, x, y, w, h, angle, sub) {
    const { c, locked, gold } = tile;
    const bg = sub ? (gold ? "#ffdf88" : "#fff4d8") : locked ? "#2D68C7" : "#fff";
    const ink = sub ? "#673c23" : locked ? "white" : "#14294a";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const r = w * 0.17;
    rounded(-w / 2, 2 - h / 2, w, h, r, sub ? "#bd8050" : locked ? "#154c9f" : "#bdd5f6");
    rounded(-w / 2, -h / 2, w, h, r, bg);
    if (!sub && !locked) {
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#4785d7";
      ctx.stroke();
    }
    ctx.fillStyle = ink;
    ctx.font = "800 " + w * 0.63 + "px " + tile.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(c);
    ctx.fillText(c, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    ctx.restore();
  }
  function flight(tile, t, board) {
    const { x, y, w, h, dx, dy, dw, dh, tilt, travel } = tile;
    if (t >= Math.max(travel, 388)) return;
    const u = clip01((t - 82) / 180),
      q = clip01((t - 262) / (travel - 262));
    const lift = Math.sin(clip01(t / 164) * Math.PI) * 7;
    const px = mix(x, dx, smooth(clip01((t - 25) / 234)));
    const py = t < 262 ? y * (1 - u * u) - lift : dy * q;
    const width = mix(w, dw, smooth(u)),
      height = mix(h, dh, smooth(u));
    const angle = tilt * Math.sin(clip01(t / 274) * Math.PI);
    if (t < travel) {
      if (py < height) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, -pad, board.width, pad);
        ctx.clip();
        face(tile, px, py, width, height, angle, false);
        ctx.restore();
      }
      if (py > -height) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, board.width, board.height);
        ctx.clip();
        const trail = Math.min(py, dh * 1.45);
        if (trail > 0) {
          const g = ctx.createLinearGradient(0, py - trail, 0, py);
          g.addColorStop(0, "rgba(255,222,153,0)");
          g.addColorStop(1, "rgba(255,232,171,.72)");
          rounded(px - dw * 0.44, py - trail, dw * 0.88, trail, 4, g);
        }
        // Once submerged, leave the letters visible through the empty pockets.
        ctx.globalAlpha = 0.62 + 0.38 * smooth(clip01((py - dy + dh) / dh));
        face(tile, px, py, dw, dh, 0, true);
        ctx.restore();
      }
    }
    // The cut closes just after each tile goes under.
    if (t > 214 && t < 388) {
      const f = Math.sin((Math.PI * (t - 214)) / 174);
      rounded(dx - dw * 0.58 * f, 0, dw * 1.16 * f, 4 * f, 2, "#b17b43");
    }
  }
  function scatter(d, x, y, at, count, type) {
    const bright = type === "gold",
      surface = type === "entry";
    const colors = bright
      ? ["#ffe89c", "#fbae38", "#fff6d7"]
      : surface
        ? ["#d19a5f", "#ebc58e", "#b8743c", "#f3dcb3"]
        : ["#f4c282", "#ffedbc", "#e2a565"];
    for (let i = 0; i < count; i++) {
      const sign = i % 2 ? 1 : -1,
        reach = (0.4 + Math.random() * 0.6) * (bright ? 55 : surface ? 26 : 22);
      d.chips.push({
        x,
        y,
        at: at + Math.random() * 35,
        vx: sign * reach,
        up: (0.35 + Math.random() * 0.65) * (bright ? 45 : surface ? 18 : 17),
        r: (bright ? 4 : 2.9) * (0.45 + Math.random() * 0.7),
        color: colors[i % colors.length],
        life: (bright ? 460 : 305) * (0.7 + Math.random() * 0.3),
        bright,
        spin: sign * (1 + Math.random() * 4)
      });
    }
  }
  function grains(d, t) {
    for (const p of d.chips) {
      const q = (t - p.at) / p.life;
      if (q < 0 || q >= 1) continue;
      const x = p.x + p.vx * q,
        y = p.y - 4 * p.up * q * (1 - q) + q * q * 8,
        r = p.r * (1 - q * q);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.spin * q);
      ctx.fillStyle = p.color;
      if (p.bright) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.65);
        for (let k = 0; k < 4; k++) {
          ctx.quadraticCurveTo(0, 0, r * 1.65, 0);
          ctx.rotate(Math.PI / 2);
        }
        ctx.fill();
      } else rounded(-r, -r * 0.7, r * 2, r * 1.4, r * 0.5, p.color);
      ctx.restore();
    }
  }
  function drawDig(now) {
    drawing = 0;
    const b = fitCanvas();
    ctx.clearRect(-1, -pad, b.width + 2, b.height + pad + 2);
    active = active.filter((d) => {
      const t = (now - d.start) / d.speed;
      if (t > d.end || !d.first.isConnected) return false;
      // A resize or rotation can change both the column width and the row height mid-drop.
      ctx.save();
      ctx.scale(b.width / d.bounds.width, b.height / d.bounds.height);
      for (const tile of d.tiles) flight(tile, t - tile.lag, d.bounds);
      grains(d, t);
      ctx.restore();
      return true;
    });
    if (active.length) drawing = requestAnimationFrame(drawDig);
  }
  function cancelDigs() {
    clearTimeout(revealTimer);
    drain();
    cancelAnimationFrame(drawing);
    active = [];
    drawing = 0;
    ctx?.clearRect(-1, -pad, canvas.width + 1, canvas.height + pad);
    for (const el of [$("tiles"), rock, $("msg"), bed, board, $("boom")])
      el.getAnimations().forEach((a) => a.cancel());
  }
  // The rarest moment in the game. As the word falls, magma wells up from the bottom of the window
  // to the magma row. Then the magma outside the board fades and leaves the board behind.
  let flood;
  function drain() {
    clearTimeout(breakTimer);
    flood?.remove();
    flood = null;
    board.classList.remove("flooding");
  }
  // The flood is measured for one window size. If that changes, end it early.
  addEventListener("resize", () => {
    if (!flood) return;
    drain();
    board.classList.toggle("molten", hitMagma(g.r));
  });
  function pour(line, rise, hold, fade, at) {
    drain();
    const box = board.getBoundingClientRect(),
      width = document.documentElement.clientWidth,
      unit = line.height / 41, // One unit of the soil artwork, so both surfaces match.
      head = 40,
      height = innerHeight - line.top + head;
    flood = el("div");
    flood.id = "flood";
    flood.style.cssText = `left:${-box.left}px;top:${line.top - box.top - head}px;width:${width}px;height:${height}px`;
    const lava = el("div"), wave = 220 * unit;
    for (const [y, swell, drift] of [[-4, 5, -0.6], [2, 5, 0.8], [12, 4, -1]]) {
      // Each surface is a row of waves, wide enough to drift by one without showing an end.
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
      let d = `M${-wave} ${head + y * unit}`;
      for (let x = -wave; x < width + wave; x += wave) d += `q${wave / 4} ${-swell * unit} ${wave / 2} 0t${wave / 2} 0`;
      path.setAttribute("d", d + `V${height + 20}H${-wave}Z`);
      svg.append(path);
      lava.append(svg);
      motion(path, [{ transform: "none" }, { transform: `translateX(${drift * wave}px)` }], at + rise + hold + fade);
    }
    flood.append(lava);
    rock.after(flood);
    board.classList.add("flooding");
    lava.animate(
      [
        { transform: `translateY(${height}px)`, easing: "cubic-bezier(.3,.1,.3,1)" },
        { transform: "translateY(-9px)", offset: 0.82, easing: "ease-in-out" },
        { transform: "none" }
      ],
      { duration: rise, delay: at, fill: "backwards" }
    );
    const last = flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, delay: at + rise + hold, easing: "ease-in-out", fill: "forwards" });
    const mine = flood;
    last.onfinish = () => { if (flood === mine) drain(); };
    // The board's own magma appears while the flood covers it.
    breakTimer = setTimeout(() => board.classList.add("molten"), at + rise);
  }
  function breakThrough(d, travel, speed, fx) {
    const at = travel - 60, // The surface arrives just before the word does.
      { width, height } = d.bounds;
    pour(bed.getBoundingClientRect(), 620, 380, 900, at * speed - 620);
    navigator.vibrate?.([0, at * speed, 60, 40, 180]);
    const jolt = [0, -7, 6, -5, 5, -3, 3, -1, 0].map((x, i) => [x, i % 2 ? 4 : 0]);
    fx(board, jolt.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), 560, at);
    fx(flood, jolt.map(([x, y]) => ({ transform: `translate(${-x}px, ${-y}px)` })), 560, at); // Only the board shakes.
    fx(
      $("boom"),
      [
        { opacity: 0, transform: "translateY(60%) scale(.7)" },
        { opacity: 1, transform: "translateY(-6%) scale(1.06)", offset: 0.16 },
        { opacity: 1, transform: "none", offset: 0.26 },
        { opacity: 1, transform: "none", offset: 0.75 },
        { opacity: 0, transform: "translateY(-25%)" }
      ],
      1500,
      at + 60
    );
    for (let i = 0; i < 90; i++) {
      const reach = Math.random();
      d.chips.push({
        x: width * Math.random(),
        y: height * 0.97,
        at: at + Math.random() * 620,
        vx: (Math.random() - 0.5) * 90,
        up: height * (0.25 + reach * 0.85),
        r: 2 + Math.random() * 4,
        color: ["#ffd166", "#f47a1f", "#fff1b8", "#d9441a"][i % 4],
        life: 700 + Math.random() * 700,
        bright: i % 3 === 0,
        spin: (Math.random() - 0.5) * 6
      });
    }
    d.end = Math.max(d.end, at + 2100);
  }
  function drop(w) {
    const n = depth(w),
      r = layer(n),
      deep = n > g.pz.bed,
      gold = w === g.pz.fossil || n >= g.pz.bed,
      speed = S.untimed ? 1 : 0.78;
    const reveal = w === g.pz.fossil && !board.classList.contains("found");
    stats();
    if (deep) magma.hidden = false;
    renderLayer(n, w);
    if (reduced.matches || !ctx?.roundRect) {
      drawWord();
      if (reveal) board.classList.add("found");
      if (deep) board.classList.add("molten");
      ping(392);
      return;
    }
    // Measure a full rack even if the player typed the entire word.
    drawWord(w);
    const sources = [...$("tiles").children].map((e) => e.getBoundingClientRect());
    drawWord();
    const b = fitCanvas(),
      slots = [...r.querySelectorAll(".slot")],
      font = getComputedStyle(r).fontFamily;
    // The fall to magma is slower, so the flood has time to rise and meet the word.
    const travel = 308 + 46 * (n - 6) + (deep ? 480 : 0),
      mid = (slots.length - 1) / 2,
      lagStep = Math.min(34, 155 / mid);
    if (reveal) {
      clearTimeout(revealTimer);
      revealTimer = setTimeout(() => board.classList.add("found"), travel * speed);
    }
    const d = {
      bounds: b,
      first: slots[0],
      tiles: [],
      chips: [],
      speed,
      start: performance.now(),
      end: travel + mid * lagStep + 570
    };
    const fx = (el, frames, dur, at) => motion(el, frames, dur * speed, at * speed);
    // Read positions before scheduling the arrival animation.
    const targets = slots.map((slot) => slot.getBoundingClientRect());
    slots.forEach((slot, i) => {
      const a = sources[i],
        dest = targets[i],
        rel = i - mid,
        lag = Math.abs(rel) * lagStep;
      const dx = dest.left - b.left + dest.width / 2,
        dy = dest.top - b.top + dest.height / 2;
      const tilt = (-rel / mid) * 0.14;
      const surface = {
        color: deep ? "#7a1f08" : gold ? "#543808" : "#102950",
        background: deep ? "#fff1b8" : gold ? "#ffdc87" : "#fffdf6",
        boxShadow: deep ? "0 2px #a32c0e" : gold ? "0 2px #bd7d2a" : "0 2px #cfb391"
      };
      d.tiles.push({
        x: a.left + a.width / 2 - b.left,
        y: a.top + a.height / 2 - b.top,
        w: a.width,
        h: a.height,
        dx,
        dy,
        dw: dest.width,
        dh: dest.height,
        c: w[i].toUpperCase(),
        font,
        locked: i < g.pre.length || i >= w.length - g.suf.length,
        gold,
        tilt,
        travel,
        lag
      });
      scatter(d, dx, 1, 239 + lag, 4, "entry");
      scatter(d, dx, dy + dest.height * 0.4, travel + lag, 2, "earth");
      // Preserve the empty socket during transit. Compress at impact, then spring into place.
      fx(
        slot,
        [
          {
            transform: "translateY(0)",
            color: "transparent",
            background: deep ? "transparent" : "#5a2c0b35",
            boxShadow: deep ? "none" : "inset 0 2px #52260d20",
            offset: 0
          },
          { ...surface, transform: "translateY(3px) scale(1.08,.83)", offset: 0.045 },
          { transform: "translateY(-5px) scale(.98,1.08)", offset: 0.36 },
          { transform: "translateY(0) scale(1.02,.98)", offset: 0.69 },
          { transform: "translateY(-1px)", offset: 1 }
        ],
        245,
        travel + lag - 10
      );
    });
    // Ripple from the center out through each crossed seam.
    for (let j = 6; j < Math.min(n, g.pz.bed + 1); j++) {
      const above = [...layer(j).querySelectorAll(".slot")];
      above.forEach((s, i) => {
        const rel = i - (above.length - 1) / 2,
          at = 247 + (j - 5.5) * 46 + Math.abs(rel) * lagStep;
        fx(
          s,
          [
            { translate: "0 0" },
            { translate: "0 3px", offset: 0.28 },
            { translate: "0 -1.6px", offset: 0.62 },
            { translate: "0 0" }
          ],
          185,
          at
        );
      });
    }
    fx(
      rock,
      [
        { transform: "scaleY(1)" },
        { transform: "scaleY(.987)", offset: 0.3 },
        { transform: "scaleY(1.004)", offset: 0.62 },
        { transform: "scaleY(1)" }
      ],
      245,
      225
    );
    if (deep) breakThrough(d, travel, speed, fx);
    fx(r.querySelector(".tag"), [{ opacity: 0 }, { opacity: 1 }], 120, travel + mid * lagStep);
    const hit = travel + 55;
    if (gold && !deep) {
      if (w === g.pz.fossil) {
        const shell = $("ammonite").getBoundingClientRect();
        scatter(d, shell.x - b.x + shell.width / 2, shell.y - b.y + shell.height / 2, hit, 14, "gold");
      } else {
        for (const frac of [0.08, 0.32, 0.68, 0.92])
          scatter(
            d,
            b.width * frac,
            targets[0].top - b.top + targets[0].height / 2,
            hit + 100 * Math.abs(0.5 - frac),
            6,
            "gold"
          );
        fx(
          bed,
          [
            { transform: "scale(1)" },
            { transform: "scale(1.14)", offset: 0.4 },
            { transform: "scale(1)" }
          ],
          400,
          hit
        );
      }
    }
    active.push(d);
    if (!drawing) drawDig(d.start);
    const t = (travel * speed) / 1000;
    ping(175, 0.24 * speed, 0.047);
    ping(135, 0.29 * speed, 0.025);
    ping(200 + (g.pz.bed - n) * 24, t, 0.07);
    ping(392, t + 0.055, 0.035);
    ping(494, t + 0.105, 0.027);
    if (deep) {
      ping(62, t - 0.05, 0.22);
      ping(49, t + 0.12, 0.2);
      for (const [i, note] of [392, 494, 587, 784, 988, 1175, 1568].entries()) ping(note, t + 0.2 + i * 0.09, 0.06);
    } else if (gold) {
      ping(784, t + 0.13);
      ping(988, t + 0.23);
      ping(1175, t + 0.35);
    }
    fx(
      $("tiles"),
      [
        { opacity: 0, transform: "translateY(-5px)" },
        { opacity: 1, transform: "none" }
      ],
      115,
      364
    );
    fx($("msg"), [{ opacity: 0 }, { opacity: 1 }], 110, 477);
  }

  return { mount, aim, drop, example };
})();
