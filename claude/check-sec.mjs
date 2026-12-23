// Compares every number the SEC service gives with the statements in the filing it names: same value, under the same
// year's column. Needs the internet. Ends in SEC OK or SEC FAILED. Numbers that only appear in a filing's notes are
// listed as "notes only": those were not checked here.
//   node claude/check-sec.mjs 21344 19617 726728
import { makeSec, FIGS } from '../service/sec.mjs';
const sec = makeSec(), H = { headers: { 'user-agent': 'ResearchNotebook/0.1' } }, sleep = ms => new Promise(r => setTimeout(r, ms));
let good = 0, notes = 0, missing = 0, wrong = 0;

// The date written in a heading or row label ("Dec. 31, 2025"), as 2025-12-31
const dayIn = s => { const m = s.match(/([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4})/); return m ? new Date(`${m[1]} ${m[2]}, ${m[3]} UTC`).toISOString().slice(0, 10) : ''; };
// An equity statement has no dates across the top. A row belongs to the year of the next "Balance at ..." row below it,
// except a per-share dividend, which is listed under its own year's closing balance.
const nextDay = (rows, k) => { for (const up = /per .*share/i.test(rows[k].label) ? -1 : 1; rows[k]; k += up) { const d = dayIn(rows[k].label); if (d) return d; } return ''; };
// One request at a time across all companies, at most 8 a second (the SEC allows 10)
let next = 0;
async function page(url) { const at = Math.max(Date.now(), next); next = at + 125; await sleep(at - Date.now()); return fetch(url, H); }
// Reads one filed statement page: its scale, column dates and rows of numbers
function statement(html) {
  const txt = s => s.replace(/<[^>]+>/g, ' ').replace(/&#160;|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const body = html.split(/<div style="display: none;"/)[0], head = txt(body.slice(0, body.indexOf('</tr>') > 0 ? body.indexOf('</tr>') : 3000));
  const scale = /\$ in Millions/.test(head) ? 1e6 : /\$ in Thousands/.test(head) ? 1e3 : /\$ in Billions/.test(head) ? 1e9 : 1;
  const dates = [...body.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => dayIn(txt(m[1]))).filter(Boolean);
  const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g)].map(c => ({ c: c[1], t: txt(c[2]) }))).filter(r => r.length > 1);
  return { scale, dates, rows: rows.map(r => ({ label: r[0].t, vals: r.slice(1).filter(c => /num|text/.test(c.c)).map(c => { const n = c.t.replace(/[$,\s]/g, ''); return /^\(?\d[\d.]*\)?$/.test(n) ? +n.replace(/^\((.*)\)$/, '-$1') : null; }) })) };
}
// The filing's main statements (its first pages)
const pages = new Map();
async function filing(url) {
  const base = url.replace(/[^/]+$/, '');
  if (!pages.has(base)) {
    pages.set(base, Promise.all([2, 3, 4, 5, 6, 7, 8, 9].map(async i => { const r = await page(base + `R${i}.htm`); return r.ok ? statement(await r.text()) : { scale: 1, dates: [], rows: [] }; })));
  }
  return pages.get(base);
}

await Promise.all(process.argv.slice(2).map(async cik => {
  const lines = [];
  const ask = async q => (await sec(new URLSearchParams(q))).body, co = await ask({ cik });
  lines.push(`\n${co.name || co.error} (${co.ticker})`);
  for (const fig of Object.keys(FIGS)) {
    const a = await ask({ cik, fig }); if (a.error) { lines.push('  ' + a.error); wrong++; continue; }
    if (!a.rows.length) { lines.push(`  ${fig}: not reported under a known label`); missing++; continue; }
    const out = [];
    for (const r of a.rows) {
      const scale = a.unit === 'USD' ? null : 1; let hit = null, otherCol = null;
      for (const st of await filing(r.url)) for (const [k, row] of st.rows.entries()) row.vals.forEach((v, i) => {
        if (v === null || Math.abs(Math.abs(v * (scale || st.scale)) - Math.abs(r.val)) > 1e-6 * Math.max(1, Math.abs(r.val))) return;
        if (st.dates[i] === r.end || dayIn(row.label) === r.end || (!st.dates.length && nextDay(st.rows, k) === r.end)) hit = hit || row.label; else otherCol = row.label;
      });
      if (hit) good++; else if (otherCol) wrong++; else notes++;
      out.push(`${r.end.slice(0, 7)} ${r.val}${hit ? '' : otherCol ? ' WRONG YEAR? ' + otherCol : ' (notes only)'}${r.was !== undefined ? ' [first reported ' + r.was + ']' : ''}`);
      if (hit) out.label = hit;
    }
    lines.push(`  ${fig}: ${out.join(' | ')}\n      filed as: ${out.label || '-'}`);
  }
  console.log(lines.join('\n'));
}));
console.log(`\n${good} match their filing, ${notes} only in notes, ${missing} figures not reported, ${wrong} wrong\n${wrong || !good ? 'SEC FAILED' : 'SEC OK'}`);
process.exit(wrong || !good ? 1 : 0);
