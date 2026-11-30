/* ============================================================
   LOCKEDIN — "The Five" application form
   Multi-step form with validation, a hidden "Lock Score"
   (0–100) to rank applicants, and pluggable submission
   (Formspree / Web3Forms / Google Sheets / email).
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.LOCKEDIN || {};
  const FORM_CFG = CFG.form || {};
  const form = document.getElementById("applyForm");
  if (!form) return;

  const steps = Array.from(form.querySelectorAll(".step"));
  const stepLabels = Array.from(document.querySelectorAll("#formSteps span"));
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const submitBtn = document.getElementById("submitBtn");
  const errorEl = document.getElementById("formError");
  const progressEl = document.getElementById("formProgress");
  const card = document.getElementById("applyCard");
  const DRAFT_KEY = "lockedin.application.draft";
  const PLEDGE = "I AM LOCKED IN";
  let current = 0;

  const spotsLeft = Math.max(0, (CFG.spotsTotal || 5) - (CFG.spotsFilled || 0));
  const waitlist = CFG.applicationsOpen === false || spotsLeft === 0;
  if (waitlist) submitBtn.textContent = "Join the waitlist 🔒";

  // ---------- Step navigation ----------
  function show(i, scroll = true) {
    current = i;
    steps.forEach((s, k) => s.classList.toggle("is-active", k === i));
    stepLabels.forEach((s, k) => {
      s.classList.toggle("is-active", k === i);
      s.classList.toggle("is-done", k < i);
    });
    progressEl.style.width = ((i + 1) / steps.length) * 100 + "%";
    prevBtn.disabled = i === 0;
    nextBtn.hidden = i === steps.length - 1;
    submitBtn.hidden = i !== steps.length - 1;
    errorEl.textContent = "";
    const top = card.getBoundingClientRect().top;
    if (scroll && top < 0) {
      const l = window.__lockedin && window.__lockedin.lenis;
      if (l) l.scrollTo(card, { offset: -90, duration: 0.8 }); else card.scrollIntoView({ behavior: "smooth" });
    }
  }

  function validateStep(i) {
    const step = steps[i];
    let firstBad = null;
    let msg = "";
    step.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));

    // text-like inputs
    step.querySelectorAll("input:not([type=radio]):not([type=checkbox]):not(.hp), select, textarea").forEach((el) => {
      const v = el.value.trim();
      let bad = false;
      if (el.required && !v) bad = true;
      else if (el.minLength > 0 && v.length < el.minLength) { bad = true; msg = msg || `Give it more thought. At least ${el.minLength} characters.`; }
      else if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { bad = true; msg = msg || "That email doesn't look right."; }
      else if (el.type === "number" && v) {
        const n = Number(v);
        if (Number.isNaN(n) || (el.min && n < Number(el.min)) || (el.max && n > Number(el.max))) { bad = true; msg = msg || "Check that number."; }
      } else if (el.name === "phone" && v.replace(/\D/g, "").length < 10) { bad = true; msg = msg || "Enter a valid WhatsApp number."; }
      if (bad) { el.classList.add("is-invalid"); firstBad = firstBad || el; }
    });

    // radio groups
    const groups = new Set(Array.from(step.querySelectorAll("input[type=radio][required]")).map((r) => r.name));
    groups.forEach((name) => {
      if (!form.querySelector(`input[name="${name}"]:checked`)) {
        const chips = form.querySelector(`input[name="${name}"]`).closest(".chips");
        chips.classList.add("is-invalid");
        firstBad = firstBad || chips.querySelector("input");
      }
    });

    // checkboxes
    step.querySelectorAll("input[type=checkbox][required]").forEach((c) => {
      if (!c.checked) { c.closest(".check").classList.add("is-invalid"); firstBad = firstBad || c; msg = msg || "All four commitments are required. That's the deal."; }
    });

    // special rules
    if (i === 0) {
      const age = Number(form.age.value);
      if (age && age < 18) { form.age.classList.add("is-invalid"); firstBad = firstBad || form.age; msg = "LockedIn coaching is 18+ only. Follow the free daily content instead, and apply when you're 18."; }
    }
    if (i === steps.length - 1) {
      const p = form.pledge.value.trim().toUpperCase().replace(/\s+/g, " ");
      if (p !== PLEDGE) { form.pledge.classList.add("is-invalid"); firstBad = firstBad || form.pledge; msg = msg || `Type exactly: ${PLEDGE}`; }
    }

    if (firstBad) {
      errorEl.textContent = msg || "Fill in everything. Half-answers don't get picked.";
      firstBad.focus({ preventScroll: false });
      return false;
    }
    return true;
  }

  nextBtn.addEventListener("click", () => { if (validateStep(current)) show(Math.min(current + 1, steps.length - 1)); });
  prevBtn.addEventListener("click", () => show(Math.max(current - 1, 0)));
  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && current < steps.length - 1) {
      e.preventDefault();
      nextBtn.click();
    }
  });

  // ---------- Live helpers ----------
  form.querySelectorAll("textarea[data-count]").forEach((ta) => {
    const counter = ta.parentElement.querySelector(".count");
    const min = ta.minLength;
    const upd = () => {
      const n = ta.value.trim().length;
      counter.textContent = `${n} / ${min}`;
      counter.classList.toggle("is-ok", n >= min);
    };
    ta.addEventListener("input", upd);
    upd();
  });
  const range = document.getElementById("commitRange");
  const rangeVal = document.getElementById("commitVal");
  range.addEventListener("input", () => (rangeVal.textContent = range.value));
  form.pledge.addEventListener("input", () => {
    const ok = form.pledge.value.trim().toUpperCase().replace(/\s+/g, " ") === PLEDGE;
    form.pledge.classList.toggle("is-match", ok);
  });
  form.addEventListener("input", (e) => {
    const el = e.target;
    el.classList.remove("is-invalid");
    const chips = el.closest(".chips"); if (chips) chips.classList.remove("is-invalid");
    const chk = el.closest(".check"); if (chk) chk.classList.remove("is-invalid");
    saveDraft();
  });

  // ---------- Draft persistence (per-browser convenience) ----------
  function saveDraft() {
    try {
      const data = {};
      new FormData(form).forEach((v, k) => { if (k !== "_gotcha") data[k] = v; });
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (_) { /* storage unavailable */ }
  }
  function loadDraft() {
    try {
      const data = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (!data) return;
      Object.entries(data).forEach(([k, v]) => {
        const els = form.querySelectorAll(`[name="${k}"]`);
        els.forEach((el) => {
          if (el.type === "radio") el.checked = el.value === v;
          else if (el.type === "checkbox") el.checked = v === "on";
          else el.value = v;
        });
      });
      rangeVal.textContent = range.value;
      form.querySelectorAll("textarea[data-count]").forEach((ta) => ta.dispatchEvent(new Event("input")));
    } catch (_) { /* ignore */ }
  }
  loadDraft();

  // ---------- Lock Score ----------
  function score(d) {
    let s = 0;
    const flags = [];
    s += { 2: 2, 3: 8, 4: 12, 5: 15, 6: 15 }[d.trainDays] || 0;
    s += { yes: 15, mostly: 8, no: 0 }[d.trackFood] || 0;
    s += { yes: 15, weekly: 5, no: 0 }[d.checkins] || 0;
    s += { yes: 10, anon: 6, no: 2 }[d.featured] || 0;
    s += Math.min(10, Number(d.commitment) || 0);
    const len = (k) => (d[k] || "").trim().length;
    s += Math.min(10, Math.round((len("why") / 250) * 10));
    s += Math.min(10, Math.round(((len("pastBlockers") + len("day200") + len("sacrifice")) / 360) * 10));
    s += { "7plus": 5, "6to7": 4, "5to6": 2, lt5: 1 }[d.sleep] || 0;
    s += { gym: 5, home: 4, none: 2 }[d.gym] || 0;
    s += 5; // typed the pledge
    s = Math.max(0, Math.min(100, s));

    const med = (d.medical || "").trim().toLowerCase();
    if (med && !/^(none|no|nil|na|n\/a|-|nothing)$/.test(med)) flags.push("MEDICAL-REVIEW");
    if (d.trackFood === "no" || d.checkins === "no") flags.push("LOW-COMMITMENT");
    if (Number(d.commitment) <= 5) flags.push("SELF-RATED-LOW");
    if (d.trainDays === "2") flags.push("LOW-AVAILABILITY");

    const h = Number(d.heightCm) / 100, w = Number(d.weightKg);
    const bmi = h > 0 && w > 0 ? +(w / (h * h)).toFixed(1) : null;
    const tier = s >= 80 ? "PRIORITY" : s >= 60 ? "CONSIDER" : "LOW";
    return { lockScore: s, tier, flags, bmi };
  }

  function collect() {
    const d = {};
    new FormData(form).forEach((v, k) => (d[k] = typeof v === "string" ? v.trim() : v));
    ["agree200", "agreeCheckins", "agreeHonest", "agreeMedical"].forEach((k) => (d[k] = form[k].checked ? "yes" : "no"));
    return d;
  }

  function summaryText(d, sc) {
    return [
      `LOCKEDIN APPLICATION: ${d.name}`,
      `Lock Score: ${sc.lockScore}/100 (${sc.tier})${sc.flags.length ? " · Flags: " + sc.flags.join(", ") : ""}`,
      "",
      `Age: ${d.age} · ${d.gender} · ${d.city}`,
      `Instagram: ${d.instagram} · WhatsApp: ${d.phone} · Email: ${d.email}`,
      `Height ${d.heightCm} cm · Weight ${d.weightKg} kg · BMI ${sc.bmi ?? "n/a"}`,
      `Experience: ${d.experience} · Activity: ${d.activity} · Diet: ${d.diet} · Gym: ${d.gym} · Sleep: ${d.sleep}`,
      `Medical: ${d.medical}`,
      `Goal: ${d.goal}`,
      "",
      `WHY NOW: ${d.why}`,
      `PAST BLOCKERS: ${d.pastBlockers}`,
      `DAY 200: ${d.day200}`,
      `WILL GIVE UP: ${d.sacrifice}`,
      "",
      `Train days/wk: ${d.trainDays} · Track food: ${d.trackFood} · Daily check-ins: ${d.checkins} · Featured: ${d.featured} · Commitment: ${d.commitment}/10`,
      `Submitted: ${new Date().toISOString()}`,
    ].join("\n");
  }

  // ---------- Submit ----------
  async function send(payload, text) {
    const provider = (FORM_CFG.provider || "email").toLowerCase();
    const endpoint = FORM_CFG.endpoint || "";

    if (provider === "formspree" && endpoint) {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...payload, _subject: `LockedIn · ${payload.tier} · ${payload.name}`, summary: text }),
      });
      if (!r.ok) throw new Error("Formspree error " + r.status);
      return { mode: "sent" };
    }
    if (provider === "web3forms" && endpoint) {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: FORM_CFG.accessKey, subject: `LockedIn · ${payload.tier} · ${payload.name}`, from_name: "LockedIn Applications", ...payload, summary: text }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.success === false) throw new Error("Web3Forms error");
      return { mode: "sent" };
    }
    if (provider === "googlesheet" && endpoint) {
      // Apps Script web apps don't send CORS headers; fire-and-forget.
      await fetch(endpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
      return { mode: "sent" };
    }
    // Fallback: email
    const to = FORM_CFG.applyEmail || "";
    const href = `mailto:${to}?subject=${encodeURIComponent(`LockedIn Application · ${payload.name}`)}&body=${encodeURIComponent(text)}`;
    return { mode: "mailto", href };
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateStep(current)) return;
    const d = collect();
    const done = document.getElementById("formDone");

    // Honeypot: bots fill hidden fields. Pretend success.
    if (d._gotcha) { form.hidden = true; done.hidden = false; return; }
    delete d._gotcha;

    const sc = score(d);
    const payload = { ...d, ...sc, flags: sc.flags.join(", "), waitlist: waitlist ? "yes" : "no", submittedAt: new Date().toISOString() };
    const text = summaryText(d, sc);

    submitBtn.disabled = true;
    submitBtn.textContent = "Locking in…";
    try {
      const res = await send(payload, text);
      try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
      try { sessionStorage.setItem("lockedin.firstName", (d.name || "").split(/\s+/)[0]); } catch (_) {}
      const thankYou = "thank-you.html" + (waitlist ? "?waitlist=1" : "");

      // Sent to the sheet / form service: go straight to the thank-you page.
      if (res.mode === "sent") { window.location.href = thankYou; return; }

      // Email fallback: the applicant still has to press send in their mail app.
      form.hidden = true;
      document.querySelector(".form-progress").hidden = true;
      document.getElementById("formSteps").hidden = true;
      done.hidden = false;
      if (waitlist) document.getElementById("doneText").textContent = "All five spots are taken, so you're on the waitlist. If anyone drops (and some will), I'll look here first.";
      if (res.mode === "mailto") {
        const a = document.getElementById("doneMailto");
        a.href = res.href;
        a.hidden = false;
        done.querySelector("h3").textContent = "Almost locked in.";
        document.getElementById("doneText").textContent = "One last step: tap below to send your application from your email app. Every application is read personally. The five are contacted on Instagram.";
        a.addEventListener("click", () => setTimeout(() => (window.location.href = thankYou), 1500), { once: true });
        window.location.href = res.href;
      }
    } catch (err) {
      console.error(err);
      errorEl.textContent = "Couldn't send right now. Check your connection and try again. Your answers are saved.";
      submitBtn.disabled = false;
      submitBtn.textContent = "Lock in my application 🔒";
    }
  });

  show(0, false);
})();
