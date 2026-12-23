// Walks the research phase on a phone-sized screen with real touches and a made-up SEC: first run, add, fetch and
// confirm numbers, five ratings, the challenge, wrong-company pastes, bad saves, backup, offline.
//   node claude/check-goldie.mjs [folder for screenshots]      ends in GOLDIE OK or GOLDIE FAILED
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { start } from '../serve.mjs'; import { makeSec } from '../service/sec.mjs'; import { openPhone, sleep } from './browser.mjs';
const SHOTS = process.argv[2]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0, n = 0; const ok = (name, v, info = '') => { n++; if (!v) { bad++; console.log('FAIL', name, info); } };

// A made-up SEC with the awkward cases: quarters mixed in, a corrected year, a label change, a missing figure
const yr = (y, val, x = {}) => ({ start: `${y}-01-01`, end: `${y}-12-31`, val, form: '10-K', filed: `${y + 1}-02-20`, accn: `0000000042-${y - 1999}-000001`, ...x });
const FACTS = {
  NetIncomeLoss: ['USD', [2020, 2021, 2022, 2023, 2024, 2025].map((y, i) => yr(y, (i + 1) * 1e9)).concat(yr(2025, 7, { start: '2025-10-01' }), yr(2025, 8, { form: '10-Q' }))],
  Revenues: ['USD', [2021, 2022, 2023].map(y => yr(y, y * 1e6))],
  RevenueFromContractWithCustomerExcludingAssessedTax: ['USD', [yr(2023, 1), yr(2024, 5e9), yr(2025, 4e9), yr(2024, 5.5e9, { filed: '2026-02-20', accn: '0000000042-26-000001' })]],
  EarningsPerShareDiluted: ['USD/shares', [2021, 2022, 2023, 2024, 2025].map(y => yr(y, y === 2025 ? 2.5 : 2))],
  CommonStockDividendsPerShareCashPaid: ['USD/shares', [2024, 2025].map(y => yr(y, 1.3344))],
  StockholdersEquity: ['USD', [2024, 2025].map(y => ({ ...yr(y, 9e9), start: undefined })).concat({ ...yr(2025, 1), start: undefined, end: '2025-09-30' })]
};
let down = false, asked = [];
const getter = async url => {
  asked.push(url); if (down) throw new Error('offline');
  const j = o => ({ ok: true, status: 200, json: async () => o });
  if (url.includes('/submissions/')) return url.includes('0000000042') ? j({ name: 'TESTBURGER INC', tickers: ['TBRG'] }) : { ok: false, status: 404 };
  if (url.endsWith('company_tickers.json')) return j({ 0: { cik_str: 42, ticker: 'TBRG', title: 'TESTBURGER INC' } });
  const f = FACTS[url.match(/us-gaap\/(\w+)/)[1]]; return f ? j({ units: { [f[0]]: f[1] } }) : { ok: false, status: 404 };
};
// The service on its own
{
  const s = makeSec({ getter }), q = async o => s(new URLSearchParams(o));
  const rev = (await q({ cik: 42, fig: 'revenue' })).body.rows;
  ok('five years, newest label first, gaps filled', rev.map(r => r.val).join() === '2021000000,2022000000,1,5500000000,4000000000', JSON.stringify(rev));
  ok('corrected number says what it was', rev[3].was === 5e9 && rev[3].filed === '2026-02-20');
  ok('quarters and quarterly reports ignored', (await q({ cik: 42, fig: 'profit' })).body.rows.at(-1).val === 6e9);
  ok('mid-year balance ignored', (await q({ cik: 42, fig: 'equity' })).body.rows.length === 2);
  ok('only listed figures', (await q({ cik: 42, fig: 'constructor' })).status === 400 && (await q({ cik: '../x' })).status === 400);
  ok('no ticker lookup without a contact', (await q({ ticker: 'TBRG' })).status === 501);
  ok('ticker lookup with a contact', (await makeSec({ getter, contact: 'x' })(new URLSearchParams({ ticker: 'tbrg' }))).body.cik === 42);
  asked = []; await q({ cik: 42, fig: 'profit' }); ok('asks the SEC once a day', asked.length === 0);
  const s2 = makeSec({ getter }); down = true; const e = await s2(new URLSearchParams({ cik: 42 })); down = false;
  ok('a failure is said and not remembered', e.status === 502 && (await s2(new URLSearchParams({ cik: 42 }))).status === 200);
}
const PORT = 8794, URL0 = `http://localhost:${PORT}/`, server = await start({ port: PORT, sec: makeSec({ getter }) });
ok('server hides other files', (await fetch(URL0 + 'service/contact.txt')).status === 404 && (await fetch(URL0 + '..%2f..%2fCLAUDE.md')).status === 404);
const p = await openPhone(), { ev, tap, type, until, goto } = p;
const S = x => ev(`JSON.parse(localStorage['goldie-v1']).companies.filter(c=>!c.deleted&&!c.example)[0]${x}`), text = () => ev('document.body.innerText'), hash = h => ev(`location.hash=${JSON.stringify(h)};new Promise(r=>setTimeout(r,120))`);
// Looks at the screen for things a phone user would hit, at two widths
async function look(name) {
  for (const w of [412, 320]) {
    await p.size(w, 915); await sleep(60);
    const r = await ev(`(()=>{const out=[],vis=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>1&&b.height>1&&s.visibility!='hidden'&&e.checkVisibility()};
      for(const e of document.querySelectorAll('button,a,input,select,textarea,summary')){if(!vis(e))continue;const b=(e.closest('label')||e).getBoundingClientRect();if((b.height<47.5||b.width<47.5)&&!(e.tagName=='A'&&e.closest('p,td')))out.push('small '+Math.round(b.width)+'x'+Math.round(b.height)+' '+e.outerHTML.slice(0,60))}
      for(const e of document.querySelectorAll('main *,header *')){if(!vis(e)||e.closest('.vh'))continue;const b=e.getBoundingClientRect();if(b.right>innerWidth+1||b.left<-1)out.push('off the edge '+e.outerHTML.slice(0,60));if(e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&parseFloat(getComputedStyle(e).fontSize)<12)out.push('tiny text '+e.outerHTML.slice(0,60))}
      return out.slice(0,5)})()`);
    ok(`${name} at ${w}`, !r.length, r.join('\n     '));
    if (SHOTS) await p.shot(path.join(SHOTS, `${name}-${w}.png`));
  }
  if (SHOTS) { await p.size(412, 915); await p.scheme(true); await sleep(60); await p.shot(path.join(SHOTS, `${name}-dark.png`)); await p.scheme(false); }
  await p.size(412, 915);
}
try {
  // First run
  await goto(URL0); await until(`document.querySelector('.intro')`);
  ok('first open saves nothing', !(await ev(`localStorage['goldie-v1']||''`)));
  const turn = () => ev(`getComputedStyle(document.querySelector('.top .logo')).transform`), t0 = await turn(); let turned = false; for (let i = 0; i < 30 && !turned; i++) { await sleep(100); turned = t0 !== await turn(); } ok('logo turns', turned);   // up to 3 s, for a busy PC
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); ok('logo still with reduced motion', (await turn()) === 'none'); await p.scheme(false);
  await look('home-first');
  await tap('.co'); ok('example opens, finished', (await text()).includes('9 of 9 done')); await look('company-example');
  // Add by SEC number
  await hash('add'); await look('add');
  await tap('#abtn'); ok('empty add explains', (await text()).includes('Fill in a name'));
  await type('#acik', '999'); await tap('#abtn'); await until(`document.getElementById('aerr').textContent.includes('no company')`);
  await ev(`document.getElementById('acik').value=''`); await type('#acik', 'CIK0000000042'); await tap('#abtn'); await until(`location.hash.startsWith('#c/')`);
  const id = await S('.id'); ok('name and ticker filled in', (await S('.name')) === 'TESTBURGER INC' && (await S('.tk')) === 'TBRG');
  // Step 1, typing saves by itself
  await tap('.btn.big'); await type('#how', 'Sells burgers <b>& fries</b>'); await sleep(450); ok('typing saves', (await S('.how')) === 'Sells burgers <b>& fries</b>');
  await look('step-how');
  // Step 2, fetch and confirm
  await tap('.pn .btn:last-child'); await look('step-nums-empty'); await tap('[data-a=fetch]'); await until(`document.querySelector('[data-a=savefig]')`);
  ok('nothing saved before confirming', (await S('.nums.length')) === 0); ok('label change is flagged', (await text()).includes('changed how it labels'));
  await look('step-nums-confirm');
  await tap('.picks li:nth-child(3) label'); await tap('[data-a=savefig]');
  ok('ticked numbers only, in cents, with source', (await S('.nums.length')) === 4 && (await S('.nums[3].val')) === 4e11 && /sec\.gov/.test(await S('.nums[3].url')) && (await S('.nums[3].filed')) === '2026-02-20');
  await tap('[data-a=savefig]'); await tap('[data-a=skipfig]');
  await tap('[data-a=savefig]'); ok('per share kept exactly', (await S(`.nums.filter(n=>n.fig=='dps')[0].val`)) === 13344); await tap('[data-a=savefig]');
  ok('skipped figure not saved', !(await S(`.nums.some(n=>n.fig=='eps')`)));
  await tap('.fig summary'); const tr = await text(); ok('trend sentence', tr.includes('Revenue went up: $2.02 billion to $4 billion over 4 years, up 98%. It fell once along the way.'), tr.match(/Revenue went[^\n]*/));
  await tap('#typed summary'); await look('step-nums-saved');
  const typed = (f, d, v, u) => ev(`nf.value='${f}';nd.value='${d}';nv.value='${v}';nu.value='${u}';ns.value='Report, page 4';document.querySelector('#numForm button').click()`);
  await typed('eps', '2025-12-31', 'abc', '1'); ok('bad amount refused', (await text()).includes('not a number'));
  await typed('eps', '2025-12-31', '2.50', '1'); await typed('opcash', '2025-12-31', '1,234.56', '1000000'); await typed('capex', '2025-12-31', '234.56', '1000000'); await typed('divpaid', '2025-12-31', '.5', '1000000000');
  ok('typed numbers exact', (await S(`.nums.find(n=>n.fig=='opcash').val`)) === 123456000000 && (await S(`.nums.find(n=>n.fig=='divpaid').val`)) === 5e10);
  // Claude's challenge is locked until five ratings have reasons
  await hash(`c/${id}/claude`); ok('challenge locked', !(await ev(`!!document.querySelector('[data-a=copy]')`)) && (await text()).includes('You go first')); await look('step-claude-locked');
  await hash(`c/${id}/dividend`); const dv = await text(); ok('dividend sums', dv.includes('53% ($1.3344 of $2.50 a share') && dv.includes('50% ($500 million of $1 billion'), dv.match(/Your numbers say[^\n]*/g)); await look('step-dividend');
  for (const k of ['business', 'debt', 'dividend', 'price', 'risks']) {
    await hash(`c/${id}/${k}`); await tap(`.rate label:nth-child(${k === 'risks' ? 3 : 1})`); await tap('[data-a=saverate]');
    if (k === 'business') ok('no reason, no rating', (await S('.bars.business.log.length')) === 0);
    await type('#why', `reason for ${k}`); await tap('[data-a=saverate]');
  }
  await hash(`c/${id}/business`); await tap('.rate label:nth-child(2)'); await tap('[data-a=saverate]');
  ok('old rating kept with its date', (await S(`.bars.business.log.map(l=>l.r).join()`)) === 'Strong,OK' && (await text()).includes('Earlier ratings (1)')); await look('step-business');
  // The challenge
  await hash(`c/${id}/claude`); await look('step-claude'); const code = await S('.challenge.code'), q = await ev(`document.getElementById('ptext').value`);
  ok('question has code, ratings, numbers', q.includes('Check code ' + code) && q.includes('Risks (strong means low risk): Weak. reason for risks') && q.includes('Dividends per share: 2024-12 $1.3344'), q);
  await p.send('Browser.grantPermissions', { origin: URL0.slice(0, -1), permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }); await tap('[data-a=copy]'); await sleep(150); ok('copy', (await ev('navigator.clipboard.readText()')).replace(/\r/g, '') === q);
  const exCode = await ev(`JSON.parse(localStorage['goldie-v1']).companies.find(c=>c.example).challenge.code`), put = v => ev(`(()=>{const a=document.getElementById('ans');a.value=${JSON.stringify(v)};a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.card > [data-a=saveans]').click()})()`);
  await put(`Check code ${exCode}\nBad`); ok('wrong company caught', (await text()).includes('looks like the answer for Coca-Cola') && (await S('.challenge.log.length')) === 0); await look('step-claude-mismatch');
  await put('no code at all'); ok('missing code caught', (await text()).includes('check code, so it may') && (await S('.challenge.log.length')) === 0);
  await put(`Check code ${code}\n<img src=x onerror="window.hacked=1"> too pricey`); await sleep(200);
  ok('right answer saved as plain text', (await S('.challenge.log.length')) === 1 && !(await ev('window.hacked')) && (await text()).includes('<img src=x'));
  ok('answer never changes ratings', (await S('.bars.business.r')) === 'OK'); await look('step-claude-done');
  await hash(`c/${id}/wrong`); await type('#wrong', 'Profit falls'); await hash(`c/${id}`); ok('leaving a step saves at once', (await S('.wrong')) === 'Profit falls' && (await text()).includes('9 of 9 done')); await look('company-done');
  // Coming back, Back button, second tab, delete and undo
  await ev(`history.back();new Promise(r=>setTimeout(r,200))`); ok('Back goes one screen back', (await ev('location.hash')).endsWith('/wrong'));
  await goto(URL0); await until(`document.querySelector('.co')`); ok('all kept after reopening', (await text()).includes('9 of 9 steps done')); await look('home');
  await hash(`c/${id}`); await tap('[data-a=delco]'); ok('deleted', !(await text()).includes('TESTBURGER INC\n')); await tap('#toast button'); ok('undo brings it back', (await S('.name')) === 'TESTBURGER INC');
  await hash('add'); await type('#atk', 'tbrg'); await tap('#abtn'); await until(`location.hash.startsWith('#c/')`); ok('same company not added twice', (await ev(`JSON.parse(localStorage['goldie-v1']).companies.length`)) === 2);
  await hash('settings'); await look('settings');
  // The four looks. Day/Night is checked at each side of 6 AM and 6 PM, and its timer at the change
  const at = (h, m = 0) => ev(`(()=>{const D=window.RealDate=window.RealDate||Date,t=new D(2026,11,23,${h},${m}).getTime();window.Date=class extends D{constructor(...a){a.length?super(...a):super(t)}static now(){return t}};theme();const r=document.documentElement.dataset.theme;window.Date=D;return r})()`);
  const looks = await ev(`[...document.querySelectorAll('[name=theme]')].map(x=>x.value).join()`); ok('four looks, Auto first', looks === 'system,daynight,light,dark' && await ev(`document.querySelector('[name=theme]').checked`), looks);
  const pickLook = v => ev(`document.querySelector('[name=theme][value=${v}]').click()`);
  await tap('.rate label:nth-child(2)'); ok('Day/Night is saved', (await ev(`JSON.parse(localStorage['goldie-v1']).set.theme`)) === 'daynight');
  const day = []; for (const [h, m] of [[5, 59], [6, 0], [17, 59], [18, 0], [23, 0]]) day.push(await at(h, m)); ok('dark from 6 PM to 6 AM', day.join() === 'dark,light,light,dark,dark', day.join());
  const wait = await ev(`(()=>{const o=setTimeout,D=Date,t=new D(2026,11,23,17,59).getTime();let w;window.setTimeout=(f,ms)=>{w=[f===theme,Math.round(ms/1000)];return 0};window.Date=class extends D{constructor(...a){a.length?super(...a):super(t)}};theme();window.setTimeout=o;window.Date=D;theme();return w.join()})()`); ok('switches by itself at 6 PM', wait === 'true,61', wait);
  await p.scheme(true); await pickLook('light'); ok('Light stays light', (await ev('document.documentElement.dataset.theme')) === 'light'); await pickLook('system'); ok('Auto follows the device', (await ev('document.documentElement.dataset.theme')) === 'dark'); await p.scheme(false);
  // Sync card, a half-typed email, a copy from another device, and one that is not ours
  await type('.cs-f input[type=email]', 'a@b'); await ev('syncCard()'); ok('half-typed email stays', (await ev(`document.querySelector('.cs-f input').value`)) === 'a@b');
  ok('sync brings another copy', await ev(`(()=>{const was=JSON.stringify(S),d=JSON.parse(was);d.companies[1].name='SYNCED';applySync(d);const got=JSON.parse(localStorage['goldie-v1']).companies[1].name;applySync(JSON.parse(was));return got==='SYNCED'})()`));
  ok('sync refuses other data', await ev(`(()=>{const was=localStorage['goldie-v1'];try{applySync({weeks:{}});return false}catch(e){return localStorage['goldie-v1']===was}})()`));
  ok('a save is noted for sync', await ev(`(()=>{S.set.x=1;save();delete S.set.x;save();return JSON.parse(localStorage['goldie-v1:cloud']).dirty===true})()`));
  // Another window's save is picked up, not written over
  await ev(`(()=>{const d=JSON.parse(localStorage['goldie-v1']);d.companies[1].wrong='from the other window';localStorage['goldie-v1']=JSON.stringify(d);dispatchEvent(new StorageEvent('storage',{key:'goldie-v1',newValue:localStorage['goldie-v1']}))})()`); ok('other window is not overwritten', (await ev('save(),S.companies[1].wrong')) === 'from the other window');
  // Backup by download, then erase and undo
  await p.send('Browser.setDownloadBehavior', { behavior: 'deny' }); await tap('[data-a=backup]'); ok('last backup is dated', (await text()).includes('Last backup: '));
  await tap('[data-a=erase]'); await look('ask'); await tap('#ask .quiet'); ok('erase can be cancelled', (await S('.name')) === 'TESTBURGER INC');
  await tap('[data-a=erase]'); await tap('#asky'); ok('erased', !(await text()).includes('TESTBURGER')); await tap('#toast button'); ok('erase can be undone', (await S('.name')) === 'TESTBURGER INC'); await hash('settings');
  // The first screen is there before the app's own code runs
  await hash(''); await sleep(800); ok('first screen kept for next open', await ev(`JSON.parse(localStorage['goldie-v1-snap']).h.app.includes('TESTBURGER')`)); await hash('settings');
  // Backups: a wrong file changes nothing, a real one restores
  const before = await ev(`localStorage['goldie-v1']`), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'goldie-bk-'));
  const { root } = await p.send('DOM.getDocument'), pick = async (name, body) => { fs.writeFileSync(path.join(tmp, name), body); const { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#imp' }); await p.send('DOM.setFileInputFiles', { nodeId, files: [path.join(tmp, name)] }); await sleep(300); };
  await pick('bad.json', '{"items":[1]}'); ok('wrong file refused', (await ev(`localStorage['goldie-v1']`)) === before && (await text()).includes('not a Big Goldie backup'));
  const one = JSON.parse(before); one.companies = one.companies.slice(1); one.companies[0].name = 'FROM BACKUP'; await pick('good.json', JSON.stringify(one)); ok('restore asks first', (await S('.name')) !== 'FROM BACKUP'); await tap('#asky'); ok('backup restored', (await S('.name')) === 'FROM BACKUP');
  fs.rmSync(tmp, { recursive: true });
  // Saves of the wrong shape never blank the app, and are kept aside. The app is closed first so it cannot save over them.
  for (const raw of ['{broken', '[]', '5', '{"v":1,"companies":"x"}', '{"v":1,"companies":[null,{},{"id":"z","nums":[{"fig":"constructor"}],"bars":{"business":{"log":[{"r":"Great"}]}},"challenge":5}]}']) {
    await goto(URL0 + 'manifest.webmanifest'); await ev(`localStorage.clear();localStorage['goldie-v1']=${JSON.stringify(raw)}`); await goto(URL0); await until(`document.querySelector('#app').children.length`);
    const aside = await ev(`Object.entries(localStorage).some(([k,v])=>k.includes('unreadable')&&v===${JSON.stringify(raw)})`); ok('bad save: ' + raw.slice(0, 30), aside || raw.includes('null'));
    if (raw.includes('null')) { await hash('c/z/business'); ok('odd company still opens', (await text()).includes('Your rating')); }
  }
  // The old made-up example becomes Coca-Cola on update; an edited one is kept, a cleared one stays cleared
  const v1 = JSON.stringify(Object.values(JSON.parse(fs.readFileSync(new URL('./fixtures/v1-example.json', import.meta.url), 'utf8'))).map(x => { try { return JSON.parse(x); } catch (e) {} }).find(x => x && x.companies));
  for (const [what, edit, want] of [['untouched', () => {}, 'Coca-Cola'], ['edited', c => { c.at += 60000; }, 'Coca-Cola,Golden Biscuit Company'], ['cleared', c => { c.deleted = true; }, '']]) {
    const d = JSON.parse(v1), old = d.companies.find(c => c.example); old.at = old.nums[0].t; edit(old);
    await goto(URL0 + 'manifest.webmanifest'); await ev(`localStorage.clear();localStorage['goldie-v1']=${JSON.stringify(JSON.stringify(d))}`); await goto(URL0); await until(`document.querySelector('#app').children.length`); await goto(URL0 + 'manifest.webmanifest'); await goto(URL0); await until(`document.querySelector('#app').children.length`);
    const got = await ev(`JSON.parse(localStorage['goldie-v1']).companies.filter(c=>!c.deleted&&(c.name==='Coca-Cola'||c.name.startsWith('Golden'))).map(c=>c.name).sort().join()`); ok('old example, ' + what, got === want, got);
  }
  await ev(`localStorage.clear()`); await goto(URL0); await until(`document.querySelector('.co')`); await tap('.co'); const ko = (await ev('location.hash')).slice(1);
  for (const s of ['how', 'nums', 'dividend', 'price', 'risks', 'wrong', 'claude']) { await hash(ko + '/' + s); await look('example-' + s); }
  await hash(ko + '/dividend'); ok('the example sums agree with its words', (await text()).includes('Your numbers say 67%') && (await text()).includes('Your numbers say 166%')); await hash('');
  // Offline
  await ev('navigator.serviceWorker.ready.then(()=>1)'); await sleep(500); await new Promise(r => { server.close(r); server.closeAllConnections(); });
  await goto(URL0); await until(`document.querySelector('.co')`); ok('opens with no connection', await ev(`document.fonts.load('600 20px Fredoka').then(f=>f.length>0)`));
  await tap('.co'); await hash((await ev('location.hash')).slice(1) + '/nums'); ok('numbers open with no connection', (await text()).includes('Saved numbers')); ok('no script errors', !p.errors.length, p.errors.join('\n'));
} catch (e) { bad++; console.log('STOPPED', e.message); if (SHOTS) await p.shot(path.join(SHOTS, 'stopped.png')); }
console.log(`${n} checks, ${bad} failed\n${bad ? 'GOLDIE FAILED' : 'GOLDIE OK'}`); p.close(); process.exit(bad ? 1 : 0);
