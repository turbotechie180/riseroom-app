// Riseroom app: push notifications that arrive even when the app is closed (like Facebook or X).
//
// Set up a Database Webhook in Supabase:
//   Database > Webhooks > Create: table dee_artist_notifications, event INSERT,
//   type "Supabase Edge Functions", function send-app-push, method POST,
//   and add the header  x-push-secret: <the PUSH_WEBHOOK_SECRET value below>.
//
// Secrets (Edge Functions > Secrets):
//   FIREBASE_SERVICE_ACCOUNT  the JSON key of a Firebase service account (project dee-artists)
//   PUSH_WEBHOOK_SECRET       any long random text; the same text goes in the webhook header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function b64url(data: ArrayBuffer | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

let cached: { token: string; until: number; project: string } | null = null;
async function fcmAuth() {
  if (cached && cached.until > Date.now() + 60_000) return cached;
  const sa = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") ?? "{}");
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(String(sa.private_key).replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Firebase sign-in failed");
  cached = { token: j.access_token, until: Date.now() + (j.expires_in || 3600) * 1000, project: sa.project_id };
  return cached;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const secret = Deno.env.get("PUSH_WEBHOOK_SECRET");
  if (!secret || req.headers.get("x-push-secret") !== secret) return new Response("Not allowed", { status: 401 });

  const body = await req.json().catch(() => ({}));
  const n = body.record || {};
  const uid = n.auth_user_id;
  if (!uid) return new Response(JSON.stringify({ skipped: "no user" }), { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows } = await db.from("dee_push_tokens").select("token").eq("user_id", uid).eq("platform", "android_app");
  if (!rows || !rows.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

  const { token, project } = await fcmAuth();
  const title = String(n.title || "Riseroom").slice(0, 120);
  const text = String(n.message || "").slice(0, 400);
  let sent = 0;
  for (const r of rows) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token: r.token,
          notification: { title, body: text },
          data: { url: "https://riseroom.com.ng/app/index.html?tab=alerts", title, body: text },
          android: { priority: "HIGH", notification: { channel_id: "riseroom_alerts", color: "#E2C06B", icon: "ic_notification" } },
        },
      }),
    });
    if (res.ok) sent++;
    else if (res.status === 404 || res.status === 400) {
      // The app was uninstalled or the token expired: forget it.
      await db.from("dee_push_tokens").delete().eq("token", r.token);
    }
  }
  return new Response(JSON.stringify({ sent }), { status: 200, headers: { "Content-Type": "application/json" } });
});
