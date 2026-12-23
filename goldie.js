'use strict';
// Big Goldie Stocks, phase 1 (Research): one company goes from blank to five rated bars and a pasted Claude challenge.
// Screens: the list, a company, one research step at a time, and Settings. The address after # says which one is open,
// so the phone's Back button works.
const VER = document.querySelector('.ver').textContent.slice(1);
Guard.version = VER;

// ---- Fixed lists ----
const STAGES = ['Idea', 'Researching', 'Waiting', 'Owned', 'Sold', 'Passed'];
const RATINGS = ['Strong', 'OK', 'Weak', 'Not rated'];
const BARS = {
  business: { name: 'Business', ask: 'Is it a good business that will still be here in ten years?', hints: ['What would stop a rival from taking its customers?', 'Did it still make money in bad years?'], figs: ['revenue', 'profit'] },
  debt: { name: 'Debt', ask: 'Could it cope with its debt in a bad year?', hints: ['Strong means the debt is easy to carry.', 'Is the debt growing faster than the profit?'], figs: ['debt', 'profit', 'equity'] },
  dividend: { name: 'Dividend safety', ask: 'How likely is it to keep paying, even in a bad year?', hints: ['If it pays no dividend, choose Not rated and say so in the reason.'], figs: ['dps', 'eps'] },
  price: { name: 'Price', ask: 'Is today’s price fair for what you get?', hints: ['Strong means the price looks good to you.', 'What would have to go right for this price to make sense?'], figs: ['eps'] },
  risks: { name: 'Risks', note: 'Strong means low risk', ask: 'What could go badly wrong?', hints: ['Strong means low risk. Weak means high risk.', 'Think about rules, lawsuits, one big customer, or a product people stop wanting.'], figs: [] }
};
// Money is kept in whole cents, per-share values in hundredths of a cent, so nothing is ever a rounded decimal
const FIGS = {
  revenue: { name: 'Revenue', term: 'revenue' },
  profit: { name: 'Profit', term: 'profit' },
  eps: { name: 'Earnings per share', term: 'eps', share: 1 },
  dps: { name: 'Dividends per share', term: 'dps', share: 1 },
  opcash: { name: 'Cash from operations', term: 'opcash' },
  capex: { name: 'Spending on buildings and equipment', term: 'capex' },
  divpaid: { name: 'Dividends paid in total', term: 'dps' },
  debt: { name: 'Long-term debt', term: 'debt' },
  equity: { name: 'Shareholders’ equity', term: 'equity' }
};
const TERMS = {
  revenue: ['Revenue', 'All the money customers paid the company, before any costs come out.'],
  profit: ['Profit', 'What is left of revenue after every cost, including tax. Also called net income.'],
  eps: ['Earnings per share', 'The year’s profit divided by the number of shares, so it is the profit behind one share.'],
  dps: ['Dividend', 'Cash the company pays its owners, so much for each share they hold.'],
  opcash: ['Cash from operations', 'The actual cash the everyday business brought in, which can differ a lot from profit. For a bank it swings wildly and says little.'],
  capex: ['Spending on buildings and equipment', 'Cash spent on things that last for years, such as factories, trucks and computers.'],
  debt: ['Long-term debt', 'Borrowed money that is not due back within a year.'],
  equity: ['Shareholders’ equity', 'What would be left for the owners if everything were sold for its value on the books and every bill were paid.'],
  payout: ['Payout ratio', 'The share of earnings paid out as dividends; near or over 100% means there is little room left if profit falls.'],
  freecash: ['Free cash', 'Cash from operations minus spending on buildings and equipment: what is truly left to pay dividends or debt.'],
  thesis: ['What would prove me wrong', 'A fact you could check later that would make you change your mind.']
};
const DIVQ = [
  ['earn', 'What share of earnings is paid out?'],
  ['cash', 'What share of free cash is paid out?'],
  ['debt', 'Could debt get in the way of the dividend?'],
  ['cut', 'Did it cut the dividend in 2008 or 2020?']
];
const STEPS = [
  { id: 'how', name: 'How it makes money' },
  { id: 'nums', name: 'Five years of numbers' },
  ...Object.keys(BARS).map(k => ({ id: k, name: BARS[k].name, bar: k })),
  { id: 'wrong', name: 'What would prove me wrong' },
  { id: 'claude', name: 'Claude’s challenge' }
];

// ---- Small helpers ----
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const day = t => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
// A plain date such as 2025-12-31, read as that day everywhere
const dayOf = d => day(d + 'T12:00:00');
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T12:00:00'));
const icon = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = { back: icon('<path d="M15 5l-7 7 7 7"/>'), go: icon('<path d="M9 5l7 7-7 7"/>'), check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), lock: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>') };
// A word the person can tap for a one-sentence meaning
const term = (k, label) => `<button class="term" data-a="term" data-k="${k}">${esc(label || TERMS[k][0])}<span class="vh">, what is this?</span></button>`;

