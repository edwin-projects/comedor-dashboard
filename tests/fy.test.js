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
      is('newest year in the list', await p.evaluate(() => document.querySelector('#dash-month optgroup').label), 'FY 2026–27');
      await p.clock.setSystemTime(new Date('2027-04-01T00:05:00+05:30'));
      await p.evaluate(() => checkDayRollover());
      is('left open over midnight: new year appears', await p.evaluate(() => [document.querySelector('#dash-month optgroup').label, document.querySelector('.msc-fy').textContent.replace(/[‹›]/g, '')]), ['FY 2027–28', 'FY 2027–28']);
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
      is('a tapped bar opens that month', await p.evaluate(() => { document.querySelector('.msc-up .msc-col').click(); return [dashMonthISO, document.getElementById('dash-month').value]; }), ['2026-04', '2026-04']);
      is('Menu shows the same period', await p.evaluate(() => { pickPeriod('FY2026'); showPanelDirect('menu'); renderMenu(); return [document.getElementById('menu-month').value, document.getElementById('menu-period').textContent.slice(-20)]; }), ['FY2026', 'FY 2026–27 (Apr–Mar)']);
      is('… and so does the Dashboard bar', await p.evaluate(() => { setMenuFilter('ytd'); renderDashboard(); return document.querySelector('#dash-filters .active').dataset.f; }), 'ytd');
    });
    await at('2028-04-02T12:00:00+05:30', '2028-04-01', async p => {
      is('February of a leap year against 28 days', await p.evaluate(() => { pickPeriod('2028-02'); const c = dashCompareRange(computeDashRange()); return [c.from, c.to, c.label]; }), ['2027-02-01', '2027-02-28', 'Feb 2027']);
      is('full year against the year before', (await show(p, 'FY2027')).vs, 'vs FY 2026–27');
      is('three years listed', await p.evaluate(() => [...document.querySelectorAll('#dash-month optgroup')].map(o => o.label)), ['FY 2028–29', 'FY 2027–28', 'FY 2026–27', 'FY 2025–26']);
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
};
(async () => {
  browser = await chromium.launch();
  const only = process.argv[2];
  await Promise.all(Object.keys(tests).filter(k => !only || k === only).map(k => tests[k]()));
  await browser.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
