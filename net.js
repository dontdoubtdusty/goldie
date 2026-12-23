// Shared by every Big app's sw.js, loaded with importScripts('net.js'). Master: claude/kit/mobile/shared/net.js in the
// GitHub root; change the master, then copy it whole into every app.
//
// Network first, but never wait long: the request goes to the internet, and if no answer has come after 1.5 seconds
// the last saved copy is shown instead. The internet answer still arrives in the background and is saved, so the next
// open has it. With a good signal the internet answers first, so a new version still shows at once.
const NET_WAIT = 1500;

// Answer one fetch event: the internet if it answers within NET_WAIT, otherwise the saved copy (if there is one).
// cache: this app's cache name. match: options for caches.match (Big Punchy passes {ignoreSearch:true}).
function netFirst(e, cache, match) {
  const r = e.request;
  // The saved copy of this request; a page with no copy of its own falls back to the app's start page
  const saved = () => caches.match(r, match).then(m => m || (r.mode === 'navigate' ? caches.match('./', match) : undefined));
  // The internet answer; a good one is saved for next time
  const net = fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(cache).then(k => k.put(r, c)).catch(() => {})); }
    return res;
  });
  // Keep the worker alive until the internet answer is in, even after the saved copy was shown
  e.waitUntil(net.then(() => {}, () => {}));
  return new Promise(done => {
    let over = false;
    const give = x => { if (!over) { over = true; done(x); } };
    // The internet answered: use it. It failed (no connection): use the saved copy, or a network error.
    net.then(give, () => saved().then(m => give(m || Response.error()), () => give(Response.error())));
    // Still waiting after NET_WAIT: use the saved copy if there is one, otherwise keep waiting for the internet
    setTimeout(() => saved().then(m => { if (m) give(m); }, () => {}), NET_WAIT);
  });
}
