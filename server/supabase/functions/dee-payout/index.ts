// DEE RECORDS · dee-payout (admin wallet + bank list + account check)
// Used by: Riseroom app and website (banks, resolve), DEE admin wallet (set_pin, manual_paid).
// Instant automatic payouts are a different function: dee-payout-send.
// Secrets: FLW_SECRET_KEY, FIXIE_URL (same as dee-payout-send). JWT verification: OFF (this code checks sign-in itself).
import { createClient } from "npm:@supabase/supabase-js@2";

const FLW = "https://api.flutterwave.com/v3";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

let proxyClient: any = null;
const PROXY = Deno.env.get("FIXIE_URL") || Deno.env.get("STATIC_PROXY_URL") || "";
if (PROXY) { try { proxyClient = (Deno as any).createHttpClient({ proxy: { url: PROXY } }); } catch (_) { proxyClient = null; } }
const flw = (path: string, key: string, init: RequestInit = {}) =>
  fetch(FLW + path, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) }, ...(proxyClient ? { client: proxyClient } : {}) } as any);

const norm = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\b(bank|plc|limited|ltd|nigeria|mfb|microfinance|of|the)\b/g, " ").replace(/\s+/g, " ").trim();
const ALIAS: Record<string, string> = { "gtbank": "guaranty trust", "gtb": "guaranty trust", "uba": "united africa", "fcmb": "first city monument", "fbn": "first" };

