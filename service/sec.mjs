// Fetches a company's yearly numbers from the SEC's free data service, because browsers can't ask the SEC directly.
//   /sec?ticker=KO          the company's number and name (only when a contact email is set, see below)
//   /sec?cik=21344          the company's name and ticker
//   /sec?cik=21344&fig=revenue   one figure for the last five fiscal years, each with its filing and date
// Only a company number and the fixed list of figures below are accepted, never a web address.
// Plain fetch and nothing else, so the same file runs in serve.mjs on the PC and, later, on Cloudflare.
// The SEC's website (not its data service) refuses callers without a contact email. The email comes from the private
// setting SEC_CONTACT (serve.mjs reads it from service/contact.txt, which git ignores), never from this file.

// Companies label the same figure differently, so each one has a list of labels, best first.
export const FIGS = {
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense', 'SalesRevenueNet'],
  profit: ['NetIncomeLoss', 'ProfitLoss'],
  eps: ['EarningsPerShareDiluted', 'EarningsPerShareBasicAndDiluted', 'EarningsPerShareBasic'],
  dps: ['CommonStockDividendsPerShareDeclared', 'CommonStockDividendsPerShareCashPaid'],
  opcash: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  divpaid: ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'],
  debt: ['LongTermDebtNoncurrent', 'LongTermDebtAndCapitalLeaseObligations', 'LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities', 'LongTermDebt', 'NotesPayable'],
  equity: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest']
};
const PER_SHARE = ['eps', 'dps'], ANNUAL = /^(10-K|10-KT|20-F|40-F)(\/A)?$/, YEARS = 5, DAY = 864e5;

// A problem worth showing to the person, with the web status to answer with
class Told extends Error { constructor(status, msg) { super(msg); this.status = status; } }

// Makes the service. getter is swapped for a fake in the checks.
export function makeSec({ contact = '', getter = fetch } = {}) {
  const kept = new Map();   // answers from the SEC, kept for a day

  // Asks the SEC once a day at most for each address. A missing page is null; anything else that fails is an error.
  function ask(url) {
    const old = kept.get(url);
    if (old && Date.now() - old.t < DAY) return old.p;
    const p = (async () => {
      let r;
      try { r = await getter(url, { headers: { 'user-agent': 'ResearchNotebook/0.1' + (contact ? ' ' + contact : '') }, signal: AbortSignal.timeout(15000) }); }
      catch (e) { throw new Told(502, 'The SEC did not answer. Check the internet connection and try again.'); }
      if (r.status === 404) return null;
      if (r.status === 403 || r.status === 429) throw new Told(503, 'The SEC refused for now, usually because it was asked too often. Try again in ten minutes.');
      if (!r.ok) throw new Told(502, 'The SEC had a problem (code ' + r.status + '). Try again later.');
      return r.json();
    })();
    kept.set(url, { t: Date.now(), p });
    p.catch(() => kept.delete(url));
    return p;
  }

  const pad = cik => String(cik).padStart(10, '0');
  const concept = (cik, tag) => ask(`https://data.sec.gov/api/xbrl/companyconcept/CIK${pad(cik)}/us-gaap/${tag}.json`);

  // Whole-year (or year-end) values of one label, from annual reports only: end date -> value from the newest filing
  async function yearly(cik, tag, unit, ends) {
    const d = await concept(cik, tag), byEnd = new Map();
    for (const x of (d && d.units && d.units[unit]) || []) {
      if (!ANNUAL.test(x.form)) continue;
      if (x.start) { const days = (Date.parse(x.end) - Date.parse(x.start)) / DAY; if (days < 340 || days > 380) continue; }
      if (ends && !ends.includes(x.end)) continue;
      const o = byEnd.get(x.end);
      if (!o) byEnd.set(x.end, { x, first: x.val });
      else if (x.filed >= o.x.filed) o.x = x;
    }
    return byEnd;
  }

  // The last five fiscal year ends, taken from the profit figure every company reports
  async function yearEnds(cik) {
    const all = new Set();
    for (const tag of FIGS.profit) for (const e of (await yearly(cik, tag, 'USD')).keys()) all.add(e);
    return [...all].sort().slice(-YEARS);
  }

  // One figure for those years. The label with the newest and most years wins; gaps are filled from the others.
  async function figure(cik, fig) {
    const ends = await yearEnds(cik), unit = PER_SHARE.includes(fig) ? 'USD/shares' : 'USD', found = [];
    if (!ends.length) throw new Told(404, 'The SEC has no yearly numbers in US dollars for this company. Type them in instead.');
    for (const tag of FIGS[fig]) {
      const m = await yearly(cik, tag, unit, ends);
      if (m.size) found.push({ tag, m, last: [...m.keys()].sort().at(-1) });
    }
    found.sort((a, b) => a.last < b.last ? 1 : a.last > b.last ? -1 : b.m.size - a.m.size);
    const rows = [];
    for (const end of ends) {
      const f = found.find(f => f.m.has(end));
      if (!f) continue;
      const { x, first } = f.m.get(end), acc = x.accn.replace(/-/g, '');
      rows.push({ end, val: x.val, tag: f.tag, form: x.form, filed: x.filed, url: `https://www.sec.gov/Archives/edgar/data/${cik}/${acc}/${x.accn}-index.htm`, ...(first !== x.val ? { was: first } : {}) });
    }
    return { fig, unit, ends, rows };
  }

  // The company's name and ticker from its number
  async function company(cik) {
    const d = await ask(`https://data.sec.gov/submissions/CIK${pad(cik)}.json`);
    if (!d) throw new Told(404, 'The SEC has no company with that number.');
    return { cik: +cik, name: d.name, ticker: (d.tickers || [])[0] || '' };
  }

  // The company's number from its ticker. The SEC keeps that list on its website, which wants a contact email.
  async function byTicker(t) {
    if (!contact) throw new Told(501, 'Looking up a ticker is not set up yet. Use the SEC company number instead.');
    const d = await ask('https://www.sec.gov/files/company_tickers.json');
    const hit = d && Object.values(d).find(x => x.ticker === t);
    if (!hit) throw new Told(404, 'The SEC has no company with the ticker ' + t + '.');
    return { cik: hit.cik_str, name: hit.title, ticker: hit.ticker };
  }

  // Answers one request: { status, body }
  return async function handle(params) {
    try {
      const cik = params.get('cik'), fig = params.get('fig'), t = (params.get('ticker') || '').toUpperCase().replace('.', '-');
      if (t) { if (!/^[A-Z0-9-]{1,8}$/.test(t)) throw new Told(400, 'That is not a ticker.'); return { status: 200, body: await byTicker(t) }; }
      if (!/^\d{1,10}$/.test(cik || '')) throw new Told(400, 'That is not an SEC company number.');
      if (fig && !Object.hasOwn(FIGS, fig)) throw new Told(400, 'Unknown figure.');
      return { status: 200, body: fig ? await figure(+cik, fig) : await company(+cik) };
    } catch (e) {
      return { status: e.status || 500, body: { error: e instanceof Told ? e.message : 'The number service hit a problem: ' + e.message } };
    }
  };
}
