// Financial-year tests. Run: node tests/fy.test.js   (needs Playwright; no network, Firebase is never reached)
// The books are made up: every day sells ₹10,500 (₹500 of it GST), the drawer spends ₹500, the bank pays ₹2,000,
// Pine Labs keeps ₹30 from 1 November 2026, and GST is paid on the 20th. So every figure below can be worked out by hand.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const PAGE = fs.readFileSync(path.join(__dirname, '..', 'index.html'));
const add = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
const OPEN = '2026-03-05', FEE_FROM = '2026-11-01';
function settle(iso) { let d = add(iso, 1); for (;;) { const w = new Date(d + 'T00:00:00Z').getUTCDay(), nth = Math.ceil(+d.slice(8) / 7); if (w === 0 || (w === 6 && (nth === 2 || nth === 4))) d = add(d, 1); else return d; } }
function books(until) {
  const inc = [], ent = [], bank = [], pl = [], tx = []; let cash = 1000, bal = 100000;
  const due = {};
  for (let d = OPEN; d <= until; d = add(d, 1)) {
    inc.push({ id: 'pp_' + d, from: d, to: d, gross: 10500, categories: { Food: 10500 }, itemList: [{ n: 'Taco', c: 'Food', g: 10500, q: 10 }], payMix: { cash: 2500, upi: 5000, card: 3000, online: 0, other: 0 } });
    const exp = [{ category: 'GROCERY', desc: 'VEG', amount: 500 }, { category: 'CASH DEPOSIT', desc: 'BANK', amount: 2000 }];
    ent.push({ date: d, opening: cash, cash: 2500, upi: 5000, card: 3000, totalSales: 10500, expenses: exp, totalExpenses: 2500, closing: cash, addedBy: 'STAFF' });
    const fee = d >= FEE_FROM ? 30 : 0; if (fee) pl.push({ d, s: 8000, c: 3000, u: 5000, f: fee, g: 5, p: 7970, n: 9 });
    const s = settle(d); due[s] = (due[s] || 0) + 8000 - fee;
    const row = (dr, cr, n) => { bal += cr - dr; tx.push({ d, dr, cr, bal, n }); };
    if (due[d]) row(0, due[d], 'NEFT/X/PINE LABS PVT LTD');
    row(0, 2000, 'CASH DEPOSIT BRANCH');
    row(2000, 0, 'IMPS-OPM/1/VENDOR/X'); bank.push({ id: 'v' + d, date: d, amount: 2000, category: 'VEGETABLES', desc: 'VENDOR', addedBy: 'EDWIN' });
    if (d.slice(8) === '20') { const m = add(d.slice(0, 8) + '01', -1).slice(0, 7), n = Math.max(0, inc.filter(r => r.from.slice(0, 7) === m).length) * 500; if (n) { row(n, 0, 'IMPS-OPM/2/GSTCA/X'); bank.push({ id: 'g' + d, date: d, amount: n, category: 'GST', desc: 'GST', addedBy: 'EDWIN' }); } }
    if (d === '2026-12-10') { row(0, 50000, 'NEFT/Y/PARTNER'); bank.push({ id: 'cap1', date: d, amount: 50000, capital: true, partner: 'EDWIN', desc: 'CAPITAL INFUSION', addedBy: 'EDWIN' }); }
    if (d === '2027-04-05') { row(20000, 0, 'IMPS-OPM/3/PRATHVI/X'); bank.push({ id: 'p1', date: d, amount: 20000, payout: true, source: 'idfc', partner: 'PRATHVI', desc: 'SELF', addedBy: 'PRATHVI' }); }
  }
  const J = JSON.stringify;
  return { comedor_income: J(inc), comedor_entries: J(ent), comedor_bank: J(bank), comedor_plfee: J(pl), comedor_bankstmt: J(tx), comedor_bankcov: J([{ f: OPEN, t: until }]),
    comedor_ledger: J([['2026-03-01', 200000, 'E', 'C', 'Kitchen', 'L0'], ['2026-03-01', 300000, 'P', 'C', 'Kitchen', 'L1']]), comedor_profitsplit: J({ EDWIN: 40, PRATHVI: 60 }),
    comedor_users: J([{ id: 'u1', name: 'EDWIN', pin: '0001', role: 'partner', active: true }, { id: 'u2', name: 'PRATHVI', pin: '0002', role: 'partner', active: true }, { id: 'u3', name: 'STAFF', pin: '0003', role: 'manager', active: true }]) };
}
let browser, pass = 0, fail = 0;
const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log('✗ ' + name + '\n    got  ' + JSON.stringify(got) + '\n    want ' + JSON.stringify(want)); };
async function at(now, until, fn, user = 'EDWIN') {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Kolkata', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', r => r.request().url() === 'http://app.test/' ? r.fulfill({ contentType: 'text/html', body: PAGE }) : r.abort());
  await ctx.addInitScript(o => { if (!localStorage.length) for (const k in o) localStorage.setItem(k, o[k]); }, books(until));
  const page = await ctx.newPage(), errs = [], asked = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'warning' || (m.type() === 'error' && !/ERR_FAILED/.test(m.text()))) errs.push(m.text()); });
  page.on('dialog', d => { asked.push(d.message()); page._yes === false ? d.dismiss() : d.accept(); });
  await page.clock.install({ time: new Date(now) });
  await page.goto('http://app.test/');
  await page.evaluate(n => grantAccess(getUsers().find(u => u.name === n)), user);
  await fn(page, asked);
  is('no page errors at ' + now, errs, []);
  await ctx.close();
}
const show = (page, v) => page.evaluate(v => { if (/^(FY)?\d/.test(v)) { pickPeriod(v); renderDashboard(); } else setDashFilter(v); return { ...computeDashRange(), label: document.getElementById('dash-period').textContent, chart: document.querySelector('.msc-fy').textContent.replace(/[‹›]/g, ''), vs: (document.querySelector('.pnl-hero .cmp-vs') || {}).textContent || '' }; }, v);
const rupees = s => Number(String(s).replace(/[^0-9.−-]/g, '').replace('−', '-'));