// Writes an amount in words a screen reader says properly ("$4.2 billion"), from whole cents or per-share units
function money(v, fig) {
  const neg = v < 0 ? '-' : ''; v = Math.abs(v);
  if (FIGS[fig].share) { const s = (v / 10000).toFixed(4).replace(/0{1,2}$/, ''); return neg + '$' + s; }
  const d = v / 100;
  for (const [n, w] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']]) if (d >= n * .9995) { const x = d / n; return neg + '$' + (x >= 100 ? x.toFixed(0) : x.toFixed(x >= 10 ? 1 : 2).replace(/\.?0+$/, '')) + w; }
  return neg + '$' + Math.round(d).toLocaleString('en-US');
}

// ---- Saved data: one key, a data version, and a migration per version (never a refusal) ----
const KEY = 'goldie-v1';
const MIGRATIONS = [
  d => { d.companies = d.companies || []; }
];
let S, fresh = false;

// Gives a company every field the screens read, in the right shape, whatever a file held
function shape(c) {
  const list = x => Array.isArray(x) ? x.filter(i => i && typeof i === 'object') : [], text = x => typeof x === 'string' ? x : '', obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const bars = obj(c.bars), div = obj(c.div), ch = obj(c.challenge);
  const o = {
    ...c, id: text(c.id) || newId(), at: +c.at || Date.now(), name: text(c.name) || 'Unnamed company', tk: text(c.tk), cik: +c.cik || 0,
    stage: STAGES.includes(c.stage) ? c.stage : 'Idea', stages: list(c.stages), how: text(c.how), wrong: text(c.wrong), div: {}, bars: {},
    nums: list(c.nums).filter(n => Object.hasOwn(FIGS, n.fig) && isDay(n.end) && Number.isSafeInteger(n.val)),
    challenge: { ...ch, code: /^[A-Z0-9]{6}$/.test(ch.code) ? ch.code : makeCode(), draft: text(ch.draft), log: list(ch.log) }
  };
  for (const [k] of DIVQ) o.div[k] = text(div[k]);
  for (const k in BARS) { const b = obj(bars[k]); o.bars[k] = { r: RATINGS.includes(b.r) ? b.r : '', why: text(b.why), log: list(b.log).filter(l => RATINGS.includes(l.r)) }; }
  return o;
}
// Turns any saved or backed-up data into the current format; null when it is not this app's data
function upgrade(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d) || (d.companies !== undefined && !Array.isArray(d.companies)) || !(d.v || d.companies)) return null;
  for (let v = +d.v || 0; v < MIGRATIONS.length; v++) MIGRATIONS[v](d);
  d.v = Math.max(+d.v || 0, MIGRATIONS.length);
  d.companies = d.companies.filter(c => c && typeof c === 'object').map(shape);
  d.set = d.set && typeof d.set === 'object' ? d.set : {};
  return d;
}
// Loads saved data. Data that can't be read is kept under another key, never thrown away.
function load() {
  const raw = localStorage.getItem(KEY);
  fresh = !raw; S = null;
  if (raw) {
    try { S = upgrade(JSON.parse(raw)); } catch (e) {}
    if (!S) { const k = KEY + '-unreadable-' + Date.now(); Guard.save(k, raw); Guard.note('saved data could not be read; kept as ' + k); }
  }
  if (!S) S = { v: MIGRATIONS.length, set: {}, companies: [example()] };
  else if (JSON.stringify(S) !== raw) Guard.save(KEY, JSON.stringify(S));
}
let kept = false, told = false, timer = 0;
// Saves everything now, and says so when the browser refuses
function save() {
  clearTimeout(timer); timer = 0;
  if (Guard.save(KEY, JSON.stringify(S))) { told = false; if (!kept) { kept = true; Guard.keep(); } }
  else if (!told) { told = true; toast('Could not save on this device. Download a backup in Settings.'); }
}
// Typing saves by itself, a moment after the last key
const soon = () => { clearTimeout(timer); timer = setTimeout(save, 300); };
const flush = () => { if (timer) save(); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
// The app open in a second tab: show what the other one saved, so neither writes over the other
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { clearTimeout(timer); timer = 0; load(); R(); } });

const live = () => S.companies.filter(c => !c.deleted);
const find = id => live().find(c => c.id === id);
const touch = c => { c.at = Date.now(); };
// Six letters and digits that tie a pasted answer to its company. No 0, O, 1 or I, which look alike.
function makeCode() { return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join(''); }
const blank = (name, tk, cik) => shape({ name, tk, cik, stage: 'Researching', stages: [{ t: Date.now(), s: 'Researching' }] });

// The made-up company that shows what a finished page looks like
function example() {
  const c = blank('Golden Biscuit Company', 'MADE-UP', 0), t = Date.now(), y = new Date().getFullYear() - 1;
  c.example = true;
  c.how = 'It bakes dog biscuits and sells them to pet shops and supermarkets. People buy a new box every few weeks, so the money keeps coming in.';
  const rows = { revenue: [410, 432, 455, 449, 481], profit: [41, 45, 48, 39, 50], eps: [2.05, 2.25, 2.4, 1.95, 2.5], dps: [.9, .96, 1.02, 1.06, 1.1], opcash: [55, 58, 61, 52, 66], capex: [18, 17, 21, 24, 20], divpaid: [18, 19.2, 20.4, 21.2, 22], debt: [120, 115, 110, 118, 105], equity: [260, 286, 314, 332, 360] };
  for (const f in rows) rows[f].forEach((v, i) => c.nums.push({ id: newId(), fig: f, end: `${y - 4 + i}-12-31`, val: Math.round(v * (FIGS[f].share ? 1e4 : 1e8)), src: 'Made up for the example', t }));
  Object.assign(c.div, { earn: '44%. That leaves plenty of room if profit falls.', cash: '48% of free cash, about the same.', debt: 'No. Debt has gone down over five years.', cut: 'It froze the dividend in 2020 but did not cut it.' });
  const b = { business: ['Strong', 'Dogs eat every day. Sales only fell once in five years.'], debt: ['Strong', 'Debt is about two years of profit and shrinking.'], dividend: ['Strong', 'Less than half of earnings goes out, and it never cut.'], price: ['OK', 'Fair, not cheap. I would be happier paying 10% less.'], risks: ['Weak', 'One supermarket chain buys a third of the biscuits.'] };
  for (const k in b) c.bars[k] = { r: b[k][0], why: b[k][1], log: [{ t, r: b[k][0], why: b[k][1] }] };
  c.wrong = 'The big supermarket chain stops stocking the biscuits, or profit falls two years in a row.';
  c.challenge.log = [{ id: newId(), t, text: 'This answer is made up for the example.\n\nThe strongest case against buying: a customer that buys a third of everything can demand lower prices every year. You rated the business Strong and the risks Weak, but they are the same fact seen from two sides.' }];
  return c;
}

// ---- What a company's page works out ----
// A bar counts as rated when its last saved rating has a reason
const rated = (c, k) => { const l = c.bars[k].log.at(-1); return l && l.why.trim() ? l : null; };
const allRated = c => Object.keys(BARS).every(k => rated(c, k));
function done(c, id) {
  if (id === 'how' || id === 'wrong') return !!c[id].trim();
  if (id === 'nums') return c.nums.length > 0;
  if (id === 'claude') return c.challenge.log.length > 0;
  return !!rated(c, id);
}
// One figure's yearly numbers, oldest first
const series = (c, fig) => c.nums.filter(n => n.fig === fig).sort((a, b) => a.end < b.end ? -1 : 1);

