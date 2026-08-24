/**
 * Builds Hirad-Fazeli-CV.pdf — the full CV in the site's own theme.
 *
 * Deliberately standalone: it reads src/data/profile.ts directly and renders its
 * own HTML, so nothing here becomes a published route. A page under src/pages/
 * would end up on the live site on the next deploy, which is not what a CV file
 * is for.
 *
 * Uses the parchment side of the palette rather than the dark one. It is the same
 * brand — Caslon, brass, ink on cream — but a near-black A4 page is unusable the
 * moment anyone prints it, and CVs get printed.
 *
 * Run with `npm run cv:pdf`.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  LANGUAGES,
  PERSON,
  PROJECTS,
  SKILLS,
} from '../src/data/profile.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outPdf = resolve(root, 'Hirad-Fazeli-CV.pdf');
const buildDir = resolve(root, '.cv-build');
mkdirSync(buildDir, { recursive: true });

/* --------------------------------------------------------------- assets */

const b64 = (p) => readFileSync(resolve(root, p)).toString('base64');

// Fonts are embedded so the PDF is byte-for-byte reproducible and carries the
// brand faces even on a machine that has none of them installed.
const FONTS = {
  caslon: 'node_modules/@fontsource/libre-caslon-display/files/libre-caslon-display-latin-400-normal.woff2',
  inter: 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  mono: 'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
};

for (const [name, p] of Object.entries(FONTS)) {
  if (!existsSync(resolve(root, p))) {
    console.error(`Missing font for ${name}: ${p}\nRun \`npm install\` first.`);
    process.exit(1);
  }
}

const photo = b64('src/assets/hiradfazeli.png');

/* ----------------------------------------------------------------- html */

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const num = (i) => String(i + 1).padStart(2, '0');
// A CV shows where something lives, not a copy-pasteable link. Long query
// strings (YouTube playlist ids) wrapped onto two lines and read as noise, so
// anything overlong collapses to its domain.
const host = (u) => {
  const full = u.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return full.length > 38 ? full.split('/')[0] : full;
};

// The grid fills row by row, so order here IS the visual pairing. Email sits
// beside Based-in, and the two phone numbers share a row rather than landing
// diagonally opposite each other, which read as a mistake.
const contactRows = [
  `<li><span class="k">Email</span><a href="mailto:${PERSON.email}">${PERSON.email}</a></li>`,
  `<li><span class="k">Based in</span><span>${esc(PERSON.location.display)}</span></li>`,
  ...PERSON.phones.map(
    (p) => `<li><span class="k">${esc(p.label)}</span><a href="tel:${p.href}">${esc(p.display)}</a></li>`,
  ),
  ...PERSON.links.map(
    (l) => `<li><span class="k">${esc(l.label)}</span><a href="${l.url}">${esc(l.handle)}</a></li>`,
  ),
].join('');

const workRows = PROJECTS.map(
  (p, i) => `
  <article class="entry">
    <div class="meta"><span class="num">${num(i)}</span><span class="mono">${esc(p.period)}</span></div>
    <div class="body">
      <h3>${esc(p.name)}</h3>
      <p class="org">${esc(p.role)}</p>
      <p class="text">${esc(p.blurb)}</p>
      <p class="tags mono">${esc(p.tags.join(' · '))}${
        p.href ? ` &mdash; <span class="url">${esc(host(p.href))}</span>` : ''
      }</p>
    </div>
  </article>`,
).join('');

const expRows = EXPERIENCE.map(
  (r) => `
  <article class="entry">
    <div class="meta"><span class="mono">${esc(r.start)} — ${esc(r.end)}</span>${
      r.current ? '<span class="mono now">Current</span>' : ''
    }</div>
    <div class="body">
      <h3>${esc(r.title)}</h3>
      <p class="org">${[r.org, r.location].filter(Boolean).map(esc).join(' · ')}</p>
      <ul class="points">${r.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
    </div>
  </article>`,
).join('');

const skillCols = SKILLS.map(
  (g) => `
  <div class="col">
    <h3 class="colh">${esc(g.group)}</h3>
    <ul class="plain">${g.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  </div>`,
).join('');

const certRows = CERTIFICATIONS.map(
  (c) => `
  <article class="entry tight">
    <div class="meta"><span class="mono">${esc(c.earned)}</span></div>
    <div class="body">
      <h3 class="cert">${esc(c.name)}${c.identifier ? `<span class="mono accent"> · ${esc(c.identifier)}</span>` : ''}</h3>
      <p class="org">${esc(c.issuer)}${
        c.expires ? `<span class="mono accent"> · valid to ${esc(c.expires)}</span>` : ''
      }</p>
    </div>
  </article>`,
).join('');

const eduBlock = EDUCATION.map(
  (e) => `<div><h3>${esc(e.degree)}</h3><p class="org">${esc(e.school)}</p>
  <p class="mono">${esc(e.location)} · ${esc(e.graduated)}</p></div>`,
).join('');

const langBlock = LANGUAGES.map(
  (l) => `<li><span class="lang">${esc(l.name)}</span><span class="mono">${esc(l.level)}</span></li>`,
).join('');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(PERSON.name)} — CV</title>
<style>
@font-face{font-family:'Caslon';src:url(data:font/woff2;base64,${b64(FONTS.caslon)}) format('woff2');font-weight:400;font-display:block}
@font-face{font-family:'InterV';src:url(data:font/woff2;base64,${b64(FONTS.inter)}) format('woff2');font-weight:100 900;font-display:block}
@font-face{font-family:'MonoV';src:url(data:font/woff2;base64,${b64(FONTS.mono)}) format('woff2');font-weight:100 800;font-display:block}

