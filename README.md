# LockedIn — 200 Days

The official site for **LockedIn**: a 200-day public transformation from fat → fit → stage-ready, starting **1 December 2026**.

- **3D hero**: a steel padlock that clicks shut as you scroll, orbited by a 200-tick "day ring" that lights up as the days are completed.
- **Live countdown / day counter**: counts down to Day 1, then shows "Day X of 200" plus the time left today (India time).
- **The Log**: a 200-cell grid. Past days light up, today pulses, and clicking a day shows that day's note, weight and reel.
- **The Five**: a 5-step application for the 5 free coaching spots, with built-in seriousness checks (described below).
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
| `form.*` | Where applications go (see section 3) |
| `startDate` | Already set to `2026-12-01T00:00:00+05:30` |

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

### Option A: Google Sheet (recommended: a free, sortable applicant tracker)
1. Create a Google Sheet, then open **Extensions → Apps Script** and paste:
   ```js
   function doPost(e) {
     const ss = SpreadsheetApp.getActiveSpreadsheet();
     const sheet = ss.getSheetByName('Applications') || ss.insertSheet('Applications');
     const data = JSON.parse(e.postData.contents);
     const headers = sheet.getLastRow() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
     Object.keys(data).forEach(k => { if (!headers.includes(k)) headers.push(k); });
     sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
     sheet.appendRow(headers.map(h => data[h] ?? ''));
     return ContentService.createTextOutput('ok');
   }
   ```
2. **Deploy → New deployment → Web app**, with "Execute as: Me" and "Who has access: Anyone". Copy the URL.
3. In `config.js`: `provider: "googlesheet", endpoint: "<that URL>"`.
4. Sort the sheet by `lockScore` to see your strongest applicants first.

### Option B: Formspree
Create a form at formspree.io, then set `provider: "formspree", endpoint: "https://formspree.io/f/xxxx"`.

### Option C: Web3Forms
Get an access key at web3forms.com, then set `provider: "web3forms", endpoint: "https://api.web3forms.com/submit", accessKey: "..."`.

### Option D: Email (default, zero setup)
`provider: "email", applyEmail: "you@yourmail.com"`. The applicant's email app opens with the full application pre-filled, and they press send. This works, but some people won't finish that last step, so use a Google Sheet if you can.

### How applicants are filtered
- Applicants must be 18 or older.
- Long-form answers have minimum lengths: "Why now?" needs 80+ characters.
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
assets/js/scene.js      Three.js padlock and 200-day ring
assets/js/main.js       loader, scroll animation, countdown, log grid
assets/js/apply.js      application form, Lock Score, submission
assets/vendor/          three.js, GSAP, ScrollTrigger, Lenis
```

Brand colours: Ember `#ff4d1a`, Gold `#e9b866`, Ink `#0a0a0b`, Bone `#f3efe8`. Fonts: Anton (display), Inter (body), JetBrains Mono (data).
