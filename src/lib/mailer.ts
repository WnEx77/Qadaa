import nodemailer, { type Transporter } from "nodemailer";
import { DALLOOL_PNG_BASE64 } from "./dallool-png";
import { HttpError } from "./server";

/** هذا الملف للسيرفر بس. الإيميلات تطلع من Gmail الدعم بكلمة مرور تطبيق (App Password) */
const USER = process.env.GMAIL_USER || "qaada.support@gmail.com";
const PASS = (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");

let transport: Transporter | null = null;
function mailer() {
  if (!PASS) throw new HttpError(503, "إرسال الإيميلات ما انربط للحين (GMAIL_APP_PASSWORD ناقص في Vercel)");
  transport ??= nodemailer.createTransport({ service: "gmail", auth: { user: USER, pass: PASS } });
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** إيميل رمز التفعيل بهوية قعدة ودلّول */
export function verifyCodeEmail(name: string, code: string, site: string) {
  const hello = name ? `هلا ${esc(name)}!` : "هلا والله!";
  const digits = code
    .split("")
    .map(
      (d) =>
        `<td style="width:46px;height:58px;background:#ffffff;border:2px solid #3b2418;border-radius:12px;font-family:'Courier New',monospace;font-size:32px;font-weight:bold;color:#3b2418;text-align:center;">${d}</td><td style="width:6px"></td>`,
    )
    .join("");
  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>رمز التفعيل</title></head>
<body style="margin:0;padding:0;background:#f3e6d1;">
<div style="display:none;max-height:0;overflow:hidden;">رمز تفعيل حسابك في قعدة: ${code}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3e6d1;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff6e9;border-radius:28px;overflow:hidden;border:3px solid #3b2418;">
<tr><td style="height:12px;background:#d62839;background-image:repeating-linear-gradient(90deg,#d62839 0 10px,#ffffff 10px 14px);"></td></tr>
<tr><td align="center" style="padding:28px 24px 0;">
<img src="cid:dallool" width="104" height="119" alt="دلّول" style="display:block;border:0;">
<div style="font-family:Tahoma,Arial,sans-serif;font-size:30px;font-weight:bold;color:#3b2418;margin-top:6px;">قعدة</div>
</td></tr>
<tr><td dir="rtl" style="padding:18px 28px 4px;font-family:Tahoma,Arial,sans-serif;color:#3b2418;text-align:center;">
<div style="font-size:22px;font-weight:bold;">${hello} 👋</div>
<div style="font-size:16px;line-height:1.8;margin-top:8px;">دلّول جهّز لك رمز تفعيل حسابك.<br>اكتبه في صفحة قعدة اللي فاتحها:</div>
</td></tr>
<tr><td align="center" style="padding:18px 16px;">
<table role="presentation" dir="ltr" cellpadding="0" cellspacing="0" style="background:#ffc93c;border-radius:18px;padding:14px 10px 14px 16px;"><tr>${digits}</tr></table>
</td></tr>
<tr><td dir="rtl" style="padding:0 28px 22px;font-family:Tahoma,Arial,sans-serif;color:#3b2418;text-align:center;font-size:14px;line-height:1.8;">
⏰ الرمز صالح <b>١٠ دقائق</b> بس.<br>
<span style="opacity:.75">ما طلبت هالرمز؟ تجاهل الإيميل، وما بيصير شي لحسابك.</span>
</td></tr>
<tr><td style="background:#3b2418;padding:16px 24px;font-family:Tahoma,Arial,sans-serif;text-align:center;color:#fff6e9;font-size:13px;line-height:1.9;" dir="rtl">
<b style="color:#ffc93c;">قعدة</b> · ألعاب الجمعات، كل الأجهزة على شاشة وحدة<br>
<a href="${esc(site)}" style="color:#ffc93c;">${esc(site.replace(/^https?:\/\//, ""))}</a> · <a href="mailto:${USER}" style="color:#fff6e9;">${USER}</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `${name ? `هلا ${name}` : "هلا والله"}!\n\nرمز تفعيل حسابك في قعدة: ${code}\n\nالرمز صالح ١٠ دقائق. ما طلبته؟ تجاهل الإيميل.\n\nقعدة · ${site}`;
  return { html, text, subject: `رمز تفعيل حسابك في قعدة: ${code}` };
}

export async function sendVerifyCode(to: string, name: string, code: string, site: string) {
  const { html, text, subject } = verifyCodeEmail(name, code, site);
  await mailer().sendMail({
    from: { name: "قعدة", address: USER },
    to,
    subject,
    text,
    html,
    attachments: [{ filename: "dallool.png", content: Buffer.from(DALLOOL_PNG_BASE64, "base64"), cid: "dallool", contentType: "image/png" }],
  });
}
