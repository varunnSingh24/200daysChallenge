/* ============================================================
   LOCKEDIN — UI, scroll animation, countdown, log grid
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.LOCKEDIN || {};
  const TOTAL = CFG.totalDays || 180;
  const START = new Date(CFG.startDate || "2026-12-10T00:00:00+05:30");
  const DAY_MS = 86400000;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = typeof window.gsap !== "undefined";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // ---------- Day maths ----------
  function dayNumber(now = Date.now()) {
    const d = Math.floor((now - START.getTime()) / DAY_MS) + 1;
    return Math.max(0, Math.min(TOTAL, d)); // 0 = not started yet
  }
  const fmtDate = (d) =>
    new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Kolkata" })
      .format(d).replace(/\//g, " · ");
  const END = new Date(START.getTime() + (TOTAL - 1) * DAY_MS);
  const pad = (n) => String(n).padStart(2, "0");

  // ---------- Loader ----------
  const loader = $("#loader");
  const pctEl = $("#loaderPct");
  const t0 = performance.now();
  let ready = { scene: !!window.__sceneReady, fonts: false, load: document.readyState === "complete" };
  // Time-based so a busy main thread can't stall it; capped by what has actually loaded.
  const pctTimer = setInterval(() => {
    const cap = 10 + (ready.scene ? 35 : 0) + (ready.fonts ? 25 : 0) + (ready.load ? 30 : 0);
    const pct = Math.min(cap, Math.round(((performance.now() - t0) / 1100) * 100));
    pctEl.textContent = pct;
    if (pct >= 100) finishLoading();
  }, 40);
  window.addEventListener("scene:ready", () => (ready.scene = true));
  window.addEventListener("load", () => (ready.load = true));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => (ready.fonts = true));
  setTimeout(() => finishLoading(), 4500); // never hang on a slow asset
  let finished = false;
  function finishLoading() {
    if (finished) return;
    finished = true;
    clearInterval(pctTimer);
    loader.classList.add("is-locked");
    setTimeout(() => {
      loader.classList.add("is-done");
      document.body.classList.remove("is-loading");
      window.dispatchEvent(new Event("site:ready"));
      intro();
    }, 450);
  }

  // ---------- Smooth scroll ----------
  let lenis = null;
  if (!reduceMotion && typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    if (hasGSAP && window.ScrollTrigger) {
      lenis.on("scroll", window.ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  // Anchor links
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      closeMenu();
      if (lenis) lenis.scrollTo(target, { offset: -70, duration: 1.4 });
      else target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    });
  });

  // ---------- Nav ----------
  const nav = $("#nav");
  const burger = $("#burger");
  let lastY = 0;
  function onScrollNav() {
    const y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 40);
    nav.classList.toggle("is-hidden", y > 400 && y > lastY && !nav.classList.contains("is-open"));
    lastY = y;
  }
  window.addEventListener("scroll", onScrollNav, { passive: true });
  function closeMenu() { nav.classList.remove("is-open"); burger.setAttribute("aria-expanded", "false"); }
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", String(open));
  });
  // Active link highlighting
  const navLinks = $$("#navLinks a");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["mission", "proof", "founders", "arc", "log", "content", "socials"].forEach((id) => { const el = $("#" + id); if (el) io.observe(el); });

  // ---------- Config → DOM ----------
  const ig = (CFG.socials || {}).instagram || {};
  const yt = (CFG.socials || {}).youtube || {};
  [["#igCard", ig.url], ["#igFoot", ig.url], ["#ytCard", yt.url], ["#ytFoot", yt.url]].forEach(([s, u]) => { if (u) $(s).href = u; });
  if (ig.handle) $("#igHandle").textContent = ig.handle;
  if (ig.cadence) $("#igCadence").textContent = ig.cadence;
  if (yt.handle) $("#ytHandle").textContent = yt.handle;
  if (yt.cadence) $("#ytCadence").textContent = yt.cadence;
  // Before / after compare slider (Day 1 vs the standard)
  (() => {
    const box = $("#compare");
    if (!box) return;
    const range = box.querySelector(".compare__range");
    const set = (p) => {
      p = Math.min(100, Math.max(0, p));
      box.style.setProperty("--pos", p + "%");
      range.value = Math.round(p);
    };
    const fromX = (x) => { const r = box.getBoundingClientRect(); set(((x - r.left) / r.width) * 100); };
    let drag = false;
    box.addEventListener("pointerdown", (e) => { drag = true; box.dataset.touched = "1"; box.setPointerCapture(e.pointerId); fromX(e.clientX); });
    box.addEventListener("pointermove", (e) => { if (drag) fromX(e.clientX); });
    ["pointerup", "pointercancel"].forEach((t) => box.addEventListener(t, () => (drag = false)));
    range.addEventListener("input", () => { box.dataset.touched = "1"; set(+range.value); });
    box.__setPos = set;
  })();

  // Intro video: placeholder until CFG.introVideo holds a YouTube link
  (() => {
    const frame = $("#introFrame"), play = $("#introPlay");
    if (!frame || !play) return;
    const m = String(CFG.introVideo || "").match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
    if (!m) { play.disabled = true; return; }
    const id = m[1];
    frame.classList.add("has-video");
    $("#introSoon").textContent = "Watch the plan";
    const thumb = new Image();
    thumb.alt = ""; thumb.loading = "lazy";
    thumb.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    frame.prepend(thumb);
    play.addEventListener("click", () => {
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="What I'm about to do" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    }, { once: true });
  })();

  $("#year").textContent = new Date().getFullYear();
  $("#heroDate").textContent = "Starts " + fmtDate(START);
  $(".footer__line").innerHTML = `Day 1 · ${fmtDate(START).replace(/ · /g, ".")} &nbsp;→&nbsp; Day ${TOTAL} · ${fmtDate(END).replace(/ · /g, ".")}`;

  // Spots
  const spotsTotal = CFG.spotsTotal || 5;
  const spotsLeft = Math.max(0, spotsTotal - (CFG.spotsFilled || 0));
  const lockSvg = '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M6 12 V8 a6 6 0 0 1 12 0 V12" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="2" y="11" width="20" height="16" rx="3" fill="currentColor"/></svg>';
  const taken = (i) => i < spotsTotal - spotsLeft;
  $("#spots").innerHTML = Array.from({ length: spotsTotal }, (_, i) =>
    `<div class="spot ${taken(i) ? "is-taken" : ""}" title="${taken(i) ? "Taken" : "Open"}">${lockSvg}</div>`).join("");
  $$(".spots-mini").forEach((el) => {
    el.innerHTML = Array.from({ length: spotsTotal }, (_, i) => `<i class="${taken(i) ? "is-taken" : ""}">${lockSvg}</i>`).join("");
  });
  $$(".spots-big").forEach((el) => {
    el.innerHTML = Array.from({ length: spotsTotal }, (_, i) =>
      `<div class="slot ${taken(i) ? "is-taken" : ""}">${lockSvg}<span class="mono">${String(i + 1).padStart(2, "0")}</span><b class="mono">${taken(i) ? "Taken" : "Open"}</b></div>`).join("");
  });
  $$(".js-spots-left").forEach((el) => (el.textContent = spotsLeft));
  $("#navSpots").textContent = spotsLeft > 0 ? `${spotsLeft} free spot${spotsLeft === 1 ? "" : "s"}` : "Waitlist";
  if (spotsLeft === 0) {
    $$(".founders__text b").forEach((el) => (el.textContent = "All 5 spots are taken."));
    $(".float-cta span:nth-child(2)").textContent = "Join the waitlist";
  }

  // Floating "free spots" button: shown after the hero, hidden while the form is on screen
  const floatCta = $("#floatCta");
  if (floatCta) {
    let pastHero = false, atApply = false, atFoundCta = false;
    // One primary button on screen: hide the floating bar while another primary CTA is visible
    const upd = () => {
      const on = pastHero && !atApply && !atFoundCta;
      floatCta.classList.toggle("is-on", on);
      document.body.classList.toggle("float-on", on);
    };
    const fc = $(".found__cta");
    if (fc) new IntersectionObserver(([en]) => { atFoundCta = en.isIntersecting; upd(); }).observe(fc);
    new IntersectionObserver(([en]) => { pastHero = !en.isIntersecting; upd(); }).observe($("#hero"));
    new IntersectionObserver(([en]) => { atApply = en.isIntersecting; upd(); }, { rootMargin: "0px 0px -20% 0px" }).observe($("#apply"));
  }

  // Stats
  const st = CFG.stats || {};
  const kg = (v) => (v == null ? "TBA" : `${v}<span class="unit">kg</span>`);
  $("#statStartW").innerHTML = kg(st.startWeightKg);
  $("#statCurW").innerHTML = kg(st.currentWeightKg);
  $("#statBF").innerHTML = st.currentBodyFat != null ? `${st.currentBodyFat}<span class="unit">%</span>` :
    (st.startBodyFat != null ? `${st.startBodyFat}<span class="unit">%</span>` : "TBA");

  // ---------- Countdown / Day counter ----------
  const cd = { D: $("#cdD"), H: $("#cdH"), M: $("#cdM"), S: $("#cdS") };
  const counterLabel = $("#counterLabel");
  const counter = $("#counter");
  function tick() {
    const now = Date.now();
    const day = dayNumber(now);
    if (now < START.getTime()) {
      let diff = START.getTime() - now;
      const d = Math.floor(diff / DAY_MS); diff -= d * DAY_MS;
      const h = Math.floor(diff / 3600000); diff -= h * 3600000;
      const m = Math.floor(diff / 60000); diff -= m * 60000;
      const s = Math.floor(diff / 1000);
      cd.D.textContent = pad(d); cd.H.textContent = pad(h); cd.M.textContent = pad(m); cd.S.textContent = pad(s);
      counterLabel.textContent = "Day 1 begins in";
    } else if (now < START.getTime() + TOTAL * DAY_MS) {
      // Live: show current day and time left in today
      const dayEnd = START.getTime() + day * DAY_MS;
      let diff = dayEnd - now;
      const h = Math.floor(diff / 3600000); diff -= h * 3600000;
      const m = Math.floor(diff / 60000); diff -= m * 60000;
      const s = Math.floor(diff / 1000);
      counter.classList.add("counter--live");
      counterLabel.textContent = `Locked in · Day ${day} of ${TOTAL} · time left today`;
      cd.D.textContent = String(day).padStart(3, "0");
      cd.D.nextElementSibling.textContent = "day";
      cd.H.textContent = pad(h); cd.M.textContent = pad(m); cd.S.textContent = pad(s);
    } else {
      counter.classList.add("counter--live");
      counterLabel.textContent = "180 days. Completed.";
      cd.D.textContent = String(TOTAL); cd.D.nextElementSibling.textContent = "days";
      cd.H.textContent = cd.M.textContent = cd.S.textContent = "00";
    }
  }
  tick();
  setInterval(tick, 1000);

  const today = dayNumber();
  $("#statDay").textContent = today;
  const progress = (today / TOTAL) * 100;
  $("#statBarText").textContent = today === 0
    ? `Day 1 reveal on ${fmtDate(START).replace(/ · /g, ".")}`
    : `${progress.toFixed(1)}% complete · ${TOTAL - today} days to stage`;

  // ---------- 180-day grid ----------
  const logMap = new Map((CFG.log || []).map((e) => [Number(e.day), e]));
  const grid = $("#grid200");
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= TOTAL; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cell";
    b.setAttribute("role", "listitem");
    b.textContent = i;
    const date = new Date(START.getTime() + (i - 1) * DAY_MS);
    let state = "ahead";
    if (i < today) { b.classList.add("is-done"); state = "locked"; }
    else if (i === today) { b.classList.add("is-today"); state = "today"; }
    if (i % 50 === 0 || i === 1) b.classList.add("is-milestone");
    if (logMap.has(i)) b.classList.add("has-entry");
    b.setAttribute("aria-label", `Day ${i}, ${fmtDate(date)}, ${state}`);
    b.dataset.day = i;
    frag.appendChild(b);
  }
  grid.appendChild(frag);
  const detailDay = $("#logDetailDay"), detailText = $("#logDetailText"), detailLink = $("#logDetailLink");
  function showDay(i) {
    $$(".cell.is-selected", grid).forEach((c) => c.classList.remove("is-selected"));
    const cell = grid.children[i - 1];
    if (cell) cell.classList.add("is-selected");
    const date = fmtDate(new Date(START.getTime() + (i - 1) * DAY_MS));
    const e = logMap.get(i);
    detailDay.textContent = `DAY ${String(i).padStart(3, "0")} · ${date}`;
    if (i > today) {
      detailText.textContent = i === TOTAL ? `Day ${TOTAL}. The reveal. Stay locked in.` : "Not yet. Come back that day.";
      detailLink.hidden = true;
      return;
    }
    const bits = [];
    if (e && e.title) bits.push(e.title);
    if (e && e.weightKg) bits.push(`${e.weightKg} kg`);
    if (e && e.note) bits.push(e.note);
    detailText.textContent = bits.length ? bits.join(" · ") : (i === today ? "Today. In progress. The reel drops tonight." : "Locked. Another day done.");
    if (e && e.reel) { detailLink.href = e.reel; detailLink.hidden = false; } else detailLink.hidden = true;
  }
  grid.addEventListener("click", (ev) => {
    const c = ev.target.closest(".cell");
    if (c) showDay(Number(c.dataset.day));
  });
  if (today > 0) showDay(today);
  else detailText.textContent = `Tap any locked day to see what happened. Day 1 drops ${fmtDate(START)}.`;

  // ---------- Manifesto: split into words ----------
  const man = $("#manifesto");
  const hot = new Set(["discipline", "doing", "public", "lock-in", "stage"]);
  man.innerHTML = man.textContent.trim().split(/\s+/).map((w) =>
    `<span class="w${hot.has(w.toLowerCase().replace(/[.,:;!?]/g, "")) ? " w--hot" : ""}">${w}</span>`).join(" ");

  // ---------- Intro + scroll animations ----------
  function intro() {
    if (!hasGSAP || reduceMotion) {
      $$(".manifesto .w").forEach((w) => w.classList.add("is-lit"));
      $("#statBar").style.width = progress + "%";
      return;
    }
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from(".hero__title .word", { yPercent: 110, duration: 1.4, stagger: 0.12 })
      .from(".hero__200", { opacity: 0, x: -20, duration: 0.8 }, "-=0.8")
      .from(".hero .reveal-up", { y: 30, opacity: 0, duration: 1, stagger: 0.08 }, "-=1.1")
      .from(".nav", { y: -30, opacity: 0, duration: 0.8, clearProps: "transform,opacity" }, "-=1");
  }

  if (hasGSAP && window.ScrollTrigger && !reduceMotion) {
    gsap.registerPlugin(ScrollTrigger);

    // fromTo with explicit neutral end values (robust against ScrollTrigger refresh
    // re-recording a "from" state) and inline styles cleared afterwards.
    const NEUTRAL = { opacity: 1, scale: 1 };
    const reveal = (targets, from, opts) => {
      const to = { immediateRender: true, clearProps: "transform,opacity,scale,translate,rotate", ...opts };
      Object.keys(from).forEach((k) => (to[k] = k in NEUTRAL ? NEUTRAL[k] : 0));
      return gsap.fromTo(targets, from, to);
    };

    // Hero parallax out
    gsap.to(".hero__inner", {
      yPercent: -18, opacity: 0.2, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    });

    // Manifesto words light up on scroll
    const words = $$(".manifesto .w");
    ScrollTrigger.create({
      trigger: man, start: "top 80%", end: "bottom 45%", scrub: true,
      onUpdate: (self) => {
        const n = Math.round(self.progress * words.length);
        words.forEach((w, i) => w.classList.toggle("is-lit", i < n));
      },
    });

    // Stats count-in
    ScrollTrigger.create({
      trigger: "#stats", start: "top 85%", once: true,
      onEnter: () => {
        $("#statBar").style.width = Math.max(progress, 0.6) + "%";
        const el = $("#statDay"); const o = { v: 0 };
        gsap.to(o, { v: today, duration: 1.6, ease: "power3.out", onUpdate: () => (el.textContent = Math.round(o.v)) });
      },
    });
    reveal(".intro > *", { y: 50, opacity: 0 }, { stagger: 0.12, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: "#intro", start: "top 85%" } });
    reveal(".stat", { y: 40, opacity: 0 }, { stagger: 0.08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: "#stats", start: "top 85%" } });

    // Section headings
    $$(".h2").forEach((h) => {
      reveal(h, { y: 60, opacity: 0 }, { duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 88%" } });
    });
    $$(".lead, .kicker").forEach((el) => {
      reveal(el, { y: 24, opacity: 0 }, { duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%" } });
    });

    // Arc: horizontal pinned scroll on desktop
    const mm = gsap.matchMedia();
    mm.add("(min-width: 861px)", () => {
      const track = $("#arcTrack");
      const dist = () => track.scrollWidth - window.innerWidth;
      gsap.to(track, {
        x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: "#arcPin", start: "top 12%", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 },
      });
    });
    reveal(".phase", { y: 80, opacity: 0 }, { stagger: 0.1, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: "#arcPin", start: "top 85%" } });

    // Tracks, rules, pillars, socials
    reveal(".track", { y: 70, opacity: 0 }, { stagger: 0.15, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".tracks", start: "top 85%" } });
    reveal(".rules li", { x: -40, opacity: 0 }, { stagger: 0.07, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: ".rules", start: "top 85%" } });
    reveal(".spots-big .slot", { y: 40, opacity: 0, scale: 0.85 }, { stagger: 0.09, duration: 0.9, ease: "back.out(2)", scrollTrigger: { trigger: ".found__spots", start: "top 85%" } });
    reveal(".perk", { y: 60, opacity: 0 }, { stagger: 0.08, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: ".perks", start: "top 85%" } });
    reveal(".found__deal > *", { y: 50, opacity: 0 }, { stagger: 0.12, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: ".found__deal", start: "top 88%" } });
    reveal(".compare", { y: 60, opacity: 0, scale: 0.96 }, { duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".proof__grid", start: "top 85%" } });
    reveal(".chapter, .chapters__next li", { y: 50, opacity: 0 }, { stagger: 0.1, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: ".chapters", start: "top 85%" } });
    // Hint that the slider drags: sweep once when it comes into view
    const cmp = $("#compare");
    if (cmp && cmp.__setPos) {
      ScrollTrigger.create({
        trigger: cmp, start: "top 70%", once: true,
        onEnter: () => {
          if (cmp.dataset.touched) return;
          const o = { p: 50 };
          gsap.timeline({ delay: 0.4 })
            .to(o, { p: 82, duration: 0.9, ease: "power2.inOut", onUpdate: () => !cmp.dataset.touched && cmp.__setPos(o.p) })
            .to(o, { p: 22, duration: 1.2, ease: "power2.inOut", onUpdate: () => !cmp.dataset.touched && cmp.__setPos(o.p) })
            .to(o, { p: 50, duration: 0.9, ease: "power2.inOut", onUpdate: () => !cmp.dataset.touched && cmp.__setPos(o.p) });
        },
      });
    }
    reveal(".pillar",{ y: 60, opacity: 0, rotateX: -20 }, { stagger: 0.06, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".pillars", start: "top 85%" } });
    reveal(".social", { y: 70, opacity: 0 }, { stagger: 0.12, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".social-cards", start: "top 85%" } });
    gsap.fromTo(".cell", { scale: 0, opacity: 0 }, {
      scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)", immediateRender: true,
      stagger: { each: 0.004, from: "start" }, clearProps: "transform,opacity,scale,translate,rotate",
      scrollTrigger: { trigger: "#grid200", start: "top 85%" },
    });
    reveal(".apply__card", { y: 80, opacity: 0 }, { duration: 1.3, ease: "expo.out", scrollTrigger: { trigger: ".apply__card", start: "top 90%" } });
    reveal(".spot", { scale: 0.4, opacity: 0 }, { stagger: 0.08, duration: 0.8, ease: "back.out(2.5)", scrollTrigger: { trigger: "#spots", start: "top 90%" } });
    reveal(".footer__brand", { yPercent: 40, opacity: 0 }, { duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".footer", start: "top 85%" } });

    window.addEventListener("load", () => ScrollTrigger.refresh());
  } else {
    $$(".manifesto .w").forEach((w) => w.classList.add("is-lit"));
    $("#statBar").style.width = progress + "%";
  }

  // Lock "click" from the 3D scene → subtle UI pulse
  window.addEventListener("lock:click", () => {
    if (!hasGSAP) return;
    gsap.fromTo(".brand__icon", { scale: 1.4 }, { scale: 1, duration: 0.6, ease: "back.out(3)" });
  });

  // ---------- 3D tilt on cards ----------
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine && !reduceMotion) {
    $$(".tilt").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateZ(0)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "transform .6s cubic-bezier(.2,.8,.2,1)";
        el.style.transform = "";
        setTimeout(() => (el.style.transition = ""), 600);
      });
    });
    // Magnetic buttons
    $$(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  // expose for apply.js
  window.__lockedin = { dayNumber, lenis };
})();
