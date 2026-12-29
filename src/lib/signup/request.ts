import "server-only";
import { createHmac } from "node:crypto";

// A fingerprint of a phone number or a connection (IP), to count signup
// attempts without saving the number or the IP as they are.
// It's a keyed hash (HMAC): with the server's secret key, the same phone
// always gives the same fingerprint, but nobody can turn it back into the
// phone number.
export function attemptKey(kind: "phone" | "ip", value: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Falta SUPABASE_SECRET_KEY.");
  return createHmac("sha256", secret).update(`${kind}:${value}`).digest("hex").slice(0, 32);
}

// The customer's IP, as Vercel passes it. Locally there is none.
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "local";
}

// iPhone or iPad → no Google Wallet; everything else gets the Google button.
export function isApplePhone(headers: Headers): boolean {
  return /iPhone|iPad|iPod/i.test(headers.get("user-agent") ?? "");
}
