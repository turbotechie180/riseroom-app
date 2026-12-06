// TURBO help desk · free WhatsApp menu bot for Riseroom, TURBO Pay and DEE RECORDS (+234 724 051 7341)
// No AI, so no AI cost. Members tap a menu and get fixed answers, or their own balance and withdrawals.
// Meta's first 1,000 replies a month are free: the bot stops at wa_bot_month_cap (950) and you answer from your phone.
// Order of rules for every message:
//   1. you replied from your phone in the last 12 hours        -> quiet (you're handling it)
//   2. "Talk to a person", or typing person / human / agent    -> quiet in that chat for 24 hours
//   3. menu taps and "alert me"                                 -> answered, always
//   3b. DEE RECORDS, partnership, sponsorship, booking or press messages -> "a person will reply", quiet 24 hours
//   4. first message of the day                                 -> greeting + menu; people from an ad or without an
//                                                                  account get a short welcome with the join link
//      ...except chats you've replied to yourself in the last 30 days (friends, partners, clients): the bot stays
//      quiet there unless they type "menu"
//   5. any other typed message                                  -> "a person will reply" (once an hour); you answer
// Secrets: WA_TOKEN (permanent token from a Meta system user), META_APP_SECRET (Meta app > App settings > Basic),
//          WA_VERIFY_TOKEN (any word you make up; also typed in Meta). Optional: WA_PHONE_ID, WA_WABA_ID.
// JWT verification: OFF (Meta signs every call with your app secret instead).
// One-time setup: open  .../functions/v1/turbo-whatsapp?setup=<your WA_VERIFY_TOKEN>  in a browser.
// Withdrawal alerts: the database calls this when a withdrawal is confirmed (header x-topup-worker-secret).
// The alert is sent only if the member messaged 7341 in the last 24 hours, so it is a free reply, never a paid template.
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v25.0";
const env = (n: string, d = "") => Deno.env.get(n) || d;
const PHONE_ID = env("WA_PHONE_ID", "1550203031503906");
const WABA_ID = env("WA_WABA_ID", "1826608708346422");
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b, null, 2), { status: s, headers: { "Content-Type": "application/json" } });
const N = (n: unknown) => "₦" + Number(n || 0).toLocaleString("en-NG");

const HUMAN_RX = /^\s*(talk to (a )?(person|human|someone)|person|human|agent|customer (care|service)|support team|real person)\s*[.!]*\s*$/i;
const VERIFY_RX = /^\s*verify\s*(\d{6})\s*$/i;   // "VERIFY 123456" from the app's Verify my number button
const BIZ_RX = /dee records|launchpad|sponsor|advertis|partner|invest|press|booking|collaborat|talk about/i;   // business chats: a person answers
const ALERT_RX = /\b(alert|notify|tell|message) me\b|withdrawal lands/i;
const MENU_RX = /^\s*(hi+|hello+|hey+|menu|start|help|good (morning|afternoon|evening)|hy|hiya|howdy|helo)\b/i;

const MENU = [
  { id: "bal", title: "My balance", description: "Your Riseroom wallet right now" },
  { id: "wd", title: "My withdrawals", description: "Status of your last withdrawals" },
  { id: "howwd", title: "How to withdraw", description: "Free days, ₦50 charge, break early 50/50" },
  { id: "earn", title: "How to earn", description: "₦10 a song, tasks, invites, levels" },
  { id: "artist", title: "For artists", description: "Submit, promote, distribute your music" },
  { id: "pay", title: "Payments & airtime", description: "Add money, airtime, gift cards" },
  { id: "safe", title: "PIN & safety", description: "Your TURBO Pay PIN and scam warnings" },
  { id: "person", title: "Talk to a person", description: "The TURBO team replies in this chat" },
];

