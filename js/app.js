"use strict";
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* tryb prywatny */ } } };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));

  // ── ruch: wspólny wyłącznik (przycisk w stopce, ustawienie systemu)
  const motion = $("#motion"), STOP = motion.textContent; let calm = store.get("ruch") === "nie" || (reduced.matches && store.get("ruch") !== "tak");
  const cosmos = window.Space, sky = cosmos && cosmos.stars($("#stars")), earths = cosmos ? $$(".earth").map(cosmos.earth).filter(Boolean) : [];   // bez WebGL strona działa dalej, tylko bez gwiazd
  const seen = new Set(), loops = $$("[data-loop]"), decks = $$("[data-tiles]").map(el => ({ el, tiles: $$("li:not(.more)", el), live: 0, hovered: -1 })), demo = $("[data-demo]"), results = $$(".result video", demo);
  let raf = 0, risen = false;                  // risen: rolki wyszły zza horyzontu, dopiero wtedy pobieram filmy
  const play = v => { const p = v.play(); if (p) p.catch(() => {}); };
  function frame(ms) {
    raf = 0; const t = ms / 1000;
    if (sky) sky.draw(t, calm);
    for (const e of earths) if (seen.has(e.el) || calm) e.draw(calm ? 0 : t);
    if (!calm) fly(t);
    if (!calm && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function videos() {
    for (const v of loops) if (!calm && seen.has(v) && risen) play(v); else v.pause();
    for (const d of decks) { const on = d.hovered >= 0 ? d.hovered : d.live, here = !calm && seen.has(d.el); d.tiles.forEach((li, i) => { const v = $("video", li); li.classList.toggle("on", here && d.hovered < 0 && i === on); if (here && i === on) play(v); else if (v.played.length) v.load(); }); }      // load() wraca do klatki z efektem
    for (const v of results) if (!calm && seen.has(demo) && v.classList.contains("on") && demo.dataset.step === "3") play(v); else v.pause();
  }
  function apply() { root.classList.toggle("calm", calm); motion.setAttribute("aria-pressed", String(calm)); motion.textContent = calm ? motion.dataset.on : STOP; earths.forEach(e => e.size()); scroll(); if (calm) show(3); videos(); wake(); }
  motion.addEventListener("click", () => { calm = !calm; store.set("ruch", calm ? "nie" : "tak"); apply(); motion.scrollIntoView({ block: "nearest" }); });
  reduced.addEventListener("change", () => { calm = reduced.matches; apply(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { videos(); wake(); } });
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); videos(); }, { threshold: [0, .25] });
  [...earths.map(e => e.el), ...loops, ...decks.map(d => d.el), demo].forEach(el => io.observe(el));
  if (sky) {
    addEventListener("pointermove", e => { if (e.pointerType !== "touch") sky.point(e.clientX, e.clientY); }, { passive: true });
    addEventListener("touchmove", e => sky.point(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    addEventListener("touchend", sky.leave, { passive: true }); root.addEventListener("pointerleave", sky.leave);
  }
  addEventListener("resize", () => { if (sky) sky.size(); earths.forEach(e => e.size()); scroll(); if (calm) wake(); }, { passive: true });

  // ── przewijanie: filmy wschodzą zza horyzontu, a głowica jedzie po osi czasu
  const hero = $(".hero"), work = $("[data-work]"); let queued = false;
  function scroll() {
    queued = false; if (calm) { hero.style.removeProperty("--p"); hero.classList.remove("gone"); edit(1); return; }
    const p = clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight), 0, 1), h = innerHeight, r = work.getBoundingClientRect(), extra = r.height - h;
    if (risen !== p > .01) { risen = !risen; videos(); }
    hero.style.setProperty("--p", p.toFixed(4)); hero.classList.toggle("gone", p > .4);
    edit(clamp(extra > h * .3 ? (h * .3 - r.top) / (h * .3 + extra * .9) : (h * .8 - r.top) / (h * .7), 0, 1));
  }
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(scroll); } }, { passive: true });

  // ── mały agent na pierwszym ekranie: wychyla się zza horyzontu, potem zwiedza wolne niebo; dotknięty cieszy się i robi fikołka
  const pal = $(".pal"), look = { x: 0, y: 0, at: -9 }, P = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, until: 0, last: 0, spin: 0, joy: 0, w: 0, n: 0, W: 0, out: false, hit: 0, side: 0, spots: [], horizon: 0 };
  addEventListener("pointermove", e => { look.x = e.clientX; look.y = e.clientY; look.at = performance.now() / 1000; }, { passive: true });
  function sky0() {                            // wolne miejsca: obok tekstu, a gdy ekran wąski, pas między tekstem a horyzontem
    const W = P.W = $(".stage").clientWidth, H = $(".stage").offsetHeight, w = P.w = pal.offsetWidth, tall = w * 1.27, box = $(".copy"), top = box.offsetTop, el = [...box.children], y0 = top + el[0].offsetTop, last = el[el.length - 1], y1 = top + last.offsetTop + last.offsetHeight, wide = Math.max(...el.map(e => e.offsetWidth)), side = (W - wide) / 2;
    const arc = x => H * .79 + (x + w / 2 - W / 2) ** 2 / W * .2;                                          // przybliżony łuk horyzontu
    P.horizon = arc; P.spots = []; P.text = [(W - wide) / 2 - w, y0 - tall, (W + wide) / 2, y1];                    // tu nie wlatuje: tekst z marginesem na jego rozmiar
    if (side > w * 2.2) for (const k of [.24, .5, .74]) for (const s of [0, 1]) { const x = s ? W - side + (side - w) * (.3 + k * .45) : (side - w) * (.7 - k * .45); P.spots.push([x, y0 + (y1 - y0) * k - tall / 2]); }
    const gap = H * .79 - y1; if (gap > tall * 1.15) for (const k of [.1, .32, .68, .9]) P.spots.push([(W - w) * k, y1 + (gap - tall) * .5]);
    if (!P.spots.length) P.spots.push([W * .08, H * .79 - tall * .64], [W * .92 - w, H * .79 - tall * .64]);   // bardzo ciasno: tylko wygląda zza horyzontu
  }
  const inText = (a, b) => { const [l, u, r, d] = P.text; return a > l && a < r && b > u && b < d; };
  const clear = (x, y) => { if (inText(P.x, P.y)) return !inText(x, y); for (let i = 1; i <= 12; i++) { if (inText(P.x + (x - P.x) * i / 12, P.y + (y - P.y) * i / 12)) return false; } return true; };
  function walls() {                           // krawędzie okna, pasek u góry i horyzont odbijają; ściana, która najechała na agenta, popycha go mocniej
    const push = (v, over) => Math.min(620, Math.max(Math.abs(v) * .8, 130 + over * 7)), hit = side => { P.hit = 1; P.side = side; }, r = P.W - P.w - 6, low = P.horizon(P.x) - P.w * .5;
    if (P.x < 6) { P.vx = push(P.vx, 6 - P.x); P.x = 6; hit(0); } else if (P.x > r) { P.vx = -push(P.vx, P.x - r); P.x = r; hit(0); }
    if (P.y < 74) { P.vy = push(P.vy, 74 - P.y); P.y = 74; hit(1); } else if (P.y < low) P.out = true; else if (P.out) { P.vy = -push(P.vy, P.y - low); P.y = low; hit(1); }
  }
  function fly(t) {
    if (!pal || !hero || hero.classList.contains("gone")) { P.last = 0; return; }
    if (!P.w) { if (!pal.offsetWidth) return; sky0(); const x = P.W * (Math.random() < .5 ? .08 + Math.random() * .16 : .74 + Math.random() * .14); P.x = P.tx = x; P.y = P.horizon(x) + P.w * .6; P.ty = P.horizon(x) - P.w * .8; P.until = t + 4.2; pal.classList.add("here"); }
    const dt = Math.min(.05, t - (P.last || t)); P.last = t;
    if (t > P.until) {                         // następne miejsce: nie to samo, co jakiś czas znów za horyzont
      const x = P.W * (.1 + Math.random() * .72), y = P.horizon(x) - P.w * .8, far = P.spots.filter(q => Math.hypot(q[0] - P.tx, q[1] - P.ty) > P.w && clear(...q));
      if (++P.n % 5 === 4 && clear(x, y) || !far.length) { if (clear(x, y)) { P.tx = x; P.ty = y; } } else [P.tx, P.ty] = far[Math.floor(Math.random() * far.length)];
      P.until = t + 6 + Math.random() * 4;
    }
    const dx = P.tx - P.x, dy = P.ty - P.y, near = Math.hypot(dx, dy), pull = Math.min(1, 90 / Math.max(near, 1)) * 1.1;   // daleko leci równo, blisko łagodnie siada
    P.vx += (dx * pull - P.vx * 1.5) * dt; P.vy += (dy * pull - P.vy * 1.5) * dt; P.x += P.vx * dt; P.y += P.vy * dt; walls();
    if (P.spin > 0) P.spin = Math.max(0, P.spin - dt / .9); const flip = P.spin ? 360 * (1 - P.spin) ** 2 * (3 - 2 * (1 - P.spin)) : 0;
    P.hit = Math.max(0, P.hit - dt / .55); const q = P.hit ** 2 * Math.cos((1 - P.hit) * 9) * .24, sx = 1 + (P.side ? .6 : -1) * q, sy = 1 + (P.side ? -1 : .6) * q;   // zderzenie: spłaszcza się i sprężynuje
    const px = P.x + Math.sin(t * .7) * 5, py = P.y + Math.sin(t * 1.15) * 6 - Math.sin(P.spin * Math.PI) * P.w * .5, tilt = clamp(P.vx * .16, -16, 16) + Math.sin(t * .9) * 4;
    pal.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)}) rotate(${(tilt + flip).toFixed(1)}deg)`;
    const live = t - look.at < 3, ex = live ? (look.x - px - P.w / 2) / 220 : near > 40 ? dx / 160 : Math.sin(t * .8), ey = live ? (look.y - py - P.w * .6) / 220 : near > 40 ? dy / 160 : -.3;
    pal.style.setProperty("--ex", clamp(ex, -1, 1).toFixed(2)); pal.style.setProperty("--ey", clamp(ey, -1, 1).toFixed(2)); pal.classList.toggle("joy", t < P.joy);
  }
  if (pal) { pal.addEventListener("mousedown", e => e.preventDefault()); pal.addEventListener("pointerdown", () => { P.joy = performance.now() / 1000 + 1.6; if (!P.spin) P.spin = 1; }); addEventListener("resize", () => { if (!P.w) return; sky0(); P.tx = clamp(P.tx, 6, P.W - P.w - 6); P.ty = Math.min(P.ty, P.horizon(P.tx) - P.w * .8); P.until = Math.min(P.until, performance.now() / 1000 + .9); }, { passive: true }); }

  // ── trzy rolki na wąskim ekranie: przesuwane palcem albo myszą, dotknięta boczna wjeżdża na środek
  const stage = $(".stage"), reels = $(".reels"), dots = $$(".dots i"); let x = 0, goal = 0, drag = null, glide = 0;
  const place = v => { x = v; reels.style.setProperty("--x", x.toFixed(4)); const at = clamp(Math.round(x), -1, 1) + 1; dots.forEach((d, i) => d.classList.toggle("on", i === at)); };
  const step = () => { const d = goal - x; if (calm || Math.abs(d) < .002) { glide = 0; place(goal); } else { place(x + d * .16); glide = requestAnimationFrame(step); } };
  const slide = to => { goal = clamp(to, -1, 1); cancelAnimationFrame(glide); glide = requestAnimationFrame(step); };
  const fit = () => { const on = innerWidth < $(".mid", reels).offsetWidth * 2.9; if (on !== stage.classList.contains("swipe")) { stage.classList.toggle("swipe", on); if (!on) { cancelAnimationFrame(glide); goal = 0; place(0); } } };
  stage.addEventListener("pointerdown", e => {
    if (e.button || !e.isPrimary || !stage.classList.contains("swipe") || !(calm || hero.classList.contains("gone")) || e.target.closest("a,.copy,.after")) return;
    cancelAnimationFrame(glide); drag = { id: e.pointerId, x0: e.clientX, from: x, last: e.clientX, t: e.timeStamp, v: 0, w: $(".mid", reels).offsetWidth, far: false };
  });
  addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x0; if (Math.abs(dx) > 6) drag.far = true;
    drag.v = .6 * drag.v + .4 * (e.clientX - drag.last) / Math.max(1, e.timeStamp - drag.t); drag.last = e.clientX; drag.t = e.timeStamp;
    const to = drag.from - dx / drag.w, end = clamp(to, -1, 1); place(end + (to - end) * .25);        // za ostatnią rolką lekki opór
  }, { passive: true });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag, base = Math.round(d.from), dx = e.clientX - d.x0; drag = null;
    if (e.type === "pointercancel") return slide(Math.round(x));
    if (!d.far) { const off = (e.clientX - innerWidth / 2) / d.w; return slide(base + (off > .5 ? 1 : off < -.5 ? -1 : 0)); }
    slide(Math.abs(dx) > d.w * .22 || Math.abs(d.v) > .35 ? base - Math.sign(Math.abs(d.v) > .35 ? d.v : dx) : base);
  };
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop); addEventListener("resize", fit, { passive: true }); fit();

  // ── oś czasu: co głowica minie, to jest zmontowane (działa też w drugą stronę)
  const rail = $(".rail"), wave = $(".audio", rail), BARS = 84, bars = Array.from({ length: BARS }, (_, i) => { const b = document.createElement("i"); b.style.setProperty("--h", (.3 + .7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .41))).toFixed(2)); if (i > BARS * .87) b.className = "loud"; wave.append(b); return [b, i / BARS]; });
  const marks = [...bars, ...$$(".caps b", rail).map((b, i) => [b, .04 + i * .138]), ...$$(".gfx b", rail).map((b, i) => [b, [.07, .36, .83][i]]), ...$$(".video s", rail).map((b, i) => [b, [.25, .5, .8][i]]), [$(".video u", rail), .55], ...$$(".video i", rail).map((b, i) => [b, [.02, .27, .6, .82][i]])];
  const status = $$(".status li"), FROM = [0, .3, .52, .66, .84];
  function edit(t) {
    rail.style.setProperty("--t", t.toFixed(4)); for (const [el, at] of marks) el.classList.toggle("ok", t > at);
    const now = FROM.findLastIndex(f => t >= f); status.forEach((li, i) => li.classList.toggle("on", i === now));
  }

  // ── kafelki stylów (talia kart): ożywa i wysuwa się jeden naraz, po kolei; najechany ma pierwszeństwo
  for (const d of decks) d.tiles.forEach((li, i) => {
    li.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { d.hovered = i; videos(); } });
    li.addEventListener("pointerleave", () => { if (d.hovered === i) { d.live = i; d.hovered = -1; videos(); } });
    $("video", li).addEventListener("ended", e => { if (d.hovered === i) { e.target.currentTime = 0; play(e.target); } else { d.live = (i + 1) % d.tiles.length; videos(); } });
  });

  // ── agent: oczy patrzą tam, gdzie kursor
  const bots = $$(".bot:not(.pal)");
  addEventListener("pointermove", e => {
    if (calm || e.pointerType === "touch") return;
    for (const b of bots) {
      const q = b.getBoundingClientRect(); if (q.bottom < 0 || q.top > innerHeight) continue;
      b.style.setProperty("--ex", clamp((e.clientX - q.x - q.width / 2) / 260, -1, 1).toFixed(2)); b.style.setProperty("--ey", clamp((e.clientY - q.y - q.height / 2) / 260, -1, 1).toFixed(2));
    }
  }, { passive: true });

  // ── pokaz: zdanie wpisuje się samo, po chwili wychodzi gotowa rolka, potem kolejny styl
  const typed = $("[data-type]", demo), said = $("[data-say]", demo), steps = $$("[data-from]", demo), clips = $$("[data-set]", demo);
  function show(n) { demo.dataset.step = n; steps.forEach(el => el.classList.toggle("in", n >= +el.dataset.from)); }
  const ready = async () => { while (calm || document.hidden || !seen.has(demo)) await wait(300); };
  async function tell() {
    for (let k = 0; ; k = (k + 1) % results.length) {
      await ready(); const text = results[k].dataset.prompt;
      show(0); videos(); await wait(700); clips.forEach(el => el.classList.toggle("on", +el.dataset.set === k)); results.forEach((v, i) => { v.classList.toggle("on", i === k); if (i === k && v.readyState) v.currentTime = 0; });
      for (let i = 1; i <= text.length; i++) { typed.textContent = text.slice(0, i); await wait(48); }
      await wait(450); typed.textContent = ""; said.textContent = text; await ready(); show(1); await wait(600); show(2); await wait(1900); await ready(); show(3); videos(); await wait((results[k].duration || 7.6) * 1000);
    }
  }

  // ── menu: podświetla sekcję, w której jesteś; zmiana języka zostawia w tym samym miejscu
  const links = $$(".nav nav a"), lang = $(".lang"), spy = new IntersectionObserver(es => { for (const e of es) { const a = links.find(l => l.hash === "#" + e.target.id); if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); } }, { rootMargin: "-45% 0px -54% 0px" });
  links.forEach(l => spy.observe($(l.hash)));
  lang.addEventListener("click", () => { const a = links.find(l => l.hasAttribute("aria-current")); lang.hash = a ? a.hash : ""; });

  apply(); tell();
})();
