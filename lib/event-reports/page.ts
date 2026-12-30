import { edit, esc } from './format';
import { REPORTS, reportLabel, type Report } from './list';

export type ReportParts = { name: string; parts: [title: string, html: string][]; conclusion?: string };

export const ORGANISERS = '<ul><li>IIChE and AIChE AVVU Student Chapters</li><li>Aagneya Club</li></ul>';
const PHOTOS = `<div class="photos">${[1, 2, 3, 4]
  .map((n) => `<figure><label><input type="file" accept="image/*" data-photo><span>Add photo ${n}</span><img alt="" hidden></label>${edit(`cap${n}`, '', 'figcaption')}</figure>`)
  .join('')}</div>`;

/** A page of its own, outside the portal's layout, so it prints as a clean A4 document. */
export function reportPage(report: Report, content: ReportParts | null) {
  const nav = REPORTS.map((r) => `<a href="?report=${r.id}"${r.id === report.id ? ' aria-current="page"' : ''}>${reportLabel(r)}</a>`).join('');
  const all = content ? [...content.parts, ['Photographs', PHOTOS], ...(content.conclusion ? [['Conclusion', content.conclusion]] : [])] : [];
  const body = content
    ? `<header class="top"><div class="logos"><img src="/report-logos/iiche.png" alt="IIChE AVVU Student Chapter"><img src="/aiche-mark.svg" alt="AIChE"><img src="/report-logos/aagneya.png" alt="Aagneya Club"></div>
<h1>${esc(content.name)}</h1><p class="sub">Event report${report.full ? ' with matches and results' : ''}</p></header>${all.map(([title, html], i) => `<section><h2>${i + 1}. ${title}</h2>${html}</section>`).join('')}`
    : '<p role="alert">The match results could not be loaded from the Kick Off website. Refresh to try again.</p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(content?.name ?? report.sport)} report${report.full ? ' with matches and results' : ''}</title><style>${CSS}</style></head>
<body data-kind="${report.id}"><nav class="bar"><a href="/dashboard/documents">← Documents</a>${nav}${content ? '<button type="button" id="print">Print or save as PDF</button><p>Click the description, conclusion or a caption to change it. Click a photo box to add a photo. Add photos last: a refresh removes them.</p><p>The results here update by themselves from the website. <span id="checked" role="status"></span></p>' : ''}</nav><main class="sheet">${body}</main>${content ? `<script>${SCRIPT}</script>` : ''}</body></html>`;
}

const CSS = `
:root{--ink:#16202e;--soft:#55606f;--line:#cfd6df;--navy:#14365f;--tint:#eef2f7}
*{box-sizing:border-box}
body{margin:0;background:#dfe4ea;color:var(--ink);font:11pt/1.5 Calibri,Carlito,"Segoe UI",Arial,sans-serif}
.bar{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid var(--line);padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}
.bar a,.bar button{font:inherit;font-weight:600;color:var(--navy);text-decoration:none;padding:8px 12px;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:pointer}
.bar a[aria-current]{background:var(--navy);color:#fff;border-color:var(--navy)}
.bar button{margin-left:auto}
.bar p{margin:0;flex-basis:100%;color:var(--soft);font-size:10pt}
.sheet{max-width:210mm;margin:20px auto;background:#fff;padding:18mm;overflow-wrap:anywhere}
.top{text-align:center;border-bottom:2px solid var(--navy);padding-bottom:14px;margin-bottom:18px}
.logos{display:flex;justify-content:center;align-items:center;gap:32px;margin-bottom:12px}
.logos img{height:62px;width:auto;max-width:28%}
h1{font-size:25pt;line-height:1.15;margin:0;color:var(--navy)}
.sub{margin:4px 0 0;font-size:13pt;color:var(--soft)}
h2{font-size:14pt;color:var(--navy);margin:20px 0 6px;break-after:avoid}
h3{font-size:11.5pt;margin:14px 0 6px;break-after:avoid}
p{margin:0 0 8px}ul{margin:0;padding-left:20px}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;vertical-align:top;padding:5px 8px;border-bottom:1px solid var(--line)}
.facts th{width:34%;font-weight:600}
.grid{font-size:9.5pt;line-height:1.35}
.grid thead th{background:var(--tint);border-bottom:1px solid var(--navy)}
.grid thead{display:table-header-group}tr,figure{break-inside:avoid}
.grid .r{text-align:right}.grid .c{text-align:center}.grid td{font-variant-numeric:tabular-nums}
.w{white-space:nowrap}
.outcome{margin-top:12px}
.photos{display:grid;grid-template-columns:1fr 1fr;gap:12px}
figure{margin:0}
figure label{display:grid;place-items:center;height:45mm;border:1px dashed #93a0b0;background:var(--tint);cursor:pointer;color:var(--soft);overflow:hidden}
figure label:focus-within{outline:3px solid #2b6cb0}
figure input{position:absolute;opacity:0;width:1px;height:1px}
figure img{width:100%;height:45mm;object-fit:cover}
figure.has label{border:0}figure.has span,[hidden]{display:none}
figcaption{font-size:9.5pt;color:var(--soft);min-height:1.5em}
.edit{border-radius:3px}
.blank:empty::before{content:attr(data-hint);color:#8a4b00}
.hint{font-size:9.5pt;color:var(--soft);margin-top:6px}
@media screen{.edit:hover,.edit:focus{background:#fff7dc;outline:1px solid #d9b44a}.blank:empty{background:#fff1d6;padding:1px 4px}figcaption:empty::before{content:"Caption";color:#8b95a3}}
@media screen and (max-width:640px){.sheet{margin:0;padding:18px 14px}.logos{gap:18px}.photos{grid-template-columns:1fr}.grid{display:block;overflow-x:auto}.grid td,.grid th{min-width:62px}.bar button{margin-left:0}}
@page{size:A4;margin:16mm}
@media print{body{background:#fff}.bar,.screen-only{display:none}.sheet{margin:0;padding:0;max-width:none}.blank:empty::before{content:"________________________"}}
`;

const SCRIPT = `
// Typed text is kept in this browser, so a refresh with new results does not lose it. Photos are not kept.
const keyOf = (el) => "event-report:" + document.body.dataset.kind + ":" + el.dataset.id;
const showTyped = (box) => {
  for (const el of box.querySelectorAll('.edit')) {
    const saved = localStorage.getItem(keyOf(el));
    if (saved !== null) el.textContent = saved;
  }
};
document.addEventListener('input', (e) => {
  const el = e.target.closest('.edit');
  if (!el) return;
  if (el.textContent.trim()) localStorage.setItem(keyOf(el), el.innerText);
  else { localStorage.removeItem(keyOf(el)); el.textContent = ''; }
});

// New results replace only the parts that changed: never the photos, nor a part someone is typing in.
const PARTS = '.sheet > header, .sheet > section:not(:has(.photos))';
const parts = [...document.querySelectorAll(PARTS)];
const shown = parts.map((p) => p.innerHTML);
showTyped(document);
const note = () => { document.querySelector('#checked').textContent = 'Last checked ' + new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase() + '.'; };
note();
let checking = false;
async function check() {
  if (checking || document.hidden) return;
  checking = true;
  try {
    const res = await fetch(location.href, { cache: 'no-store' });
    if (!res.ok || res.redirected) return;
    const fresh = [...new DOMParser().parseFromString(await res.text(), 'text/html').querySelectorAll(PARTS)];
    if (fresh.length !== parts.length) return;
    fresh.forEach((p, i) => {
      if (p.innerHTML === shown[i] || parts[i].contains(document.activeElement)) return;
      shown[i] = parts[i].innerHTML = p.innerHTML;
      showTyped(parts[i]);
    });
    note();
  } catch {} finally { checking = false; }
}
document.addEventListener('visibilitychange', check);
setInterval(check, 60000);

for (const input of document.querySelectorAll('[data-photo]')) {
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const box = input.closest('figure');
    const img = box.querySelector('img');
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(file);
    img.hidden = false;
    box.classList.add('has');
  });
}
document.querySelector('#print').addEventListener('click', () => window.print());
`;