// The trend in one sentence
function trend(c, fig) {
  const s = series(c, fig), name = FIGS[fig].name;
  if (s.length < 2) return '';
  const a = s[0], b = s.at(-1), A = money(a.val, fig), B = money(b.val, fig), yrs = Math.max(1, Math.round((Date.parse(b.end) - Date.parse(a.end)) / 31557600000));
  let falls = 0; for (let i = 1; i < s.length; i++) if (s[i].val < s[i - 1].val) falls++;
  const verb = b.val > a.val ? 'went up' : b.val < a.val ? 'went down' : 'ended where it started';
  const pct = a.val > 0 && b.val >= 0 && a.val !== b.val ? `, ${b.val > a.val ? 'up' : 'down'} ${Math.round(Math.abs(b.val - a.val) / a.val * 100)}%` : '';
  const steps = s.length - 1;
  const dips = b.val === a.val && !falls ? '' : !falls ? ' It never fell from one number to the next.' : falls === steps ? (steps > 1 ? ' It fell every time.' : '') : ` It fell ${falls === 1 ? 'once' : falls + ' times'} along the way.`;
  return `${name} ${verb}: ${A} to ${B} over ${yrs} ${yrs === 1 ? 'year' : 'years'}${pct}.${dips}`;
}
// The newest year that has every figure asked for: { end, fig: value } or null
function newest(c, figs) {
  const ends = series(c, figs[0]).map(n => n.end).reverse();
  for (const end of ends) { const o = { end }; if (figs.every(f => { const n = c.nums.find(n => n.fig === f && n.end === end); if (n) o[f] = n.val; return n; })) return o; }
  return null;
}
// What the saved numbers say about a dividend question, with the sum shown
function divHint(c, k) {
  if (k === 'earn') {
    const n = newest(c, ['dps', 'eps']); if (!n) return 'Needs earnings per share and dividends per share for the same year.';
    if (n.eps <= 0) return `It made no profit in the year to ${dayOf(n.end)}, so any dividend came from somewhere else.`;
    return `Your numbers say ${Math.round(n.dps / n.eps * 100)}% (${money(n.dps, 'dps')} of ${money(n.eps, 'eps')} a share, year to ${dayOf(n.end)}).`;
  }
  if (k === 'cash') {
    const n = newest(c, ['divpaid', 'opcash', 'capex']); if (!n) return 'Needs cash from operations, spending on equipment and total dividends for the same year. Banks and property companies often have no such figure.';
    const free = n.opcash - n.capex;
    if (free <= 0) return `There was no free cash in the year to ${dayOf(n.end)}, so any dividend came from savings or borrowing.`;
    return `Your numbers say ${Math.round(n.divpaid / free * 100)}% (${money(n.divpaid, 'divpaid')} of ${money(free, 'opcash')}, year to ${dayOf(n.end)}).`;
  }
  if (k === 'debt') return trend(c, 'debt') || 'Needs long-term debt for two or more years.';
  return 'The five years here do not reach back to 2008. Look for its dividend history on the company’s investor page.';
}

// The question for Claude. Only this page's own fields go in; there is no place for holdings or amounts owned.
function prompt(c) {
  const L = ['I am researching a company as a long-term holding (five years or more) and I have already rated it myself. Give me the strongest honest case AGAINST buying it.', ''];
  L.push(`Start your answer with this line exactly: Check code ${c.challenge.code}`, '');
  L.push('Then:', '1. The three strongest reasons not to buy, most serious first.', '2. Which of my ratings looks weakest, and what I may have missed.', '3. Two or three things I should look up myself, and where to find them.', '');
  L.push('Do not give an overall score or tell me to buy or not buy. If you use a figure that is not below, say where it comes from and that I should check it. Use plain words and keep it under 400 words.', '');
  L.push(`COMPANY: ${c.name}${c.tk ? ' (' + c.tk + ')' : ''}`, '', 'HOW IT MAKES MONEY, IN MY WORDS', c.how.trim() || '(not written yet)', '', 'MY RATINGS');
  for (const k in BARS) { const l = rated(c, k); L.push(`${BARS[k].name}${BARS[k].note ? ' (' + BARS[k].note.toLowerCase() + ')' : ''}: ${l ? l.r + '. ' + l.why.trim() : 'Not rated'}`); }
  const q = DIVQ.filter(([k]) => c.div[k].trim());
  if (q.length) { L.push('', 'DIVIDEND QUESTIONS'); q.forEach(([k, t]) => L.push(`${t} ${c.div[k].trim()}`)); }
  const figs = Object.keys(FIGS).filter(f => series(c, f).length);
  if (figs.length) { L.push('', 'NUMBERS I CONFIRMED (by fiscal year end)'); figs.forEach(f => L.push(`${FIGS[f].name}: ${series(c, f).map(n => n.end.slice(0, 7) + ' ' + money(n.val, f)).join(', ')}`)); }
  if (c.wrong.trim()) L.push('', 'WHAT WOULD PROVE ME WRONG', c.wrong.trim());
  return L.join('\n');
}
// Says what is wrong with a pasted answer, or '' when its code matches this company
function pasteProblem(c, text) {
  const up = text.toUpperCase();
  if (up.includes(c.challenge.code)) return '';
  const other = live().find(o => o !== c && up.includes(o.challenge.code));
  return other ? `This looks like the answer for ${other.name}, not ${c.name}.` : `This answer doesn’t have ${c.name}’s check code, so it may be for another company, or only part of it was copied.`;
}

// ---- Screens ----
let pending = {}, busy = null, mismatch = '';   // numbers waiting to be confirmed, a fetch in progress, a paste warning
const route = () => { const [a, id, step] = location.hash.slice(1).split('/'); return { a, c: a === 'c' ? find(id) : null, step: STEPS.find(s => s.id === step) }; };
const go = h => { flush(); if (location.hash.slice(1) === h) R(); else location.hash = h; };

