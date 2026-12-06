// TURBO · CEO digest email (every 3 hours, 7am to 10pm Lagos), sent by the database cron (dee_ceo_digest_run).
// Builds one designed email from dee_ceo_digest() and sends it straight to the CEO.
// Sending: uses RESEND_API_KEY or BREVO_API_KEY if one is in Edge Function secrets (the address in DIGEST_FROM,
// e.g. "TURBO <hello@deerecords.com.ng>", must be on a domain verified with that service).
// With neither, or if sending fails, it queues a plain copy in dee_email_notifications so the usual email worker sends it.
// Secrets: TOPUP_WORKER_SECRET (already set). Optional: RESEND_API_KEY or BREVO_API_KEY, DIGEST_FROM.
// JWT verification: OFF (the call carries the worker secret instead).
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (n: string, d = "") => Deno.env.get(n) || d;
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const fmt = (v: unknown) => (n(v) === null ? "–" : Number(v).toLocaleString("en-NG"));
const naira = (v: unknown) => (n(v) === null ? "–" : "₦" + Number(v).toLocaleString("en-NG"));
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const pair = (v: any) => (Array.isArray(v) ? [n(v[0]), n(v[1])] : [null, null]);

function greeting(h: number) { return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }

function build(d: any) {
  const c = d.numbers || {};
  const [lW, lT] = pair(c.listens), [mW, mT] = pair(c.new_members), [oW, oT] = pair(c.orders), [onW, onT] = pair(c.orders_naira);
  const [wW, wT] = pair(c.withdrawals), [wnW, wnT] = pair(c.withdrawals_naira), [aW, aT] = pair(c.airtime), [sW, sT] = pair(c.songs);
  const [kW, kT] = pair(c.likes), [cW, cT] = pair(c.comments), [tW, tT] = pair(c.tasks), [waW, waT] = pair(c.whatsapp);
  const period = `${esc(d.since)}–${esc(d.until)}`;

  const tile = (label: string, big: string, sub: string) => `
    <td width="33%" valign="top" style="padding:6px">
      <div style="background:#0f2347;border:1px solid #1d3a6b;border-radius:14px;padding:14px 14px 12px">
        <div style="font:600 12px/1.3 Arial,Helvetica,sans-serif;color:#9fb1cc">${label}</div>
        <div style="font:800 24px/1.2 Arial,Helvetica,sans-serif;color:#ffffff;margin-top:6px">${big}</div>
        <div style="font:500 12px/1.4 Arial,Helvetica,sans-serif;color:#7f93b3;margin-top:4px">${sub}</div>
      </div></td>`;
  const row = (label: string, now: string, today: string) => `
    <tr><td style="padding:10px 0;border-bottom:1px solid #1a2f55;font:500 14px/1.4 Arial,Helvetica,sans-serif;color:#cbd5e3">${label}</td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #1a2f55;font:700 14px/1.4 Arial,Helvetica,sans-serif;color:#ffffff">${now}</td>
        <td align="right" style="padding:10px 0 10px 16px;border-bottom:1px solid #1a2f55;font:500 14px/1.4 Arial,Helvetica,sans-serif;color:#9fb1cc">${today}</td></tr>`;

  const todo: string[] = [];
  if ((n(c.withdrawals_waiting) || 0) > 0) todo.push(`${fmt(c.withdrawals_waiting)} withdrawal${n(c.withdrawals_waiting) === 1 ? "" : "s"} waiting in the admin wallet`);
  if ((n(c.songs_to_review) || 0) > 0) todo.push(`${fmt(c.songs_to_review)} song${n(c.songs_to_review) === 1 ? "" : "s"} to review`);
  if ((n(c.tasks_to_review) || 0) > 0) todo.push(`${fmt(c.tasks_to_review)} task proof${n(c.tasks_to_review) === 1 ? "" : "s"} to check`);
  if ((n(c.airtime_waiting) || 0) > 0) todo.push(`${fmt(c.airtime_waiting)} airtime top-up${n(c.airtime_waiting) === 1 ? "" : "s"} to send by hand`);
  const ipU = n(c.static_ip_used) || 0, ipL = n(c.static_ip_limit) || 480;
  if (ipU >= ipL * 0.8) todo.push(`Static IP: ${fmt(ipU)} of ${fmt(ipL)} requests used this month`);
  if ((n(c.bot_replies_month) || 0) >= 800) todo.push(`WhatsApp help desk: ${fmt(c.bot_replies_month)} of 1,000 free replies used this month`);

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>TURBO update</title></head>
<body style="margin:0;padding:0;background:#071226">
<div style="display:none;max-height:0;overflow:hidden">${fmt(lW)} paid listens, ${fmt(oW)} paid orders and ${fmt(wW)} withdrawals between ${period}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#071226"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
  <tr><td style="padding:4px 6px 18px">
    <table role="presentation" width="100%"><tr>
      <td valign="middle"><img src="https://turbocore.com.ng/assets/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle;border:0">
        <span style="font:800 18px Arial,Helvetica,sans-serif;color:#ffffff;vertical-align:middle;margin-left:10px;letter-spacing:.02em">TURBO</span></td>
      <td align="right" valign="middle" style="font:600 12px Arial,Helvetica,sans-serif;color:#9fb1cc">${esc(d.date)}</td>
    </tr></table></td></tr>
  <tr><td style="background:linear-gradient(135deg,#123067,#0b1d3d);background-color:#0f2650;border-radius:20px;padding:24px 22px;border:1px solid #1f3f75">
    <div style="font:600 13px Arial,Helvetica,sans-serif;color:#e2c06b">${greeting(Number(d.hour))}, CEO</div>
    <div style="font:800 24px/1.25 Arial,Helvetica,sans-serif;color:#ffffff;margin-top:6px">Here's ${period} at a glance</div>
    <div style="font:500 14px/1.5 Arial,Helvetica,sans-serif;color:#cbd5e3;margin-top:8px">Riseroom, DEE RECORDS and TURBO Pay. Today so far: <b style="color:#fff">${fmt(lT)}</b> paid listens, <b style="color:#fff">${naira(onT)}</b> in paid orders, <b style="color:#fff">${naira(c.paid_out_today)}</b> paid out to members.</div>
  </td></tr>
  <tr><td style="padding:12px 0 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>${tile("Paid listens", fmt(lW), `${fmt(c.listeners_today)} listeners today`)}${tile("New members", fmt(mW), `${fmt(c.members_total)} in total`)}${tile("Paid orders", fmt(oW), naira(onW))}</tr>
      <tr>${tile("Withdrawals", fmt(wW), naira(wnW) + " requested")}${tile("Likes", fmt(kW), `${fmt(cW)} comments`)}${tile("WhatsApp", fmt(waW), "help desk messages")}</tr>
    </table></td></tr>
  ${todo.length ? `<tr><td style="padding:12px 6px 0"><div style="background:#2a1d0c;border:1px solid #6b4a17;border-radius:16px;padding:14px 16px">
    <div style="font:800 14px Arial,Helvetica,sans-serif;color:#ffd39a">Needs your attention</div>
    ${todo.map((t) => `<div style="font:500 14px/1.5 Arial,Helvetica,sans-serif;color:#f3dfbf;margin-top:6px">• ${esc(t)}</div>`).join("")}
  </div></td></tr>` : ""}
  <tr><td style="padding:12px 6px 0"><div style="background:#0c1d3b;border:1px solid #1a2f55;border-radius:16px;padding:6px 16px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="padding:10px 0 6px;font:700 12px Arial,Helvetica,sans-serif;color:#7f93b3">ACTIVITY</td><td align="right" style="padding:10px 0 6px;font:700 12px Arial,Helvetica,sans-serif;color:#7f93b3">${period}</td><td align="right" style="padding:10px 0 6px 16px;font:700 12px Arial,Helvetica,sans-serif;color:#7f93b3">TODAY</td></tr>
      ${row("Paid listens", fmt(lW), fmt(lT))}
      ${row("New members", fmt(mW), fmt(mT))}
      ${row("Paid orders", `${fmt(oW)} · ${naira(onW)}`, `${fmt(oT)} · ${naira(onT)}`)}
      ${row("Withdrawal requests", `${fmt(wW)} · ${naira(wnW)}`, `${fmt(wT)} · ${naira(wnT)}`)}
      ${row("Airtime sent", fmt(aW), fmt(aT))}
      ${row("Songs submitted", fmt(sW), fmt(sT))}
      ${row("Likes", fmt(kW), fmt(kT))}
      ${row("Comments", fmt(cW), fmt(cT))}
      ${row("Task proofs", fmt(tW), fmt(tT))}
      ${row("WhatsApp messages", fmt(waW), fmt(waT))}
    </table></div></td></tr>
  <tr><td align="center" style="padding:20px 6px 6px">
    <a href="https://deerecords.com.ng/admin.html" style="display:inline-block;background:#e2c06b;color:#0b1730;font:800 15px Arial,Helvetica,sans-serif;text-decoration:none;padding:13px 26px;border-radius:999px">Open the admin portal</a></td></tr>
  <tr><td align="center" style="padding:18px 10px 4px;font:500 12px/1.6 Arial,Helvetica,sans-serif;color:#7f93b3">
    Payments by <b style="color:#cbd5e3">TURBO Pay</b>, running on <b style="color:#cbd5e3">TURBO OS</b>, processed securely by Flutterwave.<br>
    TURBO TECHNOLOGIES · Riseroom · DEE RECORDS · Lagos, Nigeria<br>
    Sent every 3 hours from 7am to 10pm. Static IP this month: ${fmt(c.static_ip_used)} of ${fmt(c.static_ip_limit)}. Verified WhatsApp numbers: ${fmt(c.verified_numbers)}.</td></tr>
</table></td></tr></table></body></html>`;

  const subject = `TURBO ${period} · ${fmt(lW)} listens · ${fmt(oW)} orders (${naira(onW)}) · ${fmt(wW)} withdrawals`;
  const text = [`${greeting(Number(d.hour))}, CEO. ${period}, ${d.date}.`,
    `Paid listens: ${fmt(lW)} (today ${fmt(lT)})`, `New members: ${fmt(mW)} (today ${fmt(mT)}, total ${fmt(c.members_total)})`,
    `Paid orders: ${fmt(oW)}, ${naira(onW)} (today ${fmt(oT)}, ${naira(onT)})`, `Withdrawal requests: ${fmt(wW)}, ${naira(wnW)} (today ${fmt(wT)})`,
    `Paid out today: ${naira(c.paid_out_today)}`, `Airtime sent: ${fmt(aW)} · Songs submitted: ${fmt(sW)} · Likes: ${fmt(kW)} · Comments: ${fmt(cW)} · Task proofs: ${fmt(tW)} · WhatsApp: ${fmt(waW)}`,
    ...(todo.length ? ["Needs your attention:", ...todo.map((t) => "• " + t)] : [])].join("\n");
  return { html, subject, text };
}

async function send(to: string, mail: { html: string; subject: string; text: string }) {
  const from = env("DIGEST_FROM") || env("EMAIL_FROM") || env("RESEND_FROM") || "TURBO <hello@deerecords.com.ng>";
  try {
    if (env("RESEND_API_KEY")) {
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }) });
      if (r.ok) return { sent: "resend" };
      console.error("resend", r.status, (await r.text()).slice(0, 200));
    } else if (env("BREVO_API_KEY")) {
      const m = from.match(/^(.*)<(.+)>$/);
      const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": env("BREVO_API_KEY"), "Content-Type": "application/json" },
        body: JSON.stringify({ sender: { name: (m ? m[1] : "TURBO").trim() || "TURBO", email: (m ? m[2] : from).trim() }, to: [{ email: to }], subject: mail.subject, htmlContent: mail.html, textContent: mail.text }) });
      if (r.ok) return { sent: "brevo" };
      console.error("brevo", r.status, (await r.text()).slice(0, 200));
    }
  } catch (e) { console.error("send failed", String(e)); }
  // backup: the usual email worker sends a plain copy
  await db.from("dee_email_notifications").insert({ recipient_email: to, subject: mail.subject, event_type: "ceo_digest", status: "pending",
    payload: { title: "TURBO update", heading: mail.subject, status: "CEO digest", message: mail.text, button_text: "Open the admin portal",
      link: "https://deerecords.com.ng/admin.html", dedupe_key: "ceo:" + Date.now() } });
  return { sent: "queued" };
}

Deno.serve(async (req) => {
  const secret = env("TOPUP_WORKER_SECRET");
  if (!secret || req.headers.get("x-topup-worker-secret") !== secret) return json({ error: "Not allowed" }, 401);
  const { data: st } = await db.from("dee_spend_settings").select("ceo_digest_on, ceo_digest_email").eq("id", true).maybeSingle();
  if (st && st.ceo_digest_on === false) return json({ ok: true, skipped: "digest is off" });
  const to = String(st?.ceo_digest_email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ ok: false, error: "no ceo_digest_email set" });
  const { data, error } = await db.rpc("dee_ceo_digest", { p_hours: 3 });
  if (error || !data) return json({ ok: false, error: error?.message || "no numbers" }, 500);
  const mail = build(data);
  return json({ ok: true, ...(await send(to, mail)) });
});
