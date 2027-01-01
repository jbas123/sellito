import { after } from "next/server";
import { deviceTokenHash, markDeviceUsed } from "@/lib/scanner/device";
import type { ScannerRequest, ScannerResponse } from "@/lib/scanner/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateGoogleCard, type CardNews } from "@/lib/wallet/google/update-card";

// The scanner's phone calls this address for everything it does.
// The phone proves who it is with its cookie; which shop and employee it
// is comes from the database, so nothing here trusts what the phone says.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const answer = (body: ScannerResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  // Only JSON: other websites can't send it here without permission.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return answer({ status: "error" }, 415);
  }
  const hash = await deviceTokenHash();
  if (!hash) return answer({ status: "no_device" });

  await markDeviceUsed(hash);

  const r = (await request.json().catch(() => null)) as ScannerRequest | null;
  const call = r && toDatabaseCall(r, hash);
  if (!call) return answer({ status: "error" }, 400);

  const db = createAdminClient();

  if (call.fn === null) {
    const { error } = await db.from("scanner_devices").update(call.change).eq("token_hash", hash).is("revoked_at", null);
    return error ? failed(r.op, error.message) : answer({ status: "ok" });
  }

  const { data, error } = await db.rpc(call.fn, { p_token_hash: hash, ...call.args });
  if (error) return failed(r.op, error.message);

  // The card's id stays on the server: the QR is the only place to get it.
  const { cardId, ...result } = data as ScannerResponse & { cardId?: string };
  const news = cardNews(r, result as ScannerResponse);
  // Update the customer's phone after answering, so the shop doesn't wait.
  if (cardId && news) after(() => updateGoogleCard(cardId, news));
  return answer(result as ScannerResponse);
}

function failed(op: string, message: string) {
  console.error(`Escáner: falló ${op}:`, message);
  return answer({ status: "error" }, 500);
}

type DatabaseCall =
  | { fn: string; args: Record<string, string | null> }
  | { fn: null; change: Record<string, string | null> };

// Checks the request and turns it into a database call. Null = not valid.
function toDatabaseCall(r: ScannerRequest, hash: string): DatabaseCall | null {
  const id = (value: unknown) => (typeof value === "string" && UUID.test(value) ? value : null);
  if (!hash) return null;

  switch (r.op) {
    case "sign_in":
      if (!id(r.staffId) || !/^\d{4}$/.test(String(r.pin))) return null;
      return { fn: "scanner_sign_in", args: { p_staff_id: r.staffId, p_pin: String(r.pin) } };
    case "sign_out":
      return { fn: null, change: { staff_id: null, shift_started_at: null } };
    case "location":
      // A branch of another shop is refused by the database.
      return id(r.locationId) ? { fn: null, change: { location_id: r.locationId } } : null;
    case "stamp":
    case "redeem": {
      const card = "cardId" in r ? id(r.cardId) : null;
      const customer = "customerId" in r ? id(r.customerId) : null;
      if (Boolean(card) === Boolean(customer) || !id(r.requestId)) return null;
      const args = { p_card_id: card, p_customer_id: customer, p_request_id: r.requestId };
      if (r.op === "stamp") return { fn: "scanner_stamp", args };
      if (!["middle", "main", "birthday"].includes(r.reward)) return null;
      return { fn: "scanner_redeem", args: { ...args, p_reward: r.reward } };
    }
    case "undo":
      return id(r.eventId) ? { fn: "scanner_undo", args: { p_event_id: r.eventId } } : null;
    case "search":
      return { fn: "scanner_search", args: { p_query: String(r.query ?? "").slice(0, 80) } };
    default:
      return null;
  }
}

function cardNews(r: ScannerRequest, result: ScannerResponse): CardNews | null {
  if (result.status === "stamped") return "stamped";
  if (result.status === "undone") return "undone";
  if (result.status === "redeemed" && r.op === "redeem") {
    return `${r.reward}_redeemed`;
  }
  return null;
}
