# Version log

One line per release. Every 10th release is a cleanup release (no new features).

| Build | Version | Change |
|---|---|---|
| 68 | 2026-12-02-1 | Profit split by partner: shares in Settings, split shown under Net profit |
| 69 | 2026-12-02-2 | Compact Net profit card; colour-coded partner shares |
| 70 | 2026-12-02-3 | Partner shares shown as one centred box with a divider |
| 71 | 2026-12-02-4 | Cleanup: removed unused functions, constants, CSS rules and a dead localStorage write (no feature change) |
| 72 | 2026-12-02-5 | Cash tab: the day open in the form is highlighted in gold in the 14-day tracker |
| 73 | 2026-12-03-1 | Pine Labs charges: upload the monthly report in the Bank tab; the charges are recorded as an expense (profit only, never the bank balance) |
| 74 | 2026-12-03-2 | Profit vs money and the Pine Labs shortfall card now net off the charges already recorded |
| 75 | 2026-12-03-3 | Card/UPI settlement: 2nd and 4th Saturdays roll to Monday, like Sundays (bank holidays) |
| 76 | 2026-12-03-4 | Pine Labs upload: pick several reports at once, rate per payment type in the summary, every month listed under a collapsible heading |
| 77 | 2026-12-03-5 | Expenses by category: Pine Labs charges shown as their own group, with the daily charges behind it |
| 78 | 2026-12-03-6 | Pine Labs charges: split by payment type (charge, GST, total, each as % of sales) in the expense drill-down; upload summary only when something new is saved |
| 79 | 2026-12-03-7 | Pine Labs split by payment type tidied into one compact table (sales, charge, GST, % taken, total row) |
| 80 | 2026-12-03-8 | Pine Labs detail: plain prompt instead of 'Not split yet' row when types aren't recorded; no 'imported' tag on charge rows |
| 81 | 2026-12-03-9 | Income split: sales on days with no payment breakdown in their report shown as 'No split data', so the rows add up to total sales |
| 82 | 2026-12-03-10 | Income split: days with no payment breakdown take card/UPI from Pine Labs and cash from the register; remainder shown as Other |
| 83 | 2026-12-03-11 | Income split: UPI for older days from the register (Pine Labs only sees part of UPI); leftover shown as 'Unmatched', no 'Other' |
| 84 | 2026-12-03-12 | Income split: days with no Pine Labs row use the register's card/UPI/cash instead of going unmatched |
| 85 | 2026-12-03-13 | Income split: card from Pine Labs, cash from register, UPI = rest of the day; only days with no register entry keep a 'Cash / UPI' row |
| 86 | 2026-12-03-14 | Pending banners list the missing dates as tappable chips that open that day in the Cash tab; income row renamed 'Unregistered' |
| 87 | 2026-12-03-15 | Removed the date chips under the pending banners (undo of 86's chips) |
| 88 | 2026-12-03-16 | Bank tab opens with the daily bank check collapsed; Pine Labs row in Expenses by category opens its detail in one tap |
| 89 | 2026-12-14-1 | Bank check: a payment and a same-amount return/reversal/refund credit cancel and are no longer flagged (also fixes 'IMPS-OPM/REV/…' not being read as a reversal) |
| 90 | 2026-12-19-1 | Change watch: edits to closed days, late entries, deleted cash days / bank entries / sales reports are logged and shown to partners as "needs a look" until another partner ticks them |
| 91 | 2026-12-19-2 | Change watch: days where the register's cash/card/UPI differ from Pet Pooja's split (or the register is empty) are listed for partners to look at |
| 92 | 2026-12-19-3 | Change watch: partner money in / out, whenever added, edited or deleted, goes to the other partner to tick |
| 93 | 2026-12-19-4 | Change watch: a vendor paid directly by a partner (adds to their capital) also goes to the other partner to tick |
| 94 | 2026-12-19-5 | Change watch: ticks are per partner (staff/Pet Pooja flags stay on each partner's list until that partner ticks); a partner's own changes come to the other as an FYI; banner is blue and spaced from Profit & Loss |
| 95 | 2026-12-24-1 | Ready for a second year of data: sales reports read once per change (dashboard no longer slows as days add up), a full phone never blocks saving, all past cash days and bank entries are listed (was the latest 200 / 400), past years’ orders downloaded once instead of at every open |
| 96 | 2026-12-24-2 | Financial years: month list grouped by year with a “Full year” choice (Dashboard and Menu), arrows on the Income & Expenses chart to see another year, the year shown is that of the dates picked (Mar 2026 said FY 2026–27, Lifetime said FY 2999–00), quarter / half / year / picked month compared with last year, FY YTD “Upcoming” looks ahead to 31 March |
| 97 | 2026-12-24-3 | “Does profit match the money?” starts afresh every 1 April from the money on 31 March, with last year’s gap kept as its own line; Pine Labs shortfall card shows this year by month and each earlier year as one row |
| 98 | 2026-12-24-4 | Year summary for a whole financial year: opening and closing bank, cash, card/UPI on the way, GST due and partner capital, each partner’s profit share (kept separate from capital) and what is still to finish; a reminder on the dashboard all April; profit shares can change from a given 1 April without altering earlier years; audit Excel for one year |
| 99 | 2026-12-24-5 | Changes to a finished financial year: the app asks before saving, and every one (including new entries, ledger, statement and profit-share changes) goes to the partners’ review list marked with the year |
| 100 | 2026-12-25-1 | Month filter: a short button that opens our own period picker (financial year, whole year, months by quarter) instead of the phone’s list; same on the Menu tab |
| 101 | 2026-12-25-2 | Review list in plain words: a changed entry is named by vendor, amount and date, with “Was / Now” for who paid; flags already on the list read the same way |
