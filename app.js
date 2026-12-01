/*
 * BRB Pacer — UI. Reads state, calls BRB.pacer for the math, draws the page.
 */
(function () {
  'use strict';

  const P = BRB.pacer;
  const S = BRB.storage;
  const D = BRB.DEFAULTS;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  // ---------- formatting ----------
  const money = (n) => {
    const neg = n < -0.004;
    return (neg ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const money0 = (n) => (n < -0.5 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const fdate = (iso, opts = { month: 'short', day: 'numeric' }) =>
    new Date(P.toUTC(iso)).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts));
  const fday = (iso) => fdate(iso, { weekday: 'short', month: 'short', day: 'numeric' });
  const ftime = (ts) => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const parseMoney = (v) => { const n = Math.round(parseFloat(v) * 100) / 100; return isFinite(n) ? n : NaN; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- state ----------
  let state = S.load();
  let today = P.localISO();
  let lastBig = null;
  let historyLimit = 7;

  function commit() { S.save(state); render(); }

  // ---------- toast ----------
  let toastTimer = null;
  function toast(msg, undo) {
    const t = $('#toast');
    $('#toastMsg').textContent = msg;
    const u = $('#toastUndo');
    u.hidden = !undo;
    u.onclick = () => { if (undo) undo(); t.hidden = true; };
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3000);
  }

  // ---------- purchases ----------
  function logPurchase(amount, label) {
    const now = Date.now();
    const p = { id: uid(), amount, label: label || 'Purchase', ts: now, date: P.localISO(new Date(now)) };
    state.purchases.push(p);
    commit();
    toast(`Logged ${money(amount)}${label ? ' · ' + label : ''}`, () => removePurchase(p.id, true));
  }

  function removePurchase(id, silent) {
    const i = state.purchases.findIndex((p) => p.id === id);
    if (i < 0) return;
    const [p] = state.purchases.splice(i, 1);
    commit();
    if (!silent) toast(`Deleted ${money(p.amount)}`, () => { state.purchases.push(p); commit(); });
  }

  // ---------- big number count-up ----------
  function setBig(value) {
    const el = $('#todayLeft');
    const draw = (v) => {
      const s = money(v);
      const dot = s.lastIndexOf('.');
      el.innerHTML = `${esc(s.slice(0, dot))}<span class="cents">${esc(s.slice(dot))}</span>`;
    };
    const from = lastBig;
    lastBig = value;
    if (from === null || reduceMotion || Math.abs(from - value) < 0.01) return draw(value);
    const t0 = performance.now();
    const dur = 450;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      draw(from + (value - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- render ----------
  function render() {
    today = P.localISO();
    const ready = !!state.anchor;
    $('#setup').hidden = ready;
    $('#app').hidden = !ready;
    $('#openSettings').hidden = !ready;
    if (!ready) return renderSetup();

    const c = P.compute(state, today);
    renderHero(c);
    renderTiles(c);
    renderPresets();
    renderToday();
    renderAfford(c);
    renderChart(c);
    renderHistory(c);
  }

  function renderSetup() {
    const sel = $('#setupPlan');
    if (!sel.options.length) {
      sel.innerHTML = Object.entries(D.plans)
        .map(([k, p]) => `<option value="${k}">${esc(p.label)}${p.brbs ? ` · ${money0(p.brbs)}/semester` : ''}</option>`)
        .join('');
      sel.value = state.plan;
    }
    const plan = D.plans[sel.value];
    const springAhead = today < D.springDepositDate;
    $('#setupSpringWrap').hidden = !springAhead || !plan.brbs;
    $('#setupSpringAmt').textContent = money0(plan.brbs);
  }

  function renderHero(c) {
    const big = $('#todayLeft');
    const meter = $('#todayMeter');
    let label, value, sub;

    if (c.pastEnd) {
      label = 'The BRB year is over';
      value = c.balance;
      sub = `Your BRBs expired after ${fdate(c.end)}. Update the end date and balance in Settings for next year.`;
    } else if (c.todayAway) {
      label = c.nextDay ? `You're away · daily budget from ${fdate(c.nextDay)}` : "You're away";
      value = c.daily;
      sub = `Breaks don't count. Your budget picks up when you're back on campus.`;
    } else {
      label = c.remainingToday < 0 ? 'Over today’s budget by' : 'You can spend today';
      value = c.remainingToday < 0 ? -c.remainingToday : c.remainingToday;
      sub = `<b>${money(c.spentToday)}</b> spent of <b>${money(c.daily)}</b> today · <b>${money0(c.weekBudget)}</b> for the next 7 days`;
    }

    $('#heroLabel').textContent = label;
    setBig(value);
    big.classList.toggle('over', !c.todayAway && !c.pastEnd && c.remainingToday < 0);
    $('#heroSub').innerHTML = sub;

    const pct = c.daily > 0 ? Math.min(100, (c.spentToday / c.daily) * 100) : (c.spentToday > 0 ? 100 : 0);
    $('#todayBar').style.width = (c.todayAway || c.pastEnd ? 0 : pct) + '%';
    meter.classList.toggle('over', c.remainingToday !== null && c.remainingToday < 0);
    meter.setAttribute('aria-label', `Spent ${money(c.spentToday)} of ${money(c.daily)} today`);
    meter.hidden = c.todayAway || c.pastEnd;

    const cap = $('#capNote');
    cap.hidden = !c.cap;
    if (c.cap) cap.textContent = `Lower than usual so your current balance lasts until your ${c.cap.label} arrive ${fdate(c.cap.date)}.`;

    // status pill + projection
    const pill = $('#statusPill');
    const names = {
      onpace: 'On pace', ahead: 'Under budget', behind: 'Overspending',
      learning: 'Learning your pace', overtoday: 'Over today', done: 'Year complete'
    };
    const st = c.todayAway && c.status === 'learning' ? 'away' : c.status;
    pill.className = 'pill ' + st;
    pill.textContent = st === 'away' ? 'On break' : names[c.status];

    const pr = c.projection;
    let text = '';
    if (c.status === 'done') text = 'See you next year.';
    else if (!pr) {
      const need = Math.max(1, 3 - c.paceDays);
      text = `Log what you buy for ${plural(need, 'more campus day')} and BRB Pacer will project where you'll land on ${fdate(c.end)}.`;
    } else if (c.status === 'ahead') {
      text = `At your recent <b>${money(c.avg)}/day</b>, you'll have <b>${money0(pr.leftover)}</b> left when BRBs expire. Those dollars disappear, so treat yourself a bit more.`;
    } else if (c.status === 'behind') {
      const weeks = Math.max(1, Math.round(P.daysBetween(pr.runout, c.end) / 7));
      text = `At your recent <b>${money(c.avg)}/day</b>, you'll run out around <b>${fdate(pr.runout)}</b>, about ${plural(weeks, 'week')} early. Stick to today's number to fix it.`;
    } else {
      text = `At your recent <b>${money(c.avg)}/day</b>, you'll finish within a few dollars of $0 on ${fdate(c.end)}. That's exactly the goal.`;
    }
    $('#projection').innerHTML = text;

    const crunch = $('#crunchNote');
    const cr = pr && pr.crunch;
    crunch.hidden = !cr;
    if (cr) crunch.textContent = `Heads up: at this pace your balance hits $0 around ${fdate(cr.date)}, before your ${cr.deposit.label} arrive ${fdate(cr.deposit.date)}.`;

    const sk = $('#streak');
    sk.hidden = c.streak < 2;
    if (c.streak >= 2) {
      sk.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4-3 5.5-3 9a3 3 0 0 0 6 0c0-1.2-.5-2-1-3 3 1.5 4 4.3 4 6.5A6 6 0 0 1 6 14.5C6 9 11 7 12 2z"/></svg>${c.streak}-day streak under budget`;
    }
  }

  function renderTiles(c) {
    const pr = state.prices;
    $('#tBalance').textContent = money(c.balance);
    $('#tBalanceS').textContent = `as of ${fdate(state.anchor.date)} + your logs`;
    $('#tPool').textContent = money0(c.pool);
    $('#tPoolS').textContent = c.upcomingTotal > 0
      ? `includes ${money0(c.upcomingTotal)} still coming`
      : `until ${fdate(c.end)}`;
    $('#tDays').textContent = String(c.daysLeft);
    $('#tDaysS').textContent = c.pastEnd ? 'BRBs have expired' : `through ${fdate(c.end)}, breaks excluded`;
    const bal = Math.max(0, c.balance);
    $('#tFood').textContent = pr.dinner > 0 ? String(Math.floor(bal / pr.dinner)) : '—';
    $('#tFoodS').textContent = `or ${pr.lunch > 0 ? Math.floor(bal / pr.lunch) : '—'} lunches · ${pr.breakfast > 0 ? Math.floor(bal / pr.breakfast) : '—'} breakfasts`;
  }

  function renderPresets() {
    const box = $('#presets');
    if (!state.presets.length) { box.innerHTML = '<p class="empty">Add quick-log buttons in Settings.</p>'; return; }
    box.innerHTML = state.presets
      .map((p, i) => `<button class="chip" type="button" data-preset="${i}" aria-label="Log ${esc(p.label)}, ${money(p.amount)}"><b>${esc(p.label)}</b><span>${money(p.amount)}</span></button>`)
      .join('');
  }

  function txnRow(p) {
    return `<li><span class="t">${ftime(p.ts)}</span><span class="l">${esc(p.label)}</span><span class="a">${money(p.amount)}</span>` +
      `<button class="x" type="button" data-del="${esc(p.id)}" aria-label="Delete ${esc(p.label)} ${money(p.amount)}">×</button></li>`;
  }

  function renderToday() {
    const items = state.purchases.filter((p) => p.date === today).sort((a, b) => b.ts - a.ts);
    $('#todayList').innerHTML = items.length ? items.map(txnRow).join('') : '<li class="empty">Nothing logged today.</li>';
  }

  function renderAfford(c) {
    const out = $('#affordOut');
    const price = parseMoney($('#affordPrice').value);
    out.className = 'afford';
    if (!(price > 0)) { out.innerHTML = '<p class="muted">Your answer shows up here.</p>'; return; }
    if (c.pastEnd) { out.innerHTML = '<p class="verdict">Your BRBs have expired.</p>'; return; }
    if (price > c.balance) {
      out.classList.add('no');
      out.innerHTML = `<p class="verdict">Not enough BRBs right now.</p><p>You have <b>${money(c.balance)}</b> on your card${c.upcomingTotal > 0 ? `; more arrives ${fdate(c.upcoming[0].date)}` : ''}.</p>`;
      return;
    }
    const days = Math.max(1, c.daysLeft);
    const perDay = price / days;
    const newDaily = Math.max(0, c.daily - perDay);
    const left = c.remainingToday;
    if (left !== null && price <= left + 0.005) {
      out.classList.add('yes');
      out.innerHTML = `<p class="verdict">Yes, it fits today.</p><p>You'd still have <b>${money(left - price)}</b> left for today.</p>`;
    } else {
      const over = left !== null ? price - Math.max(0, left) : price;
      const heavy = perDay > c.daily * 0.15;
      out.classList.add(heavy ? 'no' : 'stretch');
      out.innerHTML = `<p class="verdict">${heavy ? 'That’s a big one.' : 'A small stretch.'}</p>` +
        `<p>${left !== null ? `It's <b>${money(over)}</b> over today's budget. ` : ''}Spread over the rest of the year it lowers your daily budget by <b>${money(perDay)}</b>, to about <b>${money(newDaily)}</b>.</p>`;
    }
  }

  // ---------- chart ----------
  function niceMax(v) {
    if (v <= 0) return 100;
    const raw = v / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    return { max: Math.ceil(v / step) * step, step };
  }

  function renderChart(c) {
    const s = P.series(state, today, c.avg);
    const W = 760, H = 300, m = { l: 48, r: 18, t: 28, b: 30 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const { max, step } = niceMax(s.max);
    const x = (k) => m.l + (k / s.days) * iw;
    const y = (v) => m.t + (1 - Math.max(0, v) / max) * ih;
    const f = (n) => n.toFixed(1);
    const path = (pts) => pts.map(([k, v], i) => `${i ? 'L' : 'M'}${f(x(k))},${f(y(v))}`).join('');

    let g = '';
    // away bands
    for (const b of s.bands) {
      if (b.i1 <= b.i0) continue;
      g += `<rect class="band" x="${f(x(b.i0))}" y="${m.t}" width="${f(x(b.i1) - x(b.i0))}" height="${ih}"/>`;
      if (x(b.i1) - x(b.i0) > 54) g += `<text class="band-l" x="${f((x(b.i0) + x(b.i1)) / 2)}" y="${m.t + 14}" text-anchor="middle">${esc(b.label)}</text>`;
    }
    // y grid
    for (let v = 0; v <= max + 0.001; v += step) {
      g += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${f(y(v))}" y2="${f(y(v))}"/>`;
      g += `<text x="${m.l - 8}" y="${f(y(v) + 4)}" text-anchor="end">$${Math.round(v)}</text>`;
    }
    // month ticks
    for (let k = 0; k < s.days; k++) {
      const d = P.addDays(s.start, k);
      if (d.endsWith('-01') || (k === 0 && +d.slice(8) <= 20)) {
        g +=`<text x="${f(x(k))}" y="${H - 10}" text-anchor="${k === 0 ? 'start' : 'middle'}">${fdate(d, { month: 'short' })}</text>`;
      }
    }
    // deposits
    for (const d of s.marks) {
      g += `<line class="dep" x1="${f(x(d.i))}" x2="${f(x(d.i))}" y1="${m.t - 6}" y2="${m.t + ih}"/>`;
      g += `<text class="dep-l" x="${f(x(d.i) + 5)}" y="${m.t - 10}">+${money0(d.amount)} ${esc(d.label)}</text>`;
    }
    // ideal
    g += `<path class="ideal" d="${path(s.ideal.map((v, k) => [k, v]))}"/>`;
    // actual + area
    const act = s.actual.map((v, k) => [k, v]);
    const last = act[act.length - 1];
    g += `<path class="area" d="${path(act)}L${f(x(last[0]))},${f(y(0))}L${f(x(0))},${f(y(0))}Z"/>`;
    g += `<path class="actual" d="${path(act)}"/>`;
    // projection
    if (s.proj.length > 1) g += `<path class="proj" d="${path(s.proj)}"/>`;
    // today
    const tx = x(last[0]);
    g += `<line class="today-line" x1="${f(tx)}" x2="${f(tx)}" y1="${m.t}" y2="${m.t + ih}"/>`;
    g += `<circle class="dot" cx="${f(tx)}" cy="${f(y(last[1]))}" r="6"/>`;
    const lx = tx > W - 120 ? tx - 10 : tx + 10;
    g += `<text class="now-l" x="${f(lx)}" y="${f(y(last[1]) - 12)}" text-anchor="${tx > W - 120 ? 'end' : 'start'}">Today · ${money0(last[1])}</text>`;

    const summary = `Chart of BRBs left for the year from ${fdate(s.start)} to ${fdate(s.end)}. Today you have ${money0(last[1])} left including upcoming deposits.`;
    $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">${g}</svg>`;
  }

  // ---------- history ----------
  function renderHistory(c) {
    const byDay = {};
    for (const p of state.purchases) (byDay[p.date] = byDay[p.date] || []).push(p);
    const days = Object.keys(byDay).sort().reverse();
    const box = $('#history');
    if (!days.length) { box.innerHTML = '<p class="empty">Your purchases will show up here, grouped by day.</p>'; return; }
    const shown = days.slice(0, historyLimit);
    box.innerHTML = shown.map((d) => {
      const items = byDay[d].sort((a, b) => b.ts - a.ts);
      const total = items.reduce((s, p) => s + p.amount, 0);
      const over = d === today && c.remainingToday !== null && c.remainingToday < 0;
      return `<div class="day"><div class="day-h">${d === today ? 'Today' : fday(d)}<span class="${over ? 'over' : ''}">${money(total)}</span></div>` +
        `<ul class="txns">${items.map(txnRow).join('')}</ul></div>`;
    }).join('') + (days.length > historyLimit ? `<button class="btn btn-quiet more" type="button" id="moreHistory">Show older days</button>` : '');
  }

  // ---------- settings ----------
  function depRow(d) {
    return `<div class="rowi dep" data-id="${esc(d.id || uid())}">
      <label class="on"><input type="checkbox" data-k="on" ${d.on ? 'checked' : ''} aria-label="Count this deposit">On</label>
      <input data-k="label" type="text" value="${esc(d.label)}" aria-label="Deposit name" maxlength="30">
      <span class="money-input"><span aria-hidden="true">$</span><input data-k="amount" type="number" step="0.01" min="0" value="${d.amount}" aria-label="Deposit amount"></span>
      <input data-k="date" type="date" value="${esc(d.date)}" aria-label="Deposit date">
      <button class="rm" type="button" data-rm aria-label="Remove deposit">×</button></div>`;
  }
  function awayRow(a) {
    return `<div class="rowi away">
      <input data-k="label" type="text" value="${esc(a.label)}" aria-label="Name" maxlength="30">
      <input data-k="start" type="date" value="${esc(a.start)}" aria-label="First day away">
      <input data-k="end" type="date" value="${esc(a.end)}" aria-label="Last day away">
      <button class="rm" type="button" data-rm aria-label="Remove">×</button></div>`;
  }
  function presetRow(p) {
    return `<div class="rowi preset">
      <input data-k="label" type="text" value="${esc(p.label)}" aria-label="Button name" maxlength="24">
      <span class="money-input"><span aria-hidden="true">$</span><input data-k="amount" type="number" step="0.01" min="0" value="${p.amount}" aria-label="Price"></span>
      <button class="rm" type="button" data-rm aria-label="Remove">×</button></div>`;
  }

  function openSettings() {
    const sel = $('#sPlan');
    sel.innerHTML = Object.entries(D.plans)
      .map(([k, p]) => `<option value="${k}">${esc(p.label)}${p.brbs ? ` · ${money0(p.brbs)}/semester` : ''}</option>`).join('');
    sel.value = state.plan;
    $('#sEnd').value = state.endDate;
    $('#sDeposits').innerHTML = state.deposits.map(depRow).join('');
    $('#sAway').innerHTML = state.away.map(awayRow).join('');
    $('#sPresets').innerHTML = state.presets.map(presetRow).join('');
    $('#sBreakfast').value = state.prices.breakfast;
    $('#sLunch').value = state.prices.lunch;
    $('#sDinner').value = state.prices.dinner;
    $('#setError').hidden = true;
    disarmReset();
    $('#settingsDlg').showModal();
  }

  function readRows(sel) {
    return $$(sel + ' .rowi').map((row) => {
      const o = {};
      $$('[data-k]', row).forEach((inp) => { o[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value.trim(); });
      if (row.dataset.id) o.id = row.dataset.id;
      return o;
    });
  }

  function saveSettings(e) {
    e.preventDefault();
    const err = (msg) => { const el = $('#setError'); el.textContent = msg; el.hidden = false; };
    const end = $('#sEnd').value;
    if (!end) return err('Pick the date your BRBs expire.');

    const deposits = [];
    for (const d of readRows('#sDeposits')) {
      if (!d.label && !d.amount && !d.date) continue;
      const amount = parseMoney(d.amount);
      if (!(amount >= 0) || !d.date) return err('Each deposit needs an amount and a date.');
      deposits.push({ id: d.id || uid(), label: d.label || 'Deposit', amount, date: d.date, on: !!d.on });
    }
    const away = [];
    for (const a of readRows('#sAway')) {
      if (!a.label && !a.start && !a.end) continue;
      if (!a.start || !a.end) return err('Each break needs a first and last day.');
      if (a.end < a.start) return err(`"${a.label || 'Break'}" ends before it starts.`);
      away.push({ label: a.label || 'Away', start: a.start, end: a.end });
    }
    const presets = [];
    for (const p of readRows('#sPresets')) {
      if (!p.label && !p.amount) continue;
      const amount = parseMoney(p.amount);
      if (!p.label || !(amount > 0)) return err('Each quick-log button needs a name and a price above $0.');
      presets.push({ label: p.label, amount });
    }
    const prices = {
      breakfast: parseMoney($('#sBreakfast').value) || 0,
      lunch: parseMoney($('#sLunch').value) || 0,
      dinner: parseMoney($('#sDinner').value) || 0
    };

    Object.assign(state, { plan: $('#sPlan').value, endDate: end, deposits, away, presets, prices });
    $('#settingsDlg').close();
    commit();
    toast('Settings saved');
  }

  let resetTimer = null;
  function disarmReset() { const b = $('#resetBtn'); b.classList.remove('armed'); b.textContent = 'Erase everything'; clearTimeout(resetTimer); }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `brb-pacer-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function importData(file) {
    const r = new FileReader();
    r.onload = () => {
      let s = null;
      try { s = S.clean(JSON.parse(r.result)); } catch (e) { s = null; }
      if (!s || !s.anchor) { const el = $('#setError'); el.textContent = "That file isn't a BRB Pacer backup."; el.hidden = false; return; }
      state = s;
      lastBig = null;
      $('#settingsDlg').close();
      commit();
      toast('Backup imported');
    };
    r.readAsText(file);
  }

  // ---------- events ----------
  function bind() {
    $('#setupPlan').addEventListener('change', renderSetup);
    $('#setupForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseMoney($('#setupBalance').value);
      const errEl = $('#setupError');
      if (!(amount >= 0)) { errEl.textContent = 'Enter your current balance, for example 182.40.'; errEl.hidden = false; return; }
      errEl.hidden = true;
      const plan = $('#setupPlan').value;
      const brbs = D.plans[plan].brbs;
      const now = Date.now();
      const springPending = today < D.springDepositDate && $('#setupSpring').checked && brbs > 0;
      state.plan = plan;
      state.anchor = { amount, ts: now, date: P.localISO(new Date(now)) };
      state.deposits = [{ id: 'spring', label: 'Spring BRBs', amount: brbs, date: D.springDepositDate, on: springPending }];
      commit();
    });

    $('#openSettings').addEventListener('click', openSettings);
    $('#openBalance').addEventListener('click', () => {
      const c = P.compute(state, today);
      $('#balInput').value = Math.max(0, c.balance).toFixed(2);
      $('#balError').hidden = true;
      $('#balanceDlg').showModal();
      $('#balInput').select();
    });
    $('#balanceForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseMoney($('#balInput').value);
      if (!(amount >= 0)) { const el = $('#balError'); el.textContent = 'Enter a balance of $0 or more.'; el.hidden = false; return; }
      const prev = state.anchor;
      const now = Date.now();
      state.anchor = { amount, ts: now, date: P.localISO(new Date(now)) };
      $('#balanceDlg').close();
      commit();
      toast(`Balance set to ${money(amount)}`, () => { state.anchor = prev; commit(); });
    });

    $$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

    $('#presets').addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      const p = state.presets[+b.dataset.preset];
      if (p) logPurchase(p.amount, p.label);
    });

    $('#logForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseMoney($('#logAmount').value);
      if (!(amount > 0)) { $('#logAmount').focus(); toast('Enter an amount above $0'); return; }
      logPurchase(amount, $('#logLabel').value.trim());
      $('#logAmount').value = '';
      $('#logLabel').value = '';
    });

    document.addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) removePurchase(del.dataset.del);
      if (e.target.id === 'moreHistory') { historyLimit += 14; render(); }
    });

    $('#affordPrice').addEventListener('input', () => renderAfford(P.compute(state, today)));

    // settings
    $('#settingsForm').addEventListener('submit', saveSettings);
    $('#sPlan').addEventListener('change', () => {
      const brbs = D.plans[$('#sPlan').value].brbs;
      const spring = $('#sDeposits .rowi[data-id="spring"] [data-k="amount"]');
      if (spring && brbs) spring.value = brbs;
    });
    $('#addDeposit').addEventListener('click', () => $('#sDeposits').insertAdjacentHTML('beforeend', depRow({ id: uid(), label: 'Added BRBs', amount: 50, date: today, on: true })));
    $('#addAway').addEventListener('click', () => $('#sAway').insertAdjacentHTML('beforeend', awayRow({ label: 'Weekend away', start: '', end: '' })));
    $('#addPreset').addEventListener('click', () => $('#sPresets').insertAdjacentHTML('beforeend', presetRow({ label: '', amount: '' })));
    $('#settingsDlg').addEventListener('click', (e) => { const rm = e.target.closest('[data-rm]'); if (rm) rm.closest('.rowi').remove(); });
    $('#exportBtn').addEventListener('click', exportData);
    $('#importFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) importData(f); e.target.value = ''; });
    $('#resetBtn').addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (!b.classList.contains('armed')) {
        b.classList.add('armed'); b.textContent = 'Tap again to erase';
        resetTimer = setTimeout(disarmReset, 4000);
        return;
      }
      S.erase();
      state = S.blank();
      lastBig = null;
      $('#settingsDlg').close();
      render();
      toast('Everything erased');
    });

    // roll over at midnight, and when the tab comes back
    setInterval(() => { if (P.localISO() !== today) render(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && P.localISO() !== today) render(); });
  }

  bind();
  render();
})();