// Five bars, each with its word; the length only repeats the word
function barsView(c, link) {
  return `<ul class="bars">${Object.keys(BARS).map(k => {
    const l = rated(c, k), r = l ? l.r : 'Not rated', w = { Strong: 100, OK: 62, Weak: 28, 'Not rated': 0 }[r];
    const inner = `<span class="bn">${BARS[k].name}${BARS[k].note ? `<small>${BARS[k].note}</small>` : ''}</span><span class="bt${w ? '' : ' none'}"><i style="width:${w}%"></i></span><b>${r}</b>`;
    return `<li>${link ? `<a href="#c/${esc(c.id)}/${k}">${inner}</a>` : inner}</li>`;
  }).join('')}</ul>`;
}
const tag = c => c.example ? '<span class="tag">Made-up example</span>' : '';

function homeView() {
  const l = live(), mine = l.filter(c => !c.example);
  const card = c => { const n = STEPS.filter(s => done(c, s.id)).length; return `<a class="card co" href="#c/${esc(c.id)}"><span class="coh"><span><b class="con">${esc(c.name)}</b><span class="mu">${esc(c.tk)}</span></span>${I.go}</span>${tag(c)}${barsView(c)}<span class="mu">${n} of ${STEPS.length} steps done</span></a>`; };
  let h = '';
  if (!mine.length) h += `<section class="card intro"><h2>Research your first company</h2><p>Write down what you think before anyone tells you what to think. Later, find out if you were right.</p><a class="btn" href="#add">Add a company</a>${l.length ? '<p class="mu">Or open the made-up example below to see a finished page.</p>' : ''}</section>`;
  else h += '<a class="btn" href="#add">Add a company</a>';
  for (const s of ['Researching', 'Idea', 'Waiting', 'Owned', 'Passed', 'Sold']) { const g = mine.filter(c => c.stage === s); if (g.length) h += `<h2 class="grp">${s} <span class="mu">${g.length}</span></h2>${g.sort((a, b) => b.at - a.at).map(card).join('')}`; }
  const ex = l.filter(c => c.example);
  if (ex.length) h += `<h2 class="grp">Example</h2>${ex.map(card).join('')}<button class="g" data-a="clearex">Clear the example</button>`;
  return h;
}

function addView() {
  return `<form class="card" id="addForm"><h2>Add a company</h2>
    <label class="lbl">Company name<input id="aname" type="text" autocomplete="off" maxlength="80"></label>
    <label class="lbl">Ticker<input id="atk" type="text" autocomplete="off" autocapitalize="characters" maxlength="10" aria-describedby="tkh"></label><p class="mu" id="tkh">The short letters it trades under, such as KO. You can leave this empty.</p>
    <label class="lbl">SEC company number<input id="acik" type="text" inputmode="numeric" autocomplete="off" maxlength="14" aria-describedby="cikh"></label><p class="mu" id="cikh">Needed only to fetch its numbers; you can add it later. With this filled in, the name and ticker can stay empty. <a href="https://www.sec.gov/edgar/searchedgar/companysearch" target="_blank" rel="noopener">Search for it at the SEC</a>, where it is called the CIK.</p>
    <p class="warnline" id="aerr" role="alert"></p><button type="submit" id="abtn">Add company</button></form>`;
}

function companyView(c) {
  const next = STEPS.find(s => !done(c, s.id)), n = STEPS.filter(s => done(c, s.id)).length;
  return `<section class="card"><div class="coh"><div><h2 class="con">${esc(c.name)}</h2><span class="mu">${esc(c.tk)}</span></div>${tag(c)}</div>
    <label class="lbl">Stage<select id="stage">${STAGES.map(s => `<option${s === c.stage ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
    ${barsView(c, true)}</section>
    ${next ? `<a class="btn big" href="#c/${esc(c.id)}/${next.id}"><span><small>${n ? 'Next' : 'Start here'}</small>${esc(next.name)}</span>${I.go}</a>` : ''}
    <section class="card"><h2>${n} of ${STEPS.length} done</h2><ol class="steps">${STEPS.map((s, i) => {
      const d = done(c, s.id), lock = s.id === 'claude' && !d && !allRated(c);
      return `<li><a href="#c/${esc(c.id)}/${s.id}"><span class="dot${d ? ' on' : ''}">${d ? I.check : lock ? I.lock : i + 1}</span><span>${esc(s.name)}<span class="vh">, ${d ? 'done' : lock ? 'opens after the five ratings' : 'not done'}</span></span></a></li>`; }).join('')}</ol></section>
    ${c.stages.length > 1 ? `<details class="card"><summary>Stage history</summary><ul class="hist">${c.stages.slice().reverse().map(s => `<li><b>${esc(s.s)}</b> <span class="mu">${day(s.t)}</span></li>`).join('')}</ul></details>` : ''}
    <button class="x" data-a="delco">Delete this company</button>`;
}

// A big writing box that saves by itself
const area = (id, label, val, ph, rows = 5) => `<label class="lbl" for="${id}">${label}</label><textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(val)}</textarea>`;

// The saved numbers of one figure: its trend in words, then a table with every source
function figView(c, f, open) {
  const s = series(c, f); if (!s.length) return '';
  return `<details class="fig"${open ? ' open' : ''}><summary><b>${FIGS[f].name}</b><span>${trend(c, f) || money(s[0].val, f) + ' in the year to ' + dayOf(s[0].end) + '.'}</span></summary>
    <p>${term(FIGS[f].term, 'What does this mean?')}</p><table><thead><tr><th scope="col">Year to</th><th scope="col">Amount</th><th scope="col">Source</th><th scope="col"><span class="vh">Remove</span></th></tr></thead><tbody>${s.map(n => `<tr><th scope="row">${dayOf(n.end)}</th><td>${money(n.val, f)}</td><td>${srcView(n)}</td><td><button class="x" data-a="delnum" data-id="${esc(n.id)}" aria-label="Remove ${FIGS[f].name} for the year to ${dayOf(n.end)}">Remove</button></td></tr>`).join('')}</tbody></table></details>`;
}
// Where a number came from and when. Only links to the SEC are ever made clickable.
function srcView(n) {
  const link = typeof n.url === 'string' && n.url.startsWith('https://www.sec.gov/') ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.src)}</a>` : esc(n.src);
  return `${link}<small>${n.filed && isDay(n.filed) ? 'filed ' + dayOf(n.filed) : 'added ' + day(n.t)}</small>`;
}

