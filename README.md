# RetailPOS Production

A production-oriented, fully offline, single-user POS and inventory tracking PWA for small shops.

## What this app is

- Single-user POS with no login credentials required
- Inventory tracking with stock levels
- Unique item code search for fast sales
- Product photo upload from camera or gallery
- Offline-first storage using IndexedDB through Dexie.js
- Installable on Android Chrome as a standalone app without browser address bar clutter
- Sales receipts, sales history, reports, CSV exports, and JSON backup/restore

## Important local-data warning

All shop data is stored on the device/browser using IndexedDB. If the phone is lost, reset, damaged, or browser data is cleared, the data may be lost. Use **Backup & Restore** regularly.

## Run locally

Extract the zip, then open a terminal in the project folder and run:

```bash
npm install
npm run dev
```

Open the URL shown by Vite, usually `http://localhost:5173`

## Build production files

```bash
npm run build
npm run preview
```

## Install like an Android app

1. Run the app using `npm run dev` or host the `dist` folder.
2. Open it in Chrome on the Android phone.
3. Tap the browser menu → **Install app** or **Add to Home screen**.
4. Launch it from the home screen (opens without browser toolbar).

## Main features

- First-time business setup
- Dashboard with low stock and out-of-stock warnings
- POS sales screen with item code / barcode / name search
- Product photo upload with local image compression
- Product inventory management
- Stock add/reduce adjustments with full history
- Receipt generation and printing
- Sales history with pagination and void support
- Reports with **date range filter** and CSV exports
- Full JSON backup and restore
- Offline support through service worker caching

## Unique item codes

Every item must have a unique code, for example:

- MILK-500
- SUGAR-1KG
- BREAD-001
- SOAP-250

On the POS screen, the seller types the unique item code to find the product quickly.

## Tech stack

- React + Vite
- Tailwind CSS
- Dexie.js / IndexedDB
- vite-plugin-pwa
- Local image storage as compressed WebP data URLs in IndexedDB

## Reset app data

Go to **Settings → Danger zone → Factory reset app**. This deletes all local POS data from the browser/device.

## Changelog — v2.1

- **Mobile nav**: All 8 screens (including Reports, Backup, Settings) are now accessible on mobile via a scrollable bottom navigation bar
- **Low stock warnings**: Reports and product cards now correctly use the per-product low stock alert with fallback to the shop default
- **Settings form**: Fixed a bug where setting the default low stock alert to 0 displayed 5 instead
- **Reports date range filter**: Filter revenue, cost, profit, and best-sellers by a from/to date range; exports respect the active filter
- **Sales history pagination**: Large sale histories now load 20 at a time with a "Show more" button
- **Stock adjustment pagination**: Same pagination applied to the adjustment history table
