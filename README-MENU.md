# New Sitara Restaurant & Caterers — Customer QR Menu

Mobile-first, offline-ready digital QR menu for **New Sitara Restaurant & Caterers** (Nallasopara, Mumbai), hosted on Firebase Hosting (`https://new-sitara-menu.web.app`) alongside the private Khata admin app (`https://new-sitara-e2669.web.app`).

---

## 1. Pages & Architecture (`/menu-site/`)

- `index.html` — Home / Landing (dark green & gold hero, Today's Special ribbon on Wed/Fri/Sun IST, 3×2 category grid, WhatsApp link)
- `menu.html` — Menu Listing (spelling-tolerant search, All/Veg/Non-Veg/Egg filters, sticky category scroll-spy, Half/Full bottom sheet, sticky Order List bar)
- `dish.html` — Dish Details (`?id=<itemId>`, Half/Full pills, quantity stepper, Add to Order)
- `order-list.html` — My Order List (waiter & WhatsApp helper, no payment/checkout/tracking)
- `language.html` — Language Select (English / हिंदी, shown once on first visit with Skip option)
- `about.html` — About Us (restaurant story, 3 feature pillars)
- `contact.html` — Contact Us (tap-to-call `+91 88305 35029`, address + Google Maps link, timings, WhatsApp, social links)

Shared modules: `js/config.js`, `js/firebase.js` (Firestore REST read-only, no Auth), `js/data.js` (cache-first + 1 Firestore read per session + `data/menu.json` offline fallback), `js/cart.js`, `js/i18n.js`, `js/ui.js`, `sw.js`, `manifest.json`.

---

## 2. Deploy Steps

1. **Test locally**:
   ```powershell
   firebase serve --only hosting:menu --project new-sitara-e2669
   ```
   Open `http://localhost:5000/` (or `http://localhost:5000/?table=5`).

2. **Deploy only the customer menu site** (does not touch Khata admin):
   ```powershell
   firebase deploy --only hosting:menu --project new-sitara-e2669
   ```

3. **Verify Firestore rules** (already configured in `firestore.rules` — `menu/{doc}` is public read, admin-only write; Khata collections remain private):
   ```powershell
   firebase deploy --only firestore:rules --project new-sitara-e2669
   ```

---

## 3. How to Edit Menu, Prices & Sold-Out Status

- **Live Firestore (`menu/main`)**: Update the `menu/main` document in Firestore (from your Khata admin or Firebase Console). Changes appear automatically on the next customer visit (`updatedAt` triggers cache refresh).
- **Offline fallback (`/menu-site/data/menu.json`)**: Keep `data/menu.json` in sync when making permanent menu changes, then redeploy `hosting:menu`.
- **Mark an item Sold Out**: Set `"available": false` on that item. It will appear greyed out with a `Sold Out` badge and no `+` button.
- **View-Only Mode (hide ordering helper)**: Set `ORDER_LIST: false` in `/menu-site/js/config.js` and redeploy.

---

## 4. How to Print Table QR Codes

Generate QR codes pointing to:
- Main menu (counter / takeaway): `https://new-sitara-menu.web.app/`
- Table-specific QR codes:
  - Table 1: `https://new-sitara-menu.web.app/?table=1`
  - Table 2: `https://new-sitara-menu.web.app/?table=2`
  - ...
  - Table 10: `https://new-sitara-menu.web.app/?table=10`

Each table's number is saved automatically in `localStorage` (`ns_table_v1`), shown as a `Table N` chip in the header across all pages, and included in **Show to Waiter** and **Send on WhatsApp** messages.

---

## 5. Placeholders Still to Fill

1. **Config flags** in `/menu-site/js/config.js`:
   - `ADDRESS`: Full street address in Nallasopara
   - `TIMINGS`: Confirmed opening & closing hours
   - `INSTAGRAM_URL` & `FACEBOOK_URL`: Official social links
2. **Photos** in `/menu-site/img/`:
   - `/menu-site/img/hero-biryani.webp` — Home page hero biryani bowl photo
   - `/menu-site/img/about.webp` — About Us restaurant interior photo
   - *(Optional)* `/menu-site/img/cat-<categoryId>.webp` — Category thumbnails (`cat-snacks.webp`, `cat-veg.webp`, `cat-egg.webp`, `cat-chicken.webp`, `cat-mutton.webp`, `cat-roti.webp`, `cat-rice.webp`, `cat-thali.webp`, `cat-soup.webp`, `cat-chinese.webp`)