function numsView(c) {
  const p = pending[c.id], todo = p ? Object.keys(FIGS).filter(f => p.figs[f]) : [], f = todo[0];
  let h = '';
  if (busy === c.id) h += `<section class="card" aria-live="polite"><h3>Asking the SEC</h3><p id="busyline">Starting.</p></section>`;
  else if (f) {
    const rows = p.figs[f], split = FIGS[f].share && rows.some(r => r.was !== undefined && Math.abs(r.was / r.val) > 1.4);
    h += `<section class="card confirm"><span class="sec">${todo.length} ${todo.length === 1 ? 'figure' : 'figures'} left to check</span><h3 tabindex="-1" id="confh">${FIGS[f].name}</h3><p>${term(FIGS[f].term, 'What does this mean?')}</p>
      <p>Do these look right? Untick any you don’t want.</p><ul class="picks">${rows.map((r, i) => `<li><label><input type="checkbox" data-pick="${i}"${r.off ? '' : ' checked'}><span><b>${money(r.val, f)}</b><span class="mu">Year to ${dayOf(r.end)}${r.old !== undefined ? '. Replaces ' + money(r.old, f) : ''}</span></span></label><a href="${esc(r.url)}" target="_blank" rel="noopener">See filing<span class="vh"> for the year to ${dayOf(r.end)}</span></a></li>`).join('')}</ul>
      ${new Set(rows.map(r => r.tag)).size > 1 ? '<p class="warnline">The company changed how it labels this figure during these years, so older and newer numbers may not count quite the same things.</p>' : ''}
      ${split ? '<p class="warnline">A later report changed these a lot, usually because of a stock split. Check that the older years use the same kind of share.</p>' : ''}
      <button data-a="savefig" data-f="${f}">Save the ticked numbers</button><button class="g" data-a="skipfig" data-f="${f}">Skip this figure</button></section>`;
  } else {
    h += `<section class="card"><h3>Get them from the SEC</h3>${c.example ? '<p class="mu">The example is made up, so the SEC has nothing on it.</p>' : `<p class="mu">Fetches the last five yearly reports. You check every figure before it is saved.</p>${c.cik ? '' : `<label class="lbl">SEC company number<input id="ncik" type="text" inputmode="numeric" autocomplete="off" maxlength="14"></label><p class="mu"><a href="https://www.sec.gov/edgar/searchedgar/companysearch" target="_blank" rel="noopener">Search for it at the SEC</a>, where it is called the CIK.</p>`}<p class="warnline" id="nerr" role="alert">${esc(p && p.error || '')}</p><button data-a="fetch">Fetch five years</button>`}</section>`;
  }
  const have = Object.keys(FIGS).filter(k => series(c, k).length);
  if (have.length) h += `<section class="card"><h3>Saved numbers</h3>${have.map(k => figView(c, k)).join('')}</section>`;
  h += `<details class="card" id="typed"><summary>Type a number in</summary><form id="numForm"><label class="lbl">Figure<select id="nf">${Object.keys(FIGS).map(k => `<option value="${k}">${FIGS[k].name}</option>`).join('')}</select></label>
    <label class="lbl">Last day of its fiscal year<input id="nd" type="date" required></label><div class="two"><label class="lbl">Amount in dollars<input id="nv" type="text" inputmode="text" autocomplete="off" required placeholder="-1.25"></label><label class="lbl">Counted in<select id="nu"><option value="1">Dollars</option><option value="1000">Thousands</option><option value="1000000" selected>Millions</option><option value="1000000000">Billions</option></select></label></div>
    <label class="lbl">Where did you read it?<input id="ns" type="text" autocomplete="off" required maxlength="120" placeholder="2025 annual report, page 41"></label><p class="warnline" id="tyerr" role="alert"></p><button type="submit">Save number</button></form></details>`;
  return h;
}

function barStep(c, k) {
  const B = BARS[k], b = c.bars[k], last = b.log.at(-1), old = b.log.slice(0, -1).reverse(), figs = B.figs.map(f => figView(c, f)).join('');
  const same = last && last.r === b.r && last.why === b.why.trim();
  return `${k === 'dividend' ? `<section class="card"><h3>Four questions first</h3>${DIVQ.map(([q, t]) => `<div class="q"><label class="lbl" for="dq-${q}">${t}</label><p class="mu">${esc(divHint(c, q))}</p><textarea id="dq-${q}" data-div="${q}" rows="2">${esc(c.div[q])}</textarea></div>`).join('')}<p>${term('payout')} ${term('freecash')}</p></section>` : ''}
    <section class="card"><h3>${B.ask}</h3><ul class="tips">${B.hints.map(t => `<li>${t}</li>`).join('')}</ul>${figs ? `<div class="figs">${figs}</div>` : B.figs.length ? `<p class="mu">Numbers you save in step 2 show up here.</p>` : ''}</section>
    <section class="card"><h3>Your rating</h3><div class="rate" role="radiogroup" aria-label="${B.name} rating">${RATINGS.map(r => `<label><input type="radio" name="rate" value="${r}"${b.r === r ? ' checked' : ''}><span>${r}</span></label>`).join('')}</div>
    ${area('why', 'Because', b.why, 'Say it so a golden retriever would understand.', 4)}
    <p class="mu" id="ratemsg" role="status">${same ? `Saved ${day(last.t)}.` : last ? 'You changed this since it was last saved.' : 'Your draft is kept. Save the rating to count it.'}</p><button data-a="saverate" data-k="${k}">Save rating</button></section>
    ${old.length ? `<details class="card"><summary>Earlier ratings (${old.length})</summary><ul class="hist">${old.map(l => `<li><b>${esc(l.r)}</b> <span class="mu">${day(l.t)}</span><p>${esc(l.why)}</p></li>`).join('')}</ul></details>` : ''}`;
}

