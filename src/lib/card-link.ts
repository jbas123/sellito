import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// The personal link of "Reenviar tarjeta": /t/<code>. It lasts 7 days.
//
// The code carries the customer's random id, the expiry time and a
// signature that only our server can make. The signature includes the
// customer's WhatsApp, so when the owner corrects the number, the links
// sent to the old one stop working. Nothing is saved in the database.
//
// It ends in a fixed letter: the rest can end in "-" or "_", and some apps
// leave that last sign out of the link.

export const LINK_DAYS = 7;
const END = "s";

function signature(customerId: string, expires: number, phone: string): Buffer {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Falta SUPABASE_SECRET_KEY.");
  return createHmac("sha256", secret).update(`card-link:${customerId}:${expires}:${phone}`).digest().subarray(0, 16);
}

export function makeCardLink(customerId: string, phone: string): string {
  const expires = Math.floor(Date.now() / 1000) + LINK_DAYS * 86_400;
  const time = Buffer.alloc(4);
  time.writeUInt32BE(expires);
  return Buffer.concat([
    Buffer.from(customerId.replaceAll("-", ""), "hex"), time, signature(customerId, expires, phone),
  ]).toString("base64url") + END;
}

export type CardLink = { customerId: string; expired: boolean; isFor: (phone: string) => boolean };

// Null = not one of our codes. Always check isFor() with the customer's
// WhatsApp before trusting the rest.
export function readCardLink(code: string): CardLink | null {
  if (!/^[\w-]{48}$/.test(code.slice(0, -1)) || !code.endsWith(END)) return null;
  const bytes = Buffer.from(code.slice(0, -1), "base64url");
  const hex = bytes.subarray(0, 16).toString("hex");
  const customerId = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const expires = bytes.readUInt32BE(16);
  return {
    customerId,
    expired: expires * 1000 < Date.now(),
    isFor: (phone) => timingSafeEqual(signature(customerId, expires, phone), bytes.subarray(20)),
  };
}
