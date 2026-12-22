# New Sitara Restaurant & Caterers

A zero-cost (**Firebase Spark Free Plan**) dual-site web platform for **New Sitara Restaurant & Caterers** (Nallasopara, Mumbai), built with plain HTML5, CSS3, and vanilla ES Modules — no build step, no Cloud Functions, no Cloud Storage.

| App | Hosting Target | Folder | Live URL | Access |
| --- | --- | --- | --- | --- |
| **Customer QR Menu** | `menu` | `/menu-site/` | https://new-sitara-menu.web.app | Public (read-only) |
| **Khata Admin & Menu Manager** | `admin` | `/public/` | https://new-sitara-e2669.web.app | Admin-only (Firebase Auth) |

---

## Features

### 1. Customer QR Menu (`/menu-site/`)
- **7 Mobile-First Pages** (deep forest green, antique gold & warm cream Mughlai theme):
  - **Home** (`index.html`) — 2-second animated gold logo crest, IST day-specific Today's Special ribbon, 3×2 category photo grid, WhatsApp link.
  - **Menu Listing** (`menu.html`) — 13 categories & 106 dishes (**105/106** optimized `.webp` photos), spelling-tolerant search (`chilly/chili`, `manchow/manchaw`, `kadai/kadhai`, `biryani/briyani`), `All / Veg / Non-Veg / Egg` filters, sticky category scroll-spy, Half/Full portion bottom sheet.
  - **Dish Details** (`dish.html`) — Hero photo, description, Half/Full pills, quantity stepper, day-special/sold-out/unpriced states.
  - **My Order List** (`order-list.html`) — Simple waiter & WhatsApp helper (no payment, checkout, or tracking): quantity steppers, **Show to Waiter** full-screen summary, **Send on WhatsApp** prefilled message, and in-page **Clear List** confirmation.
  - **Language Select** (`language.html`) — Full **English / हिंदी** toggle (UI, categories, and all 106 dish names), shown once on first visit with a Skip option.
  - **About Us** (`about.html`) & **Contact Us** (`contact.html`) — Tap-to-call (`+91 88305 35029`), Google Maps link, timings, WhatsApp, and social links.
- **Table QR Support**: Scanning `https://new-sitara-menu.web.app/?table=5` persists `Table 5` in `localStorage`, shows a `Table 5` chip across all pages, and includes it in WhatsApp & Waiter summaries.
- **Smart Specials**: Wednesday (`Chicken Tandoori Biryani`), Friday (`Mutton Pulav`), and Sunday (`Chicken Seekh Biryani`) specials stay visible every day and show `Only on <Day>s` in place of `+` on other days (IST).
- **Lightweight & Offline-Ready**: Uses Firestore REST API (no Auth/SDK bloat), max **1 Firestore read per session**, `localStorage` caching, `data/menu.json` offline fallback, and its own scoped Service Worker (`sw.js`).
- **Configurable Flags**: Controlled from `menu-site/js/config.js` (including `ORDER_LIST: false` for pure view-only mode).

### 2. Khata Admin PWA (`/public/`)
- Admin-only daily **expenses, sales, udhaar (credit), staff salaries, fixed costs**, and **cash-basis monthly/yearly profit reports**.
- **Digital Menu Manager**:
  - Manages the live public `menu/main` Firestore document (add/edit/delete/reorder categories & items, Half/Full or optional pricing, Available/Sold Out toggle, Popular badge, Special Day).
  - **Built-in Image Upload** (client-side `<canvas>` compression to compact WebP/JPEG data URLs — zero paid Cloud Storage needed).
  - Auto-syncs missing categories, order, and descriptions from `public/js/menu-seed.json`.
- **Table QR Generator** (`#/qr`) for printing table-specific QR cards.
- **Backup & Export**: Excel/JSON export and weekly backup reminders.

---

## Project Structure

```text
New Sitara/
├── menu-site/                 # Public Customer QR Menu (target: menu)
│   ├── index.html, menu.html, dish.html, order-list.html
│   ├── language.html, about.html, contact.html
│   ├── css/                   # theme.css, components.css, pages/
│   ├── js/                    # config, firebase (REST), data, cart, i18n, ui, pages/
│   ├── data/                  # menu.json + i18n/ (en.json, hi.json)
│   ├── img/                   # category thumbnails + dishes/ (.webp)
│   ├── icons/, assets/        # PWA icons & logo SVG/PNG
│   ├── manifest.json
│   └── sw.js                  # Menu-scoped service worker
├── public/                    # Private Khata Admin PWA (target: admin)
│   ├── js/pages/menuManager.js
│   ├── js/db/menu.js
│   └── js/menu-seed.json
├── tests/                     # Node unit tests & Firestore rules tests
├── firebase.json              # Multi-target Hosting, CSP & cache headers
├── .firebaserc                # Project & hosting target mappings
├── firestore.rules            # Public read on menu/{doc}, private Khata
├── README.md                  # You are here
└── README-MENU.md             # Customer menu deployment & owner guide
```

---

## Security (`firestore.rules` & CSP)

- **Khata Collections** (`expenses`, `dailySales`, `creditSales`, `partyPayments`, `salaryEntries`, `fixedCosts`, `dailySummaries`, `monthClosures`, `auditLog`, `settings`, `items`, `categories`, `parties`, `staff`, `fixedCostTypes`): **Strictly private (`isAdmin()`)**.
- **Public Menu (`menu/{doc}`)**: `allow read: if true; allow write: if isAdmin();`.
- Strict **Content-Security-Policy** headers are configured per target in `firebase.json` (the customer site does not load Firebase Auth).

---

## Local Development & Deployment

### Prerequisites
- [Node.js](https://nodejs.org/) (for running tests)
- [Firebase CLI](https://firebase.google.com/docs/cli): `npm install -g firebase-tools`

### Preview Locally
```powershell
# Customer QR Menu (http://localhost:5000)
firebase serve --only hosting:menu --project new-sitara-e2669

# Khata Admin App (http://localhost:5000)
firebase serve --only hosting:admin --project new-sitara-e2669
```

### Run Tests
```powershell
# Cash-basis Khata report unit tests
npm test

# Firestore Security Rules tests (requires Firebase Emulator + Java 11+)
npm run test:rules
```

### Deploy to Firebase Hosting
```powershell
# Deploy both Customer Menu and Admin sites
firebase deploy --only hosting --project new-sitara-e2669

# Or deploy only the Customer QR Menu
firebase deploy --only hosting:menu --project new-sitara-e2669

# Deploy Firestore rules
firebase deploy --only firestore:rules --project new-sitara-e2669
```

---

## Notes (Firebase Spark Free Plan)

- **Quota**: 50k reads/day, 20k writes/day, 1 GiB Firestore storage (₹0/month; pauses safely if ever exceeded).
- **Menu Images**: 105/106 dishes currently include optimized `.webp` photos in `menu-site/img/dishes/`. Remaining images or replacements can be uploaded anytime via **Admin → Digital Menu Manager → Edit → Upload Image**.
- **More Details**: See [`README-MENU.md`](README-MENU.md) for QR printing instructions and owner checklist (`ADDRESS`, `TIMINGS`, social links, About photo).
