# Sellito: project guide for Claude Code

## What Sellito is
A multi-tenant SaaS for small shops in Argentina (coffee shops and hair salons first) that replaces paper stamp cards with digital loyalty cards in Apple Wallet and Google Wallet.

- Customer flow: scans a QR poster in the shop, opens the shop's branded signup page, fills a short form (name, WhatsApp phone, date of birth, marketing consent; email optional), and adds the card to Apple or Google Wallet. No customer app.
- Staff flow: a mobile web scanner (camera, /escaner) where staff pick their name and type a PIN, scan the card QR or search by name/phone/email, add a stamp, redeem a reward, or undo the last stamp (within 5 minutes).
- Owner flow: a web dashboard with metrics, customer list, settings (card design, form fields, rules, staff, locations) and a printable poster.
- After each stamp, the server updates the wallet card and the phone shows a lock-screen message like "Te faltan 3 sellos para tu café gratis".

## Reward rules (per shop)
- Card length: the shop chooses 8 or 10 stamps for the main reward.
- Optional middle reward at a stamp number the shop picks (e.g. 5 of 10, or 4 of 8).
- Optional: welcome stamp, stamp expiry after N days without a visit, birthday reward, max stamps per card per day (default 1).
- Stamp expiry is rolling: it is N days after the last stamp, so every visit pushes it forward. When expiry is on, the card shows the current expiry date (e.g. "Tus sellos vencen el 28/02/2027") and it updates with each stamp.

## Stack
- Next.js (App Router) + TypeScript, deployed on Vercel.
- Supabase: Postgres, auth, storage. Project region: EU (Frankfurt), required by Argentine rules on transferring personal data abroad.
- Google Wallet API (loyalty class + object) via a service account.
- Apple Wallet: passkit-generator + Apple's pass web service endpoints + APNs. (Apple developer account pending; build Google first.)

## Data model (initial)
shops, locations, staff, programs, form_fields, customers, cards, stamp_events, wallet_devices, campaigns, signup_attempts, staff_pins, scanner_devices, owner_codes.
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
6. Dashboard: DONE (6a and 6b tested by the owner and live on Vercel, 01/01/2027).
7. Shop settings (card design, form fields, rules, locations) + poster. NEXT. Employees, phones and the birthday gift are already in "Mi local". 8. Automations (with the promos opt-out, see above). 9. Self-signup, billing (Mercado Pago), admin, privacy pages.

## Promised to customers (must be built)
The signup page (/c/<slug>) and its privacy page promise these, so they are required, not optional:
- Getting the card back is automatic: the customer scans the counter QR again with their WhatsApp and birth date, sees "Ya tenés tarjeta" and saves it again with their stamps. The "Ese WhatsApp ya está registrado" and "Demasiados intentos" screens say this.
- Panel: "Reenviar tarjeta" for special cases only (see "Panel, part 6a").
- Panel: see, correct and delete a customer's data, and turn off their promos. The privacy page says customers can ask for this at the till.
- Apple Wallet (step 2): a customer who signed up on iPhone scans the poster again and gets their card with the stamps they already have.
- The privacy page (/c/<slug>/privacidad) is a first version: a lawyer must review it before real shops use it (see "For the lawyer").

## Scanner (step 5, decided)
- The owner logs in ONCE on the shop's phone (/escaner). The phone then keeps only a scanner code (scanner_devices), never the owner's session, so employees can't open the panel from it.
- Each employee picks their name and types a 4-digit PIN; the shift lasts 12 hours. Employees have no email or login (staff.user_id is null). 5 wrong PINs = wait 5 minutes.
- Scanning the QR adds the stamp right away. From "Buscar cliente" the staff taps "Sumar sello", and stamp_events.source is 'manual' (scanned = 'qr'). The database decides this, not the phone.
- A stamp or a redeem can be undone for 5 minutes, only if it's the last thing on that card.
- Main reward: the day it's redeemed adds no stamp; a full card gets no more stamps until it's redeemed. The welcome stamp doesn't count for the daily max.
- All the rules live in database functions (supabase/migrations/20261229000001_scanner.sql). The phone never gets the full WhatsApp number or, when searching, the card id.
- Google allows 3 lock-screen messages per card per day; an undo sends none.

## The panel must have (step 6, DONE), because of the scanner
- Employees: create, rename, turn off, and set or change their PIN (database function set_staff_pin).
- History with the 'manual' stamps marked and a filter to review them.
- Connected phones: see them and disconnect one (scanner_devices.revoked_at).

## Panel, part 6a (DONE)
Design: https://claude.ai/artifact/SgsGFngRBJdj6qLf3QoVXR
- "Reenviar tarjeta": only the owner, from the panel, for special cases: the customer changed number (correct it in "Editar datos", then resend; they keep their stamps), forgot the birth date they typed, or is not at the shop. It opens the owner's own WhatsApp with the message written. The link lasts 7 days; an expired one shows "Este link venció. Pedile uno nuevo al comercio."
- Promos: the panel can only turn them OFF. The customer turns them back on by ticking the box again on the signup page (counter QR). A ticked box saves the new consent date; an unticked box changes nothing.
- Customers only change through the panel_* database functions (supabase/migrations/20261231000001_panel.sql), never with a direct update or delete, so these rules can't be skipped.
- "Borrar cliente" does NOT delete the history, it makes it anonymous: name, WhatsApp, birth date, email and the extra form answers are erased, promos go off, and the wallet card stops working. Their stamps and redeems stay as "Cliente borrado", manual ones included, so the week's stamps and rewards don't go down and manual stamps can still be reviewed. Only the number of customers goes down by 1.
- To be really anonymous, nothing left may lead to the person: the card also gets a new random id (the old one is in the QR on their phone) and its wallet_devices rows are deleted.
- The same WhatsApp can sign up again later, as a new customer from zero.

