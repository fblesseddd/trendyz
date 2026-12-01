# PLACEHOLDERS.md — Items Requiring Client Confirmation Before Go-Live

Every placeholder used in this codebase is listed below so nothing provisional goes unnoticed before launch.

## 1. Business & Legal Identity
- **Email address:** `orders@placeholder.trendyzevents.example` / `orders-kitchen@placeholder.trendyzevents.example` (needs real restaurant contact & kitchen order inbox).
- **Legal entity name & Tax ID (NIF / CIF):** Needed on `/legal/notice` (Aviso Legal), `/legal/privacy`, `/legal/terms`, and customer receipts.
- **Logo, Hero, Story & About Visuals:** Official `img/logo.jpg`, `img/savour.jpeg`, `img/cooked.jpeg`, and `img/about.jpeg` are now integrated across the header, hero banner, story section, footer, favicon, JSON-LD, checkout simulator, confirmation receipt, and `/about` page.

## 2. Menu Prices (All Placeholder Values)
All seeded dish prices and option deltas are placeholders (mains >= €10.00, 10% Spanish IVA included):
- **Rice Dishes:** Jollof Rice (`€11.50`), White Rice and Stew (`€10.50`), Fried Rice (`€11.50`)
- **Plantain & Fish:** Plantain Porridge (`€11.50`), Sauced Fish (`€13.50`), Golden Fish and Plantain (`€13.50`)
- **Beans & Breakfast:** Beans and Plantain Sauce (`€11.00`), Pap and Akara (`€10.00`), Moimoi and Quaker Oats (`€10.50`)
- **Noodles:** Indomie Vegetable (`€10.00`)
- **Swallow & Soups:** Egusi Soup (`€13.50`), Okra Soup (`€13.00`), Oha Soup (`€13.50`), Vegetable Soup (`€13.00`), Bitterleaf Soup (`€13.50`), Uziza Soup (`€13.50`)
- **Pepper Soup:** Pepper Soup and White Yam (`€13.50`)
- **Swallows:** Eba (`+€0.00`), Semo (`+€0.00`), Fufu (`+€0.00`), Pounded Yam (`+€1.50`), Amala (`+€1.50`)
- **Proteins (confirm which proteins apply per dish):** Chicken (`+€2.00`), Beef (`+€2.50`), Fish (`+€3.00`), Goat Meat (`+€3.50`), Assorted Meat (`+€3.50`)
- **Extras:** Fried Plantain (`+€3.00`), Extra Stew (`+€2.00`), Extra Swallow (`+€2.50`), Extra Protein (`+€3.50`)

## 3. Allergen Labels
- Seeded EU 14 allergen tags on all 17 dishes are **best guesses** marked `"to be verified by the restaurant"` (`allergensUnverified: true`) until the kitchen confirms exact recipes, oils, crayfish, and stock cubes used.

## 4. Delivery Zones, Fulfillment & Timing Defaults
- **Fulfillment Flag (`deliveryEnabled`):** Currently `true` (both Delivery and Pickup enabled). Can be turned off anytime so only Pickup at the restaurant is offered.
- **Delivery Zone:** `Palma Central (07001–07015)` with `€2.50` delivery fee and `€15.00` minimum order (editable in `/admin/settings`).
- **Prep & Last-Order Cutoff Defaults:** `25 min` prep time, `+20 min` delivery transit estimate, `30 min` last-order cutoff before `00:00` midnight (`23:30`) for both delivery and pickup (independently editable in `/admin/settings`).

## 5. Imagery (`/public/images/`)
- Remaining dish visuals (`dish-*.jpg`) are custom **illustrated / color-block culinary placeholders** — replace them with the restaurant's real photography using the same filenames (see `/public/images/README.md`).
- `White Rice and Stew` and `Bitterleaf Soup` intentionally have `imageUrl: null` to exercise the no-photo illustrated dish card fallback.

## 6. Payment & Notification Credentials
- `PAYMENT_PROVIDER="mock"` is active locally. Production requires Redsys (`REDSYS_MERCHANT_CODE`, `REDSYS_TERMINAL`, `REDSYS_SECRET_KEY`) and/or Stripe credentials, plus `RESEND_API_KEY` for live transactional emails.

## 7. Legal Pages (`/legal/*`)
- Privacy Policy, Cookie Policy, Legal Notice (Aviso Legal / LSSI-CE), and Order Terms contain clearly marked placeholders and **must be reviewed by a Spanish lawyer** before launch.

