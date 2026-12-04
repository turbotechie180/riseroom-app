// Riseroom: confirm a Google Play wallet top-up and add the money to the wallet.
//
// The Android app sends each Google Play purchase here (through the page, with the
// person's sign-in token). This function:
//   1. checks who is signed in,
//   2. asks Google whether the purchase is real, paid, and made by this same account,
//   3. records the purchase token once, so the same purchase can never add money twice,
//   4. adds the pack's amount to the person's wallet as a paid deposit.
// Only after this answers ok does the app finish (consume) the purchase with Google.
// If anything fails, the purchase stays unfinished and Google refunds it after 3 days.
//
// Secrets to set (Supabase > Edge Functions > Secrets):
//   GOOGLE_PLAY_SERVICE_ACCOUNT  the whole JSON key file of the Google Cloud service account
//   PLAY_PACKAGE_NAME            ng.com.riseroom.app
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Wallet amount for each pack, in kobo. The price people pay is set in Play Console.
// Never trust an amount sent by the phone: only these values are used.
const PACKS: Record<string, number> = {
  turbo_500: 50_000,
  turbo_1000: 100_000,
  turbo_2000: 200_000,
  turbo_5000: 500_000,
};

const ALLOWED_ORIGINS = [
  "https://riseroom.com.ng",
  "https://www.riseroom.com.ng",
];

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function reply(origin: string | null, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

// ---------- Google sign-in with the service account ----------

function b64url(data: ArrayBuffer | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

let cachedToken: { value: string; until: number } | null = null;

async function googleAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.until > Date.now() + 60_000) return cachedToken.value;
  const sa = JSON.parse(Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT") ?? "{}");
  if (!sa.client_email || !sa.private_key) throw new Error("GOOGLE_PLAY_SERVICE_ACCOUNT is not set");
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claim}`));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claim}.${b64url(sig)}`,
    }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error("Google sign-in failed: " + (j.error_description || j.error || res.status));
  cachedToken = { value: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return j.access_token;
}

// ---------- The request ----------

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "Use POST." });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const pkg = Deno.env.get("PLAY_PACKAGE_NAME") || "ng.com.riseroom.app";

    // 1. Who is signed in
    const auth = req.headers.get("Authorization") ?? "";
    const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: who, error: whoErr } = await asUser.auth.getUser();
    if (whoErr || !who?.user) return reply(origin, 401, { error: "Sign in again to continue." });
    const userId = who.user.id;

    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? "");
    const productId = String(body.productId ?? "");
    const credit = PACKS[productId];
    if (!token || token.length > 2000 || !credit) return reply(origin, 400, { error: "This purchase isn't recognised." });

    const admin = createClient(url, service);

    // Already handled? Then it's safe for the app to finish it again.
    const { data: seen } = await admin.from("dee_play_purchases")
      .select("user_id,status").eq("purchase_token", token).maybeSingle();
    if (seen) {
      if (seen.user_id !== userId) return reply(origin, 403, { error: "This purchase belongs to another account." });
      if (seen.status === "credited") return reply(origin, 200, { ok: true, already: true });
    }

    // 2. Ask Google
    const g = await fetch(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}` +
        `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}`,
      { headers: { Authorization: `Bearer ${await googleAccessToken()}` } },
    );
    const p = await g.json().catch(() => ({}));
    if (!g.ok) return reply(origin, 400, { error: "Google couldn't confirm this purchase.", detail: p?.error?.message });

    // purchaseState: 0 paid, 1 cancelled, 2 pending. consumptionState: 0 not finished yet.
    if (p.purchaseState === 2) return reply(origin, 202, { pending: true, error: "Your payment is still being processed." });
    if (p.purchaseState !== 0) return reply(origin, 400, { error: "This purchase was cancelled." });
    if (p.consumptionState !== 0 && !seen) return reply(origin, 400, { error: "This purchase was already used." });
    if (p.obfuscatedExternalAccountId && p.obfuscatedExternalAccountId !== userId) {
      return reply(origin, 403, { error: "This purchase belongs to another account." });
    }
    // purchaseType 0 = test purchase (licence testers). Allowed, but marked.
    const isTest = p.purchaseType === 0;

    // 3 + 4. Record once and add the money, in one database step.
    const { data: credited, error: creditErr } = await admin.rpc("dee_play_credit_wallet", {
      p_user_id: userId,
      p_purchase_token: token,
      p_product_id: productId,
      p_order_id: String(p.orderId ?? body.orderId ?? ""),
      p_amount_kobo: credit,
      p_is_test: isTest,
    });
    if (creditErr) {
      console.error("dee_play_credit_wallet failed", creditErr);
      return reply(origin, 500, { error: "We couldn't add the money yet. It will be tried again. You won't be charged twice." });
    }
    return reply(origin, 200, { ok: true, amount_kobo: credit, deposit: credited });
  } catch (e) {
    console.error("play-verify-purchase", e);
    return reply(origin, 500, { error: "Something went wrong. Your money is safe and will be added when you open the app again." });
  }
});
