// TURBO Pay · Riseroom instant withdrawals (Flutterwave Transfers, through the Fixie static IPs)
// Called by the database right after a withdrawal request, and by staff "retry".
// For each PENDING withdrawal it:
//   1. checks the safety rules (instant payouts on, account age, daily budget, not already claimed)
//   2. finds the bank code (saved bank list) and checks the account name (once per account, then remembered)
//   3. sends the transfer; on success marks the withdrawal PAID (payment_reference FLW-...)
// Anything that can't be paid stays PENDING with "Auto payout: <reason>" in admin_note, for staff.
// Every request through the static IP is counted (dee_flw_calls). Near the monthly limit, payouts go to the
// manual queue instead, so the Fixie plan never runs out mid-payout.
// Secrets: FLW_SECRET_KEY, TOPUP_WORKER_SECRET (same as airtime), FIXIE_URL.
import { createClient } from "npm:@supabase/supabase-js@2";

const FLW = "https://api.flutterwave.com/v3";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
let proxyClient: any = null, proxyError = "";
const PROXY = Deno.env.get("FIXIE_URL") || Deno.env.get("STATIC_PROXY_URL") || "";
if (PROXY) { try { proxyClient = (Deno as any).createHttpClient({ proxy: { url: PROXY } }); } catch (e) { proxyError = String(e).slice(0, 120); } }
const flw = (path: string, key: string, init: RequestInit = {}) =>
  fetch(FLW + path, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) }, ...(proxyClient ? { client: proxyClient } : {}) } as any);

