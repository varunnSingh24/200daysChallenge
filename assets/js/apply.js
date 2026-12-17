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
  const holdLabel = submitBtn.querySelector(".hold__label");
  const HOLD_TEXT = waitlist ? "Hold to join the waitlist · ₹0" : "Hold to lock in · ₹0";
  holdLabel.textContent = HOLD_TEXT;
  const stepPill = document.querySelector(".form-steps__pill");
  const holdHint = document.getElementById("holdHint");

  // ---------- Step navigation ----------
  function show(i, scroll = true) {
    current = i;
    steps.forEach((s, k) => s.classList.toggle("is-active", k === i));
    stepLabels.forEach((s, k) => {
      s.classList.toggle("is-active", k === i);
      s.classList.toggle("is-done", k < i);
    });
    progressEl.style.width = ((i + 1) / steps.length) * 100 + "%";
    placePill();
    updatePreview();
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

  function placePill() {
    const lab = stepLabels[current];
    if (!stepPill || !lab) return;
    stepPill.style.width = lab.offsetWidth + "px";
    stepPill.style.transform = `translateX(${lab.offsetLeft}px)`;
  }
  window.addEventListener("resize", placePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);

  // ---------- Inline validation (per field, as you go) ----------
  const norm = (v) => v.trim().toUpperCase().replace(/\s+/g, " ");
  function fieldMessage(el) {
    const v = el.value.trim();
    if (el.required && !v) return el.tagName === "SELECT" ? "Pick one." : "This one's required.";
    if (el.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "That email doesn't look right. Check for a typo.";
    if (el.name === "phone" && v.replace(/\D/g, "").length < 10) return "Enter a full WhatsApp number, like +91 98765 43210.";
    if (el.name === "instagram" && v && !/^@?[A-Za-z0-9._]{1,30}$/.test(v)) return "Just the handle, like @yourname.";
    if (el.name === "age" && v && Number(v) < 18) return "Coaching is 18+ only. Follow the free daily content until then.";
    if (el.type === "number" && v) {
      const n = Number(v);
      if (Number.isNaN(n) || (el.min && n < Number(el.min)) || (el.max && n > Number(el.max))) return `Enter a number between ${el.min} and ${el.max}.`;
    }
    if (el.name === "pledge" && v && norm(v) !== PLEDGE) return `Type exactly: ${PLEDGE}`;
    return "";
  }
  function msgEl(field) {
    let m = field.querySelector(".field__msg");
    if (!m) { m = document.createElement("span"); m.className = "field__msg"; m.setAttribute("aria-live", "polite"); field.appendChild(m); }
    return m;
  }
  function checkField(el, show = true) {
    const field = el.closest(".field");
    if (!field || el.classList.contains("hp")) return true;
    const msg = fieldMessage(el);
    const ok = !msg;
    if (show) {
      el.classList.toggle("is-invalid", !ok);
      el.setAttribute("aria-invalid", ok ? "false" : "true");
      msgEl(field).textContent = ok ? "" : msg;
      field.classList.toggle("is-ok", ok && !!el.value.trim());
    }
    return ok;
  }
  const textLike = "input:not([type=radio]):not([type=checkbox]):not([type=range]):not(.hp), select, textarea";
  form.querySelectorAll(textLike).forEach((el) => {
    el.addEventListener("blur", () => { if (el.value.trim() || el.dataset.touched) checkField(el); el.dataset.touched = "1"; });
    el.addEventListener("input", () => { if (el.classList.contains("is-invalid") || el.closest(".field").classList.contains("is-ok")) checkField(el); });
    el.addEventListener("change", () => checkField(el));
  });

  // ---------- Smart defaults ----------
  form.phone.addEventListener("focus", () => { if (!form.phone.value.trim()) form.phone.value = "+91 "; });
  form.phone.addEventListener("blur", () => { if (form.phone.value.trim() === "+91") form.phone.value = ""; });
  form.instagram.addEventListener("blur", () => {
    let v = form.instagram.value.trim().replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\//i, "").replace(/[/?].*$/, "");
    if (v && !v.startsWith("@")) v = "@" + v;
    form.instagram.value = v;
    if (v) checkField(form.instagram);
  });
  form.city.addEventListener("blur", () => {
    form.city.value = form.city.value.trim().replace(/\s+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  });
  form.querySelectorAll(".quick__btn").forEach((b) => b.addEventListener("click", () => {
    const el = form[b.dataset.fill];
    el.value = b.dataset.value;
    checkField(el);
    saveDraft();
    updatePreview();
  }));

  // City autocomplete (native datalist, matched as you type)
  const CITIES = ["Mumbai","Pune","Delhi","New Delhi","Bengaluru","Hyderabad","Chennai","Kolkata","Ahmedabad","Surat","Jaipur","Lucknow","Kanpur","Nagpur","Indore","Thane","Navi Mumbai","Bhopal","Visakhapatnam","Patna","Vadodara","Ghaziabad","Ludhiana","Agra","Nashik","Faridabad","Meerut","Rajkot","Varanasi","Srinagar","Aurangabad","Dhanbad","Amritsar","Allahabad","Ranchi","Howrah","Coimbatore","Jabalpur","Gwalior","Vijayawada","Jodhpur","Madurai","Raipur","Kota","Guwahati","Chandigarh","Solapur","Mysuru","Gurugram","Noida","Kochi","Thiruvananthapuram","Dehradun","Bhubaneswar","Mangaluru","Goa","Kolhapur","Udaipur","Shimla","Jammu"];
  const dl = document.getElementById("cityList");
  if (dl) dl.innerHTML = CITIES.map((c) => `<option value="${c}"></option>`).join("");

  // ---------- Live preview ----------
  const pv = { name: document.getElementById("pvName"), meta: document.getElementById("pvMeta"), quote: document.getElementById("pvQuote"), bar: document.getElementById("pvBar"), foot: document.getElementById("pvFoot"), step: document.getElementById("pvStep"), pct: document.getElementById("pvPct") };
  const GOALS = { fatloss: "Lose fat", muscle: "Build muscle", recomp: "Recomp", health: "Health & energy" };
  function updatePreview() {
    if (!pv.name) return;
    const name = form.name.value.trim(), city = form.city.value.trim();
    const g = form.querySelector('input[name="goal"]:checked');
    const quote = form.day200.value.trim();
    pv.name.textContent = name || "Your name"; pv.name.classList.toggle("is-empty", !name);
    const meta = [city, g ? GOALS[g.value] : ""].filter(Boolean).join(" · ");
    pv.meta.textContent = meta || "Your city · your goal"; pv.meta.classList.toggle("is-empty", !meta);
    pv.quote.textContent = quote ? `Day 180: "${quote}"` : "";
    pv.quote.hidden = !quote;
    const req = Array.from(form.querySelectorAll("[required]")).filter((el) => !el.classList.contains("hp"));
    const names = [...new Set(req.map((el) => el.name))];
    const filled = names.filter((n) => {
      const els = form.querySelectorAll(`[name="${n}"]`);
      const el = els[0];
      if (el.type === "radio") return !!form.querySelector(`input[name="${n}"]:checked`);
      if (el.type === "checkbox") return el.checked;
      return n === "pledge" ? norm(el.value) === PLEDGE : !!el.value.trim();
    }).length;
    const pct = Math.round((filled / names.length) * 100);
    pv.bar.style.width = pct + "%";
    pv.pct.textContent = pct + "%";
    pv.foot.textContent = pct === 100 ? "Ready to lock in" : "complete";
    pv.step.textContent = `Step ${current + 1} of ${steps.length}`;
  }

  function validateStep(i) {
    const step = steps[i];
    let firstBad = null;
    let msg = "";
    step.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));

    // text-like inputs
    step.querySelectorAll(textLike).forEach((el) => {
      if (!checkField(el)) firstBad = firstBad || el;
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
      if (age && age < 18) { firstBad = firstBad || form.age; msg = "LockedIn coaching is 18+ only. Follow the free daily content instead, and apply when you're 18."; }
    }
    if (i === steps.length - 1) {
      if (norm(form.pledge.value) !== PLEDGE) { firstBad = firstBad || form.pledge; msg = msg || `Type exactly: ${PLEDGE}`; }
    }

    if (firstBad) {
      errorEl.textContent = msg || "A few answers need fixing. They're marked in red.";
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
    if (el.type === "radio" || el.type === "checkbox") el.classList.remove("is-invalid");
    const chips = el.closest(".chips"); if (chips) chips.classList.remove("is-invalid");
    const chk = el.closest(".check"); if (chk) chk.classList.remove("is-invalid");
    saveDraft();
    updatePreview();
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
      `DAY 180: ${d.day200}`,
      `WILL GIVE UP: ${d.sacrifice}`,
      "",
      `Train days/wk: ${d.trainDays} · Track food: ${d.trackFood} · Daily check-ins: ${d.checkins} · Featured: ${d.featured} · Commitment: ${d.commitment}/10`,
      `Submitted: ${new Date().toISOString()}`,
    ].join("\n");
  }

  // ---------- Hold to confirm ----------
  const HOLD_MS = 1200;
  let held = false, holdStart = 0, holdRaf = 0;
  function holdFrame(t) {
    const p = Math.min(1, (t - holdStart) / HOLD_MS);
    submitBtn.style.setProperty("--hold", p);
    if (p >= 1) { stopHold(true); return; }
    holdRaf = requestAnimationFrame(holdFrame);
  }
  function startHold() {
    if (submitBtn.classList.contains("is-sending") || holdRaf) return;
    if (!validateStep(current)) return;
    holdHint.hidden = true;
    submitBtn.classList.add("is-holding");
    holdStart = performance.now();
    holdRaf = requestAnimationFrame(holdFrame);
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (_) {}
  }
  function stopHold(done) {
    cancelAnimationFrame(holdRaf); holdRaf = 0;
    submitBtn.classList.remove("is-holding");
    if (done) {
      held = true;
      if (navigator.vibrate) try { navigator.vibrate([20, 40, 30]); } catch (_) {}
      form.requestSubmit ? form.requestSubmit(submitBtn) : submitBtn.click();
    } else {
      submitBtn.style.setProperty("--hold", 0);
    }
  }
  submitBtn.addEventListener("pointerdown", (e) => { if (e.button === 0) { submitBtn.setPointerCapture(e.pointerId); startHold(); } });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => submitBtn.addEventListener(t, () => { if (holdRaf) { stopHold(false); holdHint.hidden = false; } }));
  submitBtn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); startHold(); } else if (e.key === " " || e.key === "Enter") e.preventDefault(); });
  submitBtn.addEventListener("keyup", (e) => { if ((e.key === " " || e.key === "Enter") && holdRaf) { stopHold(false); holdHint.hidden = false; } });
  submitBtn.addEventListener("contextmenu", (e) => e.preventDefault());
  // A plain click (or Enter in a field) never submits: only a completed hold does
  submitBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (!submitBtn.classList.contains("is-sending") && !holdRaf && Number(getComputedStyle(submitBtn).getPropertyValue("--hold") || 0) < 1) holdHint.hidden = false;
  });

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
    if (!held) { if (validateStep(current)) holdHint.hidden = false; return; }
    held = false;
    if (!validateStep(current)) { submitBtn.style.setProperty("--hold", 0); return; }
    const d = collect();
    const done = document.getElementById("formDone");

    // Honeypot: bots fill hidden fields. Pretend success.
    if (d._gotcha) { form.hidden = true; done.hidden = false; return; }
    delete d._gotcha;

    const sc = score(d);
    const payload = { ...d, ...sc, flags: sc.flags.join(", "), waitlist: waitlist ? "yes" : "no", submittedAt: new Date().toISOString() };
    const text = summaryText(d, sc);

    // Button turns into the progress bar while the application is sent
    submitBtn.classList.add("is-sending");
    submitBtn.setAttribute("aria-label", "Sending your application");
    submitBtn.style.setProperty("--hold", 0);
    requestAnimationFrame(() => requestAnimationFrame(() => submitBtn.style.setProperty("--hold", 0.85)));
    const t0 = performance.now();
    try {
      const res = await send(payload, text);
      submitBtn.style.setProperty("--hold", 1);
      await new Promise((r) => setTimeout(r, Math.max(450, 900 - (performance.now() - t0))));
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
      submitBtn.classList.remove("is-sending");
      submitBtn.removeAttribute("aria-label");
      submitBtn.style.setProperty("--hold", 0);
      holdLabel.textContent = HOLD_TEXT;
    }
  });

  show(0, false);
  updatePreview();
})();
