import "server-only";
import { GoogleAuth } from "google-auth-library";

// Logs in to the Google Wallet API as our service account.
// Locally the key is a file (.secrets/google-wallet-key.json).
// In production (Vercel) the whole key JSON goes in GOOGLE_WALLET_KEY_JSON.
// The key is never printed.

export const WALLET_API = "https://walletobjects.googleapis.com/walletobjects/v1";

let auth: GoogleAuth | null = null;

export function googleWalletAuth(): GoogleAuth {
  if (auth) return auth;
  const json = process.env.GOOGLE_WALLET_KEY_JSON;
  const keyFile = process.env.GOOGLE_WALLET_KEY_FILE;
  if (!json && !keyFile) {
    throw new Error("Falta la llave de Google Wallet (GOOGLE_WALLET_KEY_JSON o GOOGLE_WALLET_KEY_FILE).");
  }
  auth = new GoogleAuth({
    ...(json ? { credentials: JSON.parse(json) } : { keyFile }),
    scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
  });
  return auth;
}

export function issuerId(): string {
  const id = process.env.GOOGLE_WALLET_ISSUER_ID;
  if (!id) throw new Error("Falta GOOGLE_WALLET_ISSUER_ID.");
  return id;
}
