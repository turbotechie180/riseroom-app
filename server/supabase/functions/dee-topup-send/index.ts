// Riseroom · automatic airtime and data (Flutterwave Bills)
// Called by the database when a member requests a top-up (and can be called again to retry).
// It sends top-ups still "processing" through Flutterwave, paid from the Flutterwave NGN balance.
//   • success  → status 'sent', provider_ref saved, member notified
//   • anything else → stays 'processing' with the reason in `error`, so the admin can finish it by hand
// Secrets (Supabase › Edge Functions › Secrets):
//   FLW_SECRET_KEY            your Flutterwave live secret key (FLWSECK-...)
//   TOPUP_WORKER_SECRET       any long random text; the same value goes in Vault as dee_topup_worker_secret
import { createClient } from "npm:@supabase/supabase-js@2";

const FLW = "https://api.flutterwave.com/v3";
// Optional static-IP proxy (Fixie free plan, QuotaGuard...). Set FIXIE_URL in Edge Function secrets,
// e.g. http://fixie:TOKEN@xxxx.usefixie.com:80 — then whitelist Fixie's 2 IPs on Flutterwave.
let proxyClient: any = null;
const PROXY = Deno.env.get("FIXIE_URL") || Deno.env.get("STATIC_PROXY_URL") || "";
let proxyError = "";
if (PROXY) { try { proxyClient = (Deno as any).createHttpClient({ proxy: { url: PROXY } }); } catch (e) { proxyClient = null; proxyError = String(e).slice(0, 120); } }
const via = () => (proxyClient ? "via Fixie" : PROXY ? `Fixie not used: ${proxyError || "unknown"}` : "no FIXIE_URL set");
const flwFetch = (url: string, init: RequestInit = {}) => fetch(url, proxyClient ? { ...init, client: proxyClient } as any : init);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

function intlPhone(p: string): string {
  const d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("234") && d.length === 13) return "+" + d;
  if (d.startsWith("0") && d.length === 11) return "+234" + d.slice(1);
  if (d.length === 10) return "+234" + d;
  return "";
}
const NETWORD: Record<string, RegExp> = { mtn: /\bmtn\b/i, glo: /\bglo\b/i, airtel: /\bairtel\b/i, "9mobile": /9\s*mobile|etisalat/i };

