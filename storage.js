/*
 * BRB Pacer — saving to this browser (localStorage).
 * Nothing leaves your device. Use Export in Settings to back up or move phones.
 */
(function () {
  'use strict';
  const KEY = 'brb-pacer-v1';
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function blank() {
    const D = BRB.DEFAULTS;
    return {
      version: 1,
      plan: 'unlimited',
      anchor: null, // { amount, ts, date } — set during setup / "Update balance"
      purchases: [], // { id, amount, label, ts, date }
      endDate: D.endDate,
      deposits: [{ id: 'spring', label: 'Spring BRBs', amount: D.plans.unlimited.brbs, date: D.springDepositDate, on: true }],
      away: clone(D.away),
      presets: clone(D.presets),
      prices: clone(D.prices)
    };
  }

  const num = (v) => typeof v === 'number' && isFinite(v);
  const iso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

  /** Fill in anything missing and drop anything malformed. Returns null if unusable. */
  function clean(s) {
    if (!s || typeof s !== 'object') return null;
    const b = blank();
    const out = Object.assign(b, {
      plan: typeof s.plan === 'string' && BRB.DEFAULTS.plans[s.plan] ? s.plan : b.plan,
      anchor: s.anchor && num(s.anchor.amount) && num(s.anchor.ts) && iso(s.anchor.date) ? s.anchor : null,
      purchases: Array.isArray(s.purchases)
        ? s.purchases.filter((p) => p && num(p.amount) && num(p.ts) && iso(p.date)).map((p) => ({
            id: String(p.id || p.ts), amount: p.amount, label: String(p.label || ''), ts: p.ts, date: p.date
          }))
        : [],
      endDate: iso(s.endDate) ? s.endDate : b.endDate,
      deposits: Array.isArray(s.deposits) ? s.deposits.filter((d) => d && num(d.amount) && iso(d.date)) : b.deposits,
      away: Array.isArray(s.away) ? s.away.filter((p) => p && iso(p.start) && iso(p.end)) : b.away,
      presets: Array.isArray(s.presets) ? s.presets.filter((p) => p && num(p.amount) && p.label) : b.presets,
      prices: s.prices && num(s.prices.dinner) ? s.prices : b.prices
    });
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return clean(JSON.parse(raw)) || blank();
    } catch (e) { /* storage blocked or corrupt: start fresh */ }
    return blank();
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  function erase() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  window.BRB = window.BRB || {};
  BRB.storage = { KEY, blank, clean, load, save, erase };
})();
