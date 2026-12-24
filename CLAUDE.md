# Comedor Finance Dashboard — working notes for Claude

Single-file app: everything lives in `index.html` (inline CSS + HTML + JS). No build step.
Data syncs live across devices via Firebase Realtime Database (`comedor/*`), mirrored to
localStorage. Deployed as a static page (GitHub Pages).

**Cache-busting — bump the version on EVERY deploy.** GitHub Pages puts a ~10-min HTTP cache
on `index.html`, so changes otherwise lag on already-open devices. On each change that ships,
bump `const APP_VERSION` in `index.html` **and** write the identical value into `version.json`.
The app fetches `version.json` with `cache:'no-store'` on load + on every foreground and reloads
itself when the live version differs, so stale pages self-heal in ~1s. Also bump `APP_BUILD` (the number in the "V65 (2.40 MB)" pill beside the name) by 1 on every deploy. Keep the two values
identical — if `version.json` is ahead of the deployed `APP_VERSION`, clients reload-loop (the
per-session guard limits it, but it's still wrong). A network-first service worker (`sw.js`) is
the second layer. Do not remove either.

## Design thumb-rules (apply to every change)

1. **Money inputs — live Indian-lakh grouping.** Any field where a person types an amount
   must show Indian comma grouping *as they type* (e.g. `12,34,567`), so the number being
   entered is instantly readable. Use `type="text" inputmode="decimal"` with
   `oninput="onMoneyInput(this)"`, read the value with `money(id)` (strips commas), and set
   values with `setMoney(id, val)`. Never use a bare `type="number"` for rupee amounts.

2. **Add / Save feedback lives in the button.** When the user hits an add/save action, the
   button itself shows an interim state (`Saving…` / `Adding…`), then a confirmation
   (`Saved ✓` / `Added ✓`) for ~2 seconds, then returns to its label. Use `btnFlash(id, interim,
   done, restLabel)`. Do **not** show a separate success/confirmation box above or below the
   form — the button is the acknowledgement. (Validation errors may still use inline error text.)

3. **Mobile-first.** This is used mainly on phones (iPhone/Android) and iPads. Every screen
   must fit the viewport with no horizontal overflow; prefer card layouts over wide tables on
   small screens; keep tap targets large.

4. **Green · gold, Grotesque type.** Dark theme is "Jardín Verde — Deep Forest": a deep-forest
   green-black ground (`--bg:#0C1410`) with near-white green-tinted text, soft mint positives
   (`--green:#6FCF97`) and the gold Wolfpack emblem/accent (`--accent2:#C9A040`); light theme is
   the green "Jardín" palette (deep green `#1A5C38` + gold). Dark = light Jardín inverted.
   Fonts: Inter for labels/body & uppercase letter-spaced section titles; **all
   displayed numbers are Poppins SemiBold with tabular lining figures** (via the
   `--num-font` var applied to every numeric class — see the numerals block at the
   end of the CSS). Keep new number displays on that var so digits stay consistent.
   Positive/negative figures stay green/red.

5. **Capital ≠ expense.** Capital infusions (`capital: true`) never count as expenses and never
   touch the P&L — they only move the bank balance up. Expenses move it down.

6. **Bank balance is derived.** Displayed balance = the last statement balance
   (`comedor/meta/bankBalance`, with `asOfISO`) + capital − expenses dated *after* that date.
   Historical entries on/before the statement date are already baked into the base and must not
   be re-applied.

7. **Audit trail.** Every entry is stamped with `addedBy` (and `editedBy` on edit). Preserve the
   original author when editing.

8. **Income = Pet Pooja.** Sales/income come from uploaded Pet Pooja item-wise reports
   (`comedor/income` records with a period + gross + category breakdown), NOT the daily cash
   register (which is for cash reconciliation and undercounts delivery). Overlapping report
   periods are deduped by day — the **most granular (shortest-span) report owns overlap days**,
   earliest as tiebreak — so a per-day report always beats a coarse month/quarter estimate that
   overlaps it, and re-uploads never double-count. P&L income for a dashboard period = each
   report's gross spread evenly across its days, summed over the period. (Pet Pooja's item-wise
   "Gross Sales" already includes 5% GST and matches its "Total Sales" headline.)
   **GST is inside that figure.** Income/Sales shows the total as Pet Pooja reports it (incl. 5% GST) with the GST
   called out beside it (`gstOf()` = gross × 5/105). Only PROFIT takes the hit: net = sales − GST − expenses (also in
   the monthly chart and comparisons). GST payments to the government stay out of expenses, and the computed GST
   payment is 5/105 of last month's sales.

9. **Buttons follow the brand.** Primary actions use the gold gradient
   (`linear-gradient(135deg,#F0D488 0%,#C9A040 52%,#A9812C 100%)`, border `#C9A040`, text `#201700`,
   soft gold shadow). Secondary actions use a grey gradient (dark: `#46514B → #343E39 → #2A332F`,
   light: `#F4F6F4 → #DCE2DD → #C9D1CB`). No flat or outlined one-off button styles in new work.

