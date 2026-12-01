# 🐻 BRB Pacer

**Spend your Big Red Bucks at the right pace, so you don't run out in March or lose $150 in May.**

BRB Pacer is a budgeting web app for Cornell students on a meal plan. Enter your Big Red Bucks (BRB) balance and it tells you how much you can spend **today**, whether you're on pace, and when you'll run out or how much you'll have left over.

> ⚠️ This is an independent student project. It is **not affiliated with Cornell University or Cornell Dining**.

**Live site:** `https://<your-username>.github.io/brb-pacer/`

---

## The problem

- **BRBs roll over once, then expire.** Unused fall BRBs carry over into spring but not into the next academic year.
- **They're non-refundable.** If you overestimate, the money is lost. If you underestimate, you're topping up in April.
- **Breaks distort the math.** A simple "balance ÷ days left" counts winter break and spring break as days you can spend.
- **The balance page only shows a number.** It doesn't tell you what that number means for today.

---

## Features

- **Today's number.** A large display showing how much you can spend today. It updates as you log purchases, and money you don't spend today rolls into the rest of the year.
- **Pace status.** *On pace*, *Under budget* or *Overspending*, based on your last 14 campus days, with a projected outcome: "you'll run out around Mar 10" or "you'll have $86 left".
- **Fall crunch warning.** Warns you if your fall balance will hit $0 before your spring BRBs arrive, and caps your daily budget so it doesn't.
- **Away days.** Breaks are excluded from the math, and you can add weekends away.
- **BRBs as food.** Your balance converted into dining hall dinners, lunches and breakfasts.
- **One-tap logging.** Preset buttons for your usual orders, a custom entry form, and undo.
- **Can I afford this?** Enter a price before you buy to see whether it fits today and what it does to your daily budget.
- **Year chart.** Your BRBs against the perfect pace line, with where you're headed at your current rate.
- **Streaks.** Consecutive campus days under budget.
- **Update balance.** Enter your real balance any time and the math resets from it.
- **Backup.** Export and import your data as JSON.
- **Light and dark mode**, and works on mobile.

---

## How the math works

All the math lives in [`js/pacer.js`](js/pacer.js) as pure functions.

```
pool          = balance + deposits still coming (e.g. spring BRBs)
campus_days   = days from today to the end date, minus away days
daily_budget  = pool at start of today / campus_days
today_left    = daily_budget − spent today
```

**Fall cap:** if your current balance can't cover `daily_budget` every campus day until the next deposit arrives, the daily budget is lowered to `balance / campus days until that deposit`.

**Pace:** average spending over the last 14 campus days (at least 3 needed). The projected leftover is `pool − average × campus_days`.

| Status | Condition |
|---|---|
| 🟢 On pace | projected leftover within ±5% of your pool (or ±$5) |
| 🔵 Under budget | projected leftover above that |
| 🔴 Overspending | projected to run out before the end date |

---

## Default data (2026–27)

Defaults are in [`js/defaults.js`](js/defaults.js) and editable in the app's Settings. **Update them each year** from [Cornell Dining](https://scl.cornell.edu/residential-life/dining/meal-plans-rates) and the [Registrar](https://registrar.cornell.edu/calendar).

| Setting | Default |
|---|---|
| Spring BRBs added | Jan 12, 2027 (start of spring meal service) |
| BRBs expire after | May 21, 2027 (end of spring meal service) |
| Winter break | Dec 20, 2026 – Jan 24, 2027 |
| Spring break | Mar 27 – Apr 4, 2027 |
| Unlimited / House plan | $400 BRBs per semester |
| Collegetown plan | $500 BRBs per semester |
| Dining room prices (BRBs) | Breakfast $10.35 · Lunch $14.60 · Dinner $18.10 |

The preset buttons (Coffee, Snack, and so on) use example prices. Edit them to match what you buy.

---

## Tech stack

- Plain **HTML, CSS and JavaScript**: no framework, no build step, no dependencies
- **localStorage** for saving. No accounts and no server; your data stays in your browser.
- Hosted free on **GitHub Pages**

---

## Run it locally

Just open `index.html` in your browser. That's it.

Or serve it locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

---

## Project structure

```
brb-pacer/
├── index.html        # page layout
├── css/
│   └── styles.css    # all styling (light + dark)
├── js/
│   ├── defaults.js   # meal plans, dates, prices — update yearly
│   ├── pacer.js      # budget + projection math (pure functions)
│   ├── storage.js    # localStorage save/load/validate
│   └── app.js        # UI: rendering, chart, events
├── LICENSE
└── README.md
```

---

## Contributing

Ideas, bug reports and pull requests are welcome. If Cornell Dining changes plan amounts, dates or prices, open a PR to update `js/defaults.js`.

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-idea`
3. Commit: `git commit -m "Add my idea"`
4. Push and open a pull request

---

## Disclaimer

BRB Pacer does **not** connect to your Cornell account or Cornell Dining systems; balances are entered manually. Check your official balance with Cornell Dining. Not affiliated with or endorsed by Cornell University.

## License

MIT. See [LICENSE](LICENSE).
