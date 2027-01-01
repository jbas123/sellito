import "server-only";

// Sellito's public address, for links that open on someone else's phone.
// It always starts with "https://" (without it, WhatsApp doesn't make the
// link tappable) and it is never localhost, even when we run things on our
// computer. On Vercel, if WALLET_PUBLIC_URL is missing, its own address is used.
export function publicAddress(): string {
  const value = process.env.WALLET_PUBLIC_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "";
  const host = value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (!host || /^(localhost|[\d.]+)(:|$)/i.test(host)) {
    throw new Error("WALLET_PUBLIC_URL tiene que ser la dirección pública de Sellito (la de Vercel).");
  }
  return `https://${host}`;
}