## Profit vs money (Dashboard, under Net profit)

`bridgeHtml()` checks that profit turns into visible money, from recorded actuals only (no forecasts):
money we should have = money on the day before the check starts (`bridgeStartFor()`: 1 April of that year, or `BRIDGE_FIRST` in FY 2026–27; last year's final gap stays visible as its own line) + net profit + (GST in sales − GST payments) + partner
capital/direct spend − partner withdrawals; money we do have = bank + cash + card/UPI on its way. Any difference is
shown exactly (no tolerance) with a day-by-day trail. When there is a difference, `bridgeWhy()` splits it into causes
(sales missing from the register, card/UPI deposits vs register, unmatched bank items, left over) and recommends fixes.
No month close, sign-off or CA pack for now. In the bank check, a UPI credit that says returned/refund and matches a
recent payment to the same payee nets that payment (vendor refund); it is never counted as card/UPI sales.

## Daily bank check (Bank tab)

Partners upload the IDFC statement (PDF/Excel/CSV, any date range) in the Bank tab. Transactions are
stored by month in `comedor/bankstmt/<YYYY_MM>` (union by date+debit+credit+balance, so overlapping or
repeated uploads never double-count) with upload coverage in `comedor/bankcov` and partner "Reviewed"
acknowledgements in `comedor/bankchk`. `bcCompute()` matches bank debits/credits to app entries
(1:1 by amount ±4 days, then one app entry = several transfers) and lists what doesn't line up.
- When a statement is loaded, the dashboard's **bank balance is the statement's closing balance** plus app
  entries dated after the statement's last day. Card/UPI sales (register UPI+Card) settle to the bank the
  next day (Sunday and the 2nd/4th Saturday — bank holidays — roll to Monday); sales not yet received show as **"Yet to be credited"**, not in the balance.
- Without a statement the old base-balance logic (`comedor/meta/bankBalance`) is used.

## Financial years (1 April – 31 March)

Nothing is "closed" or rolled over: every year is worked out from the records, so a year's closing figures are always the
next year's opening figures, and all years stay one tap away.
- Always use `fyOf(iso)`, `fyRange(y)`, `fyName(y)`, `fyNow()`, `fyFirst()`; never work out a financial year by hand or write one into code.
- `yearFigures(y)` / `yearSummaryHtml(y)` = opening and closing money, GST due, partner capital, profit shares; `yearTodo(y)` = what is
  still missing for a finished year; a dashboard line points to it all April. The audit Excel for one year uses the same figures.
- Partner capital carries forward unchanged. Profit shares are shown beside it, never added to it.
- Profit split: `comedor/meta/profitSplit` holds the shares since opening; `byFY.FY2027` replaces them from 1 April 2027 on (`splitFor(y)`).
- Changing a finished year is allowed, but asks first and always reaches the partners' review list: every new way of saving or
  deleting dated records must call `okOldYear()` / `oldYearNote()` and tag its flag with `oldYearTag()`. (Uploading March's bank, Pine Labs or
  missing sales reports in April is normal work: no question.)
- Read big lists through `lsGet` / `loadIncome()` etc. (remembered until they change); don't parse localStorage inside loops.

## Release hygiene (every change, from now on)

Goal: lean code, nothing redundant, the app never crashes or loads what it doesn't need.

**Before writing code**
1. Reuse first: search `index.html` for an existing helper, query or style before adding one. One rule lives in one place; merge any second copy found.
2. Smallest change that solves the stated problem. No extras, no "might need later", no unrelated refactoring.
3. If a change could slow the app (bigger data load, extra query, extra file on page load, new library), say so and give the cost before building.

**One release = one reversible change**
4. One numbered change, one line in `VERSIONS.md`, undoable on its own (one commit).
5. Nothing half-wired: no added-but-uncalled code, no flags left off, no commented-out blocks, no console/debug output.

**Before it goes out**
6. Dead-code scan: for every name added or touched (functions, variables, CSS classes, Firebase paths, localStorage keys) search the file and confirm it is used; delete what isn't, or comment why it stays.
7. Run the full test suite. It is `node tests/fy.test.js` (made-up books, no network). When a change touches figures, add a test there first.
8. Check output against the source of truth (the original export or report): totals, counts and sample rows must match; keep that export as the test fixture.
9. Load check: headless Playwright, zero page errors and zero failed requests (offline stubs excluded) for every changed module.
10. Look at it on screen: open each changed page in the running app and read the real rows and totals.
11. Bump `APP_VERSION` + `version.json` + `APP_BUILD`; load only the data and scripts a page needs; no repeated fetches.
12. Own wording in code, comments and screen text.

**Every 10th release is a cleanup release**: no features; remove parked/unused code, merge duplicates, re-run the dead-code scan and tests, log it in `VERSIONS.md`. (Splitting `index.html` into modules is a structural decision — propose it first, since the app is deliberately single-file with no build step.)

**Final report each release**: what changed (one line), tests passed/total, what the dead-code scan removed, what was checked on screen and what it showed, and anything NOT verified.
