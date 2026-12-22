(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = matchMedia("(max-width: 767px)");

  /* Headings reveal word by word. */
  $$(".words").forEach((el) => {
    let i = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) { if (!n.matches(".sr-only, .cycle")) walk(n); return; }
      if (n.nodeType !== 3) return;
      const out = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part.trim()) { out.append(part && " "); return; }
        const w = document.createElement("span");
        w.className = "w";
        w.textContent = part;
        w.style.setProperty("--i", i++);
        out.append(w);
      });
      n.replaceWith(out);
    });
    walk(el);
  });

  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in-view");
    seen.unobserve(e.target);
  }), { rootMargin: "0px 0px -6%" });
  $$(".rise, .words").forEach((el) => seen.observe(el));

  /* Top pill: folds away while scrolling down, opens on the way up. */
  const nav = $(".nav");
  const dots = $(".dots");
  let lastY = scrollY;
  const setMenu = (open) => {
    nav.classList.toggle(phone.matches ? "open" : "closed", phone.matches ? open : !open);
    dots.setAttribute("aria-expanded", String(open));
    dots.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  };
  dots.addEventListener("click", () => {
    const open = phone.matches ? !nav.classList.contains("open") : true;
    setMenu(open);
    // The button hides itself on desktop, so hand focus to the first link.
    if (!phone.matches) $(".nav-links a").focus({ preventScroll: true });
  });
  $(".nav-links").addEventListener("click", (e) => { if (phone.matches && e.target.closest("a")) setMenu(false); });
  document.addEventListener("click", (e) => { if (nav.classList.contains("open") && !nav.contains(e.target)) setMenu(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); dots.focus(); } });
  phone.addEventListener("change", () => { nav.classList.remove("open", "closed"); dots.setAttribute("aria-expanded", "false"); });

  /* Name the section being read: beside the logo when folded, highlighted in the menu when open. */
  const links = $$('.nav-links a[href^="#"]');
  const here = $(".here");
  const hereText = $("b", here);
  const caseTitle = $(".case-title");
  const stops = caseTitle
    ? [{ el: $(".case-body"), name: caseTitle.textContent }]
    : links.map((a) => ({ el: $(a.hash), name: a.textContent, link: a }));
  stops.push({ el: $("#contact"), name: "Contact" });
  let current;
  const fitHere = () => here.style.setProperty("--w", current ? `${Math.ceil(hereText.offsetWidth + 12)}px` : "0px");
  const locate = () => {
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const next = atEnd ? stops[stops.length - 1] : stops.filter((s) => s.el.getBoundingClientRect().top <= innerHeight * 0.4).pop();
    if (next === current) return;
    current = next;
    links.forEach((a) => a.toggleAttribute("aria-current", a === next?.link));
    if (next) {
      hereText.textContent = next.name;
      here.classList.remove("swap");
      void here.offsetWidth;   // restart the slide-in
      here.classList.add("swap");
    }
    fitHere();
  };
  addEventListener("scroll", locate, { passive: true });
  addEventListener("resize", () => { locate(); fitHere(); });
  document.fonts?.ready.then(fitHere);
  locate();

  /* Work cards: a stack in the hero that deals itself into the grid on scroll. */
  const stage = $(".stage");
  const grid = $(".cards");
  const cards = grid ? $$(".card", grid).slice(0, 4) : [];
  const wide = matchMedia("(min-width: 768px)");
  const pose = [{ x: 4, y: -6, r: 8 }, { x: 26, y: 14, r: 15 }, { x: -44, y: 6, r: -6 }, { x: 0, y: 40, r: 3 }];
  const open = [{ x: -6, y: -16, r: -5 }, { x: 58, y: -30, r: 6 }, { x: -10, y: 34, r: -7 }, { x: 44, y: 58, r: -7 }];   // extra spread while hovered
  let from = [];
  let spread = 0;
  let hover = 0;
  let end = 1;
  let now = 0;
  let frame = 0;
  const pageTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
  const pageLeft = (el) => { let x = 0; for (let n = el; n; n = n.offsetParent) x += n.offsetLeft; return x; };
  const goal = () => Math.min(1, Math.max(0, scrollY / end));
  const paint = () => {
    const q = 1 - now;
    cards.forEach((c, i) => {
      const f = from[i];
      const o = open[i];
      c.style.transform = q ? `translate3d(${(f.x + o.x * spread) * q}px, ${(f.y + o.y * spread) * q}px, 0) rotate(${(f.r + o.r * spread) * q}deg) scale(${1 - (1 - f.s) * q})` : "";
      c.classList.toggle("stacked", q > 0.35);
    });
  };
  const step = () => {
    const d = goal() - now;
    now = Math.abs(d) < 0.0008 ? goal() : now + d * 0.14;
    spread = Math.abs(hover - spread) < 0.002 ? hover : spread + (hover - spread) * 0.13;
    paint();
    frame = now === goal() && spread === hover ? 0 : requestAnimationFrame(step);
  };
  const setHover = (on) => { hover = on; if (!frame && grid.classList.contains("fan")) frame = requestAnimationFrame(step); };
  cards.forEach((c) => {
    c.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setHover(1); });
    c.addEventListener("pointerleave", () => setHover(0));
  });
  const measure = () => {
    if (!cards.length) return;
    const on = wide.matches && !still;
    grid.classList.toggle("fan", on);
    if (!on) { cards.forEach((c) => { c.style.transform = ""; c.classList.remove("stacked"); }); return; }
    const cx = pageLeft(stage) + stage.offsetWidth / 2;
    const cy = pageTop(stage) + stage.offsetHeight / 2;
    from = cards.map((c, i) => {
      const shot = $(".shot", c);
      c.style.transformOrigin = `50% ${shot.offsetHeight / 2}px`;
      return {
        x: cx - (pageLeft(c) + c.offsetWidth / 2) + pose[i].x,
        y: cy - (pageTop(c) + shot.offsetHeight / 2) + pose[i].y,
        r: pose[i].r,
        s: Math.min(0.74, (stage.offsetWidth * 0.76) / c.offsetWidth)
      };
    });
    end = Math.max(1, pageTop(grid) - innerHeight * 0.3);
    now = goal();
    paint();
  };
  measure();
  addEventListener("resize", measure);
  addEventListener("load", measure);
  document.fonts?.ready.then(measure);
  const dock = $(".dock");
  const main = $("main");

  const onScroll = () => {
    const y = scrollY;
    if (!phone.matches && Math.abs(y - lastY) > 3) {
      const folding = y > lastY && y > 40;
      if (!(folding && $(".nav-links").contains(document.activeElement) && document.activeElement.matches(":focus-visible"))) setMenu(!folding);
    }
    lastY = y;
    if (dock) {
      const r = main.getBoundingClientRect();
      dock.classList.toggle("show", y > innerHeight * 0.6 && r.bottom > innerHeight - 40);
    }
    if (cards.length && grid.classList.contains("fan") && !frame) frame = requestAnimationFrame(step);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* The quote lights up, the steps join up, and the frame signal keeps pace. */
  const page = $(".page");
  const steps = $(".steps");
  const quote = $(".belief blockquote");
  if (quote) quote.innerHTML = quote.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(" ");
  const words = quote ? $$("span", quote) : [];
  const unit = (n) => Math.min(1, Math.max(0, n));
  const follow = () => {
    const read = unit(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    nav.style.setProperty("--read", read.toFixed(4));
    if (!still) page.style.setProperty("--signal", `${Math.round(read * page.offsetHeight - 130)}px`);
    const through = (el) => still ? 1 : unit((innerHeight * 0.85 - el.getBoundingClientRect().top) / (innerHeight * 0.5));
    if (quote) { const p = through(quote); words.forEach((w, i) => w.classList.toggle("lit", p >= (i + 1) / words.length)); }
    if (steps) steps.style.setProperty("--go", through(steps).toFixed(3));
  };
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow);
  follow();

  /* Local time, so remote teams can see the overlap. */
  const clock = $("[data-clock]");
  if (clock) {
    const tell = () => { clock.textContent = `${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })} in Islamabad`; };
    tell();
    setInterval(tell, 15000);
  }

  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Couldn't copy"; }
    setTimeout(() => { b.textContent = "Copy"; }, 1800);
  }));

  /* Cursor companion: trails the pointer as a tiny galaxy, wraps links, buttons and project shots. Mouse only. */
  if (!still && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const el = document.createElement("div");
    el.className = "tracer";
    el.setAttribute("aria-hidden", "true");
    // Two spiral arms in the 8px core, then a few strays just outside it.
    const star = (r, turn, size, i) => `<circle cx="${(Math.cos(turn) * r).toFixed(2)}" cy="${(Math.sin(turn) * r).toFixed(2)}" r="${size}" style="fill:var(--s${i % 3})"/>`;
    let sky = star(0, 0, 0.95, 0);
    for (let i = 1; i <= 16; i++) {
      const t = Math.ceil(i / 2) / 8;
      sky += star(1 + t * 3.8, (i % 2) * Math.PI + t * 3.4, (0.72 - t * 0.2).toFixed(2), i);
    }
    [[5.4, 0.5], [6.3, 2.2], [5.2, 3.7], [6.9, 4.4], [5.8, 5.6]].forEach(([r, turn], i) => { sky += star(r, turn, 0.5, i); });
    el.innerHTML = `<svg class="stars" viewBox="-8 -8 16 16">${sky}</svg>`;
    document.body.append(el);
    const box = { x: 0, y: 0, w: 8, h: 8, r: 4 };
    let mx = 0, my = 0, target = null, pressed = false, seenMouse = false, loop = 0;

    const pick = (node) => {
      const hit = node?.closest?.("a, button, .tile");
      const card = hit?.closest(".card");
      if (!card || hit.matches(".site")) return hit || null;
      return card.classList.contains("stacked") ? null : $(".shot", card);   // stacked cards are tilted, so stay a galaxy
    };
    const aim = () => {
      if (!target) { const s = pressed ? 14 : 8; return { x: mx + 18 - s / 2, y: my + 20 - s / 2, w: s, h: s, r: s / 2 }; }
      const b = target.getBoundingClientRect();
      const gap = pressed ? 2 : 5;
      const round = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 3;
      const h = b.height + gap * 2;
      return { x: b.left - gap, y: b.top - gap, w: b.width + gap * 2, h, r: Math.min(round + gap, h / 2) };
    };
    const move = () => {
      const to = aim();
      let rest = true;
      for (const k in box) {
        const d = to[k] - box[k];
        if (Math.abs(d) < 0.1) box[k] = to[k]; else { box[k] += d * 0.24; rest = false; }
      }
      el.style.transform = `translate3d(${box.x}px, ${box.y}px, 0)`;
      el.style.width = `${box.w}px`;
      el.style.height = `${box.h}px`;
      el.style.borderRadius = `${box.r}px`;
      loop = rest && !target ? 0 : requestAnimationFrame(move);
    };
    const go = () => { if (!loop) loop = requestAnimationFrame(move); };
    const setTarget = (node) => { target = pick(node); el.classList.toggle("wrap", Boolean(target)); el.classList.toggle("night", Boolean(node?.closest?.(".end"))); go(); };

    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (!seenMouse) { seenMouse = true; Object.assign(box, aim()); }
      el.classList.add("on");
      setTarget(e.target);
    }, { passive: true });
    addEventListener("scroll", () => { if (seenMouse) setTarget(document.elementFromPoint(mx, my)); }, { passive: true });
    addEventListener("pointerdown", () => { pressed = true; el.classList.add("press"); go(); });
    addEventListener("pointerup", () => { pressed = false; el.classList.remove("press"); go(); });
    document.documentElement.addEventListener("mouseleave", () => { el.classList.remove("on"); target = null; });
  }

  $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
