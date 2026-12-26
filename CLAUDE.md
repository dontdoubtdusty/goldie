# CLAUDE.md

The shared rules in `D:\My Documents\rpret\GitHub\CLAUDE.md` also apply; this file wins where they disagree.

## What this is
Big Goldie Stocks: a stock research notebook and pick log, for the owner only. A gold work app outside the Suite, beside
Big Shiny and Big Punchy. Phase 1 (Research) is built, 0.1.0; the pick log and the rest are not. Read `claude/vision.md` first.

## Run, build, test
- Run: `Open Big Goldie.bat` (starts `serve.mjs` on http://localhost:8793/ and opens the browser). Keep the port: the
  browser files saved data under it. Published from `main` at https://dontdoubtdusty.github.io/goldie/ (public repo).
- `index.html` holds the page, styles and app in one file, like the other Big apps; `service/sec.mjs` the SEC number service (plain
  fetch; `serve.mjs` runs it here, `service/functions/sec.js` on Cloudflare Pages, project `big-goldie`). `guard.js`, `feedback.js`, `sync.js` and `net.js` are copies of the kit's (change the master); `fonts/` came from Big Punchy.
- `node claude/check-goldie.mjs [shots folder]`: the whole research flow on a phone screen with a made-up SEC. Ends GOLDIE OK.
- `node claude/check-sec.mjs 21344 19617 726728 789019`: live numbers against the filings themselves. Ends SEC OK.
- From the root: `node claude/kit/mobile/tools/app-check.js goldie --gate --fixtures goldie/claude/fixtures`.
- `node claude/make-icons.mjs <icon.svg>` redraws the PNG icons. The header logo is separate, in `index.html`.

## SEC facts
- The data service (data.sec.gov) answers without a contact email. The website (www.sec.gov), which has the ticker list,
  refused on 2026-12-23. Ticker lookup turns on when `service/contact.txt` (git ignores it) holds a contact email.
- Companies label figures differently and switch labels between years: `FIGS` in `service/sec.mjs` lists the fallbacks.

## Version
`<span class="ver">` in the header of `index.html`, like the Big apps, plus a row in
`../claude/versioning.md` (master in the root).

## Project rules
- A research notebook, not financial advice. It never places trades.
- Holdings and dollar amounts never go in the repo. Fixtures are made up.
- Saved data: key `goldie-v1`, `MIGRATIONS` in `index.html`; `shape()` repairs odd saves, so new fields go there too. Money is
  whole cents, per-share values are ten-thousandths of a dollar.
- The question for Claude is built in `prompt()`. When the pick log comes, amounts and holdings must stay out of it.