const ANSWERS: Record<string, string> = {
  howwd: "*Withdrawals*\n• From ₦500, to a bank account in your own name, with a ₦50 charge.\n• *Tuesday and Friday are free days*: ₦500 sends ₦450.\n• Other days: *break early up to 3 times a month at 50/50*. You get half, half is the early fee, plus ₦50, so ₦500 sends ₦200.\n• TURBO Pay sends it instantly. If a check is needed, it arrives within 24 hours.\n• Every withdrawal needs your 4-digit TURBO Pay PIN.\nOpen riseroom.com.ng and tap Wallet, then Withdraw.",
  earn: "*How to earn on Riseroom*\n• Play a new song for 60 seconds with Riseroom open: *₦10* a song, up to 5 songs a day, once per song a day. Limits reset at midnight.\n• Daily tasks pay extra: send a clear screenshot as proof.\n• Invite friends: ₦50 each, plus ₦100 when they make their first paid order.\n• Song of the Day and top listener codes.\n• Levels: Newbie, Scout (25 songs), Tastemaker (100), Legend (300).\nYour own songs don't earn. Bots and fake accounts aren't allowed.",
  artist: "*For artists*\n• Submit a song: ₦1,550. DEE RECORDS reviews it, then real members play it in Listen & Earn.\n• Promote it: real members share your song on WhatsApp, X, Instagram and more, from ₦500. Every share is checked.\n• Release it to the major stores: single ₦5,000, EP ₦12,000, album ₦20,000. You keep 100% of your rights.\n• Playlist pitching from ₦200.\nOpen riseroom.com.ng and tap Submit.",
  pay: "*Payments & airtime*\n• Add money by card or bank transfer with TURBO Pay. It pays for promotions, gift cards and services, but can't be withdrawn.\n• Airtime comes from your wallet earnings: ₦50 to ₦200 per top-up, with a small daily limit. It needs your PIN.\n• Gift cards: ₦100 to ₦1,000.\nAll payments are processed securely by Flutterwave.",
  safe: "*PIN & safety*\n• Your 4-digit TURBO Pay PIN protects every withdrawal and airtime top-up.\n• *Riseroom and TURBO will never ask for your PIN, password, OTP or card details*, not even in this chat.\n• Forgot your PIN? Type *person* and the team will help you.\n• Only trust riseroom.com.ng, turbocore.com.ng and deerecords.com.ng.",
};

async function validSignature(raw: string, header: string | null) {
  const secret = env("META_APP_SECRET");
  if (!secret || !header || !header.startsWith("sha256=")) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(raw)));
  const hex = Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("");
  const want = header.slice(7);
  if (want.length !== hex.length) return false;
  let diff = 0; for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

