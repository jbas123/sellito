# Sellito: project guide for Claude Code

## What Sellito is
A multi-tenant SaaS for small shops in Argentina (coffee shops and hair salons first) that replaces paper stamp cards with digital loyalty cards in Apple Wallet and Google Wallet.

- Customer flow: scans a QR poster in the shop, opens the shop's branded signup page, fills a short form (name, WhatsApp phone, date of birth, marketing consent; email optional), and adds the card to Apple or Google Wallet. No customer app.
- Staff flow: a mobile web scanner (camera) where staff log in, scan the card QR or search by name/phone/email, add a stamp, redeem a reward, or undo the last stamp (within 5 minutes).
- Owner flow: a web dashboard with metrics, customer list, settings (card design, form fields, rules, staff, locations) and a printable poster.
- After each stamp, the server updates the wallet card and the phone shows a lock-screen message like "Te faltan 3 sellos para tu café gratis".

## Reward rules (per shop)
- Card length: the shop chooses 8 or 10 stamps for the main reward.
- Optional middle reward at a stamp number the shop picks (e.g. 5 of 10, or 4 of 8).
- Optional: welcome stamp, stamp expiry after N days without a visit, birthday reward, max stamps per card per day (default 1).

## Stack
- Next.js (App Router) + TypeScript, deployed on Vercel.
- Supabase: Postgres, auth, storage. Project region: EU (Frankfurt), required by Argentine rules on transferring personal data abroad.
- Google Wallet API (loyalty class + object) via a service account.
- Apple Wallet: passkit-generator + Apple's pass web service endpoints + APNs. (Apple developer account pending; build Google first.)

## Data model (initial)
shops, locations, staff, programs, form_fields, customers, cards, stamp_events, wallet_devices, campaigns.
- Every row that belongs to a shop has shop_id.
- Row Level Security on EVERY table: a shop's staff can only read/write their own shop's data. Never skip this.
- stamp_events logs who (staff), where (location), what (stamp/redeem/undo) and when.

## Secrets: strict rules
- Never commit secrets. .gitignore blocks .env* and .secrets/.
- Google service account key file: .secrets/google-wallet-key.json (local only). In production it goes in Vercel environment variables.
- Put non-secret config and placeholders in .env.example (committed); real values in .env.local (not committed).
- Never print secret values in logs or in chat.

## Known config (not secret)
- Google Wallet Issuer ID: 3388000000023250674
- Service account: wallet-server@virtual-sylph-515702-h3.iam.gserviceaccount.com
- Google Wallet account is in demo mode: only test accounts can save cards.

## Conventions
- All user-facing text in Spanish (Argentina), using voseo ("Sumá tu tarjeta", "Te faltan 3 sellos").
- Time zone: America/Argentina/Buenos_Aires.
- Mobile-first UI: customers and staff use phones.
- The QR on a card contains only a random card ID, never personal data.
- Keep it simple: small, readable files; explain changes in plain language because the owner is learning.

## Build order
1. Foundation: Next.js project, Supabase connection, database tables with RLS, owner login, one demo shop.
2. Apple Wallet card (when the Apple developer account is approved).
3. Google Wallet card.
4. Shop signup page (branded form, consent, "Add to wallet" button by device).
5. Staff scanner + live card updates. (Demo-ready here.)
6. Dashboard. 7. Shop settings + poster. 8. Automations. 9. Self-signup, billing (Mercado Pago), admin, privacy pages.

## Design checkpoints (remind the owner)
Before starting these steps, stop and remind the owner to decide the design first:
- Before step 3: Sellito brand basics (logo, colors, font) and the demo shop's look.
- Step 3 (wallet card), step 4 (signup page), step 5 (scanner): agree the design before building the screens.
- Before the first demo to shops: one polish pass over card, signup page and panel.
- Step 7: poster and sticker.
Until then, use a simple, clean, mobile-first style.