## Panel, part 6b (DONE)
Design: https://claude.ai/artifact/AZKuhg9JqBtztVLahsRmz2
- "Mi local" in the menu: employees and PINs, connected phones, birthday gift, and the owner's code.
- The owner's code (4 digits) is asked to adjust stamps, undo a redeem, add an employee, change a PIN and turn an employee on again, in case the panel is left open on the counter. Choosing or changing it asks for the account password. 5 wrong codes = wait 5 minutes.
- "Ajustar sellos", from the customer's page, only the owner: add or remove stamps (e.g. an employee's mistake after the 5 minutes, a customer's claim, or the stamps of a paper card when a shop starts with Sellito). Never below 0 or above the card's total.
- In the history it has its own label, "Ajuste" (not "Manual"), with an optional one-tap reason: "Error de un empleado", "Tarjeta de papel", "Reclamo del cliente" or "Otro".
- An adjustment doesn't count in the week's numbers and doesn't use up the day's stamp: the scanner can still add the normal stamp that day. Adding stamps moves the expiry date like a visit and sends a message; removing does neither. A middle reward already redeemed is not given again.
- Undo a redeem after the 5 minutes: only the owner, with the code, only the card's last redeem and up to 7 days later. Main reward: only if the card had no stamps or adjustments since. It stops counting in the week's rewards.
- Employees are turned off, never deleted, so their history stays. Two can't have the same name.
- Staff can only be changed through the panel_* database functions, like customers.

## Promos opt-out (required in step 8)
- Every promo message must say how to stop receiving them (Ley 25.326 art. 27, Disposición DNPDP 4/2009). E.g. a last line: "Si no querés recibir más promos, respondé BAJA", and Sellito turns them off by itself.
- Decide with the channel: BAJA only works where the customer can answer AND Sellito can read it (WhatsApp Business API). A message on the wallet card can't be answered: there it needs a link, e.g. "No quiero más promos" on the back of the card.

## For the lawyer (review before real shops use Sellito)
- The whole privacy page (/c/<slug>/privacidad).
- Promos: is the opt-out line enough, and does each message also need the legal text that Disposición 4/2009 mentions?
- Deleting a customer: is it enough to erase their data and keep the stamps and redeems as "Cliente borrado", or must the history go too? Review the new privacy page text that explains it.

## Birthday gift (decided, built in 6b)
The shop picks one in "Mi local":
- A product: "En tu cumple te regalamos: <producto>." (programs.birthday_reward_name).
- A surprise: "En tu cumple te llevás una sorpresa." (programs.birthday_surprise).
- No gift: it isn't mentioned anywhere.
The texts of the signup page and the wallet card (back) follow the chosen mode (birthdayText in src/lib/rewards.ts).
- It lasts 7 days from the birthday, once a year. Who signs up during those 7 days gets it the next year.
- The scanner tells the employee, who only marks "Regalo canjeado". It doesn't depend on the stamps or change them, and counts in the week's rewards as "Regalo de cumpleaños".

## Brand (decided)
- Logo: a scalloped stamp (24-point zigzag edge) with an "S" drawn as one thick line that ends exactly at the stamp's edge. Reference board: https://claude.ai/artifact/3j5GFwmCna3b6mJevkqWh3
- Colors: Mandarina #FF7A2F (primary, buttons, accents), Tinta #16131F (text, dark backgrounds), Crema #FFF4E8 (warm backgrounds), Blanco #FFFFFF, Gris tinta #4A4458 (secondary text).
- Fonts (Google Fonts): Bricolage Grotesque 700/800 for headings, DM Sans 400/500/700 for text.
- Sellito's brand is for the owner panel, scanner, website and marketing. Each shop's card uses the shop's own colors.

## Card template (decided)
- Same scalloped stamp shape for the stamps on the card.
- Optional shop photo behind the stamps (wallet strip/hero image), with a dark overlay so stamps stay readable; without a photo, a plain shop color.
- The shop's symbol (icon from a list such as cup or scissors, or the shop's own icon) at the top of the card and inside each earned stamp. The top can also show the shop's initials or logo.
- No customer name on the card. QR centered at the bottom with a short line: "Mostralo en caja para sumar tu sello".
- Front: stamps, stamp counter, next reward, middle reward or expiry date. Back: rules, address, links, privacy text.

## Design checkpoints (remind the owner)
Before starting these steps, stop and remind the owner to decide the design first:
- Before step 3: DONE (brand and card template decided, see above).
- Step 3 (wallet card), step 4 (signup page), step 5 (scanner), step 6 (panel): DONE. Scanner design: https://claude.ai/artifact/NnyrPgWTt2tMPykAR3qhDx
- Before the first demo to shops: one polish pass over card, signup page and panel.
- Step 7: poster and sticker.
Until then, use a simple, clean, mobile-first style.
