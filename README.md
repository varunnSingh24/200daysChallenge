# LockedIn — 180 Days

The official site for **LockedIn**: a 180-day public transformation from fat → fit → stage-ready, starting **10 December 2026**.

- **3D hero**: a loaded Olympic barbell. On load, the plates slide on one per phase (25 → 20 → 10 → 5 kg) and the collar clamps shut, which is the "locked in" moment. The 20 kg plate is a 180-day dial with one tick per day that lights up as the days are completed. On scroll, the bar turns to profile and rolls behind the content.
- **Live countdown / day counter**: counts down to Day 1, then shows "Day X of 180" plus the time left today (India time).
- **The Log**: a 180-cell grid. Past days light up, today pulses, and clicking a day shows that day's note, weight and reel.
- **The Five**: a 5-step application for the 5 free coaching spots, with built-in seriousness checks (described below). After applying, people land on a branded "Wait for it." thank-you page (`thank-you.html`).
- **Content and socials**: the content pillars, the 4-phase arc, the Body + Mind tracks, the 7 rules, and links to Instagram and YouTube.

The site is plain HTML, CSS and JS with no build step. Three.js, GSAP and Lenis are vendored in `assets/vendor/`, so nothing depends on a CDN except Google Fonts.

---

## 1. Before launch: edit `assets/js/config.js`

Everything you need to change lives in this file.

| Setting | What to put |
|---|---|
| `coachName`, `shortName` | Your name as it should appear |
| `socials.instagram.url` / `.handle` | Your real Instagram link and @handle |
| `socials.youtube.url` / `.handle` | Your YouTube channel link and name |
| `introVideo` | YouTube link of your "what I'm about to do" video. Empty shows a "Video drops before Day 1" placeholder |
| `form.*` | Where applications go (see section 3) |
| `startDate` | Already set to `2026-12-10T00:00:00+05:30` |

### Photos

Site photos live in `assets/img/` as compressed WebP, with location data removed:
`day1.webp` and `standard.webp` (the drag slider), `then.webp` and `built.webp` (the chapter cards),
`coach.webp` (the Founding Five badge) and `og.jpg` (the preview shown when the link is shared).
To swap one, keep the same file name and shape (3:4 portrait, square for the coach badge).
Don't upload raw phone photos to the repo root: they are large and can carry GPS location.

## 2. Daily routine: update the log

After you post each day's reel, add one line to `log` in `config.js`:

```js
log: [
  { day: 1, title: "The lock clicks", weightKg: 92.4, note: "Push day + 12k steps.", reel: "https://instagram.com/reel/..." },
  { day: 2, title: "Myth: no rice at night", reel: "https://instagram.com/reel/..." },
],
```

Also update `stats.currentWeightKg` / `currentBodyFat` when you weigh in, and `spotsFilled` as you accept clients. When `spotsFilled` reaches 5, the form switches to a waitlist automatically. Commit, push, and the site updates.

## 3. Application form: choose where submissions go

Set `form.provider` in `config.js`:

### Option A: Google Sheet (set up, recommended, free)
A sheet called **LockedIn — Applications** already exists in your Google Drive. It costs nothing and has no limit on applications. The script also emails you about each new application and sends a welcome email when you accept someone.

1. Open the sheet, then **Extensions → Apps Script**. Delete the starter code and paste in everything from [`tools/google-apps-script.gs`](tools/google-apps-script.gs). Save.
2. Choose `setup` in the function dropdown and click **Run**. Allow the permissions Google asks for; they let the script send email from your account. Setup adds the status dropdown, colours the tiers, and turns on the automatic acceptance email.
3. **Deploy → New deployment →** gear icon **→ Web app**. Set "Execute as: **Me**" and "Who has access: **Anyone**", then click Deploy.
4. Copy the **Web app URL** (it ends in `/exec`) and paste it into `config.js → form.endpoint`.

**Choosing your five:**
- Each new application arrives in the sheet, and you get an email with the applicant's name, score and tier.
- Sort by `lockScore` or filter by `tier`, then set each person's `status`: New → Shortlisted → Call booked → **Accepted**, or Waitlist or Rejected.
- Setting **Accepted** emails that applicant a welcome message, once only. It asks them to reply "I AM LOCKED IN" within 48 hours, and the `emailedAt` column records when it was sent.
- Rejection emails are off by default. To turn them on, set `sendRejectionEmail: true` at the top of the script.
- After you accept someone, raise `spotsFilled` in `config.js`. At 5, the form switches to a waitlist.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

The free Google account limit is about 100 emails a day, which is far more than you need here.

### Option B: Formspree
Create a form at formspree.io, then set `provider: "formspree", endpoint: "https://formspree.io/f/xxxx"`.

### Option C: Web3Forms
Get an access key at web3forms.com, then set `provider: "web3forms", endpoint: "https://api.web3forms.com/submit", accessKey: "..."`.

### Option D: Email (default, zero setup)
`provider: "email", applyEmail: "you@yourmail.com"`. The applicant's email app opens with the full application pre-filled, and they press send. This works, but some people won't finish that last step, so use a Google Sheet if you can.

### How applicants are filtered
- Applicants must be 18 or older.
- All four commitment boxes must be ticked.
- To submit, the applicant must type the pledge **I AM LOCKED IN**.
- A hidden **Lock Score (0–100)** is computed from training days, food tracking, daily check-ins, willingness to be featured, self-rated commitment, depth of written answers, sleep and equipment. Each application is tagged with a tier: `PRIORITY` (80+), `CONSIDER` (60–79) or `LOW`.
- Applications are flagged for review: `MEDICAL-REVIEW`, `LOW-COMMITMENT`, `SELF-RATED-LOW` and `LOW-AVAILABILITY`.
- A honeypot field silently drops bot submissions.

Applicants never see their score.

## 4. Deploy

**GitHub Pages** (the workflow is included): open the repo's **Settings → Pages**, set **Source: GitHub Actions**, then push to `main`. The site is published at `https://<user>.github.io/<repo>/`.

**Netlify / Vercel / Cloudflare Pages**: import the repo. There's no build command, and the publish directory is the repo root.

To connect a custom domain such as `lockedin.in`, add it in your host's domain settings.

## 5. Preview locally

```bash
python3 -m http.server 8000
```
Then open http://localhost:8000. Because the site uses ES modules, it has to be served over HTTP. Opening `index.html` directly from disk won't work.

## File map

```
index.html              page structure and copy
assets/css/style.css    all styling (brand tokens at the top)
assets/js/config.js     ← your settings, stats and daily log
assets/js/scene.js      Three.js barbell, plate loading and 180-day dial
assets/js/main.js       loader, scroll animation, countdown, log grid
assets/js/apply.js      application form, Lock Score, submission
assets/vendor/          three.js, GSAP, ScrollTrigger, Lenis
```

Brand colours: Ember `#ff4d1a`, Gold `#e9b866`, Ink `#0a0a0b`, Bone `#f3efe8`. Fonts: Anton (display), Inter (body), JetBrains Mono (data).