// Flutterwave's bank list: kept in memory, saved in dee_flw_banks, fetched through the static IP at most once a week
let BANKS: any[] | null = null, banksAt = 0;
async function loadBanks(key: string, db: any) {
  if (BANKS && Date.now() - banksAt < 6 * 3600e3) return BANKS;
  const sorted = (l: any[]) => l.map((b: any) => ({ code: String(b.code), name: String(b.name) })).sort((a: any, b: any) => a.name.localeCompare(b.name));
  const { data: saved } = await db.from("dee_flw_banks").select("code, name, updated_at").limit(3000);
  const newest = Math.max(0, ...(saved || []).map((b: any) => Date.parse(b.updated_at) || 0));
  if (saved && saved.length && Date.now() - newest < 7 * 864e5) { BANKS = sorted(saved); banksAt = Date.now(); return BANKS; }
  await db.rpc("dee__flw_call", { p_kind: "banks" });
  const r = await flw("/banks/NG", key); const j = await r.json().catch(() => ({}));
  const list = Array.isArray(j?.data) ? sorted(j.data) : [];
  if (list.length) {
    BANKS = list; banksAt = Date.now();
    const now = new Date().toISOString();
    await db.from("dee_flw_banks").upsert(list.map((b: any) => ({ ...b, updated_at: now })), { onConflict: "code" });
  } else if (saved && saved.length) { BANKS = sorted(saved); banksAt = Date.now(); }
  return BANKS || [];
}
function findBank(list: any[], code: string, name: string) {
  if (code) { const b = list.find((x) => x.code === code); if (b) return b; }
  const want = norm(ALIAS[norm(name)] || name), first = want.split(" ")[0] || want;
  return list.find((b) => norm(b.name) === want) || list.find((b) => norm(b.name).includes(want) || want.includes(norm(b.name))) || list.find((b) => norm(b.name).split(" ")[0] === first) || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: who } = await admin.auth.getUser(token);
  const user = who?.user;
  if (!user) return json({ ok: false, error: "Please sign in again." }, 401);
  const asUser = createClient(url, anon || service, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  const key = ["FLW_SECRET_KEY", "FLUTTERWAVE_SECRET_KEY", "FLW_SECRET"].map((n) => Deno.env.get(n) || "").find((v) => v.startsWith("FLWSECK")) || "";

  // ---------- Anyone signed in: bank list and account name check ----------
  if (action === "banks") {
    if (!key) return json({ ok: false, error: "Bank list is not available right now." });
    const banks = await loadBanks(key, admin);
    return json({ ok: banks.length > 0, banks, error: banks.length ? undefined : "Could not load banks." });
  }
  if (action === "resolve") {
    const num = String(body.account_number || "").replace(/\D/g, "");
    if (num.length !== 10) return json({ ok: false, error: "Enter a 10-digit account number." });
    if (!key) return json({ ok: false, error: "Account check is not available right now." });
    const bank = findBank(await loadBanks(key, admin), String(body.bank_code || ""), String(body.bank_name || ""));
    if (!bank) return json({ ok: false, error: "Choose your bank from the list." });
    // checked before? use the saved name and spare the static IP
    const { data: known } = await admin.from("dee_verified_bank_accounts").select("account_name, verified_at").eq("account_number", num).eq("bank_code", bank.code).maybeSingle();
    if (known && Date.now() - Date.parse(known.verified_at) < 180 * 864e5) return json({ ok: true, account_name: known.account_name, bank_code: bank.code, bank_name: bank.name });
    const { data: lim } = await admin.from("dee_spend_settings").select("proxy_month_limit").eq("id", true).maybeSingle();
    const { data: used } = await admin.rpc("dee_flw_month_used");
    if (Number(used || 0) >= Number(lim?.proxy_month_limit ?? 480) + 15) return json({ ok: false, error: "Bank checks are busy right now. Please try again tomorrow, or message Riseroom on WhatsApp." });
    await admin.rpc("dee__flw_call", { p_kind: "resolve" });
    const r = await flw("/accounts/resolve", key, { method: "POST", body: JSON.stringify({ account_number: num, account_bank: bank.code }) });
    const j = await r.json().catch(() => ({}));
    const name = j?.data?.account_name || "";
    if (name) await admin.from("dee_verified_bank_accounts").upsert({ account_number: num, bank_code: bank.code, account_name: name, verified_at: new Date().toISOString() }, { onConflict: "account_number,bank_code" });
    return name ? json({ ok: true, account_name: name, bank_code: bank.code, bank_name: bank.name }) : json({ ok: false, error: "We couldn't confirm that account. Check the number and bank." });
  }

  // ---------- Staff only from here ----------
  const { data: isStaff } = await asUser.rpc("dee_can_manage_site");
  if (isStaff !== true) return json({ ok: false, error: "Staff only." }, 403);

  if (action === "set_pin") {
    const { data, error } = await admin.rpc("dee_admin_pin_save", { p_user: user.id, p_new: String(body.new_pin || ""), p_current: String(body.current_pin || "") });
    if (error) return json({ ok: false, error: error.message });
    return json(data);
  }

  if (action === "manual_paid") {
    const id = String(body.withdrawal_id || ""), note = String(body.note || "").trim();
    if (!id) return json({ ok: false, error: "Missing withdrawal." });
    if (note.length < 6) return json({ ok: false, error: "Paste the transfer reference or session ID first." });
    const { data: chk, error: pe } = await admin.rpc("dee_admin_pin_check", { p_user: user.id, p_pin: String(body.pin || "") });
    if (pe) return json({ ok: false, error: pe.message });
    if (!chk?.ok) return json({ ok: false, error: chk?.error || "Wrong PIN." });

    const { data: done, error } = await admin.from("dee_earning_withdrawals")
      .update({ status: "paid", payment_reference: note.slice(0, 120), reviewed_at: new Date().toISOString(), reviewed_by: user.email || "admin", admin_note: "Paid by hand by " + (user.email || "admin") })
      .eq("id", id).eq("status", "pending")
      .or("payment_reference.is.null,payment_reference.not.like.SENDING-*")
      .select("id, auth_user_id");
    if (error) return json({ ok: false, error: error.message });
    if (!done || !done.length) return json({ ok: false, error: "This withdrawal is no longer pending (it may have been paid automatically). Refresh the page." });
    await admin.from("dee_earning_ledger").update({ status: "paid" }).eq("withdrawal_id", id).eq("status", "requested");
    return json({ ok: true });
  }

  return json({ ok: false, error: "Unknown action." }, 400);
});