async function graph(path: string, body?: Record<string, unknown>) {
  const r = await fetch(`${GRAPH}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json().catch(() => ({}));
}

// every reply is one message, with the menu button under it
async function reply(to: string, text: string, withMenu = true) {
  const body = text.trim().slice(0, 1000);
  const res = withMenu
    ? await graph(`${PHONE_ID}/messages`, { messaging_product: "whatsapp", to, type: "interactive", interactive: {
        type: "list", body: { text: body }, footer: { text: "TURBO help desk · Riseroom" },
        action: { button: "Menu", sections: [{ title: "How can we help?", rows: MENU }] } } })
    : await graph(`${PHONE_ID}/messages`, { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } });
  await db.from("dee_wa_messages").insert({ wa_id: to, direction: "bot", body, wa_msg_id: res?.messages?.[0]?.id || null });
  if (res?.error) console.error("send failed", JSON.stringify(res.error).slice(0, 300));
}
const pause = (wa_id: string, hours: number) =>
  db.from("dee_wa_chats").upsert({ wa_id, paused_until: new Date(Date.now() + hours * 3600e3).toISOString() }, { onConflict: "wa_id" });

async function accountAnswer(wa_id: string, which: "bal" | "wd") {
  const { data: m } = await db.rpc("dee_wa_member_context", { p_wa: wa_id });
  if (!m || !m.found) {
    return m?.reason === "several accounts use this number"
      ? "More than one Riseroom account uses this WhatsApp number, so I can't show account details here. Sign in at riseroom.com.ng to see your wallet, or type *person*."
      : "I couldn't find a Riseroom account with this WhatsApp number. If you have one, check the phone number in your Riseroom profile. New here? Join free at riseroom.com.ng, or type *person*.";
  }
  const next = m.next_free_withdrawal === "today" ? "today" : String(m.next_free_withdrawal || "Tuesday");
  if (which === "bal") {
    return `*Your Riseroom balance: ${N(m.balance_naira)}*\n• Earnings you can withdraw: ${N(m.earnings_naira)}\n• Added money: ${N(m.added_money_naira)}` +
      (Number(m.owed_naira) > 0 ? `\n• Owed: ${N(m.owed_naira)}` : "") +
      `\n• Level: ${m.level} · ${m.paid_listens_today} paid songs today\nNext free withdrawal: *${next}*. Early breaks left this month: ${m.early_withdrawals_left_this_month} of 3.`;
  }
  const list = Array.isArray(m.recent_withdrawals) ? m.recent_withdrawals : [];
  if (!list.length) return `You haven't made a withdrawal yet. Next free withdrawal: *${next}*. Early breaks left this month: ${m.early_withdrawals_left_this_month} of 3.`;
  return "*Your last withdrawals*\n" + list.map((w: any) => `• ${N(w.amount_naira)} · ${w.requested_at}\n  ${w.status}`).join("\n") +
    `\nEarly breaks left this month: ${m.early_withdrawals_left_this_month} of 3. A withdrawal waiting more than 24 hours? Type *person*.`;
}

async function handleMessage(m: any, name: string) {
  const from = String(m.from || ""); if (!from) return;
  const pick = m?.interactive?.list_reply?.id || m?.interactive?.button_reply?.id || "";
  const text = String(m?.text?.body || m?.interactive?.list_reply?.title || m?.interactive?.button_reply?.title || m?.button?.text || "").trim();
  const { data: fresh } = await db.from("dee_wa_messages").insert({ wa_id: from, direction: "in", body: text || `[${m.type}]`, wa_msg_id: m.id }).select("id");
  if (!fresh || !fresh.length) return;   // Meta delivered it twice
  const { data: chat } = await db.from("dee_wa_chats").select("paused_until, last_greet_at").eq("wa_id", from).maybeSingle();
  await db.from("dee_wa_chats").upsert({ wa_id: from, name: name || null, last_in_at: new Date().toISOString() }, { onConflict: "wa_id" });

  // number verification works even when the chat is paused: it proves this WhatsApp number belongs to the account
  const vm = text.match(VERIFY_RX);
  if (vm) {
    const { data: v } = await db.rpc("dee_wa_verify_code", { p_wa: from, p_code: vm[1] });
    if (!env("WA_TOKEN")) return;
    const msg = v?.ok ? `✅ Your number is verified${v.name ? ", " + String(v.name).split(" ")[0] : ""}. Go back to Riseroom: your profile now shows *Verified*.`
      : v?.reason === "used" ? "This WhatsApp number already verifies another Riseroom account. One person, one account. Type *person* if you think this is a mistake."
      : "That code has expired or is wrong. In Riseroom, open Profile and tap *Verify my number* again.";
    return reply(from, msg, false);
  }
  const { data: st } = await db.from("dee_spend_settings").select("wa_bot_on, wa_bot_month_cap").eq("id", true).maybeSingle();
  if (st && st.wa_bot_on === false) return;
  if (!env("WA_TOKEN")) return;
  if (chat?.paused_until && Date.parse(chat.paused_until) > Date.now()) return;   // a person is handling this chat
  // stay inside Meta's free 1,000 replies a month
  const monthStart = new Date(new Date(Date.now() + 3600e3).toISOString().slice(0, 7) + "-01T00:00:00+01:00").toISOString();
  const { count: sent } = await db.from("dee_wa_messages").select("id", { count: "exact", head: true }).eq("direction", "bot").gte("created_at", monthStart);
  if ((sent || 0) >= Number(st?.wa_bot_month_cap ?? 950)) return;                // over the free replies: you answer from your phone
  graph(`${PHONE_ID}/messages`, { messaging_product: "whatsapp", status: "read", message_id: m.id }).catch(() => {});

  const first = (name || "").split(" ")[0];
  if (pick === "person" || HUMAN_RX.test(text)) {
    await pause(from, 24);
    return reply(from, "Okay. A person from the TURBO team will reply in this chat soon. The menu will stay quiet here until then.", false);
  }
  if (pick === "bal" || pick === "wd") return reply(from, await accountAnswer(from, pick));
  if (ALERT_RX.test(text)) return reply(from, "Done ✅ TURBO will message you here the moment your withdrawal reaches your bank. Alerts work for 24 hours after your last message.");
  if (ANSWERS[pick]) return reply(from, ANSWERS[pick]);

  if (BIZ_RX.test(text)) {
    await pause(from, 24);
    return reply(from, `Thanks for reaching ${/dee records|launchpad/i.test(text) ? "DEE RECORDS" : "TURBO"} 🙌 A person from the team will reply in this chat soon.`, false);
  }
  // chats you answer yourself (friends, partners, clients) stay quiet unless they ask for the menu
  const { count: yours } = await db.from("dee_wa_messages").select("id", { count: "exact", head: true }).eq("wa_id", from).eq("direction", "echo").gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString());
  const wantsMenu = MENU_RX.test(text);
  if ((yours || 0) > 0 && !wantsMenu) return;

  // typed message: greet with the menu once a day; after that, leave typed questions for a person
  const greetedToday = chat?.last_greet_at && Date.now() - Date.parse(chat.last_greet_at) < 24 * 3600e3;
  if (!greetedToday || wantsMenu) {
    await db.from("dee_wa_chats").update({ last_greet_at: new Date().toISOString() }).eq("wa_id", from);
    const { data: who } = await db.rpc("dee_wa_member_context", { p_wa: from });
    if (m?.referral || !who?.found) {   // came from an ad, or has no Riseroom account yet
      return reply(from, `Welcome to Riseroom${first ? ", " + first : ""} 👋\n• Music lovers: play new songs for 60 seconds and earn *₦10* each, then withdraw to your bank.\n• Artists: get real listeners for your songs, reviewed by DEE RECORDS.\nJoin free: riseroom.com.ng\nTap *Menu* for more, or type *person* to talk to the team.`);
    }
    return reply(from, `Hi${first ? " " + first : ""} 👋 This is the TURBO help desk for Riseroom, TURBO Pay and DEE RECORDS.\nTap *Menu* for your balance, withdrawals and quick answers, or type *person* to talk to the team.`);
  }
  const { data: lastNote } = await db.from("dee_wa_messages").select("created_at").eq("wa_id", from).eq("direction", "bot").like("body", "Thanks, we've got your message%").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!lastNote || Date.now() - Date.parse(lastNote.created_at) > 3600e3) {
    return reply(from, "Thanks, we've got your message. A person from the TURBO team will reply here soon. For quick answers, tap *Menu*.");
  }
}