const norm = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\b(bank|plc|limited|ltd|nigeria|mfb|microfinance|of|the)\b/g, " ").replace(/\s+/g, " ").trim();
const ALIAS: Record<string, string> = { "gtbank": "guaranty trust", "gtb": "guaranty trust", "uba": "united africa", "fcmb": "first city monument", "fbn": "first", "first": "first" };
function nameMatches(a: string, b: string) {
  const A = norm(a).split(" ").filter((w) => w.length > 2), B = new Set(norm(b).split(" ").filter((w) => w.length > 2));
  return A.filter((w) => B.has(w)).length >= Math.min(2, A.length);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = Deno.env.get("TOPUP_WORKER_SECRET") || "";
  if (!secret || req.headers.get("x-topup-worker-secret") !== secret) return json({ error: "Not allowed" }, 401);
  const key = ["FLW_SECRET_KEY", "FLUTTERWAVE_SECRET_KEY", "FLW_SECRET"].map((n) => Deno.env.get(n) || "").find((v) => v.startsWith("FLWSECK")) || "";
  if (!key) return json({ error: "No Flutterwave secret key" }, 500);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  // every Flutterwave request goes through the static IP, so count it
  const call = async (kind: string, path: string, init: RequestInit = {}) => { await db.rpc("dee__flw_call", { p_kind: kind }); return flw(path, key, init); };
  const { data: lim } = await db.from("dee_spend_settings").select("proxy_month_limit").eq("id", true).maybeSingle();
  const monthLimit = Number(lim?.proxy_month_limit ?? 480);
  const monthUsed = async () => { const { data } = await db.rpc("dee_flw_month_used"); return Number(data || 0); };
  // ---- Backup check that sent transfers really arrived (hourly) ----
  // The flw-webhook function normally confirms them the moment the bank answers. This only checks
  // transfers still unconfirmed after 45 minutes. A failed transfer goes back to the admin wallet
  // (pending, with the reason) and the member's money returns to "withdrawing".
  if (body.verify) {
    const since = new Date(Date.now() - 3 * 864e5).toISOString(), quiet = new Date(Date.now() - 45 * 60e3).toISOString();
    if ((await monthUsed()) >= monthLimit) return json({ ok: true, skipped: "monthly static IP limit reached" });
    const { data: sent } = await db.from("dee_earning_withdrawals").select("id, auth_user_id, amount_kobo, payment_reference, admin_note")
      .eq("status", "paid").like("payment_reference", "FLW-%").like("admin_note", "Sent instantly%").gte("reviewed_at", since).lte("reviewed_at", quiet).limit(10);
    const out: any[] = [];
    for (const w of sent || []) {
      const tid = String(w.payment_reference).slice(4);
      const r = await call("verify", `/transfers/${tid}`); const j = await r.json().catch(() => ({}));
      const st2 = String(j?.data?.status || "").toUpperCase(), why = String(j?.data?.complete_message || j?.message || "");
      if (st2 === "SUCCESSFUL") {
        await db.from("dee_earning_withdrawals").update({ admin_note: `Confirmed by the bank · ${String(w.admin_note).replace(/^Sent instantly /, "sent ")}`.slice(0, 300) }).eq("id", w.id);
        out.push({ id: w.id, confirmed: true });
      } else if (st2 === "FAILED") {
        await db.from("dee_earning_withdrawals").update({ status: "pending", payment_reference: null, reviewed_at: null, reviewed_by: null,
          admin_note: `Auto payout: Flutterwave transfer failed (${why || "no reason given"}). Check, then retry.`.slice(0, 300) }).eq("id", w.id).eq("status", "paid");
        await db.from("dee_earning_ledger").update({ status: "requested" }).eq("withdrawal_id", w.id).eq("status", "paid");
        await db.from("dee_artist_notifications").insert({ auth_user_id: w.auth_user_id, title: "Your withdrawal is delayed",
          message: "The bank did not accept the transfer. Riseroom is checking it and will send it again within 24 hours." });
        out.push({ id: w.id, failed: why });
      }
    }
    return json({ ok: true, checked: (sent || []).length, results: out });
  }


  const { data: st } = await db.from("dee_spend_settings").select("payout_auto, payout_auto_daily_cap_kobo, payout_min_account_days").eq("id", true).maybeSingle();
  if (!st?.payout_auto) return json({ ok: true, skipped: "instant payouts are off" });

  const lagosNow = new Date(Date.now() + 3600e3);
  const dayStart = new Date(Date.UTC(lagosNow.getUTCFullYear(), lagosNow.getUTCMonth(), lagosNow.getUTCDate()) - 3600e3).toISOString();
  const { data: paidToday } = await db.from("dee_earning_withdrawals").select("amount_kobo").eq("status", "paid").like("payment_reference", "FLW-%").gte("reviewed_at", dayStart);
  let spent = (paidToday || []).reduce((a: number, r: any) => a + Number(r.amount_kobo || 0), 0);
  const cap = Number(st.payout_auto_daily_cap_kobo || 2000000), minDays = Number(st.payout_min_account_days ?? 7);

  let q = db.from("dee_earning_withdrawals").select("id, auth_user_id, amount_kobo, bank_name, account_name, account_number, admin_note, created_at")
    .eq("status", "pending").is("payment_reference", null).order("created_at").limit(10);
  if (body.id) q = q.eq("id", body.id);
  else q = q.or("admin_note.is.null");   // "retry all" only clears notes that are safe to retry; review cases keep theirs
  const { data: rows, error } = await q;
  if (error) return json({ error: error.message }, 500);

  // Flutterwave's bank list, saved in dee_flw_banks and refreshed once a week
  let banks: any[] | null = null;
  const getBanks = async () => {
    const { data: saved } = await db.from("dee_flw_banks").select("code, name, updated_at").limit(3000);
    const newest = Math.max(0, ...(saved || []).map((b: any) => Date.parse(b.updated_at) || 0));
    if (saved && saved.length && Date.now() - newest < 7 * 864e5) return saved;
    const r = await call("banks", "/banks/NG"); const j = await r.json().catch(() => ({}));
    const list = Array.isArray(j?.data) ? j.data.map((b: any) => ({ code: String(b.code), name: String(b.name) })) : [];
    if (list.length) { const now = new Date().toISOString(); await db.from("dee_flw_banks").upsert(list.map((b: any) => ({ ...b, updated_at: now })), { onConflict: "code" }); return list; }
    return saved && saved.length ? saved : [];
  };
  const results: any[] = [];
  for (const w of rows || []) {
    const note = async (why: string) => { await db.from("dee_earning_withdrawals").update({ admin_note: `Auto payout: ${why}`.slice(0, 300), payment_reference: null }).eq("id", w.id).eq("status", "pending"); results.push({ id: w.id, manual: why }); };
    const amt = Number(w.amount_kobo || 0);
    // owner test account: no limits, no review
    const { data: isTest } = await db.rpc("dee__is_test_account", { p_user: w.auth_user_id });
    const force = !!body.force || isTest === true;
    if (!isTest && spent + amt > cap) { await note("daily instant budget reached; pay by hand or retry tomorrow"); continue; }
    // the static IP plan: each payout needs up to 3 requests (bank list, account check, transfer)
    const used = await monthUsed();
    if (used + 3 > monthLimit) { await note(`static IP monthly limit reached (${used} of ${monthLimit} requests). Pay by hand from the Flutterwave dashboard`); continue; }

    // account age
    const { data: acc } = await db.from("dee_artist_accounts").select("created_at, account_status").eq("auth_user_id", w.auth_user_id).maybeSingle();
    const ageDays = acc?.created_at ? (Date.now() - Date.parse(acc.created_at)) / 864e5 : 0;
    if (!isTest && acc?.account_status && acc.account_status !== "active") { await note("account is not active"); continue; }
    if (!force && ageDays < minDays) { await note(`account is ${Math.floor(ageDays)} days old (instant from ${minDays} days)`); continue; }

    // flags: staff-flagged members, and a bank account used by another member, go to review (staff retry = force)
    if (!force) {
      const { data: fl } = await db.from("dee_payout_flags").select("reason").eq("auth_user_id", w.auth_user_id).maybeSingle();
      if (fl) { await note(`flagged for review${fl.reason ? ": " + fl.reason : ""}`); continue; }
      const { data: shared } = await db.from("dee_earning_withdrawals").select("auth_user_id").eq("account_number", w.account_number).neq("auth_user_id", w.auth_user_id).limit(1);
      if (shared && shared.length) { await note("this bank account was used by another member; check before paying"); continue; }
    }

    // claim it so it can never be sent twice
    // staff retries get a fresh reference (Flutterwave refuses a reused one); the SENDING claim below still stops double sends
    const ref = body.force ? `TURBO-${w.id}-R${Date.now().toString(36)}` : `TURBO-${w.id}`;
    const { data: claimed } = await db.from("dee_earning_withdrawals").update({ payment_reference: `SENDING-${w.id}` })
      .eq("id", w.id).eq("status", "pending").is("payment_reference", null).select("id");
    if (!claimed || !claimed.length) continue;

    try {
      if (!banks) { banks = await getBanks(); if (!banks.length) { banks = null; await note(`could not load banks ${proxyClient ? "" : "[no proxy: " + (proxyError || "FIXIE_URL missing") + "]"}`); continue; } }
      const want = norm(ALIAS[norm(w.bank_name)] || w.bank_name);
      const first = want.split(" ")[0] || want;
      const bank = banks.find((b: any) => norm(b.name) === want)
        || banks.find((b: any) => norm(b.name).includes(want) || want.includes(norm(b.name)))
        || banks.find((b: any) => norm(b.name).split(" ")[0] === first);
      if (!bank) { await note(`bank "${w.bank_name}" not found in Flutterwave's list`); continue; }

      // account name: checked once with Flutterwave, then remembered for 180 days
      let realName = "";
      const { data: known } = await db.from("dee_verified_bank_accounts").select("account_name, verified_at").eq("account_number", w.account_number).eq("bank_code", String(bank.code)).maybeSingle();
      if (known && Date.now() - Date.parse(known.verified_at) < 180 * 864e5) realName = known.account_name;
      else {
        const rr = await call("resolve", "/accounts/resolve", { method: "POST", body: JSON.stringify({ account_number: w.account_number, account_bank: bank.code }) });
        const rj = await rr.json().catch(() => ({}));
        realName = rj?.data?.account_name || "";
        if (!realName) { await note(`account check failed: ${String(rj?.message || rr.status)}`); continue; }
        await db.from("dee_verified_bank_accounts").upsert({ account_number: w.account_number, bank_code: String(bank.code), account_name: realName, verified_at: new Date().toISOString() }, { onConflict: "account_number,bank_code" });
      }
      if (!nameMatches(w.account_name, realName)) { await note(`name check failed: bank says "${realName}"`); continue; }

      const naira = Math.round(amt / 100) - 50;   // ₦50 withdrawal charge, same as the admin wallet
      if (naira <= 0) { await note("amount too small after the ₦50 charge"); continue; }
      const tr = await call("transfer", "/transfers", { method: "POST", body: JSON.stringify({
        account_bank: bank.code, account_number: w.account_number, amount: naira, currency: "NGN", debit_currency: "NGN",
        narration: "TURBO Pay Riseroom withdrawal", reference: ref }) });
      const tj = await tr.json().catch(() => ({}));
      if (tr.ok && tj?.status === "success") {
        const flwId = tj?.data?.id ? String(tj.data.id) : ref;
        await db.from("dee_earning_withdrawals").update({ status: "paid", payment_reference: `FLW-${flwId}`, reviewed_at: new Date().toISOString(), reviewed_by: "TURBO instant payout", admin_note: `Sent instantly to ${realName} (${bank.name})` }).eq("id", w.id);
        await db.from("dee_earning_ledger").update({ status: "paid" }).eq("withdrawal_id", w.id);
        await db.from("dee_artist_notifications").insert({ auth_user_id: w.auth_user_id, title: `TURBO Pay sent ₦${naira} to your bank`, message: `TURBO Pay sent your ₦${naira} withdrawal to ${bank.name} •••• ${String(w.account_number).slice(-4)}.` });
        spent += amt;
        results.push({ id: w.id, paid: true });
      } else {
        const msg = String(tj?.message || `Flutterwave answered ${tr.status}`);
        await note(/insufficient|balance/i.test(msg) ? `TURBO Pay (Flutterwave) balance is too low (${msg}). Top up, then retry.` : msg);
      }
    } catch (e) {
      await note(`could not reach Flutterwave (${String(e).slice(0, 80)})`);
    }
  }
  return json({ ok: true, proxy: proxyClient ? "via Fixie" : (PROXY ? "proxy failed: " + proxyError : "no FIXIE_URL"), results });
});
