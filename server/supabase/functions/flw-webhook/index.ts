// TURBO Pay · Flutterwave webhook (transfer results)
// Flutterwave calls this the moment a bank accepts or refuses a transfer, so the app no longer has to ask
// Flutterwave every few minutes through the static IP. Incoming calls use none of the Fixie requests.
//   SUCCESSFUL -> the withdrawal note becomes "Confirmed by the bank"
//   FAILED     -> the withdrawal goes back to the admin wallet (pending, with the reason) and the member is told
// Other events (card payments and so on) are passed on to FLW_WEBHOOK_FORWARD_URL if you set one.
// Secrets: FLW_WEBHOOK_HASH (the same "Secret hash" you type in Flutterwave > Settings > Webhooks),
//          FLW_WEBHOOK_FORWARD_URL (optional: your old webhook URL, if Flutterwave already had one).
// JWT verification: OFF (Flutterwave does not sign in; the secret hash is checked instead).
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true });
  const hash = Deno.env.get("FLW_WEBHOOK_HASH") || "";
  if (!hash || req.headers.get("verif-hash") !== hash) return json({ error: "Not allowed" }, 401);
  const raw = await req.text();
  let ev: any = {};
  try { ev = JSON.parse(raw); } catch (_) { return json({ ok: true, ignored: "not JSON" }); }

  const kind = String(ev?.event || ev?.["event.type"] || "").toLowerCase();
  if (!kind.startsWith("transfer")) {
    const fwd = Deno.env.get("FLW_WEBHOOK_FORWARD_URL") || "";
    if (fwd) { try { await fetch(fwd, { method: "POST", headers: { "Content-Type": "application/json", "verif-hash": hash }, body: raw }); } catch (_) { /* the old endpoint is down; Flutterwave will retry */ } }
    return json({ ok: true, passed_on: !!fwd, event: kind || "unknown" });
  }

  const d = ev?.data || {};
  const id = String(d.id || ""), st = String(d.status || "").toUpperCase(), why = String(d.complete_message || "");
  if (!id) return json({ ok: true, ignored: "no transfer id" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: w } = await db.from("dee_earning_withdrawals").select("id, auth_user_id, status, admin_note")
    .eq("payment_reference", `FLW-${id}`).maybeSingle();
  if (!w) return json({ ok: true, ignored: "not a Riseroom instant payout" });   // e.g. a transfer sent from the dashboard

  if (st === "SUCCESSFUL") {
    if (String(w.admin_note || "").startsWith("Sent instantly")) {
      await db.from("dee_earning_withdrawals").update({ admin_note: `Confirmed by the bank · ${String(w.admin_note).replace(/^Sent instantly /, "sent ")}`.slice(0, 300) }).eq("id", w.id);
    }
    return json({ ok: true, confirmed: w.id });
  }
  if (st === "FAILED" && w.status === "paid") {
    const { data: back } = await db.from("dee_earning_withdrawals").update({ status: "pending", payment_reference: null, reviewed_at: null, reviewed_by: null,
      admin_note: `Auto payout: Flutterwave transfer failed (${why || "no reason given"}). Check, then retry.`.slice(0, 300) })
      .eq("id", w.id).eq("status", "paid").eq("payment_reference", `FLW-${id}`).select("id");
    if (back && back.length) {
      await db.from("dee_earning_ledger").update({ status: "requested" }).eq("withdrawal_id", w.id).eq("status", "paid");
      await db.from("dee_artist_notifications").insert({ auth_user_id: w.auth_user_id, title: "Your withdrawal is delayed",
        message: "The bank did not accept the transfer. Riseroom is checking it and will send it again within 24 hours." });
    }
    return json({ ok: true, failed: w.id });
  }
  return json({ ok: true, status: st || "unknown" });
});