// free withdrawal alert: only inside the 24-hour window the member opened by messaging us
async function notifyWithdrawal(id: string) {
  if (!env("WA_TOKEN")) return { skipped: "WA_TOKEN not set" };
  const { data: w } = await db.from("dee_earning_withdrawals").select("id, auth_user_id, amount_kobo, bank_name, account_number, status").eq("id", id).maybeSingle();
  if (!w || w.status !== "paid") return { skipped: "not paid" };
  const { data: acc } = await db.from("dee_artist_accounts").select("phone").eq("auth_user_id", w.auth_user_id).maybeSingle();
  const d = String(acc?.phone || "").replace(/\D/g, "").slice(-10);
  if (d.length !== 10) return { skipped: "no phone number on the account" };
  const to = "234" + d;
  const { data: chat } = await db.from("dee_wa_chats").select("last_in_at").eq("wa_id", to).maybeSingle();
  if (!chat?.last_in_at || Date.now() - Date.parse(chat.last_in_at) > 23.5 * 3600e3) return { skipped: "no open chat, so an alert would cost money" };
  const { data: st } = await db.from("dee_spend_settings").select("wa_bot_on, wa_bot_month_cap").eq("id", true).maybeSingle();
  if (st && st.wa_bot_on === false) return { skipped: "bot is off" };
  const monthStart = new Date(new Date(Date.now() + 3600e3).toISOString().slice(0, 7) + "-01T00:00:00+01:00").toISOString();
  const { count: sent } = await db.from("dee_wa_messages").select("id", { count: "exact", head: true }).eq("direction", "bot").gte("created_at", monthStart);
  if ((sent || 0) >= Number(st?.wa_bot_month_cap ?? 950)) return { skipped: "monthly free replies used" };
  const naira = Math.max(Math.round(Number(w.amount_kobo || 0) / 100) - 50, 0);
  const body = `✅ *TURBO Pay:* your ${N(naira)} withdrawal has reached ${w.bank_name || "your bank"} •••• ${String(w.account_number || "").slice(-4)}. Thank you for using Riseroom!`;
  const { data: claim } = await db.from("dee_wa_messages").insert({ wa_id: to, direction: "bot", body, wa_msg_id: `alert-${w.id}` }).select("id");
  if (!claim || !claim.length) return { skipped: "already sent" };   // one alert per withdrawal
  const res = await graph(`${PHONE_ID}/messages`, { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } });
  if (res?.error) { console.error("alert failed", JSON.stringify(res.error).slice(0, 300)); return { ok: false, error: res.error?.message }; }
  return { ok: true, sent_to: to };
}