let dataPlans: any[] | null = null;
async function loadDataPlans(key: string) {
  if (dataPlans) return dataPlans;
  const r = await flwFetch(`${FLW}/bill-categories?data_bundle=1&country=NG`, { headers: { Authorization: `Bearer ${key}` } });
  const j = await r.json().catch(() => ({}));
  dataPlans = Array.isArray(j?.data) ? j.data : [];
  return dataPlans;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = Deno.env.get("TOPUP_WORKER_SECRET") || "";
  if (!secret || req.headers.get("x-topup-worker-secret") !== secret) return json({ error: "Not allowed" }, 401);
  // Uses the Flutterwave secret you already have, whatever it was named
  const key = ["FLW_SECRET_KEY", "FLUTTERWAVE_SECRET_KEY", "FLW_SECRET", "FLUTTERWAVE_SECRET", "FLW_SECKEY", "TURBO_PAY_FLW_SECRET_KEY"]
    .map((n) => Deno.env.get(n) || "").find((v) => v.startsWith("FLWSECK")) || "";
  if (!key) return json({ error: "No Flutterwave secret key found in Edge Function secrets" }, 500);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  // Master switch and daily safety cap, from dee_spend_settings
  const { data: st } = await db.from("dee_spend_settings").select("topup_auto, topup_auto_daily_cap_kobo").eq("id", true).maybeSingle();
  let countCap = 16;   // keeps the free proxy plan (500 requests a month) free
  try { const { data: cc } = await db.from("dee_spend_settings").select("topup_auto_daily_count").eq("id", true).maybeSingle(); if (cc && cc.topup_auto_daily_count != null) countCap = Number(cc.topup_auto_daily_count); } catch (_) {}
  if (!st?.topup_auto) return json({ ok: true, skipped: "automatic top-ups are off" });

  // Lagos is UTC+1 all year: today's Lagos midnight, in UTC
  const lagosNow = new Date(Date.now() + 3600e3);
  const lagosMidnightUtc = new Date(Date.UTC(lagosNow.getUTCFullYear(), lagosNow.getUTCMonth(), lagosNow.getUTCDate()) - 3600e3);
  const { data: sentToday } = await db.from("dee_topups").select("amount_kobo").eq("status", "sent").like("provider_ref", "AUTO-%").gte("updated_at", lagosMidnightUtc.toISOString());
  let spent = (sentToday || []).reduce((a: number, r: any) => a + Number(r.amount_kobo || 0), 0);
  let sentCount = (sentToday || []).length;
  const cap = Number(st.topup_auto_daily_cap_kobo || 2000000);

  let q = db.from("dee_topups").select("id, auth_user_id, kind, network, phone, amount_kobo, plan_name, error").eq("status", "processing").is("provider_ref", null).order("created_at").limit(Math.min(Number(body.limit) || 10, 25));
  if (body.id) q = q.eq("id", body.id);
  const { data: rows, error } = await q;
  if (error) return json({ error: error.message }, 500);

  // the static IP plan is shared with instant withdrawals: automatic airtime stops earlier, so withdrawals keep room
  let airLimit = 300;
  try { const { data: pl } = await db.from("dee_spend_settings").select("proxy_airtime_limit").eq("id", true).maybeSingle(); if (pl && pl.proxy_airtime_limit != null) airLimit = Number(pl.proxy_airtime_limit); } catch (_) {}
  const results: any[] = [];
  for (const t of rows || []) {
    const amt = Number(t.amount_kobo || 0);
    const { data: usedNow } = await db.rpc("dee_flw_month_used");
    if (Number(usedNow || 0) >= airLimit) { results.push({ id: t.id, held: "static IP monthly share used" }); await db.from("dee_topups").update({ error: `Auto: this month's automatic airtime limit is used (${airLimit} static IP requests). Send by hand.`, updated_at: new Date().toISOString() }).eq("id", t.id).is("provider_ref", null); continue; }
    if (sentCount >= countCap) { results.push({ id: t.id, held: "daily count reached" }); await db.from("dee_topups").update({ error: `Auto: daily limit of ${countCap} automatic top-ups reached. Send by hand.`, updated_at: new Date().toISOString() }).eq("id", t.id).is("provider_ref", null); continue; }
    if (spent + amt > cap) { results.push({ id: t.id, held: "daily cap reached" }); await db.from("dee_topups").update({ error: "Automatic daily cap reached. Send by hand or raise the cap.", updated_at: new Date().toISOString() }).eq("id", t.id).is("provider_ref", null); continue; }

    // Claim the row so no other run sends it twice
    const ref = `AUTO-${t.id}`;
    const { data: claimed } = await db.from("dee_topups").update({ provider_ref: ref, updated_at: new Date().toISOString() }).eq("id", t.id).eq("status", "processing").is("provider_ref", null).select("id");
    if (!claimed || !claimed.length) continue;

    const fail = async (why: string) => {
      // Back to the manual queue: release the claim, keep the reason
      await db.from("dee_topups").update({ provider_ref: null, error: `Auto: ${why}`.slice(0, 300), updated_at: new Date().toISOString() }).eq("id", t.id);
      results.push({ id: t.id, manual: why });
    };

    const phone = intlPhone(t.phone);
    if (!phone) { await fail("phone number looks wrong"); continue; }
    const naira = Math.round(amt / 100);
    let type = "AIRTIME";
    if (t.kind === "data") {
      const plans = await loadDataPlans(key);
      const word = NETWORD[String(t.network || "").toLowerCase()];
      const pick = plans.find((p: any) => word && word.test(String(p.biller_name || p.name || "")) && Number(p.amount) === naira && /data/i.test(String(p.biller_name || p.name || "")));
      if (!pick) { await fail(`no ₦${naira} data plan for ${t.network}`); continue; }
      type = String(pick.biller_name || pick.name);
    }

    try {
      await db.rpc("dee__flw_call", { p_kind: "airtime" });
      const r = await flwFetch(`${FLW}/bills`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ country: "NG", customer: phone, amount: naira, recurrence: "ONCE", type, reference: ref }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j?.status === "success") {
        const fref = j?.data?.flw_ref || j?.data?.tx_ref || ref;
        await db.from("dee_topups").update({ status: "sent", provider_ref: `AUTO-${fref}`, outcome: `Sent automatically (${type})`, error: null, updated_at: new Date().toISOString() }).eq("id", t.id);
        await db.from("dee_artist_notifications").insert({ auth_user_id: t.auth_user_id, title: `₦${naira} ${t.kind === "data" ? "data" : "airtime"} sent`, message: `Your ₦${naira} ${t.kind === "data" ? "data" : "airtime"} was sent to ${t.phone}.` });
        spent += amt; sentCount += 1;
        results.push({ id: t.id, sent: true });
      } else {
        await fail(`${String(j?.message || `Flutterwave answered ${r.status}`)} (${via()})`);
      }
    } catch (e) {
      await fail(`could not reach Flutterwave (${String(e).slice(0, 80)}) (${via()})`);
    }
  }
  return json({ ok: true, proxy: via(), results });
});
