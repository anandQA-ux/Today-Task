// Builds public/privacy.html, the public address that Play Console asks for.
import { readFileSync, writeFileSync } from 'node:fs';
const p = JSON.parse(readFileSync('src/lib/privacy.json', 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
writeFileSync('public/privacy.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:42rem;margin:2rem auto;padding:0 1rem;line-height:1.6}</style></head>
<body><h1>${esc(p.title)}</h1><p>Last updated ${esc(p.updated)}</p>
${p.sections.map(([h, t]) => `<h2>${esc(h)}</h2><p>${esc(t)}</p>`).join('\n')}
<p>Developer: ${esc(p.developer)}<br>Contact: ${esc(p.contact)}</p></body></html>
`);