:root{
  --paper:#f6f2e9; --ink:#1a1c17; --muted:#5c594e; --brass:#7a5c2e; --rule:#ddd5c3;
}
@page{ size:A4; margin:13mm 13mm 14mm; }
*{box-sizing:border-box;margin:0}
html,body{background:var(--paper)}
body{
  color:var(--ink); font-family:'InterV',system-ui,sans-serif;
  font-size:9.3pt; line-height:1.5;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
}
h1,h2,h3{font-family:'Caslon',Georgia,serif;font-weight:400;line-height:1.12}
a{color:var(--brass);text-decoration:none}
.plain,.list{list-style:none;padding:0;margin:0}
.mono{font-family:'MonoV',ui-monospace,monospace;font-size:7.5pt;letter-spacing:.03em;color:var(--muted)}
.accent{color:var(--brass)}

/* header */
.head{display:grid;grid-template-columns:29mm 1fr;gap:7mm;align-items:start;
  padding-bottom:4.5mm;border-bottom:1.5px solid var(--brass)}
.photo{width:29mm;height:auto;display:block;border:1px solid var(--rule);filter:grayscale(1) contrast(1.04)}
.name{font-size:26pt;letter-spacing:-.015em}
.role{font-family:'Caslon',Georgia,serif;font-size:11.5pt;color:var(--brass);margin-top:1mm}
.contact{display:grid;grid-template-columns:1fr 1fr;gap:1.1mm 6mm;margin-top:3.5mm;font-size:8.5pt}
.contact li{display:flex;gap:2.5mm}
.k{font-family:'MonoV',monospace;font-size:6.8pt;text-transform:uppercase;letter-spacing:.12em;
  color:var(--muted);min-width:16mm;flex:none}

/* blocks */
.block{margin-top:5.5mm}
.block>h2{font-size:12.5pt;padding-bottom:1.4mm;margin-bottom:2.6mm;border-bottom:1px solid var(--rule)}
.summary{color:var(--muted);max-width:168mm}

/* entries */
.entry{display:grid;grid-template-columns:33mm 1fr;gap:5mm;padding-block:2.4mm;
  break-inside:avoid;page-break-inside:avoid}
.entry+.entry{border-top:1px solid var(--rule)}
.entry.tight{padding-block:1.5mm}
.meta{display:flex;flex-direction:column;gap:.7mm}
.num{font-family:'MonoV',monospace;font-size:7.5pt;color:var(--brass);letter-spacing:.06em}
.now{color:var(--brass)}
.body h3{font-size:10.8pt}
.cert{font-size:9.8pt}
.org{color:var(--brass);font-size:8.7pt;margin-top:.4mm}
.text{color:var(--muted);margin-top:1.3mm;max-width:152mm}
.tags{margin-top:1.3mm}
.url{color:var(--brass)}
.points{margin:1.5mm 0 0;padding-left:4mm;color:var(--muted)}
.points li{margin-bottom:.85mm}
.points li::marker{color:var(--brass)}

/* columns */
.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6mm;break-inside:avoid}
.cols2{grid-template-columns:repeat(2,minmax(0,1fr))}
.colh{font-size:9.8pt;padding-bottom:1.1mm;margin-bottom:1.7mm;border-bottom:1px solid var(--rule)}
.col .plain li{color:var(--muted);margin-bottom:.65mm;font-size:8.5pt}
.langs li{display:flex;justify-content:space-between;gap:3mm;padding-bottom:1.1mm;
  margin-bottom:1.1mm;border-bottom:1px solid var(--rule)}
.lang{font-family:'Caslon',Georgia,serif;font-size:10.4pt;color:var(--ink)}
</style></head>
<body>

<header class="head">
  <img class="photo" src="data:image/png;base64,${photo}" alt="">
  <div>
    <h1 class="name">${esc(PERSON.name)}</h1>
    <p class="role">${esc(PERSON.headline)}</p>
    <ul class="contact list">${contactRows}</ul>
  </div>
</header>

<section class="block"><h2>Profile</h2><p class="summary">${esc(PERSON.summary)}</p></section>
<section class="block"><h2>Selected work</h2>${workRows}</section>
<section class="block"><h2>Experience</h2>${expRows}</section>
<section class="block"><h2>Skills</h2><div class="cols">${skillCols}</div></section>
<section class="block"><h2>Certifications</h2>${certRows}</section>
<section class="block"><h2>Education &amp; languages</h2>
  <div class="cols cols2">
    <div class="col">${eduBlock}</div>
    <div class="col"><ul class="plain langs">${langBlock}</ul></div>
  </div>
</section>

</body></html>`;

const htmlPath = resolve(buildDir, 'cv.html');
writeFileSync(htmlPath, html, 'utf8');

/* ------------------------------------------------------------------ pdf */

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chrome) {
  console.error('No Chrome or Edge found. Checked:\n  ' + CHROME_CANDIDATES.join('\n  '));
  process.exit(1);
}

execFileSync(
  chrome,
  [
    '--headless',
    '--disable-gpu',
    '--no-first-run',
    '--no-pdf-header-footer',
    `--print-to-pdf=${outPdf}`,
    pathToFileURL(htmlPath).href,
  ],
  { stdio: 'ignore' },
);

const bytes = readFileSync(outPdf).length;
console.log(`Wrote ${outPdf}  (${(bytes / 1024).toFixed(0)} KB)`);
console.log(
  `Included: ${PROJECTS.length} projects, ${EXPERIENCE.length} roles, ` +
    `${CERTIFICATIONS.length} certifications, ${PERSON.phones.length} phone numbers.`,
);
