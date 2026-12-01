/* ============================================================
   LOCKEDIN — SITE CONFIG
   This is the ONLY file you need to edit day to day.
   Update your socials, stats and the daily log below, commit,
   and the whole site updates.
   ============================================================ */

window.LOCKEDIN = {
  /* ---------- Identity ---------- */
  coachName: "Varun Singh",          // shown in the About section
  shortName: "Varun",
  yearsLifting: 10,

  /* ---------- The challenge ---------- */
  // Day 1 starts at midnight India time (IST, UTC+05:30)
  startDate: "2026-12-03T00:00:00+05:30",
  totalDays: 200,

  /* ---------- Socials (replace with your real links) ---------- */
  socials: {
    instagram: {
      handle: "@_varunnsingh24",
      url: "https://instagram.com/_varunnsingh24",
      cadence: "1 reel. Every single day.",
    },
    youtube: {
      handle: "@varunnsinghworld",
      url: "https://youtube.com/@varunnsinghworld",
      cadence: "Long-form breakdowns, vlogs & full workouts.",
    },
  },

  /* ---------- Intro video (the "what I'm about to do" video) ----------
     Paste any YouTube link (normal, youtu.be or Shorts). Leave "" to show
     the "Video drops before Day 1" placeholder. */
  introVideo: "",

  /* ---------- The 5 — free coaching applications ---------- */
  spotsTotal: 5,
  spotsFilled: 0,           // bump this as you accept clients
  applicationsOpen: true,

  // Where applications are sent. Pick ONE provider (see README):
  //   "formspree"   → endpoint: "https://formspree.io/f/xxxxxxx"
  //   "web3forms"   → endpoint: "https://api.web3forms.com/submit", accessKey: "..."
  //   "googlesheet" → endpoint: your Apps Script web-app URL
  //   "email"       → no backend; opens the applicant's email app, sent to applyEmail
  // Google Sheet: "LockedIn — Applications" in your Drive. Paste the Apps Script
  // web-app URL into `endpoint`. Until then, the form falls back to email.
  form: {
    provider: "googlesheet",
    endpoint: "https://script.google.com/macros/s/AKfycbzNoXHNfv8xLmdw7Y14h5AwwNNwtwc1fCW5IyMYoh14x3zFcMJXnuL1juIyhmTBGZLZGQ/exec",
    accessKey: "",
    applyEmail: "you@example.com",
  },

  /* ---------- Stats (update as you go; null = "Day 1 reveal") ---------- */
  stats: {
    startWeightKg: null,
    currentWeightKg: null,
    startBodyFat: null,     // %
    currentBodyFat: null,   // %
    targetBodyFat: 6,       // stage-lean target
  },

  /* ---------- The daily log ----------
     Add one object per day. Every field except `day` is optional.
     { day: 1, title: "The lock clicks", weightKg: 92.4,
       note: "Fasted cardio + push day.", reel: "https://instagram.com/reel/..." }
  */
  log: [
    // { day: 1, title: "The lock clicks", note: "Day 1. No more talking.", reel: "" },
  ],
};