async function handleEcho(e: any) {
  const to = String(e?.to || ""); if (!to) return;
  const { data: fresh } = await db.from("dee_wa_messages").insert({ wa_id: to, direction: "echo", body: String(e?.text?.body || `[${e?.type || "message"}]`), wa_msg_id: e?.id || null }).select("id");
  if (fresh && fresh.length) await pause(to, 12);   // you replied from your phone: the bot steps back
}

async function handle(payload: any) {
  for (const entry of payload?.entry || []) {
    for (const ch of entry?.changes || []) {
      const v = ch?.value || {};
      if (ch?.field === "smb_message_echoes") { for (const e of v.message_echoes || v.messages || []) await handleEcho(e).catch((x) => console.error(String(x))); continue; }
      if (ch?.field !== "messages") continue;
      const names: Record<string, string> = {};
      for (const c of v.contacts || []) names[c.wa_id] = c?.profile?.name || "";
      for (const m of v.messages || []) await handleMessage(m, names[m.from] || "").catch((x) => console.error(String(x)));
    }
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const word = env("WA_VERIFY_TOKEN");
    // one-time setup check: connects the app to the TURBO WhatsApp account and tests the token
    if (word && url.searchParams.get("setup") === word) {
      const sub = await graph(`${WABA_ID}/subscribed_apps`, {});
      const phone = await graph(`${PHONE_ID}?fields=display_phone_number,verified_name,name_status,quality_rating`);
      return json({ connected_to_whatsapp_account: sub?.success === true, whatsapp_account_answer: sub, phone_number: phone,
        app_secret_set: !!env("META_APP_SECRET"), next: "In Meta, set the webhook to this function's address and tick messages and smb_message_echoes." });
    }
    // Meta's webhook check
    const ok = word !== "" && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === word;
    return ok ? new Response(url.searchParams.get("hub.challenge") || "", { status: 200 }) : new Response("Not allowed", { status: 403 });
  }
  if (req.method !== "POST") return json({ ok: true });
  const worker = env("TOPUP_WORKER_SECRET");
  if (worker && req.headers.get("x-topup-worker-secret") === worker) {   // a call from the database, not from Meta
    const b = await req.json().catch(() => ({}));
    if (b?.notify === "withdrawal" && b?.id) return json(await notifyWithdrawal(String(b.id)));
    return json({ ok: false, error: "unknown request" }, 400);
  }
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) return json({ error: "Bad signature" }, 401);
  let payload: any = {}; try { payload = JSON.parse(raw); } catch (_) { return json({ ok: true }); }
  const work = handle(payload);
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) { rt.waitUntil(work); return json({ ok: true }); }   // answer Meta at once, reply in the background
  await work; return json({ ok: true });
});
