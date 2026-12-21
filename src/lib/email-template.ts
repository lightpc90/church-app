import { site } from "./site";

/**
 * Church-branded HTML for alert emails. Email apps ignore stylesheets and modern layout, so this is
 * tables with inline styles; the <style> block only adds small-screen tweaks. Colours match globals.css.
 * Everything typed by a visitor goes through esc(), so a form entry can't add markup or links.
 */

export type AlertEmail = {
  /** Small gold line above the heading, e.g. "Prayer request". */
  label: string;
  heading: string;
  intro: string;
  /** `tel` makes the value a tap-to-call link. */
  fields: { name: string; value: string; tel?: boolean }[];
  /** The visitor's own words, shown as a quote. */
  quote?: { name: string; text: string };
  button: { label: string; url: string };
};

const INK = "#0f1633";
const GOLD = "#c8963e";
const GOLD_DEEP = "#86601f";
const IVORY = "#faf7f1";
const STONE = "#5b6178";
const LINE = "#e4ddd0";
const SANS = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Fraunces,Georgia,'Times New Roman',serif";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const lines = (s: string) => esc(s.trim()).replace(/\r?\n/g, "<br>");

function fieldValue(f: AlertEmail["fields"][number]) {
  const dial = f.value.replace(/[^\d+]/g, "");
  if (!f.tel || dial.replace(/\D/g, "").length < 7) return lines(f.value);
  return `<a href="tel:${dial}" style="color:${INK};text-decoration:underline;">${esc(f.value)}</a>`;
}

export function renderAlertEmail(m: AlertEmail): string {
  const rows = m.fields
    .filter((f) => f.value.trim())
    .map(
      (f, i) => `<tr>
<td class="k" width="110" valign="top" style="padding:12px 12px 12px 0;${i ? `border-top:1px solid ${LINE};` : ""}font:400 14px/22px ${SANS};color:${STONE};">${esc(f.name)}</td>
<td class="v" valign="top" style="padding:12px 0;${i ? `border-top:1px solid ${LINE};` : ""}font:600 15px/22px ${SANS};color:${INK};word-break:break-word;">${fieldValue(f)}</td>
</tr>`
    )
    .join("\n");

  const quote = m.quote
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
<tr><td style="background:${IVORY};border-left:3px solid ${GOLD};padding:16px 20px;">
<p style="margin:0 0 6px;font:600 13px/18px ${SANS};color:${GOLD_DEEP};">${esc(m.quote.name)}</p>
<p style="margin:0;font:400 16px/26px ${SANS};color:${INK};word-break:break-word;">${lines(m.quote.text)}</p>
</td></tr></table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(m.heading)}</title>
<style>
@media (max-width:480px){
.outer{padding:0 !important}
.card{border-radius:0 !important;border-left:0 !important;border-right:0 !important}
.pad{padding-left:24px !important;padding-right:24px !important}
.k{width:84px !important}
.btn,.btn a{display:block !important;text-align:center !important}
}
</style>
</head>
<body style="margin:0;padding:0;background:${IVORY};">
<div style="display:none;max-height:0;overflow:hidden;">${esc(m.intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${IVORY};">
<tr><td class="outer" align="center" style="padding:32px 16px;">
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE};border-radius:14px;overflow:hidden;">
<tr><td class="pad" style="background:${INK};border-bottom:3px solid ${GOLD};padding:20px 36px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="padding-right:14px;"><img src="${site.url}/icons/favicon-192.png" width="48" height="48" alt="" style="display:block;border:0;"></td>
<td valign="middle">
<p style="margin:0;font:600 19px/24px ${SERIF};color:#ffffff;">${esc(site.name)}</p>
<p style="margin:2px 0 0;font:400 13px/18px ${SANS};color:#c9cde0;">${esc(site.tagline)}</p>
</td></tr></table>
</td></tr>
<tr><td class="pad" style="padding:32px 36px 36px;">
<p style="margin:0 0 6px;font:600 14px/20px ${SANS};color:${GOLD_DEEP};">${esc(m.label)}</p>
<h1 style="margin:0;font:600 26px/33px ${SERIF};color:${INK};word-break:break-word;">${esc(m.heading)}</h1>
<p style="margin:10px 0 20px;font:400 16px/25px ${SANS};color:${STONE};">${esc(m.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};">
${rows}
</table>
${quote}
<table role="presentation" class="btn" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;"><tr class="btn"><td class="btn" style="background:${INK};border-radius:10px;">
<a href="${esc(m.button.url)}" style="display:inline-block;padding:14px 26px;font:600 15px/20px ${SANS};color:#ffffff;text-decoration:none;">${esc(m.button.label)}</a>
</td></tr></table>
</td></tr>
<tr><td class="pad" style="border-top:1px solid ${LINE};padding:20px 36px 24px;font:400 13px/20px ${SANS};color:${STONE};">
<p style="margin:0 0 8px;">Please keep these details private and use them only for church follow-up.</p>
<p style="margin:0 0 8px;">You get this email because you are on the church&#39;s alert list. Replies to this address aren&#39;t read.</p>
<p style="margin:0;">${esc(site.fullName)}, ${esc(site.address)}<br><a href="${site.url}" style="color:${STONE};text-decoration:underline;">${esc(site.url.replace(/^https?:\/\/(www\.)?/, ""))}</a></p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
