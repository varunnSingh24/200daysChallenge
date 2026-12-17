/* ============================================================
   LOCKEDIN: UX and motion patterns
   Nav pill glide, origin-aware menu, forgiving FAQ search with
   search expand, log "recently viewed" + liquid heart + origin pop,
   skeleton handoff for photos, velocity tilt on cards.
   ============================================================ */
(function () {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage blocked */ } },
  };

  // ---------- Tap pill glide (desktop nav) ----------
  const links = $("#navLinks"), pill = $(".nav__pill");
  if (links && pill) {
    const desk = window.matchMedia("(min-width: 861px)");
    const moveTo = (a) => {
      if (!a || !desk.matches) { pill.classList.remove("is-on"); return; }
      pill.style.width = a.offsetWidth + "px";
      pill.style.transform = `translateX(${a.offsetLeft}px)`;
      pill.classList.add("is-on");
    };
    const active = () => $("a.is-active", links);
    $$("a", links).forEach((a) => {
      a.addEventListener("pointerenter", () => moveTo(a));
      a.addEventListener("focus", () => moveTo(a));
    });
    links.addEventListener("pointerleave", () => moveTo(active()));
    // Follow the scroll-spy's active link (watch the links only, never the pill itself)
    const mo = new MutationObserver((recs) => {
      if (recs.some((r) => r.target.tagName === "A") && !links.matches(":hover")) moveTo(active());
    });
    $$("a", links).forEach((a) => mo.observe(a, { attributes: true, attributeFilter: ["class"] }));
    window.addEventListener("resize", () => moveTo(active()));
  }

  // ---------- Origin-aware mobile menu (opens from the button you tapped) ----------
  const burger = $("#burger");
  if (burger && links) {
    burger.addEventListener("click", () => {
      const b = burger.getBoundingClientRect(), m = links.getBoundingClientRect();
      links.style.setProperty("--ox", `${b.left + b.width / 2 - m.left}px`);
      links.style.setProperty("--oy", `${b.top + b.height / 2 - m.top}px`);
      const open = burger.getAttribute("aria-expanded") === "true";
      $(".nav__burger-label", burger).textContent = open ? "Close" : "Menu";
    });
    $$("a", links).forEach((a) => a.addEventListener("click", () => { $(".nav__burger-label", burger).textContent = "Menu"; }));
  }

  // ---------- Forgiving search + search expand (FAQ) ----------
  const sWrap = $("#faqSearch"), sBtn = $("#faqSearchBtn"), sIn = $("#faqQ"), empty = $("#faqEmpty");
  if (sWrap && sBtn && sIn) {
    const items = $$(".faq details");
    const SYN = {
      free: ["price", "cost", "costs", "money", "fee", "fees", "pay", "paid", "charge", "rupees", "rs", "inr", "₹"],
      vegetarian: ["veg", "vegan", "eggetarian", "food", "diet", "paneer", "dal", "nonveg", "meal", "meals"],
      beginner: ["new", "start", "starting", "never", "first", "zero", "noob", "fresher", "fat", "unfit"],
      chosen: ["selected", "select", "pick", "picked", "choose", "criteria", "eligible", "eligibility", "qualify"],
      community: ["group", "whatsapp", "members", "member", "founding", "five", "join"],
      selected: ["rejected", "reject", "waitlist", "notpicked", "lose"],
    };
    const clean = (t) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}₹\s]/gu, " ").replace(/\s+/g, " ").trim();
    const stem = (w) => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w;
    const lev = (a, b) => {
      if (Math.abs(a.length - b.length) > 2) return 9;
      const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
      for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      return d[a.length][b.length];
    };
    const index = items.map((d) => {
      const words = new Set(clean(d.textContent).split(" ").map(stem));
      Object.entries(SYN).forEach(([key, list]) => { if (words.has(stem(key))) list.forEach((w) => words.add(stem(w))); });
      return { d, words: [...words], sum: $("summary", d), sumText: $("summary", d).textContent };
    });
    const tokMatch = (t, words) => words.some((w) => w === t || (t.length >= 3 && w.startsWith(t)) || (t.length >= 4 && lev(t, w) <= (t.length >= 7 ? 2 : 1)));
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    function run() {
      const toks = clean(sIn.value).split(" ").filter(Boolean).map(stem);
      let shown = 0;
      index.forEach((it) => {
        const ok = !toks.length || toks.every((t) => tokMatch(t, it.words));
        it.d.classList.toggle("is-hidden", !ok);
        // highlight matching words in the question
        it.sum.innerHTML = !toks.length ? esc(it.sumText) : it.sumText.split(/(\s+)/).map((w) => {
          const c = stem(clean(w));
          return c && toks.some((t) => c === t || (t.length >= 3 && c.startsWith(t)) || (t.length >= 4 && lev(t, c) <= 1)) ? `<mark>${esc(w)}</mark>` : esc(w);
        }).join("");
        if (ok) shown++;
      });
      const visible = index.filter((it) => !it.d.classList.contains("is-hidden"));
      if (toks.length && visible.length <= 2) visible.forEach((it) => (it.d.open = true));
      empty.hidden = shown > 0;
    }
    const open = (on) => {
      sWrap.classList.toggle("is-open", on);
      sBtn.setAttribute("aria-expanded", String(on));
      if (on) setTimeout(() => sIn.focus(), reduce ? 0 : 120);
    };
    sBtn.addEventListener("click", () => open(!(sWrap.classList.contains("is-open") && !sIn.value.trim())));
    sIn.addEventListener("input", run);
    sIn.addEventListener("keydown", (e) => { if (e.key === "Escape") { sIn.value = ""; run(); open(false); sBtn.focus(); } });
    sIn.addEventListener("blur", () => { if (!sIn.value.trim()) open(false); });
    const ask = $("#faqAsk"), ig = ((window.LOCKEDIN || {}).socials || {}).instagram || {};
    if (ask && ig.url) { ask.href = ig.url; ask.target = "_blank"; ask.rel = "noopener"; }
  }

  // ---------- Log: origin pop, recently viewed, liquid heart ----------
  const grid = $("#grid200"), detail = $("#logDetail"), heart = $("#cheerBtn"), heartLabel = $("#cheerLabel");
  const recentWrap = $("#recent"), recentList = $("#recentList");
  if (grid && detail) {
    let shownDay = 0;
    const cheers = new Set(store.get("lockedin.cheers", []));
    const pad = (n) => String(n).padStart(3, "0");
    function renderHeart(day) {
      if (!heart) return;
      const cell = grid.children[day - 1];
      const past = cell && (cell.classList.contains("is-done") || cell.classList.contains("is-today"));
      heart.hidden = !past;
      const on = cheers.has(day);
      heart.setAttribute("aria-pressed", String(on));
      heartLabel.textContent = on ? `You cheered Day ${day}` : `Cheer Day ${day}`;
    }
    function renderRecent() {
      const list = store.get("lockedin.recent", []).filter((d) => d !== shownDay).slice(0, 5);
      recentWrap.hidden = !list.length;
      recentList.innerHTML = list.map((d) => `<button type="button" data-day="${d}">Day ${pad(d)}</button>`).join("");
    }
    function onDay(day, cell, fromUser) {
      shownDay = day;
      renderHeart(day);
      if (fromUser) {
        const list = [day, ...store.get("lockedin.recent", []).filter((d) => d !== day)].slice(0, 6);
        store.set("lockedin.recent", list);
        if (!reduce && cell) {
          const c = cell.getBoundingClientRect(), r = detail.getBoundingClientRect();
          detail.style.transformOrigin = `${c.left + c.width / 2 - r.left}px ${c.top + c.height / 2 - r.top}px`;
          detail.classList.remove("is-pop"); void detail.offsetWidth; detail.classList.add("is-pop");
        }
      }
      renderRecent();
    }
    grid.addEventListener("click", (ev) => {
      const c = ev.target.closest(".cell");
      if (c) onDay(Number(c.dataset.day), c, true);
    });
    recentList && recentList.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-day]");
      if (!b) return;
      const cell = grid.children[Number(b.dataset.day) - 1];
      if (cell) cell.click();
    });
    if (heart) heart.addEventListener("click", () => {
      if (!shownDay) return;
      if (cheers.has(shownDay)) cheers.delete(shownDay); else cheers.add(shownDay);
      store.set("lockedin.cheers", [...cheers]);
      renderHeart(shownDay);
      heart.classList.remove("is-pulse"); void heart.offsetWidth; heart.classList.add("is-pulse");
    });
    // Initial state: whatever day main.js selected
    const sel = $(".cell.is-selected", grid);
    onDay(sel ? Number(sel.dataset.day) : 0, sel, false);
  }

  // ---------- Skeleton handoff for photos ----------
  $$(".skel").forEach((wrap) => {
    const imgs = $$("img", wrap);
    if (!imgs.length) return;
    let left = imgs.length;
    const done = () => { if (--left <= 0) wrap.classList.add("is-loaded"); };
    imgs.forEach((img) => {
      if (img.complete && img.naturalWidth) done();
      else { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }
    });
  });

  // ---------- Velocity tilt: cards lean with scroll speed ----------
  if (!reduce && $(".vtilt")) {
    const root = document.documentElement;
    let last = window.scrollY, v = 0, shown = 0;
    const tick = () => {
      const y = window.scrollY;
      v += ((y - last) - v) * 0.12;
      last = y;
      const vt = Math.max(-5, Math.min(5, v * 0.1));
      if (Math.abs(vt - shown) > 0.02) { shown = vt; root.style.setProperty("--vt", vt.toFixed(2)); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
