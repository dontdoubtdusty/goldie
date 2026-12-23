// Cloudflare Pages Function: the SEC number service for the published app, at https://big-goldie.pages.dev/sec
// Setup: Cloudflare, Workers & Pages, Create, Pages, import this repo; project name big-goldie, root directory service,
// output directory public, no build command. Optional secret SEC_CONTACT: the contact email the SEC wants for ticker lookup.
import { makeSec } from '../sec.mjs';

// Only the app's own pages may read the answers in a browser
const APPS = ['https://dontdoubtdusty.github.io', 'http://localhost:8793'];
// Cloudflare keeps the SEC's good answers for a day, so the SEC is asked as little as possible
const getter = (url, o) => fetch(url, { ...o, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, 404: 3600, '400-403': 0, '405-599': 0 } } });
let sec;

export async function onRequestGet({ request, env }) {
  sec = sec || makeSec({ contact: env.SEC_CONTACT || '', getter });
  const a = await sec(new URL(request.url).searchParams), from = request.headers.get('origin');
  return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': a.status === 200 ? 'public, max-age=3600' : 'no-store', vary: 'origin', ...(APPS.includes(from) ? { 'access-control-allow-origin': from } : {}) } });
}
