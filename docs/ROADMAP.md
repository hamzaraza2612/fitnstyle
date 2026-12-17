# FitNStyle roadmap

## Done (December 2026, "workshop" update)

**Phase 1 — shop floor**
- Faster customer search by name or any part of the mobile number (0300…, 300…, last digits).
- Family profiles: a customer's son, brother, father… each with their own measurements; each order piece can be for a family member.
- Measurement history (old sizes are kept when they change, with "use these") and an inch / cm switch (sizes are stored in inches).
- More measurement points: hip, front patti, cuff, asan, shalwar belt on shalwar kameez; a new Coat Pant Suit garment with cross back, half back, bicep, inseam, outseam, thigh, knee, bottom.
- Rush orders (shown first everywhere, marked on slips) and delivery presets +3 / +7 / +14 days.
- New dashboard: booked today, collected today (advance vs final), in production, late, market balance, clickable stage counters, low stock.
- Cash drawer report by method (cash, JazzCash, Easypaisa, bank) for today / 7 days / month / custom dates, counter sales included.
- Karigar: skill (cutting, stitching, finishing, pressing, embroidery, alteration), per-piece or monthly salary, advances and wage payouts, net still to pay, printable weekly job sheet.
- A4 invoice, and 58 mm slips next to 80 mm.

**Phase 2 — data and people**
- Code 128 barcode with the order number on slips and the A4 invoice.
- Full backup (JSON) and restore (owner only; add to data or replace, typed confirmation).
- Customer import from Excel (.xlsx) or CSV, skipping numbers already in the list; our own customer export imports back with measurements.
- Order emails to customers (booked, ready) through SMTP, switched on per shop.
- Karigar logins: invite from the karigar's page; they see only the orders given to them and their own account.

**Phase 4 — growth**
- Offline mode: the app opens without internet, and new customers, orders, payments, status changes, expenses and karigar advances are saved on the device and synced when the internet is back.
- Stock (fabric by metre/yard, accessories, ready items) and counter sales (POS) with receipt; sales take stock out on their own.
- Multi-branch: one login, all shops side by side, "Add branch".
- Mobile number + 6-digit PIN login (5 wrong PINs lock the number for 15 minutes).
- Free plan after the trial: 30 customers and 30 orders a month (owner can change or turn it off in the Owner console).

## Later: Phase 3 — public presence (agreed to do after the above)

1. **Digital shop profile and portfolio**: a public page per shop (name, area, timings, WhatsApp, photos of work), switched on by the shop.
2. **"Find a tailor near me" directory**: search by city / area / garment type, with a map.
3. **Reviews**: customers leave a rating after delivery; reviews are moderated in the Owner console before they show.
4. **Public track page**: pick the shop and type the order number (in addition to the QR / link that exists today).
5. **City SEO pages and a blog / help centre**: "Tailor software in Lahore" style pages and how-to articles.

Notes for Phase 3
- Directory listings must be opt-in per shop, and only show what the shop chose to publish.
- Reviews need abuse protection (one review per delivered order, report button, moderation queue).
- Write our own copy and use our own photos; do not reuse another product's wording, design or claims.

## Not done yet / ideas
- The Expo mobile app still has the earlier feature set (it keeps working with the new server). Bring family profiles, rush orders, stock and karigar logins to it next.
- SMS order messages (needs a Pakistani SMS gateway account).
