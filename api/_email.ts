const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
const SERIF = "'Season Mix', Georgia, 'Times New Roman', serif"

export function otpEmail(code: string, email: string) {
  const digits = code
    .split('')
    .map((d) => `<td style="padding:0 4px"><div style="width:44px;height:56px;line-height:56px;border-radius:12px;background:#f2f2f0;box-shadow:inset 0 0 0 1px #e6e6e3;text-align:center;font:500 28px/56px ${SANS};color:#18181b;font-variant-numeric:tabular-nums">${d}</div></td>`)
    .join('')
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Your Puzzles sign-in code</title>
</head>
<body style="margin:0;padding:0;background:#f7f7f6;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${code} is your sign-in code. It works for 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f6">
<tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 8px 20px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:32px;height:32px;border-radius:10px;background:#df5f7f;text-align:center;font:600 19px/32px ${SERIF};color:#ffffff">P</td>
<td style="padding-left:10px;font:500 15px/20px ${SANS};color:#18181b">Puzzles</td>
</tr></table>
</td></tr>
<tr><td style="background:#ffffff;border-radius:24px;box-shadow:0 0 0 1px #ececea;padding:40px 32px">
<p style="margin:0 0 8px;font:500 13px/18px ${SANS};color:#df5f7f">Sign-in code</p>
<h1 style="margin:0 0 12px;font:500 30px/36px ${SERIF};letter-spacing:-0.01em;color:#18181b">Here is your code</h1>
<p style="margin:0 0 28px;font:400 15px/24px ${SANS};color:#5c5c63">Enter it on the Puzzles admin sign-in page to open the dashboard for <span style="color:#18181b;font-weight:500">${esc(email)}</span>. It works for 10 minutes.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 -4px 28px"><tr>${digits}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-radius:14px;background:#f7f7f6;padding:14px 16px;font:400 13px/20px ${SANS};color:#5c5c63">If you did not ask for this code, you can ignore this email. Nobody can sign in without it.</td></tr></table>
</td></tr>
<tr><td style="padding:20px 8px 0;font:400 12px/18px ${SANS};color:#9a9aa1">Puzzles · Jhamsikhel, Lalitpur<br>Sent to ${esc(email)} because someone asked to sign in to the Puzzles admin.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
  const text = `Your Puzzles sign-in code is ${code}

Enter it on the Puzzles admin sign-in page. It works for 10 minutes.

If you did not ask for this code, you can ignore this email. Nobody can sign in without it.

Puzzles · Jhamsikhel, Lalitpur`
  return { html, text }
}
