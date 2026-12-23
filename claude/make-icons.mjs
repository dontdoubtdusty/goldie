// Draws PNG icons from an SVG. Goldie's own by default; name others as file=size.
//   node claude/make-icons.mjs <icon.svg> [../cleaning/icon-192.png=192 ...]
import fs from 'node:fs'; import { openPhone } from './browser.mjs';
const b64 = fs.readFileSync(process.argv[2]).toString('base64'), p = await openPhone({ port: 9346 });
const own = ['goldie-192.png=192', 'goldie-512.png=512', 'goldie-apple-180.png=180'], asked = process.argv.slice(3);
for (const [n, s] of (asked.length ? asked : own).map(a => a.split('='))) {
  const d = await p.ev(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${b64}';await i.decode();const c=document.createElement('canvas');c.width=c.height=${s};c.getContext('2d').drawImage(i,0,0,${s},${s});return c.toDataURL('image/png').split(',')[1]})()`);
  fs.writeFileSync(asked.length ? n : new URL('../' + n, import.meta.url), Buffer.from(d, 'base64'));
}
p.close(); process.exit(0);