const tests = {
  async periods() {
    await at('2027-03-31T23:00:00+05:30', '2027-03-30', async p => {
      is('31 March is still the old year', (await show(p, 'ytd')).label, '1 Apr 2026 – 31 Mar 2027  ·  FY 2026–27 (Apr–Mar)');
      is('newest year in the list', await p.evaluate(() => (openPeriodPicker(), document.querySelector('.pp-years .pp-b').textContent)), 'FY 2026–27');
      await p.clock.setSystemTime(new Date('2027-04-01T00:05:00+05:30'));
      await p.evaluate(() => checkDayRollover());
      is('left open over midnight: new year appears', await p.evaluate(() => [(openPeriodPicker(), document.querySelector('.pp-years .pp-b').textContent), document.querySelector('.msc-fy').textContent.replace(/[‹›]/g, '')]), ['FY 2027–28', 'FY 2027–28']);
    });
    await at('2027-04-10T12:00:00+05:30', '2027-04-09', async p => {
      const full = await show(p, 'FY2026');
      is('full last year', [full.from, full.to, full.chart], ['2026-04-01', '2027-03-31', 'FY 2026–27']);
      is('last year’s sales', await p.evaluate(() => Math.round(incomeInRange('2026-04-01', '2027-03-31'))), 365 * 10500);
      is('no comparison when the year before is incomplete', full.vs, '');
      is('a past month keeps its own year', (await show(p, '2026-03')).label, '1 Mar 2026 – 31 Mar 2026  ·  FY 2025–26 (Apr–Mar)');
      is('this year so far', (await show(p, 'FY2027')).from, '2027-04-01');
      is('… compared with the same dates last year', (await show(p, 'ytd')).vs, 'vs same dates last year');
      is('quarter', [(await show(p, 'quarter')).from, (await show(p, 'quarter')).to], ['2027-04-01', '2027-06-30']);
      const life = await show(p, 'lifetime');
      is('lifetime chart shows this year', life.chart, 'FY 2027–28');
      is('week across two years names one range', await p.evaluate(() => { currentDashFilter = 'custom'; dashCustomFrom = '2027-03-29'; dashCustomTo = '2027-04-04'; return periodLabel(); }), '29 Mar 2027 – 4 Apr 2027  ·  FY 2026–27 to FY 2027–28 (Apr–Mar)');
      await show(p, 'today');
      is('chart arrow back', await p.evaluate(() => { document.querySelector('.msc-step').click(); return document.querySelector('.msc-fy').textContent.replace(/[‹›]/g, ''); }), 'FY 2026–27');
      is('a tapped bar opens that month', await p.evaluate(() => { document.querySelector('.msc-up .msc-col').click(); return [dashMonthISO, document.getElementById('dash-month').textContent]; }), ['2026-04', 'Apr ’26']);
      is('Menu shows the same period', await p.evaluate(() => { pickPeriod('FY2026'); showPanelDirect('menu'); renderMenu(); return [document.getElementById('menu-month').textContent, document.getElementById('menu-period').textContent.slice(-20)]; }), ['FY 26–27', 'FY 2026–27 (Apr–Mar)']);
      is('… and so does the Dashboard bar', await p.evaluate(() => { setMenuFilter('ytd'); renderDashboard(); return document.querySelector('#dash-filters .active').dataset.f; }), 'ytd');
    });
    await at('2026-12-25T12:00:00+05:30', '2026-12-24', async p => {
      await p.click('#dash-month');
      is('picker: this year', await p.evaluate(() => [document.querySelector('.pp-all').textContent, [...document.querySelectorAll('.pp-q .pp-b:disabled')].map(b => b.textContent)]), ['Year so far1 Apr 2026 – 25 Dec 2026', ['Jan2027', 'Feb2027', 'Mar2027']]);
      await p.click('.pp-q .pp-b:has-text("Oct")');
      is('… a month', await p.evaluate(() => [document.getElementById('dash-month').textContent, computeDashRange().from, document.getElementById('drill-modal').style.display]), ['Oct ’26', '2026-10-01', 'none']);
      await p.click('#dash-month'); is('… shows what is picked', await p.locator('.pp-b.on').allTextContents(), ['Oct2026']);
      await p.click('.pp-years .pp-b:nth-child(2)');
      is('… months before opening are off', await p.locator('.pp-q .pp-b:enabled').allTextContents(), ['Mar2026']);
      await p.click('.pp-all');
      is('… a whole year', await p.evaluate(() => [document.getElementById('dash-month').textContent, computeDashRange().to]), ['FY 25–26', '2026-03-31']);
      await p.evaluate(() => setDashFilter('today')); is('… back to Today', await p.textContent('#dash-month'), 'Month');
      await p.evaluate(() => showPanelDirect('menu')); await p.click('#menu-month'); await p.click('.pp-q .pp-b:has-text("Nov")');
      is('… on the Menu tab', await p.textContent('#menu-month'), 'Nov ’26');
    });
    await at('2028-04-02T12:00:00+05:30', '2028-04-01', async p => {
      is('February of a leap year against 28 days', await p.evaluate(() => { pickPeriod('2028-02'); const c = dashCompareRange(computeDashRange()); return [c.from, c.to, c.label]; }), ['2027-02-01', '2027-02-28', 'Feb 2027']);
      is('full year against the year before', (await show(p, 'FY2027')).vs, 'vs FY 2026–27');
      is('three years listed', await p.evaluate(() => (openPeriodPicker(), [...document.querySelectorAll('.pp-years .pp-b')].map(o => o.textContent))), ['FY 2028–29', 'FY 2027–28', 'FY 2026–27', 'FY 2025–26']);
    });
  },
  async profitCheck() {
    const gap = p => p.evaluate(() => ({ s: document.querySelector('.bridge-s').textContent, d: document.querySelector('.bridge-d').textContent, before: [...document.querySelectorAll('.bridge-l')].filter(l => /Left over from/.test(l.textContent)).map(l => l.querySelector('b').textContent) }));
    await at('2027-04-01T09:00:00+05:30', '2027-03-31', async p => {
      await show(p, 'month'); const g = await gap(p);
      is('1 April: still counting the old year to 31 March', [g.s, g.d], ['since 1 Nov 2026 · counted to 31 Mar (today not closed yet)', '₹0 · matches']);
    });
    await at('2027-04-10T12:00:00+05:30', '2027-04-09', async p => {
      await show(p, 'month'); let g = await gap(p);
      is('new year starts afresh and matches', [g.s, g.d, g.before], ['since 1 Apr 2027 · counted to 9 Apr (today not closed yet)', '₹0 · matches', []]);
      // an unrecorded ₹700 leaves the bank in each year
      g = await p.evaluate(() => { const miss = (d, a) => { let l = JSON.parse(lsGet('comedor_bank')); l.find(b => b.id === 'v' + d).amount -= a; lsSet('comedor_bank', JSON.stringify(l)); }; miss('2027-02-10', 700); miss('2027-04-06', 300); renderDashboard(); return [bridgeAt('2027-04-09').diff, bridgeAt('2027-03-31').diff]; });
      is('gaps stay in their own year', g, [-300, -700]);
      is('last year’s gap is still on the card', (await gap(p)).before, ['−₹700']);
      is('Pine Labs rows', await p.evaluate(() => [...document.querySelectorAll('.pls-r .m')].map(x => x.textContent)), ['FY 2026–27', 'Apr']);
      is('causes add up on both sides of 31 March', await p.evaluate(() => { const c = bridgeAt('2027-04-09'), w = bridgeWhy(c); return [Math.round(w.B), Math.round(w.A + w.B + w.C + w.D) === c.diff]; }), [0, true]);
    });
  },
  async yearSummary() {
    await at('2027-04-10T12:00:00+05:30', '2027-04-09', async p => {
      const f = await p.evaluate(() => { const a = yearFigures(2026), b = yearFigures(2027); return { a: a.a, b: a.b, next: b.a, net: a.pnl.net, partners: a.partners, shares: a.shares, est: a.estimated, now: b.partners }; });
      is('year’s profit', Math.round(f.net), 365 * 7500 - 151 * 30);
      is('closing = next year’s opening', f.b, f.next);
      is('cash in the drawer', [f.a.cash, f.b.cash], [1000, 1000]);
      is('GST still to pay = March’s', [Math.round(f.a.gst), Math.round(f.b.gst)], [27 * 500, 31 * 500]);
      is('money grew by profit + capital + GST held', Math.round(f.b.total - f.a.total), 365 * 7500 - 151 * 30 + 50000 + 4 * 500);
      is('partner capital over the year', f.partners, [{ name: 'EDWIN', start: 200000, put: 50000, took: 0, end: 250000 }, { name: 'PRATHVI', start: 300000, put: 0, took: 0, end: 300000 }]);
      is('a withdrawal in April belongs to the new year', f.now[1], { name: 'PRATHVI', start: 300000, put: 0, took: 20000, end: 280000 });
      is('profit shares', f.shares.map(s => [s.name, s.pct, s.amt]), [['EDWIN', 40, 1093188], ['PRATHVI', 60, 1639782]]);
      is('statement covers the year', f.est, false);
      is('only March GST is left to do', (await p.evaluate(() => yearTodo(2026))).map(x => x.t), ['March GST, ₹15,500, is not entered as paid (due 20 April)']);
      is('April reminder', await p.evaluate(() => document.getElementById('fy-banner').textContent), 'ⓘFY 2026–27 has ended · 1 to finish ▸');
      is('reminder opens the year', await p.evaluate(() => { document.querySelector('#fy-banner .ds-row').click(); return document.querySelector('.ys .bridge-k').textContent; }), 'Year summary · FY 2026–27');
      is('no summary on a single month', (await show(p, '2027-02'), await p.locator('.ys').count()), 0);
      await p.evaluate(() => { const l = loadEntries().filter(e => e.date !== '2026-08-15'); lsSet('comedor_entries', JSON.stringify(l)); });
      is('a missing day is listed', (await p.evaluate(() => yearTodo(2026))).map(x => x.t)[0], '1 day is not complete in the cash register (first: 15 Aug 2026)');
    });
    await at('2027-05-02T12:00:00+05:30', '2027-05-01', async p => {
      is('GST paid in April: nothing left', await p.evaluate(() => [yearTodo(2026).length, document.getElementById('fy-banner').innerHTML]), [0, '']);
    });
    await at('2026-12-24T12:00:00+05:30', '2026-12-23', async p => {
      is('year in progress has no to-do list', await p.evaluate(() => { setDashFilter('ytd'); return [yearTodo(2026).length, document.querySelector('.ys .bridge-s').textContent, document.getElementById('fy-banner').innerHTML]; }), [0, 'So far, to 24 Dec 2026', '']);
      is('opening year starts from nothing', await p.evaluate(() => { const f = yearFigures(2025); return [f.a, f.partners.map(x => [x.start, x.put, x.end])]; }), [null, [[0, 200000, 200000], [0, 300000, 300000]]]);
    });
  },
  async profitShares() {
    await at('2027-04-10T12:00:00+05:30', '2027-04-09', async p => {
      const set = (y, a, b) => p.evaluate(([y, a, b]) => { renderProfitSplitSettings(); const s = document.getElementById('split-fy'); s.value = y; s.onchange(); const i = document.querySelectorAll('#split-fields input'); i[0].value = a; i[1].value = b; saveProfitSplit(); return document.getElementById('split-err').textContent; }, [String(y), a, b]);
      const rows = (f, t) => p.evaluate(([f, t]) => profitSplitRows(pnlTotalsFor(f, t).net, { from: f, to: t }).map(r => [r.pct, r.amt]), [f, t]);
      const before = await rows('2026-04-01', '2027-03-31');
      is('must total 100', await set(2027, 50, 40), 'Shares add up to 90% — they must total 100%.');
      is('new shares from 1 April 2027', await set(2027, 50, 50), '');
      is('last year is untouched', await rows('2026-04-01', '2027-03-31'), before);
      const n = await rows('2027-04-01', '2027-04-09');
      is('this year uses the new shares', n, [[50, 33615], [50, 33615]]);
      is('a range across both adds each year’s part', await rows('2026-04-01', '2027-04-09'), [[null, before[0][1] + n[0][1]], [null, before[1][1] + n[1][1]]]);
      is('stored beside the old shares', await p.evaluate(() => loadProfitSplit()), { EDWIN: 40, PRATHVI: 60, byFY: { FY2027: { EDWIN: 50, PRATHVI: 50 } } });
    });
  },
  async finishedYear() {
    const flags = p => p.evaluate(() => chgLoad().map(c => [c.kind, c.action, c.title.replace(/.*( · FY)/, '$1')]));
    const tag = ' · FY 2026–27 (finished year)';
    const addBank = (p, d) => p.evaluate(d => { document.getElementById('be-date').value = d; setMoney('be-amount', 700); const c = document.getElementById('be-category'); if (![...c.options].some(o => o.value === 'VEGETABLES')) c.add(new Option('VEGETABLES')); c.value = 'VEGETABLES'; document.getElementById('be-desc').value = 'LATE BILL'; submitBankExpense(); return loadBankEntries().filter(b => b.desc === 'LATE BILL').length; }, d);
    await at('2027-04-10T12:00:00+05:30', '2027-04-09', async (p, asked) => {
      is('this year’s entry: no question', [await addBank(p, '2027-04-09'), asked.length, await flags(p)], [1, 0, []]);
      p._yes = false;
      is('old year, answered no: nothing saved', [await addBank(p, '2027-03-30'), asked.length, await flags(p)], [1, 1, []]);
      is('the question names the year', /^FY 2026–27 has ended\./.test(asked[0]), true);
      p._yes = true;
      is('answered yes: saved and flagged', [await addBank(p, '2027-03-30'), asked.length, await flags(p)], [2, 2, [['bank', 'add', tag]]]);
      await p.evaluate(() => deleteBankExpense(loadBankEntries().find(b => b.desc === 'LATE BILL' && b.date === '2027-03-30').id));
      is('delete: one question with the year in it', [asked.length, /FY 2026–27 has ended/.test(asked[2]), (await flags(p)).pop()], [3, true, ['bank', 'delete', tag]]);
      await p.evaluate(() => { openBankEditModal(loadBankEntries().find(b => b.date === '2027-04-08' && b.id[0] === 'v')); document.getElementById('bke-date').value = '2027-03-28'; saveBankEditModal(); });
      is('moving an entry back into the old year', [asked.length, (await flags(p)).pop()], [4, ['bank', 'edit', tag]]);
      await p.evaluate(() => { openCashDay('2027-03-10', true); setMoney('f-opening', 1000); setMoney('f-cash', 2600); setMoney('f-upi', 5000); setMoney('f-card', 3000); saveSales(); saveSales(); });
      is('cash day: asked once for all its steps', [asked.length, (await flags(p)).pop(), await p.evaluate(() => loadEntries().find(e => e.date === '2027-03-10').cash)], [5, ['cash', 'edit', tag], 2600]);
      await p.evaluate(() => { _editingLedgerId = 'L0'; document.getElementById('led-date').value = '2026-03-01'; setMoney('led-amount', 210000); const s = document.getElementById('led-cat'); s.tagName === 'SELECT' && s.add(new Option('Kitchen')); s.value = 'Kitchen'; document.getElementById('led-by').value = 'E'; document.getElementById('led-bucket').value = 'C'; saveLedgerRow(); });
      is('capital ledger', [asked.length, (await flags(p)).pop(), await p.evaluate(() => loadLedger()[0][1])], [6, ['partner', 'edit', ' · FY 2025–26 (finished year)'], 210000]);
      await p.evaluate(() => { renderProfitSplitSettings(); const s = document.getElementById('split-fy'); s.value = '2026'; s.onchange(); const i = document.querySelectorAll('#split-fields input'); i[0].value = 45; i[1].value = 55; saveProfitSplit(); });
      is('old profit split', [asked.length, (await flags(p)).pop()], [7, ['split', 'edit', tag]]);
      await p.evaluate(() => { _ppPending = Object.assign({}, loadIncome().find(r => r.from === '2027-03-15'), { gross: 9000 }); confirmPetpooja(); _ppPending = { id: 'new', from: '2027-03-31', to: '2027-03-31', gross: 5, categories: {} }; confirmPetpooja(); });
      is('replaced sales report asks, a new one does not', [asked.length, (await flags(p)).pop()], [8, ['income', 'edit', tag]]);
      await p.evaluate(() => bcDeleteUpload('2026-03-05', '2027-04-09'));
      is('statement removed', [asked.length, /FY 2025–26 has ended/.test(asked[8]), (await flags(p)).pop()], [9, true, ['bank', 'delete', ' · FY 2025–26 (finished year)']]);
      const n = (await flags(p)).length;
      is('the other partner gets them all, the author none', await p.evaluate(() => { const c = () => chgOpen().filter(x => x.kind !== 'pp').length, a = c(); currentUser = getUsers().find(u => u.name === 'PRATHVI'); return [a, c()]; }), [0, n]);
    });
    await at('2027-04-01T11:00:00+05:30', '2027-03-31', async (p, asked) => {
      await p.evaluate(() => { openCashDay('2027-03-31', true); setMoney('f-opening', 1000); setMoney('f-cash', 2500); setMoney('f-upi', 5000); setMoney('f-card', 3000); saveSales(); });
      is('31 March can be finished on 1 April without a question', [asked.length, (await flags(p)).filter(f => /finished/.test(f[2]))], [0, []]);
    });
  },
  async reviewWords() {
    await at('2026-12-25T12:00:00+05:30', '2026-12-24', async p => {
      const seen = () => p.evaluate(() => { currentUser = getUsers().find(u => u.name === 'PRATHVI'); showChanges(); currentUser = getUsers().find(u => u.name === 'EDWIN'); return [...document.querySelectorAll('.chg-it')].filter(x => !/Pet Pooja/.test(x.textContent)).map(x => [x.querySelector('.chg-top').textContent, x.querySelector('.chg-by').textContent.replace(/ on .*/, ''), ...[...x.querySelectorAll('.chg-ln')].map(l => l.textContent)]); });
      const want = ['VEGETABLES · ₹2,000 · 14 Dec 2026', 'Changed by EDWIN', 'Was: paid from the bank', 'Now: paid by Edwin personally (adds to Edwin’s capital)'];
      await p.evaluate(() => { const b = loadBankEntries().find(x => x.id === 'v2026-12-14'); saveBankExpense(Object.assign({}, b, { direct: true, capital: false, payout: false, partner: 'EDWIN' })); });
      is('who paid: was and now', await seen(), [want]);
      await p.evaluate(() => { localStorage.setItem(CHG_KEY, '[]'); chgPush('partner', 'edit', 'v2026-12-14', 'Partner paid a vendor directly · Edwin', ['Partner — → EDWIN', 'Type Partner money out · — → Partner paid a vendor directly · Edwin']); });
      is('an older flag reads the same', await seen(), [want]);
      await p.evaluate(() => { localStorage.setItem(CHG_KEY, '[]'); const b = loadBankEntries().find(x => x.id === 'cap1'); saveBankExpense(Object.assign({}, b, { amount: 60000, payout: true, capital: false })); });
      is('capital turned into a withdrawal', await seen(), [['CAPITAL INFUSION · ₹60,000 · 10 Dec 2026', 'Changed by EDWIN', 'Amount ₹50,000 → ₹60,000', 'Was: money put in by Edwin (adds to Edwin’s capital)', 'Now: money taken out by Edwin (reduces Edwin’s capital)']]);
    });
  },
};
(async () => {
  browser = await chromium.launch();
  const only = process.argv[2];
  await Promise.all(Object.keys(tests).filter(k => !only || k === only).map(k => tests[k]()));
  await browser.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
