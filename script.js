// Village AI: navigation, story motion, interactive sections and the enquiry form
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Menu ----------
  const menuBtn = $(".menu-btn"), menu = $("#menu");
  let menuAt = 0;
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menuAt = scrollY;
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (e) => { if (menu.classList.contains("open") && !e.target.closest(".top")) setMenu(false); });
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  addEventListener("scroll", () => { if (menu.classList.contains("open") && Math.abs(scrollY - menuAt) > 60) setMenu(false); }, { passive: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  matchMedia("(min-width: 961px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  // ---------- Story motion ----------
  // Large lines light up word by word as they are read
  $$(".lit").forEach((p) => {
    const words = p.textContent.trim().split(/\s+/);
    p.replaceChildren(...words.flatMap((w) => {
      const s = document.createElement("span");
      s.className = "w"; s.textContent = w;
      return [s, " "];
    }));
  });
  const lits = $$(".lit").map((el) => ({ el, words: $$(".w", el) }));
  const swaps = $$(".swap").map((el) => ({ steps: $$(".swap-steps li", el), photos: $$(".swap-stage .ph", el), stage: $(".swap-stage", el), on: -1 }));
  const opening = $(".opening"), wipe = $(".wipe"), closing = $(".closing"), closingLines = $$(".closing li");
  const words = $$(".words li"), now = $("#now"), chapters = $$("[data-chapter]");
  const choose = (list, i) => list.forEach((x, j) => x.classList.toggle("on", j === i));
  // How far a tall section has been scrolled through, 0 to 1
  const through = (el) => { const r = el.getBoundingClientRect(); return clamp(-(r.top - 72) / Math.max(1, r.height - innerHeight + 72)); };

  const frame = () => {
    const h = innerHeight, page = document.documentElement.scrollHeight - h;
    $("#progress").style.setProperty("--read", page > 0 ? clamp(scrollY / page) : 0);
    lits.forEach(({ el, words }) => {
      const r = el.getBoundingClientRect();
      if (!r.height || r.top > h || r.bottom < 0) return;
      const n = calm ? words.length : Math.ceil(clamp((h * .86 - r.top) / (r.height + h * .36)) * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    });
    swaps.forEach((s) => {
      if (innerWidth <= 960 && s.stage) {
        const edge = s.stage.getBoundingClientRect().bottom;
        s.steps.forEach((li) => {
          const r = li.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(li);
          const top = t.getBoundingClientRect().top;
          li.style.opacity = r.bottom < 0 || r.top > innerHeight ? "" : clamp((top - edge + 16) / 44);
        });
      } else if (s.steps[0].style.opacity !== "") s.steps.forEach((li) => { li.style.opacity = ""; });
      if (!s.stage.offsetHeight) return;
      const small = innerWidth <= 960, line = small ? h * .76 : h * .55;
      let best = 0, d = Infinity;
      s.steps.forEach((li, i) => { const r = li.getBoundingClientRect(), x = Math.abs((r.top + r.bottom) / 2 - line); if (x < d) { d = x; best = i; } });
      if (best !== s.on) { s.on = best; choose(s.steps, best); choose(s.photos, best); }
    });
    words.forEach((w) => w.classList.toggle("on", calm || w.getBoundingClientRect().top < h * .8));
    if (opening && !calm) opening.style.setProperty("--out", clamp(scrollY / h));
    if (wipe) wipe.style.setProperty("--p", clamp((through(wipe) - .12) / .7));
    if (closing) choose(closingLines, Math.min(closingLines.length - 1, Math.floor(through(closing) * closingLines.length)));
    if (now) {
      const c = chapters.find((x) => { const r = x.getBoundingClientRect(); return r.height && r.top <= h * .4 && r.bottom > h * .4; });
      if (c) now.textContent = c.dataset.chapter;
      now.classList.toggle("on", !!c);
    }
  };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } };
  addEventListener("scroll", queue, { passive: true });
  new ResizeObserver(queue).observe(document.body);
  frame();

  // ---------- Floating: words and photos drift in from below and out above ----------
  const FLOAT = "main h1, main h2, main h3, main h4, main p, main dt, main dd, main summary, .two > *, .film li, .words li, .stage-tabs button, .pick-list button, .stage-body li, .exp .ph, .prog .ph, .founder .ph, .trio a, .ctas, .demo canvas, .demo label, .prog li, .gcards li, .gnum, .next-link";
  const SKIP = ".opening, .swap, .wipe, .closing, .enquiry, .sent, .words, .lit, details > *:not(summary)";
  if (!calm) {
    const all = $$(FLOAT).filter((el) => !el.closest(SKIP) && !el.parentElement.closest(".fl") && !(el.parentElement.matches && el.parentElement.closest(".trio a, .film li, .two > *")));
    const items = all.filter((el) => !all.some((o) => o !== el && o.contains(el))).map((el, i) => ({ el, v: 0, k: .85 + (i % 3) * .25, live: false }));
    const byEl = new Map(items.map((x) => [x.el, x]));
    items.forEach((x) => x.el.classList.add("fl"));
    const watch = new IntersectionObserver((es) => es.forEach((e) => { byEl.get(e.target).live = e.isIntersecting; }), { rootMargin: "160px" });
    items.forEach((x) => watch.observe(x.el));
    let end = 0;
    const move = () => {
      requestAnimationFrame(move);
      const h = innerHeight; end = document.documentElement.scrollHeight - h - scrollY;
      items.forEach((x) => {
        if (!x.live) return;
        // measured without its own shift, so the motion never feeds back into itself
        const shift = x.y || 0, r = x.el.getBoundingClientRect(), top = r.top - shift, bottom = r.bottom - shift;
        const enter = end < 60 ? 1 : clamp((h * .99 - top) / (h * .17)), leave = clamp((bottom - 60) / (h * .1));
        x.v += (enter - x.v) * .12;
        x.o = (x.o === undefined ? leave : x.o) + (leave - (x.o ?? leave)) * .2;
        x.y = (1 - x.v) * 90 * x.k - (1 - x.o) * 36;
        x.el.style.transform = Math.abs(x.y) < .2 ? "" : `translate3d(0,${x.y.toFixed(1)}px,0)`;
        x.el.style.opacity = Math.min(x.v * 1.15, x.o, 1).toFixed(3);
      });
    };
    requestAnimationFrame(move);
  }

  // ---------- The light behind the page changes with the story ----------
  const LIGHT = [[".opening", "night"], [".c1", "blue"], [".swap", "aurora"], [".wipe", "night"], [".c2", "blue"], [".c3", "leaf"], [".swap.flip", "leaf"], [".belief", "night"], [".c4", "aurora"], [".ch5", "blue"], [".trio", "aurora"], [".closing", "dawn"], [".finale", "aurora"],
    [".pillars", "blue"], [".projects", "aurora"], [".title-page", "blue"], [".prog", "aurora"], [".study", "leaf"], [".schools", "blue"], [".steps-page", "leaf"], [".faq", "night"], [".about", "aurora"], [".vm", "dawn"], [".founder", "night"], [".company", "blue"], [".partner", "aurora"], [".gstage.foundation", "leaf"], [".gstage.technology", "blue"], [".gstage.innovation", "aurora"], [".onward", "leaf"], [".foot", "night"]];
  const lights = LIGHT.flatMap(([s, m]) => $$(s).map((el) => ({ el, m })));
  const STAGE_LIGHT = ["leaf", "blue", "aurora"];
  const relight = () => {
    if (!window.setMood) return;
    const y = innerHeight * .5, inside = (el) => { const r = el.getBoundingClientRect(); return r.height && r.top <= y && r.bottom > y; };
    const j = $(".journey"); if (j && inside(j)) return setMood(STAGE_LIGHT[$$(".stage-tabs button").findIndex((b) => b.getAttribute("aria-pressed") === "true")]);
    const hit = lights.filter((x) => inside(x.el)).pop();
    if (hit) setMood(hit.m);
  };
  addEventListener("scroll", relight, { passive: true });
  $$(".stage-tabs button").forEach((b) => b.addEventListener("click", () => setTimeout(relight)));
  $$(".trio a").forEach((a, i) => { a.addEventListener("pointerenter", () => window.setMood && setMood(STAGE_LIGHT[i])); a.addEventListener("pointerleave", relight); });
  relight();

  // ---------- Film strip ----------
  $$("[data-film]").forEach((b) => b.addEventListener("click", () => {
    const film = $(".film"), step = film.firstElementChild.offsetWidth + 20;
    film.scrollBy({ left: step * Number(b.dataset.film), behavior: calm ? "auto" : "smooth" });
  }));

  // ---------- Pick one of several panels (capabilities, stages) ----------
  $$("[data-pick]").forEach((box) => {
    const buttons = $$("[data-to]", box), panels = $$("[data-panel]", box);
    const show = (i, moved) => {
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", j === i));
      panels.forEach((p, j) => { p.hidden = j !== i; p.classList.toggle("in", moved && j === i); });
      queue();
    };
    buttons.forEach((b, i) => b.addEventListener("click", () => show(i, true)));
    // A link such as approach.html#stage-technology opens that stage
    const linked = () => panels.findIndex((p) => p.id && "#" + p.id === location.hash);
    const open = () => { const i = linked(); if (i >= 0) { show(i, false); box.scrollIntoView(); } };
    show(Math.max(0, linked()), false);
    addEventListener("hashchange", open);
    addEventListener("load", open);
  });

  // ---------- Coding demonstration ----------
  const cv = $("#turtle");
  if (cv) {
    const R = $("#rR"), T = $("#rT"), G = $("#rG"), ctx = cv.getContext("2d");
    let shown = 0, timer = 0;
    const points = () => {
      const pts = [[0, 0]]; let x = 0, y = 0, a = 0, len = 40;
      for (let i = 0; i < +R.value; i++) {
        x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]);
        a += +T.value * Math.PI / 180; len += +G.value;
      }
      return pts;
    };
    const draw = (upTo) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return;
      cv.width = w * dpr; cv.height = h * dpr; ctx.scale(dpr, dpr);
      const p = points(), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const k = Math.min((w - 72) / Math.max(1, x1 - x0), (h - 72) / Math.max(1, y1 - y0));
      const at = ([x, y]) => [(x - (x0 + x1) / 2) * k + w / 2, (y - (y0 + y1) / 2) * k + h / 2];
      ctx.lineWidth = 2.5; ctx.lineCap = "round";
      for (let i = 1; i <= Math.min(upTo, p.length - 1); i++) {
        ctx.strokeStyle = i % 2 ? "#B9E68B" : "#FFFFFF";
        ctx.beginPath(); ctx.moveTo(...at(p[i - 1])); ctx.lineTo(...at(p[i])); ctx.stroke();
      }
    };
    const run = () => {
      $("#oR").textContent = R.value + " times"; $("#oT").textContent = T.value + "°"; $("#oG").textContent = G.value;
      $("#code").textContent = `repeat ${R.value} times\n  forward, then grow by ${G.value}\n  turn ${T.value} degrees`;
      cancelAnimationFrame(timer);
      if (calm) { shown = +R.value; return draw(shown); }
      shown = 0;
      const go = () => { shown += Math.max(1, +R.value / 45); draw(shown); if (shown < +R.value) timer = requestAnimationFrame(go); };
      go();
    };
    [R, T, G].forEach((i) => i.addEventListener("input", run));
    new ResizeObserver(() => draw(+R.value)).observe(cv);
    run();
  }

  // ---------- Enquiry form ----------
  // The server (api/contact.js) checks the same rules again.
  const digits = (v) => v.replace(/\D/g, "");
  const RULES = {
    phone: (v) => /^\d{10,15}$/.test(digits(v)),
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
  };
  const LABELS = [["school", "School"], ["name", "Name"], ["designation", "Designation"], ["city", "City"], ["state", "State"], ["strength", "Students"], ["grades", "Grades"], ["phone", "Phone"], ["email", "Email"], ["message", "Message"]];
  $$("form.enquiry").forEach((form) => {
    const opened = Date.now(), button = $("button[type=submit]", form), problem = $(".form-error", form), sent = form.nextElementSibling;
    const fields = LABELS.map(([n]) => form.elements[n]);
    const check = (el) => {
      const v = el.value.trim(), good = v !== "" && (!RULES[el.name] || RULES[el.name](v));
      el.setAttribute("aria-invalid", !good);
      $(".err", el.closest(".field")).hidden = good;
      return good;
    };
    fields.forEach((el) => el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") check(el); }));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      problem.hidden = true;
      const wrong = fields.filter((el) => !check(el));
      if (wrong.length) {
        problem.textContent = "Please complete the fields marked in red.";
        problem.hidden = false;
        wrong[0].focus();
        return;
      }
      const data = Object.fromEntries(fields.map((el) => [el.name, el.value.trim()]));
      data.website = form.elements.website.value;
      data.seconds = Math.round((Date.now() - opened) / 1000);
      const label = button.textContent;
      button.disabled = true; button.textContent = "Sending";
      try {
        const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
        const out = await res.json();
        if (!out.success) throw new Error(out.message || "Send failed");
        const text = ["Hello Village AI, I just sent this enquiry on your website.", "", ...LABELS.map(([n, l]) => l + ": " + data[n].slice(0, 800))].join("\n");
        $(".wa", sent).href = "https://wa.me/918978094759?text=" + encodeURIComponent(text);
        form.hidden = true; form.style.display = "none";
        sent.hidden = false; sent.focus({ preventScroll: true });
        sent.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      } catch (err) {
        console.error(err);
        problem.textContent = "Your enquiry could not be sent. Your details are still here, so please try again, or write to villageaiedu@gmail.com.";
        problem.hidden = false;
      } finally {
        button.disabled = false; button.textContent = label;
      }
    });
  });
})();
