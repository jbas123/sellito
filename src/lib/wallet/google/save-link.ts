import "server-only";
import { createSign } from "node:crypto";
import { serviceAccountKey } from "./auth";

// The "Agregar a Google Wallet" link: pay.google.com/gp/v/save/<token>.
// The token (a JWT) says "save this card", signed with our service
// account key so Google knows it comes from us. It only carries the card
// id: the card itself is already created in Google through the API.

const base64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

export function googleSaveLink(objectId: string, classId: string): string {
  const { client_email, private_key } = serviceAccountKey();

  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: client_email,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(Date.now() / 1000),
    origins: [],
    payload: { loyaltyObjects: [{ id: objectId, classId }] },
  };

  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(private_key);
  return `https://pay.google.com/gp/v/save/${unsigned}.${base64url(signature)}`;
}
