const IST = 'Asia/Kolkata';
const show = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: IST, ...o }).format(new Date(iso));

export const dateText = (iso: string) => show(iso, { day: 'numeric', month: 'long', year: 'numeric' });
export const dayText = (iso: string) => show(iso, { day: 'numeric', month: 'short' });
export const timeText = (iso: string) => show(iso, { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
/** The day in India, as 2026-12-30. */
export const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(new Date(iso));

const CODES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => CODES[c]);
export const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Text an admin can change on the page before printing. */
export const edit = (id: string, text: string, tag: 'p' | 'figcaption' = 'p') => `<${tag} class="edit" contenteditable="true" data-id="${id}">${esc(text)}</${tag}>`;
/** A fact the website does not have yet. Prints as a line when left empty. */
export const blank = (id: string, hint: string) => `<span class="edit blank" contenteditable="true" data-id="${id}" data-hint="${esc(hint)}"></span>`;
export const facts = (rows: [string, string | number][]) => `<table class="facts"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
/** `cells` are ready HTML. A column class: r right, c centre, w one line. */
export const grid = (heads: [string, string?][], rows: string[][]) =>
  `<table class="grid"><thead><tr>${heads.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((cell, i) => `<td${heads[i][1] ? ` class="${heads[i][1]}"` : ''}>${cell}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
