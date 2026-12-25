import "server-only";
import { readFileSync } from "node:fs";
import { JWT } from "google-auth-library";

// Logs in to the Google Wallet API as our service account.
// Locally the key is a file (.secrets/google-wallet-key.json).
// In production (Vercel) the whole key JSON goes in GOOGLE_WALLET_KEY_JSON.
// The key is never printed.

export const WALLET_API = "https://walletobjects.googleapis.com/walletobjects/v1";

type ServiceAccountKey = { client_email: string; private_key: string };

let key: ServiceAccountKey | null = null;
let client: JWT | null = null;

// The service account key, read once from the env variable or the file.
export function serviceAccountKey(): ServiceAccountKey {
  if (key) return key;
  const json = process.env.GOOGLE_WALLET_KEY_JSON;
  const keyFile = process.env.GOOGLE_WALLET_KEY_FILE;
  if (!json && !keyFile) {
    throw new Error("Falta la llave de Google Wallet (GOOGLE_WALLET_KEY_JSON o GOOGLE_WALLET_KEY_FILE).");
  }
  key = JSON.parse(json ?? readFileSync(keyFile!, "utf8")) as ServiceAccountKey;
  return key;
}

// The client that talks to the Wallet API, logged in as the service account.
export function googleWalletClient(): JWT {
  if (client) return client;
  const { client_email, private_key } = serviceAccountKey();
  client = new JWT({
    email: client_email,
    key: private_key,
    scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
  });
  return client;
}

export function issuerId(): string {
  const id = process.env.GOOGLE_WALLET_ISSUER_ID;
  if (!id) throw new Error("Falta GOOGLE_WALLET_ISSUER_ID.");
  return id;
}