function claudeStep(c) {
  const ch = c.challenge, log = ch.log.slice().reverse().map(l => `<article class="card ans"><span class="sec">Claude’s answer, ${day(l.t)}</span>${l.forced ? '<p class="warnline">Saved without a matching check code.</p>' : ''}<div class="pre">${esc(l.text)}</div><button class="x" data-a="delans" data-id="${esc(l.id)}">Delete this answer</button></article>`).join('');
  if (!allRated(c)) {
    const left = Object.keys(BARS).filter(k => !rated(c, k));
    return `<section class="card"><h3>You go first</h3><p>This opens once all five ratings are saved with a reason. Still to do:</p><ul class="todo">${left.map(k => `<li><a href="#c/${esc(c.id)}/${k}">${BARS[k].name}</a></li>`).join('')}</ul></section>${log}`;
  }
  const mine = `<div class="mine">${barsView(c)}</div>`;
  return `<section class="card"><h3>1. Copy the question</h3><p>It asks Claude for the strongest case against buying, using what you wrote.</p><p class="mu">It contains everything you wrote on this page. If you mentioned how much you own, take that out first.</p><button data-a="copy">Copy the question</button><details><summary>Read it first</summary><textarea id="ptext" rows="12" readonly aria-label="The question for Claude">${esc(prompt(c))}</textarea></details></section>
    <section class="card"><h3>2. Ask Claude</h3><p>Paste it into a new chat, then copy the whole answer.</p><a class="btn quiet" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude</a></section>
    <section class="card"><h3>3. Paste the answer</h3>${area('ans', 'Claude’s answer', ch.draft, 'Paste it here', 6)}
    ${mismatch ? `<div class="warnbox" role="alert"><p>${esc(mismatch)}</p><button class="quiet" data-a="saveans" data-force="1">Save it here anyway</button></div>` : ''}<button data-a="saveans">Save the answer</button><p class="mu">It never changes your ratings. That is up to you.</p></section>
    ${log ? `<section class="card"><h3>Your side</h3>${mine}${Object.keys(BARS).map(k => { const l = rated(c, k); return `<p><b>${BARS[k].name}: ${l.r}.</b> ${esc(l.why)}</p>`; }).join('')}</section>${log}` : ''}`;
}

function stepView(c, s) {
  const i = STEPS.indexOf(s), prev = STEPS[i - 1], next = STEPS[i + 1];
  let h;
  if (s.id === 'how') h = `<section class="card">${area('how', 'In your own words', c.how, 'Who pays it, for what, and why do they come back?', 7)}<p class="mu">Saves as you type. If you can’t explain it to a golden retriever, don’t own it.</p></section>`;
  else if (s.id === 'nums') h = numsView(c);
  else if (s.id === 'wrong') h = `<section class="card">${area('wrong', 'I would change my mind if', c.wrong, 'Profit falls two years in a row.', 6)}<p class="mu">Saves as you type. Pick something you can check later.</p></section>`;
  else if (s.id === 'claude') h = claudeStep(c);
  else h = barStep(c, s.bar);
  return `<div class="sh"><span class="sec">Step ${i + 1} of ${STEPS.length}, ${esc(c.name)}</span><h2 tabindex="-1" id="steph">${esc(s.name)}</h2></div>${h}
    <nav class="pn" aria-label="Steps">${prev ? `<a class="btn quiet" href="#c/${esc(c.id)}/${prev.id}">Back</a>` : `<a class="btn quiet" href="#c/${esc(c.id)}">Overview</a>`}${next ? `<a class="btn" href="#c/${esc(c.id)}/${next.id}">Next: ${esc(next.name)}</a>` : `<a class="btn" href="#c/${esc(c.id)}">Finish</a>`}</nav>`;
}

