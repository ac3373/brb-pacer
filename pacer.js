/*
 * BRB Pacer — the budget math. Pure functions, no DOM.
 * Dates are ISO strings ('YYYY-MM-DD') in the user's local calendar,
 * so plain string comparison orders them correctly.
 */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const toUTC = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const fromUTC = (t) => new Date(t).toISOString().slice(0, 10);
  const addDays = (iso, n) => fromUTC(toUTC(iso) + n * DAY);
  const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY);
  const maxISO = (a, b) => (a > b ? a : b);
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);

  function localISO(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function isAway(iso, away) {
    return (away || []).some((p) => p.start && p.end && iso >= p.start && iso <= p.end);
  }

  /** Days on campus from `from` to `to`, both inclusive. */
  function campusDays(from, to, away) {
    if (!from || !to || from > to) return 0;
    let n = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) if (!isAway(d, away)) n++;
    return n;
  }

  function nextCampusDay(from, end, away) {
    for (let d = from; d <= end; d = addDays(d, 1)) if (!isAway(d, away)) return d;
    return null;
  }

  function activeDeposits(state) {
    return (state.deposits || []).filter((d) => d.on && d.amount > 0 && d.date);
  }

  /**
   * Everything the dashboard shows, computed from saved state.
   * `anchor` is the last balance the user typed in: {amount, ts, date}.
   * Purchases logged after the anchor are subtracted; deposits dated after it are added.
   */
  function compute(state, today) {
    const { anchor, endDate: end } = state;
    const away = state.away || [];
    const deposits = activeDeposits(state);
    const after = state.purchases.filter((p) => p.ts >= anchor.ts);

    const arrived = deposits.filter((d) => d.date > anchor.date && d.date <= today);
    const upcoming = deposits
      .filter((d) => d.date > today && d.date <= end)
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const spentToday = sum(after.filter((p) => p.date === today), (p) => p.amount);
    const balance = anchor.amount - sum(after, (p) => p.amount) + sum(arrived, (d) => d.amount);
    const upcomingTotal = sum(upcoming, (d) => d.amount);
    const pool = balance + upcomingTotal;          // everything left to spend this year
    const startBalance = balance + spentToday;     // balance when today began
    const startPool = pool + spentToday;

    const pastEnd = today > end;
    const todayAway = isAway(today, away);
    const daysLeft = pastEnd ? 0 : campusDays(today, end, away);

    // Spread the whole pool evenly over remaining campus days...
    let daily = daysLeft > 0 ? startPool / daysLeft : 0;
    // ...unless today's balance can't last until a future deposit arrives.
    let cap = null;
    let running = startBalance;
    for (const dep of upcoming) {
      const n = campusDays(today, addDays(dep.date, -1), away);
      if (n > 0 && running / n < daily) { daily = running / n; cap = dep; }
      running += dep.amount;
    }
    daily = Math.max(0, daily);

    const remainingToday = todayAway || pastEnd ? null : daily - spentToday;
    const weekBudget = daily * campusDays(today, addDays(today, 6), away);

    // Recent pace: full campus days after the anchor, up to 14 days back, not counting today.
    const winStart = maxISO(addDays(anchor.date, 1), addDays(today, -14));
    const winEnd = addDays(today, -1);
    const paceDays = campusDays(winStart, winEnd, away);
    const paceSpend = sum(after.filter((p) => p.date >= winStart && p.date <= winEnd), (p) => p.amount);
    // No logs at all in the window usually means "hasn't started logging", not "spends $0".
    const avg = paceDays >= 3 && paceSpend > 0 ? paceSpend / paceDays : null;

    let projection = null;
    if (avg !== null && daysLeft > 0) {
      let p = startPool;
      let b = startBalance;
      let runout = null;
      let crunch = null;
      for (let d = today; d <= end; d = addDays(d, 1)) {
        for (const dep of upcoming) if (dep.date === d) b += dep.amount;
        if (!isAway(d, away)) { p -= avg; b -= avg; }
        if (runout === null && p < 0) runout = d;
        if (crunch === null && b < 0) {
          const next = upcoming.find((dep) => dep.date > d);
          if (next) crunch = { date: d, deposit: next };
        }
      }
      projection = { leftover: startPool - avg * daysLeft, runout, crunch };
    }

    let status;
    if (pastEnd) status = 'done';
    else if (projection) {
      const tol = Math.max(5, 0.05 * startPool);
      status = projection.leftover > tol ? 'ahead' : projection.leftover < -tol ? 'behind' : 'onpace';
    } else status = remainingToday !== null && remainingToday < 0 ? 'overtoday' : 'learning';

    return {
      today, end, balance, pool, upcoming, upcomingTotal, spentToday, startPool,
      daily, cap, remainingToday, weekBudget, daysLeft, todayAway, pastEnd,
      nextDay: todayAway ? nextCampusDay(today, end, away) : today,
      avg, paceDays, projection, status, streak: streak(state, today)
    };
  }

  /** Consecutive campus days (ending yesterday) where spending stayed within that day's budget. */
  function streak(state, today) {
    const { anchor, endDate: end } = state;
    const away = state.away || [];
    const after = state.purchases.filter((p) => p.ts >= anchor.ts);
    const P0 = anchor.amount + sum(activeDeposits(state).filter((d) => d.date > anchor.date && d.date <= end), (d) => d.amount);
    let n = 0;
    for (let d = addDays(today, -1), i = 0; d > anchor.date && i < 180; d = addDays(d, -1), i++) {
      if (isAway(d, away)) continue;
      const left = campusDays(d, end, away);
      const budget = left > 0 ? (P0 - sum(after.filter((p) => p.date < d), (p) => p.amount)) / left : 0;
      const spent = sum(after.filter((p) => p.date === d), (p) => p.amount);
      if (spent <= budget + 0.005) n++; else break;
    }
    return n;
  }

  /**
   * Chart data. Index k is the boundary at the start of day (start + k),
   * so k = days is the end of the last day. Values are "BRBs left this year"
   * (balance + deposits still to come), which only ever goes down as you spend.
   */
  function series(state, today, avg) {
    const { anchor, endDate: end } = state;
    const away = state.away || [];
    const deposits = activeDeposits(state).filter((d) => d.date > anchor.date && d.date <= end);
    const after = state.purchases.filter((p) => p.ts >= anchor.ts);
    const P0 = anchor.amount + sum(deposits, (d) => d.amount);
    const start = maxISO(anchor.date, addDays(today, -60));
    const days = daysBetween(start, end) + 1;
    const idx = (iso) => daysBetween(start, iso);

    // campus days from (start + k) through end, for every k
    const left = new Array(days + 1).fill(0);
    for (let k = days - 1; k >= 0; k--) left[k] = left[k + 1] + (isAway(addDays(start, k), away) ? 0 : 1);
    const N = campusDays(anchor.date, end, away);
    const ideal = left.map((c) => (N > 0 ? (P0 * c) / N : 0));

    const spentBy = {};
    for (const p of after) spentBy[p.date] = (spentBy[p.date] || 0) + p.amount;
    const before = sum(after.filter((p) => p.date < start), (p) => p.amount);
    const todayIdx = Math.min(idx(today), days - 1);
    const actual = [P0 - before];
    for (let k = 0; k <= todayIdx; k++) actual.push(actual[k] - (spentBy[addDays(start, k)] || 0));

    const proj = [];
    if (avg !== null && avg > 0) {
      let v = actual[actual.length - 1];
      proj.push([todayIdx + 1, v]);
      for (let k = todayIdx + 1; k < days; k++) {
        if (!isAway(addDays(start, k), away)) v = Math.max(0, v - avg);
        proj.push([k + 1, v]);
        if (v === 0) break;
      }
    }

    const bands = (away || [])
      .filter((p) => p.start && p.end && p.end >= start && p.start <= end)
      .map((p) => ({ label: p.label, i0: Math.max(0, idx(p.start)), i1: Math.min(days, idx(p.end) + 1) }));
    const marks = deposits.filter((d) => d.date >= start).map((d) => ({ label: d.label, amount: d.amount, i: idx(d.date) }));

    const max = Math.max(P0, ...actual, ...ideal);
    return { start, end, days, ideal, actual, proj, bands, marks, todayIdx, max };
  }

  const api = { DAY, toUTC, fromUTC, addDays, daysBetween, localISO, isAway, campusDays, nextCampusDay, compute, streak, series };
  root.BRB = root.BRB || {};
  root.BRB.pacer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
