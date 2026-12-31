/** The summary as email HTML: tables and inline styles only, which mail programs keep. */

export interface ReportView {
  label: string;
  asOf: string;
  stats: { label: string; value: string; color: string }[];
  notes: string[];
  spending: { label: string; value: string; share: number }[];
  balances: { label: string; value: string }[];
  pending: { label: string; value: string }[];
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const table = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"';

const heading = (text: string) => `<div style="margin:24px 0 8px;font-size:15px;font-weight:bold;color:#0f172a">${escapeHtml(text)}</div>`;

const rows = (items: { label: string; value: string }[]) =>
  `<table ${table}>${items.map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569">${escapeHtml(i.label)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-weight:bold;color:#0f172a;white-space:nowrap">${escapeHtml(i.value)}</td></tr>`).join('')}</table>`;

function bar(share: number) {
  const width = Math.max(2, Math.min(100, Math.round(share * 100)));
  const rest = width < 100 ? `<td style="font-size:0;line-height:8px">&nbsp;</td>` : '';
  return `<table ${table}><tr><td width="${width}%" bgcolor="#4f46e5" style="background:#4f46e5;border-radius:4px;font-size:0;line-height:8px;height:8px">&nbsp;</td>${rest}</tr></table>`;
}

export function reportHtml(view: ReportView): string {
  const stats = view.stats.map((s) => `<td width="33%" valign="top" style="padding:0 4px"><div style="border:1px solid #e2e8f0;border-top:4px solid ${s.color};border-radius:8px;padding:10px 8px;text-align:center"><div style="font-size:12px;color:#64748b">${escapeHtml(s.label)}</div><div style="margin-top:4px;font-size:17px;font-weight:bold;color:${s.color}">${escapeHtml(s.value)}</div></div></td>`).join('');
  const spending = view.spending.map((g) => `<div style="margin-bottom:10px"><table ${table}><tr><td style="padding-bottom:4px;color:#475569">${escapeHtml(g.label)}</td><td align="right" style="padding-bottom:4px;font-weight:bold;color:#0f172a;white-space:nowrap">${escapeHtml(g.value)}</td></tr></table>${bar(g.share)}</div>`).join('');

  return `<div style="max-width:560px;margin:0 auto;font-family:'Segoe UI',Arial,sans-serif;font-size:14px;color:#0f172a;background:#ffffff">
<table ${table}><tr><td bgcolor="#4f46e5" style="background:#4f46e5;border-radius:12px 12px 0 0;padding:20px;color:#ffffff"><div style="font-size:13px;color:#e0e7ff">MyDay Planner</div><div style="margin-top:4px;font-size:22px;font-weight:bold;color:#ffffff">${escapeHtml(view.label)} summary</div></td></tr></table>
<div style="border:1px solid #e2e8f0;border-top:0;border-radius:0 0 12px 12px;padding:16px">
<table ${table}><tr>${stats}</tr></table>
${view.notes.map((n) => `<div style="margin-top:12px;color:#475569;text-align:center">${escapeHtml(n)}</div>`).join('')}
${spending ? heading('Where the money went') + spending : ''}
${heading(`Balances on ${view.asOf}`)}${rows(view.balances)}
${view.pending.length ? heading('Still pending') + rows(view.pending) : ''}
</div>
</div>`;
}