function settingsView() {
  const t = S.set.theme || 'auto';
  return `<section class="card"><h2>Look</h2><div class="rate three" role="radiogroup" aria-label="Look">${[['auto', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, n]) => `<label><input type="radio" name="theme" value="${v}"${v === t ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></section>
    <section class="card"><h2>Backup</h2><p>Your research lives only in this browser on this device. Download a copy now and then.</p><button data-a="backup">Download a backup</button><label class="btn quiet file">Restore a backup<input type="file" id="imp" accept="application/json,.json"></label></section>
    <section class="card"><h2>Example</h2>${live().some(c => c.example) ? '<button class="quiet" data-a="clearex">Clear the example</button>' : '<button class="quiet" data-a="addex">Bring back the example</button>'}</section>
    <section class="card"><h2>Storage and problems</h2>${Guard.view()}<button class="g" data-a="clearlog">Clear the problem list</button></section>
    <p class="mu foot">A research notebook, not financial advice. It never places trades.</p>`;
}

let shown = '';
// Draws the current screen. Moving to another screen starts it at the top, with the reading position on its heading.
function R() {
  const r = route(), at = location.hash, moved = at !== shown;
  if (r.a === 'c' && !r.c) { location.replace('#'); return; }
  if (moved) mismatch = '';
  const view = r.a === 'add' ? addView() : r.a === 'settings' ? settingsView() : r.c ? (r.step ? stepView(r.c, r.step) : companyView(r.c)) : homeView();
  $('app').innerHTML = view;
  const up = r.c && r.step ? '#c/' + r.c.id : r.a ? '#' : '';
  $('back').hidden = !up; $('back').href = up || '#';
  $('gear').classList.toggle('on', r.a === 'settings');
  document.title = (r.c ? (r.step ? r.step.name + ', ' : '') + r.c.name + ' - ' : '') + 'Big Goldie';
  if (moved) { const first = shown === ''; shown = at || '#'; scrollTo(0, 0); if (!first) ($('steph') || $('app')).focus({ preventScroll: true }); }
}
// Applies the light or dark choice
function theme() {
  const t = S.set.theme || 'auto', dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
let toastT = 0, undo = null;
// A short message at the bottom, with Undo when there is something to take back
function toast(msg, back) {
  undo = back || null; $('toast').innerHTML = `<span>${esc(msg)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`;
  $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(hideToast, back ? 8000 : 4500);
}
function hideToast() { $('toast').classList.remove('on'); $('toast').innerHTML = ''; undo = null; }

// ---- The SEC service ----
// On this PC it runs beside the app (serve.mjs); the published app asks the copy on Cloudflare (service/functions/sec.js)
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), SEC = LOCAL ? './sec?' : 'https://big-goldie.pages.dev/sec?';
async function sec(q) {
  let r, d;
  try { r = await fetch(SEC + new URLSearchParams(q), { signal: AbortSignal.timeout(30000) }); d = await r.json(); }
  catch (e) { throw new Error(LOCAL ? 'Could not reach the number service. Check the connection and that Big Goldie’s small window is still open.' : 'Could not reach the number service. Check the connection, or type the numbers in instead.'); }
  if (!r.ok) throw new Error(d.error || 'The number service had a problem.');
  return d;
}
const cikOf = s => { const m = String(s).trim().match(/^(?:CIK)?\s*0*(\d{1,10})$/i); return m ? +m[1] : 0; };

// Fetches all nine figures and lines them up to be checked. Numbers already saved with the same value are left out.
async function fetchNums(c) {
  if (busy) return toast('Still fetching. One moment.');
  if (!c.cik) {
    const n = cikOf($('ncik').value); if (!n) { $('nerr').textContent = 'Type the company number first. It is digits only.'; return; }
    $('nerr').textContent = '';
    try { const co = await sec({ cik: n }); if (!confirm(`The SEC says that number is ${co.name}. Is that ${c.name}?`)) return; c.cik = n; touch(c); save(); }
    catch (e) { if ($('nerr')) $('nerr').textContent = e.message; return; }
  }
  busy = c.id; delete pending[c.id]; R();
  const got = {}, figs = Object.keys(FIGS); let n = 0, error = '';
  try {
    for (const f of figs) {
      if ($('busyline')) $('busyline').textContent = `Getting ${FIGS[f].name.toLowerCase()} (${++n} of ${figs.length}).`;
      const d = await sec({ cik: c.cik, fig: f }), k = FIGS[f].share ? 1e4 : 100;
      const rows = d.rows.map(r => ({ ...r, val: Math.round(r.val * k), ...(r.was === undefined ? {} : { was: Math.round(r.was * k) }) })).map(r => { const o = c.nums.find(x => x.fig === f && x.end === r.end); return o ? { ...r, old: o.val } : r; }).filter(r => r.old !== r.val);
      if (rows.length) got[f] = rows;
    }
  } catch (e) { error = e.message; }
  busy = null; pending[c.id] = { figs: got, error };
  if (route().c === c && route().step?.id === 'nums') { R(); if ($('confh')) $('confh').focus(); }
  if (error) toast(Object.keys(got).length ? 'Some figures could not be fetched: ' + error : error);
  else if (!Object.keys(got).length) toast('Nothing new: you already have these numbers.');
}

// Reads a typed amount exactly, digit by digit, into the app's whole units; null when it is not a number
function units(text, times, share) {
  const m = text.replace(/[$,\s]/g, '').match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!m || !(m[2] || m[3])) return null;
  const dec = (m[3] || '').slice(0, 12), n = BigInt(m[2] || '0') * 10n ** 12n + BigInt(dec.padEnd(12, '0') || '0'), all = n * BigInt(times) * (share ? 10000n : 100n);
  const v = Number((all + 5n * 10n ** 11n) / 10n ** 12n) * (m[1] ? -1 : 1);
  return Number.isSafeInteger(v) ? v : null;
}

// ---- Taps and typing ----
// Removes a company, leaving a marker so a later sync can tell "deleted" from "not here yet"
function remove(c, msg) { const at = c.at; c.deleted = true; touch(c); save(); toast(msg, () => { delete c.deleted; c.at = at; save(); R(); }); }

const ACTIONS = {
  undo() { const f = undo; hideToast(); if (f) f(); },
  term(b) { const [n, t] = TERMS[b.dataset.k]; $('dlgt').textContent = n; $('dlgp').textContent = t; $('dlg').showModal(); },
  clearex() { const ex = live().filter(c => c.example); ex.forEach(c => { c.deleted = true; touch(c); }); save(); R(); toast('Example cleared.', () => { ex.forEach(c => delete c.deleted); save(); R(); }); },
  addex() { S.companies = S.companies.filter(c => !c.example); S.companies.push(example()); save(); R(); toast('The example is back on the first screen.'); },
  clearlog() { Guard.clear(); R(); },
  delco(b, c) { remove(c, `Deleted ${c.name}.`); go(''); },
  fetch(b, c) { fetchNums(c); },
  // Saves the ticked numbers of one fetched figure, each with its filing and date
  savefig(b, c) {
    const f = b.dataset.f, p = pending[c.id], was = c.nums.slice(), rows = p.figs[f].filter(r => !r.off);
    for (const r of rows) { c.nums = c.nums.filter(n => !(n.fig === f && n.end === r.end)); c.nums.push({ id: newId(), fig: f, end: r.end, val: r.val, src: `SEC ${r.form}`, tag: r.tag, filed: r.filed, url: r.url, t: Date.now() }); }
    delete p.figs[f]; touch(c); save(); R(); ($('confh') || $('steph')).focus({ preventScroll: true }); scrollTo(0, 0);
    toast(rows.length ? `Saved ${rows.length} for ${FIGS[f].name.toLowerCase()}.` : 'Nothing was ticked, so nothing was saved.', rows.length ? () => { c.nums = was; touch(c); save(); R(); } : null);
  },
  skipfig(b, c) { delete pending[c.id].figs[b.dataset.f]; R(); ($('confh') || $('steph')).focus({ preventScroll: true }); scrollTo(0, 0); },
  delnum(b, c) { const was = c.nums; c.nums = c.nums.filter(n => n.id !== b.dataset.id); touch(c); save(); R(); toast('Number removed.', () => { c.nums = was; touch(c); save(); R(); }); },
  // Adds a dated rating to the record; the ones before it stay
  saverate(b, c) {
    const x = c.bars[b.dataset.k], why = x.why.trim(), last = x.log.at(-1);
    if (!x.r) return toast('Pick a rating first.');
    if (!why) { $('why').focus(); return toast('Say why first, even in one line.'); }
    if (last && last.r === x.r && last.why === why) return toast('That is already saved.');
    x.log.push({ t: Date.now(), r: x.r, why }); touch(c); save(); R();
    toast(allRated(c) && !c.challenge.log.length ? 'Saved. All five are rated, so Claude’s challenge is open.' : last ? 'Saved. Your earlier rating is kept below.' : 'Rating saved.');
  },
  async copy(b, c) {
    try { await navigator.clipboard.writeText(prompt(c)); toast('Copied. Paste it into a new Claude chat.'); }
    catch (e) { const t = $('ptext'); t.closest('details').open = true; t.focus(); t.select(); toast('Could not copy by itself. The text is selected, so copy it from here.'); }
  },
  saveans(b, c) {
    const ch = c.challenge, text = ch.draft.trim();
    if (!text) { $('ans').focus(); return toast('Paste the answer first.'); }
    if (!b.dataset.force) { mismatch = pasteProblem(c, text); if (mismatch) { R(); $('app').querySelector('.warnbox').scrollIntoView({ block: 'center' }); return; } }
    ch.log.push({ id: newId(), t: Date.now(), text, ...(b.dataset.force ? { forced: true } : {}) }); ch.draft = ''; mismatch = ''; touch(c); save(); R(); toast('Answer saved beside your ratings.');
  },
  delans(b, c) { const was = c.challenge.log; c.challenge.log = was.filter(l => l.id !== b.dataset.id); touch(c); save(); R(); toast('Answer deleted.', () => { c.challenge.log = was; touch(c); save(); R(); }); },
  backup() {
    flush(); const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
    a.href = u; a.download = `big-goldie-backup-${new Date().toLocaleDateString('sv-SE')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); toast('Backup downloaded.');
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a](b, route().c); });

