import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ScannerContext } from "./types";

// The shop's phone. When the owner logs in on it, we save a long random
// code in a cookie. That code only opens the scanner: the owner's session
// does not stay on the phone, so employees can't open the panel.

const COOKIE = "sellito_escaner";
const ONE_YEAR = 365 * 24 * 60 * 60;

// The database only keeps this fingerprint, never the code itself.
const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");

export async function deviceTokenHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? fingerprint(token) : null;
}

// Connects this phone to a shop. Call it only after checking the owner.
export async function connectDevice(shopId: string, locationId: string | null) {
  const token = randomBytes(32).toString("base64url");
  const { error } = await createAdminClient()
    .from("scanner_devices")
    .insert({ shop_id: shopId, location_id: locationId, token_hash: fingerprint(token) });
  if (error) throw new Error(`No pudimos conectar el celular: ${error.message}`);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // the page's code can't read it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/escaner",
    maxAge: ONE_YEAR,
  });
}

// "iPhone", "Android"...: only to recognize each phone in the panel.
function deviceName(userAgent: string): string | null {
  const known = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows|Macintosh|Linux|CrOS/, "Computadora"]] as const;
  return known.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;
}

// Notes that the phone was used now, for the panel ("Se usó hoy, 11:42").
// After answering, so nobody waits; if it fails, the scanner goes on.
export async function markDeviceUsed(hash: string) {
  const name = deviceName((await headers()).get("user-agent") ?? "");
  after(async () => {
    const { error } = await createAdminClient().rpc("scanner_seen", { p_token_hash: hash, p_device_name: name });
    if (error) console.error("Escáner: no pudimos anotar el uso del celular:", error.message);
  });
}

// What the scanner needs to start, or null if this phone isn't connected.
export async function loadScanner(): Promise<ScannerContext | null> {
  const hash = await deviceTokenHash();
  if (!hash) return null;
  await markDeviceUsed(hash);
  const { data, error } = await createAdminClient().rpc("scanner_context", { p_token_hash: hash });
  if (error) throw new Error(`No pudimos abrir el escáner: ${error.message}`);
  return data as ScannerContext | null;
}
