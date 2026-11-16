# 🐻 BRB Pacer

**Spend your Big Red Bucks at the right pace, so you don't run out in March or lose $150 in May.**

BRB Pacer is a budgeting app for Cornell students on a meal plan. Enter your Big Red Bucks (BRB) balance and it tells you how much you can spend **today**, whether you're on pace, and when you'll run out or how much you'll have left over.

> ⚠️ This is an independent student project. It is **not affiliated with Cornell University or Cornell Dining**.

---

## The problem

Big Red Bucks are tricky to budget:

- **They roll over once, then expire.** Unused fall BRBs carry over into spring, but they don't carry over to the next academic year. Anything left at the end of spring is gone.
- **They're non-refundable.** If you overestimate, the money is lost. If you underestimate, you end up topping up with real money in April.
- **Breaks distort the math.** Thanksgiving, winter break, and spring break are days you're not on campus, so a simple "balance ÷ days left" calculation is wrong.
- **The Cornell Dining balance page only shows a number.** It doesn't tell you what that number means for your daily spending.

BRB Pacer turns your balance into one useful number: **what you can spend today.**

---

## Features

### v1 (MVP)
- **Today's number.** A large display showing how much you can spend today, for example `$7.40 left today`. It updates as you log purchases, and any money you don't spend today is spread across the remaining days.
- **Pace meter.** Shows whether you're *ahead*, *on pace*, or *behind*, along with a projected outcome:
  - "At this rate you'll hit $0 on **April 3**."
  - "You're on track to have **$86 left over**. Treat yourself."
- **Away days.** Exclude breaks and weekends away so only days on campus count toward your budget.
- **BRBs as food.** Converts your balance into meals at dining hall prices, for example `$212 = 11 dining hall dinners`.
- **One-tap presets.** Save your usual orders (with prices you set) and log a purchase in one tap.
- **Plan picker.** Choose your meal plan and the app fills in your semester BRB amount and spring deposit.

### Roadmap
- [ ] **"Can I afford this?"** Enter a price and see how it changes your daily budget before you buy.
- [ ] **Weekday/weekend weighting** for people who spend more on weekends.
- [ ] **Prelim-week buffer.** Set money aside for stressful weeks.
- [ ] **Use-it-or-lose-it mode.** Late in the spring, if you're on track to have money left, the app helps you use it.
- [ ] **Top-up calculator.** The exact amount to add to make it to the end of the year.
- [ ] **Streaks.** For example, "9 days under budget 🔥".
- [ ] **Spending Wrapped.** A shareable end-of-semester recap.
- [ ] **Friend league.** An opt-in game to see who finishes closest to $0.
- [ ] **Balance-over-time chart** showing your actual spending against the ideal pace line.

---

## How the math works

```
spendable_days = days from today to end date (inclusive) − away days
total_available = current balance + future deposits (e.g. spring BRBs)
daily_budget   = total_available / spendable_days
```

**Today's remaining budget** = `daily_budget − spent_today`

**Pace status** compares your actual balance with the ideal balance for today:

```
ideal_balance_today = total_at_start × (spendable_days_remaining / spendable_days_total)
```

| Status | Condition |
|---|---|
| 🟢 On pace | within ±5% of ideal |
| 🔵 Ahead (saving) | balance > ideal + 5% |
| 🔴 Behind (overspending) | balance < ideal − 5% |

**Projection** uses your average daily spending over the last 14 days on campus to estimate a run-out date, or how much will be left over.

---

## Default data

The app ships with editable defaults based on Cornell Dining's published info. **Always check the current values at [Cornell Dining](https://scl.cornell.edu/residential-life/dining/meal-plans-rates), because plans, prices and dates change each year.**

| Setting | Default | Notes |
|---|---|---|
| Spring meal service start | Jan 12, 2027 | From Cornell Dining 2026–27 terms |
| End of year | May 21, 2027 | Last day of spring meal service; BRBs expire after spring |
| Unlimited / House plan | $400 BRBs per semester | |
| Collegetown plan | $500 BRBs per semester | |
| Dining hall dinner | $18.10 in BRBs | Used for the "BRBs as food" conversion |

All defaults can be changed in Settings.

---

## Tech stack

Designed to be simple, fast and easy to vibe-code:

- **Frontend:** single-page app (HTML + CSS + vanilla JS, or React + Vite)
- **Storage:** `localStorage`. No account and no server; your data stays on your device.
- **Hosting:** GitHub Pages / Vercel / Netlify (free)
- **Optional:** PWA support so it can be installed on your phone's home screen

---

## Getting started

```bash
# clone the repo
git clone https://github.com/<your-username>/brb-pacer.git
cd brb-pacer

# if using Vite + React
npm install
npm run dev
```

If it's plain HTML, just open `index.html` in your browser.

---

## Project structure (planned)

```
brb-pacer/
├── index.html
├── src/
│   ├── main.js          # app entry
│   ├── pacer.js         # budget + projection math
│   ├── storage.js       # localStorage helpers
│   ├── defaults.js      # meal plans, dates, prices
│   └── styles.css
├── public/
│   └── icon.png
└── README.md
```

---

## Contributing

Ideas, bug reports and pull requests are welcome. If Cornell Dining changes plan amounts, dates or prices, please open a PR to update `defaults.js`.

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-idea`
3. Commit: `git commit -m "Add my idea"`
4. Push and open a pull request

---

## Disclaimer

BRB Pacer is a student-built budgeting tool. It does **not** connect to your Cornell account or Cornell Dining systems, and balances are entered manually. Check your official balance through Cornell Dining. Not affiliated with or endorsed by Cornell University.

---

## License

MIT