// Everything typed goes straight into the data and saves by itself
document.addEventListener('input', e => {
  const c = route().c, t = e.target, s = route().step; if (!c) return;
  if (t.id === 'how' || t.id === 'wrong') c[t.id] = t.value;
  else if (t.id === 'why') { c.bars[s.bar].why = t.value; $('ratemsg').textContent = 'Draft kept. Save the rating to count it.'; }
  else if (t.dataset.div) c.div[t.dataset.div] = t.value;
  else if (t.id === 'ans') c.challenge.draft = t.value;
  else return;
  touch(c); soon();
});
document.addEventListener('change', e => {
  const t = e.target, { c, step } = route();
  if (t.name === 'theme') { S.set.theme = t.value; save(); theme(); }
  else if (t.name === 'rate' && c) { c.bars[step.bar].r = t.value; $('ratemsg').textContent = 'Draft kept. Save the rating to count it.'; touch(c); soon(); }
  else if (t.id === 'stage' && c) { c.stage = t.value; c.stages.push({ t: Date.now(), s: t.value }); touch(c); save(); R(); $('stage').focus(); }
  else if (t.id === 'nf') { $('nu').value = FIGS[t.value].share ? '1' : '1000000'; }
  else if (t.dataset.pick && c) pending[c.id].figs[$('app').querySelector('[data-a=savefig]').dataset.f][t.dataset.pick].off = !t.checked;
  else if (t.id === 'imp' && t.files[0]) restore(t);
});
// Replaces everything with a backup, after asking; a file that isn't one changes nothing
async function restore(t) {
  let d = null; try { d = JSON.parse(await t.files[0].text()); d = Array.isArray(d.companies) ? upgrade(d) : null; } catch (e) { d = null; }
  t.value = '';
  if (!d) return toast('That file is not a Big Goldie backup. Nothing was changed.');
  const n = d.companies.filter(c => !c.deleted).length;
  if (!confirm(`Replace everything on this device with this backup (${n} ${n === 1 ? 'company' : 'companies'})?`)) return;
  const was = S; S = d; pending = {}; save(); theme(); R(); toast('Backup restored.', () => { S = was; save(); theme(); R(); });
}
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'numForm') {
    const c = route().c, f = $('nf').value, val = units($('nv').value, $('nu').value, FIGS[f].share), end = $('nd').value, src = $('ns').value.trim();
    if (val === null) { $('tyerr').textContent = 'That amount is not a number. Use digits, with a minus sign for a loss.'; return; }
    if (!src) { $('tyerr').textContent = 'Every number needs a source.'; return; }
    if (end > new Date().toLocaleDateString('sv-SE')) { $('tyerr').textContent = 'That year has not ended yet.'; return; }
    const was = c.nums.slice(), old = c.nums.find(n => n.fig === f && n.end === end);
    c.nums = c.nums.filter(n => n !== old); c.nums.push({ id: newId(), fig: f, end, val, src, t: Date.now() }); touch(c); save(); R(); $('typed').open = true; $('nf').value = f; $('nu').value = FIGS[f].share ? '1' : '1000000'; $('nf').focus();
    toast(`${old ? 'Replaced' : 'Saved'}: ${FIGS[f].name}, ${money(val, f)}.`, () => { c.nums = was; touch(c); save(); R(); });
  }
  if (e.target.id === 'addForm') {
    let name = $('aname').value.trim(), tk = $('atk').value.trim().toUpperCase(), cik = 0;
    const err = m => { if ($('aerr')) $('aerr').textContent = m; if ($('abtn')) $('abtn').disabled = false; };
    err('');
    if ($('acik').value.trim() && !(cik = cikOf($('acik').value))) return err('The SEC company number is digits only.');
    if (!name && !tk && !cik) return err('Fill in a name, a ticker or an SEC company number.');
    // A company that is already here opens instead of being added twice
    const twin = () => { const t = live().find(c => (cik && c.cik === cik) || (tk && c.tk === tk)); if (t) { toast(`${t.name} is already here.`); go('c/' + t.id); } return t; };
    if (twin()) return;
    // The SEC fills in what was left empty, when it can
    if (cik ? !name || !tk : !!tk) {
      $('abtn').disabled = true;
      try { const co = await sec(cik ? { cik } : { ticker: tk }); if (cik || !name) { name = name || co.name; tk = tk || co.ticker; } cik = co.cik; }
      catch (x) { if (!name) return err(x.message + ' Or type a name to add it without the SEC.'); }
      if (!$('addForm')) return;
    }
    if (twin()) return;
    const c = blank(name, tk, cik); S.companies.push(c); save(); location.replace('#c/' + c.id);
  }
});
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
addEventListener('hashchange', () => { flush(); R(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

load(); theme(); R();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => Guard.note('service worker: ' + e.message));
// Someone with saved data is asked to keep it now; a new person after their first save
(fresh ? Guard.check() : Guard.keep()).then(() => { if (route().a === 'settings') R(); });
