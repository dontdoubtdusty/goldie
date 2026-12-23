# Big Goldie Stocks: vision (draft)

Status: phase 1 (Research) built 2026-12-23 as 0.1.0, waiting on the owner's test. Later phases not started.
Research behind it (in the GitHub root, not this repo): `claude/kit/mobile/research/leaders-comparison-stocks.html` (IDs such as GM1 refer to it).

## Core job
Decide whether a company is worth owning, write down why, and find out later if I was right.
Ten-second version: open the app and see which picks need a review and how each is doing against the index.

## Who and why
- Owner only. Goals: learn to analyze businesses, plus dividend income.
- Under 10% of total investments, held 5+ years.
- It is a research notebook, not financial advice, and it never places trades.

## Pillars
1. **I think first.** I rate and explain before Claude sees it. Rules out: automatic verdicts, one overall score.
2. **Every number has a source and a date.** Rules out: financials from Claude's memory.
3. **Slow on purpose.** Rules out: price alerts, streaks, confetti, "hot stocks" lists.
4. **Honest scorekeeping.** Every pick is measured against an index fund. Rules out: hiding or deleting losers from the record.
5. **Plain words.** If I can't explain it to a golden retriever, I don't own it.

## Version one
**Company page**
- One step at a time, starting with "How it makes money" in my own words (GS3).
- Each company has a stage: Idea, Researching, Waiting, Owned, Sold or Passed (GS1).
- Dividend safety has its own questions: share of earnings and cash paid out, debt, any cut in 2008 or 2020 (GS2).
- Five labeled bars: Business, Debt, Dividend safety, Price, Risks. Each has a word (Strong, OK, Weak, Not rated) and a
  reason I write. For Risks, Strong means low risk; the label must make that clear.
- Five years of key numbers fetched from the SEC when I ask, with a sentence describing the trend (GM1, GM2, only if the
  test under "Risky part first" passes). I confirm each number before it is saved. Each has a source and date. Typing
  them in is the fallback.
- Old ratings and reasons are kept with their dates, never overwritten (GS4).
- Tap a term for a one-sentence meaning (GT1). One example company, easy to clear (GT2): Coca-Cola, real numbers and sample opinions (owner, 2026-12-23).
- "What would prove me wrong": required before logging a pick.
- Drafts save by themselves.

**Claude's challenge (copy and paste)**
- Unlocked once all five ratings have reasons.
- The app builds a prompt from my ratings, reasons and numbers, asking for the strongest case against buying.
- Dollar amounts and holdings are left out of the prompt (GT3).
- The app warns me if an answer is pasted onto the wrong company (GT4).
- I paste the answer back. It is kept beside my reasoning and never changes my ratings by itself.

**Pick log**
- Paper or real, always marked in words.
- 24-hour wait after the checklist is finished. It can be skipped, and the log records the skip.
- Pick date, price and amount, plus the index fund's price that day.
- Result against the index, dividends included on both sides. Prices, splits and dividends are typed in.
- Quarterly review: does the thesis still hold? Hold, sell or change it, with a reason.

**Compare**
- Two companies side by side, bar by bar.

## Later, in this order
1. Prices from a free API with my own key kept on the device. Check the provider's terms first.
2. Screener: dividend safety, debt, profits. Never ranked by yield alone. Needs data for many companies at once.
3. Dividend calendar and yearly income forecast.

Also later, no order yet: GM3, GS5 to GS8, GT5 to GT8.

## Out of scope
Trading, broker logins, options, crypto, day trading, price alerts, social features, a Suite card.

## Look and accessibility
- Outside the Suite, beside Big Shiny (steel) and Big Punchy (copper).
- Logo: A2, a gold slice with a white rising arrow (owner, 2026-12-23). No dog.
- Antique gold, clearly apart from Big Nudgy's yellow and Big Punchy's copper. Needs a mockup of all three icons side by
  side, contrast checks, and its own row in `big-apps-colors.md` before any code.
- Gains and losses show a sign and a word, never color alone.
- Any chart has a one-sentence summary and a table.
- Otherwise the app kit's rules: 48 px targets, 12 px text, 320 px wide, dark mode, reduced motion, named controls.

## Data
- One storage key with a data version. Money in whole cents; share counts and per-share values as scaled integers.
- Works offline. Backup and restore from the first version.
- Holdings stay out of the public repo. If sync is on, they are stored in the owner's Firebase like the other apps.

## Risky part first
1. **Can a small web service fetch SEC numbers?** Browsers can't ask the SEC directly. Copy the pattern of Big Saucy's
   `share/functions/feed.js`: company number and a fixed list of figures only, one figure per request, cached for a day.
   The contact email the SEC asks for goes in the service's private settings, never in the repo. Passes if five years of
   numbers for three different kinds of company (one a bank) match their filings. If it fails, numbers are typed in.
2. **Is pasting to and from Claude on a phone bearable?** Try it with one real company.

## Phases and exit tests (on the phone)
1. **Research:** I take one real company from blank to five rated bars and a pasted challenge, without a PC.
2. **Pick log:** I log a paper pick, skip the wait once, and the record shows the skip.
3. **Scorekeeping:** I update prices and a dividend, and the result against the index matches a hand calculation.
4. **Review and compare:** I finish a quarterly review and compare two companies.
Stop and use it for a month after phase 4 before starting anything under "Later".

## Moving from paper to real money
Suggested, not decided: at least five full paper picks and one quarterly review first. This tests the process.
A few months of results cannot show stock-picking skill.

## Open decisions
- Which index fund to measure against (suggested: a total US market fund).
- Sync in version one, or backup only (suggested: sync, same as Big Punchy).
- The paper-to-real rule above.
